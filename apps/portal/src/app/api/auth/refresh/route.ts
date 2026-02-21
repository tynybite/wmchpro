import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

/**
 * BFF token refresh — reads the httpOnly refresh_token cookie,
 * sends it to the backend /auth/refresh endpoint, and updates
 * the access_token cookie with the new token.
 *
 * Client components call POST /api/auth/refresh to silently
 * renew their session without ever seeing the tokens.
 */
export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get('refresh_token')?.value;

  if (!refreshToken) {
    return NextResponse.json(
      { success: false, error: 'No refresh token' },
      { status: 401 },
    );
  }

  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return NextResponse.json(
        { success: false, error: body.error ?? 'Refresh failed' },
        { status: 401 },
      );
    }

    const { data } = await res.json();

    const response = NextResponse.json({ success: true });

    response.cookies.set('access_token', data.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 15, // 15 minutes
    });

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: 'Refresh request failed' },
      { status: 502 },
    );
  }
}
