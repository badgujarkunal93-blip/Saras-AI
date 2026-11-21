// app/api/study-spaces/[id]/notes/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const notes = await db.studyNote.findMany({
      where: { study_space_id: params.id },
      orderBy: { updated_at: 'desc' },
    });
    return NextResponse.json({ notes });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const title = String(body.title || 'Untitled Note').trim();
    const content = String(body.content || '').trim();

    const note = await db.studyNote.create({
      data: {
        study_space_id: params.id,
        title,
        content,
      },
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const { note_id, title, content } = body;

    if (!note_id) {
      return NextResponse.json({ error: 'note_id required' }, { status: 400 });
    }

    const updated = await db.studyNote.update({
      where: { id: note_id },
      data: {
        title: title !== undefined ? title : undefined,
        content: content !== undefined ? content : undefined,
        updated_at: new Date(),
      },
    });

    return NextResponse.json({ note: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(req.url);
    const noteId = searchParams.get('note_id');
    if (!noteId) {
      return NextResponse.json({ error: 'note_id required' }, { status: 400 });
    }

    await db.studyNote.delete({ where: { id: noteId } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
