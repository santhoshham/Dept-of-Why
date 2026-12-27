+++
title = "Why does calling an async function in Rust do nothing, and what makes it run?"
difficulty = "hard"
important = false
tags = ["async", "futures", "concurrency"]
author = "santhosh"

[[points]]
say = "A future is lazy: calling an async function runs nothing until something polls it"
words = ["lazy|nothing runs|runs nothing|does nothing|not run", "poll"]

[[points]]
say = "poll answers Ready with the result, or Pending when the future has to wait"
words = ["ready", "pending"]

[[points]]
say = "The compiler turns an async function into a state machine that remembers where it paused"
words = ["state machine"]

[[points]]
say = "A future that returns Pending keeps a waker, and calling it asks for another poll"
words = ["waker|wake"]

[[points]]
say = "An executor such as Tokio is the code that calls poll; the standard library has none"
words = ["executor|runtime|tokio"]

[why]
reason = "An async function that does nothing when you call it surprises everyone who comes from another language."
satisfies = "Understanding how one thread can look after thousands of waiting tasks."
adds = "You can explain what a future stores, who runs it, and why a blocking call inside it stops everything else."
importance = "Async code would remain magic, and its most common bugs impossible to reason about."
+++

You call an `async fn` in Rust and keep the result in a variable. None of the function's `println!` lines appear until that value is awaited.

What does calling an `async fn` really give you, what happens at each `.await`, and which piece of code actually runs the function?

<!-- answer -->

**Short answer:** calling an `async fn` runs none of its body. It returns a **future**: a value that holds work still to be done. A future moves forward only when something calls its `poll` method, and `poll` answers either `Ready(value)` or `Pending`, which means "I have to wait, ask me again later". The code that calls `poll` is called an **executor**. `.await` means: poll this inner future, and if it says `Pending`, pause this function here and give control back to the executor.

## Start from the problem

A server talks to 10,000 clients. Almost all the time it is **waiting**: for the network, for a database, for a disk.

The direct solution is one thread per client. But a thread that waits still needs its own stack and has to be managed by the operating system, and 10,000 of them add up. You pay for threads that do nothing.

What does a waiting task really need? Only two things: **where it stopped** and **the variables it still needs**. For many tasks that is a few hundred bytes. If a function could pause, save just that, and continue later, one thread could look after thousands of tasks by always running one that is ready.

A normal function cannot pause: it runs until it returns. So the compiler has to turn it into something that can, namely a value that remembers how far it got. That value is a **future**. And if functions can be paused, something must decide which one runs next. That is the **executor**.

## Three words first

- **Future**: any type that implements the `Future` trait. The trait has one method, `poll`, which asks the future to run as far as it can right now.
- **Executor** (also called a runtime): the loop that owns futures and calls `poll` on them. Rust's standard library does not contain one. Most programs use a library for it, and Tokio is the common choice.
- **Waker**: a handle that the executor passes into every `poll`. A future that returns `Pending` keeps it. When the wait is over, somebody calls `wake()` on it, and that tells the executor to poll this future again.

## A complete program with its own executor

This program uses only the standard library. `block_on` is a very small executor, and `Countdown` is a future written by hand.

```rust
use std::future::Future;
use std::pin::{pin, Pin};
use std::sync::Arc;
use std::task::{Context, Poll, Wake, Waker};
use std::thread::{self, Thread};

struct Countdown(u32);                          // a future written by hand

impl Future for Countdown {
    type Output = &'static str;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output> {
        if self.0 == 0 {
            return Poll::Ready("done");         // finished: hand over the result
        }
        println!("  countdown: {} left, not ready", self.0);
        self.0 -= 1;
        cx.waker().wake_by_ref();               // ask to be polled again (a real timer would call this later)
        Poll::Pending                           // not finished: give control back
    }
}

async fn job() -> u32 {
    println!("  job: started");
    let word = Countdown(2).await;              // may pause here and return to the executor
    println!("  job: countdown said {word}");
    42
}

struct ThreadWaker(Thread);                     // a waker that wakes the executor's thread

impl Wake for ThreadWaker {
    fn wake(self: Arc<Self>) {
        self.0.unpark();
    }
}

fn block_on<F: Future>(future: F) -> F::Output {
    let mut future = pin!(future);              // Pin: a promise not to move the future in memory any more
    let waker = Waker::from(Arc::new(ThreadWaker(thread::current())));
    let mut cx = Context::from_waker(&waker);
    let mut polls = 0;
    loop {
        polls += 1;
        println!("executor: poll #{polls}");
        match future.as_mut().poll(&mut cx) {
            Poll::Ready(value) => return value, // the whole future is finished
            Poll::Pending => thread::park(),    // sleep until the waker is called
        }
    }
}

fn main() {
    let future = job();                         // builds the future; runs none of its body
    println!("main: future created, nothing has run yet");
    let answer = block_on(future);
    println!("main: answer = {answer}");
}
```

It prints:

```text
main: future created, nothing has run yet
executor: poll #1
  job: started
  countdown: 2 left, not ready
executor: poll #2
  countdown: 1 left, not ready
executor: poll #3
  job: countdown said done
main: answer = 42
```

## What happened, poll by poll

| Poll | What runs | What `poll` returns | What the future remembers afterwards |
|---|---|---|---|
| None yet | Only `job()` is called, which builds the future | Nothing: nobody has polled | "I am at the start" |
| 1 | `job` prints "started", reaches the `.await`, and polls a `Countdown` that has 2 left | `Pending` | "I am paused at the `.await`", plus a `Countdown` with 1 left |
| 2 | `job` continues at the `.await` and polls the same `Countdown`, which has 1 left | `Pending` | "I am paused at the `.await`", plus a `Countdown` with 0 left |
| 3 | The `Countdown` returns `Ready("done")`, so `job` goes on to its last line | `Ready(42)` | "I am finished" |

The line "main: future created" is printed before "job: started". This is what **lazy** means: a future does nothing until it is polled. Also, "job: started" is printed once only. Poll 2 did not start the function again. It continued from the place where poll 1 stopped.

## What the compiler builds from an `async fn`

To continue from the middle of a function, the future has to remember where it stopped and the values of its local variables. The compiler does this by turning the function into a **state machine**: one value that is always in exactly one of a few named states. Written by hand and simplified, `job` looks like this:

```rust
enum Job {
    Start,                                      // created, never polled
    Waiting(Countdown),                         // paused at the .await, keeping the inner future
    Done,                                       // has already returned Ready
}

impl Future for Job {
    type Output = u32;

    fn poll(mut self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<u32> {
        loop {
            match &mut *self {
                Job::Start => {
                    println!("  job: started");
                    *self = Job::Waiting(Countdown(2));     // move on to the next state
                }
                Job::Waiting(inner) => match Pin::new(inner).poll(cx) {
                    Poll::Pending => return Poll::Pending,  // inner is not ready, so we are not ready
                    Poll::Ready(word) => {
                        println!("  job: countdown said {word}");
                        *self = Job::Done;
                        return Poll::Ready(42);
                    }
                },
                Job::Done => panic!("polled after it finished"),
            }
        }
    }
}
```

A paused future is just this one value. It needs no stack of its own, and that is why a single thread can look after a very large number of them.

## What a real executor adds

`block_on` runs one future, and `Countdown` wakes itself at once, so the loop never really sleeps. A real executor such as Tokio does two more things:

- **It runs many tasks.** It keeps a queue of futures that are ready to be polled. Calling `wake()` puts that one future back in the queue, so a waiting future is never polled without a reason.
- **It connects wakers to the operating system.** When a read from a network socket has no data yet, the future returns `Pending` and its waker is stored next to the socket. The executor asks the operating system which sockets have data and calls `wake()` for those. While nothing is ready, the thread sleeps and uses no CPU.

## A common mistake

**Blocking inside async code.** A future gives control back only at an `.await`. A call such as `std::thread::sleep`, or a long calculation, keeps the executor's thread busy, so no other future on that thread can be polled. Use the async version (in Tokio, `tokio::time::sleep`) or move heavy work to another thread.

## Say it in one breath

"An async function returns a future, and a future is lazy: nothing runs until an executor polls it. Each poll runs the code up to the next await that cannot finish, saves its position in a state machine that the compiler generated, and returns Pending; when the work is finished it returns Ready with the result. The waker tells the executor when to poll again, and since the standard library has no executor, I use one such as Tokio."
