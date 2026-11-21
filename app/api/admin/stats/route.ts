// app/api/admin/stats/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireRole } from '@/lib/auth/rbac';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const [
      totalRooms,
      totalStudents,
      totalModules,
      pendingFlags,
      openDoubts,
      totalAssets,
      totalSubmissions,
      recentFlags,
    ] = await Promise.all([
      db.room.count(),
      db.userProfile.count({ where: { role: 'student' } }),
      db.module.count(),
      db.proctorFlag.count({ where: { review_status: 'pending' } }),
      db.doubtThread.count({ where: { status: { in: ['open', 'ai_answered'] } } }),
      db.fileAsset.count({ where: { is_archived: false } }),
      db.assignmentSubmission.count(),
      db.proctorFlag.findMany({
        orderBy: { created_at: 'desc' },
        take: 5,
        include: { module: { select: { title: true } } },
      }),
    ]);

    return NextResponse.json({
      metrics: {
        totalRooms,
        totalStudents,
        totalModules,
        pendingFlags,
        openDoubts,
        totalAssets,
        totalSubmissions,
      },
      recentFlags,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
