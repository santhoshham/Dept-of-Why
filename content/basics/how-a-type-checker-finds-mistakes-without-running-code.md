+++
title = "How can a tool find a mistake in code that it never ran?"
difficulty = "medium"
important = false
tags = ["types", "static-typing", "compilers", "fundamentals"]
author = "santhosh"

[[points]]
say = "A type says what kind of value something is and what you may do with it"
words = ["type", "kind|may do|allowed|operations|what you can do"]

[[points]]
say = "The checker follows the types through the code instead of the real values"
words = ["follow|instead of values|instead of real values|not the values|without the values|every value|all values|without knowing"]

[[points]]
say = "Static checking happens before the run and covers every path; dynamic checking happens when a line runs"
words = ["static|before the run|before it runs|before running|compile", "dynamic|while running|at runtime|during the run|when the line|when that line"]

[[points]]
say = "It cannot catch wrong logic, because a wrong formula can still have the right types"
words = ["logic|wrong formula|minus|right types|wrong calculation|still need tests"]

[[points]]
say = "It must be careful, so it also rejects some programs that would have worked"
words = ["reject|refuse|strict|would have worked|false alarm|careful"]

[why]
reason = "An editor underlines a mistake before anything runs, and most people use that every day without asking how it is possible."
satisfies = "It covers how a program's meaning can be examined as text, the step that comes before translating and running it."
adds = "You can say which mistakes a type checker will catch for you, which it never can, and where tests are still needed."
importance = "Without it, types look like extra typing for the compiler, and the choice between languages becomes a matter of taste."
+++

You write a function that multiplies a price by a count. Somewhere far away, another part of the program passes it a price that is really text from a web form.

Your editor underlines that call in red. It did not run the program, and it does not know what the user will type. So how can it know that something is wrong?

<!-- answer -->

**Short answer:** it does not need the values, only their **types**. A type is a promise about a value: what kind it is, and what you may do with it. The tool follows these promises through the code. If text arrives where a number was promised, that is wrong for **every** possible text, so there is no need to run anything.

## Start from the problem

To the processor, all values are bits. It would happily multiply the bits of a word. The mistake exists only in the head of the programmer, who knows that the bits are text.

How could we catch it? Running the program and watching is one way, but one run shows one path with one set of values. A mistake in a rarely used branch can hide for years. Testing all values is impossible: two 32-bit numbers alone have 2^64 combinations.

So we need a way to talk about **all** the values at once. A type does that. "This is a whole number" covers four billion values in one word. If a rule holds for the type, it holds for each of them. This is the trade: we give up knowing the exact value, and gain an answer that is true for every run.

## Follow the check

This Rust program does not compile:

```rust
fn total(price: i32, count: i32) -> i32 {   // i32 is a whole number
    price * count
}

fn main() {
    let typed = "20";                       // text from a form
    println!("{}", total(typed, 3));
}
```

The compiler reads it and keeps a list of what it knows:

| Code | What the checker concludes |
|---|---|
| `fn total(price: i32, count: i32) -> i32` | Needs two whole numbers, promises one back |
| `price * count` | Whole number times whole number is a whole number: the promise is kept |
| `let typed = "20"` | Quotation marks, so `typed` is text (`&str`) |
| `total(typed, 3)` | Text given, whole number needed: **error** |

It stops with "expected `i32`, found `&str`". Nothing was multiplied. The checker compared labels, and it did not even need to look inside `total` to judge the call.

## The same mistake without that check

In Python, a function `total` that returns `price * count` accepts anything. `total("20", 3)` gives `202020`, because multiplying text by 3 repeats it. There is no error, only a wrong bill.

Python does have types. Each **value** carries one, and Python checks it at the moment a line runs. `"20" + 5` stops with a `TypeError`, but only when that line is reached.

| Way | When types are checked | Good at | Pays with |
|---|---|---|---|
| **Static** (Rust, Java, Go) | Before the run, on every path | Finding mistakes early, safe large changes | More rules to satisfy |
| **Dynamic** (Python, JavaScript) | During the run, line by line | Quick small programs, flexible code | Mistakes appear late |

Many teams now mix them. TypeScript adds static types to JavaScript, and tools such as mypy check optional type notes in Python.

A **linter** uses the same idea of reading without running. It looks for suspicious patterns, such as a variable that is never used or code after a `return`.

## What it can never do

- **Wrong logic passes.** Write `price + count` by mistake, and all types still fit. The checker knows what kind of value you get, not whether it is the one you wanted. You still need tests.
- **Some good programs are rejected.** No tool can predict everything a program will do. A static checker that must be sure says no when it cannot prove that the types fit, even if that line would never run.
- **Data from outside is unknown.** A form or a file can contain anything. The program must check it once, at the edge, and turn it into the right type.

## A common wrong answer

"Dynamic languages have no types." They do, and they check them. The difference is **when**: static checking happens before the program runs, dynamic checking while it runs.

## Say it in one breath

"A type says what kind of value something is and what you may do with it. A static checker follows the types through the code, not the real values, so one check covers every possible run. A dynamic language checks when that line runs. Static checking cannot find wrong logic, and because it must be careful it rejects some programs that would have worked."
