import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

/** Role → landing page mapping */
const ROLE_LANDING: Record<string, string> = {
  ADMIN: '/admin',
  MODERATOR: '/moderator',
  TEACHER: '/teacher',
  STUDENT: '/student',
};

/** Build the public base URL from forwarded headers (Coolify/Traefik sets these) */
function getPublicBaseUrl(request: NextRequest): string {
  const proto = request.headers.get('x-forwarded-proto') || 'http';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  return `${proto}://${host}`;
}

/** Check if the request is actually over HTTPS (not just NODE_ENV) */
function isSecure(request: NextRequest): boolean {
  return (request.headers.get('x-forwarded-proto') || '').includes('https');
}

/**
 * Shared logic — exchanges auth code for tokens, sets cookies, redirects.
 */
async function handleAuthCallback(
  request: NextRequest,
  code: string,
  remember: boolean,
  force2faSetup: boolean
) {
  const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL ?? '';

  // Exchange auth code for tokens (server-to-server)
  const exchangeResponse = await fetch(`${API_URL}/auth/exchange-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });

  if (!exchangeResponse.ok) {
    return NextResponse.redirect(`${landingUrl}/login?error=invalid_code`);
  }

  const { data } = await exchangeResponse.json();
  const { accessToken, refreshToken } = data;

  // Decode JWT payload
  let role = 'STUDENT';
  try {
    const payloadStr = Buffer.from(accessToken.split('.')[1], 'base64').toString();
    const payload = JSON.parse(payloadStr);
    role = payload.role || 'STUDENT';
  } catch { /* fallback to STUDENT */ }

  // Use the public URL (not the internal Docker address)
  const baseUrl = getPublicBaseUrl(request);
  let redirectTo = ROLE_LANDING[role] || '/student';
  
  // Intercept and force setup 2FA — redirect to role-scoped profile page
  if (force2faSetup) {
    const roleLower = role.toLowerCase();
    redirectTo = `/${roleLower}/profile`;
  }

  const response = NextResponse.redirect(`${baseUrl}${redirectTo}`);

  const accessMaxAge = remember ? 60 * 60 * 24 * 7 : 60 * 60; // 7d or 1h
  const refreshMaxAge = 60 * 60 * 24 * 7;

  const secureCookie = isSecure(request);

  response.cookies.set('access_token', accessToken, {
    httpOnly: true,
    secure: secureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: accessMaxAge,
  });

  if (refreshToken) {
    response.cookies.set('refresh_token', refreshToken, {
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: refreshMaxAge,
    });
  }

  if (remember) {
    response.cookies.set('session_persist', '1', {
      httpOnly: false,
      secure: secureCookie,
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
 * POST handler — receives auth code via form POST (legacy / cross-origin).
 */
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const code = formData.get('code') as string;
  const remember = formData.get('remember') === '1';
  const force2faSetup = formData.get('force_2fa_setup') === '1';

  if (!code) {
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL ?? '';
    return NextResponse.redirect(`${landingUrl}/login`);
  }

  return handleAuthCallback(request, code, remember, force2faSetup);
}

/**
 * GET handler — receives auth code via redirect from the landing page.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const remember = request.nextUrl.searchParams.get('remember') === '1';
  const force2faSetup = request.nextUrl.searchParams.get('force_2fa_setup') === '1';

  if (!code) {
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL ?? '';
    return NextResponse.redirect(`${landingUrl}/login`);
  }

  return handleAuthCallback(request, code, remember, force2faSetup);
}
