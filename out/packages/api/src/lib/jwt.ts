import jwt from 'jsonwebtoken';
import type { Role } from '@wmchpro/types';

// --- SECURITY: Crash on missing secrets. Never use fallback values. ---
if (!process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is required');
}
if (!process.env.JWT_REFRESH_SECRET) {
  throw new Error('FATAL: JWT_REFRESH_SECRET environment variable is required');
}

const JWT_SECRET: string = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET: string = process.env.JWT_REFRESH_SECRET;

export interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
  profileId?: string;
  fullName?: string;
  sessionId: string;
  twoFactorAppEnabled: boolean;
  twoFactorEmailEnabled: boolean;
  customPermissions?: string[];
  mustChangePassword?: boolean;
}

/**
 * Sign a short-lived access token (1 hour).
 * Refresh cycle runs every 10 min so this is always renewed well before expiry.
 */
export function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Sign a long-lived refresh token (7 days).
 */
export function signRefreshToken(payload: Pick<JwtPayload, 'userId' | 'sessionId'>): string {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

/**
 * Verify an access token. Returns the payload or throws.
 */
export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

/**
 * Verify a refresh token. Returns the payload or throws.
 */
export function verifyRefreshToken(token: string): Pick<JwtPayload, 'userId' | 'sessionId'> {
  return jwt.verify(token, JWT_REFRESH_SECRET) as Pick<JwtPayload, 'userId' | 'sessionId'>;
}
