+++
title = "What are Rust's ownership and borrowing rules, and what problem does each one solve?"
difficulty = "easy"
important = true
tags = ["ownership", "borrowing"]
author = "santhosh"

[[points]]
say = "Every value has exactly one owner"
words = ["one owner|single owner|sole owner|unique owner|only owner|unique ownership|owned by one|owned by exactly one|one variable owns"]

[[points]]
say = "The value is freed (dropped) when its owner goes out of scope"
words = ["scope|drop|block ends|end of the block"]

[[points]]
say = "let b = a moves the String to b, so a can no longer be used; this is what prevents a double free"
words = ["move|transfer"]

[[points]]
say = "Borrowing: either many shared (read-only) references or exactly one mutable reference, never both"
words = ["mut|writer|write", "shared|immutable|many|multiple|several|any number|reader|read only"]

[[points]]
say = "A reference must never outlive the value it points to, so there are no dangling pointers"
words = ["outlive|dangling|live longer|lives longer|lifetime|use after free|still valid|freed memory|already freed"]

[why]
reason = "Everything in Rust depends on these rules, and the first compiler error most people meet comes from them."
satisfies = "Knowing the exact rules, and being able to predict which code compiles."
adds = "You can trace who owns a value line by line and fix a 'moved value' error on purpose instead of by guessing."
importance = "The later questions on lifetimes, smart pointers and threads all assume you know these rules."
+++

Rust has no garbage collector, and you never call `free` yourself.

State the rules that make this safe, and explain why this code does not compile:

```rust
let a = String::from("hi");
let b = a;
println!("{a}");
```

<!-- answer -->

**Short answer:** every value in Rust has exactly one owner, and the value is freed when that owner goes out of scope. The code fails because `let b = a;` **moves** the `String` from `a` to `b`. After the move `a` owns nothing, so the compiler does not let you print it.

## Start from the problem

Every program asks for memory and must give it back. The hard question is **who gives it back, and when?** Before Rust there were two common answers:

- **You do it by hand**, as in C. Forget it, and memory is never returned. Do it too early, and other code still uses freed memory. Do it twice, and memory is corrupted. The compiler does not notice any of these.
- **A garbage collector does it**, as in Java or Python. It is safe, but the program needs extra memory and extra work while it runs, to find out what is no longer used.

Rust asks: can the **compiler** work out the right moment? Only if the answer is never in doubt. If two variables are both responsible for the same memory, there is doubt. If exactly **one** is responsible, there is none: free the memory when that one variable ends.

So "one owner" is not a random rule. It is what makes automatic freeing possible without a garbage collector. The other rules follow from it. Assignment has to **move**, or there would be two owners. And since moving everything around would be tiring, you also need a way to use a value without owning it: **borrowing**.

## What a `String` looks like in memory

A `String` is stored in two places:

- The text bytes (`h` and `i`) are on the **heap**, the memory area for data whose size can change while the program runs.
- The variable `a` is on the **stack**, the memory area for a function's local variables. It holds three small numbers: a pointer to the bytes, the length, and the capacity.

## The three ownership rules

1. Every value has exactly **one owner**: the variable that holds it.
2. When the owner goes out of scope (the `{ }` block it was declared in ends), the value is **dropped**. Rust frees its memory for you.
3. Assigning a value to another variable, or passing it to a function, **moves** it. The new variable is now the owner, and the old one cannot be used.

Rule 3 has one exception. Small, simple types such as integers, `bool` and `char` are `Copy`: assigning them makes a real copy, and both variables stay usable.

## Walk through the failing code

| Line | What happens | Who owns the text `hi` |
|---|---|---|
| `let a = String::from("hi");` | The bytes `hi` are placed on the heap. `a` holds the pointer to them. | `a` |
| `let b = a;` | The pointer, length and capacity are copied into `b`. The heap bytes are not copied. `a` is marked as moved. | `b` |
| `println!("{a}");` | The code tries to read `a`, which no longer owns anything. | `b` (the compiler stops here) |

The compiler reports error E0382, "borrow of moved value: `a`".

**Why does Rust move the value instead of letting both variables point to the same bytes?** Because of rule 2. If `a` and `b` both owned the bytes, both would free them at the end of the scope. Freeing the same memory twice is called a **double free**, and it corrupts memory. With one owner, the memory is freed exactly once.

## Two ways to fix it

```rust
fn main() {
    let a = String::from("hi");

    let b = a.clone();       // copies the heap bytes: a and b each own their own "hi"
    println!("{a} {b}");     // prints "hi hi"

    let c = &a;              // borrows: c can read the text, a is still the owner
    println!("{a} {c}");     // prints "hi hi"
}
```

## The borrowing rules

A **reference** such as `&a` lets code use a value without owning it. Making a reference is called **borrowing**. There are two rules:

1. At any moment a value can have **either** any number of shared references `&T`, which can only read, **or** exactly one mutable reference `&mut T`, which can read and write. Never both.
2. A reference must never outlive the value it points to.

```rust
fn main() {
    let mut name = String::from("dev");
    let r1 = &name;          // first reader
    let r2 = &name;          // second reader: allowed, many readers are fine
    println!("{r1} {r2}");   // last use of r1 and r2, so their borrows end here
    let w = &mut name;       // one writer: allowed, no reader is still in use
    w.push('s');             // change the text through the writer
    println!("{name}");      // prints "devs"
}
```

A borrow lasts until the last line that uses the reference, not until the end of the block. That is why `w` is allowed here. If you used `r1` again after `let w = &mut name;`, a reader and a writer would be alive together, and the compiler would reject the code.

## Why these rules exist

- **Many readers or one writer** means no part of the program can change data while another part is reading it. That removes **data races**: two threads using the same data at the same time while one of them changes it.
- **No reference outlives its value** means there are no **dangling pointers** (pointers to memory that was already freed).

The part of the compiler that checks this is called the **borrow checker**. It runs while the program is compiled, so these checks cost nothing when the program runs.

## A common mistake

Thinking that `let b = a;` copies the text. It copies only the three numbers on the stack, and then `a` is unusable. To get a second, independent copy of the text you must ask for it with `.clone()`. If you only need to read the value, borrow it with `&a`, which copies nothing.

## Say it in one breath

"Every value has one owner and is freed when that owner goes out of scope. Assigning a `String` moves ownership, so the old variable cannot be used, and that prevents a double free. To use a value without owning it I borrow it: many shared references or one mutable reference, and none that outlives the value."
