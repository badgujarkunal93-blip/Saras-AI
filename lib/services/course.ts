import type { PrismaClient } from '@prisma/client';
import type { CourseVideo } from '../data/vertexGdnaCourse';

// The bundled lectures use the same records as imported lessons so cards,
// revision, diagrams and notes can refer to stable chapter IDs.
export async function registerLesson(db: PrismaClient, lesson: CourseVideo) {
  const { id, youtube_video_id, channel, title, duration_seconds, thumbnail_url } = lesson;
  const existing = await db.video.findUnique({ where: { youtube_video_id }, select: { id: true } });
  if (
    existing &&
    (existing.id !== id || (await db.segment.findUnique({ where: { id: lesson.segments[0].id } })))
  )
    return existing.id;
  return db.$transaction(async (tx) => {
    const video = await tx.video.upsert({
      where: { youtube_video_id },
      update: {},
      create: {
        id,
        youtube_video_id,
        channel,
        title,
        duration_seconds,
        thumbnail_url,
        status: 'ready',
      },
    });
    if (video.id !== id || (await tx.segment.findUnique({ where: { id: lesson.segments[0].id } })))
      return video.id;
    const concept = await tx.concept.upsert({
      where: { slug: 'lecture-' + id },
      update: {},
      create: {
        slug: 'lecture-' + id,
        name: title.split('|')[0].trim(),
        description: lesson.summary,
        category: 'Deep learning',
      },
    });
    const link = { create: { concept_id: concept.id } };
    for (const chapter of lesson.segments) {
      const { quiz_questions, ...segment } = chapter;
      await tx.segment.create({
        data: {
          ...segment,
          video_id: id,
          concept_segments: link,
          notes: {
            create: {
              video_id: id,
              title: segment.title,
              section_type: 'core_explanations',
              content: segment.summary,
              source_start_seconds: segment.start_seconds,
              source_end_seconds: segment.end_seconds,
              order_index: segment.order_index,
            },
          },
          quiz_questions: {
            create: quiz_questions.map((q) => ({
              ...q,
              options: JSON.stringify(q.options),
              concept_quizzes: link,
            })),
          },
        },
      });
    }
    await tx.smartNote.create({
      data: { video_id: id, title, section_type: 'overview', content: lesson.summary, order_index: -1 },
    });
    for (const q of lesson.segments.flatMap((s) => s.quiz_questions)) {
      await tx.flashcard.create({
        data: {
          id: 'card-' + q.id,
          video_id: id,
          front: q.question,
          back: q.correct_answer,
          concept_flashcards: link,
        },
      });
    }
    return video.id;
  });
}
