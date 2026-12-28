// The admin panel. Cloudflare Access asks for a login before a request gets
// here, and this program checks the proof of that login again on every request.
import { createRemoteJWKSet, jwtVerify } from "jose";
import { cleanPath, isId, json, notFound, secure } from "./shared.mjs";

const MAX_BODY = 4000;
const MAX_ANNOUNCEMENT = 200;
const MAX_REASON = 200;
const keySets = new Map();

// True only for a valid, unexpired Access token, made for this panel, that
// belongs to the one admin. Missing settings mean nobody gets in.
export async function isAdmin(request, env) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || !env.TEAM_DOMAIN || !env.POLICY_AUD || !env.ADMIN_EMAIL) return false;
  const team = env.TEAM_DOMAIN.replace(/\/+$/, "");
  if (!keySets.has(team)) keySets.set(team, createRemoteJWKSet(new URL(team + "/cdn-cgi/access/certs")));
  try {
    const { payload } = await jwtVerify(token, keySets.get(team), {
      issuer: team,
      audience: env.POLICY_AUD,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "email"],
    });
    return String(payload.email).toLowerCase() === env.ADMIN_EMAIL.trim().toLowerCase();
  } catch {
    return false;
  }
}

async function overview(env) {
  const [hidden, settings, log] = await env.DB.batch([
    env.DB.prepare("SELECT id, reason, hidden_at FROM hidden ORDER BY hidden_at DESC"),
    env.DB.prepare("SELECT key, value FROM settings"),
    env.DB.prepare("SELECT at, action, detail FROM log ORDER BY n DESC LIMIT 20"),
  ]);
  const values = Object.fromEntries(settings.results.map((row) => [row.key, row.value]));
  return {
    hidden: hidden.results,
    announcement: values.announcement || "",
    pinned: values.pinned || "",
    log: log.results,
  };
}

const oneLine = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

// Each action returns what to write, or null if what was sent is not valid.
const ACTIONS = {
  hide(env, body, now) {
    const reason = oneLine(body.reason);
    if (!isId(body.id) || reason.length > MAX_REASON) return null;
    return {
      detail: reason ? `${body.id}: ${reason}` : body.id,
      write: env.DB.prepare(
        "INSERT INTO hidden (id, reason, hidden_at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET reason = excluded.reason"
      ).bind(body.id, reason, now),
    };
  },
  restore(env, body) {
    if (!isId(body.id)) return null;
    return { detail: body.id, write: env.DB.prepare("DELETE FROM hidden WHERE id = ?").bind(body.id) };
  },
  announcement(env, body) {
    const text = oneLine(body.text);
    if (typeof body.text !== "string" || text.length > MAX_ANNOUNCEMENT) return null;
    return { detail: text || "(removed)", write: setting(env, "announcement", text) };
  },
  pin(env, body) {
    if (body.id !== "" && !isId(body.id)) return null;
    return { detail: body.id || "(removed)", write: setting(env, "pinned", body.id) };
  },
};

function setting(env, key, value) {
  return env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value"
  ).bind(key, value);
}

async function change(request, env, name) {
  // Only this panel's own pages may send changes, not another site that the
  // admin happens to have open.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Wrong origin." }, 403);
  if (!/^application\/json\b/.test(request.headers.get("Content-Type") || "")) return json({ error: "Send JSON." }, 415);
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: "Too long." }, 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "That is not valid JSON." }, 400);
  }
  const now = new Date().toISOString();
  const plan = body && typeof body === "object" ? ACTIONS[name](env, body, now) : null;
  if (!plan) return json({ error: "That value is not allowed." }, 400);
  await env.DB.batch([
    plan.write,
    env.DB.prepare("INSERT INTO log (at, action, detail) VALUES (?, ?, ?)").bind(now, name, plan.detail),
  ]);
  return json(await overview(env));
}

export default {
  async fetch(request, env) {
    if (!(await isAdmin(request, env))) {
      return secure(new Response("Not allowed.", { status: 403 }), { "Cache-Control": "no-store" });
    }
    const path = cleanPath(request.url);
    if (path === null) return notFound(request, env);
    if (path === "/") return secure(Response.redirect(new URL("/admin/", request.url), 302));

    if (path.startsWith("/admin/api/")) {
      const name = path.slice("/admin/api/".length);
      try {
        if (request.method === "GET" && name === "state") return json(await overview(env));
        if (request.method === "POST" && Object.hasOwn(ACTIONS, name)) return await change(request, env, name);
      } catch (error) {
        console.error("database", error);
        return json({ error: "The database did not answer. Nothing was changed; try again." }, 503);
      }
      return json({ error: "No such action." }, 404);
    }
    if (path === "/api/state") return json({ hidden: [], announcement: "", pinned: "" }); // the admin sees everything
    return secure(await env.ASSETS.fetch(request), { "Cache-Control": "no-store" });
  },
};
