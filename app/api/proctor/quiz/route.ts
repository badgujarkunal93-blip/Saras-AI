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
      quizId,
      moduleId,
      userName = session?.name || 'Student',
      selectedIndex,
      timeTakenMs = 0,
    } = body;

    if (!quizId) {
      return NextResponse.json({ error: 'quizId is required' }, { status: 400 });
    }

    // Retrieve quiz record from database with answer key
    const quiz = await db.segmentQuiz.findUnique({
      where: { id: quizId },
      include: {
        segment: {
          include: {
            module: {
              include: {
                segments: { orderBy: { segment_index: 'asc' } },
              },
            },
          },
        },
      },
    });

    if (!quiz) {
      return NextResponse.json({ error: 'Quiz question not found' }, { status: 404 });
    }

    const options: string[] = typeof quiz.options === 'string' ? JSON.parse(quiz.options) : quiz.options;
    const selected = typeof selectedIndex === 'number' && selectedIndex >= 0 && selectedIndex < options.length
      ? options[selectedIndex]
      : '';

    const isCorrect = selectedIndex === quiz.correct_index;

    if(!Number.isInteger(selectedIndex)||!selected||(moduleId&&moduleId!==quiz.segment.module_id))return NextResponse.json({error:'Invalid choice or module'},{status:400})
    // Record the attempt
    await db.quizAttempt.create({
      data: {
        user_id: userId,
        quiz_id: quiz.id,
        selected_index: selectedIndex ?? -1,
        selected_answer: selected,
        is_correct: isCorrect,
        time_taken_ms: Number(timeTakenMs) || 0,
      },
    });

    const targetModuleId = quiz.segment.module_id;
    let progress = await db.studentProgress.findUnique({
      where: {
        user_id_module_id: {
          user_id: userId,
          module_id: targetModuleId,
        },
      },
    });

    if (!progress) {
      progress = await db.studentProgress.create({
        data: {
          user_id: userId,
          user_name: userName,
          module_id: targetModuleId,
          current_segment_index: 0,
          max_watched_sec: 0,
          completed_segments: '[]',
          quiz_points: 0,
          status: 'in_progress',
        },
      });
    }

    const completedSegments: string[] = JSON.parse(progress.completed_segments || '[]');

    if (isCorrect) {
      // Correct answer: unlock segment, award points
      if (!completedSegments.includes(quiz.segment_id)) {
        completedSegments.push(quiz.segment_id);
      }

      const allSegments = quiz.segment.module.segments;
      const isLastSegment = quiz.segment.segment_index === allSegments.length - 1;
      const nextSegmentIdx = isLastSegment
        ? quiz.segment.segment_index
        : quiz.segment.segment_index + 1;

      const isCourseCompleted = isLastSegment && completedSegments.length >= allSegments.length;

      const updated = await db.studentProgress.update({
        where: { id: progress.id },
        data: {
          completed_segments: JSON.stringify(completedSegments),
          current_segment_index: nextSegmentIdx,
          quiz_points: { increment: quiz.points },
          video_completed_at: isCourseCompleted ? (progress.video_completed_at || new Date()) : null,
          status: isCourseCompleted ? 'completed' : progress.status,
          last_active_at: new Date(),
        },
      });

      return NextResponse.json({
        isCorrect: true,
        pointsAwarded: quiz.points,
        explanation: quiz.explanation,
        nextSegmentIndex: updated.current_segment_index,
        courseCompleted: isCourseCompleted,
      });
    } else {
      // Wrong answer or timeout:
      // MICRO-REWIND PENALTY:
      // Snap playhead back to segment start_sec
      return NextResponse.json({
        isCorrect: false,
        pointsAwarded: 0,
        explanation: quiz.explanation || 'Incorrect answer. Review this concept before continuing.',
        rewindToSec: quiz.segment.start_sec,
        message: `Micro-rewind penalty applied: Snap back to ${Math.floor(quiz.segment.start_sec / 60)}:${(quiz.segment.start_sec % 60).toString().padStart(2, '0')}. Please re-watch and try again.`,
      });
    }
  } catch (error: any) {
    console.error('[API /api/proctor/quiz Error]:', error);
    return NextResponse.json({ error: error?.message || 'Quiz submission failed' }, { status: 500 });
  }
}
