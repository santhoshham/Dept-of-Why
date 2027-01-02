+++
title = "Why do array indexes start at 0 and not 1?"
difficulty = "easy"
important = false
tags = ["arrays", "memory", "fundamentals"]
author = "santhosh"

[[points]]
say = "An index is an offset: how far the element is from the start of the array"
words = ["offset|distance|how far|steps from|away from"]

[[points]]
say = "The elements sit next to each other in one block of memory"
words = ["next to each other|contiguous|one block|side by side|continuous|together in memory"]

[[points]]
say = "The address is the start address plus index times element size"
words = ["address", "size|multipl|times|bytes"]

[[points]]
say = "Starting at 1 would need an extra subtraction, or a wasted slot"
words = ["subtract|minus|extra|i 1|wasted"]

[why]
reason = "Starting at zero looks like an odd habit, and most people accept it without learning that it describes something real."
satisfies = "It reveals what an array is: one block of memory where every position is calculated and never searched for."
adds = "You can work out the address of any element by hand and see why reading by index takes the same time everywhere."
importance = "Heaps, hash tables and ring buffers all depend on index arithmetic, and this is where that arithmetic is explained."
+++

In most languages the first element of an array is `a[0]`, not `a[1]`. People count from one, so this looks strange.

Why was it designed this way, and what does the computer actually do when you write `a[3]`?

<!-- answer -->

**Short answer:** an index is not a position like "first" or "second". It is an **offset**: how many elements to skip from the start of the array. The first element is at the start, so you skip 0. This makes finding any element one small calculation.

## Start from the problem

Memory is a long row of numbered bytes, and the number of a byte is its **address**. You store five numbers and later want the fourth. How does the program find it?

- **Remember the address of every element.** An address takes 8 bytes on most computers, and each number may take only 4. The notes would be bigger than the data, and you would still have to find the right note first.
- **Walk from the first element**, moving on until you arrive. That gets slower the further you go.

There is a better way if you accept two rules: all elements have the same size, and they sit next to each other with no gaps. Then you only need to remember where the block **starts**. Everything else can be calculated.

For that calculation, the useful question is not "which element is it?" but "**how many elements do I skip** to get there?". For the fourth element you skip 3. For the first you skip 0.

## What an array looks like in memory

Take `int a[5] = {10, 20, 30, 40, 50}`. Each `int` here uses 4 bytes. Say the block starts at address 1000:

| Element | Value | Address | Bytes from the start |
|---|---|---|---|
| `a[0]` | 10 | 1000 | 0 |
| `a[1]` | 20 | 1004 | 4 |
| `a[2]` | 30 | 1008 | 8 |
| `a[3]` | 40 | 1012 | 12 |
| `a[4]` | 50 | 1016 | 16 |

The calculation is:

```text
address of a[i] = start + i * element size
address of a[3] = 1000  + 3 * 4 = 1012
```

There is no searching. `a[3]` and `a[3000000]` need the same calculation, which is why reading by index is O(1), meaning the work does not grow with the size of the array.

## What would change if we started at 1

The first element would be `a[1]`, but it still sits at the start of the block. The formula becomes:

```text
address of a[i] = start + (i - 1) * element size
```

Now there is an extra subtraction. A compiler can often hide that cost, for example by adjusting the start address in advance, so speed is not a strong argument today. The stronger reason is that zero matches what the machine does.

## You can see it in C

In C, `a[i]` is defined as `*(a + i)`: go to the start, move `i` elements forward, read what is there.

```c
#include <stdio.h>

int main(void) {
    int a[5] = {10, 20, 30, 40, 50};
    printf("%d\n", *(a + 3));  // 40: move 3 elements from the start
    printf("%d\n", a[3]);      // 40: the same thing, written nicely
}
```

C made this style popular, and C++, Java, JavaScript, Python and Rust all follow it.

## Zero also makes ranges neat

With zero, an array of length `n` has the indexes from 0 up to, but not including, `n`. So `for (i = 0; i < n; i++)` runs exactly `n` times, and the length of the range from `start` to `end` is just `end - start`. Going around in a circle is easy too: `i % n` always gives a valid index.

## A common wrong answer

"Computers count from zero." Not really. It is a choice made by language designers. Fortran, Lua, MATLAB, R and Julia start at 1 by default and work fine. They chose to match how people and mathematics count, and the compiler or interpreter does the adjustment.

## Say it in one breath

"An index is an offset from the start, not a position. The elements sit next to each other in memory, so the address is the start plus the index times the element size, and the first element is zero steps away. Starting at one would need an extra subtraction."
