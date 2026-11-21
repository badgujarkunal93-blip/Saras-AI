import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession, getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const moduleId = params.id;
    const admin = getAdminSession(req);
    const session = getStudentSession(req);
    const userId = session?.studentId || req.nextUrl.searchParams.get('userId') || 'default_user';

    const moduleData = await db.module.findUnique({
      where: { id: moduleId },
      include: {
        room: { select: { id: true, title: true, code: true } },
        segments: {
          orderBy: { segment_index: 'asc' },
          include: {
            quizzes: {
              select: {
                id: true,
                segment_id: true,
                question_text: true,
                options: true,
                time_limit_sec: true,
                points: true,
                // Notice: correct_index and correct_answer are strictly EXCLUDED for non-admins to prevent client inspection!
                ...(admin ? { correct_index: true, correct_answer: true, explanation: true } : {}),
              },
            },
          },
        },
      },
    });

    if (!moduleData) {
      return NextResponse.json({ error: 'Module not found' }, { status: 404 });
    }

    // Retrieve user progress
    let progress = await db.studentProgress.findUnique({
      where: {
        user_id_module_id: {
          user_id: userId,
          module_id: moduleId,
        },
      },
    });

    if (!progress) {
      // Initialize student progress record
      progress = await db.studentProgress.create({
        data: {
          user_id: userId,
          user_name: session?.name || 'Learner',
          module_id: moduleId,
          current_segment_index: 0,
          max_watched_sec: 0,
          completed_segments: '[]',
          quiz_points: 0,
          focus_integrity_score: 100,
          status: 'in_progress',
        },
      });
    }

    // Retrieve user assignment submission if exists
    const submission = await db.assignmentSubmission.findUnique({
      where: {
        module_id_user_id: {
          module_id: moduleId,
          user_id: userId,
        },
      },
    });

    // Parse options from string to array for cleaner client consumption
    const parsedSegments = moduleData.segments.map((seg) => ({
      ...seg,
      quizzes: seg.quizzes.map((q) => ({
        ...q,
        options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options,
      })),
    }));

    return NextResponse.json({
      module: {
        ...moduleData,
        segments: parsedSegments,
      },
      progress: {
        ...progress,
        completed_segments: JSON.parse(progress.completed_segments || '[]'),
      },
      submission,
    });
  } catch (error: any) {
    console.error('[API /api/modules/[id] GET Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to fetch module details' }, { status: 500 });
  }
}
