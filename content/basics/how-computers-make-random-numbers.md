+++
title = "A computer only follows instructions, so how can it produce a random number?"
difficulty = "medium"
important = false
tags = ["randomness", "security", "fundamentals"]
author = "santhosh"

[[points]]
say = "Most random numbers are calculated by a formula, so they are only pseudo-random"
words = ["pseudo|formula|calculat|not really random|look random"]

[[points]]
say = "The start value is called the seed, and the same seed gives the same numbers"
words = ["seed", "same|repeat|again"]

[[points]]
say = "Real unpredictability, called entropy, comes from the physical world, such as tiny timing differences"
words = ["entropy|physical|hardware|outside", "timing|noise|heat|key press|device|physical"]

[[points]]
say = "Passwords, keys and tokens need a secure generator, because an attacker can try every likely seed"
words = ["secure|cryptograph|secrets|operating system", "attacker|guess|predict|token|key"]

[why]
reason = "A machine that always does the same thing should not be able to surprise us, yet random functions are everywhere."
satisfies = "It covers how a predictable machine can seem unpredictable, and where the unpredictable part really comes from."
adds = "You can repeat a random test exactly with a seed, and know when an ordinary random function is unsafe."
importance = "Without it, a normal random function gets used for reset links, and an attacker can calculate the same link."
+++

The same program with the same input gives the same output. That is what makes computers useful. But a game rolls dice, and a website creates a secret code that nobody should be able to guess.

Where does the surprise come from? And is every random number equally safe?

<!-- answer -->

**Short answer:** most random numbers are not random. A formula calculates each one from the one before, and the results only **look** random. If you know the start value, called the **seed**, you know them all. For secrets, the operating system collects small unpredictable events from the physical world and builds the seed from those.

## Start from the problem

A processor cannot "just pick" a number. Every step has one correct result, and a circuit that sometimes gave another one would be broken.

One solution is to measure something outside the calculation: electrical noise, or the exact moment a key is pressed. That is truly hard to predict. But the first sources were slow, and a simulation may need millions of numbers per second. And if a test fails because of a random value, you cannot run it again with the same one.

The opposite solution is a formula that produces a long, mixed-up row of numbers. It is fast, and it can be repeated. But it can be repeated by **anybody** who knows where it started.

So there are two needs that pull in different directions: speed and repeating on one side, and secrecy on the other. This is why computers have two kinds of random numbers, and why mixing them up is a real security bug.

## A tiny random number generator

Here is a complete one: multiply by 5, add 3, and keep the remainder after dividing by 16. Start with the seed 7.

| Step | Calculation | Remainder after dividing by 16 |
|---|---|---|
| 1 | 7 × 5 + 3 = 38 | 6 |
| 2 | 6 × 5 + 3 = 33 | 1 |
| 3 | 1 × 5 + 3 = 8 | 8 |
| 4 | 8 × 5 + 3 = 43 | 11 |
| 5 | 11 × 5 + 3 = 58 | 10 |

The row 6, 1, 8, 11, 10 has no pattern that jumps out. But start with 7 again and you get exactly the same row. This is called a **pseudo-random** generator; "pseudo" means "not real". After 16 numbers this one repeats itself. The generators in real languages use the same idea with a much bigger state, so they do not repeat in practice.

The same idea in code, rolling a die six times:

```python
import random

random.seed(42)                                     # choose the start value
print([random.randint(1, 6) for _ in range(6)])     # [6, 1, 1, 6, 3, 2]
random.seed(42)                                     # same start value
print([random.randint(1, 6) for _ in range(6)])     # [6, 1, 1, 6, 3, 2] again
```

```java
import java.util.Random;

class Main {
    static void sixRolls(Random random) {
        for (int i = 0; i < 6; i++) System.out.print(random.nextInt(1, 7) + " ");
        System.out.println();
    }

    public static void main(String[] args) {
        sixRolls(new Random(42));     // choose the start value
        sixRolls(new Random(42));     // same start value: the same six numbers again
    }
}

// 3 4 1 3 1 2
// 3 4 1 3 1 2
```

```rust
// Rust's standard library has no generator, so this is the formula above with bigger numbers.
fn roll(state: &mut u64) -> u64 {
    *state = state.wrapping_mul(6364136223846793005).wrapping_add(1);   // keeps the lowest 64 bits
    (*state >> 33) % 6 + 1                                              // the high bits are mixed best
}

fn main() {
    let mut state = 42;                                                 // choose the start value
    println!("{:?}", (0..6).map(|_| roll(&mut state)).collect::<Vec<_>>());
    state = 42;                                                         // same start value: the same row again
    println!("{:?}", (0..6).map(|_| roll(&mut state)).collect::<Vec<_>>());
}

// [6, 5, 4, 3, 2, 2]
// [6, 5, 4, 3, 2, 2]
```

This is useful. A test can be repeated exactly, and a game can rebuild a whole world from one number.

## When it becomes dangerous

Suppose a site makes a 12-digit password reset code, and uses the current time in seconds as the seed. A 12-digit code looks impossible to guess: there are a trillion of them. But a day has only 86,400 seconds, so there are only 86,400 possible seeds.

I tried this in Python. I made such a code, and let a loop try every second of that day. It found the code after 51,235 tries, in about a quarter of a second.

The code had 12 digits, but the **surprise** in it was only "which second?". The amount of real surprise is called **entropy**, and a formula can stretch it into more digits but can never add to it.

This has happened for real. In 2008 it was found that a change in Debian Linux had left almost only the process number as the seed for its security keys. For each kind of key there were only about 32,768 possible results, so attackers could make a list of them all.

## Where real surprise comes from

The operating system collects it from the hardware: the exact timing of device events, and on many processors a special circuit that measures electrical noise. It mixes these into a secret seed. Then it uses a **cryptographically secure** generator. That is still a formula, but one where nobody knows a practical way to find the seed, or the next number, from the numbers already seen.

| Need | Use | Examples |
|---|---|---|
| Games, tests, simulations | The normal generator | `random` in Python, `Math.random()` in JavaScript |
| Passwords, keys, codes, tokens | The secure one | `secrets` in Python, `crypto.getRandomValues()` in JavaScript |

The secure one is often slower and cannot be repeated on purpose, so the normal one still has its place.

## A common mistake

Judging by looks: "the codes seem random, so they are safe." The tiny generator above looks random as well. The right question is: **what would an attacker have to know to calculate it?**

## Say it in one breath

"Most random numbers come from a formula, so they are pseudo-random: the same seed gives the same numbers. That is good for tests and games. For keys and tokens I use the secure generator of the operating system, which gets its entropy from physical events such as device timing, so an attacker cannot guess the seed."
