+++
title = "One of the last 1,000 commits broke something. How can Git find it in about 10 tests?"
difficulty = "medium"
important = false
tags = ["git", "bisect", "binary-search", "debugging"]
author = "santhosh"

[[points]]
say = "You name one good commit and one bad commit, so the break is somewhere between them"
words = ["good|works|worked", "bad|broken|broke"]

[[points]]
say = "Git checks out the middle commit, and each result rules out half of the suspects"
words = ["middle|halfway", "half|halve"]

[[points]]
say = "It is a binary search, so doubling the history adds only one more test"
words = ["binary search|log2|logarithm|doubl"]

[[points]]
say = "It assumes that once the bug appears, every later commit has it too"
words = ["every later|all later|after it|stays|from then on|one switch|changes once|only once"]

[[points]]
say = "It needs a reliable test and small commits that run"
words = ["reliable|flaky|same result|repeatable|small commits|script"]

[why]
reason = "When nobody knows which change caused a bug, people read code for hours, although the history can answer by itself."
satisfies = "It shows a use of the saved history beyond undoing: every old snapshot is an experiment you can still run."
adds = "You can turn 'it worked last month' into one guilty commit, and know when that result cannot be trusted."
importance = "Without it, small commits that each run look like tidiness, and their biggest practical payoff stays hidden."
+++

The price page worked last month and is wrong today. There are about 1,000 commits in between, by several people. Nothing in the error tells you where to look.

Do you have to read all of them? What does Git have that makes this quick?

<!-- answer -->

**Short answer:** test the commit in the **middle**. If it works, the break came later; if it fails, it came at that commit or earlier. Either way, half of the suspects are gone after one test. Halving 1,000 again and again takes about 10 tests to reach one commit. The command that does this is `git bisect`.

## Start from the problem

You could read the code and look for the mistake. That works if you have an idea where it is. With 1,000 changes and no idea, it can take days.

You could read the list of commit messages. But nobody writes "break the price page". The guilty commit probably says "clean up settings".

Notice what you do have. Every commit is a complete snapshot, so each old version can be brought back and **run**. The question "is the bug here?" can be asked of any moment in the past, and it does not require understanding the code.

Testing from the newest commit backwards would find it, but might need hundreds of tests. Now look at the shape of the answers:

```text
good good good good good BAD BAD BAD BAD
                         ^ the commit you want
```

There is one place where good turns to bad. Finding the switch in an ordered row is exactly what **binary search** does.

## Follow a real search

I made a repository with 100 commits. Commit 68 changes a rate from `0.2` to `0.02`; the others are harmless. Commit 1 is known to be good and commit 100 to be bad, so the suspects are 2 to 100.

| Test | Git picks | Result | Suspects left |
|---|---|---|---|
| 1 | 50 | good | 51 to 100 (50 commits) |
| 2 | 75 | bad | 51 to 75 (25) |
| 3 | 62 | good | 63 to 75 (13) |
| 4 | 68 | bad | 63 to 68 (6) |
| 5 | 65 | good | 66 to 68 (3) |
| 6 | 67 | good | 68 (1) |

After six tests, Git printed the hash followed by `is the first bad commit`, with the message "change 68". The change was one line, and with that in front of you, the cause is usually easy to see.

Test 4 landed on the guilty commit itself, but the search had to go on. "68 is bad" does not prove that 67 was good.

Twice as many commits need only one more test.

## How you use it

```bash
git bisect start
git bisect bad                 # the commit I am on is broken
git bisect good <old commit>   # this one worked
# Git checks out the middle: try it, then say "good" or "bad"
git bisect reset               # go back to where you started
```

If a script can decide, `git bisect run ./test.sh` does everything alone. The script ends with exit code 0 for good and 1 for bad. An **exit code** is the number a program returns when it finishes.

## When it gives the wrong answer

- **The bug comes and goes.** The method assumes one switch: once the bug is there, every later commit has it. If it was fixed and broken again, you find one of the breaks, perhaps not the one you want.
- **The test is not reliable.** If it fails only sometimes, one wrong "good" sends the search into the wrong half, and it never comes back. Repeat a shaky test several times at each step.
- **A commit cannot be tested**, because it does not even start. Say `git bisect skip`, and Git tries one nearby. With many of these, it can only name a group of suspects.
- **The cause is outside the code**, such as a changed setting on the server. Then the old "good" commit fails too. Check that first.

The result is also only as useful as the commit is small. If the guilty commit changes 3,000 lines, you still have a long search ahead. This is the practical reason for small commits that each run.

## A common mistake

Thinking that bisect finds the bug in the code. It finds the commit where your **test** changed its answer. Sometimes that commit is innocent: it only started using a function that had been wrong for a year.

## Say it in one breath

"I give Git one commit that worked and one that is broken. It checks out the middle one, I test it, and half of the suspects are gone. That is a binary search, so 1,000 commits need about 10 tests. It relies on a reliable test, and on the bug staying in every later commit once it appears."
