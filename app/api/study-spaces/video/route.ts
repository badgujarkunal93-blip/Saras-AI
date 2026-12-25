import { NextRequest, NextResponse } from "next/server";
import { resolveCampusUser } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { extractYouTubeTrimParams } from "@/lib/utils";
import {
  fetchTranscript,
  fetchYouTubeMetadata,
} from "@/lib/services/transcript";
import { buildLesson, parseCaptions, readLesson } from "@/lib/notebookLesson";

import { createHash } from "node:crypto";
import { queryStudySourcesWithAI } from "@/lib/ai/gemini";
const ephemeral = Boolean(
  (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) &&
  (!process.env.DATABASE_URL || process.env.DATABASE_URL.startsWith("file:")),
);
export async function GET(req: NextRequest) {
  const user = await resolveCampusUser(req);
  if (!user?.id) return fail("Missing session", 401);
  return NextResponse.json({
    ephemeral,
    scope: createHash("sha256").update(user.id).digest("hex"),
  });
}
export const maxDuration = 60;
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
export async function POST(req: NextRequest) {
  const user = await resolveCampusUser(req);
  if (!user?.id) return fail("Missing session", 401);
  const body = await req.json().catch(() => null);
  if (body?.question && Array.isArray(body.sources)) {
    if (
      typeof body.question !== "string" ||
      body.question.length > 3000 ||
      body.sources.length > 40 ||
      !body.sources.every(
        (s: any) =>
          typeof s?.text === "string" &&
          typeof s.title === "string" &&
          typeof s.id === "string",
      )
    )
      return fail("Invalid source");
    const history = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter((m: any) => typeof m?.content === "string")
      : [];
    return NextResponse.json(
      await queryStudySourcesWithAI({
        question: body.question,
        sources: body.sources,
        history,
      }),
    );
  }
  const { videoId, startSeconds, endSeconds } = extractYouTubeTrimParams(
    String(body?.url || ""),
  );
  if (!videoId) return fail("Enter a YouTube link.");
  const manual = String(body.captions || "").trim();
  if (manual.length > 500000) return fail("Choose a shorter transcript.");
  const target = typeof body.spaceId === "string" ? body.spaceId : "";
  if (
    target &&
    !target.startsWith("local-") &&
    !(await db.studySpace.findFirst({
      where: {
        id: target,
        user_id: user.id,
        is_shared: false,
        sources: { none: {} },
      },
      select: { id: true },
    }))
  )
    return fail("Choose an empty private notebook or create a new one.");
  const captions = manual ? parseCaptions(manual) : null;
  if (captions && !captions.length)
    return fail("Use one timestamp per line, for example 0:00 Introduction.");
  const result = captions ? null : await fetchTranscript(videoId);
  if (result?.fallback)
    return fail(
      "Captions unavailable. Paste the timestamped YouTube transcript below.",
    );
  const items = captions ?? result!.items;
  const last = items[items.length - 1];
  if (!last) return fail("No captions found.");
  const duration = result?.estimatedDuration ?? last.offset + last.duration;
  const start = body.trimStart ?? startSeconds ?? 0;
  const end = body.trimEnd ?? endSeconds ?? duration;
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start >= duration ||
    (!manual && end > duration + 10)
  )
    return fail("Check the trim against the caption times.");
  let built;
  try {
    built = buildLesson(videoId, "YouTube", items, start, end);
  } catch (e) {
    return fail((e as Error).message);
  }
  const meta =
    manual && body.title
      ? { channel: "YouTube", title: "Video lesson" }
      : await fetchYouTubeMetadata(videoId);
  built.lesson.channel = meta.channel;
  const title =
    String(body.title || meta.title)
      .trim()
      .slice(0, 180) || meta.title;
  const source = {
    title,
    source_type: "youtube",
    file_url: "https://www.youtube.com/watch?v=" + videoId,
    raw_text: built.raw_text,
    summary: JSON.stringify(built.lesson),
  };
  if (target && !target.startsWith("local-")) {
    const attached = await db.$transaction(async (tx) => {
      const updated = await tx.studySpace.updateMany({
        where: {
          id: target,
          user_id: user.id,
          is_shared: false,
          sources: { none: {} },
        },
        data: { updated_at: new Date() },
      });
      if (!updated.count) return false;
      await tx.studySource.create({
        data: { ...source, study_space_id: target },
      });
      return true;
    });
    return attached
      ? NextResponse.json({ id: target }, { status: 201 })
      : fail("This notebook already has a source.");
  }
  if (ephemeral || target.startsWith("local-")) {
    const id = target || "local-" + crypto.randomUUID();
    const localSource = {
      ...source,
      id: crypto.randomUUID(),
      status: "ready",
      created_at: new Date().toISOString(),
    };
    return NextResponse.json(
      {
        id,
        localSpace: {
          id,
          title,
          is_shared: false,
          sources: [localSource],
          notes: [],
          conversations: [
            { id: crypto.randomUUID(), title: "Lesson chat", messages: [] },
          ],
        },
      },
      { status: 201 },
    );
  }
  const data = { sources: { create: source } };
  const space = await db.studySpace.create({
    data: {
      ...data,
      title,
      user_id: user.id,
      user_name: user.name,
      is_shared: false,
      conversations: { create: { title: "Lesson chat" } },
    },
  });
  return NextResponse.json({ id: space.id }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await resolveCampusUser(req);
  const body = await req.json().catch(() => null);
  if (!user?.id || typeof body?.id !== "string") return fail("Missing source");
  const source = await db.studySource.findFirst({
    where: { id: body.id, study_space: { user_id: user.id } },
  });
  const lesson = readLesson(source?.summary);
  if (!source || !lesson) return fail("Lesson unavailable", 404);
  const segment = lesson.segments[lesson.completed];
  if (!segment || segment.id !== body.segment)
    return fail("Refresh this lesson to resume.", 409);
  const passed = segment.quiz_questions.every(
    (q) => body.answers?.[q.id] === q.correct_answer,
  );
  if (passed) {
    lesson.completed++;
    await db.studySource.updateMany({
      where: { id: source.id, summary: source.summary },
      data: { summary: JSON.stringify(lesson) },
    });
  }
  return NextResponse.json({ passed });
}
