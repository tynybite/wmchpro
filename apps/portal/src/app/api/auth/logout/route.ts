import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

/**
 * BFF logout — clears httpOnly cookies and invalidates the
 * server-side session. Called by the SessionManager on timeout
 * or manual logout.
 */
export async function POST(request: NextRequest) {
  const accessToken = request.cookies.get('access_token')?.value;

  // Best-effort server-side session invalidation
  if (accessToken) {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
    } catch {
      // Ignore — cookie clearing is the critical step
    }
  }

  const response = NextResponse.json({ success: true });

  response.cookies.delete('access_token');
  response.cookies.delete('refresh_token');

  return response;
}
