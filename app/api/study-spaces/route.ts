// app/api/study-spaces/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const userId = user?.id || 'guest_student';

    const spaces = await db.studySpace.findMany({
      where: {
        OR: [{ user_id: userId }, { is_shared: true }],
      },
      orderBy: { updated_at: 'desc' },
      include: {
        _count: {
          select: { sources: true, notes: true },
        },
      },
    });

    return NextResponse.json({ spaces });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const body = await req.json();

    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const userId = user?.id || body.user_id || 'guest_student';
    const userName = user?.name || body.user_name || 'Student';

    const space = await db.studySpace.create({
      data: {
        user_id: userId,
        user_name: userName,
        title,
        description: body.description || '',
        is_shared: !!body.is_shared,
      },
    });

    // Create initial conversation
    await db.studyConversation.create({
      data: {
        study_space_id: space.id,
        title: 'Main Study Chat',
      },
    });

    return NextResponse.json({ space }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
