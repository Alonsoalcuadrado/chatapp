import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  createBackendSession,
  deleteBackendSession
} from '@/lib/backend';
import {
  expiredCookie,
  RATE_LIMIT_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  sessionCookie
} from '@/lib/session-cookie';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const session = await createBackendSession();
  const nextPath = request.nextUrl.searchParams.get('next') || '/';
  const response = NextResponse.redirect(new URL(nextPath, request.url));

  response.headers.append('Set-Cookie', sessionCookie(session.sessionId));
  response.headers.append('Set-Cookie', expiredCookie(RATE_LIMIT_COOKIE_NAME));
  return response;
}

export async function POST(): Promise<NextResponse> {
  const session = await createBackendSession();
  const response = NextResponse.json(session, { status: 201 });

  response.headers.append('Set-Cookie', sessionCookie(session.sessionId));
  response.headers.append('Set-Cookie', expiredCookie(RATE_LIMIT_COOKIE_NAME));
  return response;
}

export async function DELETE(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (sessionId) {
    await deleteBackendSession(sessionId);
  }

  const response = NextResponse.json({ ok: true });
  response.headers.append('Set-Cookie', expiredCookie(SESSION_COOKIE_NAME));
  response.headers.append('Set-Cookie', expiredCookie(RATE_LIMIT_COOKIE_NAME));
  return response;
}
