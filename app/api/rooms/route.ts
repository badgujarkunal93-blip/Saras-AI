import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAdminSession, getStudentSession } from '@/lib/proctor/session';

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
    const rooms = await db.room.findMany({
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
    const admin = getAdminSession(req);
    const body = await req.json();
    const { title, description } = body;

    if (!title || !title.trim()) {
      return NextResponse.json({ error: 'Room title is required' }, { status: 400 });
    }

    let roomCode = generateRoomCode();
    // Ensure uniqueness
    let existing = await db.room.findUnique({ where: { code: roomCode } });
    let attempts = 0;
    while (existing && attempts < 10) {
      roomCode = generateRoomCode();
      existing = await db.room.findUnique({ where: { code: roomCode } });
      attempts++;
    }

    const room = await db.room.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        code: roomCode,
        created_by: admin?.name || 'Mentor Lead',
      },
    });

    return NextResponse.json({ room });
  } catch (error: any) {
    console.error('[API /api/rooms POST Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to create room' }, { status: 500 });
  }
}
