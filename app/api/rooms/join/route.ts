import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { STUDENT_COOKIE, signSession } from '@/lib/proctor/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const { code, name, userId } = await req.json();

    if (!code || !code.trim()) {
      return NextResponse.json({ error: 'Room code is required' }, { status: 400 });
    }

    const roomCode = code.trim().toUpperCase();
    const room = await db.room.findUnique({
      where: { code: roomCode },
    });

    if (!room) {
      return NextResponse.json({ error: `Invalid room code: ${roomCode}. Verify and retry.` }, { status: 404 });
    }

    const studentName = name?.trim() || 'Learner';
    const studentId = userId?.trim() || `usr_${Math.random().toString(36).slice(2, 10)}`;

    // Enroll or update membership
    const member = await db.roomMember.upsert({
      where: {
        room_id_user_id: {
          room_id: room.id,
          user_id: studentId,
        },
      },
      update: {
        user_name: studentName,
      },
      create: {
        room_id: room.id,
        user_id: studentId,
        user_name: studentName,
      },
    });

    const res = NextResponse.json({
      ok: true,
      room: {
        id: room.id,
        code: room.code,
        title: room.title,
      },
      member,
    });

    // Set signed HTTP-only student cookie
    res.cookies.set(
      STUDENT_COOKIE,
      signSession({
        role: 'student',
        studentId: member.user_id,
        name: member.user_name,
        roomId: room.id,
        roomCode: room.code,
      }),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 30, // 30 days
        path: '/',
      }
    );

    return res;
  } catch (error: any) {
    console.error('[API /api/rooms/join Error]:', error);
    return NextResponse.json({ error: error?.message || 'Failed to join room' }, { status: 500 });
  }
}
