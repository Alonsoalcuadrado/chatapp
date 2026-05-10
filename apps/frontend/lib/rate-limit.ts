import { RATE_LIMIT_COOKIE_NAME } from './session-cookie';

const LIMIT = 20;
const WINDOW_MS = 60 * 60 * 1000;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
  cookie: string;
}

export function checkRateLimit(rawCookie: string | undefined, now = Date.now()): RateLimitResult {
  const timestamps = parseTimestamps(rawCookie).filter((timestamp) => now - timestamp < WINDOW_MS);

  if (timestamps.length >= LIMIT) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((WINDOW_MS - (now - oldest)) / 1000));

    return {
      allowed: false,
      retryAfterSeconds,
      cookie: serializeTimestamps(timestamps)
    };
  }

  timestamps.push(now);

  return {
    allowed: true,
    cookie: serializeTimestamps(timestamps)
  };
}

function parseTimestamps(rawCookie: string | undefined): number[] {
  if (!rawCookie) {
    return [];
  }

  return rawCookie
    .split('.')
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);
}

function serializeTimestamps(timestamps: number[]): string {
  return [
    `${RATE_LIMIT_COOKIE_NAME}=${timestamps.join('.')}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${WINDOW_MS / 1000}`
  ].join('; ');
}
