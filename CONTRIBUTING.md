# Contributing a question

Anyone can add a question. Every question is one Markdown file, and once a maintainer approves it, it goes live with the next update (about every three days).

## The quick way: the form on the site

Use the **Add a question** page on the site. You fill in a form, and GitHub opens with everything filled in as an issue. Submit it and you are done. You need a free GitHub account, but no git and no fork. If your answer is long, the site copies it and you paste it into the box "The file". If your topic is not listed, choose **Add a new topic** in the same form.

Once a maintainer approves the issue, an automatic check runs and the question becomes a pull request by itself. If something needs fixing, you get a comment on the issue: edit the issue text, and it can be approved again.

Found a mistake in an answer? Press **Fix this answer** at the bottom of the question.

Only have a question and no answer? Choose **Only a question** in the same form; someone else can write the answer.

## By hand: open a pull request

For people who like working with git. GitHub asks you to fork the repository for this; the form above does not.

1. Create a file at `content/<topic>/<short-name>.md`.
   - `<topic>` is one of the folders in `content/`, for example `rust` or `networks`.
   - `<short-name>` uses lowercase letters, digits and hyphens only, for example `how-hashmap-stores-entries.md`.
2. Use this layout:

   ```markdown
   +++
   title = "How does X work?"
   difficulty = "easy"        # easy, medium or hard
   important = false          # true only for questions asked very often
   tags = ["tag-one", "tag-two"]
   author = "your-github-username"

   [why]
   reason = "..."
   satisfies = "..."
   adds = "..."
   importance = "..."
   +++

   The question, as an interviewer would ask it.

   <!-- answer -->

   The answer.
   ```

3. Open a pull request. An automatic check confirms the file is valid and tells you what to fix if it is not.

## Adding a new topic

A topic is just a folder inside `content/`. To add one together with your question, put your file in a new folder and add two lines to its header:

```markdown
+++
title = "What is a pod in Kubernetes?"
difficulty = "easy"
tags = ["pods"]
author = "your-github-username"
topic_name = "Kubernetes"
topic_description = "Pods, deployments, services and how the cluster works."

[why]
# the four lines, as above
+++
```

saved as `content/kubernetes/what-is-a-pod.md`. Maintainers can later add a `topic.toml` to the folder (`name`, `description`, `order`) to control how the topic is shown.

## What kind of question belongs here

Ask **how something works inside, or why it was built that way**. "Why do array indexes start at 0?" and "How does a hash table find a key without searching?" are what we want.

Please do not send coding problems to solve, such as "Two Sum" or "reverse a linked list". Many good practice sites already have those.

## Every question needs a reason

No question exists without a reason, and none is added without showing its value. Quality matters more than quantity. Four lines in the header say why yours belongs, and the automatic check refuses a file without them:

```toml
[why]
reason = "Why this question needs to exist."
satisfies = "The need or objective of the topic that it covers."
adds = "What the reader understands or can do afterwards."
importance = "What would be missing if it were removed."
```

Write one specific line for each, 10 to 300 characters. Short is fine, and all four must be different. Readers can see them on the question's page. "It is an important concept" fits any question, so it says nothing about yours.

A question earns its place if it does at least one of these:

- shows a new and important point of view
- fills a gap that no other question covers
- uncovers the reason behind something people take for granted, or corrects a wrong belief
- helps the reader make a better decision
- connects ideas that are usually taught apart

Before you write, search the site. If another question has the same purpose, improve that one instead. The same rules apply to questions written with the help of AI: say why the existing questions are not enough, or do not add it.

## What makes a good post

Write for someone who has not studied the topic yet. They should be able to follow the answer from top to bottom without already knowing it. `content/os/race-condition.md` is the model to copy.

- **One question per file.** Split follow-ups into their own files if they are big.
- **Write the question so it can be answered out loud.** The reader should try before revealing.
- **Start with the short answer**: two or three sentences that answer the question directly.
- **Explain every term the first time you use it.** Plain words and short sentences.
- **Walk through one example with real values.** If the answer describes how something happens, show it happening: a small input, the state after each step, the result.
- **Start from the problem.** Right after the short answer, add `## Start from the problem`: what goes wrong without this thing, what the obvious solutions are, and why they are not enough. The design should then feel like the natural next step. If a reader could only memorise your answer and not work it out again, it is not finished.
- **Fill every cell of a table**, including the top-left one. A reader should not have to guess what a blank means.
- **Keep code short**, with a comment on each line that matters. Run it before you post it.
- **Add a common mistake** if there is one people usually make.
- **End with `## Say it in one breath`**: two or three sentences, in quotation marks, that you could say out loud in an interview.
- **Write it in your own words.** Do not paste from other sites or books.
- **Check your facts.** If you are unsure about a number or a detail, look it up before posting. Say which version or system a detail applies to when it is not true everywhere.

## Key points (optional, but they make the question better)

The site can check a reader's typed answer by itself. To switch that on for your question, add 3 to 6 key points at the end of the header: the things a good answer must mention.

```toml
author = "your-github-username"

[[points]]
say = "count++ is three steps: read the value, add one, write it back"
words = ["read", "write|store"]

[[points]]
say = "Fix it with a lock, so only one thread updates at a time"
words = ["lock|mutex|synchronized"]
+++
```

- `say` is one plain sentence. The reader sees it as "you covered this" or "you missed this".
- `words` decides whether an answer covers the point. Every entry must be found in the reader's answer; inside one entry, `|` separates alternatives and any one is enough.
- A word matches from the start of a word: `lock` finds "locks" and "locking" but not "clock". Capital letters and punctuation are ignored.
- Add the synonyms a reader might use. Do not use words that are already in the question.
- The check rejects a point whose words never appear in your own answer.

If you leave key points out, a maintainer can add them later.

## What you can use in the text

- `##` headings, paragraphs, bullet and numbered lists, tables, bold, italics and inline code.
- Code blocks with the language named after the three backticks, such as `rust`, `java`, `python` or `sql`. Use `text` for diagrams drawn with characters.
- The same example in several languages: put the `python`, `java` and `rust` blocks directly after each other, with no text between them. The site shows them as one block with a language switch. Any two of the three also work.
- Links to `https` pages.
- **No raw HTML**: it is shown as plain text.
- **No pictures from other sites.** A picture has to live in this project, so use a text diagram where you can.
- Tags use lowercase letters, digits and hyphens only, such as `hash-map`. Each tag gets its own page, so reuse existing tags where they fit.
- Limits the check enforces: title up to 160 characters, at most 8 tags and each only once, file up to 200 KB.

## Checking locally (optional)

With [Rust](https://rustup.rs) installed:

```sh
cargo run -- check    # validate every content file
cargo run -- build    # generate the site into dist/
```
