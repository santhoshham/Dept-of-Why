+++
title = "An array has a fixed size, so how can ArrayList, Vec or a Python list keep growing?"
difficulty = "medium"
important = false
tags = ["arrays", "memory", "complexity"]
author = "santhosh"

[[points]]
say = "Inside is a normal fixed-size array with spare room: length and capacity are different"
words = ["capacity|spare|extra room|extra space|free slot"]

[[points]]
say = "When it is full, a bigger array is allocated and the elements are copied over"
words = ["bigger|larger|new array|new block|double", "copy|copie|copying|move"]

[[points]]
say = "It grows by a factor such as 2, not by a fixed amount, so copies are rare"
words = ["double|doubling|factor|multipl|twice|1 5"]

[[points]]
say = "One append can be O(n), but the average is O(1), called amortized"
words = ["amortized|amortised|average|spread"]

[why]
reason = "People use growing lists every day, although the array underneath cannot grow at all, and that contradiction needs an answer."
satisfies = "It shows how spare room turns an expensive operation into one that is cheap on average."
adds = "You can say why a list multiplies its size instead of adding to it, and when to reserve space in advance."
importance = "It is the only question that explains amortized cost, without which \"append is O(1)\" is a claim to memorise."
+++

An array is one fixed block of memory. But you can call `add` on an `ArrayList`, `push` on a Rust `Vec` or `append` on a Python list as many times as you like.

What happens inside when it runs out of room, and why is adding still called O(1)?

<!-- answer -->

**Short answer:** the list hides a normal array that is bigger than it needs to be. When that array is full, the list allocates a bigger one, copies everything over and frees the old one. The new array is usually 1.5 or 2 times larger, so copying happens so rarely that the average cost of an append stays constant.

## Start from the problem

You are collecting search results and do not know how many will come. An array wants its size now.

- **Reserve a huge array to be safe.** Most programs would waste most of that memory, and one day even "huge" is too small.
- **Extend the array where it is.** The memory right after it may already belong to something else. The array also cannot continue in another place, because it finds `a[i]` with one calculation that needs one unbroken block.
- **Make a new array, one slot bigger, for every item.** This always works, but each append copies everything stored so far.

Copying cannot be avoided, so the remaining question is how to copy **rarely**. The answer is to take more room than you need each time you move, and fill it before moving again.

## Length and capacity

A growing list therefore keeps two numbers:

- **Length:** how many elements you have added.
- **Capacity:** how many elements fit in the hidden array.

If the length is smaller than the capacity, adding is trivial: write into the next free slot and increase the length.

## Watch it grow

This Rust program prints a line each time the capacity changes:

```rust
fn main() {
    let mut v: Vec<u32> = Vec::new();
    let mut cap = v.capacity();
    for i in 1..=1000 {
        v.push(i);
        if v.capacity() != cap {
            println!("push {}: capacity {} -> {}", i, cap, v.capacity());
            cap = v.capacity();
        }
    }
}
```

The output starts like this (the exact growth steps can differ between versions):

| Push number | Old capacity | New capacity | Elements copied, at most |
|---|---|---|---|
| 1 | 0 | 4 | 0 |
| 5 | 4 | 8 | 4 |
| 9 | 8 | 16 | 8 |
| 17 | 16 | 32 | 16 |
| 33 | 32 | 64 | 32 |

In 1,000 pushes the capacity changed only 9 times.

## Why multiply and not add?

Suppose the list grew by one slot each time. Every append would copy everything. Here is the total number of elements copied for 1,000 appends, counted by a small simulation that starts with no room:

| Growth rule | Elements copied | Copies per append |
|---|---|---|
| Add 1 slot | 499,500 | about 500 |
| Add 10 slots | 49,500 | about 50 |
| Double | 1,023 | about 1 |

With doubling, each copy is twice as big as the last one but happens half as often. The total stays below 2 copies per append, no matter how long the list gets.

This is called **amortized O(1)**: a single append can be slow, O(n), but the cost spread over all appends is constant.

## What real languages use

- **Rust `Vec`** currently doubles.
- **Java `ArrayList`** in OpenJDK grows by about 1.5 times.
- **Python lists** grow by roughly one eighth, plus a little.

A bigger factor means fewer copies but more unused memory. That is the trade.

## A common mistake

Adding a million items one by one when you already know there will be a million. Tell the list in advance and it allocates once: `Vec::with_capacity(1_000_000)` in Rust, `new ArrayList<>(1_000_000)` in Java.

Another trap: "amortized O(1)" does not mean every append is fast. In a program that must never pause, the one append that copies everything matters.

## Say it in one breath

"Inside there is a normal array with spare capacity. When it fills up, the list allocates a bigger array, usually one and a half or two times the size, and copies the elements over. Because it grows by a factor, copies are rare, so append is amortized O(1) even though a single append can be O(n)."
