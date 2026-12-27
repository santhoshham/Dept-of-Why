+++
title = "Why do we have both processes and threads?"
difficulty = "easy"
important = true
tags = ["processes", "concurrency"]
author = "santhosh"

[[points]]
say = "A process is a running program with its own private memory (its address space)"
words = ["private|own memory|own address|own private|own virtual|separate memory|separate address|separate space|separate virtual|independent"]

[[points]]
say = "A thread is a path of execution inside a process; a process has one or more threads"
words = ["inside|within|part of|path of execution|sequence of instructions|unit of execution|belongs to|in a process|in the same process|of a process|of the same process"]

[[points]]
say = "Threads of the same process share its memory: code, global variables, heap and open files"
words = ["heap|global|open files|same memory|shares that memory|share memory|shares memory|share the memory|shares the memory|share the same|shares the same|same address space|shared memory"]

[[points]]
say = "Each thread has its own stack and its own registers"
words = ["stack|register|program counter"]

[[points]]
say = "Threads are cheaper to create and switch between, and pass data to each other easily"
words = ["cheap|lightweight|light weight|lighter|faster|less cost|less overhead|low overhead"]

[[points]]
say = "One bad thread can crash the whole process, so use separate processes when you need isolation"
words = ["isolat|crash|fault|fail|protect|security|break"]

[why]
reason = "Programs need protection from each other, but the parts of one program need to work together, and no single design gives both."
satisfies = "It covers the basic choice the operating system offers: a wall between two pieces of work, or shared memory."
adds = "You can decide between several processes and several threads by asking what should happen when one of them fails."
importance = "Without it, the reader would not know what a lock protects or why a page table belongs to a process: both depend on what is shared."
+++

Explain what a process is, what a thread is, and what they share and do not share.

When would you choose several processes over several threads?

<!-- answer -->

**Short answer:** a **process** is a running program with its own private memory. A **thread** is one sequence of instructions being run inside a process; a process has one or more threads, and they all share that process's memory. So processes are isolated from each other, and threads of the same process are not.

## Start from the problem

A computer runs many programs at once. If they all used the same memory freely, a bug in a game could overwrite your unsaved essay, and any program could read your passwords. So the first need is **isolation**: each running program gets its own memory, with a wall around it. That is a process.

Now look inside one program. A word processor should accept typing **while** it checks spelling. That is two activities at once, working on the same document.

- **Do them in turn.** Typing freezes during a long spelling check.
- **Use two processes.** Now the wall is in the way. The document must be copied through the operating system, back and forth, after each change.

What we want is a second activity **inside** the same wall. So the two ideas are separated: the process is the wall and what it protects, and the thread is the activity that runs inside. One process can then hold many threads.

## The picture

```text
One process with two threads
+-------------------------------------+
| Shared by both threads:             |
|   code, global variables, heap,     |
|   open files                        |
+------------------+------------------+
| Thread 1         | Thread 2         |
|   own stack      |   own stack      |
|   own registers  |   own registers  |
+------------------+------------------+
```

A second process is a second box like this one. It cannot read or change anything inside the first box.

The words in the picture:

- **Heap**: memory the program asks for while it runs, for example when it creates an object.
- **Stack**: the local variables and the function calls in progress. Each thread needs its own, because each thread is in the middle of different function calls.
- **Registers**: small storage slots inside the CPU. One of them, the **program counter**, holds the address of the next instruction. Each thread has its own values, because each thread is at a different place in the code.

The whole box is called the process's **address space**: the set of memory addresses it can use.

## What is shared and what is not

| Question | Process | Thread |
|---|---|---|
| What memory does it use? | Its own private address space | The address space of the process it belongs to |
| What does it share with the others? | No memory, unless it asks the operating system for a shared region | Code, global variables, the heap and open files |
| What is its own? | All of its memory, its open files and its threads | Its stack and its registers |
| How costly is it to create and to switch to? | More costly: the operating system must set up or change an address space | Less costly: it needs only a new stack and a small record |
| What happens if it crashes? | Only that process stops | The whole process stops, with all its threads |
| How do two of them talk? | Through the operating system: pipes, sockets, files or shared memory. This is called inter-process communication (IPC) | They read and write the same variables |

## See it in code

```python
import threading
import multiprocessing

counter = 0                       # a global variable in this process

def add_one():
    global counter
    counter += 1

if __name__ == "__main__":
    t = threading.Thread(target=add_one)          # a thread inside this process
    t.start()
    t.join()                                      # wait for it to finish
    print(counter)                                # 1: the thread changed our variable

    p = multiprocessing.Process(target=add_one)   # a separate process
    p.start()
    p.join()
    print(counter)                                # still 1: the process changed its own copy
```

The thread ran `add_one` inside our process, so it changed our `counter`. The second process has its own memory with its own `counter`. It added one to that copy and exited, so ours is still 1.

## The trade-off

Sharing and isolation are opposites, so you cannot have the most of both. Threads pass data without copying it, but two of them can change the same data at the same time, so you need locks. Processes keep a crash or a security hole inside one wall, but they use more memory, start more slowly, and every message goes through the operating system.

## When to choose which

Choose **threads** when the tasks work on the same data and must be cheap, such as the worker threads of a web server that share one in-memory cache.

Choose **processes** when:

- **Isolation matters.** Chrome puts different websites in different processes, so a page that crashes or is malicious cannot crash or read the others.
- **A failure must stay small.** If one worker process dies, a supervisor can start a new one while the rest keep serving.
- **The language cannot run threads in parallel.** In the standard build of Python, a lock called the GIL lets only one thread run Python code at a time, so CPU-heavy Python programs use several processes.

## A common mistake

"Each thread has its own stack, so threads have separate memory." Each thread does have its own stack, but all the stacks are in the same address space. Nothing stops one thread from reading or changing another thread's stack through a pointer. Only processes are protected from each other.

## Say it in one breath

"A process is a running program with its own private memory. A thread is a path of execution inside a process, and it shares that memory with the other threads but has its own stack and registers. Threads are cheaper and share data easily, but one bad thread can break the whole process, so I use processes when I need isolation."
