import { createRemoteJWKSet, jwtVerify } from 'jose';
import { NextRequest, NextResponse } from 'next/server';
import { cookieName, cookieOptions, issueSession, readSession } from '@/lib/auth/learner';

const keys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

export async function POST(req: NextRequest) {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!project) return NextResponse.json({ error: 'Firebase unavailable' }, { status: 503 });
  try {
    const { payload } = await jwtVerify(
      req.headers.get('authorization')?.replace(/^Bearer /, '') || '',
      keys,
      {
        algorithms: ['RS256'],
        audience: project,
        issuer: 'https://securetoken.google.com/' + project,
        requiredClaims: ['exp', 'iat', 'sub'],
      },
    );
    if (!payload.sub || payload.sub.length > 128) throw new Error();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(cookieName, await issueSession('firebase:' + payload.sub), cookieOptions);
    if (
      req.cookies.has('saras_student') &&
      (await readSession(req.cookies.get(cookieName)?.value)) !== 'firebase:' + payload.sub
    )
      res.cookies.delete('saras_student');
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid sign-in token' }, { status: 401 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookieName, await issueSession('guest:' + crypto.randomUUID()), cookieOptions);
  res.cookies.delete('saras_student');
  return res;
}
