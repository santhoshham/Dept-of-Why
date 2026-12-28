// The public site. It only ever reads the database: nothing here can change it.
import { cleanPath, isId, json, notFound, secure } from "./shared.mjs";

const KEEP_MS = 15_000; // how long an answer from the database is reused
const NOTHING = { hidden: [], announcement: "", pinned: "" };
let kept = { at: 0, state: NOTHING };

export async function liveState(env, now = Date.now()) {
  if (now - kept.at < KEEP_MS) return kept.state;
  try {
    const [hidden, settings] = await env.DB.batch([
      env.DB.prepare("SELECT id FROM hidden"),
      env.DB.prepare("SELECT key, value FROM settings"),
    ]);
    const values = Object.fromEntries(settings.results.map((row) => [row.key, row.value]));
    const ids = hidden.results.map((row) => row.id);
    kept = {
      at: now,
      state: {
        hidden: ids,
        announcement: values.announcement || "",
        pinned: ids.includes(values.pinned) ? "" : values.pinned || "",
      },
    };
  } catch (error) {
    // The site must work without its database: keep the last answer we had.
    console.error("database", error);
    kept = { at: now, state: kept.state };
  }
  return kept.state;
}

export function forget() {
  kept = { at: 0, state: NOTHING }; // for the tests
}

export default {
  async fetch(request, env) {
    const path = cleanPath(request.url);
    if (path === null) return notFound(request, env);

    if (path === "/api/state") return json(await liveState(env), 200, "public, max-age=15");
    // The admin panel is a separate program behind a login. /admin only leads
    // there; no admin page or action exists on the public site.
    if ((path === "/admin" || path === "/admin/") && env.ADMIN_URL) {
      return secure(Response.redirect(env.ADMIN_URL, 302), { "Cache-Control": "no-store" });
    }
    if (path === "/admin" || path.startsWith("/admin/")) return notFound(request, env);

    const id = path.split("/").slice(1, 3).join("/");
    if (isId(id) && (await liveState(env)).hidden.includes(id)) return notFound(request, env);
    return secure(await env.ASSETS.fetch(request));
  },
};
