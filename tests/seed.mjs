import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
if (!process.env.DATABASE_URL?.endsWith('.sqlite') || !process.env.DATABASE_URL.includes('saras-'))
  throw Error('Need an isolated test database');
await db.video.create({
  data: {
    id: 'test-video',
    youtube_video_id: 'test1234567',
    title: 'Mechanics',
    status: 'ready',
    flashcards: { create: { id: 'orbit', front: 'What holds a moon in orbit?', back: 'Gravity' } },
  },
});
await db.concept.create({
  data: { name: 'Gravity', slug: 'gravity', description: 'An attractive force.' },
});
await db.$disconnect();
