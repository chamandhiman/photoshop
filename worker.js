/**
 * Cloudflare Worker entrypoint for Photoshop Studio.
 * - Routes /api/* requests to the hosted Express backend (env.API_ORIGIN),
 *   preserving Authorization headers, HTTP methods, POST bodies, and status codes.
 * - Delegates all other requests to Cloudflare Workers Static Assets (env.ASSETS).
 */

export async function handleApiProxy(request, env) {
  const apiOriginRaw = typeof env?.API_ORIGIN === 'string' ? env.API_ORIGIN.trim() : '';
  if (!apiOriginRaw) {
    return new Response(
      JSON.stringify({
        error:
          'Backend API origin (API_ORIGIN) is not configured on Cloudflare Worker. Deploy Express (server/index.js) and set API_ORIGIN.',
        code: 'API_ORIGIN_NOT_CONFIGURED',
      }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  let targetUrl;
  try {
    const incomingUrl = new URL(request.url);
    targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, apiOriginRaw);
  } catch {
    return new Response(
      JSON.stringify({
        error: 'Invalid API_ORIGIN configured on Cloudflare Worker.',
        code: 'INVALID_API_ORIGIN',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }

  const forwardedHeaders = new Headers(request.headers);
  // Prevent client-spoofed proxy headers from overriding edge geo metadata
  forwardedHeaders.delete('x-vercel-ip-country');
  forwardedHeaders.delete('x-vercel-ip-city');
  const cfCountry = request.cf?.country || request.headers.get('cf-ipcountry');
  const cfCity = request.cf?.city || request.headers.get('cf-ipcity');
  if (cfCountry) {
    forwardedHeaders.set('cf-ipcountry', String(cfCountry));
  }
  if (cfCity) {
    forwardedHeaders.set('cf-ipcity', encodeURIComponent(String(cfCity)));
  }

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';

  try {
    const upstreamRes = await fetch(targetUrl.toString(), {
      method: request.method,
      headers: forwardedHeaders,
      ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
      redirect: 'manual',
    });

    const respHeaders = new Headers(upstreamRes.headers);
    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: respHeaders,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: `Failed to reach backend API origin: ${err?.message || 'Upstream unreachable'}`,
        code: 'API_UPSTREAM_UNREACHABLE',
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApiProxy(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
