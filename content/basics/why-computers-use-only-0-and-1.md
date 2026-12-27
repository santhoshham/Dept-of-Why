+++
title = "We count with ten digits, so why do computers use only 0 and 1?"
difficulty = "easy"
important = true
tags = ["numbers", "hardware", "fundamentals"]
author = "santhosh"

[[points]]
say = "A digit inside a computer is a physical signal, such as a voltage, and it is never exact"
words = ["voltage|signal|electric|charge", "noise|exact|disturb|drift|vary|varies|interfer"]

[[points]]
say = "With only two levels there is a wide gap, so a disturbed signal is still read correctly"
words = ["gap|far apart|wide|margin|easy to tell|between the levels|distinguish"]

[[points]]
say = "Each circuit sends out a clean signal again, so small errors do not add up"
words = ["clean|restor|refresh|not add up|do not grow|don t grow|accumulat"]

[[points]]
say = "The price is more digits, but the number of them grows slowly"
words = ["more digits|more bits|longer|more wires|20 bits"]

[why]
reason = "Two digits look like a poor choice next to ten, and the usual answer about switches does not say what was gained."
satisfies = "It covers the bottom layer of the topic: how a number exists as something physical in a machine."
adds = "You can explain how unreliable signals give reliable results, and why flash memory breaks the two-level rule."
importance = "Without it, binary is only a fact to accept, although number limits and rounding errors are both built on it."
+++

People count with ten digits. A wire can carry many different voltages, so one wire could stand for any digit from 0 to 9.

Computers still use only 0 and 1, and need many more digits for the same number. Why is that a good trade?

<!-- answer -->

**Short answer:** inside a computer a digit is a physical signal, such as a voltage, and signals are never exact. With two levels far apart, a disturbed signal can still be read correctly. With ten levels close together, a small disturbance turns one digit into another. Using more digits is a small price for getting them right billions of times per second.

## Start from the problem

A **voltage** is the strength of an electrical push, and it can have any value. So the obvious design is ten voltages for ten digits, just as we write numbers.

But no wire is perfect. Neighbouring wires disturb it, heat moves the value a little, and no two parts are made exactly alike. All these small unwanted changes are called **noise**. If you send 0.70 volts, 0.78 may arrive.

You could build better parts, but that is expensive, and noise never becomes zero. You could measure for longer and take an average, but that is slow. A processor has billions of parts, and one wrong digit can ruin a result.

If the noise cannot be removed, the remaining choice is to make it **harmless**: put the levels so far apart that noise cannot carry a signal from one to the next. For a given voltage range, the widest gap comes from using the smallest useful number of levels. That is two.

## Send the digit 7 in both ways

Take a range from 0.0 to 0.9 volts. These round numbers are chosen for the example.

With **ten levels**, the digits are 0.1 volts apart: 0 is 0.0, 1 is 0.1, up to 9 at 0.9. The receiver picks the nearest level, so noise above 0.05 volts gives a wrong digit.

With **two levels**, 0 is 0.0 volts and 1 is 0.9 volts. The receiver only asks: above or below 0.45? Seven in binary is `0111`, which means 0 + 4 + 2 + 1.

| Sent | Voltage sent | Noise | Voltage received | Read as |
|---|---|---|---|---|
| Digit `7`, ten levels | 0.70 | +0.08 | 0.78 | **8, wrong** |
| Bit `0` | 0.00 | +0.08 | 0.08 | 0 |
| Bit `1` | 0.90 | -0.08 | 0.82 | 1 |
| Bit `1` | 0.90 | +0.08 | 0.98 | 1 |
| Bit `1` | 0.90 | -0.20 | 0.70 | 1 |

The same noise that broke the 7 does nothing to the bits. Even 0.20 volts is harmless.

## Why the errors do not pile up

A signal passes through a long chain of circuits. If each one passed on what it received, 0.82 would become 0.75, then 0.60, and in the end it would be wrong.

A digital circuit does not pass on what it received. It decides "this is a 1" and sends out a fresh, clean 1. The noise is removed at every step. This is the real gift of having two levels: a machine made of slightly unreliable parts gives an exact result.

## What it costs

More digits are needed, but fewer than you might fear. Each extra bit **doubles** the number of values:

| Values to tell apart | Decimal digits | Bits |
|---|---|---|
| 10 | 1 | 4 |
| 1,000 | 3 | 10 |
| 1,000,000 | 6 | 20 |

There is a second gain. The adding table for ten digits has 100 entries. For two digits it has 4. So the circuits that calculate are much simpler.

## Not everything uses two levels

Two is a choice and not a law. Some early computers, such as ENIAC, worked in decimal, and the Soviet Setun computer used three levels.

Many modern flash drives store 3 or 4 bits in one cell, which needs 8 or 16 levels. That saves space. But the levels are close together, so reading is slower, more errors happen, and the drive needs extra data to find and correct them. It is the same trade, with the other side chosen.

## A common wrong answer

"Because a transistor is a switch, and a switch is on or off." A transistor can also be partly on; amplifiers for music use it that way. Engineers **choose** to use only the two ends, because those are easy to tell apart. Being fully on or fully off also wastes little power.

## Say it in one breath

"A digit in a computer is a physical signal, and signals always have noise. With two levels there is a wide gap, so a disturbed signal is still read correctly, and each circuit sends out a clean one again. The price is more digits, but every extra bit doubles the range, so that is cheap."
