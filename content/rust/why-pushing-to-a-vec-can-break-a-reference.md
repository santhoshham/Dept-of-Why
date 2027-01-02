+++
title = "Why won't Rust let you push to a Vec while you hold a reference to one of its elements?"
difficulty = "medium"
important = false
tags = ["borrowing", "memory", "arrays", "ownership"]
author = "santhosh"

[[points]]
say = "A full Vec moves its elements to a bigger block of memory when you push"
words = ["bigger|larger|new block|reallocat|new array|grow|full", "move|copie|copy|reallocat"]

[[points]]
say = "A reference is an address, so after the move it would point to freed memory"
words = ["address|point", "freed|old block|old memory|dangling|free"]

[[points]]
say = "push asks for exclusive access (&mut), and the reference is a shared borrow that is still in use"
words = ["mut|exclusive|mutable", "shared|still in use|still alive|immutable|borrow"]

[[points]]
say = "The compiler reads only function signatures, so it refuses even when there is spare room"
words = ["signature|declaration|spare|even if|even when|does not know|doesn t know"]

[[points]]
say = "Copy the value out, or keep its index and not its address"
words = ["index|position|copy the value|copy it out|clone"]

[why]
reason = "The borrowing rule is usually explained with threads, yet it stops this small program that has only one."
satisfies = "Showing the memory bug behind 'many readers or one writer', with a real list."
adds = "You can explain error E0502 from what happens in memory, and choose a fix that is not a blind clone."
importance = "The strictest rule in Rust would seem useless in single-threaded code, where people meet it most."
+++

One thread, four lines, no tricks:

```rust
let mut scores = vec![70, 80, 90];
let first = &scores[0];
scores.push(100);
println!("{first}");
```

Rust rejects it with error E0502. But `push` adds to the **end** of the list, and `first` looks at the **start**. How could one disturb the other?

<!-- answer -->

**Short answer:** `push` may have to move the whole list. A `Vec` keeps its elements in one block of memory, and when the block is full, it copies them to a bigger one and frees the old one. `first` is an address inside the old block, so it would point to freed memory. The compiler does not need to know any of this. It sees that `push` wants exclusive access while a shared reference is still in use, and that is enough to say no.

## Start from the problem

A `Vec` promises two things that pull against each other. Its elements stand side by side in one block, so finding any of them is fast. And it can grow. The memory just after the block may already belong to something else, so growing sometimes means **moving**.

After a move, every address that somebody noted earlier is wrong. In C++ this code compiles. Then it reads memory that was freed, and it may print 70, print rubbish or crash. It often works in tests, because the list had spare room that day.

What could a language do?

- **Tell the programmer to be careful.** That is C++, and the mistake is common.
- **Never give out the address of an element.** Java's `ArrayList` hands out references to separate objects, not to the slots of its array. Safe, but each element is then an object of its own.
- **Watch every reference while the program runs.** Safe, but every use costs something.
- **Forbid changing the list while somebody is looking into it**, and check that before the program runs.

Rust takes the last one.

## Watch the block move

This program asks where the elements are, before and after a push into a full list:

```rust
fn main() {
    let mut scores: Vec<i32> = Vec::with_capacity(3);
    scores.extend([70, 80, 90]);         // 3 elements, room for 3: full
    let before = scores.as_ptr();        // the address of the block
    scores.push(100);                    // no room: a bigger block is needed
    let after = scores.as_ptr();
    println!("{before:?} {after:?}");
    println!("room for {}", scores.capacity());
}
```

The addresses differ on every run. Here is the principle, with short invented addresses:

| Step | Where the elements are | What `first` would hold |
|---|---|---|
| `first = &scores[0]` | Block at 1000: 70, 80, 90 | 1000, correct |
| `push(100)` finds no room | New block at 5000: 70, 80, 90, 100 | 1000 |
| The old block is freed | 5000 | 1000, memory that is no longer ours |
| `println!("{first}")` | 5000 | Would read freed memory |

(An allocator is sometimes able to extend a block where it stands. You cannot count on that.)

## How the compiler knows

It has no special knowledge about lists. It reads the **signatures**, the lines that declare the functions:

1. `&scores[0]` borrows `scores` as shared, and the result lives as long as `first` is used.
2. `push` is declared as `fn push(&mut self, value: T)`. `&mut` means it needs exclusive access.
3. `first` is used again on the last line, so the shared borrow is still alive at step 2. The two overlap: error.

Remove the `println!` and the code compiles, because the borrow ends at its last use.

This also shows the price. With `Vec::with_capacity(100)` this push would not move anything, but the error stays. The compiler does not know how much room there is. It refuses some harmless programs so that it can catch every harmful one.

The same check protects loops. In `for s in &scores { scores.push(1); }` the loop holds a shared borrow until it ends, so the push is refused.

## How to fix it

- **Finish reading first.** Move the last use of `first` above the `push`.
- **Copy the value out:** `let first = scores[0];`. For a number this is free. For a large value it means a `clone`, which has a cost.
- **Keep the index and not the address.** `scores[0]` is looked up again in the current block. An index has a weakness of its own: after a removal it may name another element.
- **To remove while looping,** use `scores.retain(|s| *s >= 80)`, which does the looping itself.

## A common wrong answer

"The rule is there for threads." It does prevent data races, but this program has one thread. The danger is any change made **through one name** while **another name** still depends on the old state.

## Say it in one breath

"A Vec keeps its elements in one block. When it is full, push copies them to a bigger block and frees the old one, so a reference, which is an address, would point to freed memory. The compiler only sees the signature: push needs `&mut`, and a shared borrow is still in use. So it refuses, even if there is spare room. I copy the value out, or keep the index instead."
