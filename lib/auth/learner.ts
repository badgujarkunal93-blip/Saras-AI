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

async function key(): Promise<Uint8Array> {
  const secret = process.env.PROCTOR_SECRET?.trim();
  if (secret) return new TextEncoder().encode(secret);

  const seed = [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.DATABASE_URL,
    process.env.ADMIN_PASSWORD,
    process.env.VERCEL_PROJECT_ID,
    'saras-ai-learner-session-v1',
  ]
    .filter(Boolean)
    .join('|');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed));
  return new Uint8Array(digest);
}

export async function issueSession(id: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(id)
    .setAudience('saras-learning')
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(await key());
}

export async function readSession(token?: string) {
  if (!token) return;
  try {
    const { payload } = await jwtVerify(token, await key(), {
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
