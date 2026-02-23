import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

/**
 * Middleware-initiated silent refresh.
 *
 * When the access_token cookie has expired but the refresh_token still
 * exists, middleware redirects HERE instead of /login. This route:
 *  1. Reads the refresh_token cookie
 *  2. Calls the backend /auth/refresh endpoint
 *  3. Sets the new access_token cookie
 *  4. Redirects the user back to their original page
 *
 * If refresh fails, it falls through to /login.
 */
export async function GET(request: NextRequest) {
  const returnTo = request.nextUrl.searchParams.get('returnTo') || '/';
  const refreshToken = request.cookies.get('refresh_token')?.value;

  if (!refreshToken) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) {
      // Refresh token is dead — session is truly over
      const response = NextResponse.redirect(new URL('/login?reason=session_expired', request.url));
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      response.cookies.delete('session_persist');
      return response;
    }

    const { data } = await res.json();

    // Check if user has persistent sessions
    const isPersistent = request.cookies.get('session_persist')?.value === '1';
    const maxAge = isPersistent ? 60 * 60 * 24 * 7 : 60 * 60; // 7d or 1h

    const secureCookie =
      (request.headers.get('x-forwarded-proto') || '').includes('https');

    const response = NextResponse.redirect(new URL(returnTo, request.url));

    response.cookies.set('access_token', data.accessToken, {
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge,
    });

    return response;
  } catch {
    return NextResponse.redirect(new URL('/login?reason=session_expired', request.url));
  }
}
