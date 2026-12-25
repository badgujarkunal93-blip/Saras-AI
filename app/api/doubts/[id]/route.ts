// app/api/doubts/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser, logAuditAction } from '@/lib/auth/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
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
    const body = await req.json();
    const doubt = await db.doubtThread.findUnique({ where: { id: params.id } });

    if (!doubt) {
      return NextResponse.json({ error: 'Doubt not found' }, { status: 404 });
    }

    const { status, resolved_by } = body;
    const isMentorOrAdmin = user?.role === 'admin' || user?.role === 'mentor';
    const isAuthor = user?.id === doubt.user_id;

    if (!isMentorOrAdmin && !isAuthor) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const updated = await db.doubtThread.update({
      where: { id: params.id },
      data: {
        status: status || doubt.status,
        resolved_at: status === 'mentor_resolved' || status === 'closed' ? new Date() : null,
        resolved_by: resolved_by || user?.id || null,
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
