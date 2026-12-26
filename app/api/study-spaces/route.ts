// app/api/study-spaces/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user?.id) return NextResponse.json({error:'Missing session'}, {status:401});
    const userId = user.id;

    const spaces = await db.studySpace.findMany({
      where: {
        OR: [{ user_id: userId }, { is_shared: true }],
      },
      orderBy: { updated_at: 'desc' },
      include: {
        sources:{where:{source_type:'youtube'},select:{id:true},take:1},
        _count: {
          select: { sources: true, notes: true },
        },
      },
    });

    return NextResponse.json({ spaces: spaces.map(space => {
      if (space.user_id === userId) {
        const {sources,...summary}=space;
        return {...summary,owned:true,kind:sources.length?'video':'document'};
      }
      const { id, title, description, is_shared, updated_at } = space;
      return { id, title, description, is_shared, updated_at };
    }) });
  } catch (error: any) {
    console.error('[API /api/study-spaces GET Error]:', error);
    return NextResponse.json(
      { error: 'Failed to load study spaces', spaces: [] },
      { status: 500 }
    );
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

    if(!user)return NextResponse.json({error:'Missing session'},{status:401});
    const userId = user.id;
    const userName = user?.name || body.user_name || 'Student';

    const space = await db.studySpace.create({
      data: {
        user_id: userId,
        user_name: userName,
        title,
        description: body.description || '',
        is_shared: body.is_shared===true,
        conversations:{create:{title:'Main Study Chat'}},
      },
    });

    return NextResponse.json({ space }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: "Failed to create notebook" }, { status: 500 });
  }
}
