+++
title = "What is dynamic programming, and how do you find the longest increasing subsequence?"
difficulty = "hard"
important = true
tags = ["dynamic-programming", "arrays", "binary-search"]
author = "santhosh"

[[points]]
say = "Dynamic programming solves each smaller subproblem once, stores the answer and reuses it"
words = ["store|save|cache|memo|remember|reuse|table"]

[[points]]
say = "dp[i] is the length of the longest increasing subsequence that ends at index i"
words = ["ends at|ending at|end at|ends with|ending with|ends in|ending in"]

[[points]]
say = "dp[i] is one more than the best dp[j] among earlier, smaller elements"
words = ["earlier|previous|to the left|to its left"]

[[points]]
say = "The answer is the largest dp value, and filling the table takes O(n²) time"
words = ["n²|n 2|n squared|quadratic"]

[[points]]
say = "Keeping the smallest tail for each length and using binary search gives O(n log n)"
words = ["log|binary search"]
+++

Given the array `[10, 2, 3, 8, 5, 6, 1]`, find the length of the longest strictly increasing subsequence: numbers picked from left to right, not necessarily next to each other, each one bigger than the one picked before it.

Explain what dynamic programming is, use it to solve this problem, and say how long your solution takes. Is there a faster way?

<!-- answer -->

**Short answer:** **dynamic programming** (DP) solves a big problem by solving smaller versions of it, storing each answer, and reusing the stored answers so that nothing is computed twice. For this problem, let `dp[i]` be the length of the longest increasing subsequence that **ends at** position `i`. Each `dp[i]` is one more than the best `dp[j]` among the earlier, smaller numbers, and the answer is the largest `dp` value: 4 here, for 2, 3, 5, 6. This takes O(n²) time. A second method with binary search takes O(n log n).

## Two words first

- **Subsequence**: some of the elements, kept in their original order. They do not have to be next to each other. `2, 5, 6` is a subsequence of the array. A **subarray** is different: its elements must be next to each other.
- **Subproblem**: a smaller version of the same problem, such as the same question for a shorter part of the array.

## Why the simple ways fail

- **Try every subsequence.** Each number is either in or out, so n numbers give 2 to the power n subsequences. That is 128 for our 7 numbers, and more than a million billion for 50 numbers.
- **Be greedy: keep taking the next bigger number.** Start at 2 and you get 2, 3, 8. Then you are stuck, because nothing after 8 is bigger, so the length is 3. Taking 8 looked good, but it blocked 5 and 6. The right choice depends on what comes later, so one fixed rule is not enough.

## When dynamic programming works

A problem suits DP when it has two properties:

1. **Optimal substructure**: the best answer to the big problem is built from the best answers to subproblems. Here, the longest subsequence ending at 6 is the longest one ending at some earlier, smaller number, with 6 added at the end.
2. **Overlapping subproblems**: the same subproblems are needed again and again. "The longest ending at 3" is needed for 8, for 5 and for 6. A plain recursive function works it out again each time. For our 7 numbers it makes 21 calls to produce 7 different answers. For a sorted array of 30 numbers it makes more than a billion calls, and DP stores 30 values.

## Choose what `dp[i]` means

This is the main step in every DP problem. Here:

`dp[i]` = the length of the longest increasing subsequence that ends exactly at `nums[i]`.

Why "ends at `i`", and not "the longest within the first `i` numbers"? To add a new number to a subsequence, you must know its last number. "Ends at `i`" tells you: the last number is `nums[i]`.

The rule for filling the table: `dp[i]` is 1 plus the largest `dp[j]` over every earlier position `j` with `nums[j] < nums[i]`. If there is no such `j`, `dp[i]` is 1, the number on its own.

## Fill the table

| `i` | `nums[i]` | Earlier smaller numbers, with their `dp` | `dp[i]` | One subsequence of that length |
|---|---|---|---|---|
| 0 | 10 | None | 1 | 10 |
| 1 | 2 | None | 1 | 2 |
| 2 | 3 | 2 (dp 1) | 2 | 2, 3 |
| 3 | 8 | 2 (dp 1), 3 (dp 2) | 3 | 2, 3, 8 |
| 4 | 5 | 2 (dp 1), 3 (dp 2) | 3 | 2, 3, 5 |
| 5 | 6 | 2 (dp 1), 3 (dp 2), 5 (dp 3) | 4 | 2, 3, 5, 6 |
| 6 | 1 | None | 1 | 1 |

The answer is the largest value in the `dp[i]` column, which is 4. It is not the last value, which is 1: the best subsequence can end anywhere.

## The code

```java
int lengthOfLIS(int[] nums) {
    int n = nums.length;
    int[] dp = new int[n];                 // dp[i]: longest increasing subsequence that ENDS at nums[i]
    int best = 0;
    for (int i = 0; i < n; i++) {
        dp[i] = 1;                         // nums[i] on its own
        for (int j = 0; j < i; j++) {      // every earlier position
            if (nums[j] < nums[i]) {       // nums[i] can come after nums[j]
                dp[i] = Math.max(dp[i], dp[j] + 1);
            }
        }
        best = Math.max(best, dp[i]);      // the answer can end anywhere
    }
    return best;
}
```

There are two loops, one inside the other, so the time is **O(n²)**. The table takes O(n) memory.

This code fills the table from left to right, which is called **bottom-up** DP, or tabulation. The other style is **top-down** DP, or memoisation: write the recursive function and store each result the first time it is computed. Both do the same work.

## The O(n log n) method

Keep an array `tails`, where `tails[k]` is the smallest number that can end an increasing subsequence of length `k + 1`. A smaller ending is better, because more numbers can follow it. For each number `x`, use binary search to find the first tail that is `x` or more. Replace it with `x`. If there is none, add `x` at the end.

```text
x = 10   tails = [10]            added at the end
x = 2    tails = [2]             replaces 10
x = 3    tails = [2, 3]          added at the end
x = 8    tails = [2, 3, 8]       added at the end
x = 5    tails = [2, 3, 5]       replaces 8
x = 6    tails = [2, 3, 5, 6]    added at the end
x = 1    tails = [1, 3, 5, 6]    replaces 2
```

The answer is the length of `tails`, which is 4. `tails` is always sorted, and that is why binary search works on it. There are n numbers and each search takes O(log n), so the total is **O(n log n)**.

```java
int lengthOfLISFast(int[] nums) {
    int[] tails = new int[nums.length];    // tails[k]: smallest end of an increasing subsequence of length k + 1
    int size = 0;                          // how many entries of tails are in use
    for (int x : nums) {
        int lo = 0, hi = size;             // binary search for the first tail that is >= x
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (tails[mid] < x) lo = mid + 1;
            else hi = mid;
        }
        tails[lo] = x;                     // replace that tail, or add at the end when lo == size
        if (lo == size) size++;
    }
    return size;
}
```

## Common mistakes

- **Returning `dp[n - 1]`.** In the example that is 1, and the answer is 4. Take the largest value in the table.
- **Reading `tails` as the subsequence.** The final `tails` is 1, 3, 5, 6, but 1 is the last number of the array, so that is not a real subsequence. Only the length of `tails` has a meaning. To print a real one, use the O(n²) table and store for each `i` the `j` that gave its best value, then walk back from the largest `dp`.
- **Mixing up `<` and `<=`.** "Strictly increasing" needs `<`. If equal numbers are allowed, use `<=` in the first method. In the second, search for the first tail that is greater than `x`.

## Say it in one breath

"Dynamic programming solves each smaller subproblem once, stores the answer and reuses it. For the longest increasing subsequence, dp[i] is the length of the longest one that ends at index i: one plus the best dp[j] over earlier, smaller elements, and the answer is the largest dp value, in O(n²) time. Keeping the smallest tail for each length and using binary search brings it down to O(n log n)."
