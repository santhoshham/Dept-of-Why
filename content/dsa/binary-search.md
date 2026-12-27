+++
title = "How can binary search find one item among a million in 20 steps, and why must the data be sorted?"
difficulty = "easy"
important = true
tags = ["binary-search", "arrays", "searching"]
author = "santhosh"

[[points]]
say = "Look at the middle item and compare it with the target"
words = ["mid|centre|center"]

[[points]]
say = "In sorted data one comparison tells you about a whole half, not only about one item"
words = ["whole half|every item|every value|everything|all the|all items|smaller too|larger too|entire half"]

[[points]]
say = "So half of what is left can be thrown away at every step"
words = ["half|halv|discard|throw|eliminat|rule out"]

[[points]]
say = "Halving gives O(log n) steps: doubling the data adds only one step"
words = ["log|one more step|one extra step"]

[[points]]
say = "The target must stay inside the range and the range must shrink every time, so always move past the middle"
words = ["past mid|past the middle|mid 1|mid plus 1|mid minus 1|off by one|infinite|never ends|never end|shrink|inside the range"]

[why]
reason = "Most people can recite \"halve it every time\" but not say what gives them the right to ignore half of the data."
satisfies = "It shows order as stored knowledge: work done once in sorting makes every later question cheaper."
adds = "You can derive the correct loop from one promise instead of memorising it, and see why each usual bug breaks it."
importance = "Search trees, database indexes and `git bisect` all use this halving, so it has to be understood once, here."
+++

A dictionary holds a million words in alphabetical order. Checking them one by one could take a million steps. Binary search needs at most 20.

It never looks at most of the words. How can it be sure that yours is not among them, and what goes wrong if the list is not in order?

<!-- answer -->

**Short answer:** because the data is sorted, one comparison tells you about many items. If the middle item is smaller than your target, then everything before it is smaller too, and that whole half can be thrown away. A million items can be halved only about 20 times before one is left. Without order, a comparison tells you about one item only, and nothing may be skipped.

## Start from the problem

Take an unsorted list. You look at one item and it is not yours. What did you learn about the others? Nothing. So you must look at all of them, and no clever trick can help.

To go faster, one look has to rule out **many** items. Sorting makes that possible: an item's position now says something about its neighbours. If the item at position 500 is too small, positions 0 to 499 are too small as well.

Which item should you look at? Near the start, you learn a lot only if you are lucky. Say you look at the item one tenth of the way in. If the target is after it, nine tenths are left. You cannot know which side it will be on, so choose the place where the **worse** result is as good as possible. That is the middle: half is ruled out, whatever the answer.

## Follow a search

Look for 9. `lo` and `hi` are the first and last index where it could still be.

```text
index:  0  1  2  3  4  5  6
value:  1  3  5  7  9 11 13
```

| Step | `lo` | `hi` | Middle index | Value there | What we learn |
|---|---|---|---|---|---|
| 1 | 0 | 6 | 3 | 7 | Too small, so indexes 0 to 3 are out |
| 2 | 4 | 6 | 5 | 11 | Too large, so indexes 5 and 6 are out |
| 3 | 4 | 4 | 4 | 9 | Found |

Only three of the seven values were read.

## The same search without order

Swap the 3 and the 11, so the values are `1 11 5 7 9 3 13`, and look for 3. The middle value is 7, which is larger than 3, so the search goes left. It finds 11, then 1, and reports "not here". But 3 is at index 5.

There is no error message. The search threw away a half it knew nothing about.

## Build the loop from one promise

The whole algorithm keeps one promise: **if the target is in the list, it is between `lo` and `hi`.**

```python
def find(values, target):
    lo, hi = 0, len(values) - 1        # the promise holds: this is the whole list
    while lo <= hi:                    # at least one candidate is left
        mid = lo + (hi - lo) // 2
        if values[mid] == target:
            return mid
        if values[mid] < target:
            lo = mid + 1               # mid and everything before it are too small
        else:
            hi = mid - 1               # mid and everything after it are too large
    return -1                          # no candidates left

print(find([1, 3, 5, 7, 9, 11, 13], 9))   # 4
print(find([1, 11, 5, 7, 9, 3, 13], 3))   # -1, although 3 is there
```

```java
class Main {
    static int find(int[] values, int target) {
        int lo = 0, hi = values.length - 1;    // the promise holds: this is the whole array
        while (lo <= hi) {                     // at least one candidate is left
            int mid = lo + (hi - lo) / 2;
            if (values[mid] == target) return mid;
            if (values[mid] < target) {
                lo = mid + 1;                  // mid and everything before it are too small
            } else {
                hi = mid - 1;                  // mid and everything after it are too large
            }
        }
        return -1;                             // no candidates left
    }

    public static void main(String[] args) {
        System.out.println(find(new int[] {1, 3, 5, 7, 9, 11, 13}, 9));   // 4
        System.out.println(find(new int[] {1, 11, 5, 7, 9, 3, 13}, 3));   // -1, although 3 is there
    }
}
```

```rust
fn find(values: &[i32], target: i32) -> Option<usize> {
    let (mut lo, mut hi) = (0, values.len() as isize - 1);   // the promise holds: this is the whole list
    while lo <= hi {                                         // at least one candidate is left
        let mid = lo + (hi - lo) / 2;
        let value = values[mid as usize];
        if value == target {
            return Some(mid as usize);
        }
        if value < target {
            lo = mid + 1;                                    // mid and everything before it are too small
        } else {
            hi = mid - 1;                                    // mid and everything after it are too large
        }
    }
    None                                                     // no candidates left
}

fn main() {
    println!("{:?}", find(&[1, 3, 5, 7, 9, 11, 13], 9));   // Some(4)
    println!("{:?}", find(&[1, 11, 5, 7, 9, 3, 13], 3));   // None, although 3 is there
}
```

The famous bugs all break this promise, or stop the range from shrinking:

- **`while lo < hi`** stops when one candidate is left and never checks it. Searching `[5]` for 5 says "not here".
- **`lo = mid`** keeps an item that was already ruled out. With `lo` 0 and `hi` 1 the middle is 0, so nothing changes and the loop never ends.
- **`(lo + hi) / 2`** can overflow in languages such as Java or C, where an `int` has a largest value. `lo + (hi - lo) / 2` gives the same middle safely.

## Why it is so fast, and what it costs

Halving is powerful: a million items need at most 20 steps, and a billion only 30. Doubling the data adds one step. This is O(log n).

It is not free:

- **Somebody has to sort first.** That takes about n log n steps, so for a single search in unsorted data, checking everything is cheaper.
- **Staying sorted costs work.** Adding an item to a sorted array shifts all the items after it.
- **You must be able to jump to the middle.** In a linked list you would have to walk there.

## A common wrong answer

"Binary search is fast because it splits the data in half." Splitting alone gives nothing. It is fast because order lets you **discard** one half without looking at it.

## Say it in one breath

"I look at the middle item. Because the data is sorted, one comparison tells me about a whole half, so I can throw that half away. Halving a million takes about 20 steps, which is O(log n). The target must stay inside the range, so I always move past the middle, or the loop may never end."
