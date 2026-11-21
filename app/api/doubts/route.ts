// app/api/doubts/route.ts
// Structured Doubt Desk endpoint with auto-generated AI teaching assistance

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';
import { answerDoubtWithAI } from '@/lib/ai/gemini';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const roomCode = searchParams.get('room_code')?.toUpperCase();
    const moduleId = searchParams.get('module_id');
    const status = searchParams.get('status');
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const where: any = {};

    if (roomCode) {
      const room = await db.room.findUnique({ where: { code: roomCode } });
      if (room) where.room_id = room.id;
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
    const body = await req.json();

    const {
      room_code,
      module_id,
      title,
      content,
      attachment_url,
      video_timestamp_sec,
    } = body;

    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    let roomId = body.room_id;
    if (!roomId && room_code) {
      const room = await db.room.findUnique({ where: { code: room_code.toUpperCase() } });
      if (room) roomId = room.id;
    }

    if (!roomId) {
      // Find fallback default room
      const firstRoom = await db.room.findFirst();
      roomId = firstRoom?.id;
    }

    if (!roomId) {
      return NextResponse.json({ error: 'No active room found for this question' }, { status: 400 });
    }

    const userId = user?.id || body.user_id || 'guest_student';
    const userName = user?.name || body.user_name || 'Student';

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
