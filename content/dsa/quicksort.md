+++
title = "Why is quicksort usually fast, and why can already sorted data make it slow?"
difficulty = "medium"
important = false
tags = ["sorting", "divide-and-conquer", "recursion"]
author = "santhosh"

[[points]]
say = "Pick one value, the pivot, and compare every other value with it"
words = ["pivot"]

[[points]]
say = "Partition: smaller values go to one side and the rest to the other, which puts the pivot in its final place"
words = ["smaller|less than|lower|below"]

[[points]]
say = "Values on different sides never need to be compared again, so each side is sorted separately in the same way"
words = ["recurs|each side|both sides|each part|both parts|same way|never compared|separately|two parts"]

[[points]]
say = "Good splits halve the parts, which gives about log n levels and O(n log n) work"
words = ["n log n|nlogn|n logn|nlog n"]

[[points]]
say = "If the pivot is always the smallest or largest value, only one value is removed per pass: O(n²)"
words = ["n²|n 2|n square|quadratic"]

[[points]]
say = "Choosing the pivot at random (or the median of three) makes the worst case very unlikely"
words = ["random|median|shuffl"]

[why]
reason = "It is strange that data which is already in order can be the hardest input for a sorting algorithm."
satisfies = "It shows where divide and conquer gets its speed: from even splits, not from recursion itself."
adds = "You can predict from the choice of pivot whether a run will be fast or slow, and explain why libraries choose it carefully."
importance = "It is the only question here where the same code has two very different costs, depending only on the order of the input."
+++

The simplest version of quicksort chooses the last value of the list and splits the others around it. For 1,000 shuffled numbers it needs about 11,000 comparisons. Give it the same numbers already in order, and it needs 499,500.

Why does the algorithm work at all, and why is the easiest input the worst one?

<!-- answer -->

**Short answer:** quicksort picks one value, the **pivot**, and moves smaller values to its left and the rest to its right. The two sides can then be sorted separately. If the pivot lands near the middle, the parts shrink quickly. In sorted data the last value is the largest, so one side is empty and the other is almost as big as before. Nothing has been divided.

## Start from the problem

The simple way to sort is to compare every value with every other value. For 1,000 values that is 499,500 pairs.

Most of those comparisons are wasted. If 20 is smaller than 50, and 90 is larger than 50, you already know that 20 comes before 90. How can a program use that?

Pick one value, say 50, and compare all the others with it. Put the smaller ones on the left and the larger ones on the right. Now **no value on the left ever needs to be compared with a value on the right**. If 50 is in the middle of 1,000 values, those 999 comparisons have made about 250,000 others unnecessary.

Merge sort divides the work too, but it normally needs a second array to join the pieces. Here there is nothing to join: once both sides are sorted, the whole array is sorted. And the values can be moved by swapping inside the same array.

## Follow one split

Take `[5, 2, 8, 1, 9, 4]`. The last value, 4, is the pivot. Walk through the others and swap each value smaller than 4 into the next place at the front.

| Value looked at | Smaller than 4? | Array after |
|---|---|---|
| 5 | No | `[5, 2, 8, 1, 9, 4]` |
| 2 | Yes, swap with the 5 | `[2, 5, 8, 1, 9, 4]` |
| 8 | No | `[2, 5, 8, 1, 9, 4]` |
| 1 | Yes, swap with the 5 | `[2, 1, 8, 5, 9, 4]` |
| 9 | No | `[2, 1, 8, 5, 9, 4]` |
| End | Swap the pivot with the 8 | `[2, 1, 4, 5, 9, 8]` |

This step is called **partitioning**. The two smaller values are now before 4, and the three larger ones after it. So 4 is at the exact position it has in the sorted array, and it never moves again. Every partition finishes at least one value, which is why the algorithm must end.

```python
def quicksort(a, lo, hi):
    if lo >= hi:
        return                            # zero or one value: already sorted
    pivot, front = a[hi], lo
    for i in range(lo, hi):
        if a[i] < pivot:
            a[front], a[i] = a[i], a[front]   # move the small value to the front
            front += 1
    a[front], a[hi] = a[hi], a[front]     # the pivot goes to its final place
    quicksort(a, lo, front - 1)           # the two sides never meet again
    quicksort(a, front + 1, hi)

numbers = [5, 2, 8, 1, 9, 4]
quicksort(numbers, 0, len(numbers) - 1)
print(numbers)                            # [1, 2, 4, 5, 8, 9]
```

```java
import java.util.Arrays;

class Main {
    static void quicksort(int[] a, int lo, int hi) {
        if (lo >= hi) return;               // zero or one value: already sorted
        int pivot = a[hi], front = lo;
        for (int i = lo; i < hi; i++) {
            if (a[i] < pivot) swap(a, front++, i);   // move the small value to the front
        }
        swap(a, front, hi);                 // the pivot goes to its final place
        quicksort(a, lo, front - 1);        // the two sides never meet again
        quicksort(a, front + 1, hi);
    }

    static void swap(int[] a, int i, int j) {
        int old = a[i];
        a[i] = a[j];
        a[j] = old;
    }

    public static void main(String[] args) {
        int[] numbers = {5, 2, 8, 1, 9, 4};
        quicksort(numbers, 0, numbers.length - 1);
        System.out.println(Arrays.toString(numbers));   // [1, 2, 4, 5, 8, 9]
    }
}
```

```rust
fn quicksort(a: &mut [i32]) {
    if a.len() <= 1 {
        return;                             // zero or one value: already sorted
    }
    let last = a.len() - 1;
    let mut front = 0;
    for i in 0..last {
        if a[i] < a[last] {                 // a[last] is the pivot
            a.swap(front, i);               // move the small value to the front
            front += 1;
        }
    }
    a.swap(front, last);                    // the pivot goes to its final place
    quicksort(&mut a[..front]);             // the two sides never meet again
    quicksort(&mut a[front + 1..]);
}

fn main() {
    let mut numbers = [5, 2, 8, 1, 9, 4];
    quicksort(&mut numbers);
    println!("{numbers:?}");                // [1, 2, 4, 5, 8, 9]
}
```

## Why the pivot decides everything

| Pivot | Parts for 1,000 values | Levels of splitting | Total comparisons |
|---|---|---|---|
| Always near the middle | 1,000, then 500, then 250 and so on | About 10 | Below 10,000: O(n log n) |
| Always the largest | 1,000, then 999, then 998 and so on | About 1,000 | 499,500: O(n²) |

In sorted data the last value is always the largest. Each pass then removes only the pivot, and we are back to comparing every pair.

Splits do not have to be perfect. On shuffled data they are uneven, but good ones are common enough. In 300 test runs with 1,000 shuffled numbers, the average was about 10,900 comparisons.

## The repair

Real data is often sorted or nearly sorted, so "last value" is a bad choice. Two common repairs:

- **Pick the pivot at random.** The worst case is still possible, but no particular order causes it any more.
- **Median of three:** look at the first, middle and last value and use the one in between.

Many **equal** values are a separate problem. If all values are the same, every pivot leaves one side empty. Good versions make a third group for values equal to the pivot.

## What you give up

- The O(n²) worst case becomes rare, but it does not disappear. Merge sort never has it.
- Equal items can change their order, so quicksort is **not stable**. That matters when you sort records by one field and want to keep an earlier order.

## A common wrong answer

"Sorted input is the best case, because there is nothing to do." Quicksort does not notice that the data is sorted. It only sees how evenly its pivot divides the values.

## Say it in one breath

"Quicksort picks a pivot and moves smaller values to one side and the rest to the other, so the two sides can be sorted separately in the same way. Even splits give O(n log n). If the pivot is always the largest value, as with sorted data and the last element, each pass removes only one value and it becomes O(n²). A random pivot makes that very unlikely."
