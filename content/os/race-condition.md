+++
title = "Why does count++ lose updates when two threads run it, and how do you prevent it?"
difficulty = "easy"
important = true
tags = ["concurrency", "threads", "synchronization"]
author = "santhosh"

[[points]]
say = "count++ is three steps: read the value, add one, write it back"
words = ["read", "write|store"]

[[points]]
say = "Two threads can read the same value, so one update is lost"
words = ["same value|same number|same count", "lost|lose|overwrit|missing"]

[[points]]
say = "This is called a race condition"
words = ["race condition"]

[[points]]
say = "Fix it with a lock, so only one thread updates at a time"
words = ["lock|mutex|synchronized"]

[[points]]
say = "Or use an atomic counter, which updates in one step"
words = ["atomic"]

[why]
reason = "One short line of code gives a wrong total only some of the time, and nothing in the line itself shows why."
satisfies = "It covers the main danger of threads sharing memory: another thread can act in the middle of your update."
adds = "You can look at shared code, find the gap between reading and writing, and choose a way to close it."
importance = "Without it, locks, atomic operations and deadlocks would be answers to a problem the reader has never seen."
+++

Two threads each call `count++` on a shared counter 1,000 times, starting from zero. The final value is sometimes less than 2,000.

What is happening, what is this kind of bug called, and how do you prevent it?

<!-- answer -->

**Short answer:** this is a **race condition**. Both threads change the same variable at the same time, and some of the additions overwrite each other, so they are lost. The fix is to make sure only one thread can update the counter at a time.

## Start from the problem

Threads share memory so that they can work together. Here they share one counter. `count++` is one short line, so it is natural to think it happens in one go. It does not. The CPU does its adding inside itself, not in memory, so there are three steps:

1. **Read** the current value of `count` from memory.
2. **Add** one to that value.
3. **Write** the new value back to memory.

Between the read and the write, the thread is working with a private copy that may already be old. Another thread can get into that gap, either because the first thread was paused or because the two run on different cores at the same moment.

Could the thread check that `count` has not changed just before it writes? That only makes the gap smaller: another thread can still get in between the check and the write. The only real cure is to leave **no gap at all**, so that nobody else can act between the read and the write.

## Watch one update get lost

Say `count` is 5. Thread A and Thread B each want to add one, so the result should be 7.

| Time | Thread A | Thread B | `count` in memory |
|---|---|---|---|
| 1 | Reads `count` and gets 5 | Has not started yet | 5 |
| 2 | Paused, still holding 5 | Reads `count` and also gets 5 | 5 |
| 3 | Adds one and writes 6 | Paused, still holding 5 | 6 |
| 4 | Finished | Adds one to its old 5 and writes 6 | 6 |

Both threads did their work, but `count` is 6 and not 7. Thread B read the value before Thread A wrote its result, so B never saw A's update and wrote the same 6 on top of it. One addition is lost.

This does not happen on every run. The two threads have to overlap in exactly this way, which is why the total is only *sometimes* below 2,000. It is also why this kind of bug can pass every test and still show up later with real users.

## What it is called

- A **race condition** is a bug where the result depends on the timing of threads that use the same data, and at least one of them changes it.
- The steps that other threads must stay out of (here the read, the add and the write) are called the **critical section**.

It usually appears in one of two shapes:

- **Read, change, write**: the counter above.
- **Check, then act**: the code checks something and then acts on it, but another thread changes it in between. For example, two people both see that the last seat is free, and both book it.

## How to prevent it

There are three ways. Each one removes the overlap in a different way.

**1. Use a lock.** A lock lets one thread into the critical section and makes the others wait until it leaves. In Java, the `synchronized` keyword does this. Every place that reads or changes the counter has to use the same lock, or the protection does not work.

**2. Use an atomic operation.** "Atomic" means that no other thread can see it half done or change the value in the middle. `AtomicInteger.incrementAndGet()` does the read, the add and the write as one step. For a single counter this is usually the simplest fix.

**3. Do not share the data.** Give each thread its own counter and add the totals at the end, or send updates to one thread through a queue. If only one thread ever touches the data, there is nothing to race over.

```java
import java.util.concurrent.atomic.AtomicInteger;

class Counter {
    private int count = 0;
    private final AtomicInteger atomicCount = new AtomicInteger();

    void unsafeIncrement() {
        count++;                         // read, add, write: another thread can get in between
    }

    synchronized void safeIncrement() {
        count++;                         // the lock lets only one thread in at a time
    }

    void atomicIncrement() {
        atomicCount.incrementAndGet();   // read, add and write as one step
    }
}
```

## A common wrong answer

Marking the counter `volatile` does **not** fix this. `volatile` makes sure every thread sees the latest value, but `count++` is still three separate steps, so two threads can still read the same value and overwrite each other.

## Say it in one breath

"Two threads read the same value, both add one, and both write the same result, so one update is lost. That is a race condition. I would fix it with a lock around the update, or an atomic counter."
