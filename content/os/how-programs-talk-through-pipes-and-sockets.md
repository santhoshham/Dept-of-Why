+++
title = "How can two programs exchange data when neither can see the other's memory?"
difficulty = "medium"
important = false
tags = ["ipc", "pipes", "processes", "system-calls"]
author = "santhosh"

[[points]]
say = "Processes have separate memory, so the kernel, which both can reach, must carry the data"
words = ["kernel|operating system", "separate|private|own memory|isolat|cannot see|can t see"]

[[points]]
say = "A pipe is a small buffer in the kernel: one process writes bytes in, another reads them out"
words = ["pipe", "buffer|queue"]

[[points]]
say = "A full pipe makes the writer wait and an empty one makes the reader wait, so their speeds match"
words = ["full|empty", "wait|sleep|block|pause"]

[[points]]
say = "Sockets carry data both ways and can connect unrelated programs, even on different machines"
words = ["socket"]

[[points]]
say = "Shared memory avoids the copying, but the programs must coordinate with locks themselves"
words = ["shared memory|share memory|same memory|same frame", "lock|coordinat|synchroni|race|semaphore"]

[why]
reason = "The operating system builds a wall between processes, yet a browser, a shell and a database all depend on crossing it."
satisfies = "It covers cooperation between processes, the need that isolation creates as soon as one job is split over several programs."
adds = "You can choose between a pipe, a socket and shared memory, and explain why a program can freeze while writing its output."
importance = "Without it, separate memory would look like a dead end, and the bar in a shell command would remain a piece of magic syntax."
+++

In a terminal you type `cat log.txt | grep error`. Two separate programs run. The first reads a file, and the second receives its text and prints the matching lines.

Each program has private memory that the other cannot read. So how did the text get across?

<!-- answer -->

**Short answer:** through the **kernel**, the core of the operating system, which both programs can call. The `|` creates a **pipe**, a small buffer inside the kernel. One process writes bytes into it and the other reads them out. For other needs there are **sockets**, which work in both directions, and **shared memory**, which removes the copying but also the protection. Together these are called **IPC** (inter-process communication).

## Start from the problem

Each process has private memory, so that a bug in one cannot damage another. An address in `cat` means something else, or nothing, in `grep`. So passing an address is useless. The bytes themselves must move.

- **Use a file.** `cat` writes a temporary file, then `grep` reads it. But `grep` must wait for the end or keep checking for more, a 50 GB log needs 50 GB of disk, and somebody must delete the file.
- **Remove the wall.** Then we lose the safety we wanted.

The file idea is nearly right: a place that both can reach through the kernel. But the reader needs only the **next** piece, not all of it. So keep a small buffer in RAM, let the reader empty it while the writer fills it, and make each one sleep when it cannot continue. That is a pipe.

## Watch the buffer

On Linux a pipe normally holds 65,536 bytes. To make a short trace, imagine one that holds 8. The writer has 12 bytes to send, 4 at a time, and the reader is slow.

| Step | What happens | Bytes in the pipe |
|---|---|---|
| 1 | Writer writes 4 | 4 |
| 2 | Writer writes 4 | 8, full |
| 3 | Writer tries to write 4 more. The kernel puts it to sleep | 8 |
| 4 | Reader reads 4. There is room, so the writer wakes and writes | 4, then 8 |
| 5 | Writer closes its end | 8 |
| 6 | Reader reads 8 | 0 |
| 7 | Reader reads again and gets "end of data" | 0 |

Nobody wrote code to match the two speeds. The waiting did it. This is why a pipeline can process a 50 GB file while using very little memory.

## The wall is still there

This Python program, for Linux or macOS, makes a child process with `fork`, which starts as a copy of its parent:

```python
import os

reader, writer = os.pipe()
numbers = [1]

if os.fork() == 0:               # this part runs in the child
    numbers.append(2)            # changes only the child's copy
    os.write(writer, b"hello")
    os._exit(0)

os.wait()                        # the parent waits for the child
print(numbers)                   # [1]
print(os.read(reader, 100))      # b'hello'
```

The change to the list never reached the parent. The bytes written to the pipe did.

## Three tools, three needs

| Tool | Good for | Price |
|---|---|---|
| Pipe | A one-way stream, usually between programs started together | Data is copied into the kernel and out again |
| Socket | Both directions, between programs started separately, or on different machines | The same copying, plus making a connection |
| Shared memory | Large data that changes often, such as video frames | The programs must coordinate by themselves |

With **shared memory**, the kernel makes the same block of RAM appear in both processes. After that no copying is needed. But both can now write at the same moment, so they need a lock, exactly as threads do. If one program crashes halfway through a change, the other sees half-finished data.

## A common mistake

Treating a pipe as a list of messages. It is a stream of **bytes**. If you write `HEL` and then `LO`, the reader may receive `HELLO` in one read. The programs need a rule for where a message ends, such as a new line.

The second mistake is a freeze. A program starts another one, waits for it to finish, and only then reads its output. If the output is larger than the pipe, the child sleeps on a full pipe while the parent waits for the child. Neither can continue. Read the output while the child is running.

## Say it in one breath

"Processes have separate memory, so the kernel has to carry data between them. A pipe is a small kernel buffer: a full one makes the writer wait and an empty one makes the reader wait. Sockets do this in both directions, even between machines. Shared memory skips the copying, but then the programs need locks."
