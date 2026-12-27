+++
title = "Why does Java forget the String in List<String> when the program runs?"
difficulty = "medium"
important = false
tags = ["generics", "types", "collections", "jvm", "type-erasure"]
author = "santhosh"

[[points]]
say = "Generics are checked by the compiler and then removed; this is called type erasure"
words = ["compiler|compile time", "eras|remove|thrown away|throws away|forget|gone"]

[[points]]
say = "Java added generics late and wanted old and new code to work together without rewriting"
words = ["old code|older code|existing code|old librar|compatib|before generics|already written|old class"]

[[points]]
say = "The compiler puts a cast where a value comes out, so a wrong element fails there"
words = ["cast"]

[[points]]
say = "T becomes Object, and an int is not an object, so List<int> is impossible and Integer is used"
words = ["primitive|not an object|not object|integer|box"]

[[points]]
say = "new T[] is not allowed, because an array must know its element type when it runs"
words = ["array"]

[why]
reason = "Generics have strange limits, such as no new T[] and no List of int, that look like arbitrary rules."
satisfies = "It separates what the compiler knows about your code from what the running JVM knows."
adds = "You can work out each limit from one decision, and read a ClassCastException on a line with no visible cast."
importance = "Readers would memorise the limits one by one and expect the JVM to protect a list that it cannot check."
+++

The compiler knows that a `List<String>` holds only strings. But ask the running program, and a `List<String>` and a `List<Integer>` have exactly the same class. You also cannot write `new T[10]` or `List<int>`.

Why does Java throw this information away, and how do these limits follow from it?

<!-- answer -->

**Short answer:** generics are a check done by the **compiler**. After the check, the type in the angle brackets is removed, and the JVM sees a plain `List`. This is called **type erasure**. Java did it so that code written before generics existed could keep working together with new code. The limits follow: the running program cannot use a type it no longer knows.

## Start from the problem

For its first years Java had no generics. A `List` held `Object`, which can be anything. You had to convert each element yourself, and a wrong one was found only when the program ran:

```java
List names = new ArrayList();
names.add(42);                          // nobody complains
String s = (String) names.get(0);       // ClassCastException here
```

Generics, added in Java 5 (2004), move that error to compile time. But by then a huge amount of Java existed, and all of it used the plain `List`.

One option was to make `List<String>` a really new type at run time. Then an old library that expects `List` could not simply accept it. Every library would have to be converted, and you could not convert yours until the ones you depend on were done. C# took a road like this and added a second set of collection classes beside the old ones.

Java wanted the same `List` to serve both worlds. That is possible only if a `List<String>` **is** a plain `List` when the program runs.

## What the compiler does

It checks your code using the full types. Then it erases them, and adds casts where values come out:

| You write | The JVM gets, in effect |
|---|---|
| `List<String> names = new ArrayList<>();` | `List names = new ArrayList();` |
| `names.add("sam");` | `names.add("sam");` |
| `names.add(42);` | Nothing: the compiler rejects it |
| `String s = names.get(0);` | `String s = (String) names.get(0);` |

A type parameter `T` becomes `Object`. If it has a limit, such as `T extends Number`, it becomes that limit.

So this prints `true`:

```java
System.out.println(new ArrayList<String>().getClass()
                == new ArrayList<Integer>().getClass());
```

## The limits follow from this

- **No `List<int>`.** The erased list stores `Object` references. An `int` is a plain number and not an object, so it does not fit. You use `List<Integer>`, and each number is wrapped in an object, which takes more memory.
- **No `new T[10]`.** Arrays work the other way. A Java array remembers its element type and checks every store while the program runs. To create one, the JVM needs the real type, and `T` is gone.
- **No `x instanceof T`.** There is nothing left to compare with.
- **No two methods `save(List<String>)` and `save(List<Integer>)` in one class.** After erasure both are `save(List)`.

The usual way around it is to pass the type as a value, for example `String.class`.

## How a wrong element gets in

Old-style code can still go around the check:

```java
List<String> names = new ArrayList<>();
List raw = names;                 // allowed, for old code
raw.add(42);                      // only a warning
String s = names.get(0);          // ClassCastException here
```

The list accepts 42, because at run time it is only a `List`. The failure comes later, at the hidden cast on the last line, which may be far from the real mistake. That is why the "unchecked" warning deserves attention.

## Was it a good trade?

It let the whole Java world move step by step, with old and new code in one program. The cost is still paid today: wrapped numbers, odd limits, and errors that appear late.

## A common wrong answer

"All generic information is lost." It is lost for **objects**: a list cannot tell you what it was made for. But the types written in **declarations** of fields, methods and classes are kept in the class file, where reflection (code that inspects classes) can read them. Libraries that turn JSON into objects use this to see that a field is a `List<String>`.

## Say it in one breath

"Generics are checked by the compiler and then erased, so at run time a `List<String>` is just a `List`. Java did it so old code could work with new code. The compiler adds casts where values come out. Because T becomes Object, a primitive like int does not fit, and because an array needs its real element type, you cannot write new T[]."
