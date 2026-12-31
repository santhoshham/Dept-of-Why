// Run with: npm test
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readIssue, saveIssue } from "./issue-to-file.mjs";

const FILE = '+++\ntitle = "Why?"\n+++\n\nQuestion\n\n<!-- answer -->\n\n### The file\n\n```rust\nlet a = "$(id)";\n```\n\n### File path\n\nEnd.';
const issue = (file = "content/rust/why.md", text = FILE) => `### File path\n\n${file}\n\n### The file\n\n${text}`;

test("takes the path and the exact file out of an issue", () => {
  assert.deepEqual(readIssue(issue()), { file: "content/rust/why.md", text: FILE + "\n" });
});

test("a file inside a long code fence is taken out of it", () => {
  assert.equal(readIssue(issue(undefined, "````\n" + FILE + "\n````")).text, FILE + "\n");
  assert.equal(readIssue(issue(undefined, "````\n" + FILE + "\n````").replace(/\n/g, "\r\n")).text, FILE + "\n");
});

test("Windows line endings become normal ones", () => {
  assert.equal(readIssue(issue().replace(/\n/g, "\r\n")).text, FILE + "\n");
});

test("refuses every path outside content/<topic>/<name>.md", () => {
  for (const bad of ["../x.md", "content/../src/main.md", "content/a/../../x.md", "/etc/a/b.md", "content/a.md", "content/a/b/c.md", "content/a/b.rs", "content/A/b.md", "content/a/$(id).md", ".github/workflows/x.md", "", "_No response_"]) {
    assert.throws(() => readIssue(issue(bad)), undefined, bad);
  }
});

test("refuses empty, huge and changed issues", () => {
  assert.throws(() => readIssue(issue(undefined, "_No response_")), /empty/);
  assert.throws(() => readIssue(issue(undefined, "  \n")), /empty/);
  assert.throws(() => readIssue(issue(undefined, "é".repeat(110_000))), /200 KB/);
  assert.throws(() => readIssue("hello"), /headings/);
  assert.throws(() => readIssue(null), /headings/);
});

test("writes a new file, but never over an existing one", () => {
  const root = mkdtempSync(path.join(tmpdir(), "issue-"));
  try {
    assert.equal(saveIssue(issue(), root), "content/rust/why.md");
    assert.equal(readFileSync(path.join(root, "content/rust/why.md"), "utf8"), FILE + "\n");
    assert.throws(() => saveIssue(issue(undefined, "other"), root), /already on the site/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("the issue form still has the labels and the order this relies on", () => {
  const form = readFileSync(new URL("../.github/ISSUE_TEMPLATE/send-question.yml", import.meta.url), "utf8");
  assert.deepEqual([...form.matchAll(/^ {4}id: (.+)\r?\n {4}attributes:\r?\n {6}label: (.+?)\r?$/gm)].map((m) => [m[1], m[2]]), [["path", "File path"], ["file", "The file"]]);
});
