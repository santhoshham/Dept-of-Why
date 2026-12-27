+++
title = "How do you find the kth largest element in an array?"
difficulty = "medium"
important = false
tags = ["heap", "quickselect", "arrays"]
author = "santhosh"

[[points]]
say = "Sorting the whole array works, but costs O(n log n)"
words = ["n log n|nlogn|n logn|nlog n"]

[[points]]
say = "A min-heap that keeps only the k largest values has the kth largest on top"
words = ["heap|priority queue|priorityqueue"]

[[points]]
say = "The heap takes O(n log k) time and O(k) space"
words = ["log k|logk"]

[[points]]
say = "Quickselect partitions around a pivot like quicksort, but continues into one side only"
words = ["quickselect|quick select|partition|pivot"]

[[points]]
say = "Quickselect is O(n) on average"
words = ["average|expected|linear|o n time|o n on|o n in"]

[[points]]
say = "Its worst case is O(n²), which picking the pivot at random makes very unlikely"
words = ["worst|n²|n 2|n square|quadratic"]
+++

Given an unsorted array of integers and a number k, return the kth largest element.

For `[3, 2, 1, 5, 6, 4]` and k = 2 the answer is 5. Can you do better than sorting the whole array?

<!-- answer -->

**Short answer:** the kth largest element is the one at index `n - k` once the array is sorted in increasing order, where n is the length of the array. Sorting finds it in O(n log n), but it does more work than needed. A **min-heap that keeps only the k largest values** takes O(n log k), and **quickselect** takes O(n) on average.

For the example, the sorted array is `[1, 2, 3, 4, 5, 6]`. With k = 2 the index is 6 - 2 = 4, and the value there is 5.

| Approach | Time | Extra space | Good when |
|---|---|---|---|
| Sort, then read index `n - k` | O(n log n) | Depends on the sorting algorithm | Short code matters more than speed |
| Min-heap of size k | O(n log k) | O(k) | k is small, or the numbers arrive one at a time |
| Quickselect | O(n) on average, O(n²) in the worst case | O(1) | The whole array is in memory and may be reordered |

## Min-heap of size k

A **min-heap** is a collection that always keeps its smallest value on top. Reading the top is O(1). Adding a value, or removing the top, costs O(log s) for a heap that holds s values. In Java, `PriorityQueue` is a min-heap by default.

The idea is to keep only the k largest values seen so far. Whenever the heap holds more than k values, remove the smallest. At the end the heap holds the k largest values of the whole array, and the smallest of those is the kth largest.

```java
int findKthLargest(int[] nums, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>();   // min-heap: smallest value on top
    for (int num : nums) {
        heap.offer(num);                    // add the new value
        if (heap.size() > k) heap.poll();   // more than k values: remove the smallest
    }
    return heap.peek();                     // the smallest of the k largest values
}
```

Dry run on `[3, 2, 1, 5, 6, 4]` with k = 2. Heap contents are listed smallest first.

| Value read | Heap after adding it | More than 2 values? | Heap at the end of the step |
|---|---|---|---|
| 3 | 3 | No | 3 |
| 2 | 2, 3 | No | 2, 3 |
| 1 | 1, 2, 3 | Yes, remove 1 | 2, 3 |
| 5 | 2, 3, 5 | Yes, remove 2 | 3, 5 |
| 6 | 3, 5, 6 | Yes, remove 3 | 5, 6 |
| 4 | 4, 5, 6 | Yes, remove 4 | 5, 6 |

The heap ends with 5 and 6, the two largest values. The top is 5, which is the answer. It is a **min**-heap, although we want a large value, because the value to throw away is always the smallest one kept.

**Cost:** each of the n values is added once and removed at most once. The heap never holds more than k + 1 values, so each of those operations costs O(log k). That gives O(n log k) time and O(k) space.

## Quickselect

Quickselect uses the **partition** step of quicksort. Partition picks one value, called the **pivot**, and rearranges a range of the array so that smaller values are to the left of the pivot and the other values are to its right. The pivot is then at the index it would have in the sorted array.

Call that index `p`, and compare it with the target index `n - k`:

- `p` equals the target: the pivot is the answer.
- `p` is smaller: the answer is to the right of the pivot. Repeat on that part only.
- `p` is larger: the answer is to the left of the pivot. Repeat on that part only.

Quicksort would go on to sort both parts. Quickselect drops the part that cannot hold the answer, and that is why it is faster.

Dry run on `[3, 2, 1, 5, 6, 4]` with k = 2, so the target index is 4. To keep the example simple, the pivot is the last value of the range.

| Round | Range searched | Pivot | Array after partition | Pivot index `p` | Decision |
|---|---|---|---|---|---|
| 1 | Indexes 0 to 5 | 4 | `[3, 2, 1, 4, 6, 5]` | 3 | `p` is 3, less than the target index 4, so search to the right: indexes 4 to 5 |
| 2 | Indexes 4 to 5 | 5 | `[3, 2, 1, 4, 5, 6]` | 4 | `p` is 4, the target index, so return the pivot: 5 |

```java
int findKthLargest(int[] nums, int k) {
    int target = nums.length - k;                   // index of the answer in sorted order
    int lo = 0, hi = nums.length - 1;               // the range that still holds the answer
    Random random = new Random();
    while (true) {
        int r = lo + random.nextInt(hi - lo + 1);   // pick a random index in the range
        swap(nums, r, hi);                          // move that value to the end as the pivot
        int p = partition(nums, lo, hi);            // the pivot is now at its sorted index p
        if (p == target) return nums[p];
        if (p < target) lo = p + 1;                 // the answer is to the right of the pivot
        else hi = p - 1;                            // the answer is to the left of the pivot
    }
}

int partition(int[] a, int lo, int hi) {
    int pivot = a[hi];
    int i = lo;                                     // next slot for a value smaller than the pivot
    for (int j = lo; j < hi; j++) {
        if (a[j] < pivot) {
            swap(a, i, j);                          // move the smaller value to the front part
            i++;
        }
    }
    swap(a, i, hi);                                 // put the pivot just after the smaller values
    return i;
}

void swap(int[] a, int x, int y) { int t = a[x]; a[x] = a[y]; a[y] = t; }
```

**Why O(n) on average:** the first partition looks at all n values, and each later round looks only at the part that is left. If that part halved every round, the work would be n + n/2 + n/4 and so on, which is less than 2n. A random pivot does not split so evenly, but on average it still drops a fixed share of the range each round, so the total stays a small multiple of n.

**Why O(n²) in the worst case:** if every pivot is the smallest or the largest value in its range, each round removes only one value, and the work is n + (n - 1) + (n - 2) and so on. Picking the pivot at random makes this very unlikely, whatever order the input is in. One case stays slow with this partition: an array where most values are equal. A three-way partition, which groups the values equal to the pivot, fixes that.

**Space:** O(1). It is a loop with a few variables, and it rearranges the array in place.

## Worth saying in an interview

- Both versions assume k is between 1 and n. Ask what to return if it is not.
- The heap works on a **stream**, where numbers keep arriving and cannot all be stored, because it keeps only k values. Quickselect needs the whole array and reorders it.
- Duplicates count separately. In `[5, 5, 4]` the 2nd largest is 5, not 4.
- When k is close to n, keep the n - k + 1 smallest values in a max-heap. Its top is the same answer, and the heap is much smaller.
- A pivot rule called **median of medians** makes quickselect O(n) even in the worst case, but it is slower in practice and rarely used.

## Say it in one breath

"Sorting gives the answer in O(n log n). A min-heap that keeps only the k largest values does it in O(n log k) and also works on a stream. Quickselect partitions like quicksort but continues into one side only, so it is O(n) on average and O(n²) in the worst case."
