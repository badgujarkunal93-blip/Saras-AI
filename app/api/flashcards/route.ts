import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { learner } from '@/lib/auth/learner';
import { deck, reviseCard } from '@/lib/services/deck';

const invalid = () => NextResponse.json({ error: 'Invalid card' }, { status: 400 });
const valid = (s: unknown): s is string =>
  typeof s === 'string' && s.trim().length > 0 && s.length <= 5000;
export async function GET(req: NextRequest) {
  return NextResponse.json({
    flashcards: await deck(learner(req), req.nextUrl.searchParams.get('videoId') || undefined),
  });
}
export async function POST(req: NextRequest) {
  const user_id = learner(req);
  const { videoId, action, front, back } = await req.json();
  if (!valid(videoId) || !(await db.video.findUnique({ where: { id: videoId } }))) return invalid();
  if (action === 'regenerate') {
    const { regenerateVideoFlashcards } = await import('@/lib/services/ingestion');
    await regenerateVideoFlashcards(videoId, user_id);
    return NextResponse.json({ success: true, flashcards: await deck(user_id, videoId) });
  }
  if (!valid(front) || !valid(back)) return invalid();
  return NextResponse.json({
    flashcard: await db.personalCard.create({ data: { user_id, video_id: videoId, front, back } }),
  });
}
export async function PATCH(req: NextRequest) {
  const { id, front, back, mastered } = await req.json();
  if (
    !valid(id) ||
    (front !== undefined && !valid(front)) ||
    (back !== undefined && !valid(back)) ||
    (mastered !== undefined && typeof mastered !== 'boolean')
  )
    return invalid();
  const flashcard = await reviseCard(learner(req), id, { front, back, mastered });
  return flashcard ? NextResponse.json({ flashcard }) : invalid();
}
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id || !(await reviseCard(learner(req), id, { hidden: true }))) return invalid();
  return NextResponse.json({ success: true });
}
