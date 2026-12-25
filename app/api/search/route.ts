// app/api/search/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';
import { isSafeExternalUrl, notebookRoute, notebookVideoRoute } from '@/lib/routes';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();

    if (!q || q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    const isPrivileged = user.role === 'admin' || user.role === 'mentor';
    const roomAccessFilter: any = isPrivileged
      ? {}
      : {
          OR: [
            { code: 'VTX-94A' },
            { created_by: user.id },
            { members: { some: { user_id: user.id } } },
          ],
        };

    const [spaces, videos, concepts, rooms, modules, doubts, resources, channels] = await Promise.all([
      db.studySpace.findMany({
        where: {
          AND: [
            { OR: [{ user_id: user.id }, { is_shared: true }] },
            { OR: [{ title: { contains: q } }, { description: { contains: q } }] },
          ],
        },
        take: 5,
      }),
      db.video.findMany({
        where: {
          OR: [{ title: { contains: q } }, { channel: { contains: q } }],
        },
        take: 5,
      }),
      db.concept.findMany({
        where: {
          OR: [{ name: { contains: q } }, { category: { contains: q } }],
        },
        take: 5,
      }),
      db.room.findMany({
        where: {
          AND: [
            roomAccessFilter,
            {
              OR: [
                { title: { contains: q } },
                { code: { contains: q.toUpperCase() } },
                { description: { contains: q } },
              ],
            },
          ],
        },
        take: 5,
      }),
      db.module.findMany({
        where: {
          AND: [
            isPrivileged ? {} : { room: roomAccessFilter },
            {
              OR: [
                { title: { contains: q } },
                { description: { contains: q } },
                { assignment_prompt: { contains: q } },
              ],
            },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
      db.doubtThread.findMany({
        where: {
          AND: [
            isPrivileged ? {} : { room: roomAccessFilter },
            {
              OR: [
                { title: { contains: q } },
                { content: { contains: q } },
              ],
            },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
      db.resource.findMany({
        where: {
          AND: [
            isPrivileged ? {} : { room: roomAccessFilter },
            {
              OR: [
                { title: { contains: q } },
                { url: { contains: q } },
              ],
            },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
      db.channel.findMany({
        where: {
          AND: [
            { name: { contains: q.toLowerCase() }, is_archived: false },
            isPrivileged ? {} : { room: roomAccessFilter },
          ],
        },
        include: { room: { select: { code: true } } },
        take: 5,
      }),
    ]);

    const results = [
      ...spaces.map((s) => ({
        type: 'notebook',
        category: 'Notebooks',
        title: s.title,
        subtitle: s.description || 'Study Notebook',
        url: notebookRoute(s.id),
      })),
      ...videos.map((v) => ({
        type: 'video',
        category: 'Video Lessons',
        title: v.title,
        subtitle: `${v.channel} • Interactive Lesson`,
        url: notebookVideoRoute(v.id),
      })),
      ...concepts.map((c) => ({
        type: 'concept',
        category: 'Knowledge Map',
        title: c.name,
        subtitle: c.category,
        url: '/knowledge-map',
      })),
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
      ...resources
        .filter((res) => isSafeExternalUrl(res.url))
        .map((res) => ({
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
