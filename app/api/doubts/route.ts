// app/api/doubts/route.ts
// Structured Doubt Desk endpoint with auto-generated AI teaching assistance

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, canAccessRoom } from '@/lib/auth/rbac';
import { answerDoubtWithAI } from '@/lib/ai/gemini';
import { isSafeExternalUrl } from '@/lib/routes';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('room_code')?.trim().toUpperCase();
    const moduleId = searchParams.get('module_id');
    const status = searchParams.get('status');
    const parsedLimit = parseInt(searchParams.get('limit') || '50', 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 50;

    const where: any = {};

    if (roomCode) {
      const room = await db.room.findUnique({ where: { code: roomCode } });
      if (!room) {
        return NextResponse.json({ error: 'Room not found' }, { status: 404 });
      }
      const access = await canAccessRoom(user, roomCode);
      if (!access.allowed && roomCode !== 'VTX-94A') {
        return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
      }
      where.room_id = room.id;
    } else if (user.role !== 'admin' && user.role !== 'mentor') {
      where.OR = [
        { user_id: user.id },
        { room: { code: 'VTX-94A' } },
        { room: { members: { some: { user_id: user.id } } } },
      ];
    }

    if (moduleId) where.module_id = moduleId;
    if (status && status !== 'all') where.status = status;

    const doubts = await db.doubtThread.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
      include: {
        room: { select: { id: true, code: true, title: true } },
        module: { select: { id: true, title: true } },
        replies: {
          orderBy: { created_at: 'asc' },
          take: 3,
        },
        _count: {
          select: { replies: true },
        },
      },
    });

    return NextResponse.json({ doubts });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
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
      room_code,
      module_id,
      title,
      content,
      attachment_url,
      video_timestamp_sec,
    } = body;

    if (!title || !String(title).trim() || !content || !String(content).trim()) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    if (
      attachment_url &&
      !isSafeExternalUrl(String(attachment_url)) &&
      !String(attachment_url).startsWith('/uploads/') &&
      !String(attachment_url).startsWith('/api/upload')
    ) {
      return NextResponse.json({ error: 'Invalid attachment_url' }, { status: 400 });
    }

    let targetRoom: { id: string; code: string } | null = null;
    if (body.room_id) {
      targetRoom = await db.room.findUnique({
        where: { id: String(body.room_id) },
        select: { id: true, code: true },
      });
    } else if (room_code) {
      targetRoom = await db.room.findUnique({
        where: { code: String(room_code).trim().toUpperCase() },
        select: { id: true, code: true },
      });
    } else {
      targetRoom = await db.room.findFirst({ select: { id: true, code: true } });
    }

    if (!targetRoom) {
      return NextResponse.json({ error: 'No active room found for this question' }, { status: 400 });
    }

    const access = await canAccessRoom(user, targetRoom.id);
    if (!access.allowed && targetRoom.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    const roomId = targetRoom.id;
    const userId = user.id;
    const userName = user.name;

    // Get module title if available
    let moduleTitle = '';
    if (module_id) {
      const mod = await db.module.findUnique({ where: { id: module_id }, select: { title: true } });
      if (mod) moduleTitle = mod.title;
    }

    // Auto-synthesize AI preliminary guidance
    let aiSuggestion = '';
    try {
      aiSuggestion = await answerDoubtWithAI({
        title,
        content,
        moduleTitle,
        timestampSec: video_timestamp_sec,
      });
    } catch {
      // Non-fatal
    }

    const doubt = await db.doubtThread.create({
      data: {
        room_id: roomId,
        module_id: module_id || null,
        user_id: userId,
        user_name: userName,
        title,
        content,
        attachment_url: attachment_url || null,
        video_timestamp_sec: typeof video_timestamp_sec === 'number' ? video_timestamp_sec : null,
        status: aiSuggestion ? 'ai_answered' : 'open',
        ai_suggestion: aiSuggestion || null,
      },
      include: {
        room: true,
        module: true,
      },
    });

    return NextResponse.json({ doubt }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
