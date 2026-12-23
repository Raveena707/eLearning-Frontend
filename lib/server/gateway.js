import { NextResponse } from 'next/server';

const privateHeaders = { 'Cache-Control': 'private, no-store' };

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function json(value, status = 200) {
  return NextResponse.json(value, { status, headers: privateHeaders });
}

export async function respond(handler) {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof ApiError) {
      return json({ code: error.code, message: error.message }, error.status);
    }
    return json({ code: 'SERVER_ERROR', message: 'The LMS frontend could not complete this request.' }, 500);
  }
}

export function requireSameOrigin(request) {
  const origin = request.headers.get('origin');
  const url = new URL(request.url);
  const expected = process.env.LMS_APP_ORIGIN
    ? new URL(process.env.LMS_APP_ORIGIN).origin
    : `${url.protocol}//${request.headers.get('host') || url.host}`;
  if (!origin || origin !== expected || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new ApiError(403, 'INVALID_ORIGIN', 'Open the LMS to perform this action.');
  }
}

export async function readBody(request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') {
    throw new ApiError(415, 'JSON_REQUIRED', 'Send this request as JSON.');
  }
  try {
    const body = await request.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // Return the same validation response for malformed and empty JSON.
  }
  throw new ApiError(400, 'INVALID_JSON', 'The request must contain a JSON object.');
}

export async function gateway(path, { method = 'GET', body, authorization } = {}) {
  // Only local route handlers construct path. Browser headers, including identity
  // headers and cookies, never pass through to the Spring gateway.
  const base = new URL(process.env.LMS_GATEWAY_URL || 'http://localhost:8080');
  const url = new URL('/api/v1/' + path, base.origin);
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (authorization) headers.Authorization = authorization;

  let response;
  let payload;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(32_000),
    });
    const type = response.headers.get('content-type') || '';
    if (type.includes('json')) payload = await response.json();
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new ApiError(504, 'GATEWAY_TIMEOUT', 'The learning service took too long to respond. Try again.');
    }
    throw new ApiError(503, 'GATEWAY_UNAVAILABLE', 'The learning service is unavailable. Try again shortly.');
  }

  if (!response.ok) {
    if (response.status >= 500 || response.status < 400) {
      throw new ApiError(502, 'UPSTREAM_ERROR', 'The learning service could not complete this request. Try again.');
    }
    const fallback = {
      401: 'Your credentials were rejected. Please sign in again.',
      403: 'Your account does not have permission for this action.',
      404: 'This resource could not be found.',
      409: 'This record already exists.',
    };
    throw new ApiError(
      response.status,
      typeof payload?.code === 'string' ? payload.code : 'REQUEST_REJECTED',
      typeof payload?.message === 'string' ? payload.message : fallback[response.status] || 'Please check your request.',
    );
  }
  if (payload === undefined) {
    throw new ApiError(502, 'INVALID_RESPONSE', 'The learning service returned an unexpected response.');
  }
  return { payload, status: response.status };
}
