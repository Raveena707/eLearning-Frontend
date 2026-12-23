import { ApiError, gateway, json, readBody, requireSameOrigin, respond } from '../../../../lib/server/gateway';
import { cookieName, cookieOptions, createSession } from '../../../../lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function publicUser(user) {
  if (!user?.id || typeof user.email !== 'string' || !Array.isArray(user.roles) || user.enabled !== true) {
    throw new ApiError(401, 'INVALID_IDENTITY', 'This account could not be signed in.');
  }
  const name = typeof user.name === 'string' && user.name.trim() ? user.name : null;
  return { id: user.id, email: user.email, name, roles: user.roles, enabled: user.enabled };
}

export function POST(request) {
  return respond(async () => {
    requireSameOrigin(request);
    const body = await readBody(request);
    if (typeof body.code !== 'string' || !body.code.trim()) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'The sign-in code is missing.');
    }
    const { payload } = await gateway('auth/oauth/exchange', {
      method: 'POST',
      body: { code: body.code.trim() },
    });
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
