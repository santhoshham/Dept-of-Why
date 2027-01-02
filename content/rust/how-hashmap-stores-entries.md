+++
title = "How does Rust's HashMap find an entry while touching memory as little as possible?"
difficulty = "medium"
important = false
tags = ["collections", "hashing"]
author = "santhosh"

[[points]]
say = "All entries sit in one flat array of slots (open addressing), with no linked lists"
words = ["flat|open addressing|swisstable|swiss table|hashbrown|array|no linked list"]

[[points]]
say = "The key's hash decides which slot the search starts at"
words = ["hash", "start|index|position|slot|bucket|location|low bits|lowest bits|lower bits|picks|chooses|decides|determines|selects"]

[[points]]
say = "One control byte per slot holds a 7-bit tag from the hash, and a group of tags is checked at once with SIMD"
words = ["control byte|tag|metadata|7 bit|seven bit|fingerprint|simd"]

[[points]]
say = "The real keys are compared with == only where a tag matches, because different keys can share a tag"
words = ["real key|actual key|full key|whole key|equal|eq|compares the key|compare the key|compares keys|compare keys|key comparison|checks the key|check the key"]

[[points]]
say = "When the table is about 87.5% full, the map allocates a bigger one and inserts every entry again"
words = ["bigger|larger|double|twice|grow|resiz|expand|rehash|re-insert|reinsert|new table|new array"]

[why]
reason = "The standard map hides a design made for modern CPUs that differs from what textbooks draw."
satisfies = "Seeing how memory layout decides speed in a structure used every day."
adds = "You can explain why one byte per entry avoids most slow comparisons, and what happens when the map grows."
importance = "The link between data structures and real hardware would be missing from the topic."
+++

You call `map.insert(key, value)` on a `std::collections::HashMap`.

Where does the entry actually go, how is it found again, and what happens when the map fills up?

<!-- answer -->

**Short answer:** the entry goes into one flat array of slots. The key's hash decides where in the array to start, and a second array of one-byte tags lets the map check many slots at once. When the array is about 87.5% full, the map allocates a bigger one and moves every entry into it.

## Start from the problem

The simplest way to store pairs is a list. To find a key you check every entry. A hash map avoids that by **calculating** where a key belongs: it turns the key into a number (its **hash**) and uses that number as a position in an array.

Two keys can get the same position. The classic solution gives each position its own small linked list. But every step in such a list jumps to another place in memory. That is expensive, because reading from main memory can take as long as a hundred simple instructions.

So the question is: **how do we find the right entry while touching memory as few times as possible?** Rust keeps all entries in one flat array, so neighbours are read together. Before comparing whole keys, it compares a one-byte summary of each key, many at a time.

## The layout

Rust's `HashMap` is a **SwissTable**, a design from Google. It uses **open addressing**: if the slot an entry wants is taken, the entry goes into another slot of the same array.

The table is two arrays in one block of memory:

- **Slots.** Each slot holds one `(key, value)` pair.
- **Control bytes.** One byte for each slot. The byte says whether the slot is *empty*, *full*, or *deleted* (its entry was removed). When the slot is full, the byte also holds a 7-bit **tag** taken from the key's hash.

## Insert, step by step

Take `stock.insert("apples", 3)` on a table with 16 slots, numbered 0 to 15.

1. **Hash the key.** A hash function turns `"apples"` into a 64-bit number.
2. **Split the hash.** 16 slots need 4 bits, so the lowest 4 bits choose the starting slot. Suppose they are `0101`, the number 5. The highest 7 bits become the tag. Suppose they are `0110101`, the number 53.
3. **Search first.** If the key is already in the map, only its value is replaced.
4. **Store.** Slot 5 is empty. The map writes the tag 53 into control byte 5 and the pair `("apples", 3)` into slot 5.

Now insert `("pears", 7)`. Suppose its hash also starts at slot 5, with tag 18. Slot 5 is full, so the pair goes into the next free slot, slot 6.

| Slot | Control byte | What the slot holds |
|---|---|---|
| 4 | Empty | Nothing |
| 5 | Full, tag 53 | `("apples", 3)` |
| 6 | Full, tag 18 | `("pears", 7)` |
| 7 | Empty | Nothing |

## Lookup, step by step

Take `stock.get("pears")`.

1. Hash `"pears"` again. The same key always gives the same hash, so the start is slot 5 and the tag is 18.
2. Read a **group** of control bytes starting at byte 5. Compare all of them with the tag 18 in one step, using **SIMD** (processor instructions that work on many bytes at once).
3. Control byte 5 holds 53. It does not match, so the map never looks at the key in slot 5. Most slots are ruled out this way, by one small byte. Control byte 6 holds 18. It matches.
4. A matching tag is only a hint, because different keys can share a tag (7 bits give only 128 values). So the map compares the real keys with `==`. They are equal, and the map returns `Some(&7)`.
5. If no key in the group is the right one, the map looks for an *empty* byte there. If it finds one, the answer is `None`, because an insert would have used that empty slot. Otherwise the map moves to the next group and repeats.

```rust
use std::collections::HashMap;

fn main() {
    let mut stock: HashMap<&str, u32> = HashMap::new();   // no memory is allocated yet
    stock.insert("apples", 3);                    // hash, find a free slot, store tag and pair
    stock.insert("pears", 7);
    assert_eq!(stock.get("pears"), Some(&7));     // hash again, match the tag, compare the key
    assert_eq!(stock.get("kiwis"), None);         // no slot holds this key
    assert_eq!(stock.insert("apples", 10), Some(3));   // key exists: value replaced, old value returned
}
```

## Growing

Without empty slots, searches would get long, and step 5 would have no empty byte to stop at. So the map fills at most **7 of every 8 slots** (87.5%).

A 16-slot table therefore holds up to 14 entries. Inserting the 15th makes the map allocate a 32-slot table (room for 28) and insert every entry again, because the starting slot depends on the table size.

That one `insert` costs O(n). It is rare, because the table doubles each time, so the average cost of `insert` stays O(1).

## A common mistake

Describing an array of linked lists. Many textbooks, and Java's `HashMap`, work that way, but Rust's does not.

## Say it in one breath

"Rust's `HashMap` is a SwissTable: a flat array of key-value slots with one control byte for each slot. The hash picks a starting slot and gives a 7-bit tag, the map compares a group of tags at once with SIMD, and it compares real keys only where a tag matches. At 87.5 percent full it allocates a table twice the size and re-inserts everything, so insert is O(1) on average."
