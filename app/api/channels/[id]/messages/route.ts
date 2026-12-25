// app/api/channels/[id]/messages/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const channelId = params.id;
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '100', 10);

    const channel = await db.channel.findUnique({
      where: { id: channelId },
      include: { room: true },
    });

    if (!channel) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    const messages = await db.channelMessage.findMany({
      where: { channel_id: channelId, is_deleted: false },
      orderBy: { created_at: 'asc' },
      take: limit,
    });

    return NextResponse.json({
      channel,
      messages: messages.map((m) => ({
        ...m,
        attachments: (() => {
          try {
            return JSON.parse(m.attachments || '[]');
          } catch {
            return [];
          }
        })(),
        reactions: (() => {
          try {
            return JSON.parse(m.reactions || '{}');
          } catch {
            return {};
          }
        })(),
      })),
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const channelId = params.id;
    const user = await resolveCampusUser(req);
    const body = await req.json();

    const channel = await db.channel.findUnique({
      where: { id: channelId },
      include: { room: true },
    });

    if (!channel) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    // Role check: announcements channel can only be written to by admin or mentor
    if (channel.type === 'announcement' && user?.role !== 'admin' && user?.role !== 'mentor') {
      return NextResponse.json(
        { error: 'Only mentors and administrators can post in announcements' },
        { status: 403 }
      );
    }

    const content = String(body.content || '').trim();
    if (!content && (!body.attachments || body.attachments.length === 0)) {
      return NextResponse.json({ error: 'Message content or attachment is required' }, { status: 400 });
    }

    const userId = user?.id || body.user_id || 'guest_user';
    const userName = user?.name || body.user_name || 'Campus Student';
    const userRole = user?.role || body.user_role || 'student';

    const attachmentsStr = JSON.stringify(body.attachments || []);

    const message = await db.channelMessage.create({
      data: {
        channel_id: channelId,
        user_id: userId,
        user_name: userName,
        user_role: userRole,
        content,
        parent_id: body.parent_id || null,
        attachments: attachmentsStr,
        reactions: '{}',
      },
    });

    // If announcement, create a notification for room members
    if (channel.type === 'announcement') {
      const members = await db.roomMember.findMany({
        where: { room_id: channel.room_id },
        select: { user_id: true },
      });

      for (const m of members) {
        if (m.user_id !== userId) {
          await db.notification.create({
            data: {
              user_id: m.user_id,
              title: `New Announcement in #${channel.name}`,
              message: content.slice(0, 120),
              type: 'announcement',
              link_url: `/room/${channel.room.code}/chat?channel=${channel.id}`,
            },
          }).catch(() => {});
        }
      }
    }

    return NextResponse.json(
      {
        message: {
          ...message,
          attachments: body.attachments || [],
          reactions: {},
        },
      },
      { status: 201 }
    );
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
    const body = await req.json();
    const { message_id, emoji, pin } = body;

    if (!message_id) {
      return NextResponse.json({ error: 'message_id required' }, { status: 400 });
    }

    const msg = await db.channelMessage.findUnique({ where: { id: message_id } });
    if (!msg) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    // Toggle pin
    if (typeof pin === 'boolean') {
      if (user?.role !== 'admin' && user?.role !== 'mentor') {
        return NextResponse.json({ error: 'Only mentors can pin messages' }, { status: 403 });
      }
      const updated = await db.channelMessage.update({
        where: { id: message_id },
        data: { is_pinned: pin },
      });
      return NextResponse.json({ success: true, message: updated });
    }

    // Toggle reaction
    if (emoji) {
      const userId = user?.id || 'guest_user';
      let reactions: Record<string, string[]> = {};
      try {
        reactions = JSON.parse(msg.reactions || '{}');
      } catch {
        reactions = {};
      }

      const users = reactions[emoji] || [];
      const index = users.indexOf(userId);
      if (index >= 0) {
        users.splice(index, 1);
      } else {
        users.push(userId);
      }

      if (users.length === 0) {
        delete reactions[emoji];
      } else {
        reactions[emoji] = users;
      }

      const updated = await db.channelMessage.update({
        where: { id: message_id },
        data: { reactions: JSON.stringify(reactions) },
      });

      return NextResponse.json({ success: true, reactions });
    }

    return NextResponse.json({ error: 'No valid action provided' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
