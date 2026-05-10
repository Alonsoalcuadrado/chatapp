export const SESSION_COOKIE_NAME = 'home_assessment_session';
export const RATE_LIMIT_COOKIE_NAME = 'home_assessment_rate';

export function sessionCookie(value: string): string {
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=1800'
  ].join('; ');
}

export function expiredCookie(name: string): string {
  return [`${name}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'].join('; ');
}
