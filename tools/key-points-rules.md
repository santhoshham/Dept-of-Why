# Key points: what they are and how to write them

Project: `the project folder` (a Rust static site of technical questions; each question is one Markdown file in `content/<topic>/`).

The site now checks a learner's typed answer by itself. Each question file can carry 3 to 6 **key points** in its header: the things a good answer must mention. The site ticks the points it finds in the learner's answer and grades it (75% or more = strong, 40% or more = partial, else missed).

## Format

Key points go at the END of the header, after `author = ...` and before the closing `+++`. A finished example to copy is `content/os/race-condition.md`:

```toml
author = "santhosh"

[[points]]
say = "count++ is three steps: read the value, add one, write it back"
words = ["read", "write|store"]

[[points]]
say = "Two threads can read the same value, so one update is lost"
words = ["same value|same number|same count", "lost|lose|overwrit|missing"]
+++
```

Keep `say` and `words` each on ONE line, in exactly this order, with double-quoted strings (the checking script reads them with a simple pattern).

## How matching works

- The learner's answer is lowercased and every run of punctuation or spaces becomes one space.
- `words` is a list of 1 to 4 entries. **Every** entry must be found (AND).
- One entry can hold alternatives separated by `|`. **Any one** is enough (OR).
- An alternative matches at the START of a word and may continue: `lock` finds "lock", "locks", "locking" but not "clock". `overwrit` finds "overwrite" and "overwritten". A multi-word alternative such as `race condition` must appear as that phrase ("race-condition" also matches, since punctuation becomes a space).
- Alternatives must be at least 2 characters after cleaning. Symbols vanish: `O(1)` becomes `o 1`, `count++` becomes `count`.

## Rules the build enforces (the file is rejected otherwise)

- 3 to 6 points per question (or none at all).
- `say` is not empty and at most 200 characters.
- Each point has 1 to 4 entries in `words`.
- **Each entry must be found in that file's own answer** (the text after `<!-- answer -->`): at least one of its alternatives has to occur there. So build the words from what the answer actually says, then add the synonyms a learner might use instead.

## What makes good key points

- They are the 3 to 6 ideas an interviewer listens for. The file's closing `## Say it in one breath` section is the best guide: a learner who says that summary should be marked strong.
- `say` is one plain sentence a beginner can read on its own. It is shown to the learner as "you covered this" or "you missed this", so it must state the idea, not name a section ("Explains the fix" is bad; "A lock lets only one thread update at a time" is good).
- `words` should be forgiving about wording but not about content:
  - Use stems and synonyms: `"lock|mutex|synchronized"`, `"half|halve|log n|logarithmic"`.
  - Do not use words that appear in the question itself or that any answer would contain (`the`, `data`, `thread` in a threads question). The check script flags points that pass when the question is simply repeated back.
  - Prefer 1 or 2 entries per point. Each extra entry is another way for a correct answer to be marked wrong.
  - Do not require exact numbers unless the number IS the point (for example `0.75` for a load factor); if you do, add the spoken forms as alternatives (`"0.75|75|three quarters"`).
- Do not write a point about something the answer does not teach.

## Checking your work

Run both, from the project folder, and fix until both are clean for your files:

```sh
cd "the project folder"
./target/debug/devv check
node tools/points-check.js . <topic> [<topic> ...]
```

- `devv check` validates every content file in the project. Other helpers are editing other files at the same time, so an error that names a file outside your list is not yours: ignore it and re-run later.
- `points-check.js` prints `ok` or `FAIL` per file. FAIL means: no points, or the file's own one-breath summary scores under 75%, or repeating the question scores 75% or more. A `note:` line is a warning, not a failure.
- If the one-breath summary fails because the summary leaves out an idea that really is essential, you may add a short clause to the summary (keep it something a person could say in one breath). Otherwise change the points, not the answer.

Do not run `cargo run -- build`, `cargo build` or `cargo test` (the owner's preview is served from `dist/` and other helpers are working in parallel). Do not touch anything outside the files you were given. Never run git commands that publish anything; this project is not on GitHub and must not be pushed.
