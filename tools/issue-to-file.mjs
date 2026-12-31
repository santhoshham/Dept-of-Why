// Turns a "Send a finished question" issue into its file in content/.
// Used by .github/workflows/issue-to-pr.yml: node tools/issue-to-file.mjs
// The issue comes from a stranger, so nothing in it is trusted.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PATH = /^content\/[a-z0-9-]{1,100}\/[a-z0-9-]{1,100}\.md$/;
const MAX_BYTES = 200 * 1024; // the same limit as src/content.rs

// GitHub writes each field as "### Label", an empty line, then the answer.
// The labels are the ones in .github/ISSUE_TEMPLATE/send-question.yml.
const FORM = /^\s*### File path\n+([^\n]*)\n+### The file\n+([\s\S]*)$/;

export function readIssue(body) {
  const found = FORM.exec(String(body ?? "").replace(/\r\n?/g, "\n"));
  if (!found) throw new Error('The issue must keep its two headings, "### File path" and "### The file".');
  const file = found[1].trim();
  // The site sends the file inside a code block (netlify/functions/send.mjs).
  const text = found[2].trim().replace(/^(`{4,})\n([\s\S]*)\n\1$/, "$2").trim();
  if (!PATH.test(file)) throw new Error("The file path must look like content/topic/short-name.md, with lowercase letters, digits and hyphens only.");
  if (!text || text === "_No response_") throw new Error("The file is empty.");
  if (Buffer.byteLength(text) > MAX_BYTES) throw new Error("The file is larger than 200 KB.");
  return { file, text: text + "\n" };
}

export function saveIssue(body, root) {
  const { file, text } = readIssue(body);
  const target = path.join(root, file);
  if (existsSync(target)) throw new Error(`${file} is already on the site. Choose another name, or use "Fix this answer" to improve that one.`);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, text);
  return file;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
    const file = saveIssue(event.issue.body, ".");
    appendFileSync(process.env.GITHUB_OUTPUT, `file=${file}\n`);
    console.log(`Wrote ${file}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
