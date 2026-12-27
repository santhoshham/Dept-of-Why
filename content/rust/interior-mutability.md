+++
title = "How can Rust change data through a shared reference without breaking its own rules?"
difficulty = "hard"
important = false
tags = ["borrowing", "smart-pointers", "memory"]
author = "santhosh"

[[points]]
say = "Interior mutability means changing a value through a shared reference, with no &mut"
words = ["shared|immutable ref|not mutable"]

[[points]]
say = "The rule of many readers or one writer still holds: it is checked while the program runs, not by the compiler"
words = ["run time|runtime|while the program runs|when the program runs"]

[[points]]
say = "Cell never gives a reference to its contents: values are copied or moved in and out"
words = ["copy|copies|copied|moved in|swap|replace|get and set"]

[[points]]
say = "RefCell counts readers and writers, and panics if a writer overlaps another borrow"
words = ["panic|crash"]

[[points]]
say = "Mutex is the version for threads: a second thread waits until the lock is free"
words = ["wait|block|lock"]

[why]
reason = "Some correct programs must change shared data, which the borrowing rules seem to forbid."
satisfies = "Showing that the rule still holds, only checked at another time or in another way."
adds = "You can choose between Cell, RefCell and Mutex and predict which one can panic or block."
importance = "Shared data would stay read-only in the reader's mind, and RefCell panics would be a mystery."
+++

Rust's borrowing rules say that you cannot change a value through a plain `&` reference. Yet `Rc<RefCell<Vec<T>>>` lets several owners push to the same vector, and a method that takes `&self` can still update a number kept in a `Cell`.

How is that allowed, what does each of `Cell`, `RefCell` and `Mutex` do, and what can still go wrong?

<!-- answer -->

**Short answer:** **interior mutability** means changing a value through a shared reference (`&T`), with no `&mut`. The borrowing rule, many readers or one writer, is not switched off. These types only change how it is kept: `Cell` never gives out a reference to its contents, `RefCell` checks the rule at run time and panics if it is broken, and `Mutex` makes a second thread wait.

## Start from the problem

At any moment a value may have many shared references (`&T`, read only) or one exclusive reference (`&mut T`), never both. Normally the compiler checks this before the program runs. In two common cases that check is too strict:

- **Several owners.** `Rc<T>` gives every owner only a `&T`, because the compiler cannot know which owner will use the value at which moment.
- **A method that takes `&self` but must record something**, such as a count of calls or a cached result.

In both cases a plain field is rejected:

```text
error[E0594]: cannot assign to `self.hits`, which is behind a `&` reference
```

## The three types

A **guard** is a small value that gives access to the data and, when it is dropped (for example at the end of its scope), gives that access back.

| Type | How you reach the value | How the rule is kept | What happens if it would be broken | Can several threads use it? |
|---|---|---|---|---|
| `Cell<T>` | `get()` copies the value out and `set()` puts a new one in | No reference to the inside ever exists, so nobody can be reading while it changes | It cannot be broken | No |
| `RefCell<T>` | `borrow()` returns a reader guard, `borrow_mut()` a writer guard | A counter of the guards that are alive, checked on every call | The call panics | No |
| `Mutex<T>` | `lock().unwrap()` returns a guard | A lock: one guard at a time | The second thread waits | Yes |

`Cell::get` needs a type that is `Copy`, such as a number or a `bool`. For other types, `replace` and `take` move a whole value in or out. A `Cell<u32>` is the same size as a `u32`, so it costs nothing extra. A `RefCell` is a little bigger, because it stores its counter beside the value.

## One program with `Cell` and `RefCell`

```rust
use std::cell::{Cell, RefCell};
use std::rc::Rc;

fn main() {
    let hits = Cell::new(0);                      // note: not declared `mut`
    hits.set(hits.get() + 1);                     // copy the value out, put a new value in
    assert_eq!(hits.get(), 1);

    let log = Rc::new(RefCell::new(Vec::new()));  // one Vec with two owners
    let log2 = Rc::clone(&log);

    log.borrow_mut().push("start");               // a writer, released at the end of this line
    log2.borrow_mut().push("stop");               // allowed: the first writer is already gone

    let first = log.borrow();                     // reader 1, kept alive in a variable
    let second = log2.borrow();                   // reader 2: many readers are allowed
    assert!(log.try_borrow_mut().is_err());       // a writer is refused while readers exist
    // log.borrow_mut().push("again");            // this line compiles, and panics when it runs
    assert_eq!(first.len() + second.len(), 4);    // each reader sees both entries
}
```

## Watch `RefCell` count

`log` and `log2` point to the same `RefCell`, so they share one counter.

| Line | Readers alive | Writers alive | Result |
|---|---|---|---|
| `log.borrow_mut().push("start")` | 0 | 1 during the line, then 0 | Allowed. The guard is dropped at the end of the line |
| `log2.borrow_mut().push("stop")` | 0 | 1 during the line, then 0 | Allowed. No other guard is alive |
| `let first = log.borrow()` | 1 | 0 | Allowed. The variable keeps the guard alive |
| `let second = log2.borrow()` | 2 | 0 | Allowed. Any number of readers |
| `log.try_borrow_mut()` | 2 | 0 | Refused with `Err`: a writer needs both numbers to be 0 |
| `log.borrow_mut()`, the commented line | 2 | 0 | Panics with `RefCell already borrowed` (the message in Rust 1.100) |

This is the same rule the compiler applies to ordinary references. The difference is when a mistake is found: on the day that line runs, not on the day you compile.

## Why this is not cheating: `UnsafeCell`

The compiler assumes that data behind a `&T` does not change, and it optimises the program using that assumption. One standard library type is the exception: `UnsafeCell<T>` tells the compiler that its contents may change through a shared reference. `Cell`, `RefCell`, `Mutex` and the atomic types each wrap an `UnsafeCell` and add their own way of keeping the rule. Changing data behind a `&` in any other way is **undefined behaviour**: the compiler is then free to produce a program that does anything.

## Across threads

The counter inside a `RefCell` is a plain number, so two threads could both be told "no writer yet" at the same moment. For that reason the compiler does not let a `Cell` or a `RefCell` be shared between threads. Use these instead:

- `Mutex<T>`: one thread at a time, and the others wait.
- `RwLock<T>`: many readers or one writer, like `RefCell`, but a thread waits where `RefCell` would panic.
- Atomic types such as `AtomicU32`: the thread-safe relative of `Cell` for a single number.

The usual pairs are `Rc<RefCell<T>>` on one thread and `Arc<Mutex<T>>` across threads.

## A common mistake

Keeping a guard alive while calling code that borrows again. A typical case is a loop over `list.borrow().iter()` whose body calls a function that does `list.borrow_mut()`. It compiles, and it panics the first time that path runs. Keep borrows short: copy out what you need, or let the guard drop before the next call.

A second mistake is using `RefCell` to silence the borrow checker. Each use turns a compile-time error into a possible run-time panic, so first try to restructure the code.

## Say it in one breath

"Interior mutability means changing a value through a shared reference. The rule of many readers or one writer still holds, but it is enforced differently: `Cell` only copies values in and out, `RefCell` checks borrows at run time and panics if they overlap, and `Mutex` makes other threads wait. All of them are built on `UnsafeCell`, and I use `Rc<RefCell<T>>` on one thread and `Arc<Mutex<T>>` across threads."
