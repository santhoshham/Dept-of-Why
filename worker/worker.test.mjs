// Tests for the two programs. Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, test } from "node:test";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import admin from "./admin.mjs";
import { SECURITY_HEADERS } from "./shared.mjs";
import site, { forget } from "./site.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const TEAM = "https://team.example";
const HOME = "https://admin.example";
const OWNER = "owner@example.com";
const good = await generateKeyPair("RS256");
const forged = await generateKeyPair("RS256");
const publicKey = { ...(await exportJWK(good.publicKey)), kid: "k1", alg: "RS256" };
globalThis.fetch = async () => Response.json({ keys: [publicKey] });

// The real SQL runs against SQLite, the engine that D1 is built on.
function database() {
  const db = new DatabaseSync(":memory:");
  db.exec(read("./schema.sql"));
  const statement = (sql, args = []) => ({
    bind: (...values) => statement(sql, values),
    run: () => ({ results: /^SELECT/.test(sql) ? db.prepare(sql).all(...args) : (db.prepare(sql).run(...args), []) }),
  });
  return { prepare: (sql) => statement(sql), batch: async (list) => list.map((one) => one.run()) };
}
const broken = { prepare: () => ({ bind: () => ({}) }), batch: async () => { throw new Error("down"); } };

let env;
beforeEach(() => {
  forget();
  env = {
    DB: database(),
    ASSETS: {
      fetch: async (request) =>
        new URL(request.url).pathname === "/no-such-page/" ? new Response("404 page", { status: 404 }) : new Response("page"),
    },
    TEAM_DOMAIN: TEAM,
    POLICY_AUD: "aud",
    ADMIN_EMAIL: OWNER,
  };
});

function token({ key = good.privateKey, email = OWNER, aud = "aud", iss = TEAM, exp = "5m" } = {}) {
  return new SignJWT({ email }).setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer(iss).setAudience(aud).setExpirationTime(exp).sign(key);
}
async function call(path, { body, jwt, origin = HOME, type = "application/json", raw } = {}) {
  const headers = { "Content-Type": type };
  if (jwt !== null) headers["Cf-Access-Jwt-Assertion"] = jwt ?? (await token());
  if (origin) headers.Origin = origin;
  const post = body !== undefined || raw !== undefined;
  return admin.fetch(new Request(HOME + path, { method: post ? "POST" : "GET", headers, body: post ? raw ?? JSON.stringify(body) : undefined }), env);
}
const visit = (path) => site.fetch(new Request("https://site.example" + path), env);

test("only the owner's valid login gets in", async () => {
  assert.equal((await call("/admin/")).status, 200);
  const past = Math.floor(Date.now() / 1000) - 60;
  const bad = {
    "no token": null,
    "not a token": "abc",
    "forged signature": await token({ key: forged.privateKey }),
    "another person": await token({ email: "other@example.com" }),
    "another application": await token({ aud: "else" }),
    "another team": await token({ iss: "https://evil.example" }),
    expired: await token({ exp: past }),
  };
  for (const [name, jwt] of Object.entries(bad)) {
    for (const path of ["/", "/admin/", "/admin/api/state", "/style.css"]) {
      assert.equal((await call(path, { jwt })).status, 403, name + " " + path);
    }
    assert.equal((await call("/admin/api/hide", { jwt, body: { id: "dsa/x" } })).status, 403, name);
  }
});

test("with a setting missing, nobody gets in", async () => {
  for (const name of ["TEAM_DOMAIN", "POLICY_AUD", "ADMIN_EMAIL"]) {
    const before = env[name];
    env[name] = "";
    assert.equal((await call("/admin/")).status, 403, name);
    env[name] = before;
  }
});

test("hide, then restore", async () => {
  assert.equal((await visit("/dsa/x/")).status, 200);
  const done = await call("/admin/api/hide", { body: { id: "dsa/x", reason: "rude" } });
  assert.equal(done.status, 200);
  assert.equal((await done.json()).hidden[0].reason, "rude");
  forget();
  for (const path of ["/dsa/x/", "/dsa/x", "/dsa/x/q.json", "/dsa/x/index.html", "/%64sa/x/", "/dsa//x/"]) {
    assert.equal((await visit(path)).status, 404, path);
  }
  assert.equal((await visit("/dsa/xy/")).status, 200);
  const state = await (await visit("/api/state")).json();
  assert.deepEqual(state.hidden, ["dsa/x"]);
  assert.ok(!JSON.stringify(state).includes("rude"), "the reason stays private");
  await call("/admin/api/restore", { body: { id: "dsa/x" } });
  forget();
  assert.equal((await visit("/dsa/x/")).status, 200);
});

test("announcement, pinned question and the log", async () => {
  await call("/admin/api/announcement", { body: { text: "  Hello \n all " } });
  const data = await (await call("/admin/api/pin", { body: { id: "os/y" } })).json();
  assert.deepEqual(data.log.map((entry) => entry.action), ["pin", "announcement"]);
  assert.deepEqual(await (await visit("/api/state")).json(), { hidden: [], announcement: "Hello all", pinned: "os/y" });
  await call("/admin/api/hide", { body: { id: "os/y" } });
  forget();
  assert.equal((await (await visit("/api/state")).json()).pinned, "", "a hidden question is never pinned");
});

test("bad changes are refused and write nothing", async () => {
  const id = "dsa/x";
  const cases = [
    ["hide", { body: { id }, origin: "https://evil.example" }, 403],
    ["hide", { body: { id }, origin: null }, 403],
    ["hide", { body: { id }, type: "text/plain" }, 415],
    ["hide", { raw: "{" }, 400],
    ["hide", { raw: "null" }, 400],
    ["hide", { body: { id: "../x" } }, 400],
    ["hide", { body: { id: ["dsa/x"] } }, 400],
    ["hide", { body: { id: "x'; DROP TABLE hidden; --" } }, 400],
    ["hide", { body: { id, reason: "a".repeat(201) } }, 400],
    ["pin", { body: {} }, 400],
    ["announcement", { body: { text: "a".repeat(201) } }, 400],
    ["announcement", { body: { text: "a".repeat(5000) } }, 413],
    ["constructor", { body: { id } }, 404],
  ];
  for (const [name, options, status] of cases) {
    assert.equal((await call("/admin/api/" + name, options)).status, status, name + " " + JSON.stringify(options).slice(0, 80));
  }
  const state = await (await call("/admin/api/state")).json();
  assert.deepEqual([state.hidden, state.log, state.announcement], [[], [], ""]);
});

test("the public site has no admin", async () => {
  for (const path of ["/admin", "/admin/", "/admin/index.html", "/%61dmin/", "/admin/api/state"]) {
    assert.equal((await visit(path)).status, 404, path);
  }
  const post = await site.fetch(new Request("https://site.example/admin/api/hide", { method: "POST", body: "{}" }), env);
  assert.equal(post.status, 404);
  assert.equal((await visit("/%zz/x")).status, 404);
});

test("/admin leads to the panel once its address is known, and nothing else does", async () => {
  env.ADMIN_URL = "https://admin.example/admin/";
  for (const path of ["/admin", "/admin/"]) {
    const answer = await visit(path);
    assert.deepEqual([answer.status, answer.headers.get("Location")], [302, env.ADMIN_URL]);
  }
  for (const path of ["/admin/index.html", "/admin/api/state", "/admin/api/hide"]) {
    assert.equal((await visit(path)).status, 404, path);
  }
});

test("the site works when the database is down, and the panel says so", async () => {
  env.DB = broken;
  const quiet = console.error;
  console.error = () => {};
  assert.equal((await visit("/dsa/x/")).status, 200);
  assert.deepEqual((await (await visit("/api/state")).json()).hidden, []);
  assert.equal((await call("/admin/api/state")).status, 503);
  assert.equal((await call("/admin/api/hide", { body: { id: "dsa/x" } })).status, 503);
  console.error = quiet;
});

test("security headers: on every answer, and the same as in static/_headers", async () => {
  const lines = read("../static/_headers").split(/\r?\n/).slice(1).filter(Boolean);
  assert.deepEqual(Object.fromEntries(lines.map((line) => line.trim().split(/: (.*)/).slice(0, 2))), SECURITY_HEADERS);
  for (const answer of [await visit("/dsa/x/"), await visit("/admin/"), await visit("/api/state"), await call("/"), await call("/admin/", { jwt: null })]) {
    assert.equal(answer.headers.get("X-Frame-Options"), "DENY");
  }
});
