+++
title = "Why are Rust's iterator chains as fast as a hand-written loop?"
difficulty = "medium"
important = false
tags = ["iterators", "performance", "compilers"]
author = "santhosh"

[[points]]
say = "Iterators are lazy: map and filter do nothing until something asks for values"
words = ["lazy|lazily|do nothing|does nothing|not run until|nothing happens|asks for"]

[[points]]
say = "Each element goes through the whole chain before the next one, so no lists are built in between"
words = ["one element|one at a time|each element|one by one|one value", "in between|intermediate|temporary|no list|no extra"]

[[points]]
say = "Every step has its own type, so the compiler knows exactly which code is called"
words = ["type"]

[[points]]
say = "The compiler can put all the small functions into one loop (inlining)"
words = ["inlin|one loop|single loop|same loop|merge"]

[[points]]
say = "This needs an optimised (release) build"
words = ["release|optimi"]

[why]
reason = "People avoid iterator chains because in other languages the comfortable form is slower."
satisfies = "Testing Rust's 'zero-cost abstraction' claim instead of repeating it."
adds = "You can say which costs disappear and why, and spot the cases, such as collect or dyn, where they come back."
importance = "Readers would write harder code for a speed gain that does not exist, or trust the claim where it fails."
+++

```rust
let total: u64 = numbers.iter().filter(|x| *x % 2 == 0).map(|x| x * x).sum();
```

This looks like three passes over the data and two function calls for every number. In many languages such a chain is clearly slower than a plain `for` loop. In Rust it usually is not.

What happens to all that extra work?

<!-- answer -->

**Short answer:** it never reaches the finished program. Iterators are **lazy**: `filter` and `map` do no work, they only describe it. When `sum` asks for values, each number travels through the whole chain, one at a time, so there is one pass and no lists in between. And because the compiler knows the exact type of each step, it can melt the small functions into a single loop.

## Start from the problem

We want to write **what** we want ("the even numbers, squared, added up") and not **how** to move through memory. A simple way to offer that is to let every step return a new list:

```text
numbers  [1, 2, 3, 4]
filter   [2, 4]            a new list
map      [4, 16]           another new list
sum      20
```

It is easy to understand, and arrays in JavaScript work like this. But it walks the data three times and requests memory for lists that are thrown away at once. With such a cost, people who need speed would go back to loops.

Rust's goal is a **zero-cost abstraction**: the comfortable form must not be slower than what you would write by hand. So two costs must disappear: the lists in between, and the function calls.

## Removing the lists: be lazy

An iterator has one essential method: `next`, meaning "give me one more value". `map` does not loop. It returns a small struct that remembers the iterator before it and the function to apply.

Nothing runs until something at the end, here `sum`, calls `next`:

| Step | `sum` asks | `filter` looks at | Result of `map` | Total |
|---|---|---|---|---|
| 1 | next? | 1, odd: skip; then 2, even | 4 | 4 |
| 2 | next? | 3, odd: skip; then 4, even | 16 | 20 |
| 3 | next? | nothing left | nothing | 20 |

One pass, and one number in flight at a time. You can see the laziness:

```rust
fn main() {
    let numbers = [1, 2, 3];
    let doubled = numbers.iter().map(|x| {
        println!("working on {x}");
        x * 2
    });
    println!("nothing has run yet");
    let first = doubled.take(1).next();       // asks for one value only
    println!("{first:?}");
}
```

It prints "nothing has run yet", then "working on 1", then `Some(2)`. The numbers 2 and 3 are never touched. This is also why an endless iterator such as `(1..)` is no problem.

## Removing the calls: exact types

Every step has its own type. The chain above is roughly a `Map<Filter<Iter<u64>, F1>, F2>`, and each closure is a type of its own too. It looks ugly, but it tells the compiler exactly which code each call runs.

So the compiler can copy the body of each small function into the place where it is called. This is **inlining**. After that, all that is left is one loop with an `if`, a multiplication and an addition, just like the loop you would have written.

## Measured

I summed the squares of the even numbers among 10 million values on an Apple Silicon Mac:

| Build | Loop with an index | Iterator chain |
|---|---|---|
| Release (`rustc -O`) | about 1.5 ms | about 1.5 ms |
| Debug (no optimisation) | about 41 ms | about 59 ms |

In the release build they are equal. In the debug build the calls are still there, so the chain is slower. "Zero-cost" is a promise about the **optimised** program.

Iterators can even win. `v[i]` must check that `i` is inside the array, unless the compiler can prove it always is. An iterator cannot leave the array, so there is nothing to check.

## When it is not free

- **`collect()` in the middle** builds a real list. Use it only when you need the list.
- **`Box<dyn Iterator>`** hides the type, so the compiler can no longer inline the calls.
- **Slow steps stay slow.** Cloning a string in every `map` costs the same as in a loop.

## A common mistake

Writing `items.iter().map(|x| save(x));` and wondering why nothing is saved. Nobody asked for the values. The compiler warns that "iterators are lazy and do nothing unless consumed". For side effects use a `for` loop or `for_each`.

## Say it in one breath

"Iterator adapters are lazy: map and filter only describe the work. The final step asks for one element at a time, and each goes through the whole chain, so there are no intermediate lists. Every step has its own type, so the compiler can inline everything into one loop. In a release build that is as fast as a hand-written loop."
