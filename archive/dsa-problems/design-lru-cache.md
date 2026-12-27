+++
title = "Design an LRU cache with O(1) get and put"
difficulty = "medium"
important = true
tags = ["design", "hashing", "linked-list"]
author = "santhosh"

[[points]]
say = "A hash map finds the entry for a key in O(1)"
words = ["hash|map|dictionary"]

[[points]]
say = "A doubly linked list keeps the entries in order of use, and a node can be unlinked from the middle in O(1)"
words = ["doubly|double|dll|prev"]

[[points]]
say = "The map stores the list node for each key, not just the value, so the list is never searched"
words = ["node|reference"]

[[points]]
say = "Every get or put moves the entry to the front, the most recently used end"
words = ["front|head|most recent|mru"]

[[points]]
say = "When the cache is over capacity, remove the entry at the back and delete its key from the map"
words = ["back|tail|oldest|rear|last node|last entry|last element|last one|from the end|at the end|end of"]

[[points]]
say = "Each operation is one map lookup and a few pointer changes, with no loop over the entries"
words = ["lookup|look up|pointer change|few pointer|constant|fixed number|no loop|no search|without search|without loop|without walk|without travers"]
+++

Design a cache with a fixed capacity that supports:

- `get(key)`: return the value, or -1 if absent.
- `put(key, value)`: insert or update. When the cache is full, evict the **least recently used** entry.

Both `get` and `put` count as a use of the key. Both operations must run in O(1).

<!-- answer -->

**Short answer:** use two structures together. A **hash map** finds the entry for a key in O(1). A **doubly linked list** keeps the entries in order of use, with the most recently used at the front and the least recently used at the back. Every `get` or `put` moves the entry to the front. When the cache goes over capacity, the entry at the back is removed.

## What the cache has to do fast

"Least recently used" (LRU) means the entry that has gone the longest without a `get` or a `put`. To **evict** an entry means to remove it to make room. So the cache needs three fast actions, and no single structure gives all three:

| Structure | Find an entry by key | Mark an entry as just used | Remove the least recently used |
|---|---|---|---|
| Hash map alone | O(1) | Not possible: a hash map keeps no order | O(n): it would have to check every entry |
| Doubly linked list alone | O(n): it has to walk the list | O(1), once the node is found | O(1): it is the last node |
| Hash map and doubly linked list | O(1) | O(1) | O(1) |

The trick is what the map stores. It does not map a key to a value. It maps a key to the **node** that holds that key in the list. The map gives you the node at once, and the list can then move or remove that node without searching.

## Why the list is doubly linked, with dummy ends

Each node has a `prev` and a `next` pointer. To take a node out of the middle, join its two neighbours to each other. That is two pointer changes, however long the list is. In a singly linked list you would first have to walk from the front to find the node before it, which is O(n).

The list also has two **dummy nodes**, `head` and `tail`, that hold no data. Real nodes always sit between them. So every real node has a neighbour on both sides, and the code needs no special cases for an empty list or for the first and last node.

## Dry run

The capacity is 2. The list is written from most recently used (left) to least recently used (right), as `key=value`.

| Step | Operation | What happens | List after | Returns |
|---|---|---|---|---|
| 1 | `put(1, 10)` | New key: add it at the front | 1=10 | Nothing |
| 2 | `put(2, 20)` | New key: add it at the front | 2=20, 1=10 | Nothing |
| 3 | `get(1)` | Found: move key 1 to the front | 1=10, 2=20 | 10 |
| 4 | `put(3, 30)` | New key: add it at the front. There are now 3 entries, so remove the one at the back, key 2 | 3=30, 1=10 | Nothing |
| 5 | `get(2)` | Key 2 was evicted in step 4 | 3=30, 1=10 | -1 |
| 6 | `put(1, 15)` | Key exists: change its value and move it to the front | 1=15, 3=30 | Nothing |

Look at step 4. Key 1 was inserted before key 2, but key 2 is the one evicted. The `get(1)` in step 3 made key 1 the most recently used, which left key 2 at the back.

## The code

```java
class LRUCache {
    private final int capacity;
    private final Map<Integer, Node> map = new HashMap<>();           // key -> its node in the list
    private final Node head = new Node(0, 0), tail = new Node(0, 0);  // dummy nodes at the two ends

    LRUCache(int capacity) {
        this.capacity = capacity;
        head.next = tail;                  // empty list: head <-> tail
        tail.prev = head;
    }

    int get(int key) {
        Node node = map.get(key);
        if (node == null) return -1;       // not in the cache
        unlink(node);                      // take it out of its current place
        addFirst(node);                    // put it at the front: it was just used
        return node.value;
    }

    void put(int key, int value) {
        Node node = map.get(key);
        if (node != null) {                // the key is already here: update it
            node.value = value;
            unlink(node);
        } else {                           // new key: make a node for it
            node = new Node(key, value);
            map.put(key, node);
        }
        addFirst(node);                    // either way, it is now the most recently used
        if (map.size() > capacity) {       // one entry too many
            Node oldest = tail.prev;       // the back of the list is the least recently used
            unlink(oldest);
            map.remove(oldest.key);        // this is why a node stores its key
        }
    }

    // Remove n from the list by joining its two neighbours to each other.
    private void unlink(Node n) { n.prev.next = n.next; n.next.prev = n.prev; }

    // Insert n between head and the node that was first.
    private void addFirst(Node n) {
        n.next = head.next;
        n.prev = head;
        head.next.prev = n;
        head.next = n;
    }

    private static class Node {
        int key, value;
        Node prev, next;
        Node(int key, int value) { this.key = key; this.value = value; }
    }
}
```

## Why both operations are O(1)

`get` and `put` each do one hash map lookup, which is O(1) on average, and then change a fixed number of pointers. Nothing loops over the entries, so the cost does not grow with the size of the cache. The space is O(capacity): one map entry and one node for each key.

## Common mistakes

- **Storing only the value in the node.** When you evict, you start from the back node and need its key to delete the map entry. Without the key, the map keeps an entry for a node that is no longer in the list.
- **Not moving the node on `get`.** Reading counts as a use. If `get` does not move the node, an entry that is read all the time can still be evicted.
- **Updating one structure and not the other.** The map and the list must always hold the same keys.
- **Using a singly linked list.** Removing a node from the middle is then O(n).

## A follow-up to expect

Java already has this structure. A `LinkedHashMap` created with `accessOrder = true`, with `removeEldestEntry` overridden to return `size() > capacity`, is an LRU cache. Mention it, but interviewers usually want the structure built by hand.

## Say it in one breath

"I keep a hash map from key to node, and a doubly linked list of nodes ordered by use. Every get or put moves the node to the front, and when the cache is over capacity I remove the node at the back and delete its key from the map. Each operation is one map lookup and a few pointer changes, so both are O(1)."
