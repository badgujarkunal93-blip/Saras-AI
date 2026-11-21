// app/api/proctor/session/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { resolveCampusUser } from '@/lib/auth/rbac';
import { startPlaybackSession } from '@/lib/proctor/playbackSession';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const body = await req.json();

    const moduleId = body.moduleId;
    if (!moduleId) {
      return NextResponse.json({ error: 'moduleId is required' }, { status: 400 });
    }

    const userId = user?.id || body.userId || 'guest_student';
    const userName = user?.name || body.userName || 'Student';

    const sessionData = await startPlaybackSession({
      userId,
      userName,
      moduleId,
    });

    return NextResponse.json({ success: true, ...sessionData });
  } catch (error: any) {
    console.error('[API /api/proctor/session Error]:', error);
    return NextResponse.json({ error: error.message || 'Failed to start playback session' }, { status: 500 });
  }
}
