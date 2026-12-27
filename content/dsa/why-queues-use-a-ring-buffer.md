+++
title = "Why do queues use a circular array instead of a normal one?"
difficulty = "easy"
important = false
tags = ["queue", "arrays", "ring-buffer"]
author = "santhosh"

[[points]]
say = "Removing from the front of a normal array shifts every other element, which is O(n)"
words = ["shift|move every|move all|moves every|moving"]

[[points]]
say = "Instead, keep a head index and move the index, not the elements"
words = ["head|front index|pointer|start index"]

[[points]]
say = "Past the end, the position wraps around to 0 and reuses the freed slots"
words = ["wrap|modulo|remainder|back to 0|back to zero|back to the start|circle|circular|reuse"]

[[points]]
say = "Both adding and removing are then O(1)"
words = ["o 1|constant"]

[[points]]
say = "Head equal to tail is ambiguous, so keep the size to tell full from empty"
words = ["full", "empty"]

[why]
reason = "The obvious way to build a queue from an array is quietly slow, and `pop(0)` in Python shows how easily it happens."
satisfies = "It shows the trick of moving an index instead of moving the data, and how arithmetic can join the end to the start."
adds = "You can build a queue with a fixed amount of memory and avoid the famous mix-up between full and empty."
importance = "Queues sit inside network drivers, schedulers and breadth-first search, and this is the only question on how one is stored."
+++

A queue is first in, first out: you add at the back and take from the front. An array seems a natural fit, but Java's `ArrayDeque`, Rust's `VecDeque` and many network drivers use an array that "goes round in a circle".

What is wrong with a normal array, and how can an array be a circle?

<!-- answer -->

**Short answer:** taking the first item out of a normal array leaves a hole at the front, and closing it means moving every other item. A **circular array**, also called a **ring buffer**, leaves the items where they are and moves the starting point. When it reaches the end of the array it continues at index 0, so freed slots get used again.

## Start from the problem

The simplest queue is an array where the front is always index 0:

```text
[A] [B] [C] [D]      take A
[B] [C] [D] [ ]      B, C and D all had to move
```

With 100,000 items waiting, each removal moves 99,999 of them. That is O(n), work that grows with the length, for something that should be instant.

A **linked list**, where each item points to the next, needs no moving. But every item then needs its own piece of memory plus at least one pointer, and the pieces may be scattered, which is slower to read.

So stay with the array, leave the hole and just remember that the front is now at index 1. Removing is fast, but the used part creeps to the right. Soon you reach the end of the array while the beginning is full of empty slots.

The free space exists. It is only at the wrong end. What if the next slot after the last one were the first one?

## The trick: wrap around

Keep two numbers:

- `head`: the index of the front item
- `size`: how many items are waiting

The next free slot is `(head + size) % capacity`. The `%` operator gives the remainder after division, so with a capacity of 4, index 4 becomes 0 and index 5 becomes 1. The array is still a straight block of memory. Only the arithmetic makes it a circle.

## Follow it with 4 slots

| Operation | Slot 0 | Slot 1 | Slot 2 | Slot 3 | head | size |
|---|---|---|---|---|---|---|
| add A, B, C | A | B | C | empty | 0 | 3 |
| take (gives A) | empty | B | C | empty | 1 | 2 |
| take (gives B) | empty | empty | C | empty | 2 | 1 |
| add D | empty | empty | C | D | 2 | 2 |
| add E | **E** | empty | C | D | 2 | 3 |

Look at the last row. The next slot is (2 + 2) % 4 = 0, so E goes into slot 0, which A left free. The queue order is C, D, E, even though E is first in memory. Nothing was ever moved.

```python
class RingQueue:
    def __init__(self, capacity):
        self.slots = [None] * capacity
        self.head = 0                                   # index of the front item
        self.size = 0

    def add(self, item):
        if self.size == len(self.slots):
            raise OverflowError("queue is full")
        tail = (self.head + self.size) % len(self.slots)  # wraps past the end
        self.slots[tail] = item
        self.size += 1

    def take(self):
        if self.size == 0:
            raise IndexError("queue is empty")
        item = self.slots[self.head]
        self.slots[self.head] = None                    # let go of the item
        self.head = (self.head + 1) % len(self.slots)   # move the front, not the items
        self.size -= 1
        return item
```

```java
class RingQueue<T> {
    private final Object[] slots;
    private int head = 0;                                // index of the front item
    private int size = 0;

    RingQueue(int capacity) {
        slots = new Object[capacity];
    }

    void add(T item) {
        if (size == slots.length) throw new IllegalStateException("queue is full");
        int tail = (head + size) % slots.length;         // wraps past the end
        slots[tail] = item;
        size++;
    }

    @SuppressWarnings("unchecked")
    T take() {
        if (size == 0) throw new IllegalStateException("queue is empty");
        T item = (T) slots[head];
        slots[head] = null;                              // let go of the item
        head = (head + 1) % slots.length;                // move the front, not the items
        size--;
        return item;
    }
}
```

```rust
struct RingQueue<T> {
    slots: Vec<Option<T>>,
    head: usize,                                         // index of the front item
    size: usize,
}

impl<T> RingQueue<T> {
    fn new(capacity: usize) -> Self {
        RingQueue { slots: (0..capacity).map(|_| None).collect(), head: 0, size: 0 }
    }

    fn add(&mut self, item: T) -> Result<(), &'static str> {
        if self.size == self.slots.len() {
            return Err("queue is full");
        }
        let tail = (self.head + self.size) % self.slots.len();   // wraps past the end
        self.slots[tail] = Some(item);
        self.size += 1;
        Ok(())
    }

    fn take(&mut self) -> Option<T> {
        if self.size == 0 {
            return None;                                 // queue is empty
        }
        let item = self.slots[self.head].take();         // moves the item out and leaves None
        self.head = (self.head + 1) % self.slots.len();  // move the front, not the items
        self.size -= 1;
        item
    }
}
```

Both operations are a few steps, whatever the length: O(1).

## Full or empty?

Some versions store `head` and `tail` instead of a size. Then there is a famous trap: when `head == tail`, the queue could be completely empty **or** completely full. The usual solutions are to store the size, as above, or to always leave one slot unused.

## What happens when it is full?

- **Grow:** `ArrayDeque` and `VecDeque` allocate a bigger array and put the items in it.
- **Refuse or wait:** used when memory must stay limited, for example between a fast producer and a slow consumer.
- **Overwrite the oldest:** good for "keep the last 1,000 log lines".



## A common mistake

Using `list.pop(0)` as a queue in Python. It shifts all the remaining items every time. Use `collections.deque`.

## Say it in one breath

"Removing from the front of a normal array shifts everything, which is O(n). A ring buffer moves a head index instead, and wraps around to index 0 with modulo so it reuses freed slots. Add and take are both O(1), and I keep the size to tell full from empty."
