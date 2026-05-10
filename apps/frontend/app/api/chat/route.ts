import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { backendBaseUrl } from '@/lib/backend';
import { checkRateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_COOKIE_NAME, SESSION_COOKIE_NAME } from '@/lib/session-cookie';

export const runtime = 'edge';

interface ChatRequestBody {
  message?: unknown;
}

export async function POST(request: NextRequest): Promise<Response> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!sessionId) {
    return NextResponse.json({ sessionExpired: true });
  }

  const rateLimit = checkRateLimit(cookieStore.get(RATE_LIMIT_COOKIE_NAME)?.value);

  if (!rateLimit.allowed) {
    return new Response(JSON.stringify({ message: 'Rate limit exceeded.' }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(rateLimit.retryAfterSeconds ?? 60),
        'Set-Cookie': rateLimit.cookie
      }
    });
  }

  const body = (await request.json()) as ChatRequestBody;

  if (typeof body.message !== 'string' || body.message.trim().length === 0) {
    return NextResponse.json(
      { message: 'Message cannot be empty.' },
      {
        status: 400,
        headers: {
          'Set-Cookie': rateLimit.cookie
        }
      }
    );
  }

  const backendResponse = await fetch(`${backendBaseUrl()}/chat/${sessionId}/message`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ message: body.message }),
    cache: 'no-store'
  });

  if (backendResponse.status === 404 || backendResponse.status === 410) {
    return NextResponse.json(
      { sessionExpired: true },
      {
        headers: {
          'Set-Cookie': rateLimit.cookie
        }
      }
    );
  }

  if (!backendResponse.ok || !backendResponse.body) {
    return new Response(await backendResponse.text(), {
      status: backendResponse.status,
      headers: {
        'Content-Type': backendResponse.headers.get('Content-Type') || 'application/json',
        'Set-Cookie': rateLimit.cookie
      }
    });
  }

  return new Response(backendResponse.body, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Set-Cookie': rateLimit.cookie
    }
  });
}
