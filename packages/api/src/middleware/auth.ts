import type { Context, Next } from 'hono';
import { verifyAccessToken, type JwtPayload } from '../lib/jwt';

/**
 * Hono middleware: Require valid JWT in Authorization header.
 * Attaches decoded user to context variables.
 */
export async function requireAuth(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ success: false, error: 'Missing or invalid authorization header' }, 401);
  }

  const token = authHeader.slice(7);

  try {
    const payload = verifyAccessToken(token);
    c.set('user', payload);
    await next();
  } catch {
    return c.json({ success: false, error: 'Invalid or expired token' }, 401);
  }
}

/**
 * Get the authenticated user from context.
 * Must be used after requireAuth middleware.
 */
export function getUser(c: Context): JwtPayload {
  return c.get('user') as JwtPayload;
}
