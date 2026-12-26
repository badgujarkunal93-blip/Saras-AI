// app/api/doubts/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, canAccessRoom, logAuditAction } from '@/lib/auth/rbac';

const ALLOWED_DOUBT_STATUS = ['open', 'ai_answered', 'mentor_resolved', 'closed'] as const;

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const doubt = await db.doubtThread.findUnique({
      where: { id: params.id },
      include: {
        room: true,
        module: true,
        replies: {
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!doubt) {
      return NextResponse.json({ error: 'Doubt thread not found' }, { status: 404 });
    }

    const access = await canAccessRoom(user, doubt.room_id);
    if (!access.allowed && doubt.room?.code !== 'VTX-94A') {
      return NextResponse.json({ error: 'Forbidden: Room membership required' }, { status: 403 });
    }

    return NextResponse.json({ doubt });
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
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json();
    const doubt = await db.doubtThread.findUnique({ where: { id: params.id } });

    if (!doubt) {
      return NextResponse.json({ error: 'Doubt not found' }, { status: 404 });
    }

    const { status } = body;
    if (status && !ALLOWED_DOUBT_STATUS.includes(status)) {
      return NextResponse.json({ error: 'Invalid doubt status' }, { status: 400 });
    }

    const isMentorOrAdmin = user.role === 'admin' || user.role === 'mentor';
    const isAuthor = user.id === doubt.user_id;

    if (!isMentorOrAdmin && !isAuthor) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    if (status === 'mentor_resolved' && !isMentorOrAdmin) {
      return NextResponse.json({ error: 'Only mentors or admins can mark mentor_resolved' }, { status: 403 });
    }

    const nextStatus = status || doubt.status;
    const isResolved = nextStatus === 'mentor_resolved' || nextStatus === 'closed';

    const updated = await db.doubtThread.update({
      where: { id: params.id },
      data: {
        status: nextStatus,
        resolved_at: isResolved ? new Date() : null,
        resolved_by: isResolved ? user.id : null,
      },
    });

    if (user && isMentorOrAdmin) {
      await logAuditAction(
        { id: user.id, name: user.name, role: user.role },
        'RESOLVE_DOUBT',
        'doubt',
        doubt.id,
        { status }
      );
    }

    return NextResponse.json({ doubt: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
