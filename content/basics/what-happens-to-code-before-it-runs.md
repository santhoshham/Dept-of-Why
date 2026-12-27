+++
title = "A processor cannot read Python, Java or C. So what happens to your code before it runs?"
difficulty = "easy"
important = true
tags = ["compilers", "performance", "fundamentals"]
author = "santhosh"

[[points]]
say = "A processor only understands its own machine code, so source text must be translated"
words = ["machine code|machine instruction|machine language"]

[[points]]
say = "A compiler translates the whole program before it runs, for one kind of processor"
words = ["compil", "before|ahead|in advance"]

[[points]]
say = "An interpreter is a program that reads the code and does each step while it runs"
words = ["interpret"]

[[points]]
say = "Many languages first compile to bytecode, a simple form that is not tied to one processor"
words = ["bytecode|byte code|intermediate"]

[[points]]
say = "A just-in-time compiler turns the parts that run often into machine code during the run"
words = ["just in time|jit|while it runs|during the run|at runtime"]

[why]
reason = "People sort languages into compiled and interpreted, but that does not explain what the machine is really given."
satisfies = "It covers how a program goes from text a person writes to steps a processor can carry out."
adds = "You can explain why some errors appear before the first line runs, and why the same loop differs so much in speed."
importance = "Without it, start-up time, speed and the need for a separate file per processor look like unrelated facts."
+++

You write `price * count + 5` in a text file. The processor in your computer has never heard of Python, Java or C, and it cannot read text.

Something must happen in between. What is it, and why do languages do it in different ways?

<!-- answer -->

**Short answer:** a processor only runs **machine code**, numbers that stand for very simple steps. A **compiler** translates the whole program before it runs. An **interpreter** is a program that reads your code and does what it says, step by step. Many languages mix both: they compile to a simple in-between form, interpret it, and turn the busiest parts into machine code during the run.

## Start from the problem

A processor is a circuit. It can do a small set of steps, such as "add these two numbers" or "copy this value", and each step has a number. Nothing else has any meaning to it.

People did write those numbers by hand once. It was slow, full of mistakes, and useless on a different kind of processor, because every family has its own numbers. So we write text that is easy for people, and let a program do the translating.

But when? Translate **everything before** the run, and the program is fast, but the result fits only one kind of processor, and you must wait after each change. Translate **during** the run, and the same file works everywhere at once, but the work of reading the code is repeated each time a line runs.

Neither is best for everybody. That is why there are several designs, and why the most common one today takes a part of each.

## One line, two translations

The formula is `price * count + 5`. I gave it to a C compiler on a Mac with an ARM processor. After the translation, only this was left:

```text
mov   w8, #5            put 5 in a slot called w8
madd  w0, w1, w0, w8    multiply two values, add w8
ret                     return
```

Those are real processor steps, written here with names in place of numbers. The compiler even noticed that this processor can multiply and add in one step.

Python 3.12 translates too, but into **bytecode**: simple steps for an imaginary machine, not for a real processor. A program, the interpreter, reads them one at a time. With `price` 20 and `count` 3:

| Bytecode step | What the interpreter does | Values it is holding |
|---|---|---|
| `LOAD_FAST price` | Takes the value of `price` | 20 |
| `LOAD_FAST count` | Takes the value of `count` | 20, 3 |
| `BINARY_OP *` | Multiplies the last two | 60 |
| `LOAD_CONST 5` | Takes the number 5 | 60, 5 |
| `BINARY_OP +` | Adds the last two | 65 |
| `RETURN_VALUE` | Gives back the result | empty |

For each row, the interpreter runs many machine steps of its own: read the next bytecode, find out what it means, check what types the values have, then do it. This is the main reason a plain Python loop is much slower than the same loop in C.

## Translating during the run

Most programs spend most of their time in a small part of the code. A **just-in-time compiler**, or JIT, uses that. The program starts in the interpreter, which counts what runs often. Those parts are then compiled to machine code while the program is running. Java and JavaScript usually work this way.

| Way | Strong at | Pays with |
|---|---|---|
| Compile before (C, Rust, Go) | Speed from the first second | A build step, and one file per kind of processor |
| Interpret bytecode (standard Python) | Quick start, same code everywhere | Slow loops |
| JIT (Java, JavaScript) | Same code everywhere, fast after a while | Slower at first, extra memory |

## See the translation happen

Put `print("first line")` on line 1 of a Python file, and leave out a closing bracket on line 2. Python prints a `SyntaxError` and **not** "first line". The whole file is translated before anything runs, and that failed.

Now write `prnt("oops")` on line 2 instead. "first line" appears, and then a `NameError`. The code could be translated, and the missing name was only noticed when that line ran. A C or Rust compiler would refuse to build that program at all.

## A common wrong answer

"Python is an interpreted language and Java is a compiled one." Both compile to bytecode first. Being compiled or interpreted also belongs to the **tool**, not to the language: PyPy runs Python with a JIT, and Java can be compiled to machine code in advance with GraalVM.

## Say it in one breath

"A processor only understands machine code, so my text has to be translated. A compiler does that before the program runs, and an interpreter reads the code and does each step during the run. Many languages compile to bytecode first and then use a just-in-time compiler for the parts that run often."
