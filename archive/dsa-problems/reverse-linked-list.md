+++
title = "How do you reverse a singly linked list?"
difficulty = "easy"
important = true
tags = ["linked-list", "pointers", "recursion"]
author = "santhosh"

[[points]]
say = "Walk the list once with three pointers: previous, current and next"
words = ["prev|three pointer|3 pointer"]

[[points]]
say = "Save the next node before changing the pointer, or the rest of the list is lost"
words = ["sav|stor|remember|keep|temp|tmp|hold"]

[[points]]
say = "Make each node point back at the node before it"
words = ["back|flip|next prev|next to prev|next previous|next to previous|node before|behind"]

[[points]]
say = "When current reaches null, previous is the new head, so return it"
words = ["return prev|returns prev|returning prev|prev is|previous is|prev becomes|previous becomes|prev points|previous points|prev will|previous will|prev as"]

[[points]]
say = "The loop version takes O(n) time and O(1) extra space"
words = ["o 1|constant|order 1|order one|no extra"]

[[points]]
say = "The recursive version is also O(n) time, but uses O(n) space on the call stack"
words = ["stack|o n space|o n extra|o n memory|linear space"]
+++

Given the head of a singly linked list, reverse the list and return the new head.

```java
class ListNode {
    int val;
    ListNode next;
    ListNode(int val) { this.val = val; }
}
```

Solve it iteratively, then recursively, and compare the two.

<!-- answer -->

**Short answer:** walk the list once and make each node point to the node **before** it, not the node after it. The old last node becomes the new head. The loop version takes O(n) time and O(1) extra space, where n is the number of nodes. The recursive version also takes O(n) time, but uses O(n) space on the call stack.

## Why three pointers are needed

We want to turn `1 -> 2 -> 3 -> null` into `3 -> 2 -> 1 -> null`. The first move is to make node 1 point backwards, to `null`. But `1.next` is the only link to node 2, so overwriting it loses the rest of the list. We must save the next node first. That gives three pointers:

- `prev`: the first node of the part that is already reversed. It starts as `null`.
- `curr`: the node whose pointer we are about to change.
- `next`: the node after `curr`, saved before the change.

## Iterative

```java
ListNode reverse(ListNode head) {
    ListNode prev = null;
    ListNode curr = head;
    while (curr != null) {
        ListNode next = curr.next;  // 1. save the rest of the list
        curr.next = prev;           // 2. point this node backwards
        prev = curr;                // 3. the reversed part now starts at this node
        curr = next;                // 4. go on to the saved node
    }
    return prev;                    // prev is the new head
}
```

Dry run on `1 -> 2 -> 3 -> null`. Before the loop, `prev` is `null` and `curr` is node 1.

| Pass | `next` saved | Pointer changed | `prev` after | `curr` after | Reversed part | Part still to do |
|---|---|---|---|---|---|---|
| 1 | Node 2 | `1.next = null` | Node 1 | Node 2 | `1 -> null` | `2 -> 3 -> null` |
| 2 | Node 3 | `2.next = 1` | Node 2 | Node 3 | `2 -> 1 -> null` | `3 -> null` |
| 3 | `null` | `3.next = 2` | Node 3 | `null` | `3 -> 2 -> 1 -> null` | Nothing |

Now `curr` is `null`, so the loop ends. `prev` is node 3, the new head. The old head, node 1, points to `null`, which is right because it is now the last node.

- **Time: O(n).** One pass, with a fixed amount of work for each node.
- **Space: O(1).** Three pointers, however long the list is.

## Recursive

The idea: to reverse a list, first reverse everything after the head, then attach the head to the end of that reversed part.

```java
ListNode reverseRecursive(ListNode head) {
    if (head == null || head.next == null) return head;   // empty list or one node: nothing to do
    ListNode newHead = reverseRecursive(head.next);       // reverse the rest; newHead is the old last node
    head.next.next = head;          // the node after head now points back to head
    head.next = null;               // head becomes the last node
    return newHead;                 // every call returns the same new head
}
```

The line that confuses people is `head.next.next = head`. After the recursive call returns, `head.next` has not changed: it still points to the node that used to come after `head`. That node is now the **last** node of the reversed part. So `head.next.next = head` hangs `head` on the end.

Dry run on `1 -> 2 -> 3 -> null`:

1. The call for node 1 calls the function for node 2, which calls it for node 3.
2. Node 3 has no next node, so that call returns node 3. This is `newHead` in every call above it.
3. Back in the call for node 2: `head.next` is node 3, so `head.next.next = head` sets `3.next = 2`. Then `head.next = null` sets `2.next = null`. The reversed part is `3 -> 2 -> null`. Node 1 still points to node 2.
4. Back in the call for node 1: `head.next` is still node 2, so `2.next = 1`. Then `1.next = null`. The list is `3 -> 2 -> 1 -> null`.
5. The first call returns node 3.

- **Time: O(n).** One call for each node.
- **Space: O(n).** No call can finish until the calls after it have finished, so n calls wait on the call stack at once. On a very long list this causes a stack overflow.

## Comparing the two

| Question | Iterative | Recursive |
|---|---|---|
| How much time? | O(n) | O(n) |
| How much extra space? | O(1): three pointers | O(n): one waiting call for each node |
| What happens on a very long list? | It works | It can crash with a stack overflow |
| Which one should you use? | This one, in real code | Only when the interviewer asks for recursion |

## Mistakes to avoid

- Overwriting `curr.next` before saving it. The rest of the list is lost.
- Returning `head` or `curr` at the end of the loop version. After the loop, `curr` is `null` and `head` is the last node. Return `prev`.
- Forgetting `head.next = null` in the recursive version. Nodes 1 and 2 then point at each other. That is a cycle, and any loop over the list never ends.
- Not handling an empty list or a single node. Both versions above return `head` unchanged in those cases.

## Follow-ups to expect

- Reverse only the nodes between positions `left` and `right`.
- Reverse the list in groups of k nodes.
- Check whether a list is a palindrome: find the middle, reverse the second half, then compare the two halves.
- How would this change for a doubly linked list? Swap `prev` and `next` on every node.

## Say it in one breath

"I walk the list with three pointers: previous, current and next. For each node I save the next node, point the current node back at the previous one, and move forward. When current is null, previous is the new head. That is O(n) time and O(1) space. The recursive version is also O(n) time but uses O(n) stack space."
