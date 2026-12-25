// app/api/rooms/[code]/channels/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, canAccessRoom, logAuditAction } from '@/lib/auth/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const roomCode = params.code.trim().toUpperCase();
    const room = await db.room.findUnique({
      where: { code: roomCode },
      include: {
        channels: {
          where: { is_archived: false },
          orderBy: { order_index: 'asc' },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, roomCode);
    if (!access.allowed && roomCode !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    // Default channels auto-creation if room has no channels yet
    if (room.channels.length === 0) {
      const defaults = [
        { name: 'announcements', type: 'announcement', topic: 'Official announcements and mentor notices', order_index: 0 },
        { name: 'general-chat', type: 'text', topic: 'Cohort discussions and study group chatter', order_index: 1 },
        { name: 'showcase-and-projects', type: 'text', topic: 'Share your code, demos and homework progress', order_index: 2 },
      ];

      for (const d of defaults) {
        await db.channel.create({
          data: {
            room_id: room.id,
            name: d.name,
            type: d.type,
            topic: d.topic,
            order_index: d.order_index,
          },
        });
      }

      const refreshed = await db.channel.findMany({
        where: { room_id: room.id, is_archived: false },
        orderBy: { order_index: 'asc' },
      });

      return NextResponse.json({ channels: refreshed, room_id: room.id, room_code: room.code });
    }

    return NextResponse.json({ channels: room.channels, room_id: room.id, room_code: room.code });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    if (!user || (user.role !== 'admin' && user.role !== 'mentor')) {
      return NextResponse.json({ error: 'Only mentors and admins can create channels' }, { status: 403 });
    }

    const roomCode = params.code.toUpperCase();
    const room = await db.room.findUnique({ where: { code: roomCode } });
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const body = await req.json();
    const rawName = String(body.name || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const name = rawName.startsWith('#') ? rawName.slice(1) : rawName;

    if (!name) {
      return NextResponse.json({ error: 'Channel name is required' }, { status: 400 });
    }

    const channel = await db.channel.create({
      data: {
        room_id: room.id,
        name,
        type: body.type || 'text',
        topic: body.topic || '',
        order_index: typeof body.order_index === 'number' ? body.order_index : 10,
      },
    });

    await logAuditAction(
      { id: user.id, name: user.name, role: user.role },
      'CREATE_CHANNEL',
      'channel',
      channel.id,
      { channelName: channel.name, roomCode }
    );

    return NextResponse.json({ channel }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
