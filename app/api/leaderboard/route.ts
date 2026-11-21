import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('roomCode');
    const moduleId = searchParams.get('moduleId');

    let whereClause: any = {};
    if (moduleId) {
      whereClause.module_id = moduleId;
    } else if (roomCode) {
      const room = await db.room.findUnique({
        where: { code: roomCode.trim().toUpperCase() },
        select: { id: true },
      });
      if (room) {
        whereClause.module = { room_id: room.id };
      }
    }

    const progressRecords = await db.studentProgress.findMany({
      where: whereClause,
      include: {
        module: {
          select: {
            id: true,
            title: true,
            deadline_at: true,
            assignment_deadline_at: true,
            room: { select: { code: true, title: true } },
          },
        },
      },
    });

    // Aggregate by student user_id
    const studentMap = new Map<
      string,
      {
        userId: string;
        userName: string;
        completedModules: number;
        completedAssignments: number;
        totalQuizPoints: number;
        totalFlags: number;
        focusIntegrityScoreAvg: number;
        isUnderReview: boolean;
        earliestCompletionTime: number | null;
        latestCompletionTime: number | null;
      }
    >();

    for (const p of progressRecords) {
      const existing = studentMap.get(p.user_id) || {
        userId: p.user_id,
        userName: p.user_name || 'Student',
        completedModules: 0,
        completedAssignments: 0,
        totalQuizPoints: 0,
        totalFlags: 0,
        focusIntegrityScoreAvg: 100,
        isUnderReview: false,
        earliestCompletionTime: null,
        latestCompletionTime: null,
      };

      if (p.video_completed_at) {
        existing.completedModules += 1;
        const compTime = new Date(p.video_completed_at).getTime();
        existing.earliestCompletionTime = existing.earliestCompletionTime
          ? Math.min(existing.earliestCompletionTime, compTime)
          : compTime;
        existing.latestCompletionTime = existing.latestCompletionTime
          ? Math.max(existing.latestCompletionTime, compTime)
          : compTime;
      }

      if (p.assignment_submitted_at) {
        existing.completedAssignments += 1;
      }

      existing.totalQuizPoints += p.quiz_points;
      existing.totalFlags += p.total_flags;

      // Integrity gate: more than 3 total flags flags account as Under Review
      if (p.total_flags > 3 || p.status === 'under_review') {
        existing.isUnderReview = true;
      }

      studentMap.set(p.user_id, existing);
    }

    const studentList = Array.from(studentMap.values());

    // Sort completionist logic:
    // 1. Normal students vs Under Review (Under Review loses speed-rank priority)
    // 2. Total completed items (completedModules + completedAssignments DESC)
    // 3. Earliest completion timestamp (ASC - whoever finished first ranks highest)
    // 4. Total Quiz Points (DESC - secondary tiebreaker)
    studentList.sort((a, b) => {
      // Integrity Gate: Under-review students rank below normal active students
      if (a.isUnderReview !== b.isUnderReview) {
        return a.isUnderReview ? 1 : -1;
      }

      const totalItemsA = a.completedModules + a.completedAssignments;
      const totalItemsB = b.completedModules + b.completedAssignments;
      if (totalItemsB !== totalItemsA) {
        return totalItemsB - totalItemsA;
      }

      // Earliest completion time tiebreaker (earlier date = lower timestamp = better rank)
      if (a.latestCompletionTime && b.latestCompletionTime) {
        if (a.latestCompletionTime !== b.latestCompletionTime) {
          return a.latestCompletionTime - b.latestCompletionTime;
        }
      } else if (a.latestCompletionTime && !b.latestCompletionTime) {
        return -1;
      } else if (!a.latestCompletionTime && b.latestCompletionTime) {
        return 1;
      }

      // Secondary tiebreaker: quiz points
      return b.totalQuizPoints - a.totalQuizPoints;
    });

    const rankedLeaderboard = studentList.map((s, idx) => ({
      rank: idx + 1,
      ...s,
    }));

    return NextResponse.json({ leaderboard: rankedLeaderboard });
  } catch (error: any) {
    console.error('[API /api/leaderboard GET Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to fetch leaderboard' }, { status: 500 });
  }
}
