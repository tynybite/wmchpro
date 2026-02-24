import type { Context, Next } from 'hono';
import { type Permission, hasPermission, hasAnyPermission } from '@wmchpro/types';
import { getUser } from './auth';

/**
 * Hono middleware: Require specific permission(s).
 * Must be used AFTER requireAuth.
 *
 * @example
 * app.get('/admin/leads', requireAuth, requirePermission('leads:read'), handler)
 * app.post('/admin/leads', requireAuth, requirePermission('leads:write'), handler)
 */
export function requirePermission(...permissions: Permission[]) {
  return async (c: Context, next: Next) => {
    const user = getUser(c);

    if (!user) {
      return c.json({ success: false, error: 'Unauthorized' }, 401);
    }

    const customPerms = (user as any).customPermissions as string[] | undefined;

    const hasAccess = permissions.length === 1
      ? hasPermission(user.role, permissions[0], customPerms)
      : hasAnyPermission(user.role, permissions, customPerms);

    if (!hasAccess) {
      return c.json(
        {
          success: false,
          error: 'Forbidden',
        },
        403,
      );
    }

    await next();
  };
}

/**
 * Hono middleware: Require specific role(s).
 * Simpler than permission-based check for route-level guards.
 *
 * @example
 * app.use('/admin/*', requireAuth, requireRole('ADMIN', 'MODERATOR'))
 */
export function requireRole(...roles: string[]) {
  return async (c: Context, next: Next) => {
    const user = getUser(c);

    if (!user) {
      return c.json({ success: false, error: 'Unauthorized' }, 401);
    }

    if (!roles.includes(user.role)) {
      return c.json(
        {
          success: false,
          error: 'Forbidden',
        },
        403,
      );
    }

    await next();
  };
}
