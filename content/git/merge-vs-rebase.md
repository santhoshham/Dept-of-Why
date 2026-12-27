+++
title = "If git merge and git rebase give you the same files, why does it matter which one you use?"
difficulty = "medium"
important = true
tags = ["git"]
author = "santhosh"

[[points]]
say = "Merge joins two branches with a new commit that has two parents"
words = ["two parents|merge commit|joins|joining|new commit"]

[[points]]
say = "Merge leaves the existing commits as they are"
words = ["unchanged|not change|stay|keeps|as it was|as it happened|untouched|real history"]

[[points]]
say = "Rebase makes your commits again on top of the other branch, so history is a straight line"
words = ["on top|straight|linear|replay"]

[[points]]
say = "The rebased commits are new commits with new hashes"
words = ["new hash|different hash|new commits|new copies|rewrit"]

[[points]]
say = "Do not rebase commits that other people already have"
words = ["shared|pushed|public|other people|others|teammate|published"]

[why]
reason = "The two commands usually leave the same files, so the choice looks like taste until a rebase damages a teammate's work."
satisfies = "It covers how Git joins two lines of work, and which existing commits survive when it does."
adds = "You can choose between them on purpose, and tell when a rebase is safe from who already has the commits."
importance = "Without it, the rule to never rebase shared commits is only a warning, and the duplicated commits have no explanation."
+++

You worked on a `feature` branch. Meanwhile, somebody added a commit to `main`. You can bring the two together with `git merge` or `git rebase`, and the files come out the same.

So what is different, and when is rebase dangerous?

<!-- answer -->

**Short answer:** the files usually end up the same, but the **history** does not. **Merge** adds one commit that joins the two lines and leaves the old commits untouched. **Rebase** makes your commits again on top of the other branch, which gives a straight history but replaces your commits with new ones. Do not rebase commits that other people already use.

## Start from the problem

Two people start from the same commit, and each adds work. History now has two ends, and you want one version that contains both.

Copying your files over the other version would erase the other person's work. So Git has to combine the **changes** of both sides. Then comes the harder question: how should history describe the result?

Each commit stores its **parent**, the commit it was built on, and a commit can never be edited. So there are only two honest ways to connect the lines:

1. Make a new commit that says "I was built on both". It needs two parents.
2. Pretend that your work started later. Your commits have the wrong parent for that, so they must be made again.

The first is a merge and the second is a rebase. All other differences follow from this.

## The starting point

```text
first --- second --- main work        <- main
                \
                 feature work         <- feature
```

## With merge

On `main`, run `git merge feature`. This is the real output of `git log --graph --oneline` from a test repository:

```text
*   1e1d332 Merge branch 'feature'
|\
| * 082136d feature work
* | 4b1b24c main work
|/
* d19b793 second
* 9997271 first
```

The new commit `1e1d332` has **two parents**. Nothing else changed: `feature work` is still `082136d`. You can see that the work happened side by side.

## With rebase

From the same starting point, on `feature`, run `git rebase main`:

```text
* 5629215 feature work
* 4b1b24c main work
* d19b793 second
* 9997271 first
```

Now it is a straight line, as if you had started after `main work`. But look at the hash: `feature work` was `082136d` and is now `5629215`.

## Why did the hash change?

A commit's hash is calculated from everything in it, including its parent. The old commit had the parent `second`; the new one has `main work`. So this is a **new commit** with the same changes. The old one still exists, but your branch no longer uses it.

## Why that is dangerous on a shared branch

1. You push `feature work` (`082136d`), and a teammate builds on it.
2. You rebase and force-push. The branch now contains `5629215`.
3. Your teammate still has `082136d`. To Git these are two different commits, although they contain the same changes.
4. When they pull, they can get duplicated commits and conflicts.

So the rule is: **rebase only commits that nobody else has.** If you must push a branch you rebased, use `git push --force-with-lease`. It refuses if the branch on the server is not where your Git last saw it, so you do not erase a push you have not fetched.

## Side by side

| Question | Merge | Rebase |
|---|---|---|
| Shape of the history | Shows the branches | A straight line |
| Existing commits | Stay as they are | Replaced by new ones |
| Conflicts | Solved once | May have to be solved for each commit |
| Safe on shared branches | Yes | No |
| Good for | Bringing finished work into `main` | Tidying your own branch before others see it |

Many teams use both: rebase your private branch to keep it up to date, then merge it into `main`.

## A common wrong answer

"Rebase is better because the history is clean." It is a trade. The clean line is easier to read, but it no longer shows what really happened, and the rewritten commits were never tested in their new place.

If a rebase goes wrong halfway, `git rebase --abort` takes you back. After it has finished, `git reflog` still lists the old commits.

## Say it in one breath

"Merge joins the branches with a new commit that has two parents and keeps the existing commits unchanged. Rebase replays my commits on top of the other branch, so the history is a straight line, but they become new commits with new hashes. That is why I never rebase commits I have already shared."
