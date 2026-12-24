import { NextRequest, NextResponse } from 'next/server';
import { learner } from '@/lib/auth/learner';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  return NextResponse.json(
    await db.mistake.findMany({ where: { user_id: learner(req) }, orderBy: { due: 'asc' } }),
  );
}
export async function PATCH(req: NextRequest) {
  const { id, remembered } = await req.json();
  if (typeof id !== 'string' || typeof remembered !== 'boolean')
    return NextResponse.json({ error: 'Invalid review' }, { status: 400 });
  const where = { id, user_id: learner(req) };
  const item = await db.mistake.findUnique({ where });
  if (!item) return NextResponse.json({ error: 'Unknown question' }, { status: 404 });
  const days = remembered ? [1, 3, 7, 14, 30][Math.min(4, item.reviews)] : 0;
  return NextResponse.json(
    await db.mistake.update({
      where,
      data: { reviews: remembered ? item.reviews + 1 : 0, due: new Date(Date.now() + days * 86400000) },
    }),
  );
}
