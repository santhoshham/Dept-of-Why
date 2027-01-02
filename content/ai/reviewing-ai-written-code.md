+++
title = "An AI assistant wrote this code and its example passes. Why is that not enough to merge it?"
difficulty = "medium"
important = false
tags = ["code-review", "testing", "security", "llm"]
author = "santhosh"

[[points]]
say = "Read it until you can explain every line: you are responsible for what you merge"
words = ["explain|understand|every line|line by line|responsib|accountab"]

[[points]]
say = "Run the code yourself; do not trust that it works because it reads well"
words = ["run|execut|test"]

[[points]]
say = "Test the edge cases the assistant did not show: empty input, boundaries, invalid values"
words = ["edge|corner|empty|boundar|invalid|leftover|zero"]

[[points]]
say = "Check that every function, option and package it uses really exists, because models invent them"
words = ["exist|invent|hallucinat|made up|fake|documentation|docs"]

[[points]]
say = "Look for security problems such as hard-coded secrets, injection and missing input checks"
words = ["secret|password|credential|api key|injection|security|vulnerab"]

[[points]]
say = "Check the licence of copied code and of any new dependency"
words = ["licen|copyright|dependenc"]

[why]
reason = "Writing code became quick while checking it did not, and tidy output hides the usual signs of a mistake."
satisfies = "It applies the question of when to trust a model to the output developers meet most often: code."
adds = "The reader can choose inputs that expose lost data, and knows what to check besides whether the code runs."
importance = "Without it, readers would accept a passing example as proof, although the same model wrote both the code and the example."
+++

You ask an AI coding assistant for a function that splits a list into chunks of a given size. In seconds it returns this, neatly formatted, with a working example:

```python
def chunks(items, size):
    return [items[i:i + size] for i in range(0, len(items) - size + 1, size)]

print(chunks([1, 2, 3, 4], 2))   # [[1, 2], [3, 4]]
```

```java
import java.util.*;

class Main {
    static List<List<Integer>> chunks(List<Integer> items, int size) {
        List<List<Integer>> result = new ArrayList<>();
        for (int i = 0; i < items.size() - size + 1; i += size) {
            result.add(items.subList(i, i + size));
        }
        return result;
    }

    public static void main(String[] args) {
        System.out.println(chunks(List.of(1, 2, 3, 4), 2));   // [[1, 2], [3, 4]]
    }
}
```

```rust
fn chunks(items: &[i32], size: usize) -> Vec<Vec<i32>> {
    let mut result = Vec::new();
    let mut i = 0;
    while i < (items.len() + 1).saturating_sub(size) {
        result.push(items[i..i + size].to_vec());
        i += size;
    }
    result
}

fn main() {
    println!("{:?}", chunks(&[1, 2, 3, 4], 2));   // [[1, 2], [3, 4]]
}
```

How do you review it before merging, and why is "it looks right" not enough?

<!-- answer -->

**Short answer:** review it like code from a stranger, because once you merge it, you are responsible for it. Read it until you can explain every line, run it, and test the edge cases the assistant did not show. Then check that every function and package it uses really exists, and look for secrets, security holes and licence problems. "It looks right" is not enough because a language model produces code that is *plausible*. Plausible and correct are usually the same thing, but not always.

## Start from the problem

Reading code carefully takes longer than getting it from an assistant, so there is pressure to skip the reading. Which shortcuts look safe?

- **Judge by appearance.** When a person is unsure, it often shows: odd names, leftover debug lines, a "TODO". A model's output is tidy whether it is right or wrong, because it was trained to produce code that looks like good code. The old warning signs are gone.
- **Run the example that came with it.** The same model wrote the code and the example. If it did not think of a case, that case is missing from both.
- **Ask the assistant "is this correct?"** It can agree with its own mistake.

All three take their evidence from the author. A review is worth something only when the evidence comes from **somewhere else**: inputs you chose, documentation you looked up, and your own understanding of each line. You also know things the assistant was never told, such as what the callers expect.

## Review the function above

**Step 1: read it.** Can you say why the loop ends at the length minus `size` plus 1? If you cannot explain a line, stop there. Here, that end value makes the loop stop before any position where a full chunk no longer fits. So a shorter chunk at the end is never produced.

**Step 2: run it with inputs the assistant did not choose.**

| Call | Expected | Actual | Verdict |
|---|---|---|---|
| `chunks([1, 2, 3, 4], 2)` | `[[1, 2], [3, 4]]` | `[[1, 2], [3, 4]]` | Correct. This is the assistant's own example |
| `chunks([1, 2, 3, 4, 5], 2)` | `[[1, 2], [3, 4], [5]]` | `[[1, 2], [3, 4]]` | Wrong. The 5 is dropped, with no error |
| `chunks([1], 2)` | `[[1]]` | `[]` | Wrong. All the data is lost |
| `chunks([], 2)` | `[]` | `[]` | Correct |
| `chunks([1, 2, 3], 0)` | A clear error | `ValueError: range() arg 3 must not be zero` | In Python, an error that does not say what the caller did wrong. The Java and Rust versions never move forward, so they loop until memory runs out |

The one example that came with the code passes. The function loses data without any error whenever the list length is not a multiple of the size. In a real program, that could be the last few rows of every upload.

**Step 3: fix it, and keep the tests.**

```python
def chunks(items, size):
    if size < 1:
        raise ValueError("size must be at least 1")                  # a clear message for the caller
    return [items[i:i + size] for i in range(0, len(items), size)]   # go to the end of the list

print(chunks([1, 2, 3, 4, 5], 2))   # [[1, 2], [3, 4], [5]]
print(chunks([1], 2))               # [[1]]
print(chunks([], 2))                # []
```

```java
import java.util.*;

class Main {
    static List<List<Integer>> chunks(List<Integer> items, int size) {
        if (size < 1) {
            throw new IllegalArgumentException("size must be at least 1");   // a clear message for the caller
        }
        List<List<Integer>> result = new ArrayList<>();
        for (int i = 0; i < items.size(); i += size) {                       // go to the end of the list
            result.add(items.subList(i, Math.min(i + size, items.size())));  // the last chunk may be shorter
        }
        return result;
    }

    public static void main(String[] args) {
        System.out.println(chunks(List.of(1, 2, 3, 4, 5), 2));   // [[1, 2], [3, 4], [5]]
        System.out.println(chunks(List.of(1), 2));               // [[1]]
        System.out.println(chunks(List.of(), 2));                // []
    }
}
```

```rust
fn chunks(items: &[i32], size: usize) -> Vec<Vec<i32>> {
    assert!(size >= 1, "size must be at least 1");       // a clear message for the caller
    let mut result = Vec::new();
    let mut i = 0;
    while i < items.len() {                              // go to the end of the list
        let end = (i + size).min(items.len());           // the last chunk may be shorter
        result.push(items[i..end].to_vec());
        i += size;
    }
    result
}

fn main() {
    println!("{:?}", chunks(&[1, 2, 3, 4, 5], 2));   // [[1, 2], [3, 4], [5]]
    println!("{:?}", chunks(&[1], 2));               // [[1]]
    println!("{:?}", chunks(&[], 2));                // []
}
```

The edge cases to try on any function: empty input, one item, a value exactly on a boundary, an invalid value, a very large input.

## The rest of the checklist

- **Invented APIs.** Models sometimes call functions, parameters or packages that do not exist, because the name sounds right. `items.chunk(2)` reads well and fails with `AttributeError: 'list' object has no attribute 'chunk'`. A quieter case is an API that is real but newer than what you run: `itertools.batched` does nearly this job (it gives tuples, one at a time), but it exists only from Python 3.12. Look names up in the official documentation.
- **New packages.** Before installing a package the assistant suggests, confirm it is the real, maintained one. Attackers have published packages under names that assistants tend to invent.
- **Secrets.** No API keys, passwords or tokens written into the code. Also do not paste secrets or private code into an assistant your company has not approved.
- **Security.** The same checks as for any code: SQL built by joining strings, input that is never validated, shell commands built from user text, permissions wider than needed.
- **Tests the assistant wrote.** Read them as closely as the code. They can share the code's wrong assumption and simply assert whatever the code returns today. Check that no existing test was deleted or weakened to make things pass.
- **Licences.** An assistant can repeat code it saw in training, and every new dependency comes with its own licence. For a long, distinctive block, and for any new dependency, follow your team's policy. The law on AI-generated code is not settled, so do not assume it is safe.
- **Fit.** It should follow the project's conventions, reuse helpers that already exist, and change only what you asked for.

## A common mistake

Merging a large AI-written change because the tests pass. Nobody has understood it, so nobody can repair it later. Ask for small changes that you can actually read. A second model can help you find problems, but its "looks good" is an opinion, not a test.

## Say it in one breath

"The code and its example come from the same author, so a passing example proves little. I treat it like code from a stranger that I am responsible for. I read it until I can explain every line, run it, and test the edge cases myself, such as empty input and a leftover item. Then I check that every function and package it uses really exists, and look for hard-coded secrets, security holes and licence problems before I merge."
