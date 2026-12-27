+++
title = "How can Rust stop data races before the program runs? What are Send and Sync?"
difficulty = "hard"
important = false
tags = ["concurrency", "traits", "threads"]
author = "santhosh"

[[points]]
say = "Send: a value can be safely moved to another thread"
words = ["move|transfer|sent|ownership|handed|hand over|hand off|pass"]

[[points]]
say = "Sync: a value can be safely shared between threads through a reference (&T)"
words = ["share|by reference|through a reference|via a reference|borrow|same time|concurrent|simultaneous|accessed from"]

[[points]]
say = "thread::spawn only accepts a closure that is Send, so a value that is not Send cannot go into a new thread"
words = ["closure|requires send|require send|needs send|need send|must be send|has to be send|not send|isn't send|isnt send|neither|only accepts|captur"]

[[points]]
say = "Rc's count is a plain number: two threads could change it at once, get it wrong, and free the value too early"
words = ["not atomic|non atomic|isn't atomic|isnt atomic|plain|ordinary|corrupt|wrong count|use after free|freed too early|freed while|not thread safe|isn't thread safe|unsynchron|lost update"]

[[points]]
say = "Arc changes its count with atomic operations, so it is both Send and Sync"
words = ["atomic"]

[why]
reason = "Rust claims to prevent data races while compiling, which sounds impossible until you see the mechanism."
satisfies = "Connecting ownership to safe work with several threads."
adds = "You can explain a 'cannot be sent between threads' error and find the field that causes it."
importance = "The biggest practical benefit of ownership, safe threading, would be a claim without a reason."
+++

Rust claims to prevent data races at compile time, and two marker traits do most of that work: `Send` and `Sync`.

What does each one promise, and why is `Rc<T>` rejected by `thread::spawn` while `Arc<T>` is accepted?

<!-- answer -->

**Short answer:** a type is `Send` if a value of it can be safely **moved** to another thread. A type is `Sync` if a value of it can be safely **shared** between threads through a reference (`&T`). `Rc<T>` is neither, because its reference counter is a plain number that two threads could corrupt. `Arc<T>` uses an atomic counter, so it is both.

## Start from the problem

Two threads that use the same data at the same time can corrupt it, if at least one of them writes. This is a **data race**. It is one of the worst bugs to find: the program works in every test and fails once a week in production.

Most languages leave this to documentation: "this class is not thread-safe". Nobody is forced to read it, and the compiler does not know about it.

So what would the compiler need to know in order to stop you? For each type, just two facts:

1. Is it safe to **hand it over** to another thread?
2. Is it safe for several threads to **look at it** at the same time?

These really are different questions. A `Cell` can be handed over safely, because only one thread has it afterwards. But two threads must not use the same `Cell` together, because it can be changed without a lock. Those two facts are `Send` and `Sync`.

## What kind of traits these are

- They are **marker traits**: they have no methods. Each one is only a label on a type, for the compiler to read.
- They are **auto traits**: the compiler adds the label by itself. A struct is `Send` when all of its fields are `Send`, and the same for `Sync`. One field that is not, such as an `Rc`, removes the label from the whole struct.
- Adding the label by hand needs `unsafe impl`, because you are making a promise that the compiler cannot check. `Arc` and `Mutex` do this inside the standard library.

The two traits are linked by one rule: `T` is `Sync` exactly when `&T` is `Send`. In words, sharing a value between threads is the same as sending a reference to it to another thread.

## Where the compiler checks them

`thread::spawn` runs a **closure** (a small function written in place, such as `move || { ... }`) on a new thread. It only accepts a closure that is `Send`, and a closure is `Send` only when every outside variable it uses is `Send`. So code that moves a value that is not `Send` into a new thread does not compile.

## Why `Rc` is rejected: watch the count break

`Rc<T>` lets a value have several owners. Next to the value it keeps a count of the owners. Cloning the `Rc` adds one, dropping an `Rc` subtracts one, and at zero the value is freed.

That count is a plain integer, so adding one is three steps: read the count, add one, write it back.

Suppose Rust allowed `Rc` in threads. One `Rc` exists, so the count is 1. Thread A and Thread B each clone it. There are now three owners, so the count should be 3.

| Time | Thread A | Thread B | Count in memory |
|---|---|---|---|
| 1 | Reads the count and gets 1 | Has not started yet | 1 |
| 2 | Paused, still holding 1 | Reads the count and also gets 1 | 1 |
| 3 | Adds one and writes 2 | Paused, still holding 1 | 2 |
| 4 | Finished | Adds one to its old 1 and writes 2 | 2 |

There are three owners, but the count says 2. When two of the owners are dropped, the count reaches 0 and the value is freed. The third owner still points to it. Reading through that pointer is a **use-after-free**: the program reads memory that was already given back. Rust does not compile code that could end up there.

`Arc<T>` does the same job, but it changes the count with an **atomic** operation. The read, the add and the write happen as one step that cannot be interrupted, so the count is always right. That is why `Arc<T>` is `Send` and `Sync`, as long as the `T` inside is also `Send` and `Sync`.

## Common types

| Type | Is it `Send`? | Is it `Sync`? | Why |
|---|---|---|---|
| `i32`, `String`, `Vec<T>` | Yes | Yes | They own their data and have no hidden shared state. `Vec<T>` needs `T` to qualify too |
| `Rc<T>` | No | No | Its count is not atomic, as shown above |
| `Arc<T>` | Yes | Yes | Its count is atomic. It needs `T` to be `Send` and `Sync` |
| `Cell<T>`, `RefCell<T>` | Yes, if `T` is | No | They let you change the value through a shared `&` reference with no lock, so two threads sharing one would race. Moving one to a single thread is fine |
| `Mutex<T>` | Yes, if `T` is | Yes, if `T` is `Send` | The lock lets only one thread reach the value at a time |
| Raw pointers `*const T` and `*mut T` | No | No | The compiler knows nothing about what they point to, so it assumes they are not safe |

## The usual pattern: `Arc<Mutex<T>>`

```rust
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    let counter = Arc::new(Mutex::new(0));        // a number, behind a lock, with shared ownership
    let mut handles = Vec::new();

    for _ in 0..4 {
        let counter = Arc::clone(&counter);       // one more owner, for the new thread
        handles.push(thread::spawn(move || {      // `move` sends that owner into the thread
            *counter.lock().unwrap() += 1;        // lock, add one, unlock at the end of this line
        }));
    }
    for handle in handles {
        handle.join().unwrap();                   // wait for every thread to finish
    }
    assert_eq!(*counter.lock().unwrap(), 4);      // always 4: no update is lost
}
```

Each of the two types does one job. `Arc` lets every thread own the counter. `Mutex` lets them change it one at a time.

If you replace `Arc` with `Rc` in this program, it does not compile. The error is:

```text
error[E0277]: `Rc<std::sync::Mutex<i32>>` cannot be sent between threads safely
```

## What an interviewer may ask next

- **How does `Mutex` help with `Sync`?** `Mutex<T>` is `Sync` even when `T` is only `Send`. Only one thread can reach the value at a time, so sharing the mutex is safe.
- **Is a lock guard `Send`?** No. The `MutexGuard` that `lock()` returns is not `Send`, because on some systems a lock must be released by the same thread that took it.
- **What do these traits not prevent?** They prevent **data races**: two threads using the same memory at the same time, at least one of them writing, with nothing to make them take turns. They do not prevent deadlocks (threads waiting for each other forever), or mistakes in your own logic, such as checking a value, releasing the lock, and then acting on a result that is now out of date.

## A common mistake

Thinking that `Arc` alone makes data safe to change. `Arc<T>` only shares the value, and it gives read-only access. To change the value from several threads you still need a `Mutex` (or another lock, or an atomic type) inside the `Arc`.

## Say it in one breath

"`Send` means a value can be moved to another thread, and `Sync` means it can be shared between threads by reference. The compiler works both out automatically, and `thread::spawn` requires `Send`. `Rc` is neither because its counter is not atomic and two threads could corrupt it, while `Arc` uses an atomic counter and is allowed."
