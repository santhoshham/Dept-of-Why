+++
title = "Why does Rust have two ways to fail, panic and Result, and when do you use each?"
difficulty = "medium"
important = false
tags = ["error-handling", "enums"]
author = "santhosh"

[[points]]
say = "There are two different kinds of failure: expected problems and bugs"
words = ["expected|normal|can happen|will happen", "bug|programming mistake|broken assumption|should never|impossible"]

[[points]]
say = "Return a Result for expected problems, so the caller can decide what to do"
words = ["result", "caller|decide|handle|retry|recover"]

[[points]]
say = "Panic when the program has a bug and continuing could do damage"
words = ["panic", "bug|continu|damage|stop|wrong state"]

[[points]]
say = "A panic unwinds the stack: values are dropped, and then that thread ends"
words = ["unwind|dropped|drops|clean up|cleaned up", "thread|program"]

[[points]]
say = "unwrap turns an error into a panic"
words = ["unwrap|expect("]

[why]
reason = "Knowing how Result works does not tell you when stopping the program is the better choice."
satisfies = "Judgement about failure, which goes beyond the mechanics of Option and Result."
adds = "You can sort any failure into 'expected' or 'bug' with one test: can the caller do something about it?"
importance = "Libraries would crash their users' programs, or hide real bugs behind error values."
+++

`"abc".parse::<i32>()` gives you an `Err` value. `v[10]` on a vector with 3 elements stops the whole program with a **panic**.

Both are failures. Why did Rust not choose one way, and how do you decide which to use in your own code?

<!-- answer -->

**Short answer:** because there are two different kinds of failure. Some are **expected**: a file is missing, a user typed letters instead of a number. The code around it can react, so return a `Result`. Others mean the program itself has a **bug**: some fact it relied on is false. No caller can repair that, so stop with a panic before more damage is done.

## Start from the problem

Imagine there were only one way to fail.

**Only `Result`.** Every array access `v[i]`, every division and every addition could fail in theory, so each would return a `Result`. Your code would be full of error handling for things that never happen if the program is correct. And what should the caller do with "index out of bounds"? The mistake is in the code, and code cannot fix itself while running.

**Only stopping.** One user types a letter into a number field, and the server goes down. That input was perfectly foreseeable.

So the useful question is not "how bad is it?" but: **can somebody up the chain do something sensible about it?**

| Situation | Can the caller react? | Use |
|---|---|---|
| The file does not exist | Yes: ask again, use a default | `Result` |
| The network is down | Yes: try again later | `Result` |
| The text is not a number | Yes: show a message | `Result` |
| Index 10 in a vector of 3 | No: the calculation of the index is wrong | panic |
| A "sorted" list turns out to be unsorted | No: something broke it earlier | panic |

## Why is stopping the safe choice for a bug?

If the program believes something false, every following step builds on it. It might write a wrong balance to the database. Stopping early keeps the damage small and shows the mistake close to where it happened.

Compare it with C: reading index 10 of an array with 3 elements returns whatever is in memory there, and the program carries on. A panic is much better than that.

## What happens during a panic?

```rust
struct Guard(&'static str);

impl Drop for Guard {
    fn drop(&mut self) {
        println!("cleaning up {}", self.0);
    }
}

fn main() {
    let handle = std::thread::spawn(|| {
        let _file = Guard("the file");
        let v = vec![1, 2, 3];
        let i = v.len() + 7;                       // a wrong calculation
        println!("{}", v[i]);                      // panics here
    });
    println!("thread failed: {}", handle.join().is_err());
    println!("main is still running");
}
```

| Step | What happens |
|---|---|
| 1 | The message is printed: `index out of bounds: the len is 3 but the index is 10` |
| 2 | The stack is **unwound**: Rust walks back through the functions and drops their values, so `cleaning up the file` appears |
| 3 | That **thread** ends, and `join` returns an `Err` |
| 4 | The main thread goes on |

If the **main** thread panics, the whole program ends, with exit code 101. A project can also choose `panic = "abort"`: then the program stops at once, without unwinding.

## The bridge between them: `unwrap`

`unwrap()` says: "give me the value, and if there is an error, panic." You are claiming that an error here would be a bug. `expect("why it cannot fail")` does the same and records your reason.

```rust
let port: u16 = "8080".parse().expect("the default port is a valid number");
```

That is fine: the text is written in the program, so a failure would be your own mistake. Doing it with text from a user is wrong.

`unwrap` is also normal in tests and short experiments, where stopping is exactly what you want.

## If you are writing a library

Prefer `Result`. You do not know who is calling: for a small tool, a missing file is the end, and for a server it is an everyday event. A `Result` leaves the decision to them. They can turn an error into a panic with `unwrap`, but turning your panic back into an error is awkward.

## A common mistake

Using `catch_unwind` as if it were try and catch from Java. It exists for special cases, such as a web server that keeps one broken request from stopping the others. It does nothing with `panic = "abort"`. For ordinary errors, use `Result` and `?`.

## Say it in one breath

"There are two kinds of failure. Expected problems, like a missing file, return a Result, so the caller can decide what to do. A bug, like an index out of bounds, panics, because continuing on a false assumption could do damage. A panic unwinds the stack, dropping values, and ends the thread. Unwrap turns an error into a panic, so I only use it where an error would be a bug."
