+++
title = "Git can already merge branches, so why do teams use pull requests?"
difficulty = "easy"
important = false
tags = ["git", "pull-request", "code-review", "merging"]
author = "santhosh"

[[points]]
say = "A pull request is a feature of the hosting site, not of Git"
words = ["github|gitlab|hosting|website|site|platform", "not part of git|not git|not a git|outside git|not of git|feature of"]

[[points]]
say = "Git only checks whether the texts can be combined, not whether the change is good or allowed"
words = ["text|combine|only merges|only joins", "good|correct|allowed|permission|wanted|right"]

[[points]]
say = "It puts a pause before the merge, for review, discussion and automatic tests"
words = ["review|discuss|comment|approv", "test|check|automat"]

[[points]]
say = "Rules on the server can refuse the merge until the checks and approvals are there"
words = ["rule|protect|refuse|block|require|enforce"]

[[points]]
say = "A tested branch can still break after the merge if main has moved, so test the combined result"
words = ["moved|changed|newer|combined|merged result|out of date|together"]

[why]
reason = "Git and the sites that host it are usually learned together, so many people think a pull request is a Git command."
satisfies = "It marks where Git ends: which part of teamwork the tool stores, and which part people had to add around it."
adds = "You can say what a review protects against, and why a green check can still be followed by a broken main."
importance = "Without it, opening a pull request is a ritual, and nobody can say which risk it removes and which it leaves."
+++

You finished a feature on a branch. `git merge` could put it into `main` in one second. Instead, your team asks you to open a pull request, wait for a colleague and for some checks, and only then merge.

What does the pull request add that Git does not have?

<!-- answer -->

**Short answer:** a **decision** before the merge. Git can combine two branches, but it has no idea whether the change is correct, wanted or allowed. A pull request is a feature of hosting sites such as GitHub, not a Git command. It is a page that says "please take my branch", and it holds the discussion, the test results and the approval until someone merges.

## Start from the problem

On a small team, everybody could merge into `main` directly. It is fast, and it works until one bad merge stops everyone, because everyone builds on `main`.

You could agree to show each other the code first. In the early days, and in some large projects still today, people send changes by email. That works, but someone has to keep track of which version was discussed, who agreed, and whether the tests were run.

You could write a rule: "test before you merge". But rules that nobody enforces are skipped on a busy Friday.

Can Git enforce it? A repository on your computer belongs to you, and you may do anything in it. The only place where a rule can really hold is the **shared server**, because all work must pass through it. So the hosting sites put a gate there. (GitLab calls it a merge request.)

## What Git does and what the site does

| Question | Who answers it |
|---|---|
| Which commits are new on this branch? | Git |
| Can the two versions be combined without a conflict? | Git |
| Is the change correct and easy to understand? | A reviewer, on the site |
| Do the tests pass? | A test service, started by the site |
| May this person merge? | The site's rules |
| Why was it done this way? | The discussion on the site |

The merge at the end is ordinary Git. The rest is kept in the site's own database. If you clone the repository, you get the commits, but normally not the comments. So write the important reasons into the commit message too.

The gate is only real if the server refuses direct pushes to `main`. Sites call this a **protected branch**. Without it, the pull request is a polite habit.

## Follow a change that passes and still breaks main

I tried this in a small repository. `main` has a function `price(p)`.

| Step | What happens | Does it work? |
|---|---|---|
| 1 | Branch `feature` adds `receipt.py`, which calls `price(100)` | Yes, it prints 100 |
| 2 | On `main`, someone changes the function to `price(p, country)` | Yes, nothing on `main` calls it the old way |
| 3 | `feature` is merged | Git reports **no conflict** |
| 4 | `receipt.py` runs on `main` | **No**: `TypeError: price() missing 1 required positional argument: 'country'` |

The two changes touched different files, so for Git there was nothing to argue about. A reviewer reading the branch would see only correct code as well. A pull request shows what the branch changed since it left `main`, like `git diff main...feature`, and the new `price` is not part of that.

What catches it is running the tests on the **combined** result, not on the branch alone. Many sites can test a trial merge, or demand that the branch is brought up to date first. Busy teams use a **merge queue**: changes line up, and each is tested together with those before it.

## What it costs

- **Waiting.** A change can sit for a day before anyone looks at it, and meanwhile `main` moves on.
- **Size matters.** A reviewer can think about 100 lines. With 3,000 lines, people tend to look quickly and approve.
- **False safety.** An approval means that somebody looked. It does not prove that the code is right.

So keep them small, and let automatic checks handle style and tests, so that the human can think about the design.

## A common wrong answer

"A pull request is how you merge in Git." You can merge without one, and Git works without any hosting site. The name comes from the request itself: "please **pull** my changes into your repository".

## Say it in one breath

"Git can combine two branches, but it only looks at the text and cannot tell whether a change is good or allowed. A pull request is a feature of the hosting site, not of Git: it holds the merge back for review and automatic tests, and server rules can block it until both are done. The tests should run on the combined result, because main may have changed since the branch started."
