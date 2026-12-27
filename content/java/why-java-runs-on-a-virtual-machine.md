+++
title = "Java does not compile to machine code, so how can it be fast?"
difficulty = "medium"
important = true
tags = ["jvm", "jit", "performance", "fundamentals"]
author = "santhosh"

[[points]]
say = "javac produces bytecode, instructions for a virtual machine, so the same file runs on any processor that has a JVM"
words = ["bytecode|byte code", "any|every|same|portable|platform|anywhere"]

[[points]]
say = "The JVM starts by interpreting the bytecode, which starts quickly but runs slowly"
words = ["interpret"]

[[points]]
say = "It counts how often code runs, and the JIT compiler turns the hot parts into machine code"
words = ["jit|just in time|machine code|native code", "hot|often|frequent|count|many times"]

[[points]]
say = "Because it compiles while the program runs, it can use what really happens, and go back if a guess was wrong"
words = ["guess|assum|observ|profile|really happen|actually happen|sees what|seen|deoptimi|go back|goes back|inline"]

[[points]]
say = "The price is a slow start (warm-up) and extra memory"
words = ["warm|slow start|slow at first|starts slow|startup|start up|extra memory|more memory"]

[why]
reason = "Running instructions through a second program should be slow, yet Java is used where speed matters."
satisfies = "It explains why the JVM exists at all, which every other question in this topic takes for granted."
adds = "You can explain why a Java service is slow for its first minutes, and why a quick timing test gives wrong numbers."
importance = "The JIT compiler appears in the questions on volatile and happens-before, but nothing would say what it is for."
+++

A C++ compiler produces instructions that your processor runs directly. The Java compiler, `javac`, does not. It produces **bytecode**, instructions for a machine that does not exist, and another program has to run them.

That extra layer should make everything slow. Why did Java choose it, and why is the result fast anyway?

<!-- answer -->

**Short answer:** bytecode lets one compiled file run on any kind of computer. The **JVM** (Java Virtual Machine) first runs it slowly, one instruction at a time, and counts which parts run often. Those parts are compiled to real machine code **while the program runs**. So the code that takes most of the time ends up running directly on the processor.

## Start from the problem

Processors do not all speak the same language. A program compiled for an Intel chip on Windows does not run on an ARM chip on Linux. In C++ you build a separate version for each combination. In the 1990s Java was aimed at small devices and then at web pages, where the author cannot know what machine the code will land on.

One answer is to send the **source code** and compile it on arrival. That is slow to start, and the reader gets your source. Another is to send instructions for an **imaginary processor**, and give every real machine a program that acts like it. That is bytecode and the JVM.

But acting like a processor is expensive. For each bytecode instruction the JVM must read it, find out what it means, and jump to the code that does it. A single addition becomes several steps. Compiling everything to machine code at startup would fix that, but then you wait for code that may run only once. The JVM needs a way to pay for compiling only where it pays back.

## Compile only what is hot

In most programs a small part of the code does most of the work. So HotSpot, the standard JVM, begins by **interpreting** (the step-by-step way) and counts how often each method and loop runs. Code that passes a limit is called **hot**. The **JIT compiler** ("just in time") translates it to machine code in the background, and later calls use that version.

Take this method:

```java
static int square(int x) {
    return x * x;
}
```

`javac` turns the body into four bytecode instructions:

```text
iload_0     push x
iload_0     push x again
imul        multiply the two
ireturn     return the result
```

Now a loop calls it a million times:

| Stage | Who runs `square` | What happens |
|---|---|---|
| First calls | Interpreter | Four instructions, each one looked up and carried out. A counter goes up |
| After some hundreds of calls | Quick compiler (C1) | Simple machine code, which still collects information |
| After some thousands of calls | Optimising compiler (C2) | Fast machine code. The call itself is usually removed, and `x * x` is placed straight into the loop |

Copying a small method into the place that calls it is called **inlining**. The exact limits depend on the JVM version and its settings.

## What a compiler can learn by waiting

Compiling late has an advantage: the JVM can see what the program **really does**.

Suppose the code calls `shape.area()`, and only `Circle` objects have ever appeared there. A compiler working before the program runs often cannot be sure of that. The JVM can guess "it is always a `Circle`", inline that version, and keep a way to notice if the guess fails. If a `Square` turns up later, the JVM throws the fast code away, returns to the interpreter for a moment, and compiles again. This step back is called **deoptimisation**. It makes bold guesses safe.

## What it costs

- **Warm-up.** A freshly started program runs slowly until its hot code is compiled. This hurts short command-line tools and services that start and stop often.
- **Memory.** The JVM, its compilers, the counters and the compiled code all take space.
- **Less predictable speed.** The same method can have several speeds during one run.

For cases where startup matters most, tools such as GraalVM Native Image compile Java to machine code in advance. You then give up some of the learning described above.

## A common mistake

Timing a method once and trusting the number. You mostly measured the interpreter. Or you loop a million times and ignore the result, and the JIT compiler removes the work because nobody uses it. Use JMH, the benchmark tool from the OpenJDK project, which warms the code up and guards against this.

## Say it in one breath

"javac produces bytecode, so the same file runs on any machine with a JVM. The JVM starts by interpreting it, counts which code is hot, and the JIT compiler turns that into machine code. Because it compiles during the run, it can guess from what it has seen and go back if the guess is wrong. The price is warm-up time and extra memory."
