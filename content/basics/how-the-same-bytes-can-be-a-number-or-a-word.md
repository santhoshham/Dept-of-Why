+++
title = "How can the same four bytes be a word, a number and a colour?"
difficulty = "easy"
important = false
tags = ["bytes", "hexadecimal", "endianness", "fundamentals"]
author = "santhosh"

[[points]]
say = "Bytes have no meaning of their own; the program that reads them decides"
words = ["no meaning|meaning|decide|interpret|depends on|how you read|how they are read"]

[[points]]
say = "A byte is 8 bits, so it has 256 possible values"
words = ["8 bits|eight bits|256|0 to 255"]

[[points]]
say = "Hexadecimal writes each byte as exactly two digits, because one hex digit is 4 bits"
words = ["hex", "two digits|2 digits|four bits|4 bits|two hex|short"]

[[points]]
say = "Machines can store a number's bytes in two orders, big-endian and little-endian"
words = ["endian|byte order|order of the bytes|reversed|backwards"]

[[points]]
say = "So files and network messages must agree on the format in advance"
words = ["agree|format|header|standard|specification"]

[why]
reason = "People imagine that memory knows what it holds, and then broken text, strange numbers and hex dumps make no sense."
satisfies = "It joins the topic's pages on numbers and text: both are the same bytes under a different agreement."
adds = "You can read a hex dump, and recognise a swapped byte order from a small number that turned into a huge one."
importance = "Without it, bits and data types stay two separate subjects, with nothing to say where the meaning comes from."
+++

A file contains these four bytes: `63 61 66 65`. A text editor shows a word. Another program shows the number 1,667,327,589. A paint program shows a grey.

Nobody changed the file. Which program is right?

<!-- answer -->

**Short answer:** all of them. Bytes are only numbers from 0 to 255, and nothing in them says what they stand for. The **program that reads them** decides, by following an agreed format. If the writer and the reader follow different agreements, the result is not an error but nonsense.

## Start from the problem

Memory and disks store only bits, 0 or 1. We want them to hold text, prices, pictures and sound.

We could build a different kind of memory for each, but then a computer with free picture memory could still be out of text memory. We could put a label on every value, "this is a letter", but the labels need space too, and somebody must decide what the labels mean.

Most hardware takes the simplest way: memory holds plain bits, and meaning is left to the programs. One kind of memory then fits everything, even things nobody has invented yet. The price is that the meaning can get lost.

## Why groups of 8, and why hex

Handling bits one at a time would be slow, so they are handled in groups. Eight bits, a **byte**, gives 2^8 = 256 values. Early computers used other sizes too, often 6 bits, which gives only 64 values. That is too few for small letters, capitals, digits and signs together. Eight became the standard after IBM chose it for its large System/360 family in 1964.

Writing bytes as bits is long and hard to read. Decimal is short, but it hides the bits. **Hexadecimal** counts with 16 digits, 0 to 9 and then `a` to `f`. Since 16 = 2^4, one hex digit is exactly 4 bits, and a byte is always exactly two digits:

| Hex | Bits | Decimal |
|---|---|---|
| `63` | 0110 0011 | 99 |
| `61` | 0110 0001 | 97 |
| `66` | 0110 0110 | 102 |
| `65` | 0110 0101 | 101 |

So hex is not something the computer uses inside. It is a short way for **people** to look at bits.

## Read the same bytes in four ways

| Agreement | How the bytes are used | Result |
|---|---|---|
| ASCII or UTF-8 text | Each byte is a letter: 99 is c, 97 is a, 102 is f, 101 is e | `cafe` |
| Number, first byte is the largest part | 99 × 256³ + 97 × 256² + 102 × 256 + 101 | 1,667,327,589 |
| Number, first byte is the smallest part | 99 + 97 × 256 + 102 × 256² + 101 × 256³ | 1,701,208,419 |
| Colour, one byte each for red, green, blue and opacity | Three nearly equal amounts | A half-transparent dark grey |

The bytes are the same in every row. Only the agreement changes.

## Two orders for one number

Rows two and three show a special trap. A number that needs several bytes can be stored with its largest part first, called **big-endian**, or its smallest part first, called **little-endian**. We write 1,000 with the largest part first, but most PCs and phones store the smallest part first. Many network formats use big-endian.

Neither order is better in general, but both sides must use the same one. The number 1,000 is `00 00 03 e8` in big-endian. Little-endian stores `e8 03 00 00`. Read that with the wrong order, and 1,000 becomes 3,892,510,720. A small number that turns into a huge one is a typical sign of this mistake.

## How the meaning is kept

- **Inside a program**, the type of a variable says how to read its bytes.
- **In a file**, the format says it. Many formats begin with fixed bytes: a PNG picture starts with `89 50 4e 47`, and the last three are the letters "PNG".
- **On a network**, a standard says which byte means what, and in which order.

## A common wrong answer

"The file extension decides what a file is." An extension is only part of the name. Rename `photo.png` to `photo.txt` and not one byte changes. The computer just picks another program, which reads the picture as text and shows nonsense.

## Say it in one breath

"Bytes have no meaning of their own. Each is 8 bits, a value from 0 to 255, and the program decides whether to read it as text, a number or a colour. Hex is just a short way to write them, two digits for each byte. Numbers can also be stored in two byte orders, called endianness, so both sides must agree on the format."
