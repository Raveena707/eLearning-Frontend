import { NextResponse } from 'next/server';
import { ApiError, gateway, json, readBody, requireSameOrigin, respond } from '../../../lib/server/gateway';
import { cookieName, cookieOptions, createSession, sessionAuthorization, sessionExpiresAt } from '../../../lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function publicUser(user) {
  if (!user?.id || typeof user.email !== 'string' || !Array.isArray(user.roles) || user.enabled !== true) {
    throw new ApiError(401, 'INVALID_IDENTITY', 'This account could not be signed in.');
  }
  const name = typeof user.name === 'string' && user.name.trim() ? user.name : null;
  return { id: user.id, email: user.email, name, roles: user.roles, enabled: user.enabled };
}

export function GET(request) {
  return respond(async () => {
    const authorization = sessionAuthorization(request);
    if (!authorization) return json({ user: null, expiresAt: null });
    try {
      // Verify the bearer token and refresh roles from the authority on every session read.
      const { payload } = await gateway('auth/me', { authorization });
      return json({ user: publicUser(payload), expiresAt: sessionExpiresAt(request) });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return json({ user: null, expiresAt: null });
      throw error;
    }
  });
}

export function POST(request) {
  return respond(async () => {
    requireSameOrigin(request);
    const { email, password } = await readBody(request);
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Enter your email address and password.');
    }
    const { payload } = await gateway('auth/login', { method: 'POST', body: { email, password } });
    const user = publicUser(payload.user);
    const tokenType = typeof payload.tokenType === 'string' ? payload.tokenType.toLowerCase() : '';
    if (tokenType !== 'bearer') {
      throw new ApiError(502, 'INVALID_RESPONSE', 'The sign-in service returned an unsupported token.');
    }
    const expiresAt = new Date(Date.now() + cookieOptions.maxAge * 1000).toISOString();
    const response = json({ user, expiresAt });
    response.cookies.set(cookieName, createSession(payload.accessToken, user), cookieOptions);
    return response;
  });
}

export function DELETE(request) {
  return respond(async () => {
    requireSameOrigin(request);
    const response = new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
    response.cookies.set(cookieName, '', { ...cookieOptions, maxAge: 0 });
    return response;
  });
}
