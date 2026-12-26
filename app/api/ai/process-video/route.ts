import { NextRequest, NextResponse } from 'next/server';
import { processVideoWithAI } from '@/lib/ai/gemini';
import { getAdminSession } from '@/lib/proctor/session';
import { resolveCampusUser } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const admin = getAdminSession(req);
    const user = await resolveCampusUser(req);
    if (!admin && user?.role !== 'mentor') {
      return NextResponse.json({ error: 'Unauthorized. Mentor or Admin session required.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    const { title, description, durationSeconds, transcript } = body;

    if (typeof title !== 'string' || !title.trim() || title.trim().length > 300) {
      return NextResponse.json({ error: 'Video or module title is required' }, { status: 400 });
    }
    if (description != null && typeof description !== 'string') {
      return NextResponse.json({ error: 'Invalid description field' }, { status: 400 });
    }
    if (transcript != null && (typeof transcript !== 'string' || transcript.length > 200000)) {
      return NextResponse.json({ error: 'Transcript must be a string under 200,000 characters' }, { status: 400 });
    }
    if (durationSeconds != null && (!Number.isSafeInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 43200)) {
      return NextResponse.json({ error: 'Enter a positive duration in seconds.' }, { status: 400 });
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
