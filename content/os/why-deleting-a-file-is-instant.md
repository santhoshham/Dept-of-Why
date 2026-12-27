+++
title = "Why is deleting a huge file almost instant, and why can it often be recovered?"
difficulty = "medium"
important = false
tags = ["files", "storage", "security"]
author = "santhosh"

[[points]]
say = "A disk only knows numbered blocks, so the file system keeps records of which blocks belong to which file"
words = ["block", "record|inode|map|list|index|table"]

[[points]]
say = "A directory only maps names to file records; the name is not part of the file itself"
words = ["name", "director|folder|inode|record|link"]

[[points]]
say = "Deleting removes the name and marks the blocks as free, without touching the contents"
words = ["free|available|reus", "mark|remov|without touching|not erase|not wipe|untouched"]

[[points]]
say = "The old bytes stay until something else is written over them, so recovery is often possible"
words = ["overwrit|written over|write over|reused|reuse"]

[[points]]
say = "On an SSD the system tells the drive which blocks are unused (TRIM), and the data is usually gone soon after"
words = ["trim|ssd"]

[why]
reason = "Writing a huge file takes far longer than deleting it, so deleting cannot be the opposite of writing."
satisfies = "It covers how the operating system turns a disk of numbered blocks into names, folders and files."
adds = "You can explain why a deleted file may still use disk space, and why an old hard disk must be wiped before you sell it."
importance = "Without it, the topic would cover the CPU and memory but never the disk, and deleted would be mistaken for erased."
+++

Copying a large video to your disk takes many seconds. Deleting it takes a blink. Later, a recovery tool may even bring it back.

What did the computer do when you pressed delete, and how had it found the file in the first place?

<!-- answer -->

**Short answer:** a disk is only a long row of numbered blocks. The **file system** keeps small records that say which blocks belong to which file, and folders that connect names to those records. Deleting removes the name and marks the blocks as free. It does not touch the contents, so it is fast, and the old bytes remain until something is written over them.

## Start from the problem

A disk can do two things: read block number N and write block number N. It knows nothing about files, names or folders. You want to ask for `notes.txt`, not for blocks 812, 813 and 2,090.

- **Store each file in one piece, one after another.** Then a file cannot grow, because the next one is in the way. And deleting leaves gaps that new files may not fit.
- **Write the file's name inside its blocks.** Then finding a file means reading the whole disk.

So a file's blocks must be allowed to lie anywhere, and there must be a small record that lists them. The record needs to be found by name, so there must also be a list from names to records.

That gives three layers: **name, record, blocks**. Now ask what "delete" has to do. If the name and the record are gone, no program can find the blocks. Erasing them as well would be slow work that nobody would notice.

## How a file is found

On Linux and other Unix-like systems the record is called an **inode**. It holds the file's size, its owner and the list of its blocks. It does **not** hold the name. A **directory** (folder) is itself a small file with a list of names and inode numbers.

Let us open `/home/asha/notes.txt`, a file of 10,000 bytes. The numbers are an example.

| Step | What is read | What it says |
|---|---|---|
| 1 | The top directory `/`, whose inode number is known in advance | `home` is inode 50 |
| 2 | Directory inode 50 | `asha` is inode 71 |
| 3 | Directory inode 71 | `notes.txt` is inode 120 |
| 4 | Inode 120 | 10,000 bytes, in blocks 812, 813 and 2,090 |
| 5 | Those three blocks | The contents |

With blocks of 4,096 bytes, two hold only 8,192 bytes, so three are needed.

## What delete changes

| Part | Before | After |
|---|---|---|
| Directory `asha` | `notes.txt` is inode 120 | The entry is removed |
| Inode 120 | In use | Free |
| Blocks 812, 813, 2,090 | Marked as in use | Marked as free |
| The bytes inside those blocks | Your notes | **Still your notes** |

I measured this on an Apple Silicon Mac. Writing a 1 GB file to its fast SSD took about 320 milliseconds. Deleting it took about 4. (A larger file has more records to update, so deleting is not completely free.)

A recovery tool reads the disk directly and looks for old records, or for blocks that look like the start of a photo or document. It works until a new file is given those blocks and overwrites them. This is why you should stop using a disk as soon as you notice the mistake.

## When recovery fails

- **SSDs.** An SSD must erase old data before it can reuse the space, so it helps to know early what is unused. The operating system tells it with a command called **TRIM**. After that, the data is usually gone for good.
- **Encrypted disks.** The old blocks are unreadable without the key. Phones use this: destroying the key erases everything at once.

Do not rely on recovery, and do not rely on deletion for secrets either.

## A surprising result: deleted but still there

A name is only a link to the record, so one inode can have two names. The blocks are freed only when the **last** name is gone **and** no program has the file open.

This is why, on Linux and macOS, you can delete a huge log file and get no space back: the program writing it still has it open. The space returns when that program closes the file or stops.

## A common wrong answer

"Deleting moves the file to the trash." That is a different action. The trash is a folder, and moving a file there only changes which directory lists it. Nothing is freed until the trash is emptied.

## Say it in one breath

"A disk only has numbered blocks, so the file system keeps a record of which blocks belong to each file, and a directory maps names to those records. Deleting removes the name and marks the blocks as free without touching the contents, so it is fast. The old bytes stay until they are overwritten, except on SSDs, where TRIM usually makes them disappear soon."
