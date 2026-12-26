import { parseCaptions } from '@/lib/notebookLesson';
import { NextRequest, NextResponse } from 'next/server';
import { learner } from '@/lib/auth/learner';
import { db } from '@/lib/db';
import { extractYouTubeTrimParams, formatTime, getYouTubeThumbnail } from '@/lib/utils';
import { fetchTranscript } from '@/lib/services/transcript';
import { getPythonDatasetStats, runPythonVideoParser } from '@/lib/services/pythonMl';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET() {
  try {
    const stats = await getPythonDatasetStats();
    return NextResponse.json({
      ...stats,
      cliCommand: 'npm run ml:parse -- --url "https://youtu.be/aircAruvnKk?t=30" --end 240',
      serveCommand: 'npm run ml:serve',
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to read dataset stats' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = learner(req);
    const body = await req.json().catch(() => null);
    if (!body || typeof body.url !== 'string' || !body.url.trim()) {
      return NextResponse.json({ error: 'Paste a YouTube link, video URL, or choose Demo.' }, { status: 400 });
    }

    const rawUrl = body.url.trim();
    const parsedUrl = extractYouTubeTrimParams(rawUrl);

    if (
      parsedUrl.sourceType === 'demo' && !/^(demo|saturn|saturn-demo)$/i.test(rawUrl)
    ) {
      return NextResponse.json(
        { error: 'Enter a valid YouTube link, a direct .mp4/.webm URL, or "demo".' },
        { status: 400 },
      );
    }

    const trimStart =
      typeof body.trimStart === 'number' && Number.isFinite(body.trimStart) && body.trimStart >= 0
        ? Math.floor(body.trimStart)
        : parsedUrl.startSeconds;
    const trimEnd =
      typeof body.trimEnd === 'number' && Number.isFinite(body.trimEnd) && body.trimEnd > 0
        ? Math.floor(body.trimEnd)
        : parsedUrl.endSeconds;
    const targetSegments =
      typeof body.targetSegments === 'number' && Number.isFinite(body.targetSegments)
        ? Math.max(1, Math.min(6, Math.floor(body.targetSegments)))
        : null;

    if (trimEnd !== null && trimEnd <= (trimStart ?? 0)) {
      return NextResponse.json({ error: 'The clip must end after it starts.' }, { status: 400 });
    }
    let providedTranscript: ReturnType<typeof parseCaptions> | null = null;
    if (typeof body.transcriptText === 'string' && body.transcriptText.trim()) {
      const timed = parseCaptions(body.transcriptText);
      if (timed.length) {
        providedTranscript = timed;
      } else {
        const lines = body.transcriptText.trim().split(/\n+/).map((line: string) => line.trim()).filter(Boolean);
        const start = trimStart ?? 0;
        const step = ((trimEnd ?? start + 240) - start) / lines.length;
        providedTranscript = lines.map((text: string, idx: number) => ({
          text, offset: start + idx * step, duration: step,
        }));
      }
    } else if (parsedUrl.sourceType === 'youtube' && parsedUrl.videoId) {
      const captions = await fetchTranscript(parsedUrl.videoId);
      if (!captions.fallback && captions.items.length > 0) {
        providedTranscript = captions.items;
      }
    }

    if (providedTranscript && !providedTranscript.some(item =>
      item.offset >= (trimStart ?? 0) && item.offset < (trimEnd ?? Infinity))) {
      return NextResponse.json({ error: 'No captions in this clip. Check your timestamps.' }, { status: 422 });
    }

    if (!providedTranscript && parsedUrl.sourceType === 'direct') {
      return NextResponse.json({ error: 'Paste a timestamped transcript for this video file.' }, { status: 422 });
    }
    const parsed = await runPythonVideoParser({
      url: parsedUrl.sourceType === 'youtube' ? 'https://youtu.be/' + parsedUrl.videoId : rawUrl,
      trimStart,
      trimEnd,
      targetSegments,
      title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : null,
      transcriptItems: providedTranscript,
      saveToDataset: !body.transcriptText && body.saveToLibrary !== false && process.env.SARAS_PLAYWRIGHT_DEV === undefined,
    });

    if (parsed.transcript_mode === 'metadata_ml_synthesis' ||
        (parsed.transcript_mode === 'ts_fallback' && !providedTranscript && parsedUrl.sourceType !== 'demo')) {
      return NextResponse.json({ error: 'No captions found. Paste a timestamped transcript to generate a quiz.' }, { status: 422 });
    }
    // Persist playable Video lesson in DB when it's a new YouTube URL
    let dbVideoId: string | null = null;
    if (!body.transcriptText && body.saveToLibrary !== false && parsed.source_type === 'youtube') {
      const existing = await db.video.findUnique({
        where: { youtube_video_id: parsed.video_id },
        select: { id: true, status: true },
      });
      if (existing) {
        dbVideoId = existing.id;
      } else {
        const created = await db.video.create({
          data: {
            youtube_video_id: parsed.video_id,
            title: parsed.title,
            channel: parsed.channel,
            duration_seconds: Math.max(parsed.trim_end, parsed.raw_duration_seconds),
            thumbnail_url: parsed.thumbnail_url || getYouTubeThumbnail(parsed.video_id),
            status: 'ready',
            error_reason:
              parsed.transcript_mode === 'ts_fallback'
                ? 'Parsed from captions using the TypeScript fallback.'
                : null,
            segments: {
              create: parsed.segments.map((seg) => ({
                order_index: seg.order_index,
                title: seg.title,
                summary: seg.summary,
                start_seconds: seg.start_seconds,
                end_seconds: seg.end_seconds,
                quiz_questions: {
                  create: seg.quiz_questions.map((q) => ({
                    question: q.question,
                    options: JSON.stringify(q.options),
                    correct_answer: q.correct_answer,
                    explanation: q.explanation,
                  })),
                },
              })),
            },
            flashcards: {
              create: parsed.flashcards.map((fc) => ({
                front: fc.front,
                back: fc.back,
                mastered: false,
              })),
            },
          },
          select: { id: true },
        });
        dbVideoId = created.id;
        await db.userVideoProgress.upsert({
          where: { user_id_video_id: { user_id: userId, video_id: created.id } },
          create: {
            user_id: userId,
            video_id: created.id,
            current_segment_index: 0,
            completed_segment_ids: '[]',
          },
          update: { last_watched_at: new Date() },
        });
      }
    }

    // Optionally attach trimmed segments, transcript & generated quizzes directly into a Notebook
    let attachedSource = null;
    if (typeof body.notebookId === 'string' && body.notebookId.trim()) {
      const space = await db.studySpace.findFirst({
        where: { id: body.notebookId.trim(), user_id: userId },
      });
      if (space) {
        const formattedText = [
          `Video: ${parsed.title} (${parsed.channel})`,
          `Source: ${parsed.canonical_url}`,
          `Trimmed Window: ${formatTime(parsed.trim_start)} – ${formatTime(parsed.trim_end)} (${parsed.trimmed_duration_seconds}s)`,
          `Domain: ${parsed.domain} | Keywords: ${parsed.keywords.join(', ')}`,
          '',
          '=== TRIMMED CHAPTERS & QUIZZES ===',
          ...parsed.segments.flatMap((seg) => [
            `\n[${formatTime(seg.start_seconds)} – ${formatTime(seg.end_seconds)}] ${seg.title}`,
            `Summary: ${seg.summary}`,
            ...seg.quiz_questions.map(
              (q, qi) =>
                `Quiz Q${qi + 1}: ${q.question}\nAnswer: ${q.correct_answer}\nExplanation: ${q.explanation}`,
            ),
          ]),
          '',
          '=== TIMESTAMPED TRANSCRIPT ===',
          ...parsed.transcript_items.slice(0, 80).map((t) => `${formatTime(t.offset)} ${t.text}`),
        ].join('\n');

        attachedSource = await db.studySource.create({
          data: {
            study_space_id: space.id,
            title: `${parsed.title.slice(0, 110)} (${formatTime(parsed.trim_start)}-${formatTime(parsed.trim_end)})`,
            source_type: parsed.source_type === 'youtube' ? 'youtube' : 'note',
            file_url: parsed.canonical_url,
            file_size: formattedText.length,
            status: 'ready',
            raw_text: formattedText.slice(0, 900000),
            summary: parsed.segments.map((s) => s.title).join(' · ').slice(0, 240),
          },
        });
        await db.studySpace.update({
          where: { id: space.id },
          data: { updated_at: new Date() },
        });
      }
    }

    return NextResponse.json({
      ...parsed,
      dbVideoId,
      attachedSource,
    });
  } catch (error: any) {
    console.error('[API /api/video-parser Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to parse and trim video link' },
      { status: 500 },
    );
  }
}
