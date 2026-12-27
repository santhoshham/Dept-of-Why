+++
title = "Why does a healthy computer show almost no free memory, and when does it start killing programs?"
difficulty = "medium"
important = false
tags = ["memory", "swap", "oom-killer", "performance"]
author = "santhosh"

[[points]]
say = "Unused RAM is wasted, so the kernel fills it with copies of file data: the page cache"
words = ["cache", "file|disk|wasted|unused|spare"]

[[points]]
say = "Cached file data can be dropped at once, so the number to read is available memory, not free memory"
words = ["available|drop|given back|give back|thrown away|throw away|reclaim|discard"]

[[points]]
say = "A program's own data has no copy on disk, so it must be written to swap before its RAM can be reused"
words = ["swap"]

[[points]]
say = "Linux promises programs more memory than it has, because most never use all they ask for"
words = ["promise|overcommit|more than it has|more memory than|more than exists"]

[[points]]
say = "When nothing more can be freed, Linux's out-of-memory killer ends a process, usually a large one"
words = ["kill|oom"]

[why]
reason = "The memory screen on a healthy server looks alarming, while a server that is truly in trouble can fail with no error in its own log."
satisfies = "It covers how the operating system spends RAM across all programs, and what it gives up first when there is not enough."
adds = "You can tell harmless full memory from real shortage, and recognise a program that was killed for using too much."
importance = "Without it, people add RAM to fix a cache, or search their own code for a crash that the kernel caused."
+++

A Linux server with 16 GB of RAM reports only 1 GB free, although its programs use just 5 GB. Everything runs well.

Weeks later a program on the same server vanishes in the middle of its work, with no error message. Where did the missing memory go in the first case, and what happened in the second?

<!-- answer -->

**Short answer:** in the first case the kernel, the core of the operating system, was using spare RAM to keep copies of files. It can give that memory back at once, so nothing is wrong. In the second case the programs really needed more than existed. When Linux can free nothing else, its **out-of-memory killer** ends a process to save the rest.

## Start from the problem

Reading from a disk is far slower than reading from RAM, and programs often read the same files again. Meanwhile, much of the RAM may be unused. Empty RAM does no work, so the kernel keeps the file data it has read. This is the **page cache**.

Then a program asks for memory, and little is free. What should the kernel give up?

- **Refuse the program.** That is silly while RAM is full of copies.
- **Drop cached files.** This is cheap. The disk has the same data, so nothing is lost.
- **Remove a program's own data.** Its variables exist nowhere else. They must first be written to a reserved place on disk, called **swap**.

So there is a natural order: the cheap thing first, the expensive thing next. And if both run out, somebody has to lose.

## Read the numbers

This is the healthy server:

| Use of RAM | Size | Can it be given back? |
|---|---|---|
| Programs' own data | 5 GB | Only through swap |
| Page cache | 10 GB | Mostly at once |
| Free | 1 GB | Already free |

The free number says 1 GB, but a new program could get close to 11 GB. Linux reports this estimate as **available**. That is the number to watch. It is a little below 1 + 10, because some cached data is in use or must be written to disk first.

## Now the trouble starts

One program has a leak: it keeps taking memory and never returns it. This server has 2 GB of swap. The numbers are simplified.

| Programs need | Page cache | In swap | What you notice |
|---|---|---|---|
| 5 GB | 10 GB | 0 | Nothing |
| 14 GB | 1 GB | 0 | Files are read from disk more often |
| 17 GB | Almost none | 1 GB | Slow, if the swapped data is needed again |
| Over 18 GB | Almost none | 2 GB, full | A process is killed |

Slowness comes before the end because data now travels to the disk and back. A computer can therefore be very slow while its CPU has little to do.

## Why kill, and not say no?

You might expect the request for memory to fail. Usually it does not, because Linux promises more memory than it has. This is called **overcommit**. Programs often ask for much more than they use, and RAM is assigned only when a page is first written.

I tried this on a Mac, which also delays the work. A C program asked for 8 GB and got it, while using less than 2 MB of RAM. After it wrote to 200 MB of the block, it used about 201 MB.

So the shortage appears later, during a simple write to memory. At that point there is no request to refuse. Linux gives each process a score, based mostly on how much memory it uses, and kills one with a high score. The program cannot catch this signal, so it writes no last message. The kernel's own log has the record.

## Limits and differences

- **Plenty of free memory does not always protect you.** A container can have its own limit. If it may use 512 MB and needs more, a process inside it is killed, even when the machine has 10 GB free. Exit code 137 is a hint: 128 plus 9, the number of the kill signal. Other causes of that signal give the same code.
- **The victim may be innocent.** A large database can be chosen because a smaller program leaked.
- **Systems differ.** macOS compresses memory before it swaps. Windows normally refuses requests beyond a total limit instead of promising too much.

## A common mistake

Clearing the page cache to "free up RAM". The free number rises and the computer gets slower, because the files must be read from disk again. A swap that is partly full is not proof of trouble either. Data that nobody needs may rest there. Constant movement in and out is the bad sign.

## Say it in one breath

"Unused RAM is wasted, so the kernel fills it with cached files, which it can drop at any moment. That is why I read available memory, not free. In a real shortage the kernel drops the cache, then moves programs' data to swap, which is slow. Linux promises more memory than it has, so at the very end it must kill a process."
