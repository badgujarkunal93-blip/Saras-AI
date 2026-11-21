// app/api/leaderboard/fy/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const batchId = searchParams.get('batchId');
    const timeframe = searchParams.get('timeframe') || 'overall'; // 'overall' | 'weekly' | 'monthly'

    const currentUser = await resolveCampusUser(req);

    // Filter by timeframe for point transactions if needed
    let dateFilter: Date | undefined;
    if (timeframe === 'weekly') {
      dateFilter = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeframe === 'monthly') {
      dateFilter = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    // Query students
    const studentWhere: any = { role: 'student' };
    if (batchId && batchId !== 'all') {
      studentWhere.batch_id = batchId;
    }

    const students = await db.userProfile.findMany({
      where: studentWhere,
      include: {
        batch: { select: { id: true, code: true, name: true, division: true } },
        progress: {
          select: {
            video_completed_at: true,
            assignment_submitted_at: true,
            quiz_points: true,
            total_flags: true,
            status: true,
          },
        },
        transactions: {
          where: dateFilter ? { created_at: { gte: dateFilter } } : undefined,
          select: {
            points: true,
            activity_type: true,
            created_at: true,
          },
        },
      },
    });

    // Also get all FY Batches for filter dropdown
    const batches = await db.fYBatch.findMany({
      select: { id: true, code: true, name: true, division: true },
      orderBy: { code: 'asc' },
    });

    // Process students
    const leaderboardEntries = students.map((s) => {
      // Calculate timeframe points if weekly/monthly, else use s.points
      let totalPoints = s.points;
      if (dateFilter) {
        totalPoints = s.transactions.reduce((acc, t) => acc + t.points, 0);
      }

      let completedModules = 0;
      let completedAssignments = 0;
      let totalQuizPoints = 0;
      let totalFlags = 0;
      let earliestCompletionTime: number | null = null;
      let latestCompletionTime: number | null = null;
      let isUnderReview = false;

      for (const p of s.progress) {
        if (p.video_completed_at) {
          completedModules += 1;
          const compTime = new Date(p.video_completed_at).getTime();
          earliestCompletionTime = earliestCompletionTime
            ? Math.min(earliestCompletionTime, compTime)
            : compTime;
          latestCompletionTime = latestCompletionTime
            ? Math.max(latestCompletionTime, compTime)
            : compTime;
        }

        if (p.assignment_submitted_at) {
          completedAssignments += 1;
        }

        totalQuizPoints += p.quiz_points;
        totalFlags += p.total_flags;

        if (p.total_flags > 3 || p.status === 'under_review') {
          isUnderReview = true;
        }
      }

      // Also check if any recent transactions had clean session bonus
      const cleanBonusCount = s.transactions.filter(
        (t) => t.activity_type === 'clean_session'
      ).length;

      return {
        userId: s.user_id,
        userName: s.name || 'Student',
        email: s.email,
        division: s.division || s.batch?.division || 'Div 1',
        batchCode: s.batch?.code || 'FY-2026',
        batchName: s.batch?.name || 'FY Engineering',
        totalPoints,
        completedModules,
        completedAssignments,
        totalQuizPoints,
        totalFlags,
        cleanBonusCount,
        isUnderReview,
        earliestCompletionTime,
        latestCompletionTime,
        isCurrentUser: currentUser ? currentUser.id === s.user_id : false,
      };
    });

    // Sort completionist logic:
    // 1. Normal verified students vs Under Review (Under Review loses priority)
    // 2. Total points (DESC)
    // 3. Completed deliverables (completedModules + completedAssignments DESC)
    // 4. Earliest completion timestamp (ASC - server-authoritative speed tiebreaker)
    // 5. Quiz points (DESC)
    leaderboardEntries.sort((a, b) => {
      // 1. Integrity Gate
      if (a.isUnderReview !== b.isUnderReview) {
        return a.isUnderReview ? 1 : -1;
      }

      // 2. Total Points
      if (b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }

      // 3. Total Completed Deliverables
      const totalItemsA = a.completedModules + a.completedAssignments;
      const totalItemsB = b.completedModules + b.completedAssignments;
      if (totalItemsB !== totalItemsA) {
        return totalItemsB - totalItemsA;
      }

      // 4. Speed Rank Tiebreaker (Earliest completion time)
      if (a.latestCompletionTime && b.latestCompletionTime) {
        if (a.latestCompletionTime !== b.latestCompletionTime) {
          return a.latestCompletionTime - b.latestCompletionTime;
        }
      } else if (a.latestCompletionTime && !b.latestCompletionTime) {
        return -1;
      } else if (!a.latestCompletionTime && b.latestCompletionTime) {
        return 1;
      }

      // 5. Total Quiz Points
      return b.totalQuizPoints - a.totalQuizPoints;
    });

    const ranked = leaderboardEntries.map((item, idx) => ({
      rank: idx + 1,
      ...item,
    }));

    const top3 = ranked.slice(0, 3);
    const currentUserRank = ranked.find((r) => r.isCurrentUser);

    return NextResponse.json({
      leaderboard: ranked,
      podium: top3,
      currentUserRank,
      batches,
      totalStudents: ranked.length,
      timeframe,
    });
  } catch (error: any) {
    console.error('[API /api/leaderboard/fy GET Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch FY leaderboard' },
      { status: 500 }
    );
  }
}
