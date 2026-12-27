+++
title = "Why can a program not read the disk by itself, and what happens when it asks the kernel?"
difficulty = "medium"
important = false
tags = ["kernel", "system-calls", "user-mode"]
author = "santhosh"

[[points]]
say = "A system call is how a program asks the kernel to do something it is not allowed to do itself"
words = ["ask|request|service|privileged|on its behalf|on behalf", "kernel|operating system|os"]

[[points]]
say = "The program puts the call number and the arguments in registers and runs a trap instruction"
words = ["trap|software interrupt|special instruction|syscall instruction|svc|interrupt|register"]

[[points]]
say = "The CPU switches from user mode to kernel mode and jumps to a fixed entry point chosen by the kernel"
words = ["kernel mode|privileged mode|kernel space|supervisor|ring 0|user mode|user space|entry point"]

[[points]]
say = "The kernel finds the handler, checks the arguments, does the work and returns the result"
words = ["check|validat|verif|handler|system call table|syscall table"]

[[points]]
say = "It is slower than a function call, but cheaper than a context switch because the same thread keeps running"
words = ["context switch|same thread|slower|expensive|overhead|nanosecond|costly"]

[why]
reason = "Even a simple program that reads a file depends on work it is forbidden to do, and the hand-over is invisible in the code."
satisfies = "It covers the one controlled doorway between a program and the hardware, which everything else in this topic passes through."
adds = "You can explain why reading a file one byte at a time without a buffer is slow, and follow a request into the kernel and back."
importance = "Without it, the kernel would be a vague helper, and nothing would explain how the CPU stops a program from skipping the checks."
+++

Your program calls `read()` to read bytes from a file. The program itself is not allowed to talk to the disk.

What is a system call, and what happens step by step between the call and the result coming back?

<!-- answer -->

**Short answer:** a **system call** is how a program asks the **kernel**, the core of the operating system, to do something the program is not allowed to do itself, such as read a file. The program puts its request in CPU registers and runs a special instruction that switches the CPU into the kernel. The kernel checks the request, does the work and hands the result back.

## Start from the problem

Suppose every program could control the disk directly. One bug could then write over another program's files, and any program could read your private ones. Somebody has to check every request.

- **Ask programs to follow the rules.** A buggy or harmful program will not.
- **Put the checks in a library that every program uses.** A program can skip the library and control the disk itself.

A rule that can be skipped is not protection, so the **CPU itself** has to enforce it. It has two modes. Programs run in **user mode**, where instructions that control hardware are refused and a program can reach only its own memory. The kernel runs in **kernel mode**, where everything is allowed.

Now programs are safe but helpless. They need a way to ask, and it must not let them run code of their own choice in kernel mode. So there is one guarded door: the program hands over a request, and the kernel decides. That is the system call.

## Step by step

```c
#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
    char buf[100];
    int fd = open("notes.txt", O_RDONLY);    // the kernel opens the file and returns a number for it
    ssize_t n = read(fd, buf, 100);          // "copy up to 100 bytes of that file into buf"
    printf("fd = %d, read %zd bytes\n", fd, n);
    close(fd);                               // tell the kernel we are finished with the file
    return 0;
}
```

If `notes.txt` holds 42 bytes, this prints `fd = 3, read 42 bytes`. The 3 is a **file descriptor**, the kernel's number for this open file.

Here is what `read(3, buf, 100)` does on Linux on an x86-64 CPU. Other systems use different numbers and register names, but the same steps.

1. Your code calls `read()`. This is an ordinary function in the C library, called a **wrapper**. It is not the kernel.
2. The wrapper puts the request into **registers**, small storage slots inside the CPU. The **system call number** goes in `rax`: 0 means `read`. The arguments go in `rdi` (3), `rsi` (the address of `buf`) and `rdx` (100).
3. The wrapper runs a **trap instruction**, whose job is to hand control to the kernel. It is `syscall` on x86-64 and `svc` on ARM.
4. The CPU switches to kernel mode and jumps to one fixed entry point that the kernel chose when it started. The program cannot choose where it lands, and that is what makes the switch safe.
5. The kernel saves the program's registers on a separate **kernel stack**. Then it looks up number 0 in its **system call table**, a list of kernel functions, and finds the handler for `read`.
6. The handler checks the arguments. Is 3 an open file of this process? Do the 100 bytes at `buf` belong to this program's memory? Without this check, a program could trick the kernel into writing over memory it must not touch.
7. The handler does the work. It copies the 42 bytes into `buf` from the **page cache**, the kernel's copy of file data in RAM. If the data is not in RAM yet, the kernel asks the disk for it and puts the thread to sleep until it arrives.
8. The kernel puts the result, 42, in `rax`, restores the saved registers and switches the CPU back to user mode.
9. The wrapper returns 42 to your code.

## What it costs

A normal function call takes a nanosecond or two. A small system call takes around a hundred nanoseconds or more, because of the mode switch, the saving and restoring of registers, and the argument checks.

So programs try to make fewer calls. Reading a file 64 KB at a time needs far fewer calls than reading it one byte at a time. Buffered readers, such as `fread` in C or `BufferedReader` in Java, do this for you.

## A common mistake

A system call is **not** a context switch. A context switch means the CPU stops running one thread and starts another. During a system call the same thread keeps running and only the CPU mode changes. This is called a **mode switch**, and it is cheaper. A context switch follows if the call has to wait, as in the second half of step 7.

## Say it in one breath

"A system call is how a program asks the kernel to do something privileged, such as reading a file. The program puts the call number and the arguments in registers and runs a trap instruction, the CPU switches to kernel mode at a fixed entry point, and the kernel checks the arguments, does the work and returns the result. It is slower than a function call, but cheaper than a context switch, because the same thread keeps running."
