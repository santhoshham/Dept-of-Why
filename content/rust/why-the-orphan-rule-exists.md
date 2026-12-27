+++
title = "Why can't you implement someone else's trait for someone else's type in Rust?"
difficulty = "hard"
important = false
tags = ["traits", "types", "orphan-rule", "newtype"]
author = "santhosh"

[[points]]
say = "Two libraries could each write a different implementation for the same trait and type"
words = ["two librar|two crates|both librar|both crates|two implementation|different implementation|second implementation|conflict|clash"]

[[points]]
say = "A program using both libraries could not know which implementation to use"
words = ["which one|which implementation|ambig|choose|pick|cannot both|not know which"]

[[points]]
say = "The orphan rule: the trait or the type must belong to your own crate"
words = ["your own|my own|mine|yours|local|defined in|belong|own crate"]

[[points]]
say = "The newtype pattern wraps the foreign type in a struct of your own, so the rule is satisfied"
words = ["wrap|newtype|new type|own struct|tuple struct"]

[why]
reason = "The compiler rejects a harmless-looking impl with E0117, and the reason lies in code that is not on your screen."
satisfies = "Understanding traits across many libraries, not only inside one program."
adds = "You can tell which impl blocks are allowed before compiling, and wrap a type when one is not."
importance = "It would look like a missing feature, and nobody would see why Rust libraries can be combined safely."
+++

You want to print a list of bytes as text, so you write `impl Display for Vec<u8>`. The body is correct and nobody else has written one. The compiler still refuses:

```text
error[E0117]: only traits defined in the current crate can be
implemented for types defined outside of the crate
```

Your code would hurt nobody. So what is Rust protecting?

<!-- answer -->

**Short answer:** it is protecting programs that do not exist yet. If you were allowed to do this, so would everyone else. Two libraries could give `Vec<u8>` two different `Display` implementations, and no program could use both. So Rust has the **orphan rule**: to write `impl Trait for Type`, the trait or the type must be your own. The usual way around it is to wrap the foreign type in a small type of your own.

## Start from the problem

A **trait** is a set of methods a type can offer, and an `impl` block says how one type does it. A **crate** is one library or program, the unit that Rust compiles.

Imagine there were no rule. Library `red` prints bytes as `0aff03`. Library `blue` prints the same bytes as `10,255,3`. Each compiles and passes its tests. Then your program uses both and writes `println!("{bytes}")`. Which one should run?

- **The one imported last?** Then changing the order of two lines changes the output.
- **Each library uses its own?** That sounds fair, but values travel. Suppose the trait was `Ord`, which gives the order for sorting. `red` builds a sorted set and passes it to `blue`, which searches it with another order. It looks in the wrong place and does not find items that are there.
- **An error when both are present?** Then two correct libraries can never be used together, and neither author can repair it. Adding an `impl` would become dangerous, because it might break a stranger's program.

So Rust promises that there is **at most one** implementation of a trait for a type in the whole program. This promise is called **coherence**. The remaining question is how to check it while compiling one crate, without seeing all the others.

## The rule

Allow an `impl` only in a crate that owns one of its two sides. That leaves two possible places: the trait's crate and the type's crate. They cannot both write it either. Each would have to use the other, and Rust does not allow two crates to depend on each other in a circle. So at most one is left, and nobody has to search the world for a second.

| You write, in your own crate | Whose trait? | Whose type? | Allowed? |
|---|---|---|---|
| `impl Display for Order` | Standard library | Yours | Yes |
| `impl Describe for Vec<u8>` | Yours | Standard library | Yes |
| `impl Display for Vec<u8>` | Standard library | Standard library | No, E0117 |

An `impl` that belongs to neither side has no parent, which explains the name "orphan".

The exact rule also looks at the types given to the trait. `impl From<Hex> for Vec<u8>` is accepted if `Hex` is yours, because no stranger could write an `impl` that mentions your type.

## The way around: a type of your own

Wrap the foreign type in a struct with one field. This is the **newtype** pattern:

```rust
use std::fmt;

struct Hex(Vec<u8>);              // our own type, holding a Vec<u8>

impl fmt::Display for Hex {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        for byte in &self.0 {     // .0 is the Vec inside
            write!(f, "{byte:02x}")?;
        }
        Ok(())
    }
}

fn main() {
    let id = Hex(vec![10, 255, 3]);
    println!("{id}");             // prints 0aff03
}
```

`red` can have its `Hex` and `blue` its `Decimal`. Both work in one program, and the code now says which form it wants.

The wrapper costs no memory here: `Hex` and `Vec<u8>` are both 24 bytes on a 64-bit machine. It costs some typing, because `Hex` does not get the methods of `Vec`. You reach them through `.0`, or write the few you need.

## What the rule costs

Suppose one library defines a `Date` type and another defines a trait for saving values. You, the user of both, cannot connect them directly. One of the two libraries has to do it. That is why many Rust crates have an optional feature that adds support for `serde`, the popular library for saving and loading data.

It is a real inconvenience, chosen on purpose: a little more work for library authors, so that adding a second library does not change what the first one does.

## A common wrong answer

"Rust does not let you add methods to other people's types." It does. Define a trait of your own and implement it for `Vec<u8>`, and you can call `bytes.describe()`. Two such traits can exist side by side, because they are different traits, and each file imports the one it wants.

## Say it in one breath

"If anyone could implement any trait for any type, two libraries could write a different implementation for the same pair, and a program using both could not know which one to use. So the orphan rule says the trait or the type must be defined in your own crate. When neither is, I use a newtype: I wrap the foreign type in my own struct and implement the trait for that."
