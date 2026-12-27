+++
title = "How can Rust be memory-safe without a garbage collector?"
difficulty = "easy"
important = true
tags = ["ownership", "memory", "fundamentals"]
author = "santhosh"

[[points]]
say = "Memory must be freed exactly once, after its last use"
words = ["exactly once|only once|after the last use|after its last use|too early|twice|last use"]

[[points]]
say = "C leaves this to the programmer, who makes mistakes such as use after free"
words = ["by hand|manual|programmer|use after free|double free|leak"]

[[points]]
say = "A garbage collector finds unused memory while the program runs, which costs time and memory"
words = ["run time|runtime|while the program runs|while it runs|pause|extra memory|at runtime"]

[[points]]
say = "Rust gives each value one owner, so the compiler knows where to put the free"
words = ["owner"]

[[points]]
say = "The work happens at compile time; the price is that the compiler rejects some correct programs"
words = ["compile time|compil", "reject|strict|harder|learn|refuse|price|fight"]

[why]
reason = "Rust's rules look like obstacles until you see the problem they solve: who frees memory, and when."
satisfies = "The starting point of the topic: why Rust exists beside C and Java."
adds = "You can compare three answers to one question (programmer, runtime, compiler) and say what each one costs."
importance = "Without it, every other Rust question is a rule to memorise and not a consequence of one goal."
+++

C is fast, but memory mistakes in it cause crashes and security holes. Java and Python avoid those mistakes with a garbage collector. Rust claims to have the safety without the collector.

How is that possible, and what is the catch?

<!-- answer -->

**Short answer:** memory must be freed exactly once, after its last use. C trusts the programmer to do it. A garbage collector finds out while the program runs. Rust adds rules to the language, mainly "every value has one owner", that let the **compiler** find the right place and insert the free for you. The catch is that you must write code the compiler can understand.

## Start from the problem

A program does not know in advance how much memory it needs, so it asks for some while it runs. Memory is limited, so it must also be given back. The perfect moment is right **after the last use**:

| When it is freed | What happens |
|---|---|
| Never | A **leak**: memory use keeps growing |
| Too early | **Use after free**: the program reads memory that now belongs to something else |
| Twice | **Double free**: the memory manager's records are damaged |
| Once, after the last use | Correct |

So all of memory safety comes down to one question: **who knows when the last use is?**

## Three answers

**1. The programmer knows (C).** You call `free` yourself. There is no extra cost, but in a large program no person can keep track of every pointer. Microsoft and the Chrome team have both reported that around 70% of their serious security bugs were memory-safety problems.

**2. The running program finds out (Java, Go, Python, JavaScript).** Memory that can no longer be reached from any variable cannot be used again, so it is safe to free. A **garbage collector** checks this while the program runs. This is safe and comfortable. But the check takes CPU time, unused memory waits until the collector finds it, and some collectors pause the program for a moment.

**3. The compiler proves it (Rust).** If the rules are strict enough, the last use can be found by **reading the code**, before the program ever runs.

## Which rule makes that possible?

In general, no compiler can predict what a program will do. Rust avoids that problem by allowing only programs where the answer is easy to see:

- Every value has exactly **one owner**.
- When the owner's block ends, the value is freed.
- Others may **borrow** the value, but no borrow may last longer than the owner.

Now the compiler only has to find the closing brace:

```rust
fn main() {
    let name = String::from("sam");   // memory is requested; name is the owner
    let length = count(&name);        // count borrows it and gives it back
    println!("{name} {length}");      // prints "sam 3"
}                                     // the compiler puts the free here

fn count(text: &str) -> usize {
    text.len()                        // text does not own the memory, so nothing is freed here
}
```

The finished program contains an ordinary free, in the place where a careful C programmer would have put it. No collector runs beside it.

## Follow a mistake being caught

```rust
fn main() {
    let longest;
    {
        let word = String::from("hello");
        longest = &word;              // borrow word
    }                                 // word is freed here
    println!("{longest}");            // would read freed memory
}
```

In C, code like this compiles and may even appear to work. Rust stops with error E0597: "`word` does not live long enough".

## What is the catch?

1. **Some correct programs are rejected.** The compiler must be sure, so when it cannot prove something is safe, it says no. Beginners call this "fighting the borrow checker".
2. **Some structures do not fit one owner**, such as graphs. For those you use `Rc` or `Arc`, which count owners while the program runs. That is a small, optional form of garbage collection.
3. **Leaks are still possible.** Two `Rc` values that point to each other are never freed. Rust treats a leak as wasteful but not unsafe, because no freed memory is ever read.

## A common wrong answer

"Rust frees memory by hand, like C." You almost never free anything yourself. It is automatic, as in Java, but decided earlier: while compiling instead of while running.

## Say it in one breath

"Memory must be freed exactly once, after its last use. In C the programmer decides, and gets it wrong with bugs like use after free. A garbage collector finds out at runtime, which costs time and memory. Rust gives every value one owner, so the compiler knows where to free it. The price is a stricter compiler that rejects some programs that would have been fine."
