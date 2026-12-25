import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, logAuditAction } from '@/lib/auth/rbac';

export const dynamic = 'force-dynamic';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'VTX-';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const isPrivileged = user.role === 'admin' || user.role === 'mentor';
    const rooms = await db.room.findMany({
      where: isPrivileged
        ? undefined
        : {
            OR: [
              { members: { some: { user_id: user.id } } },
              { created_by: user.id },
            ],
          },
      orderBy: { created_at: 'desc' },
      include: {
        _count: { select: { members: true, modules: true, resources: true } },
      },
    });

    return NextResponse.json({ rooms });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to fetch rooms' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (user.role !== 'admin' && user.role !== 'mentor') {
      return NextResponse.json(
        { error: 'Forbidden: Only mentors and administrators can create rooms' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { title, description } = body;

    if (!title || !String(title).trim()) {
      return NextResponse.json({ error: 'Room title is required' }, { status: 400 });
    }

    let roomCode = generateRoomCode();
    let existing = await db.room.findUnique({ where: { code: roomCode } });
    let attempts = 0;
    while (existing && attempts < 10) {
      roomCode = generateRoomCode();
      existing = await db.room.findUnique({ where: { code: roomCode } });
      attempts++;
    }

    const room = await db.room.create({
      data: {
        title: String(title).trim().slice(0, 140),
        description: description ? String(description).trim().slice(0, 1000) : null,
        code: roomCode,
        created_by: user.id,
      },
    });

    await logAuditAction(
      { id: user.id, name: user.name, role: user.role },
      'CREATE_ROOM',
      'room',
      room.id,
      { roomCode: room.code, title: room.title }
    );

    return NextResponse.json({ room }, { status: 201 });
  } catch (error: any) {
    console.error('[API /api/rooms POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create room' }, { status: 500 });
  }
}
