+++
title = "Why do so many languages make strings impossible to change?"
difficulty = "medium"
important = true
tags = ["strings", "immutability", "memory"]
author = "santhosh"

[[points]]
say = "Changing a string really creates a new one; the old one stays the same"
words = ["new string|new one|another string|creates a new|new copy"]

[[points]]
say = "One string can be shared safely, because nobody can change it behind your back"
words = ["share|sharing|reuse"]

[[points]]
say = "Strings are often keys in hash maps, and a key must keep the same hash"
words = ["hash|key"]

[[points]]
say = "Several threads can read it without locks"
words = ["thread"]

[[points]]
say = "The cost: adding to a string in a loop copies it again and again, so use a builder or join"
words = ["builder|join|copies|copy|copied|o n"]

[why]
reason = "Forbidding change looks like a missing feature, so it should be clear what the designers bought with it."
satisfies = "It covers how text in memory is shared between parts of a program, and what happens when shared data can change."
adds = "You can explain why a checked path or a map key stays valid, and why building text in a loop can be slow."
importance = "Without it, you would not see that two names can refer to one piece of text, or why a security check on it can be trusted."
+++

In Java, Python, JavaScript, Go and C#, you cannot change a character inside a string. `s.upper()` or `s + "!"` always gives you another string.

It would seem simpler to edit the text in place. Why did so many designers choose this, and what does it cost?

<!-- answer -->

**Short answer:** strings are shared between many parts of a program, and many of them are used for decisions: file paths, user names, map keys. Making strings **immutable**, meaning they never change after they are created, lets everybody share one copy and trust it. The price is that every "change" makes a new string.

## Start from the problem

Copying a long text each time it is passed to a function would be slow. So languages pass a **reference**: a small value that says where the text is in memory. Now several parts of the program use the same text.

If the text can be edited, this is dangerous. One part changes "its" string, and every other part sees the change.

The first solution is that everybody makes a private copy before trusting a string. This is called a **defensive copy**. It is safe, but it brings back the copying, and one forgotten copy is a bug. The second is a lock, so that only one part uses the string at a time. That is slow, and a lock does not tell the others that the contents are now different.

Sharing alone is harmless, and so is changing alone. Only both together cause trouble. Text is read far more often than it is edited, so these languages keep the sharing and give up the changing.

## What "changing" a string really does

```python
a = "cat"
b = a            # no copy: both names refer to the same string
a = a + "s"      # builds a new string, then points a at it

print(a)         # cats
print(b)         # cat: the original was never touched
```

```java
String a = "cat";
String b = a;            // no copy: both names refer to the same string
a = a + "s";             // builds a new string, then points a at it

System.out.println(a);   // cats
System.out.println(b);   // cat: the original was never touched
```

```rust
let mut a = "cat";                 // a &str: a view of text that cannot be changed
let b = a;                         // no copy: both names refer to the same text
let longer = a.to_string() + "s";  // builds a new string
a = &longer;                       // then points a at it

println!("{a}");                   // cats
println!("{b}");                   // cat: the original was never touched
```

| After this line | `a` refers to | `b` refers to |
|---|---|---|
| `a = "cat"` | "cat" | does not exist yet |
| `b = a` | "cat" | the same "cat" |
| `a = a + "s"` | a new string, "cats" | the old "cat" |

The **variable** `a` changed. The **string** "cat" did not. If strings could be edited in place, `b` would have become "cats" as well, without anybody touching `b`.

## Why it matters for security

Suppose strings could be edited. A program lets users open files only in `photos/`, and the caller keeps a reference to the path it passed in:

| Step | What happens | The path in memory |
|---|---|---|
| 1 | The program checks the path: allowed | `photos/cat.png` |
| 2 | Other code edits the same string | `config/keys.txt` |
| 3 | The program opens the path it checked | `config/keys.txt` |

The check was correct, and the wrong file was still opened. With an immutable string, step 2 can only create another string. The program still holds the text it checked. (This protects the name only. The file with that name can still be replaced on the disk.)

## What else you gain

1. **Safe keys.** A hash map finds a key by its **hash**, a number calculated from the contents. If the contents changed, the map would look in the wrong place and lose the entry.
2. **The hash can be remembered.** The contents never change, so Java and Python calculate it once and store it.
3. **Threads need no locks.** Many threads can read the same string at once, because nobody can write to it.

## What you pay

Adding to a string copies all of it into a new one. In a loop, that adds up:

```text
result = ""
repeat 1,000 times:  result = result + "x"

copies 0, then 1, then 2, ... then 999 old characters
total = 499,500 characters copied, to build a text of 1,000
```

Twice the length means about four times the copying: O(n²). The solution is to collect the pieces and build the string once:

- **Python:** `"".join(pieces)`
- **Java:** `StringBuilder`
- **Go:** `strings.Builder`

Some languages optimise the simple loop in some cases, but do not rely on it.

There is a cost for secrets too. A password held in an immutable string cannot be overwritten with zeros after use. It stays in memory until that memory is used again. This is why some Java APIs take a password as a `char[]`, an array that can be cleared.

## Not every language agrees

C, C++ and Ruby have strings you can change by default. Rust takes a third way: a `String` can be changed, but only while nobody else is using it, and the compiler checks that. It removes the danger (sharing **and** changing at the same time) instead of removing change itself.

## A common mistake

Calling a method and ignoring the result:

```python
name = "sam"
name.upper()          # makes "SAM" and throws it away
print(name)           # sam
name = name.upper()   # keep the new string
print(name)           # SAM
```

```java
String name = "sam";
name.toUpperCase();          // makes "SAM" and throws it away
System.out.println(name);    // sam
name = name.toUpperCase();   // keep the new string
System.out.println(name);    // SAM
```

```rust
let mut name = String::from("sam");
name.to_uppercase();         // makes "SAM" and throws it away; the compiler warns about it
println!("{name}");          // sam
name = name.to_uppercase();  // keep the new string
println!("{name}");          // SAM
```

## Say it in one breath

"Strings are shared everywhere, so if one could change, every user of it would be affected. Being immutable makes sharing safe, keeps hash map keys valid and lets threads read without locks. The cost is that every change creates a new string, so in loops I use a builder or join."
