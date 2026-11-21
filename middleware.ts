import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const ADMIN_COOKIE = 'saras_admin';

/**
 * Edge-compatible middleware. Full cryptographic HMAC verification occurs
 * in API routes and server actions via lib/proctor/session.ts.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isAdminApi = pathname.startsWith('/api/admin') && pathname !== '/api/admin/login';

  if (isAdminPage || isAdminApi) {
    const adminCookie = req.cookies.get(ADMIN_COOKIE)?.value;
    const authHeader = req.headers.get('authorization');
    const isHeaderAuth =
      authHeader &&
      authHeader.startsWith('Bearer ') &&
      authHeader.substring(7).trim() === (process.env.ADMIN_PASSWORD || 'vertex-admin-gdna');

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

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
