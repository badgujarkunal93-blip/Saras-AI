import { learner } from '@/lib/auth/learner';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { calculateExamReadiness } from '@/lib/services/examPlanner';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = learner(req);
    const examId = params.id;

    const exam = await db.exam.findUnique({
      where: { id: examId, user_id: learner(req) },
      include: {
        topics: {
          include: {
            concept: {
              include: {
                user_mastery: { where: { user_id: userId } },
                video_segments: {
                  include: { segment: { include: { video: true } } },
                },
              },
            },
          },
        },
        plan_days: {
          include: {
            items: {
              include: {
                concept: {
                  include: {
                    user_mastery: { where: { user_id: userId } },
                  },
                },
              },
              orderBy: { order_index: 'asc' },
            },
          },
          orderBy: { day_number: 'asc' },
        },
      },
    });

    if (!exam) {
      return NextResponse.json({ error: 'Exam not found' }, { status: 404 });
    }

    // Calculate live readiness from current concept masteries
    const conceptsForReadiness = exam.topics
      .filter((t) => t.concept)
      .map((t) => {
        const mastery = t.concept!.user_mastery[0];
        return {
          mastery_score: mastery ? mastery.mastery_score : 0,
          exposure_count: mastery ? mastery.exposure_count : 0,
        };
      });

    const readiness = calculateExamReadiness(conceptsForReadiness);

    // Identify weak concepts (< 40% or wrong answers)
    const weakTopics = exam.topics
      .filter((t) => {
        if (!t.concept) return false;
        const mastery = t.concept.user_mastery[0];
        if (!mastery) return true; // unseen or 0 mastery
        return mastery.mastery_score < 50 || mastery.wrong_count > 0;
      })
      .map((t) => {
        const mastery = t.concept?.user_mastery[0];
        return {
          id: t.concept_id,
          name: t.topic_name,
          mastery_score: mastery ? mastery.mastery_score : 0,
          wrong_count: mastery ? mastery.wrong_count : 0,
          video_id: t.concept?.video_segments[0]?.segment?.video_id,
        };
      });

    return NextResponse.json({
      exam: {
        ...exam,
        readiness,
        weakTopics,
      },
    });
  } catch (error: any) {
    console.error('Error fetching exam:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch exam' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const examId = params.id;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const updateData: any = {};
    if (body.status !== undefined) {
      if (!['active', 'completed', 'archived'].includes(body.status)) {
        return NextResponse.json({ error: 'Invalid exam status' }, { status: 400 });
      }
      updateData.status = body.status;
    }
    if (body.name !== undefined) {
      const cleanName = String(body.name).trim();
      if (!cleanName || cleanName.length > 200) {
        return NextResponse.json({ error: 'Exam name must be 1–200 characters' }, { status: 400 });
      }
      updateData.name = cleanName;
    }
    if (body.goal !== undefined) updateData.goal = String(body.goal).trim().slice(0, 500);
    if (body.dailyMinutes !== undefined) {
      const mins = Number(body.dailyMinutes);
      if (!Number.isFinite(mins) || mins < 10 || mins > 480) {
        return NextResponse.json({ error: 'dailyMinutes must be between 10 and 480' }, { status: 400 });
      }
      updateData.daily_minutes = Math.round(mins);
    }

    const updated = await db.exam.update({
      where: { id: examId, user_id: learner(req) },
      data: updateData,
    });

    return NextResponse.json({ success: true, exam: updated });
  } catch (error: any) {
    console.error('Error updating exam:', error);
    return NextResponse.json({ error: error.message || 'Failed to update exam' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const examId = params.id;
    await db.exam.delete({
      where: { id: examId, user_id: learner(req) },
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting exam:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete exam' }, { status: 500 });
  }
}
