import { redis } from './redis';

/**
 * Simple Redis cache helpers built on top of the existing ioredis client.
 * All operations are no-ops when Redis is unavailable (graceful degradation).
 */

const PREFIX = 'cache:';

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redis) return null;
  try {
    const raw = await redis.get(`${PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, data: unknown, ttlSeconds: number): Promise<void> {
  if (!redis) return;
  try {
    await redis.set(`${PREFIX}${key}`, JSON.stringify(data), 'EX', ttlSeconds);
  } catch {
    // Best-effort — don't let cache failures crash the request
  }
}

export async function cacheInvalidate(...keys: string[]): Promise<void> {
  if (!redis || keys.length === 0) return;
  try {
    await redis.del(...keys.map((k) => `${PREFIX}${k}`));
  } catch {
    // Best-effort
  }
}
