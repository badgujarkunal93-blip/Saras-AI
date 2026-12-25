import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { learner } from '@/lib/auth/learner';
import { generateSmartNotesForVideo } from '@/lib/services/ai';
import { fetchTranscript } from '@/lib/services/transcript';

export const dynamic = 'force-dynamic';

async function replaceNotesTransaction(videoId: string, segments: any[], generatedNotes: any[]) {
  return db.$transaction(async (tx) => {
    await tx.smartNote.deleteMany({
      where: { video_id: videoId },
    });

    const savedNotes: any[] = [];
    for (let i = 0; i < generatedNotes.length; i++) {
      const n = generatedNotes[i];
      const matchedSeg =
        n.segment_order_index != null && segments[n.segment_order_index]
          ? segments[n.segment_order_index]
          : null;

      const created = await tx.smartNote.create({
        data: {
          video_id: videoId,
          segment_id: matchedSeg ? matchedSeg.id : null,
          section_type: n.section_type,
          title: n.title,
          content: n.content,
          source_start_seconds: n.source_start_seconds ?? null,
          source_end_seconds: n.source_end_seconds ?? null,
          order_index: i,
        },
        include: {
          segment: {
            select: {
              id: true,
              order_index: true,
              title: true,
              start_seconds: true,
              end_seconds: true,
            },
          },
        },
      });
      savedNotes.push(created);
    }

    return savedNotes;
  });
}

export async function GET(req: NextRequest) {
  try {
    try {
      learner(req);
    } catch {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const videoId = searchParams.get('videoId');
    const forceRefresh = searchParams.get('refresh') === 'true';

    if (!videoId) {
      return NextResponse.json({ error: 'videoId is required' }, { status: 400 });
    }

    const video = await db.video.findFirst({
      where: {
        OR: [{ id: videoId }, { youtube_video_id: videoId }],
      },
      include: {
        segments: {
          orderBy: { order_index: 'asc' },
        },
        notes: {
          orderBy: { order_index: 'asc' },
          include: {
            segment: {
              select: {
                id: true,
                order_index: true,
                title: true,
                start_seconds: true,
                end_seconds: true,
              },
            },
          },
        },
      },
    });

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    const isLegacyFallback =
      video.notes.length > 0 &&
      (video.notes.length <= 8 &&
        video.notes.some(
          (n) =>
            n.content.includes('structured walkthrough of') ||
            n.content.startsWith('Welcomes the viewer') ||
            n.content.includes('decomposing the material into') ||
            n.content.startsWith('Describes the two categories')
        ));

    if (video.notes.length > 0 && !isLegacyFallback && !forceRefresh) {
      return NextResponse.json({ notes: video.notes });
    }

    let transcriptItems: any[] = [];
    try {
      const tData = await fetchTranscript(video.youtube_video_id);
      transcriptItems = tData.items || [];
    } catch (e: any) {
      console.warn(`[NOTES] Transcript fetch non-fatal error (${video.youtube_video_id}):`, e.message);
    }

    const generatedNotes = await generateSmartNotesForVideo(
      video.title,
      video.channel,
      video.segments,
      transcriptItems
    );

    const savedNotes = await replaceNotesTransaction(video.id, video.segments, generatedNotes);
    return NextResponse.json({ notes: savedNotes });
  } catch (error: any) {
    console.error('[API /api/notes GET Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch smart notes' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    try {
      learner(req);
    } catch {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const { videoId } = body;

    if (!videoId) {
      return NextResponse.json({ error: 'videoId is required' }, { status: 400 });
    }

    const video = await db.video.findFirst({
      where: {
        OR: [{ id: videoId }, { youtube_video_id: videoId }],
      },
      include: {
        segments: {
          orderBy: { order_index: 'asc' },
        },
      },
    });

    if (!video) {
      return NextResponse.json({ error: 'Video not found' }, { status: 404 });
    }

    let transcriptItems: any[] = [];
    try {
      const tData = await fetchTranscript(video.youtube_video_id);
      transcriptItems = tData.items || [];
    } catch (e: any) {
      console.warn(`[NOTES] Transcript fetch non-fatal error (${video.youtube_video_id}):`, e.message);
    }

    const generatedNotes = await generateSmartNotesForVideo(
      video.title,
      video.channel,
      video.segments,
      transcriptItems
    );

    const savedNotes = await replaceNotesTransaction(video.id, video.segments, generatedNotes);
    return NextResponse.json({ notes: savedNotes });
  } catch (error: any) {
    console.error('[API /api/notes POST Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to regenerate smart notes' },
      { status: 500 }
    );
  }
}
