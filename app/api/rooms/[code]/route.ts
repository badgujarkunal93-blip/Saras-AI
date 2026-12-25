import { learner } from '@/lib/auth/learner';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession, getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const code = params.code.trim().toUpperCase();
    const room = await db.room.findUnique({
      where: { code },
      include: {
        modules: {
          orderBy: { created_at: 'asc' },
          include: {
            segments: {
              orderBy: { segment_index: 'asc' },
              select: { id: true, segment_index: true, title: true, start_sec: true, end_sec: true },
            },
            _count: { select: { submissions: true, progress: true } },
          },
        },
        members: {
          orderBy: { joined_at: 'desc' },
          take: 50,
        },
        channels: {
          where: { is_archived: false },
          orderBy: { order_index: 'asc' },
        },
        resources: {
          orderBy: { created_at: 'desc' },
        },
        _count: { select: { members: true, modules: true, resources: true, posts: true } },
      },
    });

    if (!room) {
      return NextResponse.json({ error: `Room "${code}" not found` }, { status: 404 });
    }

    // Check if the current user has progress on these modules
    const session = getStudentSession(req);
    const userId = learner(req);

    const userProgress = await db.studentProgress.findMany({
      where: {
        user_id: userId,
        module_id: { in: room.modules.map((m) => m.id) },
      },
    });

    const progressMap = new Map(userProgress.map((p) => [p.module_id, p]));

    const enrichedModules = room.modules.map((m) => {
      const p = progressMap.get(m.id);
      const completedSegments = p ? JSON.parse(p.completed_segments || '[]') : [];
      return {
        ...m,
        userProgress: p
          ? {
              current_segment_index: p.current_segment_index,
              completed_segments: completedSegments,
              quiz_points: p.quiz_points,
              video_completed_at: p.video_completed_at,
              assignment_submitted_at: p.assignment_submitted_at,
              status: p.status,
              focus_integrity_score: p.focus_integrity_score,
            }
          : null,
      };
    });

    return NextResponse.json({
      room: {
        ...room,
        modules: enrichedModules,
      },
    });
  } catch (error: any) {
    console.error('[API /api/rooms/[code] GET Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to fetch room details' }, { status: 500 });
  }
}
