import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

/**
 * Auth callback — receives a one-time auth code via POST from the landing page,
 * exchanges it for tokens server-to-server, and sets httpOnly cookies.
 *
 * SECURITY:
 * - Tokens are NEVER in URL query parameters
 * - access_token cookie is httpOnly (XSS-proof)
 * - Auth code is one-time-use with 30s TTL
 */
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const code = formData.get('code') as string;
  const redirect = (formData.get('redirect') as string) || '/admin';

  if (!code) {
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || 'http://localhost:4321';
    return NextResponse.redirect(`${landingUrl}/login`);
  }

  // Exchange auth code for tokens (server-to-server)
  const exchangeResponse = await fetch(`${API_URL}/auth/exchange-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });

  if (!exchangeResponse.ok) {
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || 'http://localhost:4321';
    return NextResponse.redirect(`${landingUrl}/login?error=invalid_code`);
  }

  const { data } = await exchangeResponse.json();
  const { accessToken, refreshToken } = data;

  const response = NextResponse.redirect(new URL(redirect, request.url));

  // Set access token cookie (httpOnly — JS cannot read this)
  response.cookies.set('access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 15, // 15 minutes (matches JWT expiry)
  });

  // Set refresh token cookie (httpOnly, long-lived)
  if (refreshToken) {
    response.cookies.set('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days (matches JWT expiry)
    });
  }

  return response;
}

/**
 * GET handler — kept for backward compatibility redirect.
 * Redirects old URL-based auth to the login page.
 */
export async function GET(request: NextRequest) {
  const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || 'http://localhost:4321';
  return NextResponse.redirect(`${landingUrl}/login`);
}
