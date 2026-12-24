import { learner } from '@/lib/auth/learner';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = learner(req);

    const userProgress = await db.userVideoProgress.findMany({
      where: { user_id: userId },
    });

    const attentionEvents = await db.attentionEvent.findMany({
      where: { user_id: userId },
      select: { created_at: true },
    });

    // Collect all active dates
    const activityDates = new Set<string>();
    userProgress.forEach((p) => {
      activityDates.add(p.last_watched_at.toISOString().split('T')[0]);
    });
    attentionEvents.forEach((e) => {
      activityDates.add(e.created_at.toISOString().split('T')[0]);
    });

    // Calculate contiguous streak
    const sortedDates = Array.from(activityDates).sort().reverse();
    let streakDays = 0;

    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayDate = new Date();
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayStr = yesterdayDate.toISOString().split('T')[0];

    if (sortedDates.includes(todayStr) || sortedDates.includes(yesterdayStr)) {
      let checkDate = new Date(sortedDates.includes(todayStr) ? todayStr : yesterdayStr);
      while (true) {
        const dateKey = checkDate.toISOString().split('T')[0];
        if (activityDates.has(dateKey)) {
          streakDays++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      }
    }

    return NextResponse.json({
      streakDays,
      totalWatchedLessons: userProgress.length,
      activityDates: Array.from(activityDates),
    });
  } catch (error: any) {
    console.error('[API /api/progress GET Error]:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch progress stats' },
      { status: 500 },
    );
  }
}

import { getVertexGdnaVideo } from '@/lib/data/vertexGdnaCourse';

export async function POST(req: NextRequest) {
  const user_id = learner(req);
  const invalid = (error: string) => NextResponse.json({ error }, { status: 400 });
  const { videoId, completedSegmentId, answers } = (await req.json().catch(() => null)) || {};
  if (typeof videoId !== 'string' || !videoId) return invalid('Video required');
  const course = getVertexGdnaVideo(videoId);
  if (course) {
    const { id, title, channel, youtube_video_id, duration_seconds, thumbnail_url } = course;
    await db.video.upsert({
      where: { youtube_video_id },
      update: {},
      create: { id, title, channel, youtube_video_id, duration_seconds, thumbnail_url, status: 'ready' },
    });
  }
  const video = await db.video.findUnique({
    where: course ? { youtube_video_id: course.youtube_video_id } : { id: videoId },
    select: {
      id: true,
      segments: { orderBy: { order_index: 'asc' }, include: { quiz_questions: true } },
    },
  });
  if (!video) return invalid('Unknown video');
  const segments = course?.segments ?? video.segments;
  const key = { user_id, video_id: video.id };
  const where = { user_id_video_id: key };
  return db.$transaction(async (tx) => {
    const previous = await tx.userVideoProgress.findUnique({ where });
    const ids: string[] = JSON.parse(previous?.completed_segment_ids || '[]');
    if (completedSegmentId !== undefined) {
      const index = segments.findIndex((s) => s.id === completedSegmentId);
      const segment = segments[index];
      if (
        !segment ||
        segments.slice(0, index).some((s) => s.quiz_questions.length && !ids.includes(s.id))
      )
        return invalid('Unavailable checkpoint');
      const questions = segment.quiz_questions;
      if (!questions.length || !answers || typeof answers !== 'object' || Array.isArray(answers))
        return invalid('Answers required');
      for (const q of questions) {
        const options: string[] = typeof q.options === 'string' ? JSON.parse(q.options) : q.options;
        if (!options.includes(answers[q.id])) return invalid('Answer every question');
      }
      const wrong = questions.filter((q) => answers[q.id].trim() !== q.correct_answer.trim());
      for (const q of wrong) {
        const data = {
          ...key,
          question_id: q.id,
          topic: segment.title,
          start_seconds: segment.start_seconds,
          question: q.question,
          answer: answers[q.id],
          correct: q.correct_answer,
          explanation: q.explanation,
          due: new Date(),
          reviews: 0,
        };
        await tx.mistake.upsert({
          where: { user_id_question_id: { user_id, question_id: q.id } },
          create: data,
          update: data,
        });
      }
      if (questions.length - wrong.length < Math.ceil(questions.length * 0.6))
        return NextResponse.json({ passed: false });
      if (!ids.includes(segment.id)) ids.push(segment.id);
    }
    const first = segments.findIndex((s) => !ids.includes(s.id));
    const data = {
      current_segment_index: first < 0 ? Math.max(0, segments.length - 1) : first,
      completed_segment_ids: JSON.stringify(ids),
      last_watched_at: new Date(),
    };
    const progress = await tx.userVideoProgress.upsert({
      where,
      update: data,
      create: { ...key, ...data },
    });
    return NextResponse.json({ passed: !!completedSegmentId, progress, completedSegmentIds: ids });
  });
}
