// app/api/admin/tasks/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireRole, logAuditAction } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const taskId = searchParams.get('taskId');
    const batchId = searchParams.get('batchId');

    if (taskId) {
      const task = await db.learningTask.findUnique({
        where: { id: taskId },
        include: {
          batch: true,
          module: true,
          submissions: {
            orderBy: { submitted_at: 'desc' },
          },
        },
      });
      return NextResponse.json({ task });
    }

    const whereClause: any = {};
    if (batchId) {
      whereClause.batch_id = batchId;
    }

    const tasks = await db.learningTask.findMany({
      where: whereClause,
      orderBy: { created_at: 'desc' },
      include: {
        batch: { select: { id: true, code: true, name: true } },
        module: { select: { id: true, title: true } },
        submissions: {
          select: {
            id: true,
            user_id: true,
            user_name: true,
            status: true,
            points_awarded: true,
            submitted_at: true,
            submission_url: true,
          },
        },
        _count: {
          select: { submissions: true },
        },
      },
    });

    return NextResponse.json({ tasks });
  } catch (error: any) {
    console.error('[API /api/admin/tasks GET Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch tasks' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const { title, description, points, deadline_at, batch_id, module_id, room_id } = body;

    if (!title || !description || !deadline_at) {
      return NextResponse.json(
        { error: 'Title, description, and deadline date are required.' },
        { status: 400 }
      );
    }

    const task = await db.learningTask.create({
      data: {
        title: title.trim(),
        description: description.trim(),
        points: Number(points) || 75,
        deadline_at: new Date(deadline_at),
        batch_id: batch_id || null,
        module_id: module_id || null,
        room_id: room_id || null,
        is_active: true,
      },
      include: {
        batch: true,
        module: true,
      },
    });

    await logAuditAction(
      authCheck.user,
      'CREATE_LEARNING_TASK',
      'LearningTask',
      task.id,
      { title: task.title, points: task.points }
    );

    return NextResponse.json({ task }, { status: 201 });
  } catch (error: any) {
    console.error('[API /api/admin/tasks POST Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to create task' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin', 'mentor']);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const { submissionId, status, points_awarded, feedback } = body;

    if (!submissionId || !status) {
      return NextResponse.json(
        { error: 'submissionId and status are required.' },
        { status: 400 }
      );
    }

    const submission = await db.taskSubmission.findUnique({
      where: { id: submissionId },
      include: { task: true },
    });

    if (!submission) {
      return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
    }

    const awardedPoints = Number(points_awarded ?? submission.task.points);

    // Run review updates transactionally
    const result = await db.$transaction(async (tx) => {
      const updatedSubmission = await tx.taskSubmission.update({
        where: { id: submissionId },
        data: {
          status,
          points_awarded: status === 'approved' ? awardedPoints : 0,
          feedback: feedback || null,
          reviewed_at: new Date(),
        },
      });

      // If approved and wasn't previously approved, award points
      if (status === 'approved' && submission.status !== 'approved' && awardedPoints > 0) {
        await tx.userProfile.updateMany({
          where: { user_id: submission.user_id },
          data: {
            points: { increment: awardedPoints },
          },
        });

        await tx.pointTransaction.create({
          data: {
            user_id: submission.user_id,
            user_name: submission.user_name,
            amount: awardedPoints,
            activity_type: 'task',
            reference_id: submission.task_id,
            description: `Deliverable Approved: ${submission.task.title}`,
          },
        });
      }

      return updatedSubmission;
    });

    await logAuditAction(
      authCheck.user,
      'REVIEW_TASK_SUBMISSION',
      'TaskSubmission',
      submission.id,
      { status, points_awarded: awardedPoints, studentId: submission.user_id }
    );

    return NextResponse.json({ success: true, submission: result });
  } catch (error: any) {
    console.error('[API /api/admin/tasks PATCH Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to review submission' },
      { status: 500 }
    );
  }
}
