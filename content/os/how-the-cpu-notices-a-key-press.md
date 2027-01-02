+++
title = "How does the CPU notice a key press while it is busy running something else?"
difficulty = "easy"
important = false
tags = ["interrupts", "kernel", "scheduling", "fundamentals"]
author = "santhosh"

[[points]]
say = "Checking the device again and again (polling) wastes work when nothing has happened, or notices late"
words = ["poll|check|asking|again and again", "wast|nothing|useless|late|busy"]

[[points]]
say = "With an interrupt, the device signals the CPU when it has something to report"
words = ["interrupt|signal"]

[[points]]
say = "The CPU saves its place, runs a small piece of kernel code called a handler, and then carries on"
words = ["handler|kernel code|kernel function", "save|saving|place|resum|continu|carries on|carry on|goes back"]

[[points]]
say = "A timer also interrupts the CPU, which is how the operating system takes control back from a program that never stops"
words = ["timer|clock"]

[[points]]
say = "When events come very fast, checking in batches is cheaper than an interrupt for each one"
words = ["batch|very fast|high rate|too many|flood|busy network|network card"]

[why]
reason = "A CPU runs one instruction after another, so it is not obvious how anything outside the program can get its attention."
satisfies = "It covers how the hardware speaks to the operating system, the opposite direction to a system call."
adds = "You can compare being told with asking repeatedly, and say which is cheaper from how often events happen."
importance = "Without it, time slices, waking a sleeping thread and arriving packets would all rest on a mechanism nobody explained."
+++

A CPU core is deep in a long calculation. The code in that calculation never mentions the keyboard. You press a key, and the letter appears at once.

How did the CPU find out?

<!-- answer -->

**Short answer:** the hardware told it. When a device has something to report, it sends the CPU a signal called an **interrupt**. The CPU stops between two instructions, saves its place, runs a short piece of the operating system that deals with the device, and then carries on with the calculation. The program does not notice.

## Start from the problem

A CPU does one thing: run the next instruction. If no instruction says "look at the keyboard", the keyboard is ignored.

- **Make every program check the keyboard.** Every programmer would have to remember it, and one that forgets makes the machine deaf.
- **Let the operating system check, again and again.** This is called **polling**. How often should it check?

Say you type 5 keys a second. With 1,000 checks a second, 995 find nothing. With 2 checks a second, little work is wasted, but a letter can appear half a second late. And there is not only a keyboard: the mouse, the network and the disk all need checking too.

Polling must choose between wasting work and being late, because the CPU has to **guess** when something will happen. The device does not have to guess: it knows. So turn the question around. Do not let the CPU ask "anything new?". Let the device say "something new".

## Follow one key press

The core is converting a video when you press `A`.

| Step | What happens | Why |
|---|---|---|
| 1 | The keyboard hardware stores the key's code and signals an interrupt | It has news |
| 2 | The CPU finishes the current instruction and sees the signal | It checks for signals between instructions, in hardware, at almost no cost |
| 3 | The CPU saves its place in the video program and switches to the **kernel**, the core of the operating system | It must be able to come back |
| 4 | It looks up the interrupt's number in a table and jumps to the matching **handler**, a small kernel function | Each device needs its own code |
| 5 | The handler reads the key's code (Linux calls `A` number 30), puts it in a queue and marks the editor as ready to run | The editor was asleep, waiting for a key |
| 6 | The kernel restores the saved place, or runs the editor first if it is more urgent | The video conversion continues as if nothing happened |

The handler does very little. While it runs, other work on that core has to wait, so longer work, such as drawing the letter, is left for later.

The path is a little longer with a USB keyboard. A USB keyboard cannot send a signal by itself. A separate chip, the USB controller, asks it for news many times a second, and that chip interrupts the CPU. So polling still happens, but on cheap hardware and not on your CPU.

## The interrupt that keeps the system in charge

The same idea solves a harder problem. If a program runs an endless loop, the operating system is not running at all, so how can it stop the program?

Before it starts a program, it sets a hardware **timer**. When the time is up, the timer interrupts the CPU like any other device, and the CPU jumps into the kernel. The kernel can then give the core to somebody else. The program cannot prevent this, because ordinary programs are not allowed to switch interrupts off.

## When asking is better

An interrupt has a cost: saving the place, switching to the kernel and coming back. For a key press this is nothing. Now imagine a network card that receives 1,000,000 packets a second. If each interrupt took 2 microseconds, one second of packets would need 2 seconds of CPU time. The core would do nothing but answer interrupts, and still fall behind.

At that speed polling wins, because nearly every check finds something. Linux therefore mixes the two for network cards. The first packet causes an interrupt. The kernel then turns that card's interrupts off and collects packets in batches until none are left, and turns them on again.

| Events are | Better choice | Reason |
|---|---|---|
| Rare or unpredictable | Interrupts | Polling would mostly find nothing |
| Constant and very fast | Polling, in batches | Every check finds work, and no interrupt is paid for each one |

## A common wrong answer

"The operating system is always running in the background, watching the keyboard." On a single core, while your program runs, the kernel does not run. It wakes up when something enters it: an interrupt, a system call, or an error in a program.

## Say it in one breath

"The CPU could keep checking the keyboard, but polling wastes work when nothing has happened, or notices late. So the device sends an interrupt. The CPU saves its place, runs a small kernel handler, and carries on. A timer interrupt is also how the operating system takes the core back from a program that never stops. When events come very fast, checking in batches becomes cheaper."
