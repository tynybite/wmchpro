import { NextRequest, NextResponse } from 'next/server';

/**
 * Middleware — allows cross-origin form POST to /api/auth/callback
 * from the landing page (login flow).
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow cross-origin POST to auth callback (login form from landing page)
  if (pathname === '/api/auth/callback' && request.method === 'POST') {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/api/auth/callback'],
};
