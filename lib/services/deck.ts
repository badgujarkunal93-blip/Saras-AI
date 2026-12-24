import { db } from '@/lib/db';
const include = { video: { select: { id: true, title: true, channel: true, thumbnail_url: true } } };
export async function deck(user_id: string, video_id?: string) {
  const [shared, personal] = await Promise.all([
    db.flashcard.findMany({ where: { video_id }, include, orderBy: { created_at: 'desc' } }),
    db.personalCard.findMany({ where: { user_id, video_id }, include, orderBy: { created_at: 'desc' } }),
  ]);
  const replaced = new Set(personal.map((c) => c.original_id));
  const generated = new Set(personal.filter((c) => c.generated).map((c) => c.video_id));
  return [
    ...personal.filter((c) => !c.hidden).map((c) => ({ ...c, id: c.original_id || c.id })),
    ...shared
      .filter((c) => !replaced.has(c.id) && !generated.has(c.video_id))
      .map((c) => ({ ...c, mastered: false })),
  ];
}
export async function reviseCard(
  user_id: string,
  id: string,
  changes: { mastered?: boolean; front?: string; back?: string; hidden?: boolean },
) {
  const base = await db.flashcard.findUnique({ where: { id } });
  if (!base) {
    const result = await db.personalCard.updateMany({
      where: { id, user_id, hidden: false },
      data: changes,
    });
    return result.count ? db.personalCard.findUnique({ where: { id, user_id } }) : null;
  }
  const key = { user_id, original_id: id };
  const card = await db.personalCard.upsert({
    where: { user_id_original_id: key },
    create: {
      ...key,
      video_id: base.video_id,
      ...changes,
      front: changes.front ?? base.front,
      back: changes.back ?? base.back,
    },
    update: changes,
  });
  return { ...card, id };
}
