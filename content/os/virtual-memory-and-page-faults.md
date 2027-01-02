+++
title = "Why does a program never see real memory addresses, and what is a page fault?"
difficulty = "medium"
important = true
tags = ["memory", "paging"]
author = "santhosh"

[[points]]
say = "The addresses a program uses are virtual, not real RAM addresses, and each process gets its own address space"
words = ["virtual address|address space|logical address|not real|not physical|virtual to physical"]

[[points]]
say = "Memory is cut into fixed-size blocks: pages of virtual memory and frames of physical RAM"
words = ["frame|pages|fixed size"]

[[points]]
say = "The MMU translates each address through the process's page table"
words = ["page table|mmu"]

[[points]]
say = "The TLB caches recent translations, so most accesses skip the page table"
words = ["tlb|translation lookaside"]

[[points]]
say = "A page fault happens when a program touches a page that is not in RAM yet"
words = ["not in ram|not in memory|not in physical|not in main|not present|not loaded|not yet|not mapped|not currently|isn t in|on disk|to disk|swapped out|in swap|missing|absent"]

[[points]]
say = "The operating system then finds a free frame, loads the page, updates the page table and runs the instruction again"
words = ["load|bring|brought|fetch|swap in|swapped in|from disk|free frame|again|retry|retries|restart|rerun|re run|resum"]

[why]
reason = "Two programs can both use address 8,200 at the same time without a clash, which cannot be true if addresses are real places in RAM."
satisfies = "It covers how the operating system divides one RAM between programs that each act as if they own all of it."
adds = "You can translate an address by hand, and tell a harmless page fault from a segmentation fault."
importance = "Without it, the wall around a process would have no explanation, and running out of RAM would look like a crash instead of a slowdown."
+++

Every process behaves as if it has a large, private block of memory to itself, even when the machine has less RAM than the processes ask for.

How does the operating system make that work, and what is a page fault?

<!-- answer -->

**Short answer:** with **virtual memory**, the addresses a program uses are not real RAM addresses. The CPU translates each one through a table that the operating system keeps for each process, so every process sees its own private memory, and parts of it can stay on disk until they are needed. A **page fault** happens when a program touches memory that is not in RAM yet: the operating system takes over, brings the data in and lets the program continue.

## Start from the problem

Imagine that programs used real RAM addresses. Two programs that both store something at address 8,200 would destroy each other's data, and any program could read all the others.

The obvious fix is to give each program its own slice of RAM. This keeps them apart, but:

- **You must guess the size.** Too small and the program runs out. Too large and the rest is wasted.
- **Each slice must be in one piece.** After programs start and stop for a while, the free memory is many small gaps, and a large program may fit in none of them.
- **The whole program must be in RAM**, even the parts it never uses.

All three problems come from tying the program's addresses to one real place. So cut that tie. Let the program use made-up addresses, cut memory into small blocks of equal size, and keep a table that says where each block really is. Any block can now go in any gap, and some blocks need not be in RAM at all.

## How translation works

- Memory is cut into blocks of a fixed size. A block of a program's virtual memory is a **page**, and a block of physical RAM is a **frame**. Both are 4 KB (4,096 bytes) on most x86-64 systems.
- Each process has a **page table**. For every page it says which frame holds it, or that the page is not in RAM.
- The **MMU** (memory management unit), a part of the CPU, does the translation on every memory access.
- The **TLB** (translation lookaside buffer) is a small cache in the CPU that holds recent translations, so most accesses do not need to read the page table.

## One address, translated

The page size is 4,096 bytes. A program reads virtual address 8,200. This is its page table:

| Virtual page | Where its data is |
|---|---|
| 0 | Frame 5 in RAM |
| 1 | Frame 9 in RAM |
| 2 | Frame 7 in RAM |
| 3 | Not in RAM (saved on disk) |

1. Find the page: 8,200 ÷ 4,096 = 2 with remainder 8. The address is in page 2, 8 bytes from its start. The 8 is called the **offset**.
2. Look up page 2 in the table: it is in frame 7.
3. Frame 7 starts at 7 × 4,096 = 28,672. Add the offset: 28,672 + 8 = **28,680**.

Another process can also use address 8,200. Its own page table sends it to a different frame, which is why two processes cannot see each other's memory.

## What happens on a page fault

Now the same program reads address 12,300. That is page 3 (12,300 ÷ 4,096 = 3 with remainder 12), and page 3 is not in RAM. The MMU cannot translate the address, so the CPU stops the program and jumps into the operating system. This event is a **page fault**. The operating system then:

1. **Checks that the access is allowed.** If the address is not part of the program's memory at all (a null pointer, for example), or it is a write to read-only memory, the fault cannot be fixed. The program gets a **segmentation fault**, which normally ends it.
2. **Finds a free frame.** If none is free, it removes a page that has not been used recently. If that page was changed since it was loaded, it is written to disk first so that nothing is lost.
3. **Reads page 3 from disk** into the frame.
4. **Updates the page table**: page 3 now points to that frame.
5. **Runs the failed instruction again.** The program notices nothing, except that this one read was slow.

| Kind of fault | What the operating system has to do | Cost |
|---|---|---|
| Minor | No disk read. The data is already in RAM, or the page is new memory that only needs an empty frame. | Roughly a microsecond |
| Major | Read the page from disk, as in the example | Roughly 100 microseconds from an SSD, and several milliseconds from a hard disk |

A normal memory access takes about 100 nanoseconds or less, so a major fault is at least a thousand times slower.

When RAM runs out, the operating system may keep removing pages that are needed again a moment later. The machine then spends most of its time moving pages to and from disk. This is called **thrashing**.

## A common mistake

A page fault is not an error and not a crash. A healthy program causes thousands of them. Only an access that is not allowed (step 1) becomes a segmentation fault.

## Say it in one breath

"Virtual memory gives each process its own address space. The MMU translates virtual pages to physical frames through the process's page table, and the TLB caches recent translations. A page fault happens when a page is not in RAM: the operating system finds a frame, loads the page, updates the page table and runs the instruction again."
