import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { ApiError } from './gateway';

export const cookieName = 'lms_session';
export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api',
  maxAge: 8 * 60 * 60,
};

function encryptionKey() {
  const secret = process.env.LMS_SESSION_SECRET;
  if (secret && Buffer.byteLength(secret, 'utf8') >= 32) {
    return createHash('sha256').update(secret).digest();
  }
  if (secret || process.env.NODE_ENV === 'production') {
    throw new ApiError(503, 'SESSION_CONFIGURATION', 'Set LMS_SESSION_SECRET on the frontend server to enable sign-in.');
  }
  // Keep the development-only key across route hot reloads in this process.
  const symbol = Symbol.for('lms.dev.session-key');
  return globalThis[symbol] ??= randomBytes(32);
}

export function createSession(accessToken, user) {
  if (typeof accessToken !== 'string' || !accessToken) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'The sign-in service did not return an access token.');
  }
  const data = JSON.stringify({
    token: accessToken,
    user,
    expires: Date.now() + cookieOptions.maxAge * 1000,
  });
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAAD(Buffer.from(cookieName));
  const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}

function readSession(request) {
  const cookie = request.cookies.get(cookieName)?.value;
  if (!cookie) return null;
  try {
    const data = Buffer.from(cookie, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), data.subarray(0, 12));
    decipher.setAAD(Buffer.from(cookieName));
    decipher.setAuthTag(data.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
    const session = JSON.parse(plain.toString('utf8'));
    if (session.expires <= Date.now() || typeof session.token !== 'string' || !session.token) return null;
    return session;
  } catch {
    return null;
  }
}

export function sessionAuthorization(request) {
  const token = readSession(request)?.token;
  return token ? `Bearer ${token}` : null;
}

export function sessionUser(request) {
  return readSession(request)?.user ?? null;
}

export function sessionExpiresAt(request) {
  const expires = readSession(request)?.expires;
  return typeof expires === 'number' ? new Date(expires).toISOString() : null;
}
