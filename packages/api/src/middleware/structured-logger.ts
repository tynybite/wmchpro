import type { Context, Next } from 'hono';
import {
  httpRequestsTotal,
  httpRequestDuration,
  activeRequests,
} from '../lib/metrics';

/**
 * Normalize route paths to prevent high-cardinality labels in Prometheus.
 * /admin/students/abc123 → /admin/students/:id
 */
function normalizePath(path: string): string {
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id') // UUIDs
    .replace(/\/\d+/g, '/:id')           // numeric IDs
    .replace(/\/[A-Z0-9]{20,}/g, '/:id') // long alphanumeric tokens
    .replace(/\?.*$/, '');               // strip query params
}

/**
 * Structured JSON logger + Prometheus metrics middleware.
 *
 * Outputs one JSON line per request to stdout (for Promtail → Loki),
 * and records Prometheus metrics (for /metrics → Prometheus).
 */
export function structuredLogger() {
  return async (c: Context, next: Next) => {
    const start = performance.now();
    const method = c.req.method;
    const rawPath = c.req.path;
    const normalizedPath = normalizePath(rawPath);

    activeRequests.inc();

    try {
      await next();
    } finally {
      const duration = performance.now() - start;
      const status = c.res.status;
      const durationSec = duration / 1000;

      activeRequests.dec();

      // Prometheus metrics
      httpRequestsTotal.inc({ method, path: normalizedPath, status: String(status) });
      httpRequestDuration.observe({ method, path: normalizedPath }, durationSec);

      // Skip logging for noisy endpoints
      if (rawPath === '/health' || rawPath === '/metrics') return;

      // Structured JSON log to stdout (Promtail parses this)
      const logEntry = {
        ts: new Date().toISOString(),
        level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
        method,
        path: rawPath,
        status,
        duration: Math.round(duration),
        ip: c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
          || c.req.header('x-real-ip')
          || '-',
      };

      // Single-line JSON — machine-parseable, grep-friendly
      process.stdout.write(JSON.stringify(logEntry) + '\n');
    }
  };
}
