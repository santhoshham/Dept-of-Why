+++
title = "Why does Git make you run git add before every commit?"
difficulty = "easy"
important = false
tags = ["git", "staging-area"]
author = "santhosh"

[[points]]
say = "The staging area holds the exact contents of the next commit"
words = ["next commit|will be committed|going to commit|prepare"]

[[points]]
say = "It lets you commit only some of the changes in your folder"
words = ["only some|part of|choose|pick|select|separate"]

[[points]]
say = "git add copies the file as it is now; later edits are not included"
words = ["copies|copy|as it is now|at that moment|snapshot", "later|again|after"]

[[points]]
say = "The cost is an extra step, and a commit that may differ from what you tested"
words = ["extra step|another step|not tested|never tested|tested|git commit a"]

[why]
reason = "The extra step before a commit looks like useless work, and most people type it without knowing what it does."
satisfies = "It covers the third place where Git keeps file contents, between your folder and the saved commits."
adds = "You can split mixed work into clean commits, and explain why a file can be staged and unstaged at once."
importance = "Without it, git status and the three kinds of reset make no sense, because each of them talks about this place."
+++

You change a file, run `git commit`, and Git answers that there is nothing added to commit. First you must run `git add`, although Git clearly knows that the file changed.

Why is one command not enough? What does `git add` do?

<!-- answer -->

**Short answer:** your folder usually contains more than one finished idea: a fix, a half-done feature, a line for testing. Git gives you a place to put together exactly what the next commit will contain. It is called the **staging area**, or **index**. `git add` copies the current contents of a file into it, and `git commit` saves what is there.

## Start from the problem

A commit is useful later if it holds **one** idea. Then you can read it, undo it, or find the change that broke something.

But people do not work so neatly. While you build a feature, you notice a wrong limit and fix it. Now the folder has both changes.

The simplest design saves everything that is different in the folder. Then the fix and the half-done feature go into the same commit. You could undo the feature by hand, commit the fix and type the feature again, but that is slow and risky.

A better design lets you name some files when you commit. This helps until both changes are in the **same file**. And with a long list of files, you want to build up the choice step by step, look at it, and correct it before it becomes history.

So the choice itself has to be stored somewhere between the folder and the history. That place is the staging area.

## Three versions of one file

I made a test repository where `a.txt` was committed with `limit = 10`. Then I changed it to 20, ran `git add a.txt`, and changed it again to 30. Now Git shows this:

```text
$ git status --short
MM a.txt
```

The first `M` means "the staged version is different from the last commit". The second means "the file in your folder is different from the staged version". All three versions exist at the same time:

| After this step | Last commit | Staging area | Your folder |
|---|---|---|---|
| Start | `limit = 10` | `limit = 10` | `limit = 10` |
| Edit to 20 | `limit = 10` | `limit = 10` | `limit = 20` |
| `git add a.txt` | `limit = 10` | `limit = 20` | `limit = 20` |
| Edit to 30 | `limit = 10` | `limit = 20` | `limit = 30` |
| `git commit` | **`limit = 20`** | `limit = 20` | `limit = 30` |

The commit contains 20, not 30. So `git add` does not mean "watch this file from now on". It means "take a copy of this file as it is **now**".

The table also shows that the staging area is not empty after a commit. It always holds a full list of the project's files. "Nothing is staged" only means that it is the same as the last commit.

## What you can do with it

- **Split one file.** `git add -p` shows each changed part and asks whether you want it in the next commit.
- **Check before you save.** `git diff` compares your folder with the staging area. `git diff --staged` compares the staging area with the last commit, so it shows what the commit will change.
- **Work through a merge.** When a merge stops with a conflict, the finished files are already staged. You stage each other file when you have solved it.

## What it costs

It is one more thing to learn and one more step. For small work, `git commit -a` stages every changed file that Git already tracks and commits it at once. New files still need `git add`.

There is also a hidden risk. Your tests run on the **folder**, but the commit is made from the **staging area**. If you stage only half of the changes, you save a combination that you never tested.

It is a design choice and not a necessity. Mercurial, a similar tool, commits all changes to tracked files by default and has no staging area that you must use.

## A common mistake

Running `git add`, then fixing one more thing, then `git commit`. The last fix is missing from the commit, and it works on your computer, because your folder has it. Run `git status` before you commit: `MM` is the warning sign.

## Say it in one breath

"The staging area holds the exact contents of the next commit, so I can choose only some of the changes in my folder. Git add copies a file as it is at that moment, and if I edit it again later, I have to add it again. The cost is an extra step, and a commit that may not be what I tested."
