# Topic review brief

Project: this folder. A free site of technical questions about how things work inside and why. Readers are students and people changing jobs who have NOT studied the topic. One Markdown file per question: `content/<topic>/<name>.md`.

The owner's rule: no question without a reason, none without demonstrated value, quality over quantity, and every answer explains from first principles why the thing came to be this way. No coding problems to solve, no pure definitions, no lists of facts.

Read first: `content/rust/why-rust-has-no-garbage-collector.md` and `content/dsa/why-arrays-beat-linked-lists.md` (tone and depth), `CONTRIBUTING.md`, and `tools/key-points-rules.md` (key points).

## For every EXISTING question in your topic

1. Read it critically. Fix anything wrong, vague or superficial.
2. Make sure it has a section headed exactly `## Start from the problem`, straight after the `**Short answer:**` paragraph(s). 100 to 200 words: what goes wrong without this thing, which obvious solutions exist, why they are not enough, so the real design feels like the next logical step. If an equivalent section exists, rename or rework it. Remove text elsewhere that now repeats it; do not let the answer just grow.
3. Add the `[why]` block (below).
4. Titles may be sharpened from "What is X?" to the real question. Never rename files.

## For every NEW question

Your task names candidates. Before writing one, check it against the framework: the underlying reason, its purpose, the gap it fills, its value, and why existing questions (search ALL topics: `grep -h "^title" content/*/*.md`) do not cover it. If you cannot justify it, do not write it; say so in your report. You may swap a candidate for a better one, with a reason. Do not exceed the number given.

New answers: 500 to 850 words of prose, in this order: `**Short answer:**`, `## Start from the problem`, how it works with ONE worked example using real values (table or trace), limits and trade-offs, a common mistake or common wrong answer, and last `## Say it in one breath` (2 to 4 quoted sentences). Explain every term at first use. Short plain sentences. No filler. `##` headings only, no raw HTML, no images, no blank table cells.

## The [why] block

In the header, after the last `[[points]]` entry, before the closing `+++`:

```toml
[why]
reason = "Why this question exists."
satisfies = "The need or objective of the topic that it covers."
adds = "What the reader understands or can do afterwards."
importance = "What would be missing if it were removed."
```

One specific sentence each, 20 to 300 characters, on one line. Shown to readers, so plain language. Each must be true of THIS question only: "It is an important concept" or "Interviewers ask it" is rejected. If you cannot write four different, specific lines, the question is not good enough: improve it, or report it.

## New files: header

```toml
+++
title = "...?"
difficulty = "easy"      # easy, medium, hard
important = false        # true only when it is truly central: about five per topic
tags = ["lowercase-hyphenated"]   # 1 to 4; reuse existing tags where they fit
author = "santhosh"

[[points]]
say = "..."
words = ["..."]
```
followed by the `[why]` block, `+++`, the question (a concrete situation, 2 to 4 sentences), `<!-- answer -->`, the answer. Key points: 3 to 6, words found in the answer.

## Accuracy

Run every example you can (rustc, python3, node, sqlite3, cc and git exist here; no Java, PostgreSQL or MySQL). Compute every number in a worked example. Name the system or version when something is not true everywhere. Never invent a measurement or a quote. Keep scripts under a minute. Scratch files only in your own new folder outside the project.

## Check

```sh
# from the project folder
./target/debug/devv check
node tools/points-check.js . <topic>
```
Both must be clean for your files. Other helpers edit other topics at the same time: ignore errors in files that are not yours. Do not touch other topics, `src/`, `static/`, `templates/`, `dist/` or `archive/`. No cargo commands, no commits, no pushes, no deleting questions: recommend removals in your report. Do the work yourself; do not start further helpers.

## Report (short)

Existing questions with a real correction (one line each); new titles; candidates rejected or swapped and why; questions you recommend merging or removing; claims you are not sure of.

---

# ROUND 2 (new questions only)

The review above is finished: all 131 existing questions already follow it. Now only add new questions. Do not edit existing files.

- Your task lists gaps. For each, first look for an existing question that covers it (all topics, read the likely ones, not only titles). Write it only if it passes the framework; otherwise swap it for a better one or drop it. Fewer good questions beat more average ones.
- Prose length 550 to 800 words. This is a hard limit: long answers had to be cut later.
- The title is the real question a curious person would ask ("Why ...", "How can ..."), never "What is X?".
- The usual name of the subject must be findable by search: it has to be in the title, the file name or a tag.
- Do not repeat what a neighbouring question explains; say one sentence and move on.
- Do not lean on "I ran this" unless you did.
- Check with `devv check` and `points-check.js` as above. Other helpers are adding files in other topics at the same time.
- Report: titles added, one line each on the gap it fills; what you dropped or swapped and why; claims you are unsure of.
