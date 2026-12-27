+++
title = "Git has reset, revert and restore. What does each one really change, and which can lose your work?"
difficulty = "medium"
important = true
tags = ["git", "staging-area", "undo"]
author = "santhosh"

[[points]]
say = "Reset moves the branch name back to an older commit"
words = ["reset", "move|moves|points|pointer|back to"]

[[points]]
say = "Revert adds a new commit with the opposite change, so it is safe on shared branches"
words = ["new commit|another commit|adds a commit", "opposite|reverse|undoes|cancel|shared|pushed"]

[[points]]
say = "Restore copies file contents back and does not touch the history"
words = ["restore", "file"]

[[points]]
say = "Changes you never committed can be lost for good; commits can be found with the reflog"
words = ["uncommitted|never committed|not committed|unsaved|not saved", "reflog|lost|lose|gone"]

[why]
reason = "Three commands seem to mean undo, and people pick one from memory without knowing what it will overwrite."
satisfies = "It covers how commands act on the three places Git uses: the branch, the staging area and your folder."
adds = "You can work out what an undo command will change before you run it, and choose one that is safe for your team."
importance = "Without it, one hard reset can delete a day of work, or removed commits can come back from a teammate's copy."
+++

Your last commit was a mistake. Searching for "undo in Git" gives you `git reset`, `git revert` and `git restore`, and a warning that one of them can destroy work.

What does each one change? And which should you use if your teammates already have the commit?

<!-- answer -->

**Short answer:** they change different things. **Reset** moves your branch back to an older commit. **Revert** leaves history alone and adds a new commit that does the opposite. **Restore** only copies file contents back. On shared branches use revert. Be careful with `git reset --hard` and `git restore`: they can overwrite changes that you never committed.

## Start from the problem

One "undo" button would be nice, but undo **what**? Git keeps your project in three places:

- the **last commit**, which the branch name points to
- the **staging area**, which holds what the next commit will contain
- your **folder**, the files you edit

A mistake can be in any of them. You may have staged the wrong file, broken a file in your folder, or made a wrong commit. A single command would have to guess which of these you mean, and a wrong guess deletes good work.

There is a second difference: who has seen the mistake? If a commit is only on your computer, you can act as if it never happened. If it is already on your teammates' computers, removing it from **your** history does not remove it from **theirs**.

So "undo" is really several tasks: fix the files, move the branch, or announce a correction.

## The same start, five commands

In a test repository, `a.txt` was committed three times: `v1` in C1, `v2` in C2, `v3` in C3. Then I staged `v4` and changed the file in the folder to `v5`. I ran each command from exactly this state. `HEAD~1` means "the commit before the current one", here C2.

| Command | Branch points to | Staging area | Folder |
|---|---|---|---|
| Start | C3 | `v4` | `v5` |
| `git reset --soft HEAD~1` | **C2** | `v4` | `v5` |
| `git reset HEAD~1` | **C2** | **`v2`** | `v5` |
| `git reset --hard HEAD~1` | **C2** | **`v2`** | **`v2`** |
| `git restore --staged a.txt` | C3 | **`v3`** | `v5` |
| `git restore a.txt` | C3 | `v4` | **`v4`** |

Read the reset rows from top to bottom. Each form goes one place further: only the branch, then also the staging area, then also the folder. With `--hard`, `v5` is gone. It was never given to Git, so Git cannot bring it back.

Restore never moves the branch. It copies a file **from** the next safer place: with `--staged` from the last commit into the staging area, and without it from the staging area into the folder.

## What revert does

`git revert HEAD` refused to run in that state, because it would have overwritten my changes. With a clean folder, it gave this history:

```text
C1 --- C2 --- C3 --- Revert "C3"      <- main
```

The file says `v2` again, but C3 is still there. Revert calculates the difference that C3 made, turns it around, and saves that as a new commit.

This is why it is safe on shared branches. Your teammates pull one more commit, like any other. If you use reset and force-push instead, their copies still contain C3, and their next merge or push can bring it back.

## Can lost work be found?

| What was lost | Can you get it back? |
|---|---|
| A commit removed by reset | Yes, for some weeks: `git reflog` lists where HEAD was |
| A change that was staged but not committed | Sometimes: `git fsck --lost-found` can find the contents |
| A change that was only in the folder | Not with Git; perhaps your editor has a history |

After a wrong `git reset --hard HEAD~1`, I ran `git reset --hard 'HEAD@{1}'`, which means "where HEAD was one move ago". C3 was back. So the rule is: **when in doubt, commit first**. A commit is hard to lose.

## A common mistake

Using `git revert` to remove a password that was committed. Revert adds a commit; the old one, with the password in it, stays in the history for everybody to read. Change the password first.

## Say it in one breath

"Reset moves my branch back to an older commit, and with hard it also overwrites the staging area and my files. Revert adds a new commit with the opposite change, so it is safe when others have the commit. Restore only copies file contents back. Commits can be found again with the reflog, but changes I never committed can be lost."
