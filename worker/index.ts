import { labGateway } from './lab-gateway';
import { cleanupTrainingStorage } from './native/storage';
import { trainingApi } from './training/api';

const courseDocuments = new Set(['/samples/training-course', '/samples/training-course/index.html']);
const dashboardPaths = new Set(['/', '/training', '/en/training']);
const policy = [
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
  "form-action 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:", "connect-src 'self'",
].join('; ');

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/lab-api/training/')) {
    return labGateway(request, {
      LAB_READS: env.LAB_READS,
      LAB_MUTATIONS: env.LAB_MUTATIONS,
      LAB_API: { fetch: internal => trainingApi(internal, env.DB) },
    });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }
  const normalizedPath = url.pathname.replace(/\/+$/, '') || '/';
  if (dashboardPaths.has(normalizedPath)) {
    return env.ASSETS.fetch(new Request(new URL('/', url), request));
  }
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const response = await route(request, env);
    const headers = new Headers(response.headers);
    const url = new URL(request.url);
    headers.set('x-content-type-options', 'nosniff');
    headers.set('x-frame-options', 'DENY');
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
    headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    headers.set('cross-origin-opener-policy', 'same-origin');
    if (!import.meta.env.DEV || url.protocol === 'https:') headers.set('content-security-policy', policy);
    if (courseDocuments.has(url.pathname.replace(/\/+$/, ''))) headers.set('x-robots-tag', 'noindex, nofollow');
    return new Response(response.body, { status: response.status, headers });
  },
  async scheduled(_event, env) {
    await cleanupTrainingStorage(env.DB);
  },
} satisfies ExportedHandler<Env>;
