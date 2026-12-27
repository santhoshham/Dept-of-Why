+++
title = "How can remembering old answers turn a billion function calls into a few hundred?"
difficulty = "medium"
important = true
tags = ["dynamic-programming", "recursion", "complexity"]
author = "santhosh"

[[points]]
say = "Plain recursion solves the same smaller problems again and again"
words = ["again|repeat|same subproblem|same smaller|same question|overlap|many times"]

[[points]]
say = "There are only a few different subproblems, although there are very many calls"
words = ["different|distinct|unique|few"]

[[points]]
say = "Store each answer the first time and look it up afterwards"
words = ["store|save|cache|memo|remember|look up|look it up|table|write down"]

[[points]]
say = "The cost becomes the number of different subproblems times the work for each one"
words = ["times the work|work for each|work per|once each|only once|number of different|number of subproblems|number of distinct"]

[[points]]
say = "It does not help when the subproblems never repeat, as in merge sort"
words = ["merge sort|never repeat|no repeat|do not repeat|don t repeat|no overlap|not overlap|all different"]

[why]
reason = "Dynamic programming is usually taught as a set of tricks for puzzles, which hides the simple waste that it removes."
satisfies = "It covers the exchange of memory for time in algorithms: pay once for an answer, then reuse it."
adds = "You can judge whether storing answers will help a slow recursion, by comparing calls with different inputs."
importance = "Other questions explain how recursion works in memory; only this one explains why it can explode and how to stop that."
+++

A robot stands at one corner of a grid of streets, 16 blocks wide and 16 blocks high. It may only move right or down. How many different routes lead to the opposite corner?

A short recursive function gives the right answer, but it makes 1,202,160,779 calls. Add one line and the function does its work only 288 times. What was the function doing all that time?

<!-- answer -->

**Short answer:** it was answering the same few questions millions of times. There are only 288 different questions in this problem. If each answer is stored the first time and looked up afterwards, the repeated work disappears. This is the idea behind **dynamic programming**.

## Start from the problem

Think backwards from the goal. The last move came either from the crossing above or from the crossing on the left. So:

```text
routes(down, right) = routes(down - 1, right) + routes(down, right - 1)
```

If one of the two numbers is 0, only a straight line is left, so there is 1 route.

This is a good way to think: a big question becomes two smaller ones. But each of those becomes two more, and the calls multiply. A faster computer helps little, because a slightly larger grid eats up the gain. Going from 16 to 17 blocks makes the work almost four times bigger.

So look at what is being asked. Moving down and then right leads to the same crossing as right and then down. Two different paths through the code arrive at the **same question**, and the function does not notice. It starts from zero each time.

## Count the repeats

In a grid of 3 by 3 blocks there are 20 routes, and the plain function makes 39 calls. This table shows how often each question is asked:

| Blocks down | 0 right | 1 right | 2 right | 3 right |
|---|---|---|---|---|
| 0 | never | 6 | 3 | 1 |
| 1 | 6 | 6 | 3 | 1 |
| 2 | 3 | 3 | 2 | 1 |
| 3 | 1 | 1 | 1 | 1 (the original question) |

Only 15 different questions, 39 calls. The gap grows very fast:

| Grid | Different questions | Calls without storing |
|---|---|---|
| 3 × 3 | 15 | 39 |
| 10 × 10 | 120 | 369,511 |
| 16 × 16 | 288 | 1,202,160,779 |

## Remember the answers

```python
from functools import cache

@cache                          # remembers the result for each (down, right)
def routes(down, right):
    if down == 0 or right == 0:
        return 1                # only one straight line is left
    return routes(down - 1, right) + routes(down, right - 1)

print(routes(16, 16))           # 601080390
```

```java
import java.util.*;

class Main {
    record Place(int down, int right) {}

    static final Map<Place, Long> known = new HashMap<>();   // remembers the result for each (down, right)

    static long routes(int down, int right) {
        if (down == 0 || right == 0) return 1;               // only one straight line is left
        Place place = new Place(down, right);
        Long stored = known.get(place);
        if (stored != null) return stored;
        long result = routes(down - 1, right) + routes(down, right - 1);
        known.put(place, result);
        return result;
    }

    public static void main(String[] args) {
        System.out.println(routes(16, 16));                  // 601080390
    }
}
```

```rust
use std::collections::HashMap;

// `known` remembers the result for each (down, right)
fn routes(down: u32, right: u32, known: &mut HashMap<(u32, u32), u64>) -> u64 {
    if down == 0 || right == 0 {
        return 1;                                        // only one straight line is left
    }
    if let Some(&stored) = known.get(&(down, right)) {
        return stored;
    }
    let result = routes(down - 1, right, known) + routes(down, right - 1, known);
    known.insert((down, right), result);
    result
}

fn main() {
    println!("{}", routes(16, 16, &mut HashMap::new()));   // 601080390
}
```

The thinking did not change. Now each question is worked out once, and any later call finds the stored answer. The cost is easy to calculate: **the number of different questions times the work for each one**. Here that is 288 questions with at most one addition each.

Storing answers inside a recursive function is called **memoization**. You can also fill a table with a loop, starting from the smallest questions, so that every answer is ready when it is needed. That avoids deep recursion. Both ways are dynamic programming.

## When it works

1. **The questions repeat.** Merge sort also splits its problem in two, but each half contains different items. No question comes up twice, so storing answers would only waste memory.
2. **The answer depends only on the inputs you store it under.** Suppose the robot may turn only three times. Then the number of routes from a crossing also depends on the turns left and the direction it is facing. Both must become part of the question, so there are more questions to store.

The price is memory: one stored answer for each different question. If there are billions of them, dynamic programming is slow too.

## A common wrong answer

"It is faster because loops are faster than recursion." The version above is still recursive. A loop that recalculates everything would be just as slow. The gain comes from **not repeating work**.

## Say it in one breath

"Plain recursion can solve the same smaller problem again and again. If there are only a few different subproblems, I store each answer the first time and look it up later. The cost becomes the number of different subproblems times the work for each one. It does not help in merge sort, because there the subproblems never repeat."
