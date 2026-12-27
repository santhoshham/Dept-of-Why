+++
title = "Why can another thread see a half-built object, and how does happens-before prevent it?"
difficulty = "hard"
important = false
tags = ["concurrency", "memory-model", "threads", "singleton"]
author = "santhosh"

[[points]]
say = "Happens-before is a guarantee about visibility: the later action is certain to see what the earlier one wrote"
words = ["visible|visibility|sees|certain to see|guaranteed to see|will see"]

[[points]]
say = "Creating an object is several steps, so another thread can get the reference before the constructor has finished"
words = ["constructor|initiali|half built|partly built|unfinished"]

[[points]]
say = "The first check reads the field without the lock, so no rule links it to the writing thread: a data race"
words = ["data race|no lock|without a lock|without the lock|without lock|without taking|outside the lock"]

[[points]]
say = "A volatile write happens-before every later read of that field, and the chain carries the constructor's writes along"
words = ["transitiv|chain|every later read|later read|subsequent read"]

[[points]]
say = "For a singleton, a static holder class or an enum is simpler, because class initialisation is already thread-safe"
words = ["holder|enum"]

[why]
reason = "Double-checked locking looks careful and correct, yet it can hand out an object whose constructor has not run."
satisfies = "It covers ordering between threads: which writes another thread is certain to see, and which rule makes it certain."
adds = "You can check shared code by looking for a chain of rules, instead of testing it and hoping."
importance = "Readers would believe that code always takes effect in the order it is written, which is false between threads."
+++

This class creates one `Config` object the first time it is asked for. It looks at the field twice: once before taking the lock and once inside it. The pattern is called double-checked locking.

```java
class ConfigStore {
    private static Config instance;                 // a plain field

    static Config get() {
        if (instance == null) {                     // check 1
            synchronized (ConfigStore.class) {
                if (instance == null) {             // check 2
                    instance = new Config();
                }
            }
        }
        return instance;
    }
}
```

A reviewer says this is broken unless `instance` is declared `volatile`. Why? Explain it with the happens-before rules of the Java Memory Model.

<!-- answer -->

**Short answer:** **happens-before** is the Java Memory Model's guarantee about visibility. If action A happens-before action B, then B is certain to see what A wrote. If no such link exists between two threads, Java promises nothing. Here, check 1 reads `instance` without the lock, so nothing links it to the thread that is creating the object, and it can receive a `Config` whose constructor has not finished. Declaring `instance` as `volatile` adds the missing link.

## Start from the problem

You want one shared object, created only when it is first needed. The safe version makes `get()` `synchronized`. But then every call takes a lock, forever, to protect something that happens once.

The obvious improvement is to look first and take the lock only if the object is missing. That is double-checked locking. It feels safe, because we imagine other threads watching our lines run one by one, in order.

They do not. The compiler and the processor reorder work to run faster, and promise only that **the thread itself** cannot tell. Another thread can see the later write before the earlier one.

Java could promise full order everywhere, but that would forbid many useful optimisations in code that never shares anything. So it makes a smaller promise: order is guaranteed between threads only at certain points, such as a lock or a volatile field. The name for that guarantee is happens-before, and check 1 passes through none of those points.

## What happens-before means

The **Java Memory Model** (JMM) is the part of the language specification that says what one thread may see of another thread's writes.

Happens-before is not about time on a clock. Thread A can write a field a full second before thread B reads it, and B may still see the old value if no rule links the two actions. These are the rules that matter here:

| Rule | A happens-before B when |
|---|---|
| Program order | A and B are in the same thread, and A comes first in the code |
| Lock | A releases a lock, and B is a later acquire of the same lock |
| Volatile | A writes a `volatile` field, and B is a later read of the same field |
| Thread start and join | A is the call `t.start()` and B is anything thread `t` does. Or A is anything `t` does and B is another thread returning from `t.join()` |
| Transitivity | A happens-before some X, and X happens-before B |

## Watch the broken version fail

Suppose `Config` is this:

```java
class Config {
    int timeout;                  // a plain field
    Config() { timeout = 30; }
}
```

The line `instance = new Config()` is three steps:

1. Get memory for the object. Every field starts at its default value, so `timeout` is 0.
2. Run the constructor, which sets `timeout` to 30.
3. Store the object's address in `instance`.

The JIT compiler (the part of the JVM that turns bytecode into machine code while the program runs) is allowed to do step 3 before step 2. Thread A alone cannot tell the difference, and for a plain field that is all the JMM asks.

| Time | Thread A (inside the lock) | Thread B (has no lock) | `instance` | `timeout` in the object |
|---|---|---|---|---|
| 1 | Gets memory for the object | Has not started yet | `null` | 0 |
| 2 | Stores the address in `instance` | Has not started yet | Points to the object | 0 |
| 3 | Paused before the constructor body | Check 1: `instance` is not `null`, so `get()` returns it | Points to the object | 0 |
| 4 | Paused | Reads `timeout` and gets 0 | Points to the object | 0 |
| 5 | Runs the constructor: `timeout = 30` | Is already working with 0 | Points to the object | 30 |

Thread B was handed an object that looked ready, with a timeout of 0. Nothing throws and nothing waits. The program just uses a wrong value, and only when the timing is exactly like this.

## Why the lock did not save it

Thread A did all of its work inside `synchronized`. But the lock rule links a release to a later **acquire**, and thread B never acquired the lock: check 1 saw a value that was not `null` and returned. So no happens-before path leads from A's writes to B's reads. Two threads using the same field, at least one of them writing, with no happens-before link between them: that is a **data race**.

## Why `volatile` fixes it

```java
private static volatile Config instance;
```

Now there is a chain of rules from the constructor to the reader:

```text
A: timeout = 30                (inside the constructor)
        |  program order
        v
A: instance = the object       (a volatile write)
        |  volatile rule
        v
B: reads instance in check 1   (a volatile read)
        |  program order
        v
B: reads timeout
```

By transitivity, the constructor's write happens-before B's read of `timeout`, so B must see 30. The JVM may no longer let another thread see the address before the constructor is done, because that would break the chain.

The cost on the usual path is reading a volatile field, which is cheaper than taking the lock on every call. This works from Java 5 on, where the memory model was rewritten (JSR-133). Before Java 5, even the `volatile` version was broken.

## The simpler way

For a singleton (a class with exactly one object), do not write double-checked locking at all:

```java
class ConfigStore {
    private static class Lazy {
        static final Config INSTANCE = new Config();   // runs once, when Lazy is first used
    }

    static Config get() {
        return Lazy.INSTANCE;
    }
}
```

The JVM initialises a class only when it is first used. It guarantees that this runs exactly once and that every thread sees the result. So the object is still created late, and it is thread-safe with no `volatile` and no `synchronized` in your code. This is called the **holder idiom**. An `enum` with a single value gives the same guarantee.

## A common wrong answer

"The assignment is inside `synchronized`, so it is safe." A lock protects you only from threads that take the same lock, and the whole point of check 1 is to skip the lock.

A second wrong answer is "I ran it a million times and it never failed". Whether the reordering happens depends on the JIT compiler and the processor. A test that passes shows that it did not happen on that run. Only the rules above say what can never happen.

## Say it in one breath

"Happens-before is the Java Memory Model's guarantee that one action's writes are visible to another; without such a link, a thread may see old or half-built state. Double-checked locking reads the field without the lock, so it can return an object whose constructor has not finished. Making the field volatile fixes it, because a volatile write happens-before every later read of that field, and in practice I would use a static holder class or an enum."
