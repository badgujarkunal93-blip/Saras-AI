// app/api/fy/dashboard/route.ts
// Aggregated data endpoint for the dedicated FY Student Dashboard

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const userId = user?.id || 'usr_sukrut';

    // 1. Fetch user profile
    let profile = await db.userProfile.findFirst({
      where: { user_id: userId },
      include: { batch: true },
    });

    if (!profile) {
      profile = await db.userProfile.create({
        data: {
          user_id: userId,
          name: user?.name || 'Student',
          email: user?.email || `${userId}@saras.ai`,
          role: 'student',
          points: 100,
        },
        include: { batch: true },
      });
    }

    // 2. Fetch assigned room and modules
    const room = await db.room.findFirst({
      orderBy: { created_at: 'desc' },
      include: {
        modules: {
          include: {
            segments: { orderBy: { segment_index: 'asc' } },
            submissions: { where: { user_id: userId } },
            progress: { where: { user_id: userId } },
          },
          orderBy: { created_at: 'asc' },
        },
        channels: {
          where: { is_archived: false },
          orderBy: { order_index: 'asc' },
        },
      },
    });

    const modules = room?.modules || [];
    let completedVideosCount = 0;
    let totalVideosCount = modules.length;

    const enrichedModules = modules.map((m) => {
      const p = m.progress[0];
      const isCompleted = p?.status === 'completed';
      if (isCompleted) completedVideosCount++;

      return {
        id: m.id,
        title: m.title,
        description: m.description,
        video_url: m.video_url,
        total_duration_sec: m.total_duration_sec,
        deadline_at: m.deadline_at,
        assignment_prompt: m.assignment_prompt,
        assignment_deadline_at: m.assignment_deadline_at,
        segmentCount: m.segments.length,
        completedSegments: p ? (() => {
          try {
            return JSON.parse(p.completed_segments || '[]');
          } catch {
            return [];
          }
        })() : [],
        status: isCompleted ? 'completed' : p ? 'in_progress' : 'pending',
        quiz_points: p?.quiz_points || 0,
        submission: m.submissions[0] || null,
      };
    });

    const overallCompletionPct = totalVideosCount > 0
      ? Math.round((completedVideosCount / totalVideosCount) * 100)
      : 0;

    // 3. User's Proctor Flags and Integrity
    const [flags, sessions, pointTransactions] = await Promise.all([
      db.proctorFlag.findMany({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
        take: 10,
        include: { module: { select: { title: true } } },
      }),
      db.videoPlaybackSession.findMany({
        where: { user_id: userId },
        orderBy: { session_start_time: 'desc' },
        take: 5,
        include: { module: { select: { title: true } } },
      }),
      db.pointTransaction.findMany({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
        take: 10,
      }),
    ]);

    // Calculate Focus Integrity Score
    const totalFlagsCount = flags.length;
    const focusIntegrityScore = Math.max(20, 100 - totalFlagsCount * 5);

    // 4. Calculate Leaderboard Position
    // Ranks by: 1. completed_count DESC; 2. total points DESC
    const allStudentProgress = await db.studentProgress.groupBy({
      by: ['user_id', 'user_name'],
      where: { status: 'completed' },
      _count: { module_id: true },
      _sum: { quiz_points: true },
    });

    // Sort by count desc, then sum desc
    const sortedRanks = allStudentProgress.sort((a, b) => {
      const countDiff = (b._count.module_id || 0) - (a._count.module_id || 0);
      if (countDiff !== 0) return countDiff;
      return (b._sum.quiz_points || 0) - (a._sum.quiz_points || 0);
    });

    const rankIndex = sortedRanks.findIndex((s) => s.user_id === userId);
    const currentRank = rankIndex >= 0 ? rankIndex + 1 : sortedRanks.length + 1;

    // Top 3 preview
    const topThree = sortedRanks.slice(0, 3).map((r, i) => ({
      rank: i + 1,
      userId: r.user_id,
      name: r.user_name || 'Student',
      completedModules: r._count.module_id || 0,
      points: r._sum.quiz_points || 0,
    }));

    // 5. Recent Announcements
    const announcementChannel = room?.channels?.find((c) => c.type === 'announcement' || c.name === 'announcements');
    let announcements: any[] = [];
    if (announcementChannel) {
      announcements = await db.channelMessage.findMany({
        where: { channel_id: announcementChannel.id, is_deleted: false },
        orderBy: { created_at: 'desc' },
        take: 3,
      });
    }

    // 6. Next uncompleted module for "Continue Learning"
    const nextModule = enrichedModules.find((m) => m.status !== 'completed') || enrichedModules[0] || null;

    return NextResponse.json({
      user: {
        id: profile.user_id,
        name: profile.name,
        email: profile.email,
        role: profile.role,
        points: profile.points,
        batch: profile.batch?.name || 'FY 2026 Batch Alpha',
        division: profile.division || 'Division 1',
      },
      stats: {
        overallCompletionPct,
        totalPoints: profile.points,
        completedVideosCount,
        totalVideosCount,
        currentRank,
        totalStudentsCount: Math.max(sortedRanks.length, 1),
        focusIntegrityScore,
        totalFlagsCount,
      },
      nextModule,
      assignedModules: enrichedModules,
      flags,
      recentSessions: sessions,
      pointTransactions,
      topThreeLeaderboard: topThree,
      announcements,
      roomCode: room?.code || 'VTX-94A',
      roomTitle: room?.title || 'Vertex GDNA: Deep Learning',
    });
  } catch (error: any) {
    console.error('[API /api/fy/dashboard Error]:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
