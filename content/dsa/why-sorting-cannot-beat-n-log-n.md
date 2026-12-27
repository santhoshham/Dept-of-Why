+++
title = "Why can no comparison sort be faster than O(n log n)?"
difficulty = "hard"
important = false
tags = ["sorting", "complexity"]
author = "santhosh"

[[points]]
say = "n items can be arranged in n! (n factorial) different orders, and the sort must tell them all apart"
words = ["factorial|n possible orders|possible orders|permutation|arrangements|different orders"]

[[points]]
say = "One comparison has only two results, so it can at best halve the remaining possibilities"
words = ["half|halve|halv|two results|two outcomes|yes or no|one bit"]

[[points]]
say = "So at least log2(n!) comparisons are needed, which grows like n log n"
words = ["log"]

[[points]]
say = "Counting sort and radix sort avoid the limit because they do not compare items"
words = ["counting|radix|bucket", "not compar|without compar|do not compar|don t compar|never compar|instead of compar|no compar"]

[why]
reason = "Learners are told that good sorts take O(n log n), but not whether a better one is still waiting to be found."
satisfies = "It introduces a new kind of reasoning: proving a limit for all algorithms, including those nobody has written yet."
adds = "You can rebuild the proof from yes-or-no questions, and spot when extra knowledge about the data lets you go faster."
importance = "Every other question explains how fast something is; this is the only one that shows how fast anything could ever be."
+++

Merge sort and heapsort both take O(n log n). People have worked on sorting for more than seventy years, and no sort that works by comparing items has done better in the worst case.

Is that because nobody has been clever enough, or is it really impossible?

<!-- answer -->

**Short answer:** it is impossible, and the proof is short. Sorting means finding out which of all possible orders you were given. Each comparison answers one yes-or-no question, so it can at best cut the possibilities in half. There are so many possible orders that you need about n log n questions.

## Start from the problem

A sort has to look at every item at least once, so it needs at least about n steps. The best known comparison sorts take about n log n. For a million items that is roughly 20 times more. Is there a faster sort in that gap?

Testing sorts one by one cannot answer this. There is no end to the number of possible algorithms, and most have never been written.

So look for something they all have in common. A **comparison sort** may do anything it likes, but it learns about its input in only one way: by asking "is this item smaller than that one?". However clever the code is, each answer is only yes or no.

That gives us something to count. How much does a sort need to find out, and how much can one answer tell it?

## Think of it as a guessing game

I think of a number from 1 to 8 and you may ask yes-or-no questions. Each good question halves what is left: 8, 4, 2, 1. You need 3 questions, because 2 × 2 × 2 = 8. In general, telling `X` possibilities apart needs at least log2(X) questions. (log2 means "how many times can I halve this until 1 is left?")

A sort plays the same game. The hidden thing is the order of the input, and each comparison is one question.

## Try it with three items

Three items a, b, c can come in 3 × 2 × 1 = 6 orders. Ask whether a < b, and 3 of the 6 remain:

```text
                       a < b ?
                yes /          \ no
              b < c ?          a < c ?
           yes /  \ no       yes /  \ no
          a b c   a < c ?   b a c   b < c ?
                 /    \            /    \
             a c b   c a b     b c a   c b a
```

Each order needs its own end point, because each one needs a different rearrangement. This tree has 6 end points, and the longest path has 3 questions. With only 2 questions there would be at most 4 end points, which is too few for 6 orders. So 3 comparisons are necessary in the worst case.

## Now for n items

The number of orders of `n` items is **n factorial**, written n! and equal to n × (n - 1) × ... × 1. So any comparison sort needs at least log2(n!) comparisons in the worst case:

| n | At least log2(n!) comparisons | n × log2(n), for comparison |
|---|---|---|
| 3 | 3 | 5 |
| 10 | 22 | 33 |
| 1,000 | 8,530 | 9,966 |
| 1,000,000 | 18,488,885 | 19,931,569 |

The two columns grow together. Here is a quick way to see why: in n!, the larger half of the factors are each at least n / 2. So n! is at least (n / 2) multiplied by itself n / 2 times, and its log is at least (n / 2) × log2(n / 2). That is n log n up to a constant.

This is called a **lower bound**. It covers every comparison sort, including ones not invented yet. Merge sort and heapsort reach it, so they are as good as possible, apart from constant factors.

## How some sorts get around it

The proof has one condition: the sort only learns about items by **comparing** them. If you know more about the data, you can do something else:

- **Counting sort** counts how often each value appears, then writes them out. Sorting a million ages from 0 to 120 needs 121 counters and two passes: O(n + k), where k is the number of possible values.
- **Radix sort** sorts numbers digit by digit with the same trick.

They do not compare items, so the limit does not apply. They need keys that are whole numbers or can be split into digits or characters, and extra memory.

## A common mistake

Saying "sorting is always O(n log n)". The lower bound is about the **worst case** of **comparison** sorts. An already sorted list can be checked in n - 1 comparisons, and sorts such as Timsort, used by Python, take advantage of that.

## Say it in one breath

"There are n factorial possible orders, and the sort has to tell them apart. A comparison has two outcomes, so it at best halves the possibilities, which means at least log of n factorial comparisons, and that is about n log n. Counting sort and radix sort beat it because they do not compare items."
