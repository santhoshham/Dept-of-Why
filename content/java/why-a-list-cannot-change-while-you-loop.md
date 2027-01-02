+++
title = "Why does Java throw ConcurrentModificationException when only one thread is running?"
difficulty = "medium"
important = false
tags = ["collections", "iterators", "arraylist", "concurrent-modification"]
author = "santhosh"

[[points]]
say = "A for-each loop uses an iterator, which remembers its position in the list"
words = ["iterator|cursor", "position|where it is|index|place|cursor"]

[[points]]
say = "Removing an element shifts the others, so the remembered position becomes wrong and elements are skipped"
words = ["shift|slide|move", "skip|wrong|miss"]

[[points]]
say = "The list counts its changes, and the iterator compares that count with the one it saw at the start"
words = ["count|modcount|number of changes", "compar|differ|same as|match|check"]

[[points]]
say = "Failing early (fail-fast) is better than continuing with a wrong result"
words = ["fail fast|early|at once|immediately|stops|instead of"]

[[points]]
say = "Remove through the iterator itself, or use removeIf"
words = ["removeif|remove if|iterator s own|iterator remove|through the iterator|its own remove"]

[why]
reason = "The name of the exception sends people looking for threads, while the cause is in their own loop."
satisfies = "It shows how a collection and the loop over it can disagree, which the questions on maps only mention."
adds = "You can trace which removal throws and which one silently skips an element, and pick a safe way to remove."
importance = "People would learn to dodge the exception, and miss the case where no exception comes and the result is wrong."
+++

This program has one thread. It should remove one name:

```java
List<String> names = new ArrayList<>();
names.add("ann");
names.add("bob");
names.add("cat");

for (String name : names) {
    if (name.equals("ann")) names.remove(name);
}
```

It throws `ConcurrentModificationException`. Stranger still, change `"ann"` to `"bob"` and there is no exception. What is going on?

<!-- answer -->

**Short answer:** "concurrent" here means "during the loop", not "from another thread". The loop remembers its position in the list. Removing an element shifts the others, so that position is no longer right. The list counts its changes, and the loop checks the count at every step. When the count is not what it expects, it stops instead of continuing with a wrong position. The check is not perfect, and `"bob"` slips through.

## Start from the problem

Write the loop by hand, with an index:

```java
for (int i = 0; i < names.size(); i++) {
    if (names.get(i).startsWith("a")) names.remove(i);
}
```

Give it the list `amy, ann, bob`. At `i = 0` it removes `amy`. An `ArrayList` keeps its elements in an array without gaps, so `ann` slides to index 0 and `bob` to index 1. Then `i` becomes 1, and the loop looks at `bob`. **Nobody ever looked at `ann`.** The program ends normally with a wrong list.

This is the real danger: no error, only a missing step. What could a list do about it?

- **Correct every loop that is running.** The list would have to know all of them, and each change would cost more.
- **Copy the list before each loop.** Safe, but slow and wasteful for the many loops that change nothing.
- **Notice the change and stop.** This needs only one counter.

Java's ordinary collections do the last one. It is called **fail-fast**: an error at the moment of the mistake is easier to repair than a wrong result found days later.

## How the check works

A for-each loop is short for a loop with an **iterator**, an object that hands out the elements one by one. For `ArrayList` in OpenJDK, two objects keep notes:

- The list has `modCount`. It goes up by one each time an element is added or removed.
- The iterator has `cursor`, the index of the next element, and `expectedModCount`, a copy of `modCount` from the moment the loop began.

Before each round the loop asks two things. `hasNext()` answers "is `cursor` different from the size?". Then `next()` first checks that `modCount` still equals `expectedModCount`, and throws the exception if not.

## Trace both programs

Three calls to `add` have made `modCount` 3, so the iterator expects 3. Here is the moment after each removal:

| Removed | `cursor` | New size | `modCount` | `hasNext()` | What happens |
|---|---|---|---|---|---|
| `"ann"` | 1 | 2 | 4 | 1 is not 2: true | `next()` sees 4 and not 3, and throws |
| `"bob"` | 2 | 2 | 4 | 2 equals 2: false | The loop ends quietly |
| `"cat"` | 3 | 2 | 4 | 3 is not 2: true | `next()` sees 4 and not 3, and throws |

Look at the middle row. The loop ended because the position and the new size happened to be equal, and `next()` never got a chance to check. `"cat"` was **never visited**. If the loop had also been counting names or sending emails, `"cat"` would be missing, with no message at all.

The last row surprises people too. The loop had already seen every element, but `hasNext()` only tests for "different", so it goes round once more and fails.

## How to remove safely

**Say what to remove, and let the list do the looping:**

```java
names.removeIf(name -> name.startsWith("a"));
```

This is the best choice in most cases. It is also faster for many removals, because the remaining elements move only once.

**Or remove through the iterator:**

```java
Iterator<String> it = names.iterator();
while (it.hasNext()) {
    if (it.next().startsWith("a")) it.remove();
}
```

`it.remove()` works because the iterator makes the change itself. It moves its `cursor` back by one and updates its expected count, so both sides agree again.

## Where the check ends

- **It is a help and not a guarantee.** The Java documentation says to use it only to find bugs. Never catch this exception as part of normal work.
- **Replacing is allowed.** `names.set(0, "eve")` on an `ArrayList` does not shift anything, so it does not count as a change.
- **With several threads** the exception can appear too, but it may also stay away while the data is damaged. Then you need a lock or a collection made for sharing. `CopyOnWriteArrayList`, for example, lets each loop work on an unchanging snapshot, and pays by copying the array on every change.

## A common wrong answer

"Another thread changed the list, so I need `synchronized`." In this program there is no other thread, and a lock would change nothing: a thread may enter a lock it already holds. The change comes from inside the loop.

## Say it in one breath

"A for-each loop uses an iterator that remembers its position. If I remove an element directly, the others shift and that position is wrong, so elements could be skipped. The list counts its changes, the iterator compares the count at each step, and it fails early instead of giving a wrong result. The safe ways are removeIf or the iterator's own remove."
