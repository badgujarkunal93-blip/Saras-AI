import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE, signSession } from '@/lib/proctor/session';

export async function POST(req: NextRequest) {
  try {
    const { password } = await req.json();
    const expectedPassword = process.env.ADMIN_PASSWORD || 'vertex-admin-gdna';

    if (!password || password !== expectedPassword) {
      return NextResponse.json({ error: 'Invalid admin credentials' }, { status: 401 });
    }

    const res = NextResponse.json({ ok: true, role: 'admin', name: 'Mentor Lead' });
    res.cookies.set(ADMIN_COOKIE, signSession({ role: 'admin', name: 'Mentor Lead' }), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30, // 30 days
      path: '/',
    });

    return res;
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Admin login failed' }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, '', {
    httpOnly: true,
    maxAge: 0,
    path: '/',
  });
  return res;
}
