import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

/** Role → landing page mapping (mirrors @wmchpro/types ROLE_LANDING_PAGE) */
const ROLE_LANDING: Record<string, string> = {
  ADMIN: '/admin',
  MODERATOR: '/admin/leads',
  TEACHER: '/teacher',
  STUDENT: '/student',
};

/**
 * Auth callback — receives a one-time auth code via POST from the landing page,
 * exchanges it for tokens server-to-server, and sets httpOnly cookies.
 * Redirects to the role-specific landing page.
 */
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const code = formData.get('code') as string;
  const remember = formData.get('remember') === '1';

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

  // Decode JWT payload (no verification needed — we just received it from our own API)
  let role = 'STUDENT';
  try {
    const payloadStr = Buffer.from(accessToken.split('.')[1], 'base64').toString();
    const payload = JSON.parse(payloadStr);
    role = payload.role || 'STUDENT';
  } catch { /* fallback to STUDENT */ }

  // Redirect to role-specific landing page
  const redirectTo = ROLE_LANDING[role] || '/student';
  const response = NextResponse.redirect(new URL(redirectTo, request.url));

  // Cookie expiry: 15 min default, 7 days if "Remember Me"
  const accessMaxAge = remember ? 60 * 60 * 24 * 7 : 60 * 15;
  const refreshMaxAge = 60 * 60 * 24 * 7; // Always 7 days

  // Set access token cookie (httpOnly — JS cannot read this)
  response.cookies.set('access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: accessMaxAge,
  });

  // Set refresh token cookie (httpOnly, long-lived)
  if (refreshToken) {
    response.cookies.set('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: refreshMaxAge,
    });
  }

  // Flag for SessionManager: skip inactivity timeout when "Remember Me" is on
  if (remember) {
    response.cookies.set('session_persist', '1', {
      httpOnly: false, // Readable by JS (not sensitive)
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: refreshMaxAge,
    });
  } else {
    response.cookies.delete('session_persist');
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
