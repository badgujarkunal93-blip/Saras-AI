import { learner } from '@/lib/auth/learner';
// app/api/proctor/flags/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

const VALID_FLAGS = new Set([
  'NO_FACE',
  'MULTIPLE_FACES',
  'SUSPICIOUS_HEAD_MOVEMENT',
  'POSSIBLE_PHONE_DETECTED',
  'TAB_SWITCH',
  'FULLSCREEN_EXIT',
  'SEEK_ATTEMPT',
  'SPEED_TAMPER',
  'COPY_PASTE',
  'CAMERA_OFF',
  'CAMERA_DISCONNECTED',
]);

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const userId = learner(req);
    const body = await req.json();
    const {
      sessionId,
      moduleId,
      userName = user?.name || 'Student',
      flagType,
      severity = 'medium',
      confidence = 0.9,
      videoTimestampSec = 0,
      details = '',
      actionTaken = 'logged',
    } = body;

    if (!flagType || !VALID_FLAGS.has(flagType)) {
      return NextResponse.json({ error: `Invalid flag type: ${flagType}` }, { status: 400 });
    }

    if(sessionId && !await db.videoPlaybackSession.findUnique({where:{id:sessionId,user_id:userId}}))return NextResponse.json({error:'Unknown session'},{status:404})
    // Persist proctor flag with confidence and severity
    const flag = await db.proctorFlag.create({
      data: {
        user_id: userId,
        user_name: userName,
        module_id: moduleId || null,
        session_id: sessionId || null,
        flag_type: flagType,
        severity: ['low', 'medium', 'high'].includes(severity) ? severity : 'medium',
        confidence: typeof confidence === 'number' ? Math.max(0, Math.min(1, confidence)) : 0.9,
        video_timestamp_sec: Math.max(0, Math.floor(Number(videoTimestampSec) || 0)),
        details: details?.slice(0, 500) || null,
        action_taken: actionTaken,
        review_status: 'pending',
      },
    });

    // If linked to a playback session, increment suspicious events count
    if (sessionId) {
      await db.videoPlaybackSession.update({
        where: { id: sessionId, user_id:userId },
        data: { suspicious_events_count: { increment: 1 } },
      }).catch(() => {});
    }

    // Real-Time Notification: If high severity (e.g., phone detected or multiple faces), alert administrators
    if (severity === 'high' || flagType === 'POSSIBLE_PHONE_DETECTED' || flagType === 'MULTIPLE_FACES') {
      const admins = await db.userProfile.findMany({
        where: { role: { in: ['admin', 'mentor'] } },
        select: { user_id: true },
      });

      for (const adm of admins) {
        await db.notification.create({
          data: {
            user_id: adm.user_id,
            title: `Proctor Alert: ${flagType.replace(/_/g, ' ')} (${userName})`,
            message: `Observable signal detected at ${Math.floor(videoTimestampSec / 60)}:${(videoTimestampSec % 60).toString().padStart(2, '0')} (${(confidence * 100).toFixed(0)}% confidence): ${details || flagType}`,
            type: 'proctor_flag',
            link_url: `/admin?tab=monitor&flag=${flag.id}`,
          },
        }).catch(() => {});
      }
    }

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
        // Low severity deducts 2%, Medium 5%, High 10%
        const deduction = severity === 'high' ? 10 : severity === 'medium' ? 5 : 2;
        const newScore = Math.max(20, progress.focus_integrity_score - deduction);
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
      severity: flag.severity,
      confidence: flag.confidence,
      totalFlags: progress?.total_flags ?? 1,
      focusIntegrityScore: progress?.focus_integrity_score ?? 95,
      status: progress?.status ?? 'in_progress',
    });
  } catch (error: any) {
    console.error('[API /api/proctor/flags Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to log proctor flag' }, { status: 500 });
  }
}
