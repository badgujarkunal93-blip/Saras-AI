// app/api/proctor/complete/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { resolveCampusUser } from '@/lib/auth/rbac';
import {db} from '@/lib/db'
import { completeVideoSession } from '@/lib/proctor/playbackSession';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const body = await req.json();

    const sessionId = body.sessionId;
    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    if(!user || !await db.videoPlaybackSession.findUnique({where:{id:sessionId,user_id:user.id}}))return NextResponse.json({error:'Unknown session'},{status:404})
    const result = await completeVideoSession({ sessionId });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error('[API /api/proctor/complete Error]:', error);
    return NextResponse.json({ error: error.message || 'Video completion verification failed' }, { status: 400 });
  }
}
