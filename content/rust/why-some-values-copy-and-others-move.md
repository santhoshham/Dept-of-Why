+++
title = "Why does Rust copy an i32 but move a String?"
difficulty = "easy"
important = false
tags = ["ownership", "memory", "traits"]
author = "santhosh"

[[points]]
say = "Both assignments copy the bytes on the stack; the difference is whether the old variable may still be used"
words = ["bytes|bits|stack", "old variable|original|still use|still usable|still be used|both variables|both can|unusable|stay usable|stays usable"]

[[points]]
say = "An i32 is complete in itself, so two copies are independent"
words = ["independent|complete|whole value|nothing else|no pointer|owns nothing|no heap"]

[[points]]
say = "A String points to heap memory, so two copies would both free it: a double free"
words = ["double free|twice|both free|two owners|free the same"]

[[points]]
say = "Copy happens by itself and is always cheap; clone is written out and may be expensive"
words = ["clone"]

[[points]]
say = "A type that must clean up (Drop) cannot be Copy"
words = ["drop|clean up|cleanup|destructor|free something|every field|all fields|all its fields"]

[why]
reason = "Two lines with the same shape behave differently, which makes ownership look inconsistent."
satisfies = "Clearing up the exception that confuses beginners right after they learn the rules."
adds = "You can look at any type and tell whether assignment copies or moves it, and what a clone will cost."
importance = "Without it, people add clone everywhere to calm the compiler and never learn what it does."
+++

This works:

```rust
let a = 5;
let b = a;
println!("{a} {b}");
```

Change `5` to `String::from("hi")` and it no longer compiles. The code has the same shape, so why does the type matter? And what is the difference between `Copy` and `Clone`?

<!-- answer -->

**Short answer:** in both cases the computer does the same thing: it copies the bytes of `a` into `b`. For a number, those bytes **are** the value, so now there are two independent values. For a `String`, the bytes are only a pointer to the text, so there would be two owners of one text, and both would free it. Rust prevents that by making `a` unusable. That is a **move**.

## Start from the problem

A variable is a place in memory with a fixed number of bytes. The cheapest way to do `let b = a` is to copy those bytes, and that is what every type does in Rust.

The important question is: **after copying the bytes, are there two complete values, or two handles to one thing?**

```text
i32:      a [ 5 ]                 b [ 5 ]                 two separate numbers

String:   a [ ptr, len 2, cap 2 ] ---+
                                     +--->  "hi" on the heap     one text, two handles
          b [ ptr, len 2, cap 2 ] ---+
```

Two numbers cannot disturb each other. Two handles are a problem, because the owner of a `String` must free the text at the end. Two owners would free it twice. That is a **double free**, and it corrupts memory.

There are three ways out:

1. **Copy the text too.** Safe, but `let b = a` could then silently copy a gigabyte. C++ does this by default.
2. **Count the owners.** Safe, but every string pays for a counter, even if it never needs one.
3. **Let only one handle stay valid.** Free of charge, and the compiler can check it.

Rust chose the third as the default, and lets you ask for the other two with `clone()` or `Rc`.

## Copy: "the bytes are the whole value"

Types where copying the bytes is enough carry the trait `Copy`: integers, floats, `bool`, `char`, shared references `&T`, and tuples or arrays made only of such types.

You can add it to your own type:

```rust
#[derive(Clone, Copy, Debug)]
struct Point { x: i32, y: i32 }       // only numbers inside, so Copy is allowed

fn main() {
    let a = Point { x: 1, y: 2 };
    let b = a;                        // copied: both are usable
    println!("{a:?} {b:?}");

    let s = String::from("hi");
    let t = s.clone();                // the text is copied because you asked for it
    println!("{s} {t}");
}
```

If you put a `String` into `Point`, the compiler refuses with error E0204, because one field is not `Copy`. In the same way, a type with its own clean-up code (the `Drop` trait) can never be `Copy`: two copies would mean the clean-up runs twice.

## Copy and Clone side by side

| Question | `Copy` | `Clone` |
|---|---|---|
| When does it happen? | By itself, on assignment and when passing to a function | Only when you write `.clone()` |
| What does it do? | Copies the bytes, nothing else | Whatever the type needs, such as copying the text |
| What does it cost? | Very little for small types | Possibly a lot |
| Can you write your own version? | No | Yes |

The idea behind this split: **an expensive step should be visible in the code.** When you see `let b = a`, you know that no heap memory is requested.

## A common mistake

Adding `.clone()` everywhere until the compiler is quiet. It works, but it often copies data for nothing. First ask whether the code only needs to **read** the value. If so, borrow it with `&`.

Another mistake is thinking that a move is expensive or that it moves the text. Only the small handle is copied, 24 bytes for a `String` on a 64-bit machine, however long the text is.

## Say it in one breath

"Assignment copies the bytes on the stack for every type. For an i32 those bytes are the whole value, so both variables stay usable. A String is a pointer to heap memory, so two copies would both free it, a double free, and Rust makes the original unusable instead. That is a move. Copy is automatic and cheap, clone is explicit and may be expensive, and a type that needs clean-up can't be Copy."
