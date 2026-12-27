+++
title = "Why does 0.1 + 0.2 not equal 0.3?"
difficulty = "easy"
important = true
tags = ["numbers", "floating-point", "fundamentals"]
author = "santhosh"

[[points]]
say = "Computers store these numbers in binary, with powers of two"
words = ["binary|base 2|base two|powers of two|power of two"]

[[points]]
say = "0.1 has no exact binary form: its digits repeat forever, like 1/3 in decimal"
words = ["repeat|forever|no exact|not exact|cannot be exact|infinite|never end|1 3|one third"]

[[points]]
say = "Space is limited, so the value is rounded and small errors show up in the result"
words = ["round|approximat|closest|nearest|cut off"]

[[points]]
say = "Do not compare with ==; check that the difference is very small"
words = ["difference|tolerance|epsilon|close enough|isclose|very small"]

[[points]]
say = "For money, use whole cents or a decimal type"
words = ["cents|decimal|integer|whole number"]

[why]
reason = "The simplest possible sum gives a strange answer, and most people blame the language instead of the way numbers are stored."
satisfies = "It covers how fractions are stored: a limited number of binary digits, rounded to the nearest value available."
adds = "You can tell which fractions are exact, compare results with a tolerance, and pick a safe type for money."
importance = "Without it, you would trust == on decimals and store prices in a type that cannot hold ten cents exactly."
+++

Type `0.1 + 0.2` into Python, Java or JavaScript and you get `0.30000000000000004`. Comparing it with `0.3` gives false.

Is this a bug in the language? What is going on?

<!-- answer -->

**Short answer:** it is not a bug. Computers store such numbers in **binary**, and 0.1 cannot be written exactly in binary, just as 1/3 cannot be written exactly in decimal. The computer stores the closest value it can. The tiny errors add up and become visible.

## Start from the problem

There are endlessly many fractions between 0 and 1, but a number in memory gets a limited number of bits. So most fractions cannot have a bit pattern of their own.

One idea is to store every number as an exact fraction, such as 1/10. That works, but the two parts grow longer with every calculation, and the program gets slower and slower. Another idea is a fixed number of decimal places. That is good for prices, but it cannot hold both the size of an atom and the distance to a star.

So processors use a compromise called **floating point**: keep a fixed number of digits, and store separately where the point goes. The range is huge, and the price is rounding.

You already know such rounding. 1/3 in decimal is 0.3333..., without end. With room for four digits, three of those add up to 0.9999, not 1.

## Why 0.1 does not fit

Decimal can only write a fraction exactly if it is made of tenths, hundredths, thousandths and so on. Processors work in binary, which uses **halves, quarters, eighths, sixteenths**.

| Number | As binary fractions | Exact in binary? |
|---|---|---|
| 0.5 | 1/2 | Yes |
| 0.75 | 1/2 + 1/4 | Yes |
| 0.1 | 1/16 + 1/32 + 1/256 + ... | No, it never ends |

In binary, 0.1 is `0.000110011001...`, where `0011` repeats forever.

## What is really stored

A normal decimal number in most languages is a **64-bit floating-point number**, often called a `double`. It keeps 53 significant binary digits, and everything after that is rounded. These are the exact values stored, shortened here to 24 digits after the point:

| You write | What is stored |
|---|---|
| `0.1` | 0.100000000000000005551115... |
| `0.2` | 0.200000000000000011102230... |
| `0.1 + 0.2` | 0.300000000000000044408920... |
| `0.3` | 0.299999999999999988897769... |

Both inputs are slightly too big, and the sum is rounded once more. Meanwhile, the closest value to 0.3 is slightly too small. The last two rows are different numbers, so `==` says false.

## Why does printing 0.1 show 0.1?

Python and JavaScript print the **shortest** decimal that leads back to the same stored value. For 0.1 that is `0.1`, which hides the error. The sum is a different stored value, so it needs more digits: `0.30000000000000004`.

## What to do about it

```python
import math
from decimal import Decimal

print(0.1 + 0.2 == 0.3)                                    # False
print(math.isclose(0.1 + 0.2, 0.3))                        # True: the difference is tiny
print(Decimal("0.1") + Decimal("0.2") == Decimal("0.3"))   # True: decimal arithmetic
print(0.5 + 0.25 == 0.75)                                  # True: exact in binary
```

```java
import java.math.BigDecimal;

class Main {
    public static void main(String[] args) {
        System.out.println(0.1 + 0.2 == 0.3);                    // false
        System.out.println(Math.abs(0.1 + 0.2 - 0.3) < 1e-9);    // true: the difference is tiny
        BigDecimal sum = new BigDecimal("0.1").add(new BigDecimal("0.2"));
        System.out.println(sum.compareTo(new BigDecimal("0.3")) == 0);   // true: decimal arithmetic
        System.out.println(0.5 + 0.25 == 0.75);                  // true: exact in binary
    }
}
```

```rust
fn main() {
    println!("{}", 0.1 + 0.2 == 0.3);                        // false
    println!("{}", (0.1_f64 + 0.2 - 0.3).abs() < 1e-9);      // true: the difference is tiny
    // The standard library has no decimal type, so count in whole cents:
    println!("{}", 10 + 20 == 30);                           // true: whole numbers are exact
    println!("{}", 0.5 + 0.25 == 0.75);                      // true: exact in binary
}
```

- **Comparing:** check that the difference is very small, instead of using `==`.
- **Money:** store whole cents (`1999` instead of `19.99`), or use a decimal type such as Java's `BigDecimal`. Create it from text: `new BigDecimal(0.1)` copies the error in.
- **Science, graphics, machine learning:** floating point is normally the right choice. One rounding changes about the 16th or 17th digit, and most measurements are far less exact than that. In long calculations the errors can grow, so experts plan the order of the steps.

## A common wrong answer

"JavaScript is bad at maths." Every language that uses standard 64-bit floating point (the **IEEE 754** standard) gets the same result. Some just print fewer digits by default, which hides it.

## Say it in one breath

"Floating-point numbers are stored in binary, and 0.1 has no exact binary form, because its digits repeat forever like one third in decimal. So the computer rounds to the nearest value and the small errors show. I compare with a tolerance instead of equals, and for money I use whole cents or a decimal type."
