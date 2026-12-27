+++
title = "How does Java know an object is no longer needed, and why does it sort objects by age?"
difficulty = "medium"
important = true
tags = ["jvm", "memory", "garbage-collection"]
author = "santhosh"

[[points]]
say = "An object is garbage when the program can no longer reach it, starting from the GC roots"
words = ["root|reach|unreachable|no references|no reference|no longer referenced|not referenced"]

[[points]]
say = "The collector marks every reachable object as live and frees the rest"
words = ["mark|trace|tracing|sweep|compact|copy|copies"]

[[points]]
say = "Most objects die young, so new objects go to a young generation that fast, frequent minor GCs clean"
words = ["young|eden|minor|generational|short lived|nursery"]

[[points]]
say = "Objects that survive many minor GCs are promoted to the old generation, which is collected less often"
words = ["old|tenured|promot|major|full gc|surviv"]

[[points]]
say = "Collectors to know: G1 is the default, and ZGC and Shenandoah give very short pauses"
words = ["g1|zgc|shenandoah|parallel|serial|cms"]

[why]
reason = "Java has new but no delete, so something else must decide when an object is finished with, and that decision has a cost."
satisfies = "It explains the biggest job the JVM does while your program runs: finding dead objects without stopping the program for long."
adds = "You can explain why short-lived objects are cheap, why pauses happen, and how a Java program can still leak memory."
importance = "Pauses and OutOfMemoryError would look like random events, instead of results of how the heap is organised."
+++

In Java you create objects with `new` and never free them yourself.

How does the JVM decide which objects are garbage, how is the heap organised to make this fast, and which collectors should you know about?

<!-- answer -->

**Short answer:** an object is garbage when the running program has no way left to reach it. The garbage collector (GC) finds every object that can still be reached, keeps those, and reuses the memory of all the others. To make this fast, the **heap** (the memory area where objects created with `new` live) is split by object age, because most objects are needed only for a moment.

## Start from the problem

Memory must be given back when an object is no longer needed. If the programmer does it by hand, as in C, mistakes are easy: free too early and the program reads memory that now belongs to something else. Java wanted to make that mistake impossible, so the JVM has to find finished objects itself.

The obvious way is to count. Each object remembers how many references point to it, and at zero it is freed. But two objects that point at each other keep each other at one forever, even when nobody else can use them.

So ask a better question: which objects can the program **still reach**? Start from its variables and follow every reference. Everything you did not visit is garbage, including pairs that point at each other.

That is correct, but visiting every object in a large heap is slow, and doing it often would waste most of the work. The way out is an observation: most objects are needed only for a moment. If the new ones are kept apart, a small, cheap search finds most of the garbage.

## How the JVM decides what is garbage

The collector starts from the **GC roots**: the references the program can use directly, without going through another object. The main ones are:

- local variables and parameters of the methods running now, in every thread;
- `static` fields of loaded classes;
- references held by native code (code written in a language such as C and called from Java).

From each root the collector follows every reference to the next object, and on from there, marking each object it visits as **live**. An object that is never marked is garbage: the program has no path to it, so it can never use it again.

```java
class Node {
    Node next;
}

class Demo {
    static void run() {
        Node a = new Node();   // object 1: reachable through the local variable a (a root)
        Node b = new Node();   // object 2: reachable through the local variable b (a root)
        a.next = b;            // object 1 points to object 2
        b.next = a;            // object 2 points back to object 1

        a = null;              // the root a no longer leads to object 1
        b = null;              // the root b no longer leads to object 2
        // The two objects still point at each other, but no root leads to them.
        // Both are garbage now.
    }
}
```

Each object still has one reference pointing to it, so a count would never reach zero. Tracing from the roots does not reach the pair, so both are collected.

## What the collector does

1. **Mark**: trace from the roots, as described above.
2. **Free the rest**: either *sweep* (record each dead object's space as free) or *copy* (move the live objects to an empty area, so the whole old area becomes free).
3. **Compact**: sweeping leaves free memory in many small holes. Compacting slides the live objects together so the free memory is one block. Creating an object is then cheap: take the next free bytes and move a pointer forward. Copying compacts as a side effect.

For at least part of this work the collector pauses every application thread, so that references do not change while it reads them. This is called a **stop-the-world** pause.

## Why the heap is split into generations

A temporary string built inside a method is garbage a moment later, while a cache may live as long as the program. So the heap is split by age, and the young part is collected often.

| Area | What it holds | How it is collected |
|---|---|---|
| Young generation: **Eden** plus two small **survivor spaces** | Newly created objects | **Minor GC**: runs often and is fast |
| Old generation | Objects that survived many minor GCs | **Major GC**: runs rarely and takes longer |
| Metaspace (outside the heap, since Java 8) | Information about loaded classes, not objects | Freed when classes are unloaded |

Follow two objects in a web server. One request creates a temporary `StringBuilder`, and also puts a `User` object into a cache held in a `static` field.

| Step | Event | Temporary `StringBuilder` | Cached `User` |
|---|---|---|---|
| 1 | Both are created with `new` | In Eden | In Eden |
| 2 | The request finishes | Still in Eden, but nothing refers to it | In Eden, reachable through the cache |
| 3 | Eden fills up and a minor GC runs | Not marked, so not copied. Its memory is reused | Marked live and copied to a survivor space. Its age is 1 |
| 4 | More minor GCs run | Already gone | Copied from one survivor space to the other. Its age goes up by 1 each time |
| 5 | Its age reaches the limit | Already gone | **Promoted**: moved to the old generation |

In HotSpot, the standard JVM, the age limit is at most 15, and an object is promoted earlier if the survivor space runs out of room.

A minor GC is fast because it only does work for objects that are still alive. It copies the few survivors out, and then all of Eden is free again. It never visits the dead objects.

## Collectors to know

All collectors use the ideas above. They differ mainly in how long they pause the application.

| Collector | How it works | Good for |
|---|---|---|
| Serial | One GC thread. The application is paused while it works | Small heaps and machines with one CPU |
| Parallel | Many GC threads. The application is still paused while they work | Batch jobs, where total work done (throughput) matters more than pauses |
| G1 | Splits the heap into many equal-sized regions, each used as Eden, survivor or old space, and collects the regions with the most garbage first. It aims for a pause-time goal, 200 ms by default | General use. It is the default since Java 9. Before Java 27, the JVM still chose Serial on a very small machine |
| ZGC and Shenandoah | Do almost all the work, including moving objects, while the application keeps running | Large heaps that need very short pauses. Both are production-ready since Java 15 |

## A common mistake

**Thinking Java cannot leak memory.** The GC frees only unreachable objects. An object you no longer need but can still reach, such as an entry never removed from a `static` map, stays in memory.

## Say it in one breath

"The JVM starts from GC roots such as local variables and static fields, marks every object it can reach, and frees the rest. Most objects die young, so the heap has a young generation cleaned by cheap, frequent minor GCs, and an old generation for objects that survive. G1 is the default collector since Java 9, and ZGC and Shenandoah give very short pauses."
