import { learner } from '@/lib/auth/learner';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const session = getStudentSession(req);
    const userId = learner(req);
    const body = await req.json();
    const {
      moduleId,
      userName = session?.name || 'Student',
      submissionUrl,
      notes = '',
    } = body;

    if (!moduleId || !submissionUrl || !submissionUrl.trim()) {
      return NextResponse.json(
        { error: 'moduleId and submissionUrl (GitHub repo, live deployment, or Drive link) are required' },
        { status: 400 }
      );
    }

    const moduleData = await db.module.findUnique({
      where: { id: moduleId },
      include: { room: true },
    });

    if (!moduleData) {
      return NextResponse.json({ error: 'Module not found' }, { status: 404 });
    }

    // Check if late against assignment_deadline_at
    const now = new Date();
    const isLate = now.getTime() > new Date(moduleData.assignment_deadline_at).getTime();

    // Upsert assignment submission
    const submission = await db.assignmentSubmission.upsert({
      where: {
        module_id_user_id: {
          module_id: moduleId,
          user_id: userId,
        },
      },
      update: {
        submission_url: submissionUrl.trim(),
        notes: notes?.trim() || null,
        submitted_at: now,
        is_late: isLate,
      },
      create: {
        module_id: moduleId,
        user_id: userId,
        user_name: userName,
        submission_url: submissionUrl.trim(),
        notes: notes?.trim() || null,
        submitted_at: now,
        is_late: isLate,
      },
    });

    // Update student progress record
    await db.studentProgress.upsert({
      where: {
        user_id_module_id: {
          user_id: userId,
          module_id: moduleId,
        },
      },
      update: {
        assignment_submission_url: submissionUrl.trim(),
        assignment_submitted_at: now,
        last_active_at: now,
      },
      create: {
        user_id: userId,
        user_name: userName,
        module_id: moduleId,
        assignment_submission_url: submissionUrl.trim(),
        assignment_submitted_at: now,
        last_active_at: now,
      },
    });

    return NextResponse.json({
      ok: true,
      submission,
      isLate,
      message: isLate ? 'Assignment submitted (LATE submission recorded)' : 'Assignment submitted successfully on time!',
    });
  } catch (error: any) {
    console.error('[API /api/submissions POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to submit assignment' }, { status: 500 });
  }
}
