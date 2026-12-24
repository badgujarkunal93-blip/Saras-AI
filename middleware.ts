import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'saras_admin';

/**
 * Edge-compatible middleware. Full cryptographic HMAC verification occurs
 * in API routes and server actions via lib/proctor/session.ts.
 */
import { readSession, issueSession, cookieName, cookieOptions } from './lib/auth/learner';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isAdminApi = pathname.startsWith('/api/admin') && pathname !== '/api/admin/login';

  if (isAdminPage || isAdminApi) {
    const adminCookie = req.cookies.get(ADMIN_COOKIE)?.value;
    const authHeader = req.headers.get('authorization');
    const isHeaderAuth =
      authHeader &&
      authHeader.startsWith('Bearer ') &&
      authHeader.substring(7).trim() === (process.env.ADMIN_PASSWORD);

    if (!adminCookie && !isHeaderAuth) {
      if (isAdminApi) {
        return NextResponse.json({ error: 'Unauthorized. Admin credentials required.' }, { status: 401 });
      }
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = '/admin/login';
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname === '/api/session') return NextResponse.next();
  const current = await readSession(req.cookies.get(cookieName)?.value);
  const id = current || 'guest:' + crypto.randomUUID();
  const headers = new Headers(req.headers);
  for (const key of ['x-user-id','x-user-role','x-user-name','x-user-email']) headers.delete(key);
  headers.set('x-saras-learner', id);
  const response = NextResponse.next({request:{headers}});
  if (!current) response.cookies.set(cookieName, await issueSession(id), cookieOptions);
  return response;
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)', '/api/:path*'],
};
