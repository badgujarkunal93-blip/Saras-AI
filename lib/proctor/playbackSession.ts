// lib/proctor/playbackSession.ts
// Server-Authoritative Video Playback Session & Points Transaction Engine

import { db } from '@/lib/db';
import { logAuditAction } from '@/lib/auth/rbac';

export interface PlaybackHeartbeatResult {
  valid: boolean;
  permittedPositionSec: number;
  actualElapsedSec: number;
  completionStatus: string;
  actionTaken?: 'none' | 'warn' | 'pause' | 'restart';
  warningMessage?: string;
  suspiciousCount: number;
}

/**
 * Get or initialize system points configuration
 */
export async function getPointsConfig() {
  let config = await db.pointsConfig.findUnique({
    where: { id: 'default_points_config' },
  });

  if (!config) {
    config = await db.pointsConfig.create({
      data: {
        id: 'default_points_config',
        video_points: 100,
        quiz_points: 50,
        task_points: 75,
        module_points: 150,
        on_time_bonus: 25,
        clean_session_bonus: 25,
        optional_challenge: 50,
      },
    });
  }

  return config;
}

/**
 * Get or initialize system proctoring policy
 */
export async function getProctorPolicy() {
  let policy = await db.proctorPolicyConfig.findUnique({
    where: { id: 'default_proctor_policy' },
  });

  if (!policy) {
    policy = await db.proctorPolicyConfig.create({
      data: {
        id: 'default_proctor_policy',
        allow_pause: true,
        require_fullscreen: false,
        max_violation_threshold: 3,
        action_on_threshold: 'restart',
        phone_detection_enabled: true,
        min_confidence: 0.7,
      },
    });
  }

  return policy;
}

/**
 * Start or resume a server-authoritative playback session
 */
export async function startPlaybackSession(params: {
  userId: string;
  userName?: string;
  moduleId: string;
}) {
  const { userId, userName = 'Student', moduleId } = params;

  // 1. Verify module exists
  const moduleData = await db.module.findUnique({
    where: { id: moduleId },
    include: { segments: { orderBy: { segment_index: 'asc' } } },
  });

  if (!moduleData) {
    throw new Error('Module not found');
  }

  // 2. Fetch policies
  const policy = await getProctorPolicy();

  // 3. Look for active session or create new one
  let session = await db.videoPlaybackSession.findFirst({
    where: {
      user_id: userId,
      module_id: moduleId,
      completion_status: 'in_progress',
    },
    orderBy: { created_at: 'desc' },
  });

  if (!session) {
    session = await db.videoPlaybackSession.create({
      data: {
        user_id: userId,
        user_name: userName,
        module_id: moduleId,
        current_position_sec: 0,
        actual_elapsed_sec: 0,
        completion_status: 'in_progress',
      },
    });
  }

  return {
    sessionId: session.id,
    currentPositionSec: session.current_position_sec,
    actualElapsedSec: session.actual_elapsed_sec,
    totalDurationSec: moduleData.total_duration_sec,
    restartCount: session.restart_count,
    policy: {
      allowPause: policy.allow_pause,
      requireFullscreen: policy.require_fullscreen,
      maxViolationThreshold: policy.max_violation_threshold,
      actionOnThreshold: policy.action_on_threshold,
      phoneDetectionEnabled: policy.phone_detection_enabled,
      minConfidence: policy.min_confidence,
    },
  };
}

/**
 * Process incoming playback heartbeat with elapsed time & sequential progress validation
 */
export async function processPlaybackHeartbeat(params: {
  sessionId: string;
  clientTimestampSec: number;
  playbackState: 'playing' | 'paused';
  facePresent: boolean;
}): Promise<PlaybackHeartbeatResult> {
  const { sessionId, clientTimestampSec, playbackState, facePresent } = params;

  const session = await db.videoPlaybackSession.findUnique({
    where: { id: sessionId },
    include: { module: true },
  });

  if (!session) {
    throw new Error('Playback session not found');
  }

  if (session.completion_status === 'completed') {
    return {
      valid: true,
      permittedPositionSec: session.module.total_duration_sec,
      actualElapsedSec: session.actual_elapsed_sec,
      completionStatus: 'completed',
      suspiciousCount: session.suspicious_events_count,
    };
  }

  const now = new Date();
  const timeSinceLastHeartbeatSec = Math.max(
    0.1,
    (now.getTime() - new Date(session.last_heartbeat_time).getTime()) / 1000
  );

  const policy = await getProctorPolicy();
  const positionDelta = clientTimestampSec - session.current_position_sec;

  let isValid = true;
  let rejectionReason: string | null = null;
  let actionTaken: 'none' | 'warn' | 'pause' | 'restart' = 'none';
  let warningMessage: string | undefined = undefined;
  let newPosition = session.current_position_sec;
  let newElapsed = session.actual_elapsed_sec;
  let newSuspicious = session.suspicious_events_count;
  let newRestarts = session.restart_count;

  // Validation 1: Forward Scrubbing / Seeking Detection
  // If client jumped ahead faster than allowable playback speed + buffer allowance
  const maxAllowableProgression = playbackState === 'playing' ? timeSinceLastHeartbeatSec * 1.35 + 2 : 1;

  if (positionDelta > maxAllowableProgression) {
    isValid = false;
    rejectionReason = `Seek forward jump detected (${positionDelta.toFixed(1)}s > ${maxAllowableProgression.toFixed(1)}s allowable)`;
    newSuspicious += 1;

    // Log proctor flag
    await db.proctorFlag.create({
      data: {
        user_id: session.user_id,
        user_name: session.user_name,
        module_id: session.module_id,
        session_id: session.id,
        flag_type: 'PLAYBACK_SEEK_ATTEMPT',
        severity: 'high',
        confidence: 0.99,
        video_timestamp_sec: Math.floor(clientTimestampSec),
        details: `Client jumped forward by ${positionDelta.toFixed(1)}s without elapsed playback time`,
        action_taken: 'paused',
      },
    });

    // Check violation threshold
    if (newSuspicious >= policy.max_violation_threshold) {
      if (policy.action_on_threshold === 'restart') {
        newPosition = 0;
        newRestarts += 1;
        actionTaken = 'restart';
        warningMessage = 'Excessive playback violations detected. Video has been restarted from 00:00.';
      } else {
        actionTaken = 'pause';
        warningMessage = 'Playback paused due to policy violations. Resume from verified position.';
      }
    } else {
      actionTaken = 'warn';
      warningMessage = 'Forward seeking is disabled. Playback snapped back to verified position.';
    }
  } else if (playbackState === 'playing' && facePresent) {
    // Normal sequential playback
    newPosition = Math.max(session.current_position_sec, clientTimestampSec);
    newElapsed += Math.floor(timeSinceLastHeartbeatSec);
  } else if (positionDelta < 0) {
    // Allow rewinding (watching backwards is legitimate review)
    newPosition = Math.max(0, clientTimestampSec);
  }

  // Record heartbeat in database
  await db.videoHeartbeat.create({
    data: {
      session_id: session.id,
      client_timestamp_sec: Math.floor(clientTimestampSec),
      playback_state: playbackState,
      face_present: facePresent,
      is_valid: isValid,
      rejection_reason: rejectionReason,
    },
  });

  // Update session record
  const updatedSession = await db.videoPlaybackSession.update({
    where: { id: session.id },
    data: {
      current_position_sec: Math.floor(newPosition),
      actual_elapsed_sec: newElapsed,
      last_heartbeat_time: now,
      suspicious_events_count: newSuspicious,
      restart_count: newRestarts,
    },
  });

  return {
    valid: isValid,
    permittedPositionSec: updatedSession.current_position_sec,
    actualElapsedSec: updatedSession.actual_elapsed_sec,
    completionStatus: updatedSession.completion_status,
    actionTaken,
    warningMessage,
    suspiciousCount: updatedSession.suspicious_events_count,
  };
}

/**
 * Server-authoritative video completion & transactional point award
 */
export async function completeVideoSession(params: {
  sessionId: string;
}): Promise<{
  success: boolean;
  pointsEarned: number;
  breakdown: Record<string, number>;
  message: string;
}> {
  const { sessionId } = params;

  return await db.$transaction(async (tx) => {
    const session = await tx.videoPlaybackSession.findUnique({
      where: { id: sessionId },
      include: { module: true },
    });

    if (!session) {
      throw new Error('Session not found');
    }

    if (session.completion_status === 'completed') {
      return {
        success: true,
        pointsEarned: 0,
        breakdown: {},
        message: 'Video already verified as completed. Duplicate completion points are prevented.',
      };
    }

    const totalDuration = session.module.total_duration_sec;
    const minRequiredElapsed = Math.floor(totalDuration * 0.85); // Must have actually elapsed at least 85% of duration

    if (session.actual_elapsed_sec < minRequiredElapsed) {
      throw new Error(
        `Insufficient playback time (${session.actual_elapsed_sec}s / ${minRequiredElapsed}s required). Watch the video in its entirety.`
      );
    }

    const pointsConfig = await tx.pointsConfig.findUnique({
      where: { id: 'default_points_config' },
    });

    const videoPoints = pointsConfig?.video_points ?? 100;
    const onTimeBonus = pointsConfig?.on_time_bonus ?? 25;
    const cleanSessionBonus = pointsConfig?.clean_session_bonus ?? 25;

    let totalPoints = videoPoints;
    const breakdown: Record<string, number> = {
      base_video: videoPoints,
    };

    // Check if on-time
    const now = new Date();
    const isOnTime = now.getTime() <= new Date(session.module.deadline_at).getTime();
    if (isOnTime) {
      totalPoints += onTimeBonus;
      breakdown.on_time_bonus = onTimeBonus;
    }

    // Check if clean session (no suspicious flags logged)
    if (session.suspicious_events_count === 0) {
      totalPoints += cleanSessionBonus;
      breakdown.clean_session_bonus = cleanSessionBonus;
    }

    // 1. Mark session completed
    await tx.videoPlaybackSession.update({
      where: { id: session.id },
      data: {
        completion_status: 'completed',
        session_end_time: now,
      },
    });

    // 2. Record PointTransaction (ensuring trace audit)
    await tx.pointTransaction.create({
      data: {
        user_id: session.user_id,
        user_name: session.user_name,
        amount: totalPoints,
        activity_type: 'video_completion',
        reference_id: session.module_id,
        description: `Verified completion of "${session.module.title}" (${Object.entries(breakdown)
          .map(([k, v]) => `${k}: +${v}`)
          .join(', ')})`,
      },
    });

    // 3. Update UserProfile total points
    const profile = await tx.userProfile.findFirst({
      where: { user_id: session.user_id },
    });

    if (profile) {
      await tx.userProfile.update({
        where: { id: profile.id },
        data: {
          points: profile.points + totalPoints,
        },
      });
    }

    // 4. Update StudentProgress
    await tx.studentProgress.upsert({
      where: {
        user_id_module_id: {
          user_id: session.user_id,
          module_id: session.module_id,
        },
      },
      create: {
        user_id: session.user_id,
        user_name: session.user_name,
        module_id: session.module_id,
        max_watched_sec: totalDuration,
        status: 'completed',
        video_completed_at: now,
        quiz_points: totalPoints,
      },
      update: {
        max_watched_sec: totalDuration,
        status: 'completed',
        video_completed_at: now,
      },
    });

    return {
      success: true,
      pointsEarned: totalPoints,
      breakdown,
      message: `Verified video completion! +${totalPoints} points awarded.`,
    };
  });
}
