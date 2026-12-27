+++
title = "How does a hash table find a key without searching through everything?"
difficulty = "medium"
important = true
tags = ["hash-map", "hashing", "complexity"]
author = "santhosh"

[[points]]
say = "A hash function turns the key into a number"
words = ["hash function|hashes|hash code|number from the key|into a number"]

[[points]]
say = "That number picks a slot (bucket) in an array, so the table jumps straight there"
words = ["bucket|slot|index|position", "array|modulo|remainder|jump|directly|straight"]

[[points]]
say = "Two keys can land in the same slot: a collision"
words = ["collision|collide|same slot|same bucket|same index"]

[[points]]
say = "The key itself is stored too and compared, to be sure it is the right one"
words = ["compar|equal|check the key|stored key|real key"]

[[points]]
say = "The table grows when it gets too full, to keep the slots short"
words = ["resiz|grow|load factor|too full|rehash|bigger"]

[why]
reason = "Finding one item among a million without searching looks like magic until you see that the position is calculated."
satisfies = "It covers the central trick behind maps, sets and dictionaries in every language: turning a key into an array index."
adds = "You can follow a lookup by hand, including a collision, and say when the usual O(1) stops being true."
importance = "The questions on changed keys, Bloom filters and tries all build on this idea and would hang in the air without it."
+++

A phone book has a million names. Checking them one by one takes up to a million steps. A hash table finds a name in about one step, whatever the size.

How does it know where to look, and what goes wrong if two names want the same place?

<!-- answer -->

**Short answer:** it calculates where the key should be. A **hash function** turns the key into a number, and that number picks a slot in an array. To look the key up later, the table repeats the same calculation and jumps straight to the slot. If several keys share a slot, it compares the few keys there.

## Start from the problem

- **An unordered list** has to be searched from the start: up to a million checks.
- **A sorted list** needs only about 20 checks, because you can halve it again and again. But adding a name means shifting all the names after it.
- **An array** is the only one that can jump: give it an index and it goes straight there. But an index is a number, and our key is a name.

So could every possible name have its own numbered slot? There are 26 to the power of 10 possible names of just 10 letters, about 141 trillion. Almost all of those slots would stay empty.

We need the jump of an array with only about as many slots as there are real names. That means squeezing a huge range of possible keys into a small range of numbers. A **hash function** does this. The price is that two keys can sometimes be squeezed into the same number, and the rest of the design deals with that.

## Turn the key into an index

A hash function always gives the same number for the same key. That is why the calculation can be repeated later.

Here is a toy hash function: add up the character codes of the letters. Then take the remainder after dividing by the number of slots, 8, so the result is always from 0 to 7.

| Key | Sum of codes | Sum % 8 | Slot |
|---|---|---|---|
| `"dog"` | 314 | 2 | 2 |
| `"cow"` | 329 | 1 | 1 |
| `"cat"` | 312 | 0 | 0 |
| `"act"` | 312 | 0 | 0 |

To find `"dog"`, calculate 314 % 8 = 2 and look in slot 2. The table never looks at the other keys.

## Two keys, one slot

`"cat"` and `"act"` have the same letters, so they get the same sum and the same slot. This is a **collision**. Real hash functions mix the bits far better than this toy, but collisions can never be ruled out: there are more possible keys than slots.

There are two common ways to handle them:

- **Chaining:** each slot holds a small list of all the entries that landed there. Java's `HashMap` does this.
- **Open addressing:** if the slot is taken, try other slots in a fixed order until one is free. Python's `dict` and Rust's `HashMap` do this.

## Why the key is stored too

With chaining, slot 0 now holds two entries:

```text
slot 0 -> ("cat", 5) -> ("act", 9)
slot 1 -> ("cow", 3)
slot 2 -> ("dog", 7)
```

Look up `"act"`: go to slot 0, compare with `"cat"` (not equal), compare with `"act"` (equal), return 9. The hash only says **where to look**. Comparing the real key says **whether this is the one**.

## Keeping it fast

If 1,000 keys sit in 8 slots, each slot holds about 125 entries and you are searching again. So the table watches its **load factor**: the number of entries divided by the number of slots. When it passes a limit, the table makes a bigger array and places every key again, because the remainder changes when the number of slots changes.

Java's `HashMap` grows at a load factor of 0.75 by default.

## When does it become slow?

If many keys land in the same slot, a lookup becomes O(n). That happens with a bad hash function, or when an attacker sends keys chosen to collide. Python (for strings) and Rust mix a random secret into the hash for this reason, and Java turns a very long chain into a balanced tree.

So the accurate statement is: O(1) **on average**, O(n) in the worst case.

## A common mistake

Saying "every key has its own unique hash". It does not. Equal keys must have equal hashes, but different keys may share one.

## Say it in one breath

"A hash function turns the key into a number, and that number picks a slot in an array, so the table jumps straight there. Two keys can collide in the same slot, so it stores the keys and compares them. When the table gets too full it resizes, which keeps lookups O(1) on average."
