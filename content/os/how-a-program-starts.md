+++
title = "What happens between double-clicking a program and its first line running?"
difficulty = "medium"
important = false
tags = ["processes", "memory", "system-calls"]
author = "santhosh"

[[points]]
say = "A program file is only bytes on disk, so something already running must ask the kernel to start it"
words = ["bytes|only a file|just a file|cannot start itself|can t start itself", "kernel|operating system"]

[[points]]
say = "The kernel checks the file, reads its header and creates a process with its own address space"
words = ["header", "process|address space"]

[[points]]
say = "The code is mapped, not copied: each part is read from disk when it is first used"
words = ["map", "first used|first touch|when needed|on demand|when it is used|when it is needed|later"]

[[points]]
say = "A dynamic loader finds the shared libraries and fills in their addresses"
words = ["loader|dynamic link|dyld|ld so", "librar"]

[[points]]
say = "Startup code runs before main and prepares the language's own needs"
words = ["startup code|start up code|runtime|before main|initiali"]

[why]
reason = "A file cannot run itself, so something must turn stored bytes into a live process, and all of that happens out of sight."
satisfies = "It covers the moment where files, memory and processes meet, and shows the operating system setting up each one."
adds = "You can say which stage failed when a program does not start, such as a missing library or the wrong kind of CPU."
importance = "Without it, a process would simply exist in every other answer, and nobody would see how one comes to life."
+++

You double-click an icon. A moment later the program is running, and people say that it "starts at `main`".

But the program was only a file on a disk. Who put it into memory, and what had already run before the first line of `main`?

<!-- answer -->

**Short answer:** a program that is already running asks the **kernel**, the core of the operating system, to start the file. The kernel checks it, creates a process with its own memory, connects the file's contents to that memory, and starts a helper called the **dynamic loader**. The loader brings in the shared libraries the program needs. Then a little startup code runs, and only then `main`.

## Start from the problem

A CPU can only run instructions that are in memory. A program file is bytes on a disk. So something has to load it, and that something must itself be a program that is already in memory.

The program cannot load itself, because it is not running yet. Could the file manager you clicked in do the job? It could read the bytes into its own memory and jump to them. But then a bug in the new program would crash the file manager, and the new program could read everything the file manager knows. The new program needs its own private memory, and only the kernel can create that.

Could the kernel simply copy the whole file into RAM? That works, but it is wasteful. A large program uses only a small part of itself at the start. And nearly every program uses the same common libraries, such as the one that prints text. A private copy inside each program would waste disk and RAM, and a security fix would mean rebuilding them all.

So starting a program becomes three jobs: build a private space, connect the file to it without reading it all, and join it to shared libraries.

## The steps

1. **The request.** The file manager or shell asks for a new process. On Linux this is usually `fork()` followed by `execve()`.
2. **The check.** The kernel checks that you may run this file, then reads its **header**, the first part. The header says what format the file has, which kind of CPU it is for, and where its code and data are.
3. **The memory.** The kernel creates a new **address space**, the private set of addresses the process can use. It **maps** the code and data into it. Mapping means noting "these addresses come from that part of the file". Each part is read from disk when it is first used.
4. **The stack.** The kernel sets up a stack and puts the program's arguments on it.
5. **The loader.** The header names a dynamic loader, and the kernel starts that first. It finds each **shared library** the program lists, maps it, and fills in the addresses of the functions the program calls.
6. **The startup code.** Code added by the compiler's tools prepares what the language needs, then calls `main`.

## See that main is not first

```c
#include <stdio.h>

__attribute__((constructor))          // GCC and Clang: run this during startup
static void before_main(void) {
    printf("1. before main\n");
}

int main(int argc, char **argv) {
    (void)argv;                       // not used here
    printf("2. main, called with %d argument(s)\n", argc - 1);
    return 0;
}
```

Running it as `./s hello` prints:

```text
1. before main
2. main, called with 1 argument(s)
```

I looked inside the compiled file on an Apple Silicon Mac. It holds the answers the kernel and the loader need:

| Question | What this file says | Who uses it |
|---|---|---|
| What format is it? | The first bytes are `cf fa ed fe`: a 64-bit Mac program | The kernel |
| Which CPU is it for? | `arm64` | The kernel |
| Which loader should start? | `/usr/lib/dyld` | The kernel |
| Which library does it need? | `/usr/lib/libSystem.B.dylib` | The loader |
| Where is `main`? | 1,228 bytes from the start of the file | The loader |

A Linux program answers the same questions in a different format called ELF. Its first bytes are `7f 45 4c 46`, and a typical loader is `/lib64/ld-linux-x86-64.so.2`.

## Limits and trade-offs

- **Shared libraries save space but can be missing.** The program then fails before `main`, with a message such as "library not loaded". A **statically linked** program carries its libraries inside itself. It is larger, but needs no loader.
- **Reading parts later makes the start quick**, but the first use of each feature may wait for the disk.
- **The second start is often faster.** The kernel keeps recently read files in spare RAM, so fewer parts come from disk.

## A common wrong answer

"The operating system copies the program into RAM and jumps to `main`." It maps the file and reads only the parts that are used. It also does not know what `main` means to your language. It starts the loader, and `main` comes last.

## Say it in one breath

"A program file is only bytes on disk, so a running program asks the kernel to start it. The kernel reads the header, creates a process with its own address space, and maps the code, so each part is read when it is first used. Then the dynamic loader brings in the shared libraries, startup code runs, and finally main is called."
