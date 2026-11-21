// app/api/admin/policy/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireRole, logAuditAction } from '@/lib/auth/rbac';
import { getPointsConfig, getProctorPolicy } from '@/lib/proctor/playbackSession';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const [pointsConfig, proctorPolicy] = await Promise.all([
      getPointsConfig(),
      getProctorPolicy(),
    ]);

    return NextResponse.json({
      pointsConfig,
      proctorPolicy,
    });
  } catch (error: any) {
    console.error('[API /api/admin/policy GET Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch policy' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin']);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const { pointsConfig, proctorPolicy } = body;

    let updatedPoints = null;
    let updatedPolicy = null;

    if (pointsConfig) {
      updatedPoints = await db.pointsConfig.upsert({
        where: { id: 'default_points_config' },
        create: {
          id: 'default_points_config',
          video_points: Number(pointsConfig.video_points ?? 100),
          quiz_points: Number(pointsConfig.quiz_points ?? 50),
          task_points: Number(pointsConfig.task_points ?? 75),
          module_points: Number(pointsConfig.module_points ?? 150),
          on_time_bonus: Number(pointsConfig.on_time_bonus ?? 25),
          clean_session_bonus: Number(pointsConfig.clean_session_bonus ?? 25),
          optional_challenge: Number(pointsConfig.optional_challenge ?? 50),
          updated_at: new Date(),
        },
        update: {
          video_points: Number(pointsConfig.video_points ?? 100),
          quiz_points: Number(pointsConfig.quiz_points ?? 50),
          task_points: Number(pointsConfig.task_points ?? 75),
          module_points: Number(pointsConfig.module_points ?? 150),
          on_time_bonus: Number(pointsConfig.on_time_bonus ?? 25),
          clean_session_bonus: Number(pointsConfig.clean_session_bonus ?? 25),
          optional_challenge: Number(pointsConfig.optional_challenge ?? 50),
          updated_at: new Date(),
        },
      });
    }

    if (proctorPolicy) {
      updatedPolicy = await db.proctorPolicyConfig.upsert({
        where: { id: 'default_proctor_policy' },
        create: {
          id: 'default_proctor_policy',
          allow_pause: Boolean(proctorPolicy.allow_pause ?? true),
          require_fullscreen: Boolean(proctorPolicy.require_fullscreen ?? false),
          max_violation_threshold: Number(proctorPolicy.max_violation_threshold ?? 3),
          action_on_threshold: proctorPolicy.action_on_threshold || 'restart',
          phone_detection_enabled: Boolean(proctorPolicy.phone_detection_enabled ?? true),
          min_confidence: Number(proctorPolicy.min_confidence ?? 0.70),
          updated_at: new Date(),
        },
        update: {
          allow_pause: Boolean(proctorPolicy.allow_pause ?? true),
          require_fullscreen: Boolean(proctorPolicy.require_fullscreen ?? false),
          max_violation_threshold: Number(proctorPolicy.max_violation_threshold ?? 3),
          action_on_threshold: proctorPolicy.action_on_threshold || 'restart',
          phone_detection_enabled: Boolean(proctorPolicy.phone_detection_enabled ?? true),
          min_confidence: Number(proctorPolicy.min_confidence ?? 0.70),
          updated_at: new Date(),
        },
      });
    }

    await logAuditAction(
      authCheck.user,
      'UPDATE_SYSTEM_POLICIES',
      'Config',
      'default',
      { pointsUpdated: !!updatedPoints, policyUpdated: !!updatedPolicy }
    );

    return NextResponse.json({
      success: true,
      pointsConfig: updatedPoints,
      proctorPolicy: updatedPolicy,
    });
  } catch (error: any) {
    console.error('[API /api/admin/policy PATCH Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to update policy' },
      { status: 500 }
    );
  }
}
