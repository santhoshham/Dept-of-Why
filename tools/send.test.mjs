// Tests for netlify/functions/send.mjs. Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import send, { REPO, config, toIssue } from "../netlify/functions/send.mjs";
import { readIssue } from "./issue-to-file.mjs";

const SITE = "https://site.example";
const FILE = '+++\ntitle = "Why?"\n+++\n\nHi @someone\n\n<!-- answer -->\n\n````text\n### The file\n````\n\nEnd.';
const full = { kind: "full", title: "Why?", path: "content/rust/why.md", file: FILE };
const short = { kind: "short", title: "Why is A & B faster?", topic: "Rust", question: "Really, @someone?", why: "Nobody explains it" };
const realFetch = globalThis.fetch;
let calls, waiting, status;

beforeEach(() => {
  process.env.ISSUE_TOKEN = "secret-key";
  [calls, waiting, status] = [[], 0, 201];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    if (options.method === "GET") return Response.json(Array(waiting).fill({}));
    return Response.json({ html_url: `https://github.com/${REPO}/issues/7` }, { status });
  };
});
afterEach(() => { globalThis.fetch = realFetch; delete process.env.ISSUE_TOKEN; });

const post = (data, { origin = SITE, raw } = {}) =>
  send(new Request(SITE + "/api/send", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: raw ?? JSON.stringify(data) }));

test("a question with its answer becomes an issue that can be approved", async () => {
  const answer = await post(full);
  assert.equal(answer.status, 201);
  assert.deepEqual(await answer.json(), { url: `https://github.com/${REPO}/issues/7` });
  const made = JSON.parse(calls[1].body);
  assert.deepEqual(made.labels, ["new-question", "from-the-site"]);
  assert.deepEqual(readIssue(made.body), { file: "content/rust/why.md", text: FILE + "\n" });
  assert.ok(calls.every((call) => call.url.startsWith(`https://api.github.com/repos/${REPO}/issues`) && call.headers.Authorization === "Bearer secret-key"));
});

test("only a question becomes a suggestion", async () => {
  assert.equal((await post(short)).status, 201);
  const made = JSON.parse(calls[1].body);
  assert.deepEqual(made.labels, ["question-suggestion", "from-the-site"]);
  assert.equal(made.title, "[Question] Why is A & B faster?");
  assert.match(made.body, /Topic: Rust[^]*Really, @someone\?[^]*Why: Nobody explains it/);
});

test("a sender cannot leave the code block, choose labels or notify people", () => {
  for (const data of [{ ...full, labels: ["approved"] }, { ...short, labels: ["approved"], question: "````\n@someone\n`````\nx" }]) {
    const issue = toIssue(data);
    assert.ok(!issue.labels.includes("approved"));
    const block = issue.body.slice(issue.body.indexOf("````")).split("\n");
    assert.equal(block[0], block.at(-1));
    assert.ok(block.slice(1, -1).every((row) => !row.trim().startsWith(block[0])));
  }
  assert.throws(() => toIssue({ ...full, path: "content/rust/why.md\n\n@someone" }));
});

test("bad questions are refused, and nothing reaches GitHub", async () => {
  const bad = [null, 5, {}, { ...full, title: "" }, { ...full, title: "x".repeat(121) }, { ...full, path: "../x.md" }, { ...full, path: ".github/workflows/x.md" },
    { ...full, file: " " }, { ...full, file: "x".repeat(60_001) }, { ...full, website: "spam" }, { ...short, why: "short" }, { ...short, topic: ["a"] }, { ...short, question: "" }];
  for (const data of bad) {
    const answer = await post(data);
    assert.equal(answer.status, 400, JSON.stringify(data)?.slice(0, 80));
    assert.ok((await answer.json()).error);
  }
  assert.equal((await post(null, { raw: "{" })).status, 400);
  assert.equal((await post(null, { raw: "x".repeat(130_000) })).status, 400);
  assert.equal((await post(full, { origin: "https://evil.example" })).status, 403);
  assert.equal((await send(new Request(SITE + "/api/send"))).status, 405);
  assert.equal(calls.length, 0);
});

test("without a key, with a flood, or when GitHub fails, the page is told to use GitHub", async () => {
  waiting = 30;
  assert.equal((await post(full)).status, 503);
  assert.equal(calls.length, 1); // looked, but created nothing
  waiting = 0;
  status = 401;
  const answer = await post(full);
  assert.equal(answer.status, 503);
  assert.ok(!(await answer.text()).includes("secret-key"));
  delete process.env.ISSUE_TOKEN;
  calls = [];
  assert.equal((await post(full)).status, 503);
  assert.equal(calls.length, 0);
});

test("it writes to the repository in site.toml, and is limited per visitor", () => {
  assert.ok(readFileSync(new URL("../site.toml", import.meta.url), "utf8").includes(`repo = "https://github.com/${REPO}"`));
  assert.ok(config.path === "/api/send" && config.rateLimit.windowLimit <= 5 && config.rateLimit.aggregateBy.includes("ip"));
});
