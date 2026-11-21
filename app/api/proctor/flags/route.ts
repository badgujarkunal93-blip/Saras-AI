import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

const VALID_FLAGS = new Set([
  'NO_FACE',
  'MULTIPLE_FACES',
  'TAB_SWITCH',
  'FULLSCREEN_EXIT',
  'SEEK_ATTEMPT',
  'SPEED_TAMPER',
  'COPY_PASTE',
  'CAMERA_OFF',
]);

export async function POST(req: NextRequest) {
  try {
    const session = getStudentSession(req);
    const body = await req.json();
    const {
      moduleId,
      userId = session?.studentId || 'default_user',
      userName = session?.name || 'Student',
      flagType,
      videoTimestampSec = 0,
      details = '',
    } = body;

    if (!flagType || !VALID_FLAGS.has(flagType)) {
      return NextResponse.json({ error: `Invalid flag type: ${flagType}` }, { status: 400 });
    }

    // Persist proctor flag
    const flag = await db.proctorFlag.create({
      data: {
        user_id: userId,
        user_name: userName,
        module_id: moduleId || null,
        flag_type: flagType,
        video_timestamp_sec: Math.max(0, Math.floor(Number(videoTimestampSec) || 0)),
        details: details?.slice(0, 500) || null,
        review_status: 'pending',
      },
    });

    // Update student progress statistics and recalculate integrity score
    let progress = null;
    if (moduleId) {
      progress = await db.studentProgress.findUnique({
        where: {
          user_id_module_id: {
            user_id: userId,
            module_id: moduleId,
          },
        },
      });

      if (progress) {
        const newTotalFlags = progress.total_flags + 1;
        // Deduct 5% per flag down to minimum 20%
        const newScore = Math.max(20, 100 - newTotalFlags * 5);
        // If more than 3 flags, mark as 'under_review'
        const newStatus = newTotalFlags > 3 ? 'under_review' : progress.status;

        progress = await db.studentProgress.update({
          where: { id: progress.id },
          data: {
            total_flags: newTotalFlags,
            focus_integrity_score: newScore,
            status: newStatus,
            last_active_at: new Date(),
          },
        });
      }
    }

    return NextResponse.json({
      ok: true,
      flagId: flag.id,
      totalFlags: progress?.total_flags ?? 1,
      focusIntegrityScore: progress?.focus_integrity_score ?? 95,
      status: progress?.status ?? 'in_progress',
    });
  } catch (error: any) {
    console.error('[API /api/proctor/flags Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to log proctor flag' }, { status: 500 });
  }
}
