+++
title = "Why does Rust need Box, Rc and Arc if every value has one owner?"
difficulty = "medium"
important = true
tags = ["smart-pointers", "memory", "concurrency"]
author = "santhosh"

[[points]]
say = "Box gives a heap value exactly one owner"
words = ["one owner|single owner|sole owner|only owner|unique owner|unique ownership|owned by one|exclusive owner"]

[[points]]
say = "Rc keeps a reference count, so one value can have several owners"
words = ["count|refcount", "several|many|multiple|share|more than one"]

[[points]]
say = "Rc works on one thread only"
words = ["one thread|single thread|same thread|not thread safe|isn't thread safe|not safe across threads|not atomic|non atomic"]

[[points]]
say = "Arc changes the count with atomic operations, so the owners can be on different threads"
words = ["atomic|thread safe|across threads|between threads|different threads|multiple threads|many threads"]

[[points]]
say = "To change the shared value, put a RefCell (one thread) or a Mutex (many threads) inside"
words = ["refcell|mutex|interior mutability|rwlock|lock"]

[why]
reason = "One owner per value is not enough for trees, shared data or threads, so the rule needs planned ways out."
satisfies = "Knowing what to do when plain ownership does not fit the data."
adds = "You can pick the cheapest pointer that solves your problem and explain what the dearer ones add."
importance = "Readers would reach for Arc everywhere, or decide that Rust cannot express shared data."
+++

Rust has three common smart pointers that put a value on the heap: `Box<T>`, `Rc<T>` and `Arc<T>`.

What does each one do, and how do you decide which to use?

<!-- answer -->

**Short answer:** all three point to a value stored on the heap and free it automatically. The difference is how many owners the value can have. `Box<T>` has exactly one owner. `Rc<T>` allows several owners on one thread. `Arc<T>` allows several owners on different threads.

## Start from the problem

In Rust a value has one **owner**, the variable responsible for it, and it is freed when that owner ends. A normal local variable already works like that, so why would you need a pointer type? Because three situations do not fit:

1. **The size is not known, or the value must live elsewhere.** The compiler has to know how big each local variable is. A tree node that contains tree nodes has no fixed size. Put the inner node on the heap and keep only a pointer, and the size is known again. That is `Box`.
2. **There is no single clear owner.** Two parts of a program use the same data, and you cannot say which one finishes last. Then the compiler cannot know when to free it, so somebody has to **count** at run time: free it when the last user is gone. That is `Rc`.
3. **Those users are on different threads.** Now two threads may change the counter at the same moment, and a plain counter can get it wrong. So the counting must be done in a way that cannot be interrupted. That is `Arc`.

Each step solves a new problem and costs a little more. That is why there are three types.

## Two words first

- The **heap** is memory the program asks for while it runs. A value there stays until something frees it.
- A **smart pointer** is a pointer that also does a job for you. Here the job is freeing the heap value at the right time.

## `Box<T>`: one owner

`Box::new(5)` puts `5` on the heap and gives you the only pointer to it. When the box goes out of scope, the value is freed.

Use it for:

- **A type that contains itself**, such as a list or tree node. Without a `Box`, the compiler cannot work out the size: a node holds a node, which holds a node, with no end. A `Box` is always the size of one pointer, so the size is known.
- **A trait object** such as `Box<dyn Error>`, which means "some error type, decided while the program runs".

A list type that contains itself looks like this:

```rust
enum List {
    Node(i32, Box<List>),   // a number, then a pointer to the rest of the list
    End,
}
```

## `Rc<T>`: many owners on one thread

`Rc` stands for "reference counted". Next to the value on the heap it keeps a number: how many owners exist right now. `Rc::clone` copies only the pointer, not the data, and adds one. Dropping an `Rc` subtracts one. When the number reaches zero, the value is freed.

```rust
use std::rc::Rc;

fn main() {
    let a = Rc::new(String::from("hi"));     // count = 1
    let b = Rc::clone(&a);                   // count = 2, the text is not copied
    println!("{}", Rc::strong_count(&a));    // prints 2
    drop(a);                                 // count = 1
    println!("{b}");                         // prints "hi": the text is still alive
}                                            // b is dropped: count = 0, "hi" is freed
```

| Step | Code | Count after this step | Is `"hi"` still in memory? |
|---|---|---|---|
| 1 | `let a = Rc::new(...)` | 1 | Yes |
| 2 | `let b = Rc::clone(&a)` | 2 | Yes |
| 3 | `drop(a)` | 1 | Yes, `b` still owns it |
| 4 | `b` goes out of scope | 0 | No, it is freed now |

## `Arc<T>`: many owners on many threads

`Arc` stands for "atomically reference counted". It works like `Rc`, but it changes the count with **atomic** operations. An atomic operation cannot be interrupted halfway, so two threads changing the count at the same time cannot corrupt it.

**Why is `Rc` not enough?** Its count is a plain number. If two threads cloned the same `Rc` at the same moment, both could read a count of 1 and both write 2. Now there are three owners (the original and two clones) but the count says 2, so the value would be freed while one owner still uses it. The compiler prevents this: moving an `Rc` into another thread is a compile error.

```rust
use std::sync::Arc;
use std::thread;

fn main() {
    let shared = Arc::new(vec![1, 2, 3]);    // count = 1
    let for_thread = Arc::clone(&shared);    // count = 2
    let handle = thread::spawn(move || {     // the clone moves into the new thread
        println!("{:?}", for_thread);        // prints [1, 2, 3]
    });
    handle.join().unwrap();                  // wait for the thread to finish
    println!("{:?}", shared);                // the main thread can still read it
}
```

## Side by side

| Feature | `Box<T>` | `Rc<T>` | `Arc<T>` |
|---|---|---|---|
| Number of owners | One | Many | Many |
| Can it go to another thread? | Yes, if the value inside can | No, it is a compile error | Yes, if the value inside is safe to share between threads |
| Extra cost | None beyond getting the heap memory | A counter changed with ordinary add and subtract | A counter changed with slower atomic operations |
| When the value is freed | When its one owner is dropped | When the count reaches zero | When the count reaches zero |

Do not use `Arc` everywhere "to be safe". Atomic operations are slower than ordinary ones, so `Rc` is the better choice when the data stays on one thread.

## Changing the shared value

`Rc` and `Arc` give read-only access. With several owners, one could change the value while another is reading it. To change shared data, put a type inside that checks access while the program runs:

- `Rc<RefCell<T>>` on one thread. `RefCell` checks the borrowing rules (many readers or one writer) at runtime, and stops the program with an error if they are broken.
- `Arc<Mutex<T>>` across threads. `Mutex` is a lock that lets one thread in at a time.

## A common mistake

**Building a cycle.** If `a` owns `b` and `b` owns `a` through `Rc`, neither count can reach zero, so the memory is never freed. For a pointer that goes back, such as a child pointing to its parent, use `Weak<T>`. A `Weak` pointer does not count as an owner.

## Say it in one breath

"`Box` is a single owner of a heap value. `Rc` adds a reference count so several owners on one thread can share the value, and `Arc` makes that count atomic so the owners can be on different threads. To change shared data I combine them with `RefCell` or `Mutex`."
