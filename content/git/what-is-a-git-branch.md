+++
title = "What is a Git branch really, and why is creating one instant?"
difficulty = "easy"
important = true
tags = ["git"]
author = "santhosh"

[[points]]
say = "A branch is only a name that points to one commit"
words = ["point|pointer|label|reference|name for", "commit"]

[[points]]
say = "Creating one writes a tiny file; no project files are copied"
words = ["no copy|not copy|copies nothing|nothing is copied|no files|tiny|small file|41 bytes|one line"]

[[points]]
say = "When you commit, the current branch moves forward to the new commit"
words = ["moves|move forward|advance|updated|updates"]

[[points]]
say = "HEAD says which branch you are on"
words = ["head"]

[why]
reason = "People avoid branches, or fear deleting them, because they imagine that a branch is a second copy of the project."
satisfies = "It covers the names Git puts on top of its stored commits: branches and HEAD, and how they move."
adds = "You can predict which name moves on a commit, a switch or a merge, and get back commits that lost their name."
importance = "Without it, a fast-forward, a detached HEAD and a deleted branch all look like strange special cases."
+++

A project has 50,000 files and ten years of history. `git branch feature` finishes at once.

Did Git copy the project? What is a branch, and what happens to it when you commit?

<!-- answer -->

**Short answer:** nothing was copied. A branch is a **name that points to one commit**. Creating it means writing one tiny file that contains the commit's hash. When you commit, the branch you are on moves forward to the new commit.

## Start from the problem

You want to try an idea without disturbing the version that works. So the project needs two lines of work at the same time.

The obvious way is to copy the folder. With 50,000 files that is slow, and later nobody knows which copy is which. Another way is to write the branch name into every commit. Then the name is a fixed part of history: renaming or removing a branch would mean changing old commits.

But look at what Git already has. Each commit stores the hash of its **parent**, the commit before it. So from the newest commit of a line of work, you can walk back through all the others. Nothing else about that line has to be written down. Git only has to remember **which commit is the newest**, and a name for it.

## Look at the file

In a small test repository I ran `git branch feature` and opened what Git created:

```text
.git/refs/heads/feature
d19b793eca30a60192e8a5cf7dbe630a5c04919a
```

That is the whole branch: the 40-character hash of a commit and a line break, 41 bytes. It takes the same time in a tiny project and a huge one. (Git may later gather many branches into one file, and newer versions offer another storage format, but the idea is the same.)

## Then how does Git know the history of a branch?

Git starts at the commit the branch points to and follows the parents backwards. The branch does not contain commits. It only marks where to start reading.

## HEAD: where am I?

Git also needs to know which branch you are on. That is **HEAD**, another small file:

```text
.git/HEAD
ref: refs/heads/main
```

After `git switch feature` it says `ref: refs/heads/feature`. Switching also updates the files in your folder to match that commit, which is the part that can take time.

## Follow the names

| Command | `main` points to | `feature` points to | HEAD is on |
|---|---|---|---|
| start | C2 | does not exist | main |
| `git branch feature` | C2 | C2 | main |
| `git switch feature` | C2 | C2 | feature |
| `git commit` (makes C3) | C2 | **C3** | feature |
| `git switch main` | C2 | C3 | main |
| `git merge feature` | **C3** | C3 | main |

Only the branch you are **on** moves when you commit.

Look at the last row. `main` had no new commits of its own, so Git simply moved the name forward to C3. This is called a **fast-forward** merge, and no new commit is needed.

## What does deleting a branch do?

It removes the name, not the commits. If another branch can reach those commits, nothing is lost. If not, they stay in the repository for a while and can be found with `git reflog`, which lists where HEAD has been. After some weeks Git may clean them up.

## What is a "detached HEAD"?

If you check out a commit directly instead of a branch, HEAD holds a commit hash and not a branch name. You can still commit, but no branch moves along with you, so the new commits are easy to lose. The fix is simple: `git switch -c some-name` puts a name on them.

## A common wrong answer

"A branch is a copy of the code." That was close to the truth in some older systems, where branches were expensive and people avoided them. In Git a branch costs almost nothing, so you can make one for every small task.

## Say it in one breath

"A branch is just a pointer to a commit: a tiny file with a hash in it, so creating one copies nothing. HEAD says which branch I am on, and when I commit, that branch moves forward to the new commit. The history comes from following each commit's parent."
