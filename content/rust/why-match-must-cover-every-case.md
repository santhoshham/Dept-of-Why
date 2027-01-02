+++
title = "Why does Rust refuse to compile a match that forgets one case?"
difficulty = "easy"
important = false
tags = ["enums", "types", "pattern-matching"]
author = "santhosh"

[[points]]
say = "Separate fields allow combinations that make no sense, such as an order that is shipped but not paid"
words = ["combination|make no sense|makes no sense|impossible state|wrong state|nonsense|invalid state"]

[[points]]
say = "An enum value is exactly one of a fixed list of variants"
words = ["one of|exactly one|fixed list|variant"]

[[points]]
say = "Each variant carries only the data that exists in that state"
words = ["carr|own data|holds data|hold data|data inside|only the data"]

[[points]]
say = "The compiler knows the whole list, so it can point at every match that misses a new variant"
words = ["whole list|full list|all the variants|every variant|new variant|new case|added variant|non exhaustive|exhaustive"]

[[points]]
say = "A catch-all arm (_) switches that help off"
words = ["catch all|wildcard|default arm|underscore"]

[why]
reason = "Being stopped for a case you did not write feels like pedantry until you add a case to an old program."
satisfies = "Seeing how a Rust type can rule out bad data, beyond the ready-made Option and Result."
adds = "You can turn a struct full of flags into an enum, and let compiler errors list the code to update."
importance = "Enums would look like named numbers, and readers would write _ => everywhere and lose the check."
+++

An online shop has orders that are placed, paid or shipped. Months later you add a fourth kind, cancelled. The program does not compile any more, and the compiler complains about code you did not touch.

Why does Rust insist on this, when many languages let an unknown case pass?

<!-- answer -->

**Short answer:** an **enum** is a type whose value is exactly one of a fixed list of **variants**. Because the list is fixed and known, the compiler can check that a `match` has an answer for every variant. When you add one, each `match` that does not handle it becomes an error. A bug that would have appeared in front of a customer appears on your screen instead.

## Start from the problem

How would you store an order without an enum? Probably with a few fields: `paid` (yes or no), `shipped` (yes or no) and `tracking` (a code, or empty).

Each field has two possibilities, so together they allow 2 × 2 × 2 = 8 combinations. Only three of them are real:

| paid | shipped | tracking | Meaning |
|---|---|---|---|
| no | no | empty | Placed |
| yes | no | empty | Paid |
| yes | yes | filled | Shipped |
| the other five | combinations | mixed | Nonsense, such as shipped but never paid |

The type permits the nonsense, so every function has to guard against it, and one day a function forgets.

You could store a single number instead: 0, 1 or 2. That removes the strange combinations, but a number can also be 7, and it has no room for the tracking code.

What we want is a type that says: "it is **one** of these three, and each one has its own data."

## An enum says exactly that

```rust
enum Order {
    Placed,
    Paid { amount: u32 },
    Shipped { tracking: String },
}

fn status(order: &Order) -> String {
    match order {
        Order::Placed => "waiting for payment".to_string(),
        Order::Paid { amount } => format!("paid {amount}, packing now"),
        Order::Shipped { tracking } => format!("on its way: {tracking}"),
    }
}
```

You cannot write down a shipped order and leave out its tracking code. You also cannot give a tracking code to an order that is only placed. Nobody has to check for them, because they cannot exist.

In memory the value holds a small **tag**, which says which variant it is, and enough space for the largest variant. `match` looks at the tag, picks the arm, and only then gives you the data inside. So you cannot read `tracking` from an order that has none.

| Value | Arm chosen | Result |
|---|---|---|
| `Order::Placed` | first | `waiting for payment` |
| `Order::Paid { amount: 40 }` | second | `paid 40, packing now` |
| `Order::Shipped { tracking: "TR-7".to_string() }` | third | `on its way: TR-7` |

## Now add a case

Add `Cancelled` to the enum and change nothing else:

```text
error[E0004]: non-exhaustive patterns: `&Order::Cancelled` not covered
```

**Exhaustive** means "covering everything". There are two reasons for making this an error and not a warning.

First, `match` produces a value. `status` promises to return a `String`. For a cancelled order, no arm would produce one, so the function would break its promise.

Second, only you know what a cancelled order should do. In a language that skips unknown cases, the program continues and does nothing, which may be the worst choice: perhaps the refund is never sent. Rust turns the question back to you, in every `match` that lists the variants. The errors become your to-do list.

## Where the help ends

- **The catch-all arm.** `_ => ...` matches anything that is left. It is needed for types such as `i32`, where you cannot list every number. On your own enum it switches the check off: `Cancelled` would silently fall into it.
- **Open lists.** An enum fits when you know all the cases. If other people must be able to add their own, a trait fits better.
- **Enums from libraries.** A library author may mark an enum `#[non_exhaustive]`. Then code outside that library must have a catch-all arm, so new variants do not break it.
- **Only the shape is checked.** The compiler makes you write an arm for `Cancelled`. It cannot tell whether the arm does the right thing.

## A common mistake

Keeping the flags and adding an enum beside them. Now the enum can say `Paid` while a field says `paid: false`, and the nonsense is back. Move the data **into** the variants, so there is one source of truth.

## Say it in one breath

"Separate flags allow combinations that make no sense. An enum value is exactly one variant from a fixed list, and each variant carries only the data that state has. The compiler knows the whole list, so when I add a variant it shows me every match that forgot it. A catch-all arm switches that help off, so I avoid it on my own enums."
