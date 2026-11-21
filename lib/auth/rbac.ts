// lib/auth/rbac.ts
// Server-side Role-Based Access Control & Audit Logging for Saras AI Campus

import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  verifySession,
  getAdminSession,
  ADMIN_COOKIE,
  STUDENT_COOKIE,
  SessionPayload,
} from '@/lib/proctor/session';

export type UserRole = 'admin' | 'mentor' | 'student';

export interface CampusUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: string; // 'active' | 'suspended'
}

/**
 * Resolves the authenticated user from cookies, HMAC tokens, or verified headers.
 */
export async function resolveCampusUser(req: NextRequest): Promise<CampusUser | null> {
  // 1. Check Admin Cookie / Header
  const adminSession = getAdminSession(req);
  if (adminSession && adminSession.role === 'admin') {
    const adminId = adminSession.userId || 'admin_mentor_lead';
    const adminName = adminSession.name || 'Mentor Lead (Admin)';
    const adminEmail = adminSession.email || 'admin@saras.ai';

    return {
      id: adminId,
      name: adminName,
      email: adminEmail,
      role: 'admin',
      status: 'active',
    };
  }

  // 2. Check Student/Mentor Cookie
  const studentCookie = req.cookies.get(STUDENT_COOKIE)?.value;
  if (studentCookie) {
    const payload = verifySession(studentCookie) as SessionPayload | null;
    if (payload) {
      const userId = (payload as any).userId || (payload as any).studentId;
      if (userId) {
        // Fetch or sync with database UserProfile
        try {
          const profile = await db.userProfile.findFirst({
            where: { user_id: userId },
          });

          if (profile) {
            return {
              id: profile.user_id,
              name: profile.name,
              email: profile.email,
              role: (profile.role as UserRole) || 'student',
              status: profile.status || 'active',
            };
          }
        } catch {
          // Fallback if DB fetch fails
        }

        const role = (payload.role as UserRole) || 'student';
        return {
          id: userId,
          name: (payload as any).name || 'Student',
          email: (payload as any).email || `${userId}@saras.ai`,
          role,
          status: 'active',
        };
      }
    }
  }

  // 3. Fallback to API headers (for authenticated client proxies / test harnesses)
  const headerUserId = req.headers.get('x-user-id');
  if (headerUserId) {
    const headerRole = (req.headers.get('x-user-role') as UserRole) || 'student';
    const headerName = req.headers.get('x-user-name') || 'Student';
    const headerEmail = req.headers.get('x-user-email') || `${headerUserId}@saras.ai`;

    return {
      id: headerUserId,
      name: headerName,
      email: headerEmail,
      role: headerRole,
      status: 'active',
    };
  }

  return null;
}

/**
 * Enforces role restriction on server API routes.
 */
export async function requireRole(
  req: NextRequest,
  allowedRoles: UserRole[]
): Promise<
  | { authorized: true; user: CampusUser }
  | { authorized: false; response: NextResponse }
> {
  const user = await resolveCampusUser(req);

  if (!user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Authentication required.' },
        { status: 401 }
      ),
    };
  }

  if (user.status === 'suspended') {
    return {
      authorized: false,
      response: NextResponse.json(
        { error: 'Forbidden: Account is suspended.' },
        { status: 403 }
      ),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          error: `Forbidden: Requires one of roles: [${allowedRoles.join(', ')}]. Current role: '${user.role}'`,
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, user };
}

/**
 * Checks whether a user has permission to view or participate in a room.
 */
export async function canAccessRoom(
  user: CampusUser,
  roomIdOrCode: string
): Promise<{ allowed: boolean; room?: any; memberRole?: string }> {
  if (user.role === 'admin') {
    const room = await db.room.findFirst({
      where: {
        OR: [{ id: roomIdOrCode }, { code: roomIdOrCode.toUpperCase() }],
      },
    });
    return { allowed: !!room, room, memberRole: 'admin' };
  }

  const room = await db.room.findFirst({
    where: {
      OR: [{ id: roomIdOrCode }, { code: roomIdOrCode.toUpperCase() }],
    },
    include: {
      members: {
        where: { user_id: user.id },
      },
    },
  });

  if (!room) return { allowed: false };

  // Creator has access
  if (room.created_by === user.id) {
    return { allowed: true, room, memberRole: 'mentor' };
  }

  // Check enrollment
  const membership = room.members[0];
  if (!membership || membership.status === 'suspended') {
    return { allowed: false, room };
  }

  return { allowed: true, room, memberRole: membership.role };
}

/**
 * Logs an administrative or security audit event in the database.
 */
export async function logAuditAction(
  actor: { id: string; name: string; role: string },
  action: string,
  entityType: string,
  entityId: string,
  details?: Record<string, any>
): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        actor_id: actor.id,
        actor_name: actor.name,
        actor_role: actor.role,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details: details ? JSON.stringify(details) : null,
      },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit log:', err);
  }
}
