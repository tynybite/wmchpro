import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { ROLE_ALLOWED_ROUTES, ROLE_LANDING_PAGE } from '@wmchpro/types';
import type { Role } from '@wmchpro/types';

const JWT_SECRET = process.env.JWT_SECRET;

/**
 * Next.js Middleware — Full JWT verification + RBAC redirects.
 *
 * Security layers:
 * 1. Check for access_token in httpOnly cookie
 * 2. Verify JWT signature with `jose` (Edge-compatible)
 * 3. Check role against route permissions
 * 4. Redirect unauthorized users
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes — skip auth
  if (
    pathname === '/login' ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Get access token from httpOnly cookie
  const accessToken = request.cookies.get('access_token')?.value;

  if (!accessToken) {
    // If a refresh token exists, attempt a silent refresh instead of hard logout
    const refreshToken = request.cookies.get('refresh_token')?.value;
    if (refreshToken) {
      const refreshUrl = new URL('/api/auth/refresh-redirect', request.url);
      refreshUrl.searchParams.set('returnTo', pathname);
      return NextResponse.redirect(refreshUrl);
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // SECURITY: Full JWT signature verification using jose (Edge-compatible)
  try {
    if (!JWT_SECRET) {
      console.error('[middleware] JWT_SECRET is not configured');
      return NextResponse.redirect(new URL('/login', request.url));
    }

    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(accessToken, secret);

    const userId = payload.userId as string;
    const email = payload.email as string;
    const role = payload.role as Role;
    const exp = payload.exp as number;

    // Check expiry (jose already checks this, but belt-and-suspenders)
    if (exp * 1000 < Date.now()) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('returnTo', pathname);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete('access_token');
      return response;
    }

    // Check if user is trying to access a route they're not allowed to
    const allowedRoutes = ROLE_ALLOWED_ROUTES[role] ?? [];
    const isAllowed = allowedRoutes.some((route) => pathname.startsWith(route));

    // Security fallback: if user reaches portal with no 2FA configured,
    // clear their stale cookies and redirect to landing login.
    // The login flow will enforce 2FA setup before allowing portal access.
    const twoFactorAppEnabled = payload.twoFactorAppEnabled as boolean | undefined;
    const twoFactorEmailEnabled = payload.twoFactorEmailEnabled as boolean | undefined;
    if (!twoFactorAppEnabled && !twoFactorEmailEnabled) {
      const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL ?? '';
      const response = NextResponse.redirect(`${landingUrl}/login`);
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      return response;
    }

    if (!isAllowed) {
      const landingPage = ROLE_LANDING_PAGE[role] ?? '/login';
      return NextResponse.redirect(new URL(landingPage, request.url));
    }

    // Special handling for MODERATOR — restrict to specific admin pages
    if (role === 'MODERATOR' && pathname.startsWith('/admin')) {
      const allowedModeratorPaths = [
        '/admin/leads',
        '/admin/applications',
        '/admin',
      ];
      const isModeratorAllowed = allowedModeratorPaths.some(
        (p) => pathname === p || pathname.startsWith(p + '/'),
      );

      if (!isModeratorAllowed) {
        return NextResponse.redirect(new URL('/admin/leads', request.url));
      }
    }

    // Pass minimal user info via headers (internal only, not exposed to client)
    const response = NextResponse.next();
    response.headers.set('x-user-id', userId);
    response.headers.set('x-user-role', role);

    return response;
  } catch {
    // Invalid or expired token — attempt silent refresh if possible
    const refreshToken = request.cookies.get('refresh_token')?.value;
    if (refreshToken) {
      const refreshUrl = new URL('/api/auth/refresh-redirect', request.url);
      refreshUrl.searchParams.set('returnTo', pathname);
      const response = NextResponse.redirect(refreshUrl);
      response.cookies.delete('access_token');
      return response;
    }
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete('access_token');
    return response;
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
