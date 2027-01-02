+++
title = "Why does Rust have three closure traits: Fn, FnMut and FnOnce?"
difficulty = "medium"
important = false
tags = ["closures", "ownership", "traits"]
author = "santhosh"

[[points]]
say = "A closure is a function plus the variables it uses from around it"
words = ["captur|variables around|outside variable|surrounding|environment|from around it|from outside"]

[[points]]
say = "It can use a captured variable in three ways: read it, change it, or consume it"
words = ["read", "chang|mutat|modif", "consum|give away|gives away|gives it away|takes ownership|take ownership|moves it out|move out"]

[[points]]
say = "FnOnce can be called only once, because the value is gone after the first call"
words = ["once"]

[[points]]
say = "Fn can be called many times, even from several places at once; FnMut needs exclusive access"
words = ["exclusive|one at a time|mutable|mut self|only one caller|mutably", "many times|several|any number|repeatedly|shared|as often"]

[[points]]
say = "Ask for the weakest trait your function needs, so it accepts more closures"
words = ["weakest|least|accepts more|more closures|most flexible|flexible"]

[why]
reason = "Other languages have one kind of closure, so three traits look like needless complexity."
satisfies = "Showing that closures follow the same ownership rules as everything else."
adds = "You can predict which trait a closure gets from its body and ask for the right one in your own functions."
importance = "Errors about Fn and FnOnce would stay trial and error, above all with threads and callbacks."
+++

Most languages have one kind of anonymous function. Rust has three traits for them, and error messages such as "expected a closure that implements the `Fn` trait, but this closure only implements `FnOnce`".

Why is one not enough, and how do you know which one you need?

<!-- answer -->

**Short answer:** a closure can **read**, **change** or **consume** the variables it uses from outside. That decides how often, and by how many callers at once, it can be called safely. Reading allows any number of calls (`Fn`). Changing needs exclusive access during each call (`FnMut`). Consuming works only once (`FnOnce`).

## Start from the problem

A **closure** is a function written in place that can use variables around it:

```rust
let limit = 10;
let is_small = |n: i32| n < limit;    // uses limit from outside
```

The CPU only knows functions that get everything through parameters. So where does `limit` come from when `is_small` is called later?

The compiler builds a hidden struct that holds the **captured** variables, and turns the closure into a method on it. Roughly:

```rust
struct IsSmall<'a> { limit: &'a i32 }          // what the closure captured

impl<'a> IsSmall<'a> {
    fn call(&self, n: i32) -> bool { n < *self.limit }
}
```

And now the question answers itself. A Rust method can take its own data in exactly three ways: `&self`, `&mut self` or `self`. Rust has three closure traits because there are three kinds of `self`.

| What the closure does with a captured value | Hidden method takes | Trait | How often can it be called? |
|---|---|---|---|
| Only reads it | `&self` | `Fn` | Any number of times, also by several callers at once |
| Changes it | `&mut self` | `FnMut` | Any number of times, but one call at a time |
| Gives it away | `self` | `FnOnce` | Once, because afterwards the value is gone |

## One of each

```rust
fn main() {
    let name = String::from("sam");
    let greet = || println!("hi {name}");      // reads name: Fn
    greet();
    greet();                                   // fine

    let mut count = 0;
    let mut add = || count += 1;               // changes count: FnMut
    add();
    add();
    println!("{count}");                       // prints 2

    let ticket = String::from("A1");
    let hand_over = || ticket;                 // returns ticket itself: FnOnce
    println!("{}", hand_over());               // prints A1
    // hand_over();                            // error: use of moved value
}
```

You never declare which trait a closure has. The compiler looks at its body and gives it every trait that fits.

## They fit inside each other

A closure that only reads can also be used where changing is allowed, and one that can be called many times can also be called once. So every `Fn` closure is also `FnMut`, and every `FnMut` closure is also `FnOnce`.

This tells you what to ask for when **you** write a function that takes a closure: the weakest trait that still does the job, because it accepts more closures.

- You call it once: ask for `FnOnce`. Example: `Option::unwrap_or_else`.
- You call it several times, one after the other: ask for `FnMut`. Example: `Iterator::map`.
- You call it from several threads or keep shared references to it: ask for `Fn`.

## What does `move` change?

Normally a closure borrows if it can. `move` tells it to **take** the captured variables instead. You need it when the closure lives longer than the current function, for example in `thread::spawn`.

`move` does **not** make a closure `FnOnce`. `move || println!("{name}")` owns `name` but only reads it, so it is still `Fn`. The trait depends on what the body **does** with the value, not on how it got it.

## A common mistake

Asking for `Fn` everywhere because it is the shortest name. It is the strictest requirement for the caller: a closure that increases a counter would be rejected for no reason.

## Say it in one breath

"A closure is a function plus the variables it captures, stored in a hidden struct. It can read them, change them or consume them, which matches and-self, and-mut-self and self. Fn reads, so it can be called many times and shared. FnMut changes, so it needs exclusive access. FnOnce consumes, so it runs once. In a function I ask for the weakest one, so it accepts more closures."
