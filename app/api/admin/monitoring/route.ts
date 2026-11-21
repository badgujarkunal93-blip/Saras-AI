import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = getAdminSession(req);
  if (!admin) {
    return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
  }

  try {
    const [students, flags, progressList, submissions, community, rooms, modules] = await Promise.all([
      db.studentProgress.findMany({
        orderBy: { last_active_at: 'desc' },
        include: {
          module: { select: { id: true, title: true, deadline_at: true, room: { select: { title: true, code: true } } } },
        },
      }),
      db.proctorFlag.findMany({
        orderBy: { created_at: 'desc' },
        take: 100,
        include: {
          module: { select: { title: true } },
        },
      }),
      db.studentProgress.findMany({
        where: { video_completed_at: { not: null } },
        orderBy: [{ video_completed_at: 'asc' }, { quiz_points: 'desc' }],
        include: {
          module: { select: { title: true, deadline_at: true } },
        },
      }),
      db.assignmentSubmission.findMany({
        orderBy: { submitted_at: 'desc' },
        include: {
          module: { select: { title: true, assignment_deadline_at: true } },
        },
      }),
      db.communityPost.findMany({
        orderBy: { created_at: 'desc' },
        take: 100,
        include: {
          room: { select: { title: true, code: true } },
          module: { select: { title: true } },
        },
      }),
      db.room.findMany({
        orderBy: { created_at: 'desc' },
        include: {
          _count: { select: { members: true, modules: true } },
        },
      }),
      db.module.findMany({
        orderBy: { created_at: 'desc' },
        include: {
          room: { select: { title: true, code: true } },
          _count: { select: { segments: true, submissions: true, progress: true } },
        },
      }),
    ]);

    return NextResponse.json({
      students,
      flags,
      leaderboard: progressList,
      submissions,
      community,
      rooms,
      modules,
    });
  } catch (err: any) {
    console.error('[API /api/admin/monitoring Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to fetch monitoring metrics' }, { status: 500 });
  }
}
