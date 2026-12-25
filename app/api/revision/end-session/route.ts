import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { learner } from '@/lib/auth/learner';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const userId = learner(req);
    const body = await req.json().catch(() => null);
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
    const status = body?.status === 'abandoned' ? 'abandoned' : body?.status === 'completed' || !body?.status ? 'completed' : null;

    if (!sessionId || !status) {
      return NextResponse.json({ error: 'Valid sessionId and status are required' }, { status: 400 });
    }

    const existing = await db.revisionSession.findFirst({
      where: { id: sessionId, user_id: userId },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Revision session not found' }, { status: 404 });
    }

    const session = await db.revisionSession.update({
      where: { id: sessionId },
      data: {
        status,
        completed_at: new Date(),
        updated_at: new Date(),
      },
    });

    return NextResponse.json({ session });
  } catch (error: any) {
    console.error('[API /api/revision/end-session Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to end session' },
      { status: 500 },
    );
  }
}
