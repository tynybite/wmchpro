import type { Context, Next } from 'hono';

/**
 * Simple in-memory rate limiter middleware.
 *
 * Uses a sliding window approach per client IP.
 * Not suitable for multi-instance deployments — use Redis-backed
 * rate limiting (e.g. @hono-rate-limiter/redis) in production clusters.
 *
 * @param windowMs — Time window in milliseconds
 * @param maxRequests — Max requests per window per IP
 */
export function rateLimit(windowMs: number, maxRequests: number) {
  const store = new Map<string, { count: number; resetAt: number }>();

  // Periodic cleanup every minute
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store) {
      if (entry.resetAt < now) store.delete(key);
    }
  }, 60_000);

  return async (c: Context, next: Next) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
      || c.req.header('x-real-ip')
      || 'unknown';

    const key = `${ip}:${c.req.path}`;
    const now = Date.now();
    const entry = store.get(key);

    if (!entry || entry.resetAt < now) {
      // New window
      store.set(key, { count: 1, resetAt: now + windowMs });
      await next();
      return;
    }

    entry.count += 1;

    if (entry.count > maxRequests) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      c.header('Retry-After', retryAfter.toString());
      return c.json(
        { success: false, error: 'Too many requests. Please try again later.' },
        429,
      );
    }

    await next();
  };
}
