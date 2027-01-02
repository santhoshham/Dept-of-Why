+++
title = "Visiting every element is O(n) for both, so why is an array much faster than a linked list?"
difficulty = "medium"
important = false
tags = ["arrays", "linked-list", "memory", "cpu-cache"]
author = "santhosh"

[[points]]
say = "Main memory is slow, so the CPU keeps recently used data in a small fast cache"
words = ["cache"]

[[points]]
say = "Memory is loaded in whole cache lines, so reading one array element brings its neighbours too"
words = ["cache line|neighbo|whole line|block|chunk|nearby|next element"]

[[points]]
say = "List nodes can be scattered, so each step may wait for main memory"
words = ["scatter|spread|anywhere|random place|different place|all over", "wait|miss|slow|main memory|ram"]

[[points]]
say = "In a list the CPU must read a node before it knows where the next one is; in an array it can fetch ahead"
words = ["ahead|prefetch|predict|guess|before it knows|next address|pointer"]

[why]
reason = "Two loops with the same Big O can differ hundreds of times in speed, and step counting alone cannot explain it."
satisfies = "It brings the hardware into the picture: where data sits in memory is part of how good a structure is."
adds = "You can predict which of two O(n) loops is faster by asking whether the next item is nearby and easy to guess."
importance = "Without it, a linked list looks like a free improvement over an array, which is one of the most common wrong choices."
+++

You add up ten million numbers stored in an array, then the same numbers stored in a linked list. Both loops do ten million steps, so both are O(n).

In practice the list can be hundreds of times slower. Why?

<!-- answer -->

**Short answer:** Big O counts steps, but not how long each step takes. Array elements sit next to each other, so the CPU loads many at once and fetches the next ones early. Linked list nodes can be scattered around memory, so the CPU may have to wait for slow main memory at every step.

## Start from the problem

A CPU can add two numbers in well under a nanosecond. Fetching a value from main memory (RAM) takes around a hundred nanoseconds. If every step waited for memory, the CPU would do nothing most of the time.

Why not make all memory fast? The fastest kind takes much more space and money per byte, and the bigger a memory is, the longer it takes to reach a place in it. So there is only room for a small amount of fast memory next to the CPU. It is called the **cache**, and it holds copies of recently used data.

A small cache helps only if it holds what the program needs next. The hardware has to guess, and its guess is simple: a program that reads one address will probably read the **neighbouring** addresses soon. So memory moves in fixed blocks called **cache lines**: 64 bytes on most PCs, 128 bytes on Apple Silicon. Finding data in the cache is a **hit**. Having to go to main memory is a **miss**.

An array fits that guess perfectly. A linked list may not fit it at all.

## Follow both loops

Take 8-byte numbers and 64-byte cache lines, so one line holds 8 numbers.

| Step | Array | Scattered linked list |
|---|---|---|
| Read item 1 | Miss: loads items 1 to 8 | Miss: loads node 1 and unrelated data near it |
| Read item 2 | Hit | Miss: node 2 is somewhere else |
| Read items 3 to 8 | Hits | Up to 6 more misses |
| Read item 9 | Often already loaded | Miss |

There are two reasons the array wins:

1. **Neighbours come for free.** One slow trip to memory delivers 8 numbers.
2. **The CPU can work ahead.** It notices you are walking straight through memory and loads the next lines before you ask. This is called **prefetching**. In a linked list, the address of node 3 is written inside node 2, so the CPU cannot start fetching node 3 until node 2 has arrived.

## A real measurement

I summed 10 million 8-byte numbers in Rust on an Apple Silicon Mac, with the list nodes linked in random order:

| Structure | Time |
|---|---|
| Array | about 1.2 ms |
| Linked list, nodes in random order | about 920 ms |

This is close to the worst case for the list. The compiler also made the array loop add several numbers per instruction, which it cannot do for the list. If the nodes happen to sit in order in memory, the gap is much smaller. Your numbers will differ, but the direction will not.

The list also uses more memory: every node stores at least one extra pointer (8 bytes on a 64-bit machine), so fewer useful values fit in each cache line.

## So when is a linked list useful?

When you already hold a pointer to a node and want to insert or remove there without moving anything else. That is O(1), while an array has to shift elements. Operating system kernels and LRU caches use lists this way.

## A common wrong answer

"Use a linked list when you insert in the middle a lot." You first have to **reach** the middle, and that walk is the slow part shown above. For small and medium sizes, an array that shifts its elements often wins, because shifting neighbours is something CPUs do very quickly.

## Say it in one breath

"Both are O(n), but Big O ignores the cost of each step. An array is contiguous, so one cache line brings several neighbours and the CPU can prefetch ahead. List nodes are scattered, so each step can be a cache miss that waits for main memory, and the CPU can't know the next address until it has read the current node."
