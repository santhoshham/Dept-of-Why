+++
title = "Why does Rust ask for lifetimes, and what do they really promise?"
difficulty = "medium"
important = true
tags = ["lifetimes", "borrowing", "references"]
author = "santhosh"

[[points]]
say = "A lifetime is the part of the program during which a reference is valid"
words = ["valid|how long|scope|region|span|alive|live|duration"]

[[points]]
say = "The borrow checker uses lifetimes to prove that no reference outlives its data (no dangling references)"
words = ["outlive|dangling|borrow checker|freed memory|use after free|longer than"]

[[points]]
say = "longest is rejected because its signature does not say whether the result borrows from a or from b"
words = ["signature|whether|ambiguous|either|cannot tell|can't tell|cant tell|doesn't know|does not know|cannot know|can't know|which input|which one|which of|which argument|which parameter|which reference|from a or|a or b"]

[[points]]
say = "The fix: give both inputs and the output the same lifetime parameter, 'a"
words = ["same lifetime|lifetime parameter|lifetime param|annotat|generic lifetime|explicit lifetime|named lifetime|lifetime specifier|a a str|all three"]

[[points]]
say = "The result may then be used only while both inputs are still alive (the shorter one wins)"
words = ["while both|as long as both|both are alive|both are valid|both inputs are|both arguments are|both live|shorter|shortest|smaller|smallest|minimum|overlap|intersection"]

[why]
reason = "Lifetime errors talk about something you never wrote, so they seem to come from nowhere."
satisfies = "Understanding how the compiler proves that a reference is still valid."
adds = "You can read a lifetime as a promise between a function and its caller, and write one when it is needed."
importance = "Borrowing would be only half explained: you would know the rule but not how it works across functions."
+++

This function does not compile:

```rust
fn longest(a: &str, b: &str) -> &str {
    if a.len() > b.len() { a } else { b }
}
```

Why does the compiler reject it, what is a lifetime, and how do you fix the function?

<!-- answer -->

**Short answer:** a **lifetime** is the part of the program during which a reference is valid. The compiler rejects `longest` because the returned reference could point into `a` or into `b`, and the signature (the function's first line, with its parameter and return types) does not say which. Without that, the compiler cannot check that callers use the result safely. The fix is to add a lifetime parameter that ties the two inputs and the output together.

## Start from the problem

A reference is a pointer to data that something else owns. If the owner is dropped while the reference still exists, the reference points at freed memory. That is a **dangling reference**. In C, code like this compiles and then crashes or corrupts memory while it runs.

Rust has no garbage collector to keep the data alive. Instead, a part of the compiler called the **borrow checker** proves, before the program runs, that every reference is used only while its data is still alive. Lifetimes are how it describes "how long". They exist only while the program is compiled, so they cost nothing at runtime.

## Why `longest` is rejected

The compiler checks each function on its own. When it checks code that calls `longest`, it reads only the signature of `longest`, not the body. So the signature has to answer one question: how long is the returned reference valid?

`fn longest(a: &str, b: &str) -> &str` does not answer it. The result might borrow from `a` or from `b`, and those two can live for different lengths of time. The compiler says so (the message is shortened here):

```text
error[E0106]: missing lifetime specifier
help: this function's return type contains a borrowed value, but the
      signature does not say whether it is borrowed from `a` or `b`
```

## The fix

```rust
fn longest<'a>(a: &'a str, b: &'a str) -> &'a str {
    if a.len() > b.len() { a } else { b }
}
```

- `<'a>` declares a lifetime named `'a`. The name is your choice; it must start with an apostrophe.
- Putting `'a` on both inputs and on the output says: the result borrows from `a` or `b`, so it may be used only while **both** of them are still alive.

## Watch the compiler use that promise

This caller uses the fixed `longest` from above. It is wrong on purpose and does not compile:

```rust
fn main() {
    let result;
    {
        let short = String::from("hi");
        result = longest("hello", &short);   // result may borrow from `short`
    }                                        // `short` is dropped here
    println!("{result}");                    // error: `short` does not live long enough
}
```

| Line | What happens | Can `result` be used safely? |
|---|---|---|
| `let short = String::from("hi");` | `short` owns the text `hi` | It has no value yet |
| `result = longest("hello", &short);` | The signature says the result is valid only while both arguments are. `"hello"` is valid for the whole program. `short` is valid until the closing `}`. The shorter one wins. | Yes, until the closing `}` |
| `}` | `short` is dropped and its memory is freed | No, not from here on |
| `println!("{result}");` | `result` is used after `short` is gone | No. The compiler reports error E0597 |

If this program could run, `longest` would return `"hello"`, which is still valid. The compiler rejects it anyway. It does not run the code or look inside `longest`. It trusts the signature, and the signature says the result might come from `short`.

To fix the caller, move the `println!` inside the inner block, or create `short` in the outer block.

## Why you rarely write lifetimes

Most functions that use references need no annotation. The compiler fills in the lifetimes with three **elision rules** ("elision" means leaving something out):

1. Each reference parameter gets its own lifetime.
2. If there is exactly one input lifetime, every returned reference gets it. In `fn first_word(s: &str) -> &str`, the result can only come from `s`.
3. If one parameter is `&self` or `&mut self`, every returned reference gets the lifetime of `self`.

`longest` has two reference parameters and no `self`. Rule 1 gives them two different lifetimes, and rules 2 and 3 do not apply. The output is left without a lifetime, so you have to write it yourself.

## Structs that hold references

A struct that stores a reference needs a lifetime parameter too. It tells the compiler that the struct must not outlive the data it borrows:

```rust
struct Parser<'a> {
    input: &'a str,    // a Parser cannot outlive the text it points to
}
```

## What an interviewer may ask next

- **What is `'static`?** A `'static` reference can be valid for the whole run of the program. String literals are `&'static str`, because their bytes are stored in the program file.
- **What does the bound `T: 'static` mean?** That the type holds no short-lived borrows. Owned types such as `String` satisfy it, so it does not mean "this value lives forever".
- **What if the lifetimes get too hard?** Return an owned value such as `String` instead of a reference. It is often the simpler design.

## A common mistake

Thinking that a lifetime annotation keeps data alive for longer. It never does. An annotation only describes how the lifetimes of several references relate, so the compiler can reject code that would leave a dangling reference. If the data does not live long enough, the fix is to change where the data lives, not to add more annotations.

## Say it in one breath

"A lifetime is how long a reference stays valid, and the borrow checker uses lifetimes to prove that no reference outlives its data. `longest` fails because its signature does not say whether the result borrows from `a` or from `b`. Giving both inputs and the output the same lifetime parameter tells the compiler the result is valid only while both inputs are."
