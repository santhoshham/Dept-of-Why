// Used by both programs: the public site (site.mjs) and the admin panel (admin.mjs).

const ID = /^[a-z0-9-]{1,100}\/[a-z0-9-]{1,100}$/; // "<topic>/<question>"
export const isId = (value) => typeof value === "string" && ID.test(value);

// The same headers as static/_headers. Cloudflare adds that file only to pages
// it sends by itself, so a program has to add them to its own answers.
export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "frame-ancestors 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(self), geolocation=(), payment=()",
  "Strict-Transport-Security": "max-age=31536000",
};

export function secure(response, extra = {}) {
  const copy = new Response(response.body, response); // the original cannot be changed
  for (const [name, value] of Object.entries({ ...SECURITY_HEADERS, ...extra })) copy.headers.set(name, value);
  return copy;
}

export function json(data, status = 200, cache = "no-store") {
  return secure(Response.json(data, { status }), { "Cache-Control": cache });
}

// The path as the file server will understand it, so "/%64sa//x" cannot slip
// past a check for "/dsa/x". Returns null if it is not valid.
export function cleanPath(url) {
  try {
    return decodeURIComponent(new URL(url).pathname).replace(/\/+/g, "/");
  } catch {
    return null;
  }
}

// The "page not found" page: any address that cannot exist gives it.
export async function notFound(request, env) {
  const page = await env.ASSETS.fetch(new Request(new URL("/no-such-page/", request.url)));
  return secure(new Response(page.body, { status: 404, headers: page.headers }), { "Cache-Control": "no-store" });
}
