// app/api/admin/people/route.ts
// Admin People & Role Management API

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireRole, logAuditAction } from '@/lib/auth/rbac';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin']);
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const roleFilter = searchParams.get('role');
    const search = searchParams.get('q')?.toLowerCase();

    const where: any = {};
    if (roleFilter && roleFilter !== 'all') {
      where.role = roleFilter;
    }
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { user_id: { contains: search } },
      ];
    }

    const profiles = await db.userProfile.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });

    // Augment with room memberships and proctor flag counts
    const augmented = await Promise.all(
      profiles.map(async (p) => {
        const [memberships, flagCount] = await Promise.all([
          db.roomMember.findMany({
            where: { user_id: p.user_id },
            include: { room: { select: { code: true, title: true } } },
          }),
          db.proctorFlag.count({
            where: { user_id: p.user_id, review_status: 'pending' },
          }),
        ]);

        return {
          id: p.id,
          user_id: p.user_id,
          name: p.name,
          email: p.email,
          role: p.role,
          status: p.status,
          created_at: p.created_at,
          rooms: memberships.map((m) => ({ code: m.room.code, title: m.room.title, role: m.role })),
          pendingFlags: flagCount,
        };
      })
    );

    return NextResponse.json({ users: augmented });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin']);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const { user_id, name, email, role = 'student', room_code } = body;

    if (!user_id || !email) {
      return NextResponse.json({ error: 'user_id and email are required' }, { status: 400 });
    }

    const existing = await db.userProfile.findFirst({
      where: { OR: [{ user_id }, { email }] },
    });

    if (existing) {
      return NextResponse.json({ error: 'User with this ID or email already exists' }, { status: 409 });
    }

    const user = await db.userProfile.create({
      data: {
        user_id,
        name: name || user_id,
        email,
        role,
        status: 'active',
      },
    });

    // Optionally assign to room
    if (room_code) {
      const room = await db.room.findUnique({ where: { code: room_code.toUpperCase() } });
      if (room) {
        await db.roomMember.upsert({
          where: { room_id_user_id: { room_id: room.id, user_id } },
          create: {
            room_id: room.id,
            user_id,
            user_name: name || user_id,
            role: role === 'mentor' ? 'mentor' : 'student',
          },
          update: {
            role: role === 'mentor' ? 'mentor' : 'student',
          },
        });
      }
    }

    await logAuditAction(
      { id: authCheck.user.id, name: authCheck.user.name, role: authCheck.user.role },
      'CREATE_USER',
      'user',
      user.user_id,
      { role, email, room_code }
    );

    return NextResponse.json({ user }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const authCheck = await requireRole(req, ['admin']);
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const { user_id, role, status } = body;

    if (!user_id) {
      return NextResponse.json({ error: 'user_id is required' }, { status: 400 });
    }

    const profile = await db.userProfile.findFirst({ where: { user_id } });
    if (!profile) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    const updated = await db.userProfile.update({
      where: { id: profile.id },
      data: {
        role: role !== undefined ? role : profile.role,
        status: status !== undefined ? status : profile.status,
      },
    });

    // Also update room members role if changed
    if (role) {
      await db.roomMember.updateMany({
        where: { user_id },
        data: { role: role === 'mentor' ? 'mentor' : 'student' },
      });
    }

    await logAuditAction(
      { id: authCheck.user.id, name: authCheck.user.name, role: authCheck.user.role },
      'UPDATE_USER_PERMISSIONS',
      'user',
      user_id,
      { previousRole: profile.role, newRole: role, previousStatus: profile.status, newStatus: status }
    );

    return NextResponse.json({ user: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
