+++
title = "How can a file get smaller without losing anything, and why can some files not shrink at all?"
difficulty = "medium"
important = false
tags = ["compression", "trees", "greedy", "huffman-coding"]
author = "santhosh"

[[points]]
say = "Normal text gives every character the same number of bits, although some are far more common"
words = ["same number of bits|same length|same size|fixed|equal length|8 bits|eight bits"]

[[points]]
say = "Give common characters short codes and rare ones longer codes"
words = ["common|frequent|often", "short|fewer bits"]

[[points]]
say = "No code may be the beginning of another, so the bits can be read back without separators"
words = ["beginning of another|prefix|start of another|starts another|leaf|end of a branch"]

[[points]]
say = "Repeated pieces can be replaced by a short reference to the earlier copy"
words = ["repeat|reference|earlier|copy|points back|pattern"]

[[points]]
say = "Random data has no pattern, and there are too few short files to give every file its own"
words = ["random|no pattern|too few|not enough|fewer short"]

[why]
reason = "Making a file smaller and getting every bit back sounds like a contradiction, so it deserves a real explanation."
satisfies = "It shows a tree and a greedy choice solving an everyday problem, and where the limit of that solution lies."
adds = "You can build a small code by hand, and predict which files will shrink and which will not."
importance = "Without it, a reader may believe that better software could shrink any file, which simple counting proves impossible."
+++

You zip a text file and it becomes much smaller. You unzip it and every letter is back. Then you zip the zip file, hoping for even more, and it hardly changes.

Where did the space come from the first time, and why does the trick not work twice?

<!-- answer -->

**Short answer:** the text wasted space. It used the same number of bits for every character, common or rare, and wrote repeated words out in full each time. Compression gives common characters **shorter codes** and replaces repeats with short references. Once that waste is gone, what remains looks random, and random data cannot be shrunk.

## Start from the problem

In plain English text, each character usually takes 8 bits. That is easy to read: every 8 bits are one character. But `e` is far more common than `z`, and it costs the same.

So use fewer bits for the common characters. Say `a` is `0`, `b` is `1` and `c` is `01`. Now read `01` back. Is it "ab" or "c"? Nobody can tell. Adding a separator between the codes would cost space again.

The trouble is that the code for `a` is also the **beginning** of the code for `c`. If no code is the beginning of another, the reader always knows when a character is complete. So we need codes that are short for common characters, long for rare ones, and never start with another complete code.

A tree gives exactly that. Go left for `0` and right for `1`, and put characters only at the **ends** of branches. No character is on the way to another.

## Build the codes for one word

Take "abracadabra". Count the letters: a 5, b 2, r 2, c 1, d 1. The rarest letters should be deepest in the tree, so build it from the bottom: **always join the two smallest groups**.

| Step | Join | New group |
|---|---|---|
| 1 | c (1) and d (1) | cd (2) |
| 2 | b (2) and r (2) | br (4) |
| 3 | cd (2) and br (4) | brcd (6) |
| 4 | a (5) and brcd (6) | everything (11) |

Read from the top, the last join comes first:

```text
          *
       0 / \ 1
        a   *
         0 /  \ 1
          *    *
        0/ \1 0/ \1
        b   r c   d
```

| Letter | How often | Code | Bits used |
|---|---|---|---|
| a | 5 | `0` | 5 |
| b | 2 | `100` | 6 |
| r | 2 | `101` | 6 |
| c | 1 | `110` | 3 |
| d | 1 | `111` | 3 |

The word becomes `01001010110011101001010`: 23 bits instead of 11 × 8 = 88. This method is called **Huffman coding**. The receiver also needs the code table, so for one short word it is not worth it. For a long file the table hardly matters.

## Repeats are the second source

Letters are not the only waste. A page may contain the word "compression" thirty times. Tools such as zip and gzip first replace a repeat with a reference: "copy 11 characters from 240 characters back". Then they use Huffman codes on the result.

I compressed three files of 1,000,000 bytes with the zlib library, which uses this method:

| Content | Size after |
|---|---|
| One sentence repeated | 2,472 bytes |
| Random digits, 0 to 9, stored as text | about 470,000 bytes |
| Random bytes | 1,000,316 bytes |

The digits shrink because text spends 8 bits on something with only ten possible values. The random bytes have no waste to remove, and the file even grew a little.

## Why no program can shrink everything

Count the files. There are 8 different files of 3 bits. How many files are shorter? Two of 1 bit, four of 2 bits and one empty file: only 7.

So 8 files cannot each get their own shorter version. Two would have to share one, and then you could not tell which to restore. The same holds for every length. If a program makes some files smaller, it must make others larger. It is useful because the files people keep are full of patterns.

This also answers the question about zipping twice. The first pass usually removes most of the patterns, so the second finds very little.

## A common mistake

Mixing this up with JPEG or MP3. They get much smaller because they **throw away** details that people hardly notice. That is **lossy** compression, and the original cannot be restored. You cannot do that to a contract or a program.

## Say it in one breath

"Plain text uses the same number of bits for every character. Compression gives common characters short codes and rare ones long codes, and no code is the beginning of another, so it can be read back. Repeated pieces become references to an earlier copy. Random data has no pattern to use, and there are not enough short files for every file to get one."
