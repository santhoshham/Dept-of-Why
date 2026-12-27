+++
title = "How does Git store your history? Does it save the differences?"
difficulty = "medium"
important = true
tags = ["git", "hashing"]
author = "santhosh"

[[points]]
say = "A commit is a snapshot of the whole project, not a list of changes"
words = ["snapshot|whole project|full state|complete state|entire project"]

[[points]]
say = "Three objects: blobs hold file contents, trees hold folders, commits point to a tree"
words = ["blob|contents", "tree|folder"]

[[points]]
say = "Each commit points to its parent, and that chain is the history"
words = ["parent|previous commit|commit before"]

[[points]]
say = "Every object is named by a hash of its contents"
words = ["hash|sha"]

[[points]]
say = "Unchanged files have the same hash, so they are stored once and reused"
words = ["unchanged|same hash|not changed|didn t change|did not change|same content", "once|reuse|share|again|same"]

[why]
reason = "Every Git command shows differences, so almost everyone builds the wrong picture of what is saved."
satisfies = "It covers the storage itself: blobs, trees and commits, which every other Git command only reads, adds or points to."
adds = "You can explain why old versions open quickly, why a deleted password is still there, and why hashes change."
importance = "Without it, branches, rebasing and undoing are separate rules to memorise instead of results of one simple design."
+++

Your project has 1,000 files. You change one line in one file and commit. `git show` prints the difference, so it looks as if Git saved only that line.

What does Git really store, and why doesn't the repository become huge?

<!-- answer -->

**Short answer:** each commit is a **snapshot** of the whole project, not a difference. It stays small because Git names every piece of content by its **hash**. Files that did not change have the same hash, so the new commit points to the copies that already exist. The difference you see is calculated when you ask for it.

## Start from the problem

You want to be able to go back to any earlier state of a project.

The first idea is to copy the whole folder for every version. Going back is easy, but 1,000 versions of 1,000 files are a million files, and nearly all of them are the same.

The second idea is to save only the changes. That is small, and older systems used it. But a file then exists only as a first version plus a list of edits. To see a late version, you apply many edits, and if one of them is damaged, everything built on it is lost.

So the wish is: complete versions, but without storing the same content twice. For that you need a quick way to notice that a content is already stored. Git gets it by giving each content a name that is calculated **from the content itself**. The same content always gets the same name, so a second copy is never needed.

## Three kinds of objects

That name is a **hash**: a fixed-length fingerprint. Git's storage is a big key-value store, with the hash as the key.

| Object | What it holds |
|---|---|
| **Blob** | The contents of one file, without its name |
| **Tree** | One folder: a list of names, each with the hash of a blob or another tree |
| **Commit** | The hash of the top tree, the hash of the parent commit (none for the first commit, two or more for a merge), the author, the date and the message |

## Follow two commits

I made a small repository with two files, committed, changed only `a.txt`, and committed again. These are the real trees (hashes shortened to 7 characters):

| File | Blob in the first commit | Blob in the second commit |
|---|---|---|
| `a.txt` | `ce01362` | `13ab7f7` (new) |
| `b.txt` | `cc628cc` | `cc628cc` (the same object) |

And the second commit itself, as `git cat-file -p HEAD` shows it, with the hashes shortened:

```text
tree 85cc2f7
parent 9997271
author Sam <sam@example.com> 1767225600 +0000
committer Sam <sam@example.com> 1767225600 +0000

second
```

There is no list of changes anywhere. There is a tree (the complete project) and a parent (the commit before). Following the parents gives you the history:

```text
second (d19b793)  ->  first (9997271)
```

The repository held 7 objects: 3 blobs, 2 trees and 2 commits. `b.txt` was stored once, although it is part of both commits.

## What else the hashes give you

- **Fast comparing.** If two folders have the same tree hash, everything inside is identical, so Git skips it.
- **Damage is noticed.** If a stored byte changes, the hash no longer matches.
- **History cannot be edited quietly.** A commit's hash covers its parent's hash. Change an old commit, and every commit after it gets a new hash.

## Doesn't one changed line store the whole file again?

At first, yes: a new, compressed blob with the full contents. Later Git packs objects together, and in a **packfile** it stores similar objects as differences to save space. This is only compression. The model you work with is still complete snapshots.

## Try it yourself

```bash
git cat-file -p HEAD      # the commit: tree, parent, author, message
git ls-tree HEAD          # the files in that snapshot, with their hashes
git log --oneline         # follow the parents
```

## A common mistake

Committing a password and deleting it in the next commit. The old snapshot still contains it, and everyone who clones the repository gets it. Change the password first, then clean the history.

## Say it in one breath

"Each commit is a snapshot of the whole project, not a diff. File contents are blobs, folders are trees, and a commit points to a tree and to its parent. Everything is named by the hash of its contents, so unchanged files have the same hash and are stored once and reused. Diffs are calculated when you ask."
