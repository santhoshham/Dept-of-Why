+++
title = "Why do search trees need balancing?"
difficulty = "medium"
important = false
tags = ["trees", "binary-search-tree", "complexity"]
author = "santhosh"

[[points]]
say = "Search cost depends on the height of the tree, because each step goes down one level"
words = ["height|depth|level|tall|deep"]

[[points]]
say = "Adding keys in sorted order makes every node go to the same side, like a linked list"
words = ["linked list|one side|same side|straight line|chain|always right"]

[[points]]
say = "Then search becomes O(n) instead of O(log n)"
words = ["o n|linear|every node|all the nodes|log n"]

[[points]]
say = "A rotation rearranges a few links to lower the height and keeps the left-to-right order"
words = ["rotat"]

[[points]]
say = "Red-black and AVL trees do this automatically after inserts and deletes"
words = ["red black|avl|b tree|self balanc|automatic"]

[why]
reason = "People learn that search trees are fast, then meet sorted input, where the same tree is as slow as a list."
satisfies = "It shows that the speed of a structure depends on its shape, and that a good shape must be actively maintained."
adds = "You can predict the shape a tree will take from the insert order, and explain how one rotation repairs it."
importance = "Without it, \"a search tree is O(log n)\" would stay a half-truth, and the red-black tree inside `TreeMap` would seem pointless."
+++

A binary search tree is supposed to find a key among a million in about 20 steps. You insert the keys 1, 2, 3 and so on up to a million, in order, and searching becomes terribly slow.

What went wrong, and how do real libraries avoid it?

<!-- answer -->

**Short answer:** the speed of a search tree depends on its **height**, not on how many keys it has. Sorted input makes a plain tree grow in one direction until it is really a linked list. A balanced tree rearranges itself after changes to stay short, so search stays O(log n).

## Start from the problem

A sorted array can be searched in about 20 steps for a million keys, because each look rules out half of what is left. But adding a key means shifting everything after it. A linked list is the opposite: adding is easy, but there is no way to jump to the middle.

A search tree tries to give you both. Each node splits the remaining keys into a smaller side and a larger side, and adding a key only attaches one new node. But look at the hidden assumption: each step halves the work only if the two sides are **about the same size**. A plain tree does nothing to make that true. It takes whatever shape the insert order gives it.

- **Shuffle the keys first?** That helps, but in most programs keys arrive over time.
- **Rebuild the whole tree after each insert?** That costs O(n) every time.

So we need a small, local repair that can be done during an insert.

## How the search works

In a **binary search tree**, smaller keys go to the left of a node and larger keys go to the right. To find a key, start at the top (the **root**) and go left or right at each node. Every step moves down one level, so the worst case is the number of levels.

## The same seven keys, two shapes

Insert 4, 2, 6, 1, 3, 5, 7:

```text
        4
      /   \
     2     6
    / \   / \
   1   3 5   7          3 levels
```

Insert 1, 2, 3, 4, 5, 6, 7:

```text
1
 \
  2
   \
    3
     \
      ... 7             7 levels
```

In the second case each new key is larger than everything so far, so it always goes to the right. The tree is a linked list with extra steps. Finding 7 means visiting every node.

I built trees of 1,000 keys to compare the number of levels:

| Insert order | Levels |
|---|---|
| Best possible shape | 10 |
| One random order | 20 |
| Sorted order | 1,000 |

Random order is not bad. The trouble is that real data is very often sorted: ids, dates, names from another list.

## The repair: a rotation

A **rotation** lifts one node up and pushes its parent down. Take keys 1, 2, 3 in a line:

```text
1                          2
 \                        / \
  2        ->            1   3
   \
    3

3 levels                 2 levels
```

The left-to-right order is still 1, 2, 3, so searching works exactly as before. Only a few links change, so a rotation is O(1).

## When does the tree rotate?

Self-balancing trees keep a little extra information in each node and check it after every insert and delete:

- **AVL tree:** the heights of the left and right sides of any node may differ by at most 1. Very short trees, a bit more work on changes.
- **Red-black tree:** each node is coloured red or black, and the colour rules guarantee that the longest path is at most twice the shortest. Slightly taller, fewer rotations. Java's `TreeMap` uses it, and so do the usual versions of `std::map` in C++.

**B-trees** use the same idea with many keys per node. Databases use them on disk, and Rust uses one for `BTreeMap`.

## Why not just use a hash map?

If you only need "is this key here?", use a hash map. A tree keeps its keys **in order**, so it can also answer "give me everything from 10 to 20" or "what is the next larger key?".

## A common mistake

Saying "a binary search tree is O(log n)". Only a **balanced** one is. A plain tree is O(log n) on average for random input and O(n) in the worst case.

## Say it in one breath

"Search in a tree costs its height. If keys arrive sorted, a plain search tree puts everything on one side and becomes a linked list, so search is O(n). Balanced trees such as red-black or AVL use rotations after inserts and deletes to keep the height around log n."
