+++
title = "How can Dijkstra's algorithm be sure of the shortest path without trying every route?"
difficulty = "hard"
important = false
tags = ["graphs", "shortest-path", "heap", "greedy"]
author = "santhosh"

[[points]]
say = "Always take the unfinished node with the smallest known distance, using a priority queue (a min-heap)"
words = ["priority queue|heap", "smallest|closest|nearest|minimum|lowest|least"]

[[points]]
say = "Use that node to improve its neighbours: if going through it is cheaper, update their distance (relaxing)"
words = ["relax|update|improv|lower"]

[[points]]
say = "Its distance is final, because every other route starts from a place that is at least as far, and roads only add"
words = ["only add|never subtract|cannot get cheaper|never become cheaper|never get cheaper|at least as far|already as far|not negative|no negative|non negative"]

[[points]]
say = "A negative edge breaks that promise, so use Bellman-Ford for such graphs"
words = ["bellman"]

[[points]]
say = "With a binary heap the time is O((V + E) log V)"
words = ["log"]

[why]
reason = "The algorithm declares distances final very early, and that looks like a guess until you see the argument behind it."
satisfies = "It shows when a greedy choice, one that is never taken back, can be proved right and when it cannot."
adds = "You can explain why the nearest unfinished town can be trusted, and find the exact step where a negative edge breaks this."
importance = "Breadth-first search only counts edges; without this question, finding the cheapest route in a real map is not covered."
+++

A map app knows the length of every road. Dijkstra's algorithm repeatedly picks one town, declares its distance finished and never looks at it again, although it has not checked all the other routes.

How can it be sure that no cheaper route turns up later, and what kind of road would prove it wrong?

<!-- answer -->

**Short answer:** it always finishes the unfinished town that is **nearest** to the start. Any other route to that town would have to pass through a town that is already at least as far away, and roads only add distance. So nothing cheaper can arrive later. If a road had a **negative** length, it could subtract distance, and the whole argument would fall apart.

## Start from the problem

Breadth-first search finds the route with the fewest roads. But three short roads can be better than one long road, so counting roads is not enough.

The obvious fix is to try every route and keep the cheapest. That is hopeless: with only 20 towns, all joined to each other, there are more than 10,000,000,000,000,000 routes between two of them that visit no town twice.

We need to be sure about a town **without** seeing every route to it. Look at the start. Suppose one road leads to B and costs 4, and another leads to C and costs 1. Can any route reach C for less than 1? Every other route begins with the road to B and has already spent 4. So C is finished, after looking at two roads.

This works only for the nearest town. B is not finished yet, because there may be a cheap road from C to B. But once C is done, we can ask again: which unfinished town is nearest **now**?

## Follow it on a small map

```text
    4       5       3
A ----- B ----- D ----- E
|       |       |
| 1     | 2     | 8
|       |       |
+------ C ------+
```

For every town we keep the best distance found so far. "None" means that no route is known yet.

| Finish | B | C | D | E | Why |
|---|---|---|---|---|---|
| A (0) | 4 | 1 | none | none | Direct roads from A |
| C (1) | 3 | 1 | 9 | none | Through C, B costs 1 + 2 = 3, which beats 4 |
| B (3) | 3 | 1 | 8 | none | Through B, D costs 3 + 5 = 8, which beats 9 |
| D (8) | 3 | 1 | 8 | 11 | E costs 8 + 3 = 11 |
| E (11) | 3 | 1 | 8 | 11 | Nothing left |

Checking whether a road improves a neighbour's distance is called **relaxing** the road.

## Why the nearest one can be trusted

Look at the moment B is finished with 3. Could a cheaper route to B appear later? It would have to leave the finished towns through some other waiting town. The only one is D, at 9. From there, more roads could only add to that. So 3 can never be beaten.

Choosing what looks best now and never taking it back is called a **greedy** method. Greedy methods are often wrong. This one is right because of a single fact: **no road subtracts**.

## Finding the nearest quickly

Looking through all towns for the nearest one at each step is slow on a big map. So the waiting towns go into a **priority queue**, usually a **heap**, which always hands out its smallest entry first.

```python
import heapq

def distances(roads, start):
    best = {start: 0}
    done = set()
    heap = [(0, start)]                       # (distance, town)
    while heap:
        distance, town = heapq.heappop(heap)  # the nearest waiting town
        if town in done:
            continue                          # an older, longer entry
        done.add(town)                        # final from here on
        for neighbour, length in roads[town]:
            new = distance + length
            if neighbour not in done and new < best.get(neighbour, float("inf")):
                best[neighbour] = new         # a cheaper way was found
                heapq.heappush(heap, (new, neighbour))
    return best

roads = {
    "A": [("B", 4), ("C", 1)], "B": [("A", 4), ("C", 2), ("D", 5)],
    "C": [("A", 1), ("B", 2), ("D", 8)], "D": [("B", 5), ("C", 8), ("E", 3)],
    "E": [("D", 3)],
}
print(distances(roads, "A"))   # {'A': 0, 'B': 3, 'C': 1, 'D': 8, 'E': 11}
```

```java
import java.util.*;

class Main {
    record Road(String to, int length) {}
    record Entry(int distance, String town) {}

    static Map<String, Integer> distances(Map<String, List<Road>> roads, String start) {
        Map<String, Integer> best = new TreeMap<>(Map.of(start, 0));
        Set<String> done = new HashSet<>();
        PriorityQueue<Entry> heap = new PriorityQueue<>(Comparator.comparingInt(Entry::distance));
        heap.add(new Entry(0, start));
        while (!heap.isEmpty()) {
            Entry nearest = heap.poll();                      // the nearest waiting town
            if (!done.add(nearest.town())) continue;          // an older, longer entry; if not, final from here on
            for (Road road : roads.get(nearest.town())) {
                int total = nearest.distance() + road.length();
                if (!done.contains(road.to()) && total < best.getOrDefault(road.to(), Integer.MAX_VALUE)) {
                    best.put(road.to(), total);               // a cheaper way was found
                    heap.add(new Entry(total, road.to()));
                }
            }
        }
        return best;
    }

    public static void main(String[] args) {
        Map<String, List<Road>> roads = Map.of(
            "A", List.of(new Road("B", 4), new Road("C", 1)),
            "B", List.of(new Road("A", 4), new Road("C", 2), new Road("D", 5)),
            "C", List.of(new Road("A", 1), new Road("B", 2), new Road("D", 8)),
            "D", List.of(new Road("B", 5), new Road("C", 8), new Road("E", 3)),
            "E", List.of(new Road("D", 3)));
        System.out.println(distances(roads, "A"));   // {A=0, B=3, C=1, D=8, E=11}
    }
}
```

```rust
use std::cmp::Reverse;
use std::collections::{BTreeMap, BinaryHeap, HashSet};

type Roads = BTreeMap<char, Vec<(char, u32)>>;

fn distances(roads: &Roads, start: char) -> BTreeMap<char, u32> {
    let mut best = BTreeMap::from([(start, 0)]);
    let mut done = HashSet::new();
    let mut heap = BinaryHeap::from([Reverse((0, start))]);   // Reverse: the smallest distance comes out first
    while let Some(Reverse((distance, town))) = heap.pop() {  // the nearest waiting town
        if !done.insert(town) {
            continue;                                         // an older, longer entry
        }                                                     // otherwise final from here on
        for &(neighbour, length) in &roads[&town] {
            let new = distance + length;
            if !done.contains(&neighbour) && new < *best.get(&neighbour).unwrap_or(&u32::MAX) {
                best.insert(neighbour, new);                  // a cheaper way was found
                heap.push(Reverse((new, neighbour)));
            }
        }
    }
    best
}

fn main() {
    let roads = Roads::from([
        ('A', vec![('B', 4), ('C', 1)]),
        ('B', vec![('A', 4), ('C', 2), ('D', 5)]),
        ('C', vec![('A', 1), ('B', 2), ('D', 8)]),
        ('D', vec![('B', 5), ('C', 8), ('E', 3)]),
        ('E', vec![('D', 3)]),
    ]);
    println!("{:?}", distances(&roads, 'A'));   // {'A': 0, 'B': 3, 'C': 1, 'D': 8, 'E': 11}
}
```

With V towns and E roads, each road adds at most a few entries, and each heap operation takes about log V steps. The total is O((V + E) log V).

## Break it with one negative edge

A negative length makes no sense for a road, but edges can also stand for money, where one step may earn something. Take one-way edges: A to B costs 2, A to C costs 5, and C to B costs -4.

1. A is finished. B is at 2, C is at 5.
2. B is the nearest, so it is declared final with 2.
3. C is finished with 5. Its edge gives B a cost of 5 - 4 = **1**, but B is already closed.

The answer 2 is wrong. "C is already further away, so it cannot lead to a cheaper B" was the argument, and the -4 made it false.

For such graphs use **Bellman-Ford**. It trusts nobody early: it relaxes every edge again and again, up to V - 1 rounds. That is slower, O(V × E), but it needs no promise about the edges.

## A common wrong answer

"Add 4 to every edge, so that none is negative." Then A to B costs 6, and the route through C costs 9 + 0 = 9. The direct edge now wins, although the route through C was really cheaper. A route with more edges gets the extra 4 more often, so the comparison is no longer fair.

## Say it in one breath

"Dijkstra always finishes the nearest unfinished node, which a priority queue hands out, and uses it to improve its neighbours. That distance is final, because any other route passes through a node that is at least as far, and edges only add. A negative edge breaks this, so there I would use Bellman-Ford. With a heap it takes O((V + E) log V)."
