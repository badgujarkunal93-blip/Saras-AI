// app/api/notifications/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { resolveCampusUser } from '@/lib/auth/rbac';

export async function GET(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const userId = user?.id || 'guest_student';

    const notifications = await db.notification.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 20,
    });

    const unreadCount = await db.notification.count({
      where: { user_id: userId, is_read: false },
    });

    return NextResponse.json({ notifications, unreadCount });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await resolveCampusUser(req);
    const userId = user?.id || 'guest_student';
    const body = await req.json();

    if (body.all) {
      await db.notification.updateMany({
        where: { user_id: userId, is_read: false },
        data: { is_read: true },
      });
      return NextResponse.json({ success: true });
    }

    if (body.id) {
      await db.notification.update({
        where: { id: body.id, user_id:userId },
        data: { is_read: true },
      });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Missing id or all parameter' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
