+++
title = "How can fork() copy a 1 GB process in a few milliseconds?"
difficulty = "hard"
important = false
tags = ["processes", "memory", "system-calls", "paging"]
author = "santhosh"

[[points]]
say = "fork() creates a new process, the child, which starts as a copy of the parent"
words = ["child", "parent"]

[[points]]
say = "fork() returns 0 in the child and the child's process ID in the parent"
words = ["zero|returns 0|0 in the child|gets 0", "pid|process id|id of the child"]

[[points]]
say = "No data is copied at fork: both processes share the same physical pages, now marked read-only"
words = ["share|sharing|same physical|same frame", "read only|write protect"]

[[points]]
say = "The first write to a shared page causes a page fault, and the kernel copies only that one page"
words = ["fault|trap"]

[[points]]
say = "Only the page tables are copied at fork, which is why it is fast even for a large process"
words = ["page table|mapping"]

[why]
reason = "A complete copy of a large process seems to appear almost instantly, which looks impossible until you see what is really copied."
satisfies = "It shows how new processes are made on Unix-like systems, and how the kernel uses page tables to put off work."
adds = "You can predict when forking a large process is cheap, and when memory use will climb afterwards."
importance = "Without it, virtual memory would look like protection only, and the kernel's habit of delaying copies until a write would stay hidden."
+++

A server process holds 1 GB of data in memory. It calls `fork()`. The call comes back within a few milliseconds, and the machine's memory use hardly changes.

What does `fork()` do, what value does it give back, and how can it be so cheap? Explain copy-on-write.

<!-- answer -->

**Short answer:** `fork()` creates a new process, called the **child**, that starts as a copy of the process that called it, the **parent**. The kernel does not copy the memory when `fork()` is called. Both processes point at the same physical memory, marked read-only, and the kernel copies a page only when one of them first writes to it. That delay is **copy-on-write**.

## Start from the problem

When you type `ls`, the shell must start another program without losing itself. The new process often needs some preparation first, such as sending its output to a file. Unix solves this by giving the new process a copy of the shell: the copy runs the preparation code, then replaces itself with `ls`.

So we need a copy of a process. The obvious ways both fail:

- **Copy all the memory.** For a 1 GB process that is 1 GB of work, and if the child then replaces itself with another program, every byte of it was wasted.
- **Share all the memory.** This is instant, but now a change made by the child appears in the parent, so it is not a copy.

Look at when the difference matters. As long as both processes only **read**, one shared copy and two separate copies cannot be told apart. They differ only from the first **write**. So the kernel can share everything, watch for writes, and copy only what is written.

## What fork() does

`fork()` is a system call on Unix-like systems. After it, two processes are running the same program, and both continue from the line after the `fork()` call. The child gets:

- its own process ID (**PID**), the number the kernel uses to name a process;
- its own copy of the memory: every variable has the value it had in the parent at that moment;
- copies of the parent's open files and sockets.

The only way the code can tell the two apart is the return value:

| Where `fork()` returns | Value | Meaning |
|---|---|---|
| In the parent | The child's PID, a positive number | "You are the parent, and this is your child" |
| In the child | 0 | "You are the child" |
| In the parent, when it failed | -1 | No child was created |

## Watch the two processes diverge

```c
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int *balance = malloc(sizeof *balance);
    *balance = 100;

    pid_t pid = fork();                 // from this line on there are two processes
    if (pid < 0) { perror("fork"); return 1; }

    if (pid == 0) {                     // fork returned 0: this is the child
        *balance = 50;                  // first write: the kernel copies this one page
        printf("child:  balance = %d at %p\n", *balance, (void *)balance);
        return 0;
    }

    waitpid(pid, NULL, 0);              // the parent waits until the child has finished
    printf("parent: balance = %d at %p\n", *balance, (void *)balance);
    return 0;
}
```

Output on a Mac (the address changes from run to run):

```text
child:  balance = 50 at 0x102c19b50
parent: balance = 100 at 0x102c19b50
```

Both lines show the **same address** but **different values**. That is possible because the address is a virtual address. Each process has its own **page table**, the kernel's map from that process's virtual pages to **frames**, which are the blocks of real RAM. After the child's write, the same virtual page leads to two different frames.

## Copy-on-write, step by step

Say `balance` is in virtual page 20, and page 20 is in frame 7.

| Moment | Parent's page table | Child's page table | Frame 7 | Frame 12 |
|---|---|---|---|---|
| Before `fork()` | Page 20 is frame 7, writable | The child does not exist | `balance` = 100 | Free |
| Just after `fork()` | Page 20 is frame 7, read-only | Page 20 is frame 7, read-only | 100, used by both | Free |
| The child runs `*balance = 50` | Page 20 is frame 7, read-only | The write is stopped: page fault | 100 | The kernel copies frame 7 here: 100 |
| After the fault is handled | Page 20 is frame 7, read-only | Page 20 is frame 12, writable | 100 | 50 |

What the kernel does at each step:

1. **At `fork()`** the Linux kernel copies the parent's page tables for the child, not the data. It marks the pages read-only in both, and remembers that they are copy-on-write.
2. **At the first write** the CPU refuses, because the page is read-only. This is a **page fault**: the CPU stops the process and jumps into the kernel.
3. The kernel sees that the page is copy-on-write, so the write is legal. It copies **that one page** to a free frame, points the writer's page table at the copy, and marks it writable.
4. The write runs again and succeeds. The process notices nothing.

Pages that neither process writes to are never copied.

## What you gain, and what it costs

- **It gives a free snapshot.** Redis saves its data to disk by forking. The child sees the memory frozen at the moment of the fork and writes it out, while the parent keeps serving requests. Only the pages the parent changes in the meantime are copied.
- **It is fast.** On the Apple Silicon Mac used to test this answer, `fork()` in a process holding 1 GB returned in under 5 milliseconds. Copying 1 GB with `memcpy` took 36 milliseconds or more.

It is not free. Copying the page tables takes longer for a larger process, and every first write to a page later costs a page fault. In the worst case, if one process then rewrites all of its memory, the machine ends up holding two full copies.

## A common mistake

Saying "the child and the parent share memory, so the child's change shows up in the parent". The sharing is invisible. The program above proves it: the parent still sees 100. Two processes that really want to share memory must ask for it (shared memory), or be threads of one process.

## Say it in one breath

"fork creates a child process that starts as a copy of the parent, and it returns zero in the child and the child's process ID in the parent. No data is copied at that moment: the kernel copies only the page tables, so both processes share the same physical pages, marked read-only. The first write to a page causes a page fault, and the kernel copies just that one page."
