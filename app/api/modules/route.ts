import { validTrims } from '@/lib/segments';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomId = searchParams.get('roomId');

    const modules = await db.module.findMany({
      where: roomId ? { room_id: roomId } : undefined,
      orderBy: { created_at: 'desc' },
      include: {
        room: { select: { title: true, code: true } },
        _count: { select: { segments: true, progress: true, submissions: true } },
      },
    });

    return NextResponse.json({ modules });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to fetch modules' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = getAdminSession(req);
    if (!admin) {
      return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    }

    const body = await req.json();
    const {
      roomId,
      title,
      description,
      videoUrl,
      durationSeconds,
      deadlineAt,
      assignmentPrompt,
      assignmentDeadlineAt,
      segments,
      isPublished = true,
    } = body;

    if (!roomId || !title?.trim() || !videoUrl || !deadlineAt) {
      return NextResponse.json(
        { error: 'roomId, title, videoUrl, and deadlineAt are required' },
        { status: 400 }
      );
    }

    if (segments != null && !validTrims(segments, durationSeconds)) {
      return NextResponse.json({error:'Invalid or overlapping segment times.'},{status:400});
    }

    const room = await db.room.findUnique({ where: { id: roomId } });
    if (!room) {
      return NextResponse.json({ error: 'Target room does not exist' }, { status: 404 });
    }

    // Default deadlines
    const moduleDeadline = new Date(deadlineAt);
    const asgnDeadline = assignmentDeadlineAt
      ? new Date(assignmentDeadlineAt)
      : new Date(moduleDeadline.getTime() + 24 * 60 * 60 * 1000); // 1 day after module deadline

    const createdModule = await db.module.create({
      data: {
        room_id: roomId,
        title: title.trim(),
        description: description?.trim() || '',
        video_url: videoUrl.trim(),
        total_duration_sec: Number(durationSeconds) || 900,
        deadline_at: moduleDeadline,
        assignment_prompt: assignmentPrompt?.trim() || `Implement the technical concepts taught in ${title}.`,
        assignment_deadline_at: asgnDeadline,
        is_published: Boolean(isPublished),
      },
    });

    // Create segments and quizzes if supplied
    if (Array.isArray(segments) && segments.length > 0) {
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const createdSeg = await db.videoSegment.create({
          data: {
            module_id: createdModule.id,
            segment_index: i,
            title: seg.title || `Part ${i + 1}`,
            start_sec: Number(seg.start_sec) || 0,
            end_sec: Number(seg.end_sec) || 180,
            summary: seg.summary || '',
          },
        });

        if (seg.quiz) {
          const q = seg.quiz;
          const options = Array.isArray(q.options) ? q.options : ['A', 'B', 'C', 'D'];
          const correctIdx = typeof q.correct_index === 'number' ? q.correct_index : 0;
          const correctAns = q.correct_answer || options[correctIdx] || options[0];

          await db.segmentQuiz.create({
            data: {
              segment_id: createdSeg.id,
              question_text: q.question_text || `Core comprehension question for ${createdSeg.title}`,
              options: JSON.stringify(options),
              correct_index: correctIdx,
              correct_answer: correctAns,
              explanation: q.explanation || 'Verified conceptually.',
              time_limit_sec: q.time_limit_sec || 30,
              points: q.points || 10,
            },
          });
        }
      }
    }

    return NextResponse.json({ ok: true, module: createdModule });
  } catch (error: any) {
    console.error('[API /api/modules POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create module' }, { status: 500 });
  }
}
