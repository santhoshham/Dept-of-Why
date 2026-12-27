+++
title = "How can Java run a million threads when the operating system cannot?"
difficulty = "hard"
important = false
tags = ["concurrency", "threads", "virtual-threads", "jvm"]
author = "santhosh"

[[points]]
say = "A platform thread is one operating system thread, and it is held even while it only waits"
words = ["platform thread|operating system thread|os thread|kernel thread|normal thread|ordinary thread"]

[[points]]
say = "Many virtual threads share a few real threads, called carriers"
words = ["carrier|few real|few os|few operating|few platform|share a few|small number"]

[[points]]
say = "When a virtual thread blocks, the JVM saves its stack on the heap and the carrier runs another one"
words = ["unmount|heap|saves|saved|put aside|set aside|parks", "another|other|next|free"]

[[points]]
say = "They help tasks that mostly wait; they do not make computing faster"
words = ["cpu|comput|calculat|not faster|core"]

[[points]]
say = "Do not pool virtual threads; limit a scarce resource, such as database connections, with a semaphore"
words = ["semaphore|not pool|never pool|don't pool|connection|scarce"]

[why]
reason = "For decades the rule was to keep the number of threads small, and since Java 21 that rule has a large exception."
satisfies = "It shows how the JVM can move a job from the operating system into itself, and what becomes cheap as a result."
adds = "You can tell which programs gain from virtual threads, which gain nothing, and what limit you must now add yourself."
importance = "Readers would use virtual threads as faster threads, or put them in a pool and lose the whole benefit."
+++

A server handles each request in its own thread. A request computes for a moment and then waits a second for another service. With 200 threads in the pool, the CPU is almost idle, yet requests are queueing.

Java 21 offers virtual threads and says you can have a million of them. If the operating system cannot run that many threads, how can Java?

<!-- answer -->

**Short answer:** a **virtual thread** is managed by the JVM and not by the operating system. Many of them share a few real threads. When a virtual thread has to wait, the JVM puts it aside and the real thread runs another one. A waiting virtual thread is only some data in memory, so you can have a huge number. They let more tasks **wait** at once. They do not compute faster.

## Start from the problem

A normal Java thread, now called a **platform thread**, is one operating system thread. While it waits for the network it uses no CPU, but it is still held: its stack, its place in the kernel. A few thousand are usually fine. A million are not.

So servers use a pool, and the pool becomes the limit. Take 10,000 requests that each wait 1 second, and 200 threads. They need 10,000 / 200 = 50 rounds, so about 50 seconds, on a machine that is doing nothing.

More threads cost too much. The other known answer is **asynchronous** code: never wait in a thread, but register a function to be called when the reply arrives. One thread can then serve thousands of requests. But the simple method is cut into pieces. Loops, `try` blocks, stack traces and debuggers no longer follow one request.

What we want is to **write** simple code that waits, and have the machine **run** it without holding a real thread.

## The trick: lift the thread off while it waits

The JVM keeps a small group of platform threads called **carriers**, by default one per CPU core. A virtual thread runs only while it is **mounted** on a carrier.

When it calls something that waits, such as reading a socket, the library does not block the carrier. It copies the virtual thread's stack to the heap (normal object memory), **unmounts** it, and asks the operating system to report when data arrives. The carrier is free. Later the virtual thread is mounted again, maybe on another carrier, and continues on the next line. Your code cannot tell.

Here are two requests, A and B, on **one** carrier. Each computes 1 ms, waits 100 ms, then computes 1 ms:

| Time | Carrier | A | B |
|---|---|---|---|
| 0 to 1 ms | Runs A | Computing | Ready, not started |
| 1 to 2 ms | Runs B | Waiting, stored on the heap | Computing |
| 2 to 101 ms | Free for others | Waiting | Waiting |
| 101 to 102 ms | Runs A | Computing, done at 102 ms | Reply arrives at 102 ms |
| 102 to 103 ms | Runs B | Finished | Computing, done at 103 ms |

One platform thread handling them in order would need 2 × 102 = 204 ms. For the 10,000 requests above, all can wait at the same time, so the total falls from about 50 seconds to a little over 1, if the other service can take the load.

## How to use them

```java
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (Request r : requests) {
        executor.submit(() -> handle(r));   // one new virtual thread per task
    }
}                                           // waits here until all are finished
```

**Do not pool them.** We pool things that are expensive to create, and these are cheap. A pool of 200 virtual threads brings back the limit you wanted to remove.

## What does not change

- **Computing.** Eight cores do eight things at once. For work that never waits, virtual threads give nothing. The JVM also does not interrupt one that computes for a long time, so it keeps its carrier from the others.
- **Other limits.** If the database allows 50 connections, 10,000 virtual threads will fight for them. The pool used to protect the database by accident. Now you must do it on purpose, for example with a `Semaphore` that lets 50 through.
- **Shared data.** They are real threads for your code. Race conditions and locks work exactly as before.

One limit depends on the version. In Java 21 to 23, a virtual thread that waits inside a `synchronized` block cannot be lifted off, so it holds its carrier. This is called **pinning**. Java 24 removed it for `synchronized`; a few cases, such as waiting inside a call from native code, remain.

## A common wrong answer

"Virtual threads are faster threads." Each task takes as long as before. What improves is **throughput**, the number of tasks finished per second, and only when tasks spend most of their time waiting.

## Say it in one breath

"A platform thread is an operating system thread, and it is held even while it waits. Many virtual threads share a few carriers: when one blocks, the JVM saves its stack on the heap and the carrier runs another. That helps work that mostly waits, not work that uses the CPU. I do not pool them, and I protect scarce things like database connections with a semaphore."
