import { NextResponse } from 'next/server';
import { ApiError, respond } from '../../../../../lib/server/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const providers = new Set(['google', 'github', 'facebook']);

export async function GET(request, { params }) {
  return respond(async () => {
    const { provider } = await params;
    if (!providers.has(provider)) {
      throw new ApiError(400, 'UNSUPPORTED_PROVIDER', 'This sign-in provider is not supported.');
    }
    const base = new URL(
      process.env.LMS_PUBLIC_GATEWAY_URL || process.env.LMS_GATEWAY_URL || 'http://localhost:8080'
    );
    const target = new URL(`/oauth2/authorization/${provider}`, base.origin);
    const response = NextResponse.redirect(target, 302);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  });
}
