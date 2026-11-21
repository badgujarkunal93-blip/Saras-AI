// app/api/search/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();

    if (!q || q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const [rooms, modules, doubts, resources, channels] = await Promise.all([
      db.room.findMany({
        where: {
          OR: [
            { title: { contains: q } },
            { code: { contains: q.toUpperCase() } },
            { description: { contains: q } },
          ],
        },
        take: 5,
      }),
      db.module.findMany({
        where: {
          OR: [
            { title: { contains: q } },
            { description: { contains: q } },
            { assignment_prompt: { contains: q } },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
      db.doubtThread.findMany({
        where: {
          OR: [
            { title: { contains: q } },
            { content: { contains: q } },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
      db.resource.findMany({
        where: {
          OR: [
            { title: { contains: q } },
            { url: { contains: q } },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
      db.channel.findMany({
        where: {
          name: { contains: q.toLowerCase() },
          is_archived: false,
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
    ]);

    const results = [
      ...rooms.map((r) => ({
        type: 'room',
        category: 'Rooms & Cohorts',
        title: `${r.title} (${r.code})`,
        subtitle: r.description || 'Active Cohort',
        url: `/room/${r.code}`,
      })),
      ...modules.map((m) => ({
        type: 'module',
        category: 'Learning Modules',
        title: m.title,
        subtitle: `Room: ${m.room.code}`,
        url: `/learn/${m.id}`,
      })),
      ...doubts.map((d) => ({
        type: 'doubt',
        category: 'Doubt Desk',
        title: d.title,
        subtitle: `Asked by ${d.user_name} • Status: ${d.status}`,
        url: `/room/${d.room.code}/doubts?thread=${d.id}`,
      })),
      ...channels.map((c) => ({
        type: 'channel',
        category: 'Channels',
        title: `#${c.name}`,
        subtitle: `Room: ${c.room.code} • ${c.topic || c.type}`,
        url: `/room/${c.room.code}/chat?channel=${c.id}`,
      })),
      ...resources.map((res) => ({
        type: 'resource',
        category: 'Resources',
        title: res.title,
        subtitle: `${res.category.toUpperCase()} • Room: ${res.room.code}`,
        url: res.url,
        isExternal: true,
      })),
    ];

    return NextResponse.json({ results });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
