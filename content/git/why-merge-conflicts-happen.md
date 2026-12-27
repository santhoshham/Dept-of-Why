+++
title = "Why does Git merge some changes by itself and stop with a conflict on others?"
difficulty = "medium"
important = true
tags = ["git", "merging"]
author = "santhosh"

[[points]]
say = "Git compares three versions: yours, theirs and the common ancestor"
words = ["ancestor|base|common commit|original|starting version|three version|three way"]

[[points]]
say = "If only one side changed a part, Git takes that change"
words = ["only one side|one side changed|just one side|only one of|one side"]

[[points]]
say = "If both sides changed the same part differently, that is a conflict"
words = ["both", "same part|same line|same place|differently|conflict"]

[[points]]
say = "Git compares text and does not know what you meant, so a person must decide"
words = ["meant|meaning|intention|understand|intent|text", "person|human|decide|choose"]

[why]
reason = "Conflicts look random or like somebody's mistake, although Git follows one small rule to decide."
satisfies = "It covers what Git compares when it combines two snapshots, which the stored commits make possible."
adds = "You can predict which edits will collide, read the markers with understanding, and still test a clean merge."
importance = "Without it, people solve conflicts by deleting one side, and believe that a merge without conflicts must be correct."
+++

You and a teammate both changed the same file. Git merged two of the edits without a word, but then it stopped: `CONFLICT (content): Merge conflict in p.txt`.

What is the difference between those edits, and why can Git not finish the job?

<!-- answer -->

**Short answer:** Git compares your version and the other version with a third one: the last commit both sides share. If only one side changed a part, Git takes that change. If both sides changed the same part in different ways, there are two answers and nothing in the files says which is right. That is a **conflict**, and Git leaves the decision to you.

## Start from the problem

Two people edited copies of the same file, and you want one file with the work of both.

The simple way is to take the newer file. But then the other person's work is gone.

The next idea is to compare the two files line by line. Suppose yours says `stock = 9` and the other says `stock = 4`. Did you change 4 to 9, or did the teammate change 9 to 4? From two files **you cannot know**. You see that they are different, but not who changed what. A tool that works this way would have to ask you about every single difference.

What is missing is the version from before both edits. If that one said 4, you made the change, the teammate did not touch the line, and 9 is the right answer.

Git has that version. Each commit points to its parent, so Git can walk back from both branches to the last commit they share. It is called the **common ancestor**, or merge base.

## Follow one merge

I made this in a small test repository. All three versions of `p.txt`, line by line:

| Common ancestor | `main` (ours) | `feature` (theirs) | What Git does |
|---|---|---|---|
| `name = Lamp` | `name = Lamp` | `name = Desk lamp` | Only theirs changed: takes `Desk lamp` |
| `colour = white` | `colour = white` | `colour = white` | Nobody changed it: keeps it |
| `stock = 4` | `stock = 9` | `stock = 4` | Only ours changed: takes 9 |
| `weight = 2 kg` | `weight = 2 kg` | `weight = 2 kg` | Nobody changed it: keeps it |
| `price = 100` | `price = 90` | `price = 120` | **Both changed it: conflict** |

This is called a **three-way merge**. Git left this in the file:

```text
name = Desk lamp
colour = white
stock = 9
weight = 2 kg
<<<<<<< HEAD
price = 90
=======
price = 120
>>>>>>> feature
```

Two edits are already done. Only the last line is open: our version is above the `=======`, and theirs is below it.

If both sides had made exactly the **same** change, there would be no conflict, because there would be only one answer.

## Why Git cannot solve the last line

Is the right price 90, 120, or 110? Perhaps one person started a sale, and the other corrected a mistake. The reason is in their heads, not in the file. Git sees lines of text. Any automatic choice would silently throw away somebody's decision, so stopping is the safe thing to do.

To finish, edit the file until it says what you want, remove the three marker lines, then run `git add` and `git commit`. To go back to the state before the merge, run `git merge --abort`.

## Make conflicts easier

- **Show the ancestor too.** With `git config merge.conflictStyle diff3`, the block also contains the old line, `price = 100`. Now you see what each side **changed**, and not only what each side has.
- **Merge often.** The longer two branches live apart, the more likely it is that both touch the same place.
- **Do not mix in reformatting.** Changing the spaces in a whole file touches every line, so it collides with everybody's work. Edits on lines right next to each other can collide too.

## A common mistake

Believing that a merge without conflicts is correct. I tried this: on `main`, the function `price()` was renamed to `get_price()`. On `feature`, a different file started to call `price()`. Git merged both without a conflict, since no file was changed on both sides. The program then crashed with an `ImportError`.

Git only checks whether **text** collides. Whether the result works is for your tests to find out.

## Say it in one breath

"Git compares both versions with their common ancestor. If only one side changed a part, it takes that change, but if both changed the same part differently, there are two answers. Git only sees text and not what we meant, so a person has to decide. And even a clean merge still needs testing."
