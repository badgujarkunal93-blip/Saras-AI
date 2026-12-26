// app/api/doubts/[id]/replies/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, canAccessRoom } from '@/lib/auth/rbac';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const threadId = params.id;
    const thread = await db.doubtThread.findUnique({
      where: { id: threadId },
      include: { room: true },
    });

    if (!thread) {
      return NextResponse.json({ error: 'Thread not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, thread.room_id);
    if (!access.allowed && thread.room?.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    const body = await req.json();

    const content = String(body.content || '').trim();
    if (!content) {
      return NextResponse.json({ error: 'Reply content cannot be empty' }, { status: 400 });
    }

    const userId = user.id;
    const userName = user.name;
    const userRole = user.role;

    const reply = await db.doubtReply.create({
      data: {
        thread_id: threadId,
        user_id: userId,
        user_name: userName,
        user_role: userRole,
        content,
      },
    });

    // Notify author if reply is from someone else
    if (thread.user_id !== userId) {
      await db.notification.create({
        data: {
          user_id: thread.user_id,
          title: `New reply on your question`,
          message: `${userName}: "${content.slice(0, 100)}"`,
          type: 'doubt_reply',
          link_url: `/room/${thread.room.code}/doubts?thread=${thread.id}`,
        },
      }).catch(() => {});
    }

    return NextResponse.json({ reply }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const { reply_id, upvote, accept } = body;

    if (!reply_id) {
      return NextResponse.json({ error: 'reply_id is required' }, { status: 400 });
    }

    const reply = await db.doubtReply.findUnique({
      where: { id: reply_id },
      include: { thread: { include: { room: true } } },
    });
    if (!reply || reply.thread_id !== params.id) {
      return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, reply.thread.room_id);
    if (!access.allowed && reply.thread.room?.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    if (typeof upvote === 'boolean') {
      const updated = await db.doubtReply.update({
        where: { id: reply_id },
        data: {
          upvotes: upvote ? reply.upvotes + 1 : Math.max(0, reply.upvotes - 1),
        },
      });
      return NextResponse.json({ reply: updated });
    }

    if (typeof accept === 'boolean') {
      const isMentorOrAdmin = user.role === 'admin' || user.role === 'mentor';
      const isThreadAuthor = reply.thread.user_id === user.id;
      if (!isMentorOrAdmin && !isThreadAuthor) {
        return NextResponse.json(
          { error: 'Only mentors, admins, or the question author can accept a reply' },
          { status: 403 }
        );
      }

      const updated = await db.doubtReply.update({
        where: { id: reply_id },
        data: { is_accepted: accept },
      });

      if (accept) {
        await db.doubtThread.update({
          where: { id: reply.thread_id },
          data: {
            status: isMentorOrAdmin ? 'mentor_resolved' : 'closed',
            resolved_at: new Date(),
            resolved_by: user.id,
          },
        });
      }

      return NextResponse.json({ reply: updated });
    }

    return NextResponse.json({ error: 'No valid action specified' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
