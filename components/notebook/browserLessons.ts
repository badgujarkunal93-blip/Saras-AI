import type { StudySpaceData } from "@/components/study/NotebookLMWorkspace";
import { readLesson } from "@/lib/notebookLesson";

// Only used on ephemeral deployments. Scope browser records to the active learner.
async function prefix() {
  const r = await fetch("/api/study-spaces/video", { cache: "no-store" });
  if (!r.ok) throw Error("Could not verify your notebook session.");
  return "saras.lesson." + (await r.json()).scope + ".";
}
export async function saveBrowserLesson(space: StudySpaceData) {
  const key = (await prefix()) + space.id;
  try {
    localStorage.setItem(key, JSON.stringify(space));
  } catch {
    throw Error(
      "Browser storage is full or disabled. Free up space and retry.",
    );
  }
}
export async function browserLibrary() {
  const keys = Object.keys(localStorage).filter((k) =>
    k.startsWith("saras.lesson."),
  );
  if (!keys.length) return [];
  const root = await prefix();
  return keys
    .filter((k) => k.startsWith(root))
    .map((k) => JSON.parse(localStorage.getItem(k)!) as StudySpaceData);
}
export async function browserApi(path: string, body: any, method: string) {
  const [, id, action] = path.split("/");
  const key = (await prefix()) + id;
  function read(): StudySpaceData {
    const value = localStorage.getItem(key);
    if (!value)
      throw Error(
        "Open this lesson in the browser and account where you created it.",
      );
    return JSON.parse(value);
  }
  let space = read();
  if (method === "GET") return { space };
  const now = new Date().toISOString();
  const uid = () => crypto.randomUUID();
  let note;
  if (action === "notes") {
    if (method === "PUT") {
      note = space.notes.find((n) => n.id === body.note_id);
      if (!note) throw Error("Note unavailable");
      note.content = body.content;
      note.updated_at = now;
    } else {
      note = {
        id: uid(),
        title: body.title,
        content: "",
        created_at: now,
        updated_at: now,
      };
      space.notes.unshift(note);
    }
  } else if (action === "chat") {
    const r = await fetch("/api/study-spaces/video", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: body.question,
        sources: space.sources.map((s) => ({
          id: s.id,
          title: s.title,
          text: s.raw_text,
        })),
        history: space.conversations[0].messages.slice(-6),
      }),
    });
    if (!r.ok)
      throw Error("Chat unavailable. Try a shorter question or fewer sources.");
    const answer = await r.json();
    space = read();
    space.conversations[0].messages.push(
      {
        id: uid(),
        role: "user",
        content: body.question,
        citations: [],
        created_at: now,
      },
      {
        id: uid(),
        role: "assistant",
        content: answer.answer,
        citations: answer.citations,
        created_at: now,
      },
    );
  } else if (action === "grade") {
    const src = space.sources.find((s) => s.id === body.id);
    const lesson = readLesson(src?.summary);
    const part = lesson?.segments[lesson.completed];
    if (!lesson || !part || !src || part.id !== body.segment)
      throw Error("Refresh your lesson.");
    if (
      !part.quiz_questions.every((q) => q.correct_answer === body.answers[q.id])
    )
      return { passed: false };
    lesson.completed++;
    src.summary = JSON.stringify(lesson);
  } else if (action?.startsWith("sources?") && method === "DELETE") {
    space.sources = space.sources.filter(
      (s) =>
        s.id !== new URLSearchParams(action.split("?")[1]).get("source_id"),
    );
  } else if (action === "sources") {
    space.sources.push({
      id: uid(),
      title: body.title,
      raw_text: body.text,
      source_type: "txt",
      status: "ready",
      created_at: now,
    });
  } else if (action === "attach") {
    if (space.sources.length)
      throw Error("Choose an empty notebook for this lecture.");
    space.sources.unshift(body);
  } else throw Error("Unsupported notebook action");
  localStorage.setItem(key, JSON.stringify(space));
  return { note, passed: true };
}
