import { Redis } from 'ioredis';

// Allow graceful degradation if Redis is not configured yet
const redisUrl = process.env.REDIS_URL;

let redis: Redis | null = null;

if (redisUrl) {
  const isTls = redisUrl.startsWith('rediss://');
  redis = new Redis(redisUrl, {
    maxRetriesPerRequest: 3,
    // Accept self-signed certs from Coolify's internal Redis (TLS only)
    ...(isTls && { tls: { rejectUnauthorized: false } }),
    retryStrategy(times) {
      if (times > 3) return null; // stop retrying
      return Math.min(times * 100, 3000);
    }
  });

  redis.on('error', (err) => {
    console.warn('[Redis] Connection error. Please check REDIS_URL or server:', err.message);
  });

  redis.on('connect', () => {
    console.log('[Redis] Connected successfully');
  });
} else {
  console.warn('[Redis] REDIS_URL string is missing. Caching and distributed OTP locks are disabled.');
}

/**
 * Access the Redis client. May be null if not configured.
 * Always check `if (redis)` before executing commands.
 */
export { redis };
