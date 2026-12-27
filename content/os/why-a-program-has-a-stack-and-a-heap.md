+++
title = "The stack is simple and fast, so why does a program need a heap as well?"
difficulty = "easy"
important = true
tags = ["memory", "stack", "fundamentals"]
author = "santhosh"

[[points]]
say = "Stack memory is freed automatically when the function that made it returns"
words = ["return|function ends|function finishes|function exits"]

[[points]]
say = "Taking and freeing stack space is only moving one pointer, because the last call to start is the first to finish"
words = ["pointer|marker", "mov|last in|lifo|reverse|order"]

[[points]]
say = "Data that must outlive its function cannot stay on the stack, so it goes on the heap"
words = ["outlive|live longer|lives longer|survive|after the function|longer than", "heap"]

[[points]]
say = "Heap blocks can be freed in any order, so an allocator has to keep records and search for free space"
words = ["any order|any time|any moment", "allocator|record|search|track|find|bookkeep"]

[[points]]
say = "The heap costs more: slower requests, gaps between blocks, and leaks if nobody frees a block"
words = ["gap|fragment|leak|slow|cost"]

[why]
reason = "Two kinds of memory seem like one too many, because both are only RAM and one of them is clearly quicker to use."
satisfies = "It covers how a program organises the private memory that the operating system gives it."
adds = "You can decide where a piece of data belongs by asking who still needs it after the function returns."
importance = "Without it, terms such as memory leak, garbage collector and dangling pointer would have no common cause to hang on."
+++

Function calls keep their variables on the stack. Taking space there is very quick, and it is cleaned up automatically. The heap is slower, and in C you must free it yourself.

If the stack is so good, why not keep everything there?

<!-- answer -->

**Short answer:** the stack is quick because it follows one strict rule: when a function returns, its memory is gone. Some data must live longer than the function that made it, and that breaks the rule. The **heap** is memory without the rule: any block can be taken and freed at any time. The price of that freedom is bookkeeping.

## Start from the problem

A function needs space for its variables. Functions have a useful property: the last one called is the first to finish. So their memory can be a pile. A call puts its variables on top, and returning removes them. The program needs only a marker for the top, the **stack pointer**. Taking space moves it one way, and freeing moves it back. Nothing is searched, and nothing can be forgotten.

Now write a function that builds a greeting and gives it to its caller. The text is made **inside** the function but used **after** it returns. By then its place in the pile has been removed, and the next call will write over it.

- **Copy the result to the caller each time.** Fine for a number, but slow for a large image.
- **Let the caller reserve the space first.** Then the caller must know the size before the work is done.
- **Do not remove it from the pile.** Then nothing below it can be removed either.

The pile only works when lifetimes are neatly nested. For everything else we need a second area, where a block stays until somebody says it is finished with.

## Follow one value

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

char *make_greeting(const char *name) {
    size_t size = strlen(name) + 8;       // on the stack: 4 + 8 = 12
    char *text = malloc(size);            // ask the heap for 12 bytes
    if (text == NULL) return NULL;        // the heap can refuse
    snprintf(text, size, "Hello, %s", name);
    return text;                          // hand back the address
}

int main(void) {
    char *greeting = make_greeting("Asha");
    if (greeting == NULL) return 1;
    printf("%s\n", greeting);             // Hello, Asha
    free(greeting);                       // give the 12 bytes back
    return 0;
}
```

The 8 extra bytes are for `Hello, ` (7) and the zero byte that ends a C string (1).

| Moment | On the stack | On the heap |
|---|---|---|
| Inside `make_greeting` | `size` = 12, and `text`, an address | 12 bytes: `Hello, Asha` |
| After it returns | `size` and `text` are gone; `main` has the address in `greeting` | The 12 bytes are still there |
| After `free` | `greeting` holds an address that must not be used | The block can be used again |

The address was a small value, so copying it to the caller was cheap. The data itself never moved.

## What the freedom costs

Heap blocks can be freed in any order, so moving one pointer is not enough. A piece of the program called the **allocator** (`malloc` in C) keeps records of which blocks are free, and finds one that fits.

Free blocks can also end up as gaps. Take a heap of 12 units holding three blocks:

| Step | Units 1 to 4 | Units 5 to 8 | Units 9 to 12 |
|---|---|---|---|
| All in use | A | B | C |
| A and C are freed | Free | B | Free |

Now 8 units are free, but a request for 6 fails, because no gap is that long. This is **fragmentation**. Real allocators reduce it, and can ask the operating system for more memory, but they cannot remove it completely.

The last cost is knowing **when** to free. The stack knows: at the return. The heap does not. If nobody frees a block, it is a **leak**. C leaves the decision to the programmer, Java and Python find unused blocks while the program runs, and Rust works it out while compiling.

## What goes where

- **Stack:** small values that only this call needs.
- **Heap:** data that outlives the call, is large, or grows while the program runs. The stack is limited, often to about 8 MB.

## A common wrong answer

"The stack is faster because it is a special kind of memory." Both are ordinary RAM. The stack wins because its bookkeeping is one pointer, and because its top is used constantly, so it is usually already in the CPU's cache.

This heap also has nothing to do with the heap **data structure** used in priority queues. They only share a name.

## Say it in one breath

"Stack memory is freed when the function returns, and because the last call finishes first, that only means moving one pointer. Data that must outlive its function cannot stay there, so it goes on the heap, where blocks can be freed in any order. That freedom needs an allocator that keeps records, and it brings gaps and leaks."
