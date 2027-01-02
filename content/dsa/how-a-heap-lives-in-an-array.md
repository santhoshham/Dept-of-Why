+++
title = "How can a heap be a tree when it is stored in a plain array?"
difficulty = "medium"
important = false
tags = ["heap", "arrays", "trees"]
author = "santhosh"

[[points]]
say = "The tree is filled level by level with no gaps, so positions are predictable"
words = ["level|complete|no gaps|left to right|no holes"]

[[points]]
say = "Children of index i are at 2i + 1 and 2i + 2, so no pointers are needed"
words = ["2i|2 i|twice|double|formula|arithmetic|calculat", "child|children|parent"]

[[points]]
say = "In a min-heap every parent is not larger than its children, so the smallest is at index 0"
words = ["parent", "small|minimum|less"]

[[points]]
say = "Adding or removing swaps along one path, so it takes O(log n)"
words = ["log n|logarithm|height|one path"]

[[points]]
say = "A heap is not fully sorted"
words = ["not sorted|not fully sorted|not completely sorted|partly|partial|only the smallest|no order between"]

[why]
reason = "The drawing shows a tree and the code shows an array, and nobody can reason about a heap until the two fit together."
satisfies = "It shows that a fixed shape can replace pointers: when positions are predictable, links can be calculated."
adds = "You can trace a push and a pop on a real array, and see why keeping things partly sorted is cheaper than fully sorted."
importance = "Priority queues, schedulers and Dijkstra's algorithm all rest on this structure, and no other question explains it."
+++

A priority queue always gives you the smallest item first. It is usually built on a heap, and a heap is drawn as a tree. But if you look at the code, there are no nodes and no pointers, only an array.

Where is the tree?

<!-- answer -->

**Short answer:** the tree is in the arithmetic. A heap is always filled level by level from left to right, with no gaps. So the position of every parent and child can be calculated from the index, and storing pointers would be a waste.

## Start from the problem

You need the smallest item again and again, while new items keep arriving.

- **An unsorted array** makes adding easy, but finding the smallest means looking at everything: O(n).
- **A sorted array** has the smallest ready, but every new item has to be put in its place and the others must shift: also O(n).

The unsorted array does too little work and the sorted one too much. You never asked for the full order, only for the smallest. So keep a weaker promise: a tree in which every parent is no larger than its children. The smallest is then at the top, and a change only affects one path between top and bottom.

A normal tree needs pointers to its children, often 16 bytes of them for a 4-byte number. But pointers are needed only because a node could be anywhere. If the tree always had the same shape, you could calculate where each node is.

## The same data, two views

Take this array:

```text
index:  0  1  2  3  4  5
value:  2  5  3  9  6  8
```

Read it level by level and it is this tree:

```text
            2            index 0
         /     \
        5       3        index 1, 2
       / \     /
      9   6   8          index 3, 4, 5
```

For the item at index `i`:

- left child: `2i + 1`
- right child: `2i + 2`
- parent: `(i - 1) / 2`, rounded down

Check it: 5 is at index 1. Its children should be at 3 and 4, and those hold 9 and 6. Correct.

This only works because there are **no gaps**. A tree with missing nodes in the middle would leave holes in the array.

## The heap rule

In a **min-heap**, every parent is less than or equal to its children. Follow that rule up from any item and you end at the root, so the smallest item is always at index 0. Reading it is O(1).

Notice what the rule does **not** say. In the array above, 5 comes before 3. There is no order between siblings. A heap is only partly sorted, and that is why it is cheap to maintain.

## Add an item: push 1

Put it at the end so there is no gap, then swap it upwards while it is smaller than its parent:

| Step | Array | What happened |
|---|---|---|
| 1 | `2 5 3 9 6 8 1` | 1 goes in at index 6; its parent is index 2 (value 3) |
| 2 | `2 5 1 9 6 8 3` | 1 is smaller than 3: swap; the new parent is index 0 (value 2) |
| 3 | `1 5 2 9 6 8 3` | 1 is smaller than 2: swap; it is at the root, stop |

## Remove the smallest: pop

Taking index 0 would leave a hole at the top. So move the **last** item there, then swap it downwards with its smaller child until the rule holds:

| Step | Array | What happened |
|---|---|---|
| 1 | `3 5 2 9 6 8` | 1 is taken out; the last item, 3, moves to the root |
| 2 | `2 5 3 9 6 8` | the smaller child is 2: swap; 3 is now smaller than its child 8, stop |

Each swap moves one level. A tree with no gaps and a million items has only 20 levels, so both operations are O(log n).

## What you give up

The heap answers one question well. It cannot list its items in order without removing them one by one, and it cannot find any item except the smallest quickly. In return it needs no extra memory per item, and its items sit next to each other, which the CPU reads quickly.

## A common mistake

Using a heap to look things up. To find an arbitrary value you may have to check every item, O(n), because the rule only tells you about parents and children. Another mix-up: this heap has nothing to do with "the heap" where programs allocate memory. They only share a name.

## Say it in one breath

"A heap is a complete tree, filled level by level with no gaps, so the children of index i are at 2i plus 1 and 2i plus 2 and no pointers are needed. Every parent is smaller than its children, so the minimum is at index 0. Push and pop swap along one path, which is O(log n), and the array is not fully sorted."
