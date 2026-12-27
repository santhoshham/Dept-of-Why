+++
title = "How can a computer sort a file that does not fit in its memory?"
difficulty = "medium"
important = false
tags = ["sorting", "merge-sort", "external-sorting", "stable-sort"]
author = "santhosh"

[[points]]
say = "Cut the file into pieces that fit in memory, sort each one and write it back to disk"
words = ["piece|chunk|part|block|run", "fit|memory|small"]

[[points]]
say = "Then merge the sorted pieces into one sorted file"
words = ["merge|merging|combine"]

[[points]]
say = "The smallest remaining item must be at the front of one of the pieces, so only the fronts are compared"
words = ["front|first item|first value|head|start of each|top of each", "smallest|lowest|minimum|next"]

[[points]]
say = "Merging reads every piece from start to end, which is the way disks are fast"
words = ["start to end|in order|sequential|straight|jump|beginning to end"]

[[points]]
say = "If equal items are taken from the earlier piece, they keep their old order: the sort is stable"
words = ["stable|equal|ties"]

[why]
reason = "Every sorting lesson assumes all items are in memory, and real data is often bigger than that."
satisfies = "It shows how an algorithm must change when moving the data costs far more than comparing it."
adds = "You can plan the sorting of a huge file, estimate the pieces and passes, and say what a stable sort keeps."
importance = "Without it, merge sort looks like a quicksort that wastes memory, and its real strength stays hidden."
+++

You have a 100 GB file of orders and a computer with 8 GB of free memory. You need the file sorted by price.

A normal sort loads everything first, and here that is impossible. Yet databases and the `sort` command do this kind of job every day. How?

<!-- answer -->

**Short answer:** cut the file into pieces that fit in memory. Sort each piece and write it back to disk. Then **merge** the sorted pieces by repeatedly taking the smallest item at the front of any piece. Merging needs only a small part of each piece in memory at a time, so the size of the whole file does not matter much. This is called **external sorting**.

## Start from the problem

A sort has to compare items that may be anywhere in the file, and it can only compare what is in memory.

The simplest hope is to let the operating system pretend that memory is bigger, by moving parts to disk and back. That works only for a program that stays in one area for a while. Heapsort, for example, jumps all over the data. Each jump may wait for the disk, which is many times slower than memory.

Sorting one piece at a time is easy: load 8 GB, sort it, write it out. But then you have 13 sorted pieces and not one sorted file, because the smallest item of the last piece may belong at the very start.

So the real question is: how do you join sorted pieces **without** loading them again?

## The idea that makes it work

In a sorted piece, the smallest item is at the front. So the smallest item of **all** the pieces must be one of the fronts. You never need to look deeper.

Take that item, write it to the result, and the next one in its piece becomes the new front. Then ask again. This is the merge step of **merge sort**, a sort built from exactly this idea: joining two sorted lists into one is easy.

## Follow twelve numbers

Say memory can hold only 4 numbers. The file is `41 7 88 23 15 62 3 90 54 19 71 8`.

First, sort it in three pieces:

| Piece | Read | Written back |
|---|---|---|
| 1 | 41 7 88 23 | 7 23 41 88 |
| 2 | 15 62 3 90 | 3 15 62 90 |
| 3 | 54 19 71 8 | 8 19 54 71 |

Then merge. Only three numbers are being compared at any moment:

| Front of 1 | Front of 2 | Front of 3 | Written to the result |
|---|---|---|---|
| 7 | 3 | 8 | 3 |
| 7 | 15 | 8 | 7 |
| 23 | 15 | 8 | 8 |
| 23 | 15 | 19 | 15 |
| 23 | 62 | 19 | 19 |
| 23 | 62 | 54 | 23 |

It continues in the same way with 41, 54, 62, 71, 88 and 90.

Every piece is read from start to end, with no jumping. That suits a disk, which is fastest when it reads straight ahead. A real program also loads a few megabytes of each piece at once, because asking the disk for one number at a time would be terribly slow.

## What it costs

For the 100 GB file, the 13 pieces share the memory during the merge, about 600 MB each. Everything is read twice and written twice, and the disk needs about 100 GB of extra space for the pieces.

With thousands of pieces, each share of memory becomes too small to be useful. Then you merge groups of pieces first, and merge the results in another pass.

When the data does fit in memory, this is not needed. Quicksort then often wins, because it needs almost no extra space.

## A free gift: equal items keep their order

Suppose the orders were already in order of date, and two of them cost 20. Which should come first? If a tie always takes the item from the **earlier** piece, the older order stays first. A sort that keeps the order of equal items is called **stable**. The sorting inside each piece must be stable as well.

This matters when you sort twice. Sort by date, then with a stable sort by price, and orders with the same price are still in date order. With an unstable sort, the first sort may be lost.

## A common wrong answer

"Sort each piece, then put the pieces one after another." That is right only if every item in piece 1 is smaller than every item in piece 2. In the example it would put 88 before 3.

## Say it in one breath

"I cut the file into pieces that fit in memory, sort each one and write it to disk. Then I merge them: the smallest remaining item is always at the front of some piece, so I compare only the fronts. Each piece is read from start to end, which disks are good at. If ties go to the earlier piece, equal items keep their order, so the sort is stable."
