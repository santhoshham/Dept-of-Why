+++
title = "Why use a thread pool instead of starting a new thread for each task?"
difficulty = "medium"
important = false
tags = ["concurrency", "threads", "thread-pool", "performance"]
author = "santhosh"

[[points]]
say = "Creating a thread costs time and memory, so a pool reuses the same threads for many tasks"
words = ["reus|same threads|keeps threads|again"]

[[points]]
say = "A pool limits how many tasks run at once, so a rush of work cannot exhaust the machine"
words = ["limit|bound|at most|cap|maximum|fixed number"]

[[points]]
say = "Tasks that cannot run yet wait in a queue"
words = ["queue"]

[[points]]
say = "The queue needs a limit too, or it grows until memory runs out"
words = ["unbounded|unlimited|no limit|without limit|queue needs|bounded queue|limited queue|queue must|limit the queue|queue a limit|queue full|queue is full|out of memory|outofmemory"]

[[points]]
say = "When both threads and queue are full, new work is refused, which keeps the program alive"
words = ["refus|reject|turn away|turned away|says no|say no|push back"]

[why]
reason = "Most people say a pool saves the cost of creating threads, which is the smaller half of the answer."
satisfies = "It covers how a Java program controls the amount of work it takes on, using the executor classes in the library."
adds = "You can predict what a ThreadPoolExecutor does with each new task, and see the danger in an unlimited queue."
importance = "Readers would know how threads share data, but not how to stop too many of them from sinking a server."
+++

A server starts a new thread for each request. In testing, with ten users, it works well. Then a busy day brings ten thousand requests at once, and the whole server stops responding.

A thread pool would have helped. Is that only because creating threads is slow?

<!-- answer -->

**Short answer:** no. A **thread pool** is a group of threads that stay alive and take tasks one after another. Reusing them saves the cost of creating a thread each time. The more important gain is a **limit**: however much work arrives, only a chosen number of tasks run at once. The rest wait in a queue or are refused.

## Start from the problem

A normal Java thread is a thread of the operating system. Starting one means asking the system to create it and to set aside address space for its **stack**, the memory for its method calls: often around 1 MB, although only the part that is used takes real memory. When the task ends, all of that is thrown away. For a task that takes less time than this, the setup is most of the work.

That alone would only make the server a bit slower. The real danger is that `new Thread(task).start()` never says no. Each request adds a thread, whatever is already running. With 10,000 threads on 8 cores, only 8 can compute at any moment. The others hold memory, file handles and database connections while they wait. Every request gets slower, so requests stay longer, so there are even more threads. In the end the system refuses to create one, or memory runs out, and **all** requests fail.

So we need two things: threads that are reused, and a place that decides how much work to accept.

## How a pool works

Each thread in the pool runs a loop: take a task from the queue, run it, take the next one. Other code only puts tasks into the queue. Java's main class for this is `ThreadPoolExecutor`:

```java
var pool = new ThreadPoolExecutor(
    2,                               // core size: threads that are normally kept
    4,                               // maximum size
    60, TimeUnit.SECONDS,            // extra threads stop after 60 idle seconds
    new ArrayBlockingQueue<>(2));    // at most 2 tasks may wait
```

## Follow seven tasks

Seven slow tasks arrive one right after another, and none finishes in the meantime:

| Task | Threads before | Waiting before | What the pool does |
|---|---|---|---|
| 1 | 0 | 0 | Starts a thread for it |
| 2 | 1 | 0 | Starts a second thread. The core size is reached |
| 3 | 2 | 0 | Puts it in the queue |
| 4 | 2 | 1 | Puts it in the queue. The queue is now full |
| 5 | 2 | 2 | Starts an extra thread, which runs task 5 |
| 6 | 3 | 2 | Starts another. The maximum of 4 is reached |
| 7 | 4 | 2 | Refuses it: `execute` throws `RejectedExecutionException` |

Two things surprise people. The pool adds threads above the core size only when the **queue is full**. And tasks 5 and 6 start before tasks 3 and 4, which arrived earlier.

Refusing task 7 looks bad, but it is the protection. One caller gets a quick "try later", and six tasks still finish. Without a limit, all seven suffer. Instead of an exception you can choose `CallerRunsPolicy`: the thread that submitted the task runs it itself, which slows down the source of the work.

## How many threads?

It depends on what the tasks do.

- **They compute all the time:** about one thread per core. More threads only take turns.
- **They mostly wait**, for a database for example: more, because a waiting thread does not use its core. A common estimate is `cores × (1 + waiting time / computing time)`. With 8 cores, 90 ms of waiting and 10 ms of computing, that is 8 × (1 + 9) = 80.

Treat this as a starting point and then measure. The database may allow far fewer connections than that.

## A common mistake

`Executors.newFixedThreadPool(10)` looks safe, because it has only 10 threads. But its queue has **no limit**. If tasks arrive faster than they finish, the queue grows until memory runs out, and long before that every task waits a very long time. The number of threads was limited, but the work was not. Give the queue a size.

A second trap: a task that waits for another task **in the same pool**. If every thread is waiting like this, nobody is left to run the tasks they wait for, and the pool is stuck forever.

## Say it in one breath

"A pool keeps threads alive and reuses them, so I do not pay to create one per task. More importantly, it limits how many tasks run at once, and the others wait in a queue. The queue needs a limit too, or memory runs out. When both are full the pool refuses new work, and that keeps the server alive."
