import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession } from '@/lib/proctor/session';
import { resolveCampusUser } from '@/lib/auth/rbac';
import { isSafeExternalUrl } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('roomCode');
    const category = searchParams.get('category');

    const whereClause: any = {};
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
    const user = await resolveCampusUser(req);
    if (!admin && user?.role !== 'mentor') {
      return NextResponse.json({ error: 'Unauthorized. Mentor or Admin credentials required.' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }
    const { roomId, roomCode, title, category, url, tags = [] } = body;

    if (typeof title !== 'string' || !title.trim() || typeof url !== 'string' || !isSafeExternalUrl(url)) {
      return NextResponse.json(
        { error: 'A valid title and http/https URL are required' },
        { status: 400 },
      );
    }

    let targetRoomId = roomId;
    if (!targetRoomId && roomCode) {
      const room = await db.room.findUnique({ where: { code: String(roomCode).trim().toUpperCase() } });
      targetRoomId = room?.id;
    }

    if (!targetRoomId) {
      const firstRoom = await db.room.findFirst();
      targetRoomId = firstRoom?.id;
    }

    if (!targetRoomId) {
      return NextResponse.json({ error: 'Target room required' }, { status: 400 });
    }

    const validCategory = ['doc', 'repo', 'asset'].includes(category) ? category : 'doc';
    const resource = await db.resource.create({
      data: {
        room_id: targetRoomId,
        title: title.trim(),
        category: validCategory,
        url: url.trim(),
        tags: JSON.stringify(Array.isArray(tags) ? tags : [String(tags)]),
      },
    });

    return NextResponse.json({ ok: true, resource }, { status: 201 });
  } catch (error: any) {
    console.error('[API /api/resources POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create resource' }, { status: 500 });
  }
}
