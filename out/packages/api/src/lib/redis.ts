import { Redis } from 'ioredis';

// Allow graceful degradation if Redis is not configured yet
const redisUrl = process.env.REDIS_URL;

let redis: Redis | null = null;

if (redisUrl) {
  try {
    const url = new URL(redisUrl);
    const isTls = url.protocol === 'rediss:';

    redis = new Redis({
      host: url.hostname,
      port: Number(url.port) || (isTls ? 6380 : 6379),
      // Pass credentials explicitly — more reliable than URL-based auth
      username: url.username && url.username !== 'default' ? url.username : undefined,
      password: url.password ? decodeURIComponent(url.password) : undefined,
      db: Number(url.pathname.replace('/', '') || 0),
      // Accept self-signed certs from Coolify's internal Redis
      ...(isTls && { tls: { rejectUnauthorized: false } }),
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 3) return null; // stop retrying after 3 attempts
        return Math.min(times * 200, 3000);
      },
    });

    redis.on('error', (err) => {
      console.warn('[Redis] Connection error:', err.message);
    });

    // 'ready' fires after successful AUTH — unlike 'connect' which is TCP-only
    redis.on('ready', () => {
      console.log('[Redis] Connected and authenticated successfully');
    });
  } catch (err: any) {
    console.warn('[Redis] Invalid REDIS_URL — caching disabled:', err.message);
  }
} else {
  console.warn('[Redis] REDIS_URL not set — caching and distributed locks disabled.');
}

/**
 * Access the Redis client. May be null if not configured.
 * Always check `if (redis)` before executing commands.
 */
export { redis };

