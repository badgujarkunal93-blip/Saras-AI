import { PrismaClient } from '@prisma/client';
import { getAllVertexGdnaVideos } from '../lib/data/vertexGdnaCourse';
import { registerLesson } from '../lib/services/course';
const db = new PrismaClient();
async function seed() {
  if (!process.env.DATABASE_URL?.match(/\/prisma\/preview-[a-f0-9]{16}\.db$/))
    throw Error('Preview database required');
  for (const lesson of getAllVertexGdnaVideos()) await registerLesson(db, lesson);
  await db.room.create({
    data: {
      title: 'Deep learning demo',
      code: 'VTX-DEMO',
      description: 'Temporary practice room. Use a nickname and sample content only.',
    },
  });
  const lessons = getAllVertexGdnaVideos();
  for (const [from, to] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 4],
    [4, 5],
    [5, 6],
    [6, 7],
    [1, 8],
    [0, 9],
  ]) {
    await db.conceptRelationship.create({
      data: {
        source_concept: { connect: { slug: 'lecture-' + lessons[from].id } },
        target_concept: { connect: { slug: 'lecture-' + lessons[to].id } },
        relationship_type: 'prerequisite',
      },
    });
  }
}
seed().finally(() => db.$disconnect());
