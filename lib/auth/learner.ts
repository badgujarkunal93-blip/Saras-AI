import {previewKey} from '../preview.generated'
import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest } from 'next/server';

export const cookieName = 'saras_learner';
export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 86400,
};

function key() {
  const secret = previewKey || process.env.PROCTOR_SECRET;
  if (!secret) throw new Error('Set PROCTOR_SECRET');
  return new TextEncoder().encode(secret);
}

export function issueSession(id: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setAudience('saras-learning')
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(key());
}

export async function readSession(token?: string) {
  if (!token) return;
  try {
    const { payload } = await jwtVerify(token, key(), {
      algorithms: ['HS256'],
      audience: 'saras-learning',
    });
    return payload.sub;
  } catch {
    return;
  }
}

// Middleware always replaces this header on API requests.
export function learner(req: NextRequest) {
  const id = req.headers.get('x-saras-learner');
  if (!id) throw new Error('Missing learner session');
  return id;
}
