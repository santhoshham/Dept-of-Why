+++
title = "Rust has no finally block, so what closes your files when a function stops early?"
difficulty = "medium"
important = false
tags = ["ownership", "drop", "raii", "error-handling"]
author = "santhosh"

[[points]]
say = "Clean-up written by hand is easy to miss, because a function can end in many places"
words = ["by hand|forget|miss|every exit|many exits|many places|each exit|early return"]

[[points]]
say = "A type describes its own clean-up in the Drop trait, once"
words = ["drop"]

[[points]]
say = "The compiler runs drop when the owner's scope ends, on every way out"
words = ["scope|end of the block|owner", "compiler|automatic|every way|always|by itself"]

[[points]]
say = "Values are dropped in the reverse order of their creation, because later ones may depend on earlier ones"
words = ["reverse|opposite|backwards|last one first|last created|newest first"]

[[points]]
say = "drop cannot return an error, so failures while closing are easy to lose"
words = ["cannot return|can t return|cannot report|can t report|no way to report|ignored|lost error|error is lost"]

[why]
reason = "Rust code opens files and locks but shows no close or unlock, and it is not visible who does that work."
satisfies = "Extending ownership from memory to everything that must be given back: files, locks, connections."
adds = "You can say at which line a lock is released or a file closed, and in which order several values are cleaned up."
importance = "Readers would think ownership is only about memory, and would hold locks too long without seeing it."
+++

A function opens a file and takes a lock. Then the disk is full, and it returns an error halfway through. In Java you would put the clean-up in a `finally` block. In Go you would write `defer`.

Rust has neither, and the code shows no `close` anywhere. Is the file closed, and who does it?

<!-- answer -->

**Short answer:** yes, it is closed. In Rust the clean-up belongs to the **value**, not to the function that uses it. A type can say what must happen at the end of its life, in a trait called `Drop`. The compiler knows where each value's life ends, and inserts that clean-up on every way out of the function: a normal end, an early `return`, a `?`, and also a panic that unwinds.

## Start from the problem

Some things must be given back: memory, open files, locks, network connections. The obvious way is to call `close()` at the end of the function.

But a function rarely has only one end. It may return early in three places, and a call inside it may fail. Each exit needs the same `close()`, and the next person to add an exit has to remember it. A forgotten unlock can stop the whole program.

`finally` and `defer` improve this: the clean-up is written once and always runs. One weakness remains. **You still have to write it, at every place that uses the file.** A hundred functions that open files contain a hundred chances to forget, and leaving it out is not an error.

So put the clean-up in the one place that everybody shares: the type itself. Then something must decide when to run it. Rust already knows that moment, because every value has one owner, and the owner's scope has an end.

## See it happen

This type only prints a line when it is cleaned up:

```rust
struct Noisy(&'static str);

impl Drop for Noisy {
    fn drop(&mut self) {
        println!("  close {}", self.0);
    }
}

fn save(ok: bool) -> Result<(), String> {
    let _file = Noisy("file");
    let _lock = Noisy("lock");
    if !ok {
        return Err("disk full".to_string());
    }
    println!("  saved");
    Ok(())
}
```

Nothing in `save` mentions closing. Here is what each call prints:

| Call | Lines printed, in order |
|---|---|
| `save(true)` | `saved`, `close lock`, `close file` |
| `save(false)` | `close lock`, `close file` |

The early return is cleaned up as well as the normal one. The real `File` type closes the file in the same way, and the guard you get from `Mutex::lock` releases the lock.

This pattern has an unhelpful old name from C++: **RAII**, "resource acquisition is initialization". It means that having the value and having the resource are the same thing.

## Why in reverse order?

The lock was created last and closed first. Something created later may use something created earlier, so the earlier one must still be there. A writer that adds to a file has to finish before the file closes. Going backwards is always safe.

(The fields inside one struct are different: they are dropped in the order they are declared.)

## When the end comes at another moment

- **A moved value** is cleaned up by its new owner. If you pass the file to another function by value, it is closed when that function ends, and yours does nothing.
- **To finish early**, call `drop(guard)`. It is an ordinary function that takes ownership and ends at once. This is useful for releasing a lock before slow work.
- **`let _ = lock();`** is a trap. A single `_` does not keep the value, so the guard is dropped on that same line and the lock is already free. `_guard`, with a name, lives to the end of the block.

## What it cannot do

- **Report a failure.** `drop` returns nothing. If the last write to a file fails while it is being closed, a `File` ignores that error. When it matters, finish the work yourself and check the result, for example with `flush()` on a `BufWriter` or `sync_all()` on a `File`.
- **Run in every case.** Nothing is dropped if the program is killed, calls `std::process::exit`, or aborts. Two `Rc` values that point at each other are not dropped either. So treat `drop` as tidying up, and do not trust it with something that must happen.

## A common wrong answer

"Rust closes the file when nobody uses it any more." That describes a garbage collector. A borrow ends at its last use, but an owner lives until its scope ends. A lock guard that you stopped using ten lines ago still holds the lock.

## Say it in one breath

"Clean-up by hand is easy to forget, because a function has many exits. In Rust the type describes its clean-up once, in the Drop trait, and the compiler runs it when the owner's scope ends, whichever way the function stops. Values are dropped in reverse order, because later ones may use earlier ones. The weak point is that drop cannot return an error, so when closing can fail I check it myself."
