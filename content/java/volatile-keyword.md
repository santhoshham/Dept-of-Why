+++
title = "Why can a thread miss a change to a field, and what does volatile fix?"
difficulty = "medium"
important = false
tags = ["concurrency", "memory-model", "threads"]
author = "santhosh"

[[points]]
say = "The problem is visibility: the worker can keep using an old copy of the flag and never see the change"
words = ["visib|old copy|own copy|local copy|cache|stale|register|jit|hoist|never see|not see|doesn't see|does not see|old value|read once|reads it once|optimi"]

[[points]]
say = "volatile makes every read return the latest value written by any thread"
words = ["latest|most recent|up to date|current value|newest|fresh|main memory|immediately|happens before|always see"]

[[points]]
say = "volatile does not make count++ atomic: it is still three steps (read, add, write)"
words = ["atomicity|not atomic|isn't atomic|isnt atomic|non atomic|atomic operation|atomically|three steps|3 steps|separate steps|several steps|multiple steps|read modify write|read add write|compound|one step|single step|interleav"]

[[points]]
say = "So two threads can read the same value, both write the same result, and one update is lost"
words = ["lost|lose|losing|overwrit|same value|race|both read"]

[[points]]
say = "For a counter, use AtomicInteger or a lock (synchronized)"
words = ["atomicinteger|atomic integer|synchronized|synchronised|lock|atomiclong|longadder|mutex"]

[why]
reason = "A stop flag that never stops looks impossible, because the code is plainly correct when you read it as one thread."
satisfies = "It shows what the JIT compiler is allowed to assume about your fields, and how you tell it that another thread is involved."
adds = "You can say when volatile is enough, and when an update needs an atomic class or a lock."
importance = "Readers would treat volatile as a weak lock and use it on counters, where updates still get lost."
+++

One thread sets a `boolean` flag to stop a worker thread, but the worker keeps running forever.

What is going wrong, how does `volatile` fix it, and why is `volatile` still not enough for a shared counter?

<!-- answer -->

**Short answer:** the flag is a plain field, and for a plain field Java does not promise that one thread will ever see a change made by another thread. The worker can keep using an old copy of the flag, so it never sees `false`. Marking the flag `volatile` makes every read return the latest value written by any thread. It does not fix a counter, because `count++` is three steps, and `volatile` does not make them happen as one.

## Start from the problem

Reading a field from memory is slow compared with reading a CPU register, a tiny store inside the processor. So the JVM avoids repeated reads. If a loop checks the same field a billion times and nothing in the loop changes it, one read is enough. For a program with one thread, nobody can notice.

With two threads, somebody can. The other thread changes the field, and the loop never looks.

Java could forbid this shortcut for every field. But most fields are used by only one thread at a time, and all of them would become slower to protect a few. The compiler also cannot work out by itself which fields are shared.

A lock around each read would work, but it is a lot of machinery for reading one flag, and readers might have to wait. What is missing is a small note from the programmer: "this field is shared, so really read it every time". That note is `volatile`.

## What is going wrong

```java
class Worker implements Runnable {
    private boolean running = true;       // BUG: shared between threads, but not volatile

    public void stop() {
        running = false;                  // called by the main thread
    }

    @Override
    public void run() {                   // runs on the worker thread
        while (running) {
            // do work
        }
        System.out.println("Stopped");    // may never be printed
    }
}
```

The main thread starts the worker with `new Thread(worker).start()` and later calls `worker.stop()`.

The **JIT compiler** is the part of the JVM that turns often-used code into machine code while the program runs. It sees that nothing inside the loop changes `running`, so it may read the field once before the loop and never again. In effect the loop becomes `while (true)`.

| Time | Main thread | Worker thread | `running` in memory | Value the worker uses |
|---|---|---|---|---|
| 1 | Starts the worker | Reads `running` once and gets `true` | `true` | `true` |
| 2 | Doing other work | Looping. Does not read the field again | `true` | `true` |
| 3 | Calls `stop()` and writes `false` | Looping. Does not read the field again | `false` | `true` |
| 4 | Finished | Still looping, forever | `false` | `true` |

The write did happen, but the worker never looks at it. This is a **visibility** problem: a change made by one thread is not visible to another. It does not show up on every run or on every machine, which makes it hard to catch in testing.

## How volatile fixes it

```java
private volatile boolean running = true;
```

`volatile` tells the JVM that other threads can change this field at any time. The JIT compiler may no longer read the field once and reuse the value: every read in the code is a real read, and it sees the latest write. So after the main thread writes `false`, the worker's next loop check reads `false` and the loop ends.

This does not mean that every read travels to main memory. The value can come from a CPU cache, because the hardware keeps the caches of the cores in agreement. The danger was a value kept in a register, where no other core can update it.

## Why it is not enough for a counter

```java
private volatile int count = 0;

void increment() {
    count++;        // read count, add one, write count: three separate steps
}
```

`volatile` makes each single read and each single write visible. It does not join the three steps into one. Say `count` is 5 and two threads call `increment()` at the same moment. Both read 5, both add one, and both write 6. The result should be 7, so one update is lost. Each thread did read the latest value. The value changed right after.

An operation that cannot be interrupted halfway is called **atomic**. `count++` is not atomic, with or without `volatile`. For a counter, use `AtomicInteger.incrementAndGet()`, which does all three steps as one, or a `synchronized` method.

## volatile vs synchronized

| Question | `volatile` | `synchronized` |
|---|---|---|
| Do other threads see the latest value? | Yes | Yes |
| Can several steps, such as `count++`, run as one unit? | No | Yes |
| Can it make a thread wait? | No, because there is no lock | Yes, until the other thread releases the lock |
| Where do you write it? | On a field | On a method or a block of code |

## When volatile is enough

Use it when the new value does not depend on the old value, or when only one thread writes the field and the others only read it.

- A stop flag, like `running` above.
- A reference that is replaced as a whole, such as `config = newConfig`, where the config object never changes after it is created.

## A common mistake

A `volatile` reference to an array or an object protects only the reference. With `private volatile int[] data`, replacing the whole array (`data = newArray`) is visible at once. Writing one element (`data[0] = 5`) is an ordinary write with no visibility guarantee.

## What interviewers ask next

- **Does `volatile` affect other fields too?** Yes. It also limits how the writes around it may be reordered. That is a separate guarantee, about order and not about one field.
- **What about `long` and `double`?** They are 64 bits wide, and Java allows a write to a non-volatile one to happen as two 32-bit halves. A reader could then see half of the old value and half of the new one. `volatile` makes each read and write atomic.

## Say it in one breath

"Volatile guarantees visibility: a read always sees the latest write from any thread, so a stop flag works. It does not give atomicity: count++ is still a read, an add and a write, so two threads can lose an update. For a counter I use AtomicInteger or a lock."
