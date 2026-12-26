import { previewKey } from './lib/preview.generated';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'saras_admin';

/**
 * Edge-compatible middleware. Full cryptographic HMAC verification occurs
 * in API routes and server actions via lib/proctor/session.ts.
 */
import { readSession, issueSession, cookieName, cookieOptions } from './lib/auth/learner';

// Per-instance limits for expensive operations. Use a shared limiter at the gateway for multi-instance deployments.
const windows = new Map<string, { until: number; count: number }>();
function throttled(key: string, limit: number) {
  const now = Date.now();
  const entry = windows.get(key);
  if (entry && entry.until > now) return ++entry.count > limit;
  if (entry) windows.delete(key);
  if (windows.size >= 5000) {
    for (const [k, v] of windows) {
      if (v.until <= now) windows.delete(k);
    }
    while (windows.size >= 5000) {
      const oldestKey = windows.keys().next().value;
      if (oldestKey === undefined) break;
      windows.delete(oldestKey);
    }
  }
  windows.set(key, { until: now + 60000, count: 1 });
  return false;
}

async function verifySignedCookie(value: string | undefined, allowedRoles: string[]) {
  if (!value || !process.env.PROCTOR_SECRET) return false;
  try {
    const [body, signature, extra] = value.split('.');
    if (!body || !signature || extra !== undefined) return false;
    const decode = (s: string) =>
      Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(process.env.PROCTOR_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    if (!(await crypto.subtle.verify('HMAC', key, decode(signature), encoder.encode(body))))
      return false;
    const session = JSON.parse(new TextDecoder().decode(decode(body)));
    return (
      allowedRoles.includes(session.role) &&
      Number.isFinite(session.iat) &&
      Date.now() - session.iat <= 30 * 86400000
    );
  } catch {
    return false;
  }
}

import {paths,preview} from './lib/site';

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const response = await handleRequest(req);
  if (!preview && paths.includes(path)) return response;
  response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  response.headers.set('Cache-Control','private, no-store');
  return response;
}

async function handleRequest(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isAdminApi = pathname.startsWith('/api/admin') && pathname !== '/api/admin/login';

  if (
    previewKey &&
    (pathname.startsWith('/api/admin') ||
      pathname === '/api/upload' ||
      (pathname === '/api/session' && req.method === 'POST'))
  )
    return NextResponse.json({ error: 'Unavailable in temporary demo mode' }, { status: 403 });

  if (isAdminPage || isAdminApi) {
    const adminCookie = req.cookies.get(ADMIN_COOKIE)?.value;
    const mentorCookie = req.cookies.get('saras_student')?.value;
    const authHeader = req.headers.get('authorization');
    const isHeaderAuth =
      authHeader &&
      authHeader.startsWith('Bearer ') &&
      process.env.ADMIN_PASSWORD &&
      authHeader.substring(7).trim() === process.env.ADMIN_PASSWORD;

    const hasAdmin = await verifySignedCookie(adminCookie, ['admin']);
    const hasMentor = await verifySignedCookie(mentorCookie, ['mentor', 'admin']);

    if (!isHeaderAuth && !hasAdmin && !hasMentor) {
      if (isAdminApi) {
        return NextResponse.json(
          { error: 'Unauthorized. Admin credentials required.' },
          { status: 401 },
        );
      }
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = '/admin/login';
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (
    req.method === 'POST' &&
    pathname === '/api/admin/login' &&
    throttled('admin:' + (req.ip || 'local'), 10)
  )
    return NextResponse.json({ error: 'Retry in one minute' }, { status: 429 });
  if (pathname === '/api/session') return NextResponse.next();
  let current: string | undefined;
  try {
    current = await readSession(req.cookies.get(cookieName)?.value);
  } catch {
    current = undefined;
  }
  const id = current || 'guest:' + crypto.randomUUID();
  if (
    req.method === 'POST' &&
    /^\/api\/(videos\/ingest|study-spaces\/video|chat|study-spaces\/[^/]+\/chat)$/.test(pathname) &&
    throttled(id, 20)
  )
    return NextResponse.json({ error: 'Retry in one minute' }, { status: 429 });
  const headers = new Headers(req.headers);
  for (const key of ['x-user-id', 'x-user-role', 'x-user-name', 'x-user-email']) headers.delete(key);
  headers.set('x-saras-learner', id);
  const response = NextResponse.next({ request: { headers } });
  if (pathname.startsWith('/api/') || pathname === '/dashboard')
    response.headers.set('Cache-Control', 'private, no-store');
  if (!current) {
    try {
      response.cookies.set(cookieName, await issueSession(id), cookieOptions);
    } catch {
      // Avoid failing edge routing if session signing is unavailable
    }
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)', '/api/:path*'],
};
