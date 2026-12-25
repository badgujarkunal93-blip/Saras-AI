import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('roomCode');
    const category = searchParams.get('category');

    let whereClause: any = {};
    if (roomCode) {
      const room = await db.room.findUnique({
        where: { code: roomCode.trim().toUpperCase() },
        select: { id: true },
      });
      if (room) whereClause.room_id = room.id;
    }

    if (category && ['doc', 'repo', 'asset'].includes(category)) {
      whereClause.category = category;
    }

    const resources = await db.resource.findMany({
      where: whereClause,
      orderBy: { created_at: 'desc' },
      include: {
        room: { select: { title: true, code: true } },
      },
    });

    const parsed = resources.map((r) => ({
      ...r,
      tags: typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags,
    }));

    return NextResponse.json({ resources: parsed });
  } catch (error: any) {
    console.error('[API /api/resources GET Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to fetch resources' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = getAdminSession(req);
    const body = await req.json();
    const { roomId, roomCode, title, category, url, tags = [] } = body;

    if (!title || !url) {
      return NextResponse.json({ error: 'Title and URL are required' }, { status: 400 });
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

    const resource = await db.resource.create({
      data: {
        room_id: targetRoomId,
        title: title.trim(),
        category: category || 'doc',
        url: url.trim(),
        tags: JSON.stringify(Array.isArray(tags) ? tags : [tags]),
      },
    });

    return NextResponse.json({ ok: true, resource });
  } catch (error: any) {
    console.error('[API /api/resources POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create resource' }, { status: 500 });
  }
}
