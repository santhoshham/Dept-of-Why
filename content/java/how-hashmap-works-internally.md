+++
title = "How does Java's HashMap stay fast, even when hashCode() is written badly?"
difficulty = "medium"
important = true
tags = ["collections", "hashing"]
author = "santhosh"

[[points]]
say = "The key's hashCode() picks one bucket in an array"
words = ["bucket|array|slot|table", "hashcode|hash code|hashes|hashed|hash of|hash value|its hash|index"]

[[points]]
say = "HashMap mixes the high bits of the hash into the low bits, because only the low bits pick the bucket"
words = ["mix|spread|xor|high bits|upper bits|top bits|low bits|lowest bits"]

[[points]]
say = "equals() finds the exact key inside the bucket, so equal keys must return the same hashCode()"
words = ["equal"]

[[points]]
say = "A collision is two different keys in one bucket; their nodes are chained in a linked list"
words = ["list|chain|linked"]

[[points]]
say = "A bucket's list becomes a red-black tree when it grows past 8 nodes, so a long bucket is still quick to search"
words = ["tree|red black"]

[[points]]
say = "When the entries pass 75% of the capacity (load factor 0.75), the array doubles and every node is placed again"
words = ["load factor|0.75|75|three quarters|double|twice|rehash|threshold"]

[why]
reason = "HashMap is full of odd details, such as a shift by 16 and a switch to a tree, and each one answers a problem that is specific to Java."
satisfies = "It connects the hashCode() and equals() methods you write to what the most used class in the library does with them."
adds = "You can explain why the capacity is a power of two, why bits are mixed, and why some buckets become trees."
importance = "You would know hash tables in general, but not why a careless hashCode() makes a Java map slow or loses a key."
+++

Any object can be a key in a `java.util.HashMap`, and the `hashCode()` it uses may have been written by anybody, well or badly.

Walk through what `put` and `get` do in Java 8 and later. Which parts of the design are there to keep the map fast when the hash codes are poor?

<!-- answer -->

**Short answer:** a `HashMap` keeps its entries in an array, and each slot of the array is called a **bucket**. `put` uses the key's `hashCode()` to choose a bucket and stores the entry there. `get` repeats the calculation and searches only that bucket, using `equals()` to find the exact key. That is why both take constant time, O(1), on average.

## Start from the problem

A hash table calculates where a key belongs, so it does not have to search. It works well only if the keys spread evenly over the slots.

In Java, every object has its own `hashCode()`, and any programmer may override it. So `HashMap` has to accept whatever number it is given. A method that always returns 1 is legal.

The obvious way to turn a hash into a slot is the remainder, but division is one of the slower CPU instructions. With a power-of-two size, one bit operation gives the slot. The weakness is that it looks only at the lowest bits.

So the design has two jobs: be very cheap in the normal case, and limit the damage when the hash codes are poor.

## The steps of put(key, value)

1. **Hash the key.** Take `h = key.hashCode()` and compute `hash = h ^ (h >>> 16)`. (The reason comes below.)
2. **Pick the bucket.** `index = (n - 1) & hash`, where `n` is the length of the array, always a power of two. With `n = 16`, `n - 1` is 15, which is `1111` in binary, so `&` keeps the last four bits of the hash: a number from 0 to 15.
3. **If the bucket is empty**, store a new **node** there. A node holds the hash, the key, the value, and a link to the next node in the same bucket.
4. **If the bucket is in use**, walk through its nodes. If one has the same hash and a key that `equals()` the new key, replace its value. If none matches, link a new node at the end.

`get(key)` runs steps 1 and 2, walks the bucket, and returns the matching node's value, or `null` if there is none.

## A worked example

```java
import java.util.HashMap;
import java.util.Map;

public class Demo {
    public static void main(String[] args) {
        Map<Integer, String> map = new HashMap<>();   // default capacity: 16 buckets
        map.put(5, "A");
        map.put(21, "B");
        map.put(5, "C");
        System.out.println(map.get(21));              // B
        System.out.println(map.size());               // 2
    }
}
```

The hash code of an `Integer` is its own value, and for small numbers step 1 changes nothing. So the hashes here are 5 and 21.

| Call | Hash | Bucket: `15 & hash` | Bucket 5 before the call | What happens |
|---|---|---|---|---|
| `put(5, "A")` | 5 | 5 | Empty | A new node `5=A` is stored in bucket 5 |
| `put(21, "B")` | 21 | 5 | `5=A` | A different key in the same bucket. Node `21=B` is linked after `5=A` |
| `put(5, "C")` | 5 | 5 | `5=A`, then `21=B` | Key 5 is found, so its value changes from A to C. No node is added |
| `get(21)` | 21 | 5 | `5=C`, then `21=B` | Checks `5=C`: not the key. Checks `21=B`: a match. Returns `"B"` |

## Collisions

A **collision** is two different keys in the same bucket, like 5 and 21 above. The nodes are chained in a **linked list**, and a lookup has to walk it, which takes O(n) time for n nodes.

Java 8 added a guard against very long lists. When a `put` adds a node to a bucket that already holds 8 nodes, and the array has at least 64 buckets, the list is converted into a **red-black tree**: a balanced search tree that is searched in O(log n). With fewer than 64 buckets the map doubles its array instead.

The tree is sorted by hash. If many keys have exactly the same hash, it uses `compareTo` when the keys are `Comparable`, as `String` is. If they are not, a lookup may still have to visit every node.

## Why step 1 mixes the bits

Step 2 uses only the lowest bits of the hash. The hash codes 65536 and 131072 both end in sixteen zero bits, so without step 1 both would go to bucket 0. `h ^ (h >>> 16)` mixes the top 16 bits into the bottom 16 (`>>>` shifts bits to the right, and `^` is XOR). Now 65536 goes to bucket 1 and 131072 to bucket 2.

## Resizing

Crowded buckets mean slow lookups, so the map grows before that happens. By default, the **capacity** (the number of buckets) is 16, and the **load factor** (how full the map may get) is 0.75. The limit is 16 × 0.75 = 12, so the 13th entry makes the array **double** to 32 buckets and every node is placed again.

In the example, key 5 stays in bucket 5, but key 21 moves to bucket 21 (`31 & 21` is 21), so they no longer collide.

## Why equals() and hashCode() must agree

`hashCode()` chooses the bucket and `equals()` confirms the key. If two equal keys returned different hash codes, `get` would usually look in a different bucket from the one `put` used. Even in the same bucket it would miss the entry, because it compares the hashes first. So equal objects must return the same hash code, and you override both methods together.

## Say it in one breath

"HashMap is an array of buckets. It mixes the high bits of hashCode() into the low bits, because only the low bits pick the bucket, and then equals() finds the exact key, so equal keys must have equal hash codes. Colliding keys are chained in a list, which becomes a red-black tree past 8 nodes. When the entries pass 75% of the capacity the array doubles, so get and put stay O(1) on average."
