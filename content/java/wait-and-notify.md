+++
title = "Why must wait() release the lock, and why must it be called in a loop?"
difficulty = "hard"
important = false
tags = ["concurrency", "threads", "synchronization", "locks"]
author = "santhosh"

[[points]]
say = "wait() releases the lock and puts the thread to sleep until another thread notifies"
words = ["releas|gives up|give up|lets go|unlock"]

[[points]]
say = "A woken thread must take the lock again, and another thread may have changed the state first, so the condition is checked again"
words = ["again|recheck|re check|no longer|got in first"]

[[points]]
say = "A thread may also wake with no notify at all: a spurious wake-up"
words = ["spurious"]

[[points]]
say = "Use notifyAll(), because notify() may wake a thread of the wrong kind"
words = ["notifyall|notify all|wake all|wakes all|wake every|wakes every|all waiting|every waiting"]

[[points]]
say = "Real code should use ArrayBlockingQueue from java.util.concurrent"
words = ["arrayblockingqueue|blockingqueue|blocking queue"]

[why]
reason = "Waiting for a condition sounds simple, but the first version most people write works almost always and fails now and then."
satisfies = "It covers how threads cooperate, not only how they stay out of each other's way, using what is built into every Java object."
adds = "You can explain why wait() must release the lock and sleep in one step, and why being woken proves nothing."
importance = "Readers could protect data with a lock, but could not make one thread wait correctly for another to do something."
+++

You are asked to write a bounded buffer for two kinds of threads. `put` must pause its caller while the buffer is full, and `take` must pause its caller while the buffer is empty. You may use only `synchronized`, `wait()` and the notify methods.

A first attempt at `take` starts with `if (items.isEmpty()) wait();`, and now and then it throws `NoSuchElementException`. How do `wait()` and `notify()` work, what is wrong with the `if`, and what does a correct class look like?

<!-- answer -->

**Short answer:** `wait()` makes the current thread release the object's lock and sleep until another thread calls `notify()` or `notifyAll()` on the same object. A thread that wakes up has to take the lock again before it continues, and by then another thread may already have changed the buffer. So the condition must be checked again after every wake-up, which means `while` and not `if`.

## Start from the problem

`take` finds the buffer empty. What should the thread do?

**Keep checking in a loop** while holding the lock? Then no other thread can get in to add an item, so it waits forever.

**Release the lock, sleep a little, and try again?** That works, but a short sleep wastes CPU time and a long one reacts late.

**Release the lock, then sleep until somebody wakes me?** This is the right idea, but as two steps it has a gap. Between releasing the lock and falling asleep, another thread can add an item and send the wake-up. Nobody is asleep yet, so the signal is lost, and then the thread goes to sleep with an item sitting in the buffer.

So releasing the lock and going to sleep must be **one step**, with no gap. No ordinary Java code can do that, which is why it is built into the JVM as `wait()`. It also explains why you must hold the lock to call it: there has to be something to release.

## Three terms first

- **Monitor**: every Java object has one lock built in, called its monitor. A `synchronized` method takes the monitor of `this` when it starts and releases it when it ends. So only one thread at a time can be inside the `synchronized` methods of one object.
- **`wait()`**: only a thread that holds the monitor may call it. In one step it releases the monitor and puts the thread to sleep in the object's **wait set**, the group of threads sleeping on that object.
- **`notify()` and `notifyAll()`**: `notify()` wakes one thread from the wait set, and you cannot choose which. `notifyAll()` wakes all of them. Neither one releases the lock. A woken thread first has to get the monitor back, and then it continues on the line after `wait()`.

## The correct class

```java
import java.util.ArrayDeque;
import java.util.Deque;

class BoundedBuffer<T> {
    private final Deque<T> items = new ArrayDeque<>();
    private final int capacity;

    BoundedBuffer(int capacity) {
        this.capacity = capacity;
    }

    public synchronized void put(T item) throws InterruptedException {
        while (items.size() == capacity) {   // full: checked again after every wake-up
            wait();                          // release the lock and sleep
        }
        items.addLast(item);
        notifyAll();                         // a taker may be asleep, waiting for an item
    }

    public synchronized T take() throws InterruptedException {
        while (items.isEmpty()) {            // empty: checked again after every wake-up
            wait();                          // release the lock and sleep
        }
        T item = items.removeFirst();
        notifyAll();                         // a putter may be asleep, waiting for space
        return item;
    }
}
```

## Watch the `if` version fail

Suppose `take` used `if` in place of `while`. The buffer is empty. T1 and T2 are threads that take, and P is a thread that puts.

| Time | T1 | T2 | P | Buffer |
|---|---|---|---|---|
| 1 | Calls `take`, sees an empty buffer, calls `wait()`: releases the lock and sleeps | Has not started yet | Has not started yet | Empty |
| 2 | Asleep | Has not started yet | Calls `put(7)`, adds 7, calls `notifyAll()`, returns and releases the lock | 7 |
| 3 | Awake, but it needs the lock before it can go on | Calls `take` and gets the lock first. The buffer is not empty, so it removes 7 and returns | Finished | Empty |
| 4 | Gets the lock and continues after `wait()`. With `if`, it does not look again: `removeFirst()` on an empty buffer throws `NoSuchElementException` | Finished | Finished | Empty |

T2 could get in at time 3 because a woken thread has no special right to the lock. It competes for it like any other thread.

With `while`, T1 goes back to the top of the loop at time 4, sees that the buffer is empty, and waits again. Being woken does not mean "your condition is true now". It only means "something changed, look again".

## Three reasons for the loop

1. **Another thread got in first**, as in the table.
2. **`notifyAll()` woke several threads for one item.** Only the first one to get the lock finds the item. The others must go back to sleep.
3. **Spurious wake-ups.** Java allows a thread to return from `wait()` although nobody called `notify()`. The documentation of `Object.wait` says this, and tells you to always wait inside a loop.

## Why `notifyAll()` and not `notify()`

Threads waiting for space and threads waiting for an item sleep in the same wait set. `notify()` wakes one of them, and it may be the wrong kind. A taker that has just made space wants to wake a putter, but it may wake another taker, which sees an empty buffer and sleeps again. The putter is never woken, and in the end every thread can be asleep. `notifyAll()` wakes all of them, and the loop sends back the ones that cannot go on. That wastes a few wake-ups, but it never loses one.

## What real code uses

`ArrayBlockingQueue` in `java.util.concurrent` already does this job. It uses one lock with two separate waiting groups (called `Condition` objects), one for "not empty" and one for "not full", so it can wake exactly the right kind of thread. Its waits are inside loops too. Write the class above when an interviewer asks for it, and use the library class in a real program.

## Common mistakes

- **Calling `wait()` or `notify()` without holding that object's monitor.** This throws `IllegalMonitorStateException`. It also happens when the code is synchronized on one object and calls `wait()` on a different one.
- **Mixing up `wait()` and `Thread.sleep()`.** `sleep` keeps every lock the thread holds. `wait` releases the monitor of the object it is called on.
- **Using `if` because "only one thread ever waits".** A spurious wake-up needs no second thread, so the loop is still required.

## Say it in one breath

"wait() releases the lock and sleeps until another thread calls notify or notifyAll on the same object, and then it must take the lock again before it continues. By that time another thread may have changed the state, and spurious wake-ups are allowed, so I always check the condition again in a while loop and wake the waiters with notifyAll. In production code I would use ArrayBlockingQueue."
