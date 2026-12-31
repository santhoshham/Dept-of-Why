// Receives a question from the "Add a question" page and opens a GitHub issue
// with it, so the sender never has to leave the site. Runs on Netlify.
//
// It needs ISSUE_TOKEN: a GitHub key that may only write issues in this one
// repository (docs/netlify.md). Without it, the page offers GitHub instead.
// Everything received here comes from strangers.
import { readIssue } from "../../tools/issue-to-file.mjs";

export const REPO = "santhoshham/Dept-of-Why"; // the same as `repo` in site.toml
const FROM_SITE = "from-the-site";
const MAX_WAITING = 30; // with this many unread, somebody is flooding: stop
const MAX_TEXT = 60_000; // GitHub refuses issues above 65,536 characters

export const config = {
  path: "/api/send",
  method: "POST",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};

class Refused extends Error {}

function text(value, name, min, max) {
  if (typeof value !== "string") throw new Refused(`${name} is missing.`);
  const clean = value.replace(/\r\n?/g, "\n").trim();
  if (clean.length < min) throw new Refused(`${name} is too short.`);
  if (clean.length > max) throw new Refused(`${name} is too long.`);
  return clean;
}
const line = (...args) => text(...args).replace(/\s+/g, " ");

// Inside a code block GitHub shows the text as it is: an @name notifies nobody,
// and links and pictures do nothing. The fence is longer than any in the text.
function fenced(content) {
  const longest = Math.max(3, ...(content.match(/`+/g) || []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}\n${content}\n${fence}`;
}

export function toIssue(data) {
  if (!data || typeof data !== "object") throw new Refused("Nothing was sent.");
  if (data.website) throw new Refused("This looks automatic."); // a field people cannot see
  const title = line(data.title, "The title", 3, 120);

  if (data.kind === "short") {
    const topic = line(data.topic, "The topic", 1, 40);
    const question = text(data.question, "The question", 1, 20_000);
    const why = line(data.why, "The reason", 10, 300);
    return {
      title: `[Question] ${title}`,
      body: fenced(`Topic: ${topic}\nTitle: ${title}\n\n${question}\n\nWhy: ${why}`),
      labels: ["question-suggestion", FROM_SITE],
    };
  }

  const file = text(data.file, "The question", 1, MAX_TEXT);
  const body = `### File path\n\n${line(data.path, "The file path", 1, 250)}\n\n### The file\n\n${fenced(file)}`;
  // Read it back exactly as it will be read once it is approved.
  try {
    if (readIssue(body).text !== file + "\n") throw new Error("The question could not be read.");
  } catch (error) {
    throw new Refused(error.message);
  }
  return { title: `[New question] ${title}`, body, labels: ["new-question", FROM_SITE] };
}

function github(path, token, body) {
  return fetch(`https://api.github.com/repos/${REPO}/issues${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "dept-of-why-site",
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
}

const reply = (status, data) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const unavailable = () => reply(503, { error: "Sending from the site is not available right now." });

export default async function send(request) {
  if (request.method !== "POST") return reply(405, { error: "Only POST works here." });
  // Only the form on this site may use this, not a page somewhere else.
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply(403, { error: "Use the form on the site." });
  const token = process.env.ISSUE_TOKEN;
  if (!token) return unavailable();

  let issue;
  try {
    const raw = await request.text();
    if (raw.length > MAX_TEXT * 2) throw new Refused("The question is too long.");
    issue = toIssue(JSON.parse(raw));
  } catch (error) {
    return reply(400, { error: error instanceof Refused ? error.message : "The question could not be read." });
  }

  try {
    const waiting = await github(`?state=open&labels=${FROM_SITE}&per_page=${MAX_WAITING}`, token);
    if (!waiting.ok) throw new Error(`list: ${waiting.status}`);
    if ((await waiting.json()).length >= MAX_WAITING) throw new Error("too many unread questions");
    const made = await github("", token, issue);
    if (made.status !== 201) throw new Error(`create: ${made.status}`);
    return reply(201, { url: (await made.json()).html_url });
  } catch (error) {
    console.error("send failed:", error.message); // never the question or the key
    return unavailable();
  }
}
