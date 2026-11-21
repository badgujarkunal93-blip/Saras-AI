import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getStudentSession, getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('roomCode');
    const moduleId = searchParams.get('moduleId');

    let whereClause: any = {};
    if (roomCode) {
      const room = await db.room.findUnique({
        where: { code: roomCode.trim().toUpperCase() },
        select: { id: true },
      });
      if (room) whereClause.room_id = room.id;
    }
    if (moduleId) {
      whereClause.module_id = moduleId;
    }

    const posts = await db.communityPost.findMany({
      where: whereClause,
      orderBy: { created_at: 'desc' },
      take: 100,
      include: {
        room: { select: { title: true, code: true } },
        module: { select: { title: true } },
      },
    });

    return NextResponse.json({ posts });
  } catch (error: any) {
    console.error('[API /api/community GET Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to fetch community posts' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getStudentSession(req);
    const admin = getAdminSession(req);
    const body = await req.json();
    const {
      roomId,
      roomCode,
      moduleId,
      content,
      videoTimestampSec,
      parentId,
      userName = session?.name || admin?.name || 'Mentor / Student',
      userId = session?.studentId || 'admin_mentor',
    } = body;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: 'Post content is required' }, { status: 400 });
    }

    let targetRoomId = roomId;
    if (!targetRoomId && roomCode) {
      const room = await db.room.findUnique({ where: { code: roomCode.trim().toUpperCase() } });
      targetRoomId = room?.id;
    }

    if (!targetRoomId) {
      const firstRoom = await db.room.findFirst();
      targetRoomId = firstRoom?.id;
    }

    if (!targetRoomId) {
      return NextResponse.json({ error: 'Target room required' }, { status: 400 });
    }

    const post = await db.communityPost.create({
      data: {
        room_id: targetRoomId,
        module_id: moduleId || null,
        user_id: userId,
        user_name: userName,
        parent_id: parentId || null,
        video_timestamp_sec: videoTimestampSec ? Math.max(0, Math.floor(Number(videoTimestampSec))) : null,
        content: content.trim(),
        is_resolved: false,
      },
    });

    return NextResponse.json({ ok: true, post });
  } catch (error: any) {
    console.error('[API /api/community POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create community post' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { postId, isResolved } = body;

    if (!postId) {
      return NextResponse.json({ error: 'postId is required' }, { status: 400 });
    }

    const updated = await db.communityPost.update({
      where: { id: postId },
      data: {
        is_resolved: Boolean(isResolved),
      },
    });

    return NextResponse.json({ ok: true, post: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to update post' }, { status: 500 });
  }
}
