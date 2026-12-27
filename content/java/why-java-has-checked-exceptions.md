+++
title = "Why does Java force you to handle some exceptions but not others?"
difficulty = "medium"
important = false
tags = ["exceptions", "error-handling", "language-design"]
author = "santhosh"

[[points]]
say = "A checked exception is part of the method's signature: the caller must catch it or declare it"
words = ["signature|declare|throws", "catch|handle|pass it on"]

[[points]]
say = "Checked is for failures outside the program's control, such as a missing file, that a caller may recover from"
words = ["outside|recover|missing file|file|network|expected"]

[[points]]
say = "Unchecked is mostly for bugs, such as a null reference, which could happen on almost any line"
words = ["bug|null|programming mistake|programming error|programmer"]

[[points]]
say = "The method that must handle it often cannot do anything useful, so people write an empty catch and hide the error"
words = ["empty catch|swallow|hide|hidden|ignore"]

[[points]]
say = "Checked exceptions do not fit lambdas and general interfaces, which do not declare them"
words = ["lambda|stream|functional interface"]

[why]
reason = "The compiler demands a try block for a missing file but says nothing about a null, and the reason is rarely explained."
satisfies = "It covers a design choice of Java that shapes every method signature and that later languages did not copy."
adds = "You can decide whether your own exception should be checked, by asking what the caller could do about it."
importance = "Readers would add empty catch blocks to satisfy the compiler, and never see that this defeats its purpose."
+++

`Files.readString(path)` does not compile until you deal with `IOException`. But `name.length()` compiles without a word, although it throws `NullPointerException` when `name` is `null`.

Why does Java treat the two differently? And why do many experienced developers dislike the strict kind?

<!-- answer -->

**Short answer:** a **checked** exception is one the compiler forces you to catch or announce. Java uses it for failures that a correct program must still expect, such as a missing file. An **unchecked** exception is mostly for bugs, which could happen anywhere. The idea was that nobody could forget an expected failure. The trouble is that the method being forced often has nothing useful to do.

## Start from the problem

In C, a function reports failure through its return value. Nothing forces you to look at it, so people forget, and the program continues with bad data.

**Exceptions** fix the forgetting. A failure jumps out of the method, and out of its callers, until some code catches it. If nobody does, the thread stops with an error. It cannot be ignored by accident.

But now the failure is **invisible**. Reading `load(path)`, you cannot see that it might throw. You find out from the documentation, or in production.

Java's designers wanted both: errors that cannot be ignored, and errors you can see. So they made the exception part of the method's **signature**, the line that says what goes in and what comes out. If failure is a normal possible result of reading a file, the type of the method should say so, and the compiler should check that the caller has thought about it.

## Two kinds, two reasons

| Kind | Examples | What it means | Compiler |
|---|---|---|---|
| Checked | `IOException`, `SQLException` | Something outside the program failed. The code can be perfect and it still happens | You must catch it or declare it with `throws` |
| Unchecked: `RuntimeException` | `NullPointerException`, `IllegalArgumentException` | Usually a bug. The repair is to change the code | Nothing is required |
| Unchecked: `Error` | `OutOfMemoryError`, `StackOverflowError` | The JVM itself is in trouble | Nothing is required |

Why not check everything? Almost any line can meet a `null`. Every method would have to declare `throws NullPointerException`, and a warning that appears everywhere tells you nothing.

The rule lives only in the **compiler**. The running JVM treats both kinds in the same way.

## Follow one failure

```java
String readConfig(Path path) throws IOException {   // announces it
    return Files.readString(path);
}

void start() {
    String config;
    try {
        config = readConfig(Path.of("app.conf"));
    } catch (IOException e) {
        config = "port=8080";                       // a real decision: use a default
    }
    System.out.println(config);
}
```

Suppose `app.conf` does not exist:

| Step | Where | What happens |
|---|---|---|
| 1 | `Files.readString` | Throws `NoSuchFileException`, a kind of `IOException` |
| 2 | `readConfig` | Has no `catch`, so the exception passes through. The `throws` told us it could |
| 3 | `start` | Catches it and chooses the default |
| 4 | `start` | Prints `port=8080` |

This is the system at its best. `readConfig` does not know what to do, `start` does, and the compiler made sure that somebody decided.

## Why many people dislike it

- **The nearest caller often cannot help.** Between the failure and the code that can decide, there may be ten methods. Each must repeat `throws IOException`. If a low-level method adds a new checked exception, all of them change.
- **It leads to hiding errors.** Under time pressure people write an empty `catch` block to satisfy the compiler. Now the failure is silent, which is worse than having no rule.
- **It does not fit lambdas.** `paths.map(p -> Files.readString(p))` on a stream does not compile. `map` takes a `Function`, whose method declares no checked exception. This became painful in Java 8, and `UncheckedIOException` was added in the same version as a wrapper.

C# and Kotlin looked at Java and left checked exceptions out. Rust kept the goal, failures visible in the type, but made passing one on a single character, `?`.

## How to choose for your own exception

Ask what the caller could do. If a reasonable caller can recover, and should be reminded, make it checked. If the only repair is to change the code, make it unchecked. Many libraries today use unchecked exceptions almost everywhere and describe them in the documentation.

## A common mistake

```java
try {
    save(order);
} catch (IOException e) {
    // nothing here: the order is lost and nobody knows
}
```

If you cannot handle it, do not pretend to. Declare it, or wrap it and keep the cause: `throw new UncheckedIOException(e)`.

## Say it in one breath

"A checked exception is part of the signature, so the caller must catch it or declare it. It is meant for failures outside the program, like a missing file, while unchecked ones are mostly bugs, like a null, that could happen on any line. People dislike checked ones because the nearest caller often cannot help and hides the error in an empty catch, and because they do not work well with lambdas."
