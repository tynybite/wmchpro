const FAST2SMS_API_KEY = process.env.FAST2SMS_API_KEY ?? '';
const FAST2SMS_BASE_URL = 'https://www.fast2sms.com/dev/bulkV2';

interface SmsResponse {
  success: boolean;
  requestId?: string;
  error?: string;
}

/**
 * Send OTP via Fast2SMS (DLT route).
 * Ensure your DLT template is registered with TRAI.
 */
export async function sendOtp(mobile: string, otp: string): Promise<SmsResponse> {
  try {
    const response = await fetch(FAST2SMS_BASE_URL, {
      method: 'POST',
      headers: {
        'Authorization': FAST2SMS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: mobile,
        flash: '0',
      }),
    });

    const data = await response.json() as { return: boolean; request_id: string; message: string[] };

    if (data.return) {
      return { success: true, requestId: data.request_id };
    }
    return { success: false, error: data.message?.[0] ?? 'SMS send failed' };
  } catch (error) {
    console.error('Fast2SMS error:', error);
    return { success: false, error: String(error) };
  }
}

/**
 * Send transactional SMS via Fast2SMS (DLT route).
 */
export async function sendTransactionalSms(
  mobile: string,
  message: string,
  senderId: string = process.env.FAST2SMS_SENDER_ID ?? 'WMCHPR',
): Promise<SmsResponse> {
  try {
    const response = await fetch(FAST2SMS_BASE_URL, {
      method: 'POST',
      headers: {
        'Authorization': FAST2SMS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'dlt',
        sender_id: senderId,
        message,
        numbers: mobile,
        flash: '0',
      }),
    });

    const data = await response.json() as { return: boolean; request_id: string; message: string[] };

    if (data.return) {
      return { success: true, requestId: data.request_id };
    }
    return { success: false, error: data.message?.[0] ?? 'SMS send failed' };
  } catch (error) {
    console.error('Fast2SMS error:', error);
    return { success: false, error: String(error) };
  }
}

/**
 * Generate a 6-digit OTP using a cryptographically secure RNG.
 * SECURITY: crypto.randomInt() uses the OS CSPRNG, unlike Math.random().
 */
export function generateOtp(): string {
  const crypto = require('crypto');
  return crypto.randomInt(100000, 999999).toString();
}
