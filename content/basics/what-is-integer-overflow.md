+++
title = "How can adding 1 to a positive number make it negative?"
difficulty = "easy"
important = false
tags = ["numbers", "memory", "fundamentals", "twos-complement"]
author = "santhosh"

[[points]]
say = "An integer has a fixed number of bits, so there is a largest value"
words = ["fixed|limited|32 bit|64 bit|8 bit|largest|maximum|max"]

[[points]]
say = "Going past it is called integer overflow, and the value wraps around"
words = ["overflow|wrap"]

[[points]]
say = "The top bit marks negative numbers (two's complement), so carrying into it flips the sign"
words = ["top bit|first bit|sign bit|leftmost|left most|highest bit|two s complement|twos complement"]

[[points]]
say = "Use a bigger type or checked arithmetic when a value can get that large"
words = ["bigger type|larger type|long|64 bit|checked|check before|exact"]

[why]
reason = "A program can print a negative total from positive inputs with no error, and nothing in the source code explains it."
satisfies = "It covers how whole numbers are stored: a fixed number of bits, with one bit pattern for each value."
adds = "You can predict where a number will wrap, and choose a bigger type or a checked addition before it does."
importance = "Without it, integers look like the numbers of school maths, and bugs in sizes, totals and dates stay a mystery."
+++

In Java, `int x = 2147483647; x = x + 1;` gives `-2147483648`. No error, no warning.

Where does the minus sign come from, and how do you protect a program against this?

<!-- answer -->

**Short answer:** an `int` has 32 bits, so it has a largest value: 2,147,483,647. Adding 1 to it carries into the top bit, and that bit means "negative". This is **integer overflow**. The number wraps around from the largest value to the smallest one.

## Start from the problem

A processor adds numbers with a circuit of a fixed width, usually 32 or 64 bits. So a number needs a fixed-size place, and a fixed-size place has a largest value. It is like an old car's four-digit distance counter: after 9999 it shows 0000, because the fifth digit does not exist.

What should happen at the limit? A language can let the number **grow** into more memory, but then every calculation needs extra work. It can **check** every addition and stop with an error, which also costs a little each time. Or it can keep the bits that fit and carry on. That is what the plain adding circuit does, and many languages chose it for speed.

Negative numbers need a place too. The obvious idea is one bit for the sign and the rest for the size. But then +0 and -0 are two different patterns, and adding a negative number needs different steps from adding a positive one. The system below avoids both problems.

## Why it becomes negative

Use 8 bits to keep it short. With plain counting, 8 bits hold 0 to 255. To store negative numbers too, computers use **two's complement**: the leftmost bit counts as **minus** 128, and the others count as usual.

| Bits | Calculation | Value |
|---|---|---|
| `0000 0001` | 1 | 1 |
| `0111 1111` | 64 + 32 + 16 + 8 + 4 + 2 + 1 | 127, the largest |
| `1000 0000` | -128 | -128, the smallest |
| `1111 1111` | -128 + 127 | -1 |

Now add 1 to 127:

```text
  0111 1111     127
+ 0000 0001       1
-----------
  1000 0000    -128
```

The addition is ordinary binary with carrying. The carry lands in the leftmost bit, and that bit means -128. The same thing happens with 32 bits, only with bigger numbers.

Look at the last row of the table as well: `1111 1111` is -1, and adding 1 to it gives `0000 0000` once the carry falls off the end. One adding circuit is right for both signs, and there is only one zero. The jump at the top is the price.

## What each language does

| Language | Largest `int` plus 1 |
|---|---|
| Java, C#, Go | Wraps to the negative end, silently (C# can be told to check) |
| Rust | Stops with a panic in a debug build, wraps in a release build |
| C, C++ | **Undefined** for signed integers: the compiler may assume it never happens |
| Python | Never overflows; integers grow as needed |
| JavaScript | Different problem: above 9,007,199,254,740,992 normal numbers lose exactness |

## Where it hurts

- **The middle of two indexes.** `(low + high) / 2` overflows in a very large array. Write `low + (high - low) / 2`.
- **Multiplying sizes.** `width * height * 4` can overflow, and then too little memory is reserved. Attackers have used bugs like this.
- **Counting time.** Systems that store seconds since 1970 in a signed 32-bit number run out in January 2038.

## How to protect a program

1. **Use a bigger type** when values can get large: a 64-bit `long` goes up to about 9.2 × 10^18.
2. **Use checked arithmetic**: `Math.addExact(a, b)` in Java throws an exception, and `a.checked_add(b)` in Rust returns `None`.
3. **Check before you calculate**, not after: `if (a > MAX - b)`, for a positive `b`.

## A common mistake

Writing `long total = a * b;` in Java with `int` values. The multiplication happens as `int` and overflows first; only then is the wrong result stored in the `long`. Write `(long) a * b`.

## Say it in one breath

"An int has a fixed number of bits, so it has a maximum. Adding one to it carries into the top bit, which marks negative numbers in two's complement, so the value wraps around to the smallest one. That is integer overflow. I avoid it with a bigger type or checked arithmetic."
