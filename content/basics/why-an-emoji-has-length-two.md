+++
title = "Why does JavaScript say one emoji has length 2?"
difficulty = "medium"
important = false
tags = ["strings", "unicode", "fundamentals"]
author = "santhosh"

[[points]]
say = "Computers store numbers; Unicode gives every character a number, called a code point"
words = ["unicode|code point|number"]

[[points]]
say = "An encoding such as UTF-8 or UTF-16 turns that number into bytes"
words = ["utf 8|utf 16|encoding|encode"]

[[points]]
say = "JavaScript counts 16-bit units, and an emoji needs two of them (a surrogate pair)"
words = ["16 bit|two units|2 units|two 16|surrogate|utf 16 units|code units"]

[[points]]
say = "In UTF-8 a character uses 1 to 4 bytes"
words = ["1 to 4|one to four|four bytes|4 bytes|variable"]

[[points]]
say = "What a person sees as one character can be several code points"
words = ["several|combine|combined|joined|more than one|grapheme|family|skin"]

[why]
reason = "Three languages give three different lengths for one symbol, which shows that the length of a text is not one single thing."
satisfies = "It covers how text becomes numbers and then bytes, which is the text part of how computers store things."
adds = "You can say which unit a length counts, and avoid cutting an emoji in half or setting a wrong length limit."
importance = "Without it, code that works for English breaks on real names, accents and emoji, with no clue about the cause."
+++

`"👋".length` is 2 in JavaScript. Python says `len("👋")` is 1, and Rust says `"👋".len()` is 4.

It is one symbol on the screen. How can all three be right?

<!-- answer -->

**Short answer:** they count different things. JavaScript counts **16-bit units**, Python counts **Unicode code points** and Rust counts **bytes**. None of them counts "characters as a person sees them", and that is where bugs come from.

## Start from the problem

A computer stores only numbers, so people must agree which number means which letter. The first idea was one byte per letter. A byte has only 256 values, enough for English but not for all the writing in the world. So different regions used different tables, and the same byte was a different letter in each. Text sent abroad arrived as nonsense.

The fix was one shared list. The **Unicode** standard gives each character a number called a **code point**: `h` is 104 and 👋 is 128,075.

Now the numbers are too big for one byte. Using four bytes for every character would work, but English text would become four times larger, and old files would become unreadable. So the second agreement, how to write the number as bytes, has several answers. Each is called an **encoding**, and UTF-8 and UTF-16 are the common ones.

## UTF-8: 1 to 4 bytes

UTF-8 uses fewer bytes for small numbers. Here is the text `héllo👋`:

| Character | Bytes in UTF-8 | How many |
|---|---|---|
| `h` | `68` | 1 |
| `é` | `c3 a9` | 2 |
| `l` | `6c` | 1 |
| `l` | `6c` | 1 |
| `o` | `6f` | 1 |
| 👋 | `f0 9f 91 8b` | 4 |

That is 6 code points and 10 bytes. Plain English text uses one byte per letter, exactly like the older ASCII code, which helped UTF-8 become the standard on the web.

## UTF-16: where the 2 comes from

JavaScript strings are made of 16-bit units, and one unit can hold a number up to 65,535. When this design began, Unicode was expected to fit in that. It did not: 👋 is 128,075. So larger code points are split over **two** units, called a **surrogate pair**. JavaScript's `length` counts units, so it says 2. Java's `length()` works the same way.

| Text | JavaScript `length` | Python `len` | Rust `len` |
|---|---|---|---|
| `h` | 1 | 1 | 1 |
| 👋 | 2 | 1 | 4 |
| `héllo👋` | 7 | 6 | 10 |
| 👨‍👩‍👧 | 8 | 5 | 18 |

## The last row: one symbol, five code points

The family emoji is man, woman and girl, **joined** by two invisible "joiner" characters. Skin colours and many flags are also built from several code points. Even `é` can be stored as one code point, or as `e` plus a separate accent.

What a person calls one character is a **grapheme cluster**. Counting those needs a library, or `Intl.Segmenter` in modern JavaScript.

## Where this causes bugs

- **Cutting text.** `"👋".slice(0, 1)` in JavaScript cuts the emoji in half and leaves a broken symbol.
- **Length limits.** The browser may count 20 units while the database counts 40 bytes. Decide which one you mean.
- **Comparing.** The two ways to write `é` look the same but are not equal. **Normalise** the text to one form first.
- **Old MySQL settings.** Its older `utf8` type holds at most 3 bytes per character, so emoji fail. Use `utf8mb4`.

## A common wrong answer

"Unicode means two bytes per character." Unicode is the list of numbers. The number of bytes depends on the encoding, and in UTF-8 it is 1 to 4.

## Say it in one breath

"Unicode gives each character a number, a code point, and an encoding such as UTF-8 or UTF-16 turns it into bytes. JavaScript counts 16-bit units, and an emoji needs two of them. In UTF-8 it takes four bytes. And one visible symbol can be several code points joined together, so length depends on what you count."
