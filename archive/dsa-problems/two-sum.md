+++
title = "Two Sum: find two numbers that add up to a target"
difficulty = "easy"
tags = ["arrays", "hashing"]
author = "santhosh"

[[points]]
say = "Keep a hash map of the numbers already seen, from value to index"
words = ["hash|map|dictionary|dict"]

[[points]]
say = "For each number, look in the map for target minus that number, the only value that completes the pair"
words = ["minus|complement|target x|target nums|difference|partner|subtract|remaining|other number|needed"]

[[points]]
say = "If it is not there yet, store the current number with its index and move on"
words = ["stor|insert|put|remember|record|add it|add the|add this|add that|add each|add num"]

[[points]]
say = "That is one pass over the array, so O(n) time"
words = ["one pass|single pass|once|o n|linear|order n"]

[[points]]
say = "The map costs O(n) extra space: it uses more memory to save time"
words = ["space|memory"]

[[points]]
say = "Brute force checks every pair with two nested loops, which is O(n²)"
words = ["n²|n 2|n square|quadratic|brute|every pair|all pairs|each pair|nested|two loops"]
+++

Given an array of integers `nums` and an integer `target`, return the indices of the two numbers that add up to `target`. Exactly one answer exists, and you may not use the same element twice.

Example: `nums = [2, 7, 11, 15]`, `target = 9` gives `[0, 1]`.

<!-- answer -->

**Short answer:** go through the array once and keep a hash map of the numbers already seen, from value to index. For each number `x`, the only number that can complete the pair is `target - x`. If that number is already in the map, return the two indices. This takes O(n) time and O(n) extra space, where n is the length of the array.

## Start with brute force

Check every pair with two nested loops: for each index `i`, try every later index `j`, and test whether `nums[i] + nums[j]` equals `target`. This is correct and uses O(1) extra space, but it is slow. There are n(n - 1)/2 pairs, so the time is O(n²). For 1,000 numbers that is 499,500 pairs.

The slow part is the inner loop. For each number it searches the rest of the array for a partner. A hash map can answer "have I seen this value, and at which index?" in O(1) on average, so it can replace that search.

## One pass with a hash map

```java
int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();   // value -> index where it was seen
    for (int i = 0; i < nums.length; i++) {
        Integer j = seen.get(target - nums[i]);     // was the partner seen earlier?
        if (j != null) return new int[] { j, i };   // yes: j is the earlier index
        seen.put(nums[i], i);                       // no: remember this number for later
    }
    return new int[0];                              // no pair (the problem says this cannot happen)
}
```

## Dry run

Take `nums = [11, 2, 15, 7]` and `target = 9`. The map is written as value → index.

| `i` | `nums[i]` | Partner needed (9 minus `nums[i]`) | Map before this step | Is the partner in the map? | Action |
|---|---|---|---|---|---|
| 0 | 11 | -2 | Empty | No | Store 11 → 0 |
| 1 | 2 | 7 | 11 → 0 | No | Store 2 → 1 |
| 2 | 15 | -6 | 11 → 0, 2 → 1 | No | Store 15 → 2 |
| 3 | 7 | 2 | 11 → 0, 2 → 1, 15 → 2 | Yes, at index 1 | Return `[1, 3]` |

When the loop was at 2, its partner 7 had not been seen yet, so nothing was found. That is fine. When the loop reaches 7 later, 2 is waiting in the map. Whichever number of the pair comes second finds the one that came first.

## Complexity

- **Time: O(n).** One pass over the array, with one lookup and at most one insert for each element. Each of those is O(1) on average.
- **Space: O(n).** The map can hold almost every number before the pair is found.

Compared with brute force, this uses more memory to save time.

## Why look up before inserting

The order of the two steps matters. Because the lookup comes first, the map holds only **earlier** elements, so a number can never be paired with itself.

- For `[3, 2, 4]` and target 6, storing first would be a bug: the code would store 3, look up 6 - 3 = 3, find itself, and return `[0, 0]`. The right answer is `[1, 2]`.
- For `[3, 3]` and target 6, the second 3 finds the first 3 in the map and returns `[0, 1]`. Duplicates work.

## Follow-up: the array is already sorted

Then no map is needed. Use two pointers, `left` at the first index and `right` at the last, and add the two values:

- The sum equals the target: return the two indices.
- The sum is too small: move `left` one step right, to a larger value.
- The sum is too large: move `right` one step left, to a smaller value.

For `[2, 7, 11, 15]` and target 9: 2 + 15 = 17 is too large, so `right` moves to 11. 2 + 11 = 13 is too large, so `right` moves to 7. 2 + 7 = 9, so the answer is `[0, 1]`.

This takes O(n) time, because each step moves one pointer and they can make at most n - 1 moves in total. It uses O(1) extra space.

Do not sort an unsorted array in order to use this. Sorting costs O(n log n) and moves the values, so the original indices that the question asks for are lost.

## Say it in one breath

"For each number I check whether target minus that number is already in a hash map of the values I have seen. If it is, I have the pair. If not, I store the number with its index. That is one pass, so O(n) time and O(n) space, where checking every pair would be O(n²)."
