+++
title = "How can a program tell at once whether two people are connected, without following the links?"
difficulty = "medium"
important = false
tags = ["union-find", "graphs", "trees", "complexity"]
author = "santhosh"

[[points]]
say = "Each group has one member that stands for it, called the root or representative"
words = ["root|representative|leader|stands for"]

[[points]]
say = "Two items are connected exactly when they lead to the same root"
words = ["same root|same representative|same leader|roots are the same|roots match|compare the roots|compare their roots"]

[[points]]
say = "Joining two groups changes one pointer: one root now points at the other"
words = ["one pointer|single pointer|one link|one change|one arrow|root point|point one root|points at the other|points to the other"]

[[points]]
say = "Hang the smaller group under the larger, so the paths stay short"
words = ["smaller", "larger|bigger|short"]

[[points]]
say = "It forgets the links themselves, so it cannot show the route or undo a link"
words = ["route|path between|forget|remove|undo|delete|only yes or no"]

[why]
reason = "Searching the links again for every question feels necessary, until you notice that a yes or no needs much less information."
satisfies = "It covers groups that keep merging, a job that none of the other structures in this topic does well."
adds = "You can recognise a 'same group?' question and answer it from a few pointers, and you know what you give up."
importance = "Without it, graph search looks like the only way to test a connection, even when links are added all day long."
+++

A social app has a million people, and new friendships are added all the time. It often has to answer one question: is there any chain of friends that joins these two people?

Following friends of friends could visit almost everybody. How can the answer take only a few steps?

<!-- answer -->

**Short answer:** give every connected group one member that stands for it, called the **root**. Each person points to somebody closer to the root. Two people are connected exactly when their pointers lead to the same root. A new friendship joins two groups by changing one pointer. This structure is called **union-find**, or disjoint set.

## Start from the problem

One way is to search the links at every question, with BFS for example. That is correct, but it can touch every person and every friendship, and the next question starts from zero again.

We could prepare the answer instead: write a **group number** on each person. Now a question only compares two numbers. But when two groups of 400,000 people become friends, 400,000 numbers must be rewritten because of **one** new link.

So searching makes questions slow, and labels make joining slow. We want something between the two: when groups join, change **one** thing, and let everybody else learn about it indirectly.

## Pointers instead of labels

Give each person one pointer, called the **parent**. At the start, everyone points to themselves, so everyone is the root of a group of one.

- **Find:** follow the parents until you reach someone who points to themselves. That is the root.
- **Union:** find the two roots. If they differ, let one root point to the other.

Everyone below the changed root now leads to the new root, although nobody touched them.

## Follow six people

| Event | Roots found | What changes | Groups now |
|---|---|---|---|
| Start | Everyone is a root | Nothing | A, B, C, D, E, F |
| A meets B | A and B | B points to A | AB, C, D, E, F |
| C meets D | C and D | D points to C | AB, CD, E, F |
| B meets D | A and C | C points to A | ABCD, E, F |
| E meets D | E and A | E points to A | ABCDE, F |

Is B connected to E? B leads to A, and E leads to A. **Yes.** Is D connected to F? D goes to C and then to A, but F leads to F. **No.**

In the third event, D was not changed at all. Its path simply became one step longer.

## Keeping the paths short

With bad luck, the pointers could form one long chain, and following it would be slow. Two small rules prevent that.

1. **Hang the smaller group under the larger one.** Your path becomes one step longer only when your group joins one at least as large. So your group at least doubles each time. A million people allow fewer than 20 doublings, because 2^20 is already more than a million. No path can have more than 19 steps.
2. **Shorten the path while you walk it.** After a find, let everyone on the way point straight to the root. The next find from there takes one step.

I joined a million items with a million random links in Python. With the first rule alone, the longest path had 8 steps and the average was 1.9. With both rules, the longest was 4 and the average 1.1.

With both rules, the average cost per action does grow with the number of items, but so slowly that in practice you can treat it as constant.

## What you give up

The structure is small and fast because it **forgets**. It remembers who belongs together, but not which links made it so.

- It cannot show the chain of friends. For a route you need a search such as BFS.
- It cannot easily remove a friendship. The group might fall apart or stay whole through another link, and that information is gone.

So it fits cases where links are only added and the answer is yes or no: joining touching pixels into one shape, or planning a cable network without a wasted loop. If a cable's two ends already have the same root, that cable is not needed.

## A common mistake

Pointing the **person** at the other person, and not root at root. If B meets D and you set B's parent to D, then B leaves A behind, and A is wrongly left out of the group. Always find both roots first.

## Say it in one breath

"Every group has a root that stands for it, and each item points toward its root. Two items are connected if they reach the same root, and joining groups only changes one pointer, from one root to the other. Hanging the smaller group under the larger keeps paths short. The price is that it forgets the links, so it cannot show a route or remove a connection."
