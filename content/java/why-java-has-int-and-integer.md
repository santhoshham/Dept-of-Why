+++
title = "Why does Java have both int and Integer, and what does switching between them cost?"
difficulty = "easy"
important = false
tags = ["types", "memory", "performance", "boxing"]
author = "santhosh"

[[points]]
say = "An int variable holds the number itself, while an Integer variable holds a reference to an object"
words = ["number itself|value itself|value directly|the number directly|plain number|raw number", "reference|object|points to"]

[[points]]
say = "Collections and generics work only with objects, so an int must be wrapped to go into a list"
words = ["list|collection|generic|map", "object|wrap"]

[[points]]
say = "Java converts between the two by itself: boxing wraps the number, unboxing takes it out"
words = ["unbox|automatic|by itself|takes it out|hidden"]

[[points]]
say = "Boxing costs memory and time: a new object for most values, and one more jump to read it"
words = ["memory|new object|allocat|garbage|slower|16 bytes|more space"]

[[points]]
say = "An Integer can be null, and unboxing null throws a NullPointerException"
words = ["null"]

[why]
reason = "Two types for one whole number look like a mistake in the language, and Java hides the step between them."
satisfies = "It covers the line between plain values and objects, which runs through the whole of Java."
adds = "You can spot hidden conversions in a loop, and explain a NullPointerException on a line that only does arithmetic."
importance = "Slow number code and strange null errors would have no visible cause, because the source shows no conversion."
+++

These two loops do the same sum, and both end at 500500. Only the type of the sum differs, `long` or `Long`:

```java
long sum = 0;
for (int i = 1; i <= 1000; i++) sum += i;

Long total = 0L;
for (int i = 1; i <= 1000; i++) total += i;
```

The second one may create almost a thousand objects on the way. Why does Java have two kinds of number at all?

<!-- answer -->

**Short answer:** an `int` is a plain number, stored directly in the variable. An `Integer` is an object with a number inside. Plain numbers make arithmetic fast and lists of numbers small. Objects are needed because collections such as `ArrayList` can hold only references to objects. Java converts between the two by itself, which is comfortable and hides the cost.

## Start from the problem

Object-oriented languages have a tempting idea: let **everything** be an object. Then one list type can hold names, dates and numbers, and there is only one set of rules.

But look at what a number would become. An object lives on the heap, the memory area for things created with `new`. It carries some bookkeeping, such as which class it belongs to. A variable does not contain it, only a reference to it. To add two numbers, the program would follow two references, read the two values, add them, and create an object for the result. The addition itself is one processor instruction. Everything around it costs more than the work.

Java was designed in the 1990s for small machines, so it kept eight **primitive types**, among them `int`, `long`, `double` and `boolean`. They are plain values.

That creates the opposite problem. A collection has to work with one kind of thing, and Java's collections store references. An `int` is not a reference. So each primitive has a partner class that wraps it: `Integer` for `int`, `Long` for `long`.

## What the difference costs

These sizes are for the standard JVM, HotSpot, on a 64-bit machine with its usual settings:

| A million numbers in | Each number takes | Total |
|---|---|---|
| `int[]` | 4 bytes | About 4 MB |
| `Integer[]` | 4 bytes for the reference and 16 for the object | Up to about 20 MB |

There is also a cost in speed. The numbers in an `int[]` lie side by side, so the processor reads many of them at once. With `Integer[]`, it has to follow a reference for each one, and the object may be anywhere.

## The hidden conversion

Until Java 5 you wrote the wrapping yourself. Since then the compiler inserts it:

- **Boxing** puts a number into an object: `Integer.valueOf(5)`.
- **Unboxing** takes it out: `box.intValue()`.

So the innocent line `total += i` from the question becomes, in effect:

```java
total = Long.valueOf(total.longValue() + i);
```

A `Long` can never change its number, so every new sum needs another object:

| `i` | `total` before | `total` after | Which object? |
|---|---|---|---|
| 1 | 0 | 1 | A stored one |
| 2 | 1 | 3 | A stored one |
| 15 | 105 | 120 | A stored one |
| 16 | 120 | 136 | A new one |
| 1000 | 499500 | 500500 | A new one |

The usual Java (OpenJDK) keeps ready-made objects for the small values from -128 to 127. From the 16th step on, the sum is larger, so each of the remaining 985 steps asks for a new object, and the previous one becomes garbage. The JIT compiler, which optimises running code, can sometimes remove such objects, but you should not count on it. The first loop never creates any.

## The surprise called null

A reference can point to nothing. A plain number cannot. So this line can fail:

```java
Map<String, Integer> stock = new HashMap<>();
int apples = stock.get("apples");     // NullPointerException
```

The key is missing, so `get` returns `null`. The hidden `intValue()` is then called on nothing. `stock.getOrDefault("apples", 0)` avoids it.

Sometimes `null` is exactly what you want. A `0` cannot tell you whether a customer's age is unknown, and an `Integer` that is `null` can.

## Which one to use

- **`int`** for calculations, counters, loops and large arrays.
- **`Integer`** when a collection needs it, or when "no value" is a real answer.
- **`IntStream` or `int[]`** when you process many numbers and memory matters.

For years, a project named Valhalla has worked on letting objects be stored as compactly as primitives. Its goal shows that this split is a compromise.

## A common mistake

Comparing two `Integer` values with `==`. That asks whether they are the same object. Because small values share stored objects, it is true for 127 and usually false for 128. Use `equals()`, or unbox them first.

## Say it in one breath

"An int is the number itself, so it is small and fast. An Integer is an object holding a number, and Java needs it because collections store only references to objects. The compiler boxes and unboxes by itself, which hides the cost: more memory and often a new object for each result. And an Integer can be null, so unboxing it can throw a NullPointerException."
