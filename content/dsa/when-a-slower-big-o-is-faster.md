+++
title = "Can an O(n²) algorithm be faster than an O(n log n) one?"
difficulty = "medium"
important = false
tags = ["complexity", "sorting", "fundamentals"]
author = "santhosh"

[[points]]
say = "Yes, for small inputs"
words = ["small|few|short|tiny"]

[[points]]
say = "Big O describes how the work grows; it does not give the actual time"
words = ["grow|scale"]

[[points]]
say = "Big O hides constant factors, such as extra memory, function calls or slow memory access"
words = ["constant|overhead|hidden|hides|ignores"]

[[points]]
say = "Real sorts use insertion sort for small pieces and a faster-growing method for the rest"
words = ["insertion"]

[[points]]
say = "Past some size, the better Big O always wins"
words = ["large|big input|bigger|eventually|crossover|past some|million"]

[why]
reason = "Many learners treat Big O as a speed ranking, and real sorting libraries plainly do not follow that ranking."
satisfies = "It sets the limits of the main tool of this topic: what Big O measures and what it leaves out on purpose."
adds = "You can decide when to trust Big O and when to measure, and explain why libraries combine two algorithms."
importance = "Without it, a reader would replace simple loops over ten items with slower, more complicated \"better\" code."
+++

You learned that O(n log n) is better than O(n²). Yet the sort function in Java and Python switches to insertion sort, an O(n²) algorithm, for short stretches of data.

Did the library authors make a mistake? What does Big O really tell you?

<!-- answer -->

**Short answer:** yes, it can be faster, when the input is small. Big O tells you how the work **grows** as the input gets bigger. It leaves out how much each step costs. A simple O(n²) algorithm with cheap steps can beat a complicated O(n log n) one until the input becomes large enough.

## Start from the problem

You want to know which of two algorithms is faster **before** building your program around one. The obvious way is to time both. But the result belongs to one computer, one language and one input size. A time for 1,000 items on your laptop says little about a million items on a server.

You could count the exact steps instead. Then you have to agree on what a step is, and the formula becomes long and still depends on details of the code.

**Big O** solves this by throwing details away. It keeps only one fact: how the work grows when the input grows. That fact is the same on every machine, which is what makes it useful.

But the details did not disappear from the real program. With a million items, growth decides everything. With ten items there is hardly any growth, and the details that were thrown away decide the winner.

## What Big O leaves out

Say algorithm A needs 100 × n steps and algorithm B needs n × n steps. In Big O, A is O(n) and B is O(n²). The 100 is dropped, because it does not change how the work grows.

| n | A: 100 × n | B: n × n | Fewer steps |
|---|---|---|---|
| 10 | 1,000 | 100 | B, by 10 times |
| 50 | 5,000 | 2,500 | B, by 2 times |
| 100 | 10,000 | 10,000 | equal |
| 1,000 | 100,000 | 1,000,000 | A, by 10 times |
| 1,000,000 | 100,000,000 | 1,000,000,000,000 | A, by 10,000 times |

There is a **crossover point**, here at n = 100. Below it, the "worse" algorithm wins. Above it, the better Big O wins, and by more and more.

## Where the hidden cost comes from

Compare two sorts on a short array:

- **Merge sort**, O(n log n): splits the array, calls itself, copies items into extra memory and merges them back. There is a lot of bookkeeping even for 5 items.
- **Insertion sort**, O(n²): takes the next item and slides it left into its place. It is one tiny loop, needs no extra memory, and touches only neighbouring items, which the CPU reads very quickly.

For a handful of items, the bookkeeping costs more than the sorting.

Insertion sort has another advantage: on data that is **almost sorted**, each item moves only a little, so it takes close to n steps.

## What real libraries do

They combine both:

- **Python** and Java's sort for objects use **Timsort**. It is a merge sort that uses insertion sort to build short sorted pieces first.
- **Java's sort for primitive arrays** such as `int[]` is based on quicksort and also switches to insertion sort for small pieces.

The large structure gets the good growth, and the small pieces get the cheap steps. This is called a **hybrid** algorithm.

## Other things Big O does not tell you

- **Worst or average?** Quicksort is O(n²) in the worst case and O(n log n) on average, and it is widely used.
- **Memory access.** Walking an array and walking a linked list are both O(n), but the array is often many times faster, because its items are next to each other in memory.

## So is Big O useless?

No. It is the best tool for the question "what happens when we have a hundred times more data?" With an O(n²) algorithm, 100 times more data means 10,000 times more work. No fast computer saves you from that.

A good rule: use Big O to choose between approaches for large data, and **measure** when the data is small or the Big O is the same.

## A common mistake

Replacing a simple loop over 10 items with a clever data structure "because it is O(1)". Calculating a hash can cost more than comparing a few items. The simple version may be faster, and it is easier to read.

## Say it in one breath

"Yes, for small inputs. Big O describes how work grows and hides constant factors, like the overhead of recursion and copying. So insertion sort beats merge sort on a few items, and real libraries use it for small pieces. Once the input is large, the better Big O always wins."
