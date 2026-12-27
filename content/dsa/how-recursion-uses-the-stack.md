+++
title = "What happens in memory when a function calls itself, and why does deep recursion crash?"
difficulty = "easy"
important = true
tags = ["recursion", "stack", "memory", "fundamentals"]
author = "santhosh"

[[points]]
say = "Every call gets its own stack frame with its parameters, local variables and return address"
words = ["frame|own copy|own variables|own space", "stack|local|parameter|return address"]

[[points]]
say = "The frames pile up, because each call waits for the one it made"
words = ["wait|pile|push|on top|not finished|unfinished"]

[[points]]
say = "Frames are removed in reverse order: last in, first out"
words = ["last in|lifo|reverse|pop|removed|unwind"]

[[points]]
say = "The stack has a limited size, so too many frames cause a stack overflow"
words = ["overflow|limit|runs out|run out|fixed size|too deep"]

[why]
reason = "Recursion feels like magic because one variable name seems to hold many values at the same time."
satisfies = "It connects a programming idea to memory: where local variables live and why calls can be nested at all."
adds = "You can trace any recursive call frame by frame, and fix a stack overflow by its real cause, which is depth."
importance = "Quicksort, depth-first search and tree walks all depend on it, and a crash from deep recursion would stay a mystery."
+++

A function calls itself, and somehow each call remembers its own value of `n`. With a small input it works. With a large input the program crashes with "stack overflow".

Where are all those values kept, and what overflows?

<!-- answer -->

**Short answer:** every call gets its own small piece of memory, called a **stack frame**, for its parameters, local variables and the place to return to. A recursive call puts a new frame on top while the old ones wait. The stack has a limited size, so if the calls go too deep it runs out.

## Start from the problem

A function needs somewhere to keep its variables. The simplest plan is to give every function one fixed place in memory. Some early languages worked that way, and it is fine while a function runs only once at a time.

Now let `total(3)` call `total(2)`. Both want to store `n` in the same place, so the 2 overwrites the 3. When the inner call returns, the outer one still has to add its `n`, and the 3 is gone.

So the place must belong to the **call**, not to the function. But nobody knows in advance how many calls there will be, and looking for free memory each time would be slow.

One fact makes it easy: the call that started last always finishes first. So the memory can be a simple pile. A call adds its block, the **frame**, on top, and removes it when it returns. This pile is the **stack**, and its order is called **last in, first out**.

## Follow one call

```python
def total(n):
    if n == 0:               # the base case: stop here
        return 0
    return n + total(n - 1)  # must wait for the inner call before adding

print(total(3))              # 6
```

```java
class Main {
    static int total(int n) {
        if (n == 0) return 0;       // the base case: stop here
        return n + total(n - 1);    // must wait for the inner call before adding
    }

    public static void main(String[] args) {
        System.out.println(total(3));   // 6
    }
}
```

```rust
fn total(n: u32) -> u32 {
    if n == 0 {
        return 0;               // the base case: stop here
    }
    n + total(n - 1)            // must wait for the inner call before adding
}

fn main() {
    println!("{}", total(3));   // 6
}
```

| Step | What happens | Frames on the stack (newest on the right) |
|---|---|---|
| 1 | `total(3)` needs `total(2)` | n=3 |
| 2 | `total(2)` needs `total(1)` | n=3, n=2 |
| 3 | `total(1)` needs `total(0)` | n=3, n=2, n=1 |
| 4 | `total(0)` hits the base case, returns 0 | n=3, n=2, n=1, n=0 |
| 5 | `total(1)` returns 1 + 0 = 1 | n=3, n=2, n=1 |
| 6 | `total(2)` returns 2 + 1 = 3 | n=3, n=2 |
| 7 | `total(3)` returns 3 + 3 = 6 | n=3 |

There are four different variables called `n`, one per frame. That is how each call "remembers" its own value. No work is added up on the way down; the additions happen on the way back, when frames are removed.

## Why it crashes

The stack is given a maximum size. On this Mac the main thread gets about 8 MB. A small C version of this function, compiled without optimisation, used 48 bytes per call. Larger functions use much more.

If the calls go deeper than the space allows, the next frame has nowhere to go. That is a **stack overflow**. What you see depends on the language:

- **C:** usually the operating system kills the program.
- **Java:** a `StackOverflowError`.
- **Python:** it stops you earlier, at 1,000 nested calls by default, with `RecursionError: maximum recursion depth exceeded`.

There are two usual causes: a missing or wrong base case, so it never stops, or correct code with an input that is too deep, such as recursing once per item of a long list.

## How to fix it

1. **Use a loop** if the recursion only goes in a straight line, like `total`. A loop uses one frame.
2. **Keep your own stack** in a list, if you need to walk a tree or graph. Your list lives in the heap, a much larger memory area.
3. **Make it shallower.** Splitting the input in half each time needs only about 20 levels for a million items.

## What about tail calls?

If the recursive call is the very last thing a function does, a compiler can reuse the current frame. This is **tail call optimisation**. In `total` the addition comes after the call, so it does not qualify. Python and Java do not do it at all, so do not depend on it there.

## A common wrong answer

"Recursion crashes because it is slow." Speed has nothing to do with it. It is about **depth**: how many unfinished calls exist at the same moment. A function can make millions of calls safely if only a few are open at once.

## Say it in one breath

"Each call gets its own stack frame with its parameters, local variables and return address. In recursion the frames pile up, because every call waits for the inner one, and they are removed in reverse order. The stack has a limited size, so going too deep causes a stack overflow."
