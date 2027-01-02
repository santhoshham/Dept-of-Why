+++
title = "If Rust is safe, why does it have an unsafe keyword?"
difficulty = "hard"
important = false
tags = ["unsafe", "memory", "fundamentals"]
author = "santhosh"

[[points]]
say = "Some correct things cannot be proved by the compiler, such as talking to hardware or calling C code"
words = ["hardware|c code|c library|operating system|device|other language", "prove|check|verify|know"]

[[points]]
say = "unsafe allows a few extra operations, such as following a raw pointer"
words = ["raw pointer|extra operations|few operations|five|extra abilities|extra powers"]

[[points]]
say = "It does not switch off the borrow checker or the type checks"
words = ["not switch off|not turn off|not disable|does not remove|still check|still active|still on|still work"]

[[points]]
say = "The responsibility moves to the programmer, who must make sure the rules hold"
words = ["programmer|responsib|promise|you must|i promise|by hand|developer"]

[[points]]
say = "Keep it small and wrap it in a safe function, as Vec does"
words = ["wrap|safe function|safe interface|safe api|small|hidden inside"]

[why]
reason = "A language that promises safety and has an unsafe keyword seems to contradict itself."
satisfies = "Finding the exact border of Rust's guarantees, and who is responsible beyond it."
adds = "You can say what unsafe allows, what it leaves on, and how a small unsafe core is wrapped safely."
importance = "The reader would either distrust every guarantee or use unsafe to silence the compiler."
+++

Rust promises no use after free, no data races and no reading past the end of an array. Yet the language has a keyword called `unsafe`, and the standard library uses it a lot.

Doesn't that make the promise worthless? What does `unsafe` allow, and what does it not?

<!-- answer -->

**Short answer:** the compiler accepts only code it can **prove** to be safe. Some code is correct, but the proof is beyond the compiler. `unsafe` marks a place where the programmer says "I have checked this myself". It allows a few extra operations and switches off nothing else. The promise becomes: if there is a memory bug, its cause is in or near those marked places, not anywhere in the program.

## Start from the problem

The compiler can answer "safe" only if it is sure. So there are three groups of programs:

```text
1. provably safe             accepted
2. safe, but not provable    rejected, although it is correct
3. really unsafe             rejected
```

A compiler that never accepts group 3 must also reject some of group 2, because it cannot tell them apart. Usually you rewrite the code and move on. But some things **cannot** be moved into group 1:

- **Hardware.** "Writing to address 0x4000 turns on the light." The compiler knows nothing about your device.
- **The operating system and C libraries.** Their code was not checked by Rust, so the compiler cannot know what they do.
- **The building blocks themselves.** A `Vec` manages a block of memory where some slots are filled and others are not. "The first `len` slots are filled" is a fact that only the author knows.

Something at the bottom has to do these jobs. There were two options: write that part in C, or allow it in Rust, but **visibly**. Rust chose the second.

## What it allows

Inside `unsafe { }` you can do five more things:

1. Follow a **raw pointer** (`*const T` or `*mut T`), a plain address without any guarantee
2. Call a function that is marked `unsafe`
3. Read or change a global variable that can change (`static mut`)
4. Implement a trait that is marked `unsafe`, such as `Send`
5. Read a field of a `union`

That is the full list. The borrow checker still checks references, types are still checked, and `v[10]` still panics when it is out of range.

## An example: two halves of a slice

You want to change both halves of an array at the same time. They do not overlap, so it is safe. But the compiler sees two mutable borrows of the same slice and refuses. That is group 2. The standard library solves it with `split_at_mut`, and a simple version looks like this:

```rust
fn split(slice: &mut [i32], mid: usize) -> (&mut [i32], &mut [i32]) {
    let len = slice.len();
    let start = slice.as_mut_ptr();              // the raw address of the first element
    assert!(mid <= len);                         // the check that makes the rest true

    // SAFETY: mid <= len, so both parts are inside the slice,
    // and 0..mid and mid..len do not overlap.
    unsafe {
        (
            std::slice::from_raw_parts_mut(start, mid),
            std::slice::from_raw_parts_mut(start.add(mid), len - mid),
        )
    }
}

fn main() {
    let mut numbers = [1, 2, 3, 4];
    let (left, right) = split(&mut numbers, 2);
    left[0] = 10;
    right[0] = 30;
    println!("{numbers:?}");                     // [10, 2, 30, 4]
}
```

Look at how the pieces work together:

| Piece | Its job |
|---|---|
| `assert!(mid <= len)` | Makes sure the claim is true, whatever the caller passes in |
| `// SAFETY:` comment | Writes down the proof that the compiler could not find |
| `unsafe { }` | Marks the lines that depend on that proof |
| `fn split` without `unsafe` | Callers need to know nothing; they cannot misuse it |

This is the normal pattern: a **small** unsafe core inside a **safe function**. `Vec`, `String`, `Rc` and `Mutex` are all built like this.

## So is the promise worthless?

No, for a practical reason. In C, a memory bug can be caused by any line of the program. In Rust you review the unsafe blocks and the code they rely on. That may be a few dozen lines instead of a million.

But the promise does depend on people. If the author of an unsafe block is wrong, safe code that uses it can crash too. Such bugs have been found, even in the standard library. The tool **Miri** runs your tests and reports many of these mistakes.

## A common wrong answer

"`unsafe` turns off the borrow checker." It does not. And it does not mean that the code **is** dangerous. It means that the compiler cannot check it, so a person must.

Another mistake is using `unsafe` to silence a borrow checker error. Most of the time the compiler has found a real problem, and now it is hidden.

## Say it in one breath

"The compiler only accepts what it can prove, and some correct code can't be proved, like talking to hardware or calling C code. Unsafe allows a few extra operations, mainly following raw pointers, and does not turn off the borrow checker. The programmer takes responsibility for those lines. So you keep the block small and wrap it in a safe function, the way Vec does."
