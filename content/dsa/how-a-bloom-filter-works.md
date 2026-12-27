+++
title = "How can a Bloom filter say \"definitely not here\" without storing the items?"
difficulty = "hard"
important = false
tags = ["bloom-filter", "hashing", "memory"]
author = "santhosh"

[[points]]
say = "It is a row of bits, and adding an item sets a few bits to 1"
words = ["bit"]

[[points]]
say = "Several hash functions choose which bits belong to an item"
words = ["hash"]

[[points]]
say = "If any of its bits is 0, the item was definitely never added"
words = ["0|zero|not set|unset"]

[[points]]
say = "If all are 1 it is only probably there: other items may have set them (false positive)"
words = ["false positive|probably|maybe|might|other items|by chance"]

[[points]]
say = "It saves memory and avoids slow lookups, such as reading from disk"
words = ["memory|space|disk|slow|small"]

[why]
reason = "It sounds impossible to know what is missing from a set that you never stored, so the idea is worth taking apart."
satisfies = "It shows that a data structure can give up exact answers on purpose to become many times smaller."
adds = "You can tell which of the two answers to trust, and why a rare wrong \"maybe\" is harmless in front of a slow lookup."
importance = "It is the only question here about trading certainty for memory; without it every structure would seem to need exact data."
+++

A sign-up page must check whether a username is taken, among hundreds of millions of names. Asking the database every time is slow. A Bloom filter answers many of these checks from a small piece of memory, although it does not contain a single username.

How can it be certain that a name is **not** there, and why can it never be certain that a name **is** there?

<!-- answer -->

**Short answer:** a Bloom filter is a long row of bits, all starting at 0. Adding an item sets a few bits, chosen by **hash functions**. To check an item, look at its bits. If even one is 0, the item was never added, because adding it would have set that bit. If all are 1, it is **probably** there, but other items may have set those bits.

## Start from the problem

Asking the database for every name means a network trip, and perhaps a disk read, each time. The obvious fix is to keep all the names in memory. But 500 million names of about 12 bytes are already 6 GB, before any structure to search them.

Do we need the names, though? We only ask one yes-or-no question, and the two possible mistakes are not equally bad. Wrongly saying "maybe taken" costs one extra database check. Wrongly saying "free" is a real error.

So give up storing the item and keep only a **mark** that it leaves behind: one bit, at a position calculated from the name. No mark means the name never came by. The weakness is that two names can leave the same mark. Using a few marks per name makes it much less likely that a new name matches on all of them. That is a Bloom filter.

## Build one by hand

Take 12 bits and two hash functions. A hash function turns a word into a number, here from 0 to 11, and always gives the same number for the same word.

| Word | Hash 1 | Hash 2 |
|---|---|---|
| cow | 5 | 4 |
| owl | 11 | 6 |

Add both words:

```text
position:    0  1  2  3  4  5  6  7  8  9 10 11
start:       0  0  0  0  0  0  0  0  0  0  0  0
add cow:     0  0  0  0  1  1  0  0  0  0  0  0
add owl:     0  0  0  0  1  1  1  0  0  0  0  1
```

Now ask about three words:

| Word | Its positions | Bits found | Answer | True? |
|---|---|---|---|---|
| cow | 5 and 4 | 1 and 1 | Probably there | Yes, it was added |
| dog | 3 and 4 | **0** and 1 | Definitely not there | Yes, it was never added |
| hen | 6 and 5 | 1 and 1 | Probably there | **No**, it was never added |

**Dog** is certain. If dog had been added, position 3 would be 1. Bits never go back to 0, so a 0 is proof.

**Hen** is a **false positive**. Owl set bit 6 and cow set bit 5. The filter cannot see who set a bit.

## So the two answers are not equal

- "No" is always right. There are no false negatives.
- "Yes" means "maybe, go and check".

That fits as a guard in front of something slow. For "no" you skip the slow lookup. For "maybe" you do the lookup, and a false positive only costs you one unnecessary check.

## How often is it wrong?

You choose. More bits per item means fewer mistakes. I tested a filter with 100,000 items, 1,000,000 bits (10 bits per item) and 7 hash functions:

| Measured | Result |
|---|---|
| Memory | 125 KB |
| Added items reported as missing | 0 of 100,000 |
| New items wrongly reported as "maybe" | 775 of 100,000, about 0.8% |

It needs only 10 bits per item, however long the items are. For 500 million names that is 625 MB instead of 6 GB.

More hash functions are not always better. Each one sets more bits, so the row fills up with ones. For 10 bits per item, 7 is about the best.

## Where it is used

- **Databases** such as Cassandra and RocksDB keep one per data file, to skip files that cannot contain a key.
- **Web caches** use it to avoid storing pages that were requested only once.

## What it cannot do

- **Remove an item.** Setting its bits back to 0 could also remove others that share them. A **counting Bloom filter** keeps small counters in place of bits, which costs more memory.
- **List its items.** They were never stored.
- **Grow easily.** If you add far more items than planned, most bits become 1 and nearly every answer is "maybe". Choose the size in advance.

## A common mistake

Trusting a "yes". If the sign-up page rejects a name because the filter said "maybe", some free names are refused. Always confirm a "maybe" with the real data when it matters.

## Say it in one breath

"It is a row of bits, and several hash functions pick a few bits to set for each item. When I check an item and any of its bits is zero, it was never added, so that answer is certain. If all are one, it is only probably there, because other items may have set them. It saves memory and avoids slow lookups."
