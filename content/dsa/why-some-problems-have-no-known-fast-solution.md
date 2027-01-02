+++
title = "Why can a computer check some answers in a moment but need centuries to find them?"
difficulty = "hard"
important = false
tags = ["p-vs-np", "np-complete", "complexity", "fundamentals"]
author = "santhosh"

[[points]]
say = "Checking a given answer is quick, but finding one may mean trying a huge number of combinations"
words = ["check|verify", "combination|try|trying|possibilit|options"]

[[points]]
say = "Each extra item doubles the number of combinations"
words = ["double|doubling|2 n|exponential|two to the"]

[[points]]
say = "A faster computer hardly helps: 1,000 times the speed allows only about 10 more items"
words = ["faster computer|faster machine|1 000 times|thousand times|more speed|hardware"]

[[points]]
say = "P means quick to solve, NP means quick to check; nobody has proved whether they are the same"
words = ["np", "nobody|no one|not proved|not proven|unknown|not known|open question|unsolved"]

[[points]]
say = "In practice you accept a good enough answer, or use what is special about your data"
words = ["good enough|approximat|nearly best|close to the best|not perfect|heuristic|special|small input"]

[why]
reason = "Most lessons show slow code becoming fast, which suggests that every slow problem is waiting for a clever trick."
satisfies = "It marks the limit of the topic: where better structures and algorithms are not known to rescue you."
adds = "You can recognise a task that explodes in size and choose a good enough answer in place of a hopeless search."
importance = "Without it, someone may spend weeks looking for a perfect fast method that nobody in the world has found."
+++

You must load boxes into two vans so that both carry exactly the same weight. A friend shows you a split. You add up two columns and see at once that it is right.

Now find such a split yourself, for 100 boxes. No known method is sure to finish in a reasonable time for all weights. Why is finding so much harder than checking?

<!-- answer -->

**Short answer:** to check a split you add each weight once. To find one, you may have to try the combinations, and each extra box **doubles** their number. Problems with a quick method to solve them are called **P**. Problems whose answers are quick to check are called **NP**. For many important NP problems nobody has found a quick method, and nobody has proved that there is none.

## Start from the problem

Often a slow program can be saved. Sort the data first, remember earlier results, or use a hash table, and hours become seconds. All those tricks find some **order** in the problem that lets you skip work.

So try one here: take the heaviest box first, and always load the lighter van. With boxes of 8, 7, 6, 5 and 4 kg:

| Box | Van 1 total | Van 2 total |
|---|---|---|
| 8 | 8 | 0 |
| 7 | 8 | 7 |
| 6 | 8 | 13 |
| 5 | 13 | 13 |
| 4 | 17 | 13 |

It fails, yet a perfect split exists: 8 + 7 = 15 and 6 + 5 + 4 = 15. The choice that looked best at each step was wrong in the end. To be sure of finding the answer, you seem to need to look at whole combinations.

## How the work explodes

Each box goes into van 1 or van 2. That is 2 choices for one box, 4 for two, 8 for three, and 2^n for n boxes. Suppose a computer tests a billion splits per second:

| Boxes (n) | Checking one split (n additions) | Trying all 2^n splits |
|---|---|---|
| 20 | 20 | 0.001 seconds |
| 30 | 30 | 1.1 seconds |
| 50 | 50 | 13 days |
| 60 | 60 | 37 years |
| 100 | 100 | 40 trillion years |

Buying a computer that is 1,000 times faster changes little. 2^10 is 1,024, so it lets you add about **10 boxes** in the same time. Cleverer methods for this problem do exist, but every known one still explodes for some inputs.

## The names P and NP

"Quick" here means that the work grows like n, n² or some other fixed power of n, called **polynomial** time. Work like 2^n is **exponential**.

- **P**: a quick method to **solve** it is known to exist. Sorting and finding the shortest route between two places are examples.
- **NP**: when the answer is yes, there is a proof that is quick to **check**, such as the finished split.

Every problem in P is also in NP: if you can solve it quickly, you can check it quickly. The open question is whether the two are really the same. Most experts believe they are not, but there is no proof.

## Why people think there is no trick

Splitting boxes, many timetable problems, and visiting many cities within a limited distance look unrelated. But each can be **translated** into the others, quickly. They belong to a group called **NP-complete**. A quick method for one would give a quick method for every problem in NP.

People have tried for more than fifty years, from many directions, and nobody has found one. That is not a proof, but it is a good reason not to plan your project around finding it by Friday.

## What engineers do then

1. **Accept a good answer.** Vans with 17 and 13 kg may be fine. A method that is quick and close to the best is often all you need.
2. **Use what is special.** If the weights are small whole numbers, remembering the reachable totals solves the vans problem quickly. "Hard" is about the worst inputs, and yours may be easier.
3. **Keep the input small.** Trying everything is fine for 20 boxes.
4. **Use a solver.** Tools built for these problems skip huge numbers of useless combinations. They often work well, without a promise.

## A common wrong answer

"NP means not polynomial." It stands for **nondeterministic polynomial**, and in practice it means "quick to check". Easy problems are inside NP too. The group that is believed to be slow is NP-complete.

## Say it in one breath

"For some problems I can check an answer quickly, but finding it seems to need trying the combinations, and each extra item doubles them, so a faster computer hardly helps. P is quick to solve and NP is quick to check, and nobody has proved whether they are the same. In practice I accept a good enough answer or use something special in my data."
