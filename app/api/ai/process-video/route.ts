import { NextRequest, NextResponse } from 'next/server';
import { processVideoWithAI } from '@/lib/ai/gemini';
import { getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, description, videoUrl, durationSeconds, transcript } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Video or module title is required' }, { status: 400 });
    }

    if (durationSeconds != null && (!Number.isSafeInteger(durationSeconds) || durationSeconds < 1)) {
      return NextResponse.json({error:'Enter a positive duration in seconds.'},{status:400});
    }
    const result = await processVideoWithAI({
      title: title.trim(),
      description: description || '',
      durationSeconds: Number(durationSeconds) || 900,
      transcript: transcript || '',
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('[API /api/ai/process-video Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to process video with AI' }, { status: 500 });
  }
}
