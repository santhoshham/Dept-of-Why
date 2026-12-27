+++
title = "Why does Rust have no null and no exceptions, and what does it use instead?"
difficulty = "easy"
important = true
tags = ["error-handling", "enums"]
author = "santhosh"

[[points]]
say = "Option is Some(value) or None: a value that may be missing"
words = ["none|missing|absent|no value|nothing|may not exist|might not exist|may not be there"]

[[points]]
say = "Result is Ok(value) or Err(error): an operation that may fail"
words = ["err|fail|ok"]

[[points]]
say = "Both are enums, so the compiler makes you handle the missing or failed case before you use the value"
words = ["enum|variant|compiler|compile time|type system|match|forced|forces|must handle|have to handle|has to handle"]

[[points]]
say = "The ? operator gives you the value inside on success; otherwise it returns the None or the error to the caller at once"
words = ["returns the|return the|returns it|return it|returns from|return from|returns none|return none|returns err|return err|returns an err|return an err|returns early|return early|propagat|bubble|early|caller|short circuit|exit|passes it up|pass it up"]

[[points]]
say = "The ? operator converts the error to the function's error type with the From trait when needed"
words = ["convert|conversion|from trait|coerc|maps the error|map the error"]

[why]
reason = "Missing values and errors are where programs fail most, and null hides them."
satisfies = "Understanding how Rust makes failure visible in the type of a function."
adds = "You can read from a signature what may go wrong, and pass errors on without long nested checks."
importance = "The reader would call unwrap everywhere and lose the protection the types were made to give."
+++

Rust has no `null` and no exceptions.

How do `Option` and `Result` replace them, and what exactly happens when you write `?` after an expression?

<!-- answer -->

**Short answer:** `Option<T>` is a value that may be missing, and `Result<T, E>` is an operation that may fail. Both are ordinary enums, so the compiler makes you handle the missing or failed case before you can use the value. The `?` operator is a shortcut that means "give me the value inside, or stop this function now and return the problem to my caller".

## Start from the problem

Some operations have no good answer. What is the first letter of an empty text? What number is "abc"? A function has to return **something**, and languages have tried different things:

- **A special value**, such as -1 or `null`. It looks like a normal value, so nothing reminds you to check it. Tony Hoare, who introduced the null reference in 1965, later called it his "billion-dollar mistake".
- **An exception.** It cannot be mistaken for a result, but you cannot see from the function's type that it may happen, so it is easy to forget until the program stops.

Both fail for the same reason: the **type** does not tell the truth. The function says "I return a number" when it means "I return a number, or nothing".

Rust's answer is to put the truth into the type, so the compiler can remind you. That creates a new problem: checking after every call makes code long and hard to read. The `?` operator exists to remove that cost.

## The two types

An **enum** is a type whose value is exactly one of a fixed list of **variants**.

| Type | Its two variants | Use it for | Example |
|---|---|---|---|
| `Option<T>` | `Some(value)` or `None` | A value that may be missing | The first character of a string: `Some('h')`, or `None` if the string is empty |
| `Result<T, E>` | `Ok(value)` or `Err(error)` | An operation that may fail, with the reason | `"42".parse::<i32>()` gives `Ok(42)`, and `"abc".parse::<i32>()` gives `Err(...)` |

**Why this is safer than `null`.** In a language with `null`, any variable might be `null`, and nothing makes you check. If you forget, the program crashes while it runs. In Rust, `Option<i32>` and `i32` are different types. You cannot add 1 to `Some(5)` until you take the 5 out, and taking it out makes you decide what to do about `None`.

**Why this is clearer than exceptions.** An exception can come out of any function without showing in its signature (the line that declares the function's parameters and return type). A `Result` is in the return type, so the caller can always see that the function may fail.

## Handling a `Result` by hand

```rust
fn half(text: &str) -> Result<i32, std::num::ParseIntError> {
    let n = match text.parse::<i32>() {
        Ok(value) => value,          // success: take the number out
        Err(e) => return Err(e),     // failure: stop and give the error to the caller
    };
    Ok(n / 2)
}
```

## What `?` does

`?` is that same `match`, written as one character:

```rust
fn half(text: &str) -> Result<i32, std::num::ParseIntError> {
    let n = text.parse::<i32>()?;    // Ok(v) becomes v; Err(e) returns Err(e) right here
    Ok(n / 2)
}
```

Follow two calls through it:

| Call | `text.parse::<i32>()` gives | What `?` does | What `half` returns |
|---|---|---|---|
| `half("42")` | `Ok(42)` | Takes out 42, so `n` is 42 and the function continues | `Ok(21)` |
| `half("abc")` | An `Err` holding the error "invalid digit found in string" | Returns that `Err` at once; the line `Ok(n / 2)` never runs | The same `Err` |

On an `Option` the idea is the same: `Some(v)` becomes `v`, and `None` makes the function return `None`.

```rust
fn first_upper(text: &str) -> Option<char> {
    let c = text.chars().next()?;    // empty string: return None right here
    Some(c.to_ascii_uppercase())
}
```

`first_upper("hi")` returns `Some('H')`, and `first_upper("")` returns `None`.

## Two rules for `?`

**1. The function's return type must fit.** `?` on a `Result` needs a function that returns `Result`. `?` on an `Option` needs a function that returns `Option`. In a function that returns nothing, `?` is a compile error, because there is nowhere to return the problem to. `main` is allowed to return a `Result`, so `?` can be used there too.

**2. `?` converts the error type when needed.** If the error it finds is a different type from the one the function returns, `?` converts it using the `From` trait, Rust's standard way to turn one type into another. This is why one function can use `?` on several kinds of error:

```rust
use std::error::Error;
use std::fs;

// Box<dyn Error> can hold any error type, so every `?` below can convert into it.
fn read_port(path: &str) -> Result<u16, Box<dyn Error>> {
    let text = fs::read_to_string(path)?;     // can fail with an io::Error
    let port = text.trim().parse::<u16>()?;   // can fail with a ParseIntError
    Ok(port)
}
```

## Other ways to handle them

- `match` or `if let`, when you want to write the code for both cases yourself.
- `unwrap_or(default)` gives a fallback value: `"abc".parse::<i32>().unwrap_or(0)` is `0`.
- `map` changes the value inside and leaves the empty case alone: `Some(2).map(|n| n * 10)` is `Some(20)`, and `None` stays `None`.
- `ok_or(error)` turns an `Option` into a `Result`. `.ok()` turns a `Result` into an `Option` and throws the error away.

## A common mistake

Calling `unwrap()` or `expect("message")` everywhere. They take the value out, but if it is `None` or `Err` they **panic**: the current thread stops with an error message, which usually ends the program. That brings back the crash that `Option` and `Result` were meant to prevent. They are fine in tests and quick experiments. In real code, use `?` or a fallback.

## Say it in one breath

"`Option` is `Some` or `None`, `Result` is `Ok` or `Err`, and because they are enums the compiler makes me handle both cases. The question mark takes out the success value, or returns the `None` or the error from the current function early, converting the error type with `From` if needed."
