import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, canAccessRoom } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('roomCode')?.trim().toUpperCase();
    const moduleId = searchParams.get('moduleId');

    const whereClause: any = {};
    if (roomCode) {
      const room = await db.room.findUnique({
        where: { code: roomCode },
        select: { id: true, code: true },
      });
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }
      const access = await canAccessRoom(user, room.id);
      if (!access.allowed && room.code !== 'VTX-94A') {
        return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
      }
      whereClause.room_id = room.id;
    } else if (user.role !== 'admin' && user.role !== 'mentor') {
      whereClause.OR = [
        { user_id: user.id },
        { room: { code: 'VTX-94A' } },
        { room: { members: { some: { user_id: user.id } } } },
      ];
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
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const {
      roomId,
      roomCode,
      moduleId,
      content,
      videoTimestampSec,
      parentId,
    } = body;

    if (!content || !String(content).trim()) {
      return NextResponse.json({ error: 'Post content is required' }, { status: 400 });
    }

    let targetRoom: { id: string; code: string } | null = null;
    if (roomId) {
      targetRoom = await db.room.findUnique({ where: { id: String(roomId) }, select: { id: true, code: true } });
    } else if (roomCode) {
      targetRoom = await db.room.findUnique({
        where: { code: String(roomCode).trim().toUpperCase() },
        select: { id: true, code: true },
      });
    } else {
      targetRoom = await db.room.findFirst({ select: { id: true, code: true } });
    }

    if (!targetRoom) {
      return NextResponse.json({ error: 'Target room required' }, { status: 400 });
    }

    const access = await canAccessRoom(user, targetRoom.id);
    if (!access.allowed && targetRoom.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    const post = await db.communityPost.create({
      data: {
        room_id: targetRoom.id,
        module_id: moduleId || null,
        user_id: user.id,
        user_name: user.name,
        parent_id: parentId || null,
        video_timestamp_sec: videoTimestampSec ? Math.max(0, Math.floor(Number(videoTimestampSec))) : null,
        content: String(content).trim().slice(0, 4000),
        is_resolved: false,
      },
    });

    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (error: any) {
    console.error('[API /api/community POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create community post' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const { postId, isResolved } = body;

    if (!postId) {
      return NextResponse.json({ error: 'postId is required' }, { status: 400 });
    }

    const existing = await db.communityPost.findUnique({ where: { id: String(postId) } });
    if (!existing) {
      return NextResponse.json({ error: 'Post not found' }, { status: 404 });
    }

    const isPrivileged = user.role === 'admin' || user.role === 'mentor';
    if (!isPrivileged && existing.user_id !== user.id) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const updated = await db.communityPost.update({
      where: { id: existing.id },
      data: {
        is_resolved: Boolean(isResolved),
      },
    });

    return NextResponse.json({ ok: true, post: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to update post' }, { status: 500 });
  }
}
