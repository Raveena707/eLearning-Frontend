import { ApiError, gateway, json, readBody, requireSameOrigin, respond } from '../../../../lib/server/gateway';
import { sessionAuthorization } from '../../../../lib/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const uuid = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const publicGets = [
  /^courses$/,
  /^courses\/[^/]+$/,
  new RegExp('^courses/' + uuid + '/lesson-count$'),
];
const protectedGets = [
  /^auth\/me$/,
  /^orders\/enrollments\/me$/,
  new RegExp('^orders/courses/' + uuid + '/progress$'),
];
const protectedPosts = [
  /^courses(?:\/categories)?$/,
  new RegExp('^courses/' + uuid + '/modules$'),
  new RegExp('^courses/' + uuid + '/modules/' + uuid + '/lessons$'),
  /^orders\/enrollments$/,
  new RegExp('^orders/lessons/' + uuid + '/progress$'),
];

async function handle(request, context) {
  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.some(value => !value || value === '.' || value === '..' || /[/\\\u0000-\u001f]/.test(value))) {
    throw new ApiError(404, 'UNKNOWN_ENDPOINT', 'This endpoint does not exist.');
  }
  const path = segments.map(encodeURIComponent).join('/');
  const isRead = request.method === 'GET';
  const isPublic = isRead ? publicGets.some(pattern => pattern.test(path)) : path === 'auth/register';
  const protectedRoutes = isRead ? protectedGets : protectedPosts;
  if (!isPublic && !protectedRoutes.some(pattern => pattern.test(path))) {
    throw new ApiError(404, 'UNKNOWN_ENDPOINT', 'This endpoint does not exist.');
  }
  if (!isRead) requireSameOrigin(request);
  const authorization = isPublic ? null : sessionAuthorization(request);
  if (!isPublic && !authorization) {
    throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.');
  }
  const body = isRead ? undefined : await readBody(request);
  const { payload, status } = await gateway(path, { method: request.method, authorization, body });
  return json(payload, status);
}

export const GET = (request, context) => respond(() => handle(request, context));
export const POST = (request, context) => respond(() => handle(request, context));
