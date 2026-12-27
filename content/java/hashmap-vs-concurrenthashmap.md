+++
title = "Why does HashMap lose data when threads share it, and how does ConcurrentHashMap prevent that?"
difficulty = "medium"
important = true
tags = ["collections", "concurrency", "hashing"]
author = "santhosh"

[[points]]
say = "HashMap has no protection: two threads writing at once can lose entries or damage the map"
words = ["lost|lose|losing|overwrit|corrupt|damag|not thread safe|isn't thread safe|isnt thread safe|not synchron|no synchron|unsynchron|race|infinite loop|loop forever|no protection|inconsisten"]

[[points]]
say = "ConcurrentHashMap reads take no lock and never wait"
words = ["without lock|no lock|lock free|never wait|never block|non blocking|don't block|dont block|do not block|not block|don't lock|do not lock|without any lock|without taking"]

[[points]]
say = "A write locks only one bucket, or uses CAS when the bucket is empty, so other writers are not held up"
words = ["bucket|cas on|cas to|cas for|cas when|cas if|cas and|cas or|cas is|cas so|cas instead|cas operation|cas loop|compare and swap|compare and set|segment|fine grain|small part|part of the map|portion|not the whole map|striped"]

[[points]]
say = "Each single call is atomic, but two calls in a row, such as get then put, are not safe as a pair"
words = ["compound|check then act|two calls|get then put|get followed by|get and then put|get and put|read then write|read modify write|in a row|as a pair|not atomic|between the two|between them|multiple operations|several calls|separate calls|two operations|two steps"]

[[points]]
say = "For updates, use one atomic method such as merge, compute or putIfAbsent"
words = ["merge|compute|putifabsent|atomic method"]

[why]
reason = "A HashMap shared by threads can lose an entry with no exception and no warning, so the bug is found long after it happened."
satisfies = "It shows how a real library class is made safe for threads without making every thread wait in one queue."
adds = "You can explain why locking one bucket is enough, and spot the get-then-put mistake that the class cannot prevent."
importance = "Readers would swap in ConcurrentHashMap and think the work is done, while their own two-step updates still lose data."
+++

Several threads need to read and update the same map.

Why is a plain `HashMap` unsafe here, how does `ConcurrentHashMap` solve the problem, and what can still go wrong?

<!-- answer -->

**Short answer:** `HashMap` is not **thread-safe**. It has no protection against two threads changing it at the same time, so entries can be lost and its internal structure can be damaged. `ConcurrentHashMap` is built for sharing: reads never wait, and a write locks only the small part of the map it is changing. What can still go wrong is your own code: two safe calls in a row, such as `get` and then `put`, are not safe as a pair.

## Start from the problem

Two threads that change the same map can overwrite each other's work. The obvious fix is one lock around the whole map. Java's old `Hashtable` does this, and so does `Collections.synchronizedMap`.

It is correct, but slow when many threads use it. Only one thread can be inside at a time, even if all of them only want to read. Adding CPU cores does not help, because every thread waits in the same queue.

Now look at what the threads really share. A hash map is an array of separate slots. A thread changing slot 3 and a thread changing slot 9 touch different memory, so there is no reason for one to wait for the other. They conflict only if they want the **same** slot. And a reader changes nothing, so it should not have to wait at all.

So the better design follows the shape of the data: protect one slot at a time, and let reads through without a lock. That is `ConcurrentHashMap`.

## Why HashMap breaks

A hash map stores its entries in an array. Each slot of the array is called a **bucket**, and the key's hash code decides which bucket an entry goes into. With the default 16 buckets, the `Integer` keys 5 and 21 both belong in bucket 5 (21 is 16 + 5).

Say bucket 5 is empty. Thread A calls `put(5, "A")` and Thread B calls `put(21, "B")` at the same moment. Afterwards the bucket should hold two entries.

| Time | Thread A: `put(5, "A")` | Thread B: `put(21, "B")` | Bucket 5 |
|---|---|---|---|
| 1 | Checks bucket 5 and finds it empty | Has not started yet | Empty |
| 2 | Paused before writing | Checks bucket 5 and also finds it empty | Empty |
| 3 | Writes its entry as the first one in the bucket | Paused before writing | `5=A` |
| 4 | Finished | Writes its entry as the first one too, on top of A's | `21=B` |

Both calls returned normally and no exception was thrown, but key 5 is gone. Thread B checked the bucket before Thread A wrote, so B never saw A's entry and replaced it.

Other parts break in the same way. The entry count is updated with a plain `size++`, so it can become wrong. In Java 7 and earlier, two threads resizing the array at once could link a bucket's entries into a circle, and a later `get` on that bucket could loop forever.

## How ConcurrentHashMap fixes it (Java 8 and later)

Take the same two threads and the same empty bucket.

- **Writing into an empty bucket** uses **compare-and-swap (CAS)**. This is one atomic CPU operation that means "put my entry here only if the bucket is still empty", and it reports whether it worked. Thread A's CAS succeeds. Thread B's fails, because the bucket is no longer empty, so B tries again.
- **Writing into a bucket that has entries** locks that one bucket (`synchronized` on its first entry). On its second try B locks bucket 5, links `21=B` after `5=A`, and unlocks. Both entries are kept.
- **Reading** with `get` takes no lock and never waits.

The lock covers one bucket, so threads writing to different buckets do not wait for each other. Before Java 8 the locking was coarser: the map was split into **segments** (16 by default), and a write locked one whole segment.

## The differences

| Feature | `HashMap` | `ConcurrentHashMap` (Java 8 and later) |
|---|---|---|
| Safe to share between threads | No | Yes |
| Reads | No lock, but unsafe while another thread writes | No lock, and safe |
| Writes | No lock, so unsafe with other threads | CAS for an empty bucket, otherwise a lock on that one bucket |
| `null` key or value | One `null` key and any number of `null` values | Not allowed: throws `NullPointerException` |
| Changing the map while looping over it | The iterator usually throws `ConcurrentModificationException` (called fail-fast) | The iterator keeps going and never throws it. It may or may not show the newest changes (called weakly consistent) |
| Speed with one thread | Fastest | Slightly slower |

## What can still go wrong: two calls are not one call

A single-key call such as `get`, `put` or `remove` is **atomic**: it happens completely, and no other thread can see it half done. Two calls in a row are not, because another thread can run between them.

Say the map holds `"home" = 5` and two threads each record one visit. The result should be 7.

```java
import java.util.concurrent.ConcurrentHashMap;

class HitCounter {
    private final ConcurrentHashMap<String, Integer> hits = new ConcurrentHashMap<>();

    void unsafeRecord(String page) {
        Integer old = hits.get(page);                 // both threads can read 5 here
        hits.put(page, old == null ? 1 : old + 1);    // then both write 6: one visit is lost
    }

    void safeRecord(String page) {
        hits.merge(page, 1, Integer::sum);            // read, add and write as one step for this key
    }
}
```

`merge` stores 1 if the key is missing, and otherwise stores the old value plus 1. The map does this as one atomic step, so no other thread can get in between. `putIfAbsent`, `computeIfAbsent` and `compute` are atomic in the same way. Where a method takes a function, keep the function short, because other writers to the same bucket wait while it runs.

## What interviewers ask next

- **Why are `null` keys and values banned?** If `get(key)` returns `null`, it must mean "this key is not in the map". A `HashMap` lets you call `containsKey` to tell "missing" from "stored as null", but in a shared map another thread can change the entry between the two calls.
- **Is `size()` exact?** Not while other threads are writing. Treat it as an estimate.
- **Should I always use `ConcurrentHashMap`?** No. With one thread, `HashMap` is faster, because it does no extra work for safety.

## Say it in one breath

"HashMap has no protection against two threads writing at once, so entries can be lost. ConcurrentHashMap reads without locks and, since Java 8, writes with a CAS on an empty bucket or a lock on only that bucket. Single calls are safe, but a get followed by a put is not, so I use merge or compute for updates."
