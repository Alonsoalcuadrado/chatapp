/**
 * @jest-environment node
 */

import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { POST } from '@/app/api/chat/route';

jest.mock('next/headers', () => ({
  cookies: jest.fn()
}));

describe('/api/chat Route Handler', () => {
  beforeEach(() => {
    process.env.NESTJS_BASE_URL = 'http://backend.test';
    jest.restoreAllMocks();
    mockedCookies().mockResolvedValue({
      get: (name: string) => {
        if (name === 'home_assessment_session') {
          return { name, value: 'session-123' };
        }

        return undefined;
      }
    } as Awaited<ReturnType<typeof cookies>>);
  });

  it('proxies the backend stream', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('data: {"token":"Hello"}\n\n'));
            controller.close();
          }
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream'
          }
        }
      )
    );

    const response = await POST(
      new NextRequest('http://localhost/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: 'Inspect the basement.' })
      })
    );

    expect(response.headers.get('Content-Type')).toContain('text/event-stream');
    expect(await response.text()).toContain('data: {"token":"Hello"}');
  });

  it('returns sessionExpired when NestJS returns 410', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Gone', { status: 410 }));

    const response = await POST(
      new NextRequest('http://localhost/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: 'Inspect the basement.' })
      })
    );

    expect(await response.json()).toEqual({ sessionExpired: true });
  });
});

function mockedCookies() {
  return cookies as jest.MockedFunction<typeof cookies>;
}
