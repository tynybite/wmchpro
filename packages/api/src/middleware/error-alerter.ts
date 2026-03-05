import { sendEmail } from '../services/email';
import { redis } from '../lib/redis';

// In-memory dedup fallback when Redis is unavailable
const _recentAlerts = new Map<string, number>();

// Cleanup stale entries every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, ts] of _recentAlerts) {
    if (now - ts > 5 * 60 * 1000) _recentAlerts.delete(key);
  }
}, 10 * 60 * 1000);

const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes per unique path
const ALERT_EMAIL = process.env.ALERT_EMAIL || process.env.SMTP_FROM || 'admin@wadeh.in';

/**
 * Check if we recently sent an alert for this key.
 * Returns true if within cooldown (should skip).
 */
async function isInCooldown(key: string): Promise<boolean> {
  if (redis) {
    const exists = await redis.exists(key);
    return exists === 1;
  }
  const lastSent = _recentAlerts.get(key);
  return !!lastSent && Date.now() - lastSent < COOLDOWN_MS;
}

/** Mark an alert key as sent. */
async function markSent(key: string): Promise<void> {
  if (redis) {
    await redis.set(key, '1', 'EX', Math.ceil(COOLDOWN_MS / 1000));
  } else {
    _recentAlerts.set(key, Date.now());
  }
}

/**
 * Send an error alert email for a 500 error.
 * Rate-limited: max 1 email per `path` per 5 minutes.
 */
export async function alertOnError(
  method: string,
  path: string,
  error: Error | string,
  extra?: { userId?: string; ip?: string },
): Promise<void> {
  const dedupKey = `err-alert:${method}:${path}`;

  try {
    if (await isInCooldown(dedupKey)) return;
    await markSent(dedupKey);

    const errMsg = error instanceof Error ? error.message : String(error);
    const stack = error instanceof Error ? error.stack || '' : '';
    const timestamp = new Date().toISOString();

    await sendEmail({
      to: ALERT_EMAIL,
      subject: `🔴 500 Error: ${method} ${path}`,
      html: `
        <div style="font-family:monospace;padding:20px;background:#1a1a2e;color:#e0e0e0;">
          <h2 style="color:#ff6b6b;margin:0 0 16px;">🔴 Server Error Alert</h2>
          <table style="border-collapse:collapse;width:100%;">
            <tr><td style="padding:6px 12px;color:#888;">Time</td>
                <td style="padding:6px 12px;color:#fff;">${timestamp}</td></tr>
            <tr><td style="padding:6px 12px;color:#888;">Endpoint</td>
                <td style="padding:6px 12px;color:#ffd93d;font-weight:bold;">${method} ${path}</td></tr>
            ${extra?.userId ? `<tr><td style="padding:6px 12px;color:#888;">User ID</td>
                <td style="padding:6px 12px;color:#fff;">${extra.userId}</td></tr>` : ''}
            ${extra?.ip ? `<tr><td style="padding:6px 12px;color:#888;">IP</td>
                <td style="padding:6px 12px;color:#fff;">${extra.ip}</td></tr>` : ''}
            <tr><td style="padding:6px 12px;color:#888;">Error</td>
                <td style="padding:6px 12px;color:#ff6b6b;">${errMsg}</td></tr>
          </table>
          ${stack ? `<pre style="background:#0d1117;padding:16px;border-radius:8px;overflow-x:auto;color:#c9d1d9;font-size:12px;margin-top:16px;">${stack}</pre>` : ''}
          <p style="color:#666;font-size:11px;margin-top:20px;">
            Rate-limited: 1 alert per endpoint per 5 min. Check Grafana for full logs.
          </p>
        </div>
      `,
    });
  } catch (alertErr) {
    // Never let alerting break the main flow
    console.error('[error-alerter] Failed to send alert:', alertErr);
  }
}
