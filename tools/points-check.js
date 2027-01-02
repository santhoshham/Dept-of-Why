// Usage: node points-check.js <project root> [topic or topic/file.md ...]
// For every question file: are there key points, does the file's own
// "Say it in one breath" summary score "strong", and does repeating the
// question back score low? Key points are optional (see CONTRIBUTING.md), so a
// question without them only gets a note. Any real problem ends with exit code 1.
const fs = require("fs"), path = require("path");
const root = process.argv[2], only = process.argv.slice(3);
global.window = { addEventListener() {}, dispatchEvent() {} };
global.document = { addEventListener() {} };
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
global.CustomEvent = function () {};
eval(fs.readFileSync(path.join(root, "static/store.js"), "utf8"));
const D = window.Devv;
let bad = 0, total = 0;
for (const topic of fs.readdirSync(path.join(root, "content")).sort()) {
  if (only.length && !only.some((one) => one.split("/")[0] === topic)) continue;
  const dir = path.join(root, "content", topic);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
    if (only.length && !only.includes(topic) && !only.includes(`${topic}/${file}`)) continue;
    total++;
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    const [, head, ...rest] = text.split(/^\+\+\+\s*$/m);
    const body = rest.join("+++"); // an answer may have a +++ line of its own
    const points = [];
    const re = /\[\[points\]\]\s*\nsay = (".*")\s*\nwords = (\[.*\])/g;
    let m;
    while ((m = re.exec(head))) points.push({ say: JSON.parse(m[1]), words: JSON.parse(m[2]) });
    const [question, answer] = body.split("<!-- answer -->");
    const breath = (answer.split(/^## Say it in one breath\s*$/m)[1] || "").trim();
    const score = (t) => { const r = D.checkAnswer(t, points); return [r.filter((x) => x.covered).length, r.length, r.filter((x) => !x.covered).map((x) => x.say)]; };
    const problems = [];
    if (!/^\[why\]\s*$/m.test(head)) problems.push("no [why] block");
    if (!/^## Start from the problem\s*$/m.test(answer)) problems.push('note: no "## Start from the problem" section');
    if (!points.length) problems.push("note: no key points, so readers cannot check their answer");
    else {
      const [b, n, missed] = score(breath);
      if (b / n < 0.75) problems.push(`one-breath summary covers only ${b}/${n}; not found: ${missed.join(" | ")}`);
      const [q] = score(question);
      if (q / n >= 0.75) problems.push(`repeating the question already covers ${q}/${n}: the words are too easy`);
      else if (q / n >= 0.4) problems.push(`note: repeating the question covers ${q}/${n} (allowed, but tighten if you can)`);
    }
    const hard = problems.filter((p) => !p.startsWith("note:"));
    if (hard.length) bad++;
    console.log(`${hard.length ? "FAIL" : "ok  "} ${topic}/${file} (${points.length} points)${problems.length ? "\n     " + problems.join("\n     ") : ""}`);
  }
}
console.log(`${total - bad} of ${total} files pass`);
if (bad) process.exitCode = 1;
