// app/api/study-spaces/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const owner = (await resolveCampusUser(req))?.id;
    if (!owner) return NextResponse.json({error:'Missing session'}, {status:401});
    const space = await db.studySpace.findUnique({
      where: { id: params.id, user_id: owner },
      include: {
        sources: { orderBy: { created_at: 'asc' } },
        conversations: {
          include: {
            messages: { orderBy: { created_at: 'asc' } },
          },
          orderBy: { created_at: 'asc' },
        },
        notes: { orderBy: { updated_at: 'desc' } },
      },
    });

    if (!space) {
      // Sharing a summary does not publish files, notes or conversation history.
      const summary = await db.studySpace.findFirst({
        where: { id: params.id, is_shared: true },
        select: { id:true, title:true, description:true, is_shared:true },
      });
      if (summary) return NextResponse.json({space:{...summary,sources:[],notes:[],conversations:[]}});
      return NextResponse.json({ error: 'Study space not found' }, { status: 404 });
    }

    return NextResponse.json({
      space: {
        ...space,
        conversations: space.conversations.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({
            ...m,
            citations: (() => {
              try {
                return JSON.parse(m.citations || '[]');
              } catch {
                return [];
              }
            })(),
          })),
        })),
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await resolveCampusUser(req);
    const space = await db.studySpace.findUnique({ where: { id: params.id } });

    if (!space) {
      return NextResponse.json({ error: 'Study space not found' }, { status: 404 });
    }

    if (user?.role !== 'admin' && user?.id !== space.user_id) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    await db.studySpace.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
