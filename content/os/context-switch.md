+++
title = "How can 8 cores run hundreds of threads, and what does each switch cost?"
difficulty = "easy"
important = false
tags = ["scheduling", "processes", "threads"]
author = "santhosh"

[[points]]
say = "The operating system pauses the thread running on a core and runs a different thread there"
words = ["paus|stop|suspend|preempt|another|different thread|next thread|other thread"]

[[points]]
say = "It saves the old thread's registers, including the program counter, and loads the ones the new thread saved earlier"
words = ["sav|stor|load|restor", "register|program counter|pc|stack pointer|state|control block"]

[[points]]
say = "It happens when a time slice ends, when a thread blocks to wait, or when a higher-priority thread is ready"
words = ["time slice|timeslice|quantum|timer|block|wait|priority|yield|interrupt|sleep|i o|io"]

[[points]]
say = "The switch itself costs time: entering the kernel, saving and loading registers, running the scheduler"
words = ["direct|scheduler|bookkeeping|overhead|microsecond|no useful work|enter the kernel|entering the kernel|enters the kernel|kernel mode|mode switch"]

[[points]]
say = "The larger cost is cold CPU caches: the new thread has to fetch its data from RAM again"
words = ["cache"]

[[points]]
say = "A switch between processes also changes the address space, so the TLB must be filled again; a thread switch skips this"
words = ["tlb|address space|page table|translation"]

[why]
reason = "Computers run far more threads than they have cores, and this explains the trick that makes it possible and why the trick is not free."
satisfies = "It covers how the operating system shares one core between programs that know nothing about each other."
adds = "You can explain why adding threads beyond the number of cores can make a CPU-heavy program slower."
importance = "Without it, a thread would look free, and thread pools and event loops would seem to solve a problem nobody has."
+++

A machine with 8 CPU cores can appear to run hundreds of threads at once.

What is a context switch, when does one happen, and where does its cost come from?

<!-- answer -->

**Short answer:** a **context switch** is when the operating system pauses the thread running on a CPU core and lets a different thread run on that core. It saves what the paused thread needs to continue later, then loads what the next thread saved earlier. It is expensive because the switch itself takes time, and because the new thread starts slowly: the fast memory inside the CPU is still full of the old thread's data.

## Start from the problem

A core runs one thread at a time. With 8 cores and hundreds of threads, most threads must wait. Who decides when a running thread stops?

- **Let each thread run until it finishes.** One long calculation, or one endless loop, then freezes everything else on that core.
- **Ask threads to hand over the core politely.** Early Windows and the classic Mac OS worked this way. One badly written program that never handed over could still freeze the machine.

So the operating system has to take the core back **by force**. It gives each thread a short turn called a **time slice**, a few milliseconds to a few tens of milliseconds long, and then moves on. The turns are so short that all the threads seem to run at once.

But force creates a new problem. The thread did not choose to stop, so it may be in the middle of a calculation, and it has saved nothing. The operating system must therefore save its exact position for it, and put everything back later. That saving and restoring is the context switch.

## What "context" means

A thread's **context** is the set of values the CPU needs to carry on running it. They are held in **registers**, small and fast storage slots inside the CPU:

- The **program counter**: the address of the next instruction to run.
- The **stack pointer**: the address of the thread's stack, which holds its local variables and the function calls in progress.
- The other registers, which hold the values the thread is working with right now.

While a thread is not running, the **kernel** (the core part of the operating system) keeps these values in a record for that thread. Textbooks call this record the **process control block** (PCB), or the thread control block when it belongs to a thread.

## Watch one switch happen

Thread A is adding up a list. Its running total, 42, is in a register, and its program counter is `0x4010`. Thread B is ready and waiting.

| Step | What happens | Why |
|---|---|---|
| 1 | A hardware timer interrupts the CPU. The CPU stops Thread A and starts running kernel code. | A's time slice is over. |
| 2 | The kernel copies A's registers (program counter `0x4010`, total 42, stack pointer) into A's record. | So that A can continue later from the same point. |
| 3 | The **scheduler**, the part of the kernel that chooses who runs next, picks Thread B. | B is ready and it is B's turn. |
| 4 | The kernel loads B's saved registers into the CPU. | To put the CPU back in the state B left it in. |
| 5 | The CPU continues from B's program counter. | B carries on as if it had never stopped. |

When A gets its next turn, the kernel loads `0x4010` and 42 back, and A continues adding. A never notices the pause.

If B belongs to a **different process**, the kernel also switches the **address space** before step 4. It tells the CPU to use the other process's **page tables**, which map the memory addresses a program uses to real RAM.

## When it happens

- The thread's **time slice ends**. This is the timer interrupt in the example.
- The thread **blocks**: it must wait for a disk read, network data, a lock or a sleep, so another thread runs in the meantime.
- A **higher-priority** thread becomes ready to run.
- The thread **gives up the CPU** itself, for example by calling `yield`.

## Where the cost comes from

| Cost | What it is | Why it takes time |
|---|---|---|
| Direct | Entering the kernel, saving and loading registers, running the scheduler | The CPU does bookkeeping and no useful work, for roughly one to a few microseconds. |
| Cold caches | The CPU keeps recently used data in small, very fast memories called **caches**. After a switch they hold the old thread's data. | The new thread must fetch its data from RAM again, which is much slower, so it runs slowly at first. |
| Address-space switch (between processes only) | The **TLB** is a cache in the CPU that remembers recent translations from program addresses to RAM addresses. | The old process's entries are useless to the new one, so translations must be looked up again in the page tables. Many modern CPUs label entries by process, so some survive until the process returns, but the space is small. |

Cold caches are often the largest of the three, especially for programs that work on a lot of data.

Threads of the same process share one address space, so a switch between them skips the third cost. This is why a thread switch is cheaper than a process switch.

## A common mistake

A **system call** (a program asking the kernel to do something, such as read a file) is not a context switch. The CPU moves into kernel code and back, which is called a **mode switch**, but the same thread keeps running. A context switch happens only if the kernel then runs a different thread, for example because the call has to wait.

## What programmers do about it

- For CPU-heavy work, use a **thread pool** with about as many threads as cores. Extra threads cannot do more work at once; they only add switches.
- Use coroutines, goroutines or Java virtual threads. The language runtime switches between them inside the program without entering the kernel, which is much cheaper.
- On Linux, `vmstat 1` (the `cs` column) and `pidstat -w` show how many context switches are happening.

## Say it in one breath

"A context switch is the operating system pausing one thread and running another on the same core. It saves the first thread's registers, including the program counter, and loads the second thread's. The switch costs some time directly, and more indirectly, because the CPU caches, and for a process switch the TLB, must be filled again."
