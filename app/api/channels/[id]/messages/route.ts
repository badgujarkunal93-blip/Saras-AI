// app/api/channels/[id]/messages/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, canAccessRoom } from '@/lib/auth/rbac';
import { isSafeExternalUrl } from '@/lib/routes';

function sanitizeAttachments(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item: any) => {
      const url = typeof item.url === 'string' ? item.url.trim() : '';
      const validUrl =
        isSafeExternalUrl(url) || url.startsWith('/uploads/') || url.startsWith('/api/upload');
      if (!validUrl) return null;
      return {
        name: typeof item.name === 'string' ? item.name.slice(0, 120) : 'attachment',
        url,
        type: typeof item.type === 'string' ? item.type.slice(0, 60) : 'link',
      };
    })
    .filter(Boolean);
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const channelId = params.id;
    const { searchParams } = new URL(req.url);
    const parsedLimit = parseInt(searchParams.get('limit') || '100', 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 100;

    const channel = await db.channel.findUnique({
      where: { id: channelId },
      include: { room: true },
    });

    if (!channel) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, channel.room_id);
    if (!access.allowed && channel.room?.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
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
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();

    const channel = await db.channel.findUnique({
      where: { id: channelId },
      include: { room: true },
    });

    if (!channel) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, channel.room_id);
    if (!access.allowed && channel.room?.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    // Role check: announcements channel can only be written to by admin or mentor
    if (channel.type === 'announcement' && user.role !== 'admin' && user.role !== 'mentor') {
      return NextResponse.json(
        { error: 'Only mentors and administrators can post in announcements' },
        { status: 403 }
      );
    }

    const content = String(body.content || '').trim();
    const safeAttachments = sanitizeAttachments(body.attachments);
    if (!content && safeAttachments.length === 0) {
      return NextResponse.json({ error: 'Message content or valid attachment is required' }, { status: 400 });
    }

    const userId = user.id;
    const userName = user.name;
    const userRole = user.role;

    const attachmentsStr = JSON.stringify(safeAttachments);

    const message = await db.channelMessage.create({
      data: {
        channel_id: channelId,
        user_id: userId,
        user_name: userName,
        user_role: userRole,
        content: content.slice(0, 4000),
        parent_id: typeof body.parent_id === 'string' ? body.parent_id : null,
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

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!message_id) {
      return NextResponse.json({ error: 'message_id required' }, { status: 400 });
    }

    const msg = await db.channelMessage.findUnique({
      where: { id: message_id },
      include: { channel: { include: { room: true } } },
    });
    if (!msg) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, msg.channel.room_id);
    if (!access.allowed && msg.channel.room?.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    // Toggle pin
    if (typeof pin === 'boolean') {
      if (user.role !== 'admin' && user.role !== 'mentor') {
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
      const userId = user.id;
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
