import type { Response } from 'express';

export function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  const cookieDomain = process.env.COOKIE_DOMAIN || (isProduction ? '.vocalflow.site' : undefined);
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
    ...(cookieDomain ? { domain: cookieDomain } : {}),
  };
}

export function clearAuthCookies(res: Response) {
  const cookieOptions = getAuthCookieOptions();
  res.clearCookie('token', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
}
