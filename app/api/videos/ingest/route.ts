import { learner } from '@/lib/auth/learner';
import { NextRequest, NextResponse } from 'next/server';
import { ingestVideo } from '@/lib/services/ingestion';
import { extractYouTubeId, extractYouTubeTrimParams } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const userId = learner(req);
    const body = await req.json();
    const { youtubeUrl, source = 'manual', trimStart, trimEnd } = body;

    if (!youtubeUrl || typeof youtubeUrl !== 'string' || !extractYouTubeId(youtubeUrl)) {
      return NextResponse.json(
        { error: 'A valid youtubeUrl string is required.' },
        { status: 400 }
      );
    }

    const trim = extractYouTubeTrimParams(youtubeUrl);
    const result = await ingestVideo(youtubeUrl, {
      source,
      userId,
      trimStart: typeof trimStart === 'number' ? trimStart : trim.startSeconds ?? undefined,
      trimEnd: typeof trimEnd === 'number' ? trimEnd : trim.endSeconds ?? undefined,
    });
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('[API /api/videos/ingest Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to ingest video.' },
      { status: 500 }
    );
  }
}
