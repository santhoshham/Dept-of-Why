+++
title = "Why does BFS find the shortest path when DFS does not?"
difficulty = "easy"
important = true
tags = ["graphs", "trees", "traversal"]
author = "santhosh"

[[points]]
say = "BFS visits the nodes nearest to the start first, level by level"
words = ["level|nearest|nearer|closest|layer|neighbours first|neighbors first|all neighbo|distance order"]

[[points]]
say = "BFS takes the node that has waited longest, using a queue (first in, first out)"
words = ["queue|fifo|first in first out|oldest"]

[[points]]
say = "DFS takes the newest node, using a stack or recursion, so it runs down one path and then backs up"
words = ["stack|recurs|backtrack|back up|backs up|goes back|one path|deep|lifo|newest"]

[[points]]
say = "The first time BFS reaches a node it has used the fewest edges; this holds only when every edge costs the same"
words = ["shortest|fewest", "same|equal|unweighted|weight|cost"]

[[points]]
say = "Both take O(V + E) time: every node and every edge is looked at"
words = ["v e|v plus e|vertices plus edges|nodes plus edges|vertices and edges|nodes and edges|linear|every node and every edge"]

[[points]]
say = "On a graph both must remember the nodes they have seen, or a cycle never ends"
words = ["visited|seen|mark"]

[why]
reason = "BFS and DFS are often learned as two separate recipes, although a single decision separates them."
satisfies = "It shows how the choice of a queue or a stack changes what an algorithm can promise, not only how it is written."
adds = "You can work out the visiting order and the memory use of both searches from one rule, and choose between them."
importance = "Without it, \"BFS gives shortest paths\" is a fact to memorise, and Dijkstra's algorithm has nothing to build on."
+++

A social network wants to show how you are connected to a stranger, through as few friends as possible. Breadth-first search (BFS) and depth-first search (DFS) can both explore the network, and their code can differ by a single line.

Why does only one of them give the chain you want, and what is the other one good for?

<!-- answer -->

**Short answer:** both searches keep a collection of places they have found but not yet visited. **BFS** always takes the one that has waited **longest**, so it finishes everything one step away before it looks two steps away. **DFS** always takes the **newest**, so it runs down one path first and may reach a near place by a long detour.

## Start from the problem

A **graph** is a set of **nodes** (here, people) joined by **edges** (friendships). You can only see the neighbours of the node you are at, so you have to discover the graph step by step.

One node can have many neighbours, but you can visit only one at a time. The others must be written down for later, or parts of the graph are lost. So every search needs a **waiting list**.

Friendships also go round in circles: you know Ana, Ana knows Ben, Ben knows you. Without a record of the nodes already **seen**, the search would go round for ever.

With those two things, any search visits everything that can be reached. Only one choice is left: **which waiting node comes next?** Take the oldest, and the list is a **queue** (first in, first out). Take the newest, and it is a **stack** (last in, first out). That one choice is the whole difference between BFS and DFS.

## One function, two searches

```python
from collections import deque

graph = {0: [1, 2], 1: [0, 3, 4], 2: [0, 4], 3: [1], 4: [1, 2, 5], 5: [4]}

def search(start, oldest_first):
    waiting = deque([(start, 0)])        # (node, edges used to get here)
    seen = {}
    while waiting:
        # the only difference: take from the front or from the back
        node, steps = waiting.popleft() if oldest_first else waiting.pop()
        if node in seen:
            continue                     # an old note about a finished node
        seen[node] = steps
        for neighbour in graph[node]:
            if neighbour not in seen:
                waiting.append((neighbour, steps + 1))
    return seen

print(search(0, True))    # BFS {0: 0, 1: 1, 2: 1, 3: 2, 4: 2, 5: 3}
print(search(0, False))   # DFS {0: 0, 2: 1, 4: 2, 5: 3, 1: 3, 3: 4}
```

```java
import java.util.*;

class Main {
    record Note(int node, int steps) {}                   // steps: edges used to get here

    static final int[][] GRAPH = {{1, 2}, {0, 3, 4}, {0, 4}, {1}, {1, 2, 5}, {4}};

    static Map<Integer, Integer> search(int start, boolean oldestFirst) {
        Deque<Note> waiting = new ArrayDeque<>(List.of(new Note(start, 0)));
        Map<Integer, Integer> seen = new LinkedHashMap<>();   // keeps the order of the visits
        while (!waiting.isEmpty()) {
            // the only difference: take from the front or from the back
            Note note = oldestFirst ? waiting.pollFirst() : waiting.pollLast();
            if (seen.containsKey(note.node())) continue;      // an old note about a finished node
            seen.put(note.node(), note.steps());
            for (int neighbour : GRAPH[note.node()]) {
                if (!seen.containsKey(neighbour)) {
                    waiting.addLast(new Note(neighbour, note.steps() + 1));
                }
            }
        }
        return seen;
    }

    public static void main(String[] args) {
        System.out.println(search(0, true));    // BFS {0=0, 1=1, 2=1, 3=2, 4=2, 5=3}
        System.out.println(search(0, false));   // DFS {0=0, 2=1, 4=2, 5=3, 1=3, 3=4}
    }
}
```

```rust
use std::collections::VecDeque;

fn search(graph: &[Vec<usize>], start: usize, oldest_first: bool) -> Vec<(usize, u32)> {
    let mut waiting = VecDeque::from([(start, 0)]);      // (node, edges used to get here)
    let mut seen = vec![false; graph.len()];
    let mut visits = Vec::new();
    // the only difference: take from the front or from the back
    while let Some((node, steps)) = if oldest_first { waiting.pop_front() } else { waiting.pop_back() } {
        if seen[node] {
            continue;                                    // an old note about a finished node
        }
        seen[node] = true;
        visits.push((node, steps));
        for &neighbour in &graph[node] {
            if !seen[neighbour] {
                waiting.push_back((neighbour, steps + 1));
            }
        }
    }
    visits
}

fn main() {
    let graph = [vec![1, 2], vec![0, 3, 4], vec![0, 4], vec![1], vec![1, 2, 5], vec![4]];
    println!("{:?}", search(&graph, 0, true));    // BFS [(0, 0), (1, 1), (2, 1), (3, 2), (4, 2), (5, 3)]
    println!("{:?}", search(&graph, 0, false));   // DFS [(0, 0), (2, 1), (4, 2), (5, 3), (1, 3), (3, 4)]
}
```

This is the graph:

```text
0 --- 1 --- 3
|     |
2 --- 4 --- 5
```

Node 1 is joined directly to node 0. BFS reaches it in 1 step. DFS needs 3. Why?

## Follow the waiting list

`1:1` means "node 1, reached with 1 edge".

| Step | BFS visits | BFS queue (front on the left) | DFS visits | DFS stack (top on the right) |
|---|---|---|---|---|
| 1 | 0 | 1:1, 2:1 | 0 | 1:1, 2:1 |
| 2 | 1 | 2:1, 3:2, 4:2 | 2 | 1:1, 4:2 |
| 3 | 2 | 3:2, 4:2, 4:2 | 4 | 1:1, 1:3, 5:3 |
| 4 | 3 | 4:2, 4:2 | 5 | 1:1, 1:3 |
| 5 | 4 | 4:2, 5:3 | 1 (with 3 edges) | 1:1, 3:4 |
| 6 | 5 | empty | 3 | 1:1 (skipped, already seen) |

Look at the DFS stack. The good note `1:1` was there from the beginning, but newer notes kept landing on top of it. When it finally came out, node 1 had already been reached the long way round.

In the BFS queue that cannot happen. Nodes found from distance 1 are at distance 2, and they join **behind** everything at distance 1. So the queue is always in order of distance. The first time BFS reaches a node, it has used the fewest edges possible.

## So what is DFS good for?

**Time is the same.** Each node is visited once, and its edges are looked at once from each end. With V nodes and E edges that is O(V + E) for both.

**Memory is not.** BFS holds a whole level at once. In a tree where every node has 10 children, the level six steps down has 1,000,000 nodes. DFS only holds its current path and the untried neighbours beside it, here about 60 nodes at most.

DFS also knows the path it is on, which helps to find cycles, to order tasks that depend on each other, or to try all ways through a puzzle. It is usually written with recursion, where the call stack is the stack. A very deep graph can then overflow it.

## Common mistakes

- **Forgetting the record of seen nodes.** It works on a tree and never ends on a graph with a cycle.
- **Using BFS when edges have different costs.** Fewest roads is not the same as fewest kilometres. That needs Dijkstra's algorithm.

## Say it in one breath

"Both keep a list of waiting nodes. BFS uses a queue, so it goes level by level, and the first time it reaches a node it has used the fewest edges, as long as all edges cost the same. DFS uses a stack, so it runs down one path and can reach a near node the long way. Both take O(V + E) and must remember seen nodes."
