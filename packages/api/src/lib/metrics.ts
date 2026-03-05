import client from 'prom-client';

// Collect Node.js default metrics (CPU, memory, event loop lag, etc.)
client.collectDefaultMetrics({ prefix: 'wmch_' });

// ── HTTP Request Counter ──
export const httpRequestsTotal = new client.Counter({
  name: 'wmch_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'path', 'status'] as const,
});

// ── HTTP Request Duration ──
export const httpRequestDuration = new client.Histogram({
  name: 'wmch_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'path'] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

// ── HTTP Error Counter ──
export const httpErrorsTotal = new client.Counter({
  name: 'wmch_http_errors_total',
  help: 'Total number of HTTP 5xx errors',
  labelNames: ['method', 'path'] as const,
});

// ── Active Requests Gauge ──
export const activeRequests = new client.Gauge({
  name: 'wmch_active_requests',
  help: 'Number of in-flight HTTP requests',
});

// Export the registry for the /metrics endpoint
export const metricsRegistry = client.register;
