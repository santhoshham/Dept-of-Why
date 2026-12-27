+++
title = "How do you detect a cycle in a linked list?"
difficulty = "easy"
important = true
tags = ["linked-list", "two-pointers"]
author = "santhosh"

[[points]]
say = "Use two pointers: a slow one that moves one step at a time and a fast one that moves two"
words = ["slow|fast|tortoise|hare|floyd|two pointer"]

[[points]]
say = "If the fast pointer reaches the end of the list (null), there is no cycle"
words = ["null|nil|none|the end|end of"]

[[points]]
say = "If there is a cycle, the fast pointer catches the slow one: they meet at the same node"
words = ["meet|catch|caught|same node|equal|collide|overlap"]

[[points]]
say = "They must meet, because the gap between them shrinks by one node every step"
words = ["gap|distance|closer|shrink|closes"]

[[points]]
say = "It takes O(n) time, and only two pointers of extra space"
words = ["o n|linear|order n|order of n"]
+++

You are given the head of a singly linked list. Return `true` if some node's `next` pointer leads back to an earlier node.

Can you do it in O(1) extra space?

<!-- answer -->

**Short answer:** move two pointers through the list, a slow one that takes one step at a time and a fast one that takes two. If the list has an end, the fast pointer reaches it and the answer is `false`. If the list has a cycle, the fast pointer goes round it and catches the slow pointer, and the answer is `true`. This is **Floyd's tortoise and hare** algorithm. It takes O(n) time and O(1) extra space, where n is the number of nodes.

## What a cycle looks like

In a normal list the last node's `next` is `null`. In a list with a cycle, no node has a `null` next, so following `next` goes round for ever.

```text
1 -> 2 -> 3 -> 4 -> 5
          ^         |
          +---------+
```

Here node 5 points back to node 3, so a loop that walks until it finds `null` never stops.

## The simple way: remember every node

Walk the list and put each node into a `HashSet`. If you arrive at a node that is already in the set, there is a cycle. If you reach `null`, there is none. This takes O(n) time, but also O(n) extra space, because the set can end up holding every node.

## The O(1) space way: two pointers

```java
boolean hasCycle(ListNode head) {
    ListNode slow = head, fast = head;
    while (fast != null && fast.next != null) {   // fast can still move two steps
        slow = slow.next;                         // one step
        fast = fast.next.next;                    // two steps
        if (slow == fast) return true;            // same node: fast has caught slow
    }
    return false;                                 // fast reached the end: no cycle
}
```

**Dry run with a cycle.** Use the list above. Both pointers start at node 1.

| Step | `slow` is at node | `fast` is at node | Same node? |
|---|---|---|---|
| Start | 1 | 1 | Not checked yet |
| 1 | 2 | 3 | No |
| 2 | 3 | 5 | No |
| 3 | 4 | 4 | Yes, return `true` |

In step 3 the fast pointer goes from 5 round to 3, and then to 4.

**Dry run without a cycle.** Use `1 -> 2 -> 3 -> 4 -> 5 -> null`. After two steps, `slow` is at 3 and `fast` is at 5. Now `fast.next` is `null`, so the loop ends and the function returns `false`.

## Why the two pointers must meet

Once both pointers are inside the cycle, the fast one is chasing the slow one. Count the gap: the number of steps the fast pointer is behind. Every step, slow moves 1 and fast moves 2, so the gap gets smaller by exactly 1. A gap that shrinks by 1 each time must reach 0, so the fast pointer cannot jump over the slow one. In the dry run, after step 2 the fast pointer (node 5) is one step behind the slow pointer (node 3), and one step later they meet.

## Complexity

- **Time: O(n).** With no cycle, the fast pointer reaches the end after about n/2 steps. With a cycle, the slow pointer is caught during its first lap of the cycle, so the loop runs at most n times.
- **Space: O(1).** Two pointers, however long the list is.

## Common mistakes

- **Comparing values, not nodes.** `slow.val == fast.val` is wrong, because two different nodes can hold the same value. `slow == fast` asks whether both point to the same node.
- **Leaving out `fast.next != null`.** Then `fast.next.next` can throw a `NullPointerException`, for example on a list with one node.
- **Checking `slow == fast` before moving.** Both start at `head`, so the check is true at once, even when there is no cycle.

## Follow-up: where does the cycle start?

After the two pointers meet, move one of them back to `head` and leave the other where it is. Now move both **one** step at a time. The node where they meet again is the start of the cycle.

In the example they met at node 4. One pointer goes back to node 1. After one step the pointers are at 2 and 5. After two steps both are at node 3, where the cycle starts.

Why this works: say the head is `a` steps from the start of the cycle, and the meeting node is `b` steps further on. The slow pointer walked `a + b` steps. The fast pointer walked twice as many and ended on the same node, so its extra `a + b` steps were whole laps of the cycle. The pointer left at the meeting node is `b` steps into the cycle, so `a` more steps complete those laps and bring it to the start of the cycle. The pointer from the head also needs `a` steps to get there, so they arrive together. In the example `a` is 2, `b` is 1, and the cycle has 3 nodes.

## Say it in one breath

"I move a slow pointer one node at a time and a fast pointer two at a time. If the fast one reaches null, there is no cycle. If there is a cycle, the fast one closes the gap by one node every step, so the two must meet. That is O(n) time and O(1) space."
