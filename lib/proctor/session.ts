import crypto from 'crypto';
import type { NextRequest } from 'next/server';

const SECRET = process.env.PROCTOR_SECRET;

export type SessionRole = 'admin' | 'mentor' | 'student';

export type SessionPayload =
  | { role: 'admin'; name?: string; userId?: string; email?: string }
  | { role: 'mentor'; userId: string; name: string; email?: string; roomId?: string; roomCode?: string }
  | { role: 'student'; studentId: string; userId?: string; roomId?: string; name: string; roomCode?: string; email?: string };

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function hmac(data: string): string {
  if (!SECRET) throw new Error('Set PROCTOR_SECRET');
  return crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
}

export function signSession(payload: SessionPayload): string {
  const body = b64url(JSON.stringify({ ...payload, iat: Date.now() }));
  return `${body}.${hmac(body)}`;
}

export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!SECRET || !token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = hmac(body);

  try {
    if (
      sig.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    ) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as SessionPayload & { iat: number };
    // Session expiration: 30 days
    if (Date.now() - payload.iat > 30 * 24 * 60 * 60 * 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export const ADMIN_COOKIE = 'saras_admin';
export const STUDENT_COOKIE = 'saras_student';

export function getAdminSession(req: NextRequest): SessionPayload | null {
  const cookieVal = req.cookies.get(ADMIN_COOKIE)?.value;
  const s = verifySession(cookieVal);
  if (s && s.role === 'admin') return s;

  // Header auth fallback for API testing (Authorization: Bearer <ADMIN_PASSWORD>)
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    if (process.env.ADMIN_PASSWORD && token === process.env.ADMIN_PASSWORD) {
      return { role: 'admin', name: 'Mentor Lead' };
    }
  }

  return null;
}

export function getStudentSession(req: NextRequest): (Extract<SessionPayload, { role: 'student' }>) | null {
  const cookieVal = req.cookies.get(STUDENT_COOKIE)?.value;
  const s = verifySession(cookieVal);
  if (s && s.role === 'student' && s.studentId===req.headers.get('x-saras-learner')) return s as Extract<SessionPayload, { role: 'student' }>;

  return null;
}
