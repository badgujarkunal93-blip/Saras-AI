import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const session = getStudentSession(req);
    const body = await req.json();
    const {
      moduleId,
      userId = session?.studentId || 'default_user',
      userName = session?.name || 'Student',
      currentTimestampSec,
      playbackState, // 'playing' | 'paused'
      faceDetected,
    } = body;

    if (!moduleId) {
      return NextResponse.json({ error: 'moduleId is required' }, { status: 400 });
    }

    const currentSec = Math.max(0, Math.floor(Number(currentTimestampSec) || 0));

    // Get or create progress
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

    // Anti-scrubbing / seek validation:
    // If client claims a timestamp > max_watched_sec + 5 without having watched it, cap it
    const allowedMax = Math.max(progress.max_watched_sec, currentSec);
    let newMaxWatched = progress.max_watched_sec;

    if (playbackState === 'playing' && faceDetected) {
      // Normal playback advancement allowed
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
  } catch (error: any) {
    console.error('[API /api/proctor/heartbeat Error]:', error);
    return NextResponse.json({ error: error?.message || 'Heartbeat sync failed' }, { status: 500 });
  }
}
