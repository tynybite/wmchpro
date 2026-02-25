import type { Context, Next } from 'hono';
import { redis } from '../lib/redis';

// In-memory fallback store (used when Redis is unavailable)
const _store = new Map<string, { count: number; resetAt: number }>();

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of _store) {
    if (entry.resetAt < now) _store.delete(key);
  }
}, 60_000);

/**
 * Rate limiter middleware — Redis-backed in production, in-memory fallback for dev.
 *
 * Uses atomic Redis INCR + EXPIRE for multi-instance correctness.
 *
 * @param windowMs   — Time window in milliseconds
 * @param maxRequests — Max requests per window per IP
 */
export function rateLimit(windowMs: number, maxRequests: number) {
  const windowSec = Math.ceil(windowMs / 1000);

  return async (c: Context, next: Next) => {
    const ip =
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
      c.req.header('x-real-ip') ||
      'unknown';

    const key = `rl:${ip}:${c.req.path}`;
    const now = Date.now();

    let count: number;

    if (redis) {
      // Atomic increment — if key is new, set TTL immediately
      count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, windowSec);
      }
    } else {
      // In-memory fallback
      const entry = _store.get(key);
      if (!entry || entry.resetAt < now) {
        _store.set(key, { count: 1, resetAt: now + windowMs });
        count = 1;
      } else {
        entry.count += 1;
        count = entry.count;
      }
    }

    if (count > maxRequests) {
      c.header('Retry-After', windowSec.toString());
      return c.json(
        { success: false, error: 'Too many requests. Please try again later.' },
        429,
      );
    }

    await next();
  };
}
