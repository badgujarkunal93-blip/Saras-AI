// app/api/proctor/heartbeat/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { resolveCampusUser } from '@/lib/auth/rbac';
import { processPlaybackHeartbeat } from '@/lib/proctor/playbackSession';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const body = await req.json();

    const {
      sessionId,
      moduleId,

      userName = user?.name || 'Student',
      currentTimestampSec = 0,
      playbackState = 'playing',
      faceDetected = true,
    } = body;

    if(!user)return NextResponse.json({error:'Missing session'},{status:401})
    const userId=user.id
    if(sessionId && !await db.videoPlaybackSession.findUnique({where:{id:sessionId,user_id:userId}}))return NextResponse.json({error:'Unknown session'},{status:404})
    const currentSec = Math.max(0, Math.floor(Number(currentTimestampSec) || 0));

    // If active session ID provided, validate via server-authoritative session engine
    if (sessionId) {
      try {
        const result = await processPlaybackHeartbeat({
          sessionId,
          clientTimestampSec: currentSec,
          playbackState,
          facePresent: !!faceDetected,
        });

        return NextResponse.json({
          ok: true,
          ...result,
        });
      } catch (err: any) {
        console.warn('[Heartbeat Session Warning]:', err.message);
      }
    }

    // Fallback sync for backwards compatibility
    if (moduleId) {
      let progress = await db.studentProgress.findUnique({
        where: {
          user_id_module_id: {
            user_id: userId,
            module_id: moduleId,
          },
        },
      });

      if (!progress) {
        progress = await db.studentProgress.create({
          data: {
            user_id: userId,
            user_name: userName,
            module_id: moduleId,
            current_segment_index: 0,
            max_watched_sec: currentSec,
            completed_segments: '[]',
            quiz_points: 0,
            focus_integrity_score: 100,
            status: 'in_progress',
          },
        });
      }

      let newMaxWatched = progress.max_watched_sec;
      if (playbackState === 'playing' && faceDetected) {
        if (currentSec <= progress.max_watched_sec + 6) {
          newMaxWatched = Math.max(progress.max_watched_sec, currentSec);
        }
      }

      const updated = await db.studentProgress.update({
        where: { id: progress.id },
        data: {
          max_watched_sec: newMaxWatched,
          last_active_at: new Date(),
        },
      });

      return NextResponse.json({
        ok: true,
        max_watched_sec: updated.max_watched_sec,
        current_segment_index: updated.current_segment_index,
        focus_integrity_score: updated.focus_integrity_score,
        status: updated.status,
      });
    }

    return NextResponse.json({ error: 'sessionId or moduleId required' }, { status: 400 });
  } catch (error: any) {
    console.error('[API /api/proctor/heartbeat Error]:', error);
    return NextResponse.json({ error: error?.message || 'Heartbeat sync failed' }, { status: 500 });
  }
}
