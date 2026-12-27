+++
title = "Why are graphs usually stored as lists of neighbours and not as a table?"
difficulty = "easy"
important = false
tags = ["graphs", "memory", "complexity"]
author = "santhosh"

[[points]]
say = "A table (adjacency matrix) needs a cell for every possible pair, so it takes n × n space"
words = ["every pair|every possible|each pair|all pairs|n²|n 2|n squared|n n|n times n|quadratic|matrix"]

[[points]]
say = "Most real graphs are sparse: almost all pairs are not connected, so nearly every cell says no"
words = ["sparse|not connected|empty|zeros|almost all|nearly all|most cells|says no|say no"]

[[points]]
say = "Lists store only the connections that exist, so space is about V + E"
words = ["only the connections|only the edges|only real|that exist|only existing|v e|v plus e|nodes plus edges"]

[[points]]
say = "Finding all neighbours means reading one short list and not a whole row"
words = ["neighbours|neighbors", "short|row|directly|only its"]

[[points]]
say = "The table wins for small or dense graphs and for instant checks of one pair"
words = ["dense|small graph|small or", "one step|instant|o 1|constant|one pair|single pair"]

[why]
reason = "A table is the natural first idea for storing connections, and it fails badly at a size that is easy to calculate."
satisfies = "It shows that a representation should match the data: how many connections there are, and what you ask about them."
adds = "You can estimate the memory of both layouts for a real graph and choose one with numbers instead of habit."
importance = "Both graph search questions begin with a neighbour list as given; without this one, nobody explains why."
+++

A social network has 1,000,000 people. You need to store who is friends with whom.

A table with one row and one column per person looks perfect: put a 1 where two people are friends and a 0 where they are not. Why does almost nobody store it that way?

<!-- answer -->

**Short answer:** the table needs a cell for every **possible** friendship, and almost none of them exist. With 1,000,000 people that is a trillion cells, nearly all of them 0. A list of neighbours stores only the friendships that are **real**, and it also answers the most common question, "who are this person's friends?", without reading all the zeros.

## Start from the problem

A **graph** is a set of things, called **nodes**, and the connections between them, called **edges**. Memory is just a long row of bytes, so we have to choose how to write the connections down.

- **One long list of pairs:** "Ana and Ben", "Ben and Cem" and so on. It is small, but to find Ana's friends you must read the whole list.
- **A table**, called an **adjacency matrix.** To check Ana and Ben, go straight to one cell. But the size is decided by the number of people, not by the number of friendships. Twice the people means four times the table, even if nobody makes a new friend.

The pairs waste time and the table wastes space. Can we keep the pairs, but be able to go straight to Ana's? Yes: group them by person. Each person gets a short list of their own friends. That is an **adjacency list**.

## The same graph in both forms

```text
0 --- 1
|     |
2     3 --- 4
```

| Node | 0 | 1 | 2 | 3 | 4 | Neighbour list |
|---|---|---|---|---|---|---|
| 0 | 0 | 1 | 1 | 0 | 0 | 1, 2 |
| 1 | 1 | 0 | 0 | 1 | 0 | 0, 3 |
| 2 | 1 | 0 | 0 | 0 | 0 | 0 |
| 3 | 0 | 1 | 0 | 0 | 1 | 1, 4 |
| 4 | 0 | 0 | 0 | 1 | 0 | 3 |

The table has 25 cells and only 8 of them are 1. The lists hold exactly those 8 entries: each of the 4 edges appears twice, once from each end. Even in this tiny graph, most of the table says "no".

## Now with a million people

Say each person has 200 friends on average, and a person's number takes 4 bytes.

| Layout | Calculation | Memory |
|---|---|---|
| Table, one byte per cell | 1,000,000 × 1,000,000 | 1 TB |
| Table, one bit per cell | the same, divided by 8 | 125 GB |
| Neighbour lists | 1,000,000 × 200 × 4 bytes | 800 MB, plus a few MB to find each list |

A graph like this, where only a tiny part of the possible connections exists, is called **sparse**. Road maps, web links and friendships are all sparse. A crossing has three or four roads, however big the country is.

## It is about time as well

Most graph algorithms keep asking the same thing: "what are the neighbours of this node?" With lists you read 200 entries. With the table you read a whole row, a million cells, to find 200 ones.

A search through the whole graph asks this once for every node. With V nodes and E edges, that is O(V + E) with lists and O(V²) with the table.

## When the table wins

- **The graph is dense**, meaning most pairs are connected. Then there is little waste, and one bit per pair is smaller than a 4-byte entry. Under the numbers above, a table of bits becomes smaller once a node is connected to more than about 1 in 32 of all the others.
- **You mostly ask about one pair.** "Are these two connected?" is one step in a table. In a list you may have to scan the entries, unless they are sorted or kept in a hash set.
- **The graph is small.** For 100 nodes, a table of bytes is only 10,000 bytes, and it is very simple.

Lists also have a hidden price: the edges of an undirected graph are stored twice, and both copies must be updated together.

## A common mistake

Choosing by the number of nodes alone. What matters is how many of the possible connections **exist**, and which question you ask most often.

## Say it in one breath

"A table needs a cell for every possible pair, so it takes n squared space, and most real graphs are sparse, so nearly every cell is empty. Neighbour lists store only the edges that exist, and finding a node's neighbours means reading one short list and not a whole row. I would use a table for a small or dense graph, or when I must check one pair in constant time."
