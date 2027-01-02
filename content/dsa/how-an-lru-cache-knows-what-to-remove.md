+++
title = "How can a full cache find its least recently used item without searching for it?"
difficulty = "medium"
important = false
tags = ["lru-cache", "hash-map", "linked-list", "caching"]
author = "santhosh"

[[points]]
say = "A hash map alone finds a key quickly, but it does not know which item was used longest ago"
words = ["hash map|hash table|dictionary|map"]

[[points]]
say = "A linked list keeps the items in order of use, so the oldest one is always at the end"
words = ["linked list|list", "order"]

[[points]]
say = "The map points at the item's place in the list, so the list is never searched"
words = ["points at|points to|point to|pointer to|stores the node|holds the node|place in the list|position in the list|reference to"]

[[points]]
say = "Each use moves the item to the front by changing a few links, however big the cache is"
words = ["front|head|start of the list", "move|moving|unlink"]

[[points]]
say = "It is only a guess about the future: a scan of many one-time items can push out the useful ones"
words = ["guess|predict|scan|loop|one time|only once"]

[why]
reason = "The words 'least recently used' hide a hard part: the order changes on every single read, so keeping it must cost almost nothing."
satisfies = "It shows how two structures, each weak alone, are joined so that each covers what the other cannot do."
adds = "You can work out which structures to combine from the list of actions that must be fast, for a cache or anything similar."
importance = "Without it, the topic explains hash maps and linked lists separately and never shows why real programs hold one inside the other."
+++

A cache keeps copies of 1,000 images in fast memory. It is full, and a new image arrives. A common rule is to throw out the one that nobody has used for the longest time.

Every view changes which one that is. How can the cache know the answer at once, without checking all 1,000?

<!-- answer -->

**Short answer:** it never has to find the oldest item, because it keeps the items in order of use all the time. A **linked list** holds that order, and a **hash map** points at each item's place in the list. Using an item moves it to the front with a few link changes. The oldest item is then always the last one.

## Start from the problem

A cache is small on purpose, so it must keep choosing what to drop. Dropping an item is called **eviction**. The best choice is the item that will not be needed for the longest time, but nobody can see the future. So we use the past as a hint: what was used lately will probably be used again. The item to drop is the **least recently used** one, or LRU.

Now two things must be fast: finding an item by its key, and finding the oldest one.

- **A hash map** finds a key at once, but it says nothing about age.
- **A hash map with a time written on each item** knows the ages, but must compare all of them at every eviction.
- **An array in order of use** has the oldest at the end, but moving an item to the front shifts the others.
- **A linked list in order of use** can move an item cheaply, but finding it first means walking the list.

Look at the last one again. Its only weakness is finding an item, and that is exactly what a hash map is good at. So use both.

## How the two work together

Each item lives in a **node**, a small record. A node holds the key, the value and two links: to the node before it and to the node after it. This is a **doubly linked list**.

The hash map does not store the value. It stores a pointer to the **node**. From a key you reach the middle of the list in one step.

To move a node to the front, you join its two neighbours to each other, then put the node before the old first one. That is a handful of link changes, whether the list has 3 nodes or 3 million. This is why the node needs a link in both directions: without the backward one, you would have to walk the list to find the neighbour before it.

## Follow a cache with three places

The front of the list is on the left.

| Action | List afterwards | What happened |
|---|---|---|
| Add A | A | There was room |
| Add B | B, A | There was room |
| Add C | C, B, A | Now it is full |
| Read A | A, C, B | The map finds A's node, which moves to the front |
| Add D | D, A, C | B was last, so it is removed |

A was added first, but it survived because it was read. When B leaves the list, it must leave the map as well. That is why a node stores its own key: the cache looks at the last node, reads "B" there, and knows which map entry to delete.

Nothing in this table needed a search. Each action is O(1) on average: its cost does not grow with the cache.

## What it costs, and when it guesses wrong

- **More memory.** Every item needs two links besides its map entry.
- **A read is also a write.** Each read changes the list, so threads that share the cache must take turns. For this reason many systems only approximate LRU. Redis, for example, looks at a few random keys and evicts the oldest of those.
- **The hint can be wrong.** Read A, B, C, D again and again with only three places. Each item is thrown out just before it is needed, so there is not one hit. In the same way, one scan over many items that are read only once can push out everything useful.

## A common wrong answer

"Remove the item that was added first." That is a different rule, called FIFO (first in, first out). It would have dropped A above, although A had just been read. LRU goes by the last **use**, not by the arrival.

## Say it in one breath

"A hash map finds a key fast but knows no order, and a linked list keeps order but is slow to search. So the map points to each item's node in the list. Every use moves that node to the front, and the last node is the one to evict. It is a guess about the future, so a big scan can still spoil the cache."
