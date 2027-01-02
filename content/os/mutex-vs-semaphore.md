+++
title = "If a semaphore with one permit lets one thread in at a time, why do we also need a mutex?"
difficulty = "medium"
important = false
tags = ["concurrency", "locks", "synchronization"]
author = "santhosh"

[[points]]
say = "A mutex is a lock: it lets only one thread at a time into a piece of code"
words = ["lock|one thread|one at a time|single thread|mutual exclusion|critical section|exclusive"]

[[points]]
say = "A mutex has an owner: only the thread that locked it may unlock it"
words = ["own|same thread|thread that locked|locked it|locking thread"]

[[points]]
say = "A semaphore is a counter of permits, so it can let up to N threads in at once"
words = ["count|permit|n threads|several|multiple|more than one|up to|many threads|number of threads|fixed number"]

[[points]]
say = "A semaphore has no owner: any thread may release it, so one thread can use it to signal another"
words = ["any thread|different thread|other thread|another thread|signal|no owner|not owned|no ownership|anyone"]

[[points]]
say = "So a binary semaphore is not the same as a mutex: it lets one thread in at a time, but it has no owner"
words = ["not the same|not identical|not equivalent|not a mutex|isn t|aren t|differs from|different from|not exactly|not really|not quite|not interchangeable"]

[why]
reason = "The two tools look the same when only one thread may enter, so the reason for having both is easy to miss."
satisfies = "It covers the two different needs behind coordinating threads: protecting data, and counting or signalling."
adds = "You can pick the right tool from the need, and explain which mistakes a lock with an owner can catch."
importance = "Without it, readers would use a semaphore as a lock and lose the one rule, ownership, that lets a mistake be noticed."
+++

Both a mutex and a semaphore are used to coordinate threads.

What is the difference between them, and is a binary semaphore the same thing as a mutex?

<!-- answer -->

**Short answer:** a **mutex** is a lock that lets one thread at a time into a piece of code, and it has an **owner**: only the thread that locked it may unlock it. A **semaphore** is a counter of free **permits** with no owner: a thread takes a permit to go in, and any thread may give one back. A binary semaphore (one permit) looks like a mutex, but it is not the same, because it has no owner.

## Start from the problem

Threads that share data must sometimes wait for each other. The obvious tool is a variable: `if (!busy) busy = true`. It fails, because two threads can both see `busy` as false before either one sets it. The check and the change must happen as one step, so the system has to provide a special tool.

What should that tool be? There are two different needs:

- **Protect data.** While one thread is changing a balance, nobody else may touch it. The thread that went in is the one that must come out, so it helps if the tool remembers **who** is inside.
- **Count or signal.** Three database connections can serve three threads. Or one thread waits until another says "work is ready". Here the thread that gives is often not the thread that takes, so remembering who would get in the way. Only **how many** matters.

One tool cannot both insist on an owner and not have one. So there are two: the mutex and the semaphore.

## An everyday picture

- A mutex is like the lock on a single bathroom. One person goes in and locks the door, and only that person can unlock it.
- A semaphore is like the counter at the gate of a car park with 3 spaces. Each car that enters lowers the count by one. At zero, the next car waits at the gate. When any car leaves, the count goes up and a waiting car can enter. Nobody owns the counter.

## Comparison

| Feature | Mutex | Semaphore |
|---|---|---|
| What it is | A lock that is either locked or unlocked | A counter of free permits |
| How many threads get in | One | Up to N, the number of permits it starts with |
| Owner | Yes. The thread that locked it must unlock it | No. Any thread may release a permit |
| Typical use | Protecting shared data, such as a bank balance, so that only one thread changes it at a time | Limiting a resource to N users, such as a pool of 3 database connections, or sending a signal from one thread to another |

The lines of code that a mutex protects are called the **critical section**.

## How a semaphore counts

A semaphore has two operations:

- **acquire** (also called wait, P or down): if the count is above zero, lower it by one and continue. If it is zero, the thread sleeps until a permit comes back.
- **release** (also called signal, V or up): raise the count by one. If a thread is sleeping on the semaphore, wake one.

Here is a semaphore with 3 permits and four threads that each want one:

| Step | What happens | Permits left |
|---|---|---|
| Start | No thread has asked yet | 3 |
| 1 | Thread 1 acquires | 2 |
| 2 | Thread 2 acquires | 1 |
| 3 | Thread 3 acquires | 0 |
| 4 | Thread 4 tries to acquire. There is no permit, so it sleeps | 0 |
| 5 | Thread 1 releases. Thread 4 wakes and takes that permit | 0 |

There are never more than three threads inside at once.

## In code

```java
import java.util.concurrent.Semaphore;
import java.util.concurrent.locks.ReentrantLock;

class Example {
    private final ReentrantLock lock = new ReentrantLock();    // a mutex
    private final Semaphore connections = new Semaphore(3);    // starts with 3 permits
    private int balance = 0;

    void deposit(int amount) {
        lock.lock();                    // other threads wait here until we unlock
        try {
            balance += amount;          // only one thread at a time runs this line
        } finally {
            lock.unlock();              // must be called by the thread that locked
        }
    }

    void useConnection() throws InterruptedException {
        connections.acquire();          // take a permit, or sleep while all 3 are taken
        try {
            // talk to the database
        } finally {
            connections.release();      // give the permit back
        }
    }
}
```

A `finally` block runs even when the code inside `try` fails. Without it, an error would leave the lock held or the permit lost, and the threads waiting for it would wait forever.

## Is a binary semaphore a mutex?

No. A **binary semaphore** is a semaphore used with one permit, so its count is 0 or 1. It lets one thread in at a time, like a mutex, but it has no owner. That shows in three ways.

1. **Any thread can release it.** Suppose a thread calls `release()` by mistake, without having acquired. In Java, the count of a `new Semaphore(1)` becomes 2, two threads can now enter, and nothing reports the mistake. A mutex can catch it: in Java, `ReentrantLock.unlock()` throws `IllegalMonitorStateException` when the calling thread does not hold the lock.
2. **It can send a signal, which a mutex cannot.** Start a semaphore at 0. A worker thread calls `acquire()` and sleeps. Later another thread calls `release()` to say "work is ready", and the worker wakes up. The releasing thread never acquired, and a mutex forbids exactly that.
3. **A mutex can do things that need an owner.** It can be **reentrant**: the owner may lock it again without blocking itself. It can also support **priority inheritance**: when a high-priority thread waits for a mutex held by a low-priority thread (a problem called priority inversion), the system raises the holder's priority for a while so that it unlocks sooner. A semaphore does not know which thread holds a permit, so it can do neither.

Not every system checks the owner rule. Java throws an exception. In C++, unlocking from the wrong thread is **undefined behaviour**: anything may happen, and you may get no error.

## Say it in one breath

"A mutex is a lock with an owner: one thread at a time, and the thread that locked it must unlock it. A semaphore is a counter of permits with no owner, so it can let N threads in, or let one thread signal another. A binary semaphore allows one thread at a time like a mutex, but any thread can release it, so it is not the same thing."
