+++
title = "How does autocomplete find words by their first letters so quickly?"
difficulty = "medium"
important = false
tags = ["trie", "trees", "strings"]
author = "santhosh"

[[points]]
say = "It can use a trie (prefix tree), where each step down adds one letter"
words = ["trie|prefix tree", "letter|character"]

[[points]]
say = "Words that begin the same way share the same path"
words = ["share|shared|common|same path|once"]

[[points]]
say = "Reaching the prefix takes as many steps as it has letters, however many words are stored"
words = ["length of the prefix|length of the word|prefix length|number of letters|per letter|one step|regardless|however many|does not depend|no matter"]

[[points]]
say = "A hash map cannot do this, because it needs the complete key"
words = ["hash", "whole|complete|full|entire|exact|scatter"]

[[points]]
say = "Nodes need an end-of-word mark, because one word can be inside another"
words = ["end of word|end mark|end of a word|marks the end|mark the end|flag|is a word"]

[why]
reason = "Everybody has used autocomplete, and the hash map most people reach for first cannot do it."
satisfies = "It shows how the question you ask (a prefix, not a whole word) decides which structure fits."
adds = "You can explain why a search can cost three steps for three letters, whether the dictionary has five words or a million."
importance = "Without it, a reader could believe a hash map is the answer to every lookup and miss searches on part of a key."
+++

You type "car" and the search box instantly offers "car", "card" and "care", out of a dictionary with hundreds of thousands of words.

Checking every word would be wasteful, and a hash map does not help here. What data structure fits, and why?

<!-- answer -->

**Short answer:** a common choice is a **trie**, also called a **prefix tree** (usually said "try"). It stores words letter by letter along the branches of a tree, and words with the same beginning share the same path. You walk down one step per typed letter, and everything below that point is a suggestion.

## Start from the problem

- **Check every word.** It works, but it repeats hundreds of thousands of comparisons after every key press.
- **Use a hash map of words.** A hash map turns the **complete** key into a slot number, so "car" and "card" get unrelated slots. With only the first letters there is nothing to calculate.
- **Use a hash map of prefixes**, with a ready list of words for each one. Now lookup is fast, but "card" has to be stored under "c", "ca", "car" and "card". A word of 10 letters is stored 10 times.

The last idea is close, and its waste shows the way out. "car", "card" and "care" begin with the same three letters, and we keep writing those down again. Suppose we store a shared beginning **once** and let the words split only where they differ. Then the words form a tree, and typing a letter means taking one step down it.

## What a trie looks like

Store car, card, care, cat and dog. A `*` marks the end of a word:

```text
            (root)
           /      \
          c        d
          |        |
          a        o
         / \       |
        r*  t*     g*
       / \
      d*  e*
```

The five words have 17 letters in total, but the trie needs only 9 letter nodes plus the root, because "ca" and "car" are stored once and shared.

## Follow a search for "car"

| Step | Letter typed | Where you are | Words still possible |
|---|---|---|---|
| 0 | none | root | car, card, care, cat, dog |
| 1 | c | c | car, card, care, cat |
| 2 | a | c, a | car, card, care, cat |
| 3 | r | c, a, r | car, card, care |

Three letters, three steps. With a million words it would still be three steps, because the cost depends on the length of the prefix and not on the size of the dictionary. After that, collect the words below the node.

If a letter has no branch, for example "cax", you know at once that no word starts that way.

## Why the end mark is needed

"car" is a word, but it is also the beginning of "card". Without a mark on the `r` node, you could not tell whether "car" was stored or is just a stop on the way. The node "ca" has no mark, so it is not a word.

```python
END = "*"                               # marks "a word stops here"

def add(root, word):
    node = root
    for letter in word:
        node = node.setdefault(letter, {})  # follow the branch, or create it
    node[END] = True

def suggest(root, prefix):
    node = root
    for letter in prefix:               # one step per typed letter
        if letter not in node:
            return []                   # no word starts like this
        node = node[letter]
    found = []

    def collect(node, word):            # everything below is a suggestion
        for key, child in node.items():
            if key == END:
                found.append(word)
            else:
                collect(child, word + key)

    collect(node, prefix)
    return found

root = {}
for word in ["car", "card", "care", "cat", "dog"]:
    add(root, word)

print(suggest(root, "car"))   # ['car', 'card', 'care']
print(suggest(root, "cax"))   # []
```

```java
import java.util.*;

class Main {
    static class Node {
        Map<Character, Node> next = new TreeMap<>();   // one branch per letter
        boolean end;                                   // marks "a word stops here"
    }

    static void add(Node root, String word) {
        Node node = root;
        for (char letter : word.toCharArray()) {
            node = node.next.computeIfAbsent(letter, k -> new Node());   // follow the branch, or create it
        }
        node.end = true;
    }

    static List<String> suggest(Node root, String prefix) {
        Node node = root;
        for (char letter : prefix.toCharArray()) {     // one step per typed letter
            node = node.next.get(letter);
            if (node == null) return List.of();        // no word starts like this
        }
        List<String> found = new ArrayList<>();
        collect(node, prefix, found);
        return found;
    }

    static void collect(Node node, String word, List<String> found) {   // everything below is a suggestion
        if (node.end) found.add(word);
        node.next.forEach((letter, child) -> collect(child, word + letter, found));
    }

    public static void main(String[] args) {
        Node root = new Node();
        for (String word : List.of("car", "card", "care", "cat", "dog")) add(root, word);

        System.out.println(suggest(root, "car"));   // [car, card, care]
        System.out.println(suggest(root, "cax"));   // []
    }
}
```

```rust
use std::collections::BTreeMap;

#[derive(Default)]
struct Node {
    next: BTreeMap<char, Node>,                        // one branch per letter
    end: bool,                                         // marks "a word stops here"
}

fn add(root: &mut Node, word: &str) {
    let mut node = root;
    for letter in word.chars() {
        node = node.next.entry(letter).or_default();   // follow the branch, or create it
    }
    node.end = true;
}

fn suggest(root: &Node, prefix: &str) -> Vec<String> {
    let mut node = root;
    for letter in prefix.chars() {                     // one step per typed letter
        match node.next.get(&letter) {
            Some(child) => node = child,
            None => return vec![],                     // no word starts like this
        }
    }
    let mut found = vec![];
    collect(node, prefix.to_string(), &mut found);
    found
}

fn collect(node: &Node, word: String, found: &mut Vec<String>) {   // everything below is a suggestion
    if node.end {
        found.push(word.clone());
    }
    for (letter, child) in &node.next {
        collect(child, format!("{word}{letter}"), found);
    }
}

fn main() {
    let mut root = Node::default();
    for word in ["car", "card", "care", "cat", "dog"] {
        add(&mut root, word);
    }
    println!("{:?}", suggest(&root, "car"));   // ["car", "card", "care"]
    println!("{:?}", suggest(&root, "cax"));   // []
}
```

## What real systems add

A short prefix such as "c" may have thousands of words below it, and collecting them all is slow. So real autocomplete stores the few most popular suggestions in each node, prepared in advance.

Tries also cost memory, because every letter needs a node with links. A **radix tree** saves space by joining nodes that have only one child, so "dog" becomes one node.

A simpler alternative is a **sorted array** of words. Words with the same prefix are neighbours, so binary search finds the first one. That takes a few more steps but much less memory, and it is a good answer if the list rarely changes.

Tries are used elsewhere too: internet routers match addresses by their longest known prefix with structures of this kind.

## A common mistake

Saying a trie is always faster than a hash map. For an exact lookup ("is this word in the dictionary?") a hash map is usually faster and simpler. The trie wins when the question is about **prefixes**.

## Say it in one breath

"I would use a trie, a prefix tree where each step adds one letter and words with the same beginning share a path. Finding a prefix takes one step per letter, however many words there are, and everything below is a suggestion. A hash map can't do it because it needs the complete key. Nodes also need an end-of-word mark."
