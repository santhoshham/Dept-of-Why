// Runs the live site on this computer, with a practice database: npm run dev
//   http://127.0.0.1:8787        the public site
//   http://127.0.0.1:8787/admin  the admin panel (it moves you to port 8788)
//
// Cloudflare Access does not exist here, so this file plays its part: it signs
// a login with a key that is made fresh each time and never leaves the computer.
// The admin program checks that login exactly as it would on Cloudflare.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import http from "node:http";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

const HOST = "127.0.0.1";
const [SITE, ADMIN, PANEL, KEYS, INSPECT] = [8787, 8788, 8790, 8789, 9331];
const WRANGLER = "node_modules/wrangler/bin/wrangler.js";
if (!existsSync("dist/index.html")) {
  console.error("Build the site first: cargo run -- build");
  process.exit(1);
}

const { publicKey, privateKey } = await generateKeyPair("RS256");
const jwk = { ...(await exportJWK(publicKey)), kid: "local", alg: "RS256" };
const team = `http://${HOST}:${KEYS}`;
http.createServer((request, response) => response.end(JSON.stringify({ keys: [jwk] }))).listen(KEYS, HOST);

const run = (args) => [WRANGLER, ...args];
const made = spawnSync(process.execPath, run(["d1", "execute", "dept-of-why", "--local", "--file", "worker/schema.sql"]), { stdio: "inherit" });
if (made.status) process.exit(made.status);

const children = [];
process.on("exit", () => children.forEach((child) => child.kill()));
function start(args) {
  children.push(spawn(process.execPath, run(args.map(String)), { stdio: ["ignore", "inherit", "inherit"] }));
}
async function answers(port) {
  for (let tries = 0; tries < 120; tries++) {
    try {
      return await fetch(`http://${HOST}:${port}/api/state`);
    } catch {
      await new Promise((done) => setTimeout(done, 500));
    }
  }
  console.error(`Nothing answered on port ${port}. See the messages above.`);
  process.exit(1);
}
// One after the other: both open the same practice database, and it is locked
// for a moment while the first one starts.
start(["dev", "--ip", HOST, "--port", SITE, "--inspector-port", INSPECT,
  "--var", `ADMIN_URL:http://${HOST}:${ADMIN}/admin/`]);
await answers(SITE);
start(["dev", "-c", "wrangler.admin.jsonc", "--ip", HOST, "--port", PANEL, "--inspector-port", INSPECT + 1,
  "--var", `TEAM_DOMAIN:${team}`, "--var", "POLICY_AUD:local", "--var", "ADMIN_EMAIL:local@example.com"]);
await answers(PANEL);

const panel = `http://${HOST}:${PANEL}`;
http
  .createServer(async (request, response) => {
    const token = await new SignJWT({ email: "local@example.com" })
      .setProtectedHeader({ alg: "RS256", kid: "local" }).setIssuer(team).setAudience("local").setExpirationTime("5m").sign(privateKey);
    const headers = { ...request.headers, host: `${HOST}:${PANEL}`, "cf-access-jwt-assertion": token };
    if (headers.origin === `http://${HOST}:${ADMIN}`) headers.origin = panel;
    const inner = http.request(panel + request.url, { method: request.method, headers }, (answer) => {
      if (answer.headers.location) answer.headers.location = answer.headers.location.replace(panel, "");
      response.writeHead(answer.statusCode, answer.headers);
      answer.pipe(response);
    });
    inner.on("error", () => response.writeHead(502).end("The admin panel is still starting. Reload in a moment."));
    request.pipe(inner);
  })
  .listen(ADMIN, HOST, () => console.log(`\nSite:  http://${HOST}:${SITE}\nAdmin: http://${HOST}:${SITE}/admin\nStop with Ctrl+C\n`));

process.on("SIGINT", () => process.exit());
process.on("SIGTERM", () => process.exit());
