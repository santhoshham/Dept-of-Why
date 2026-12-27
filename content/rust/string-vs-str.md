+++
title = "Why does Rust have two string types, String and &str?"
difficulty = "easy"
tags = ["strings", "memory"]
author = "santhosh"

[[points]]
say = "A String owns its text in a heap buffer that can grow"
words = ["own", "heap|grow|push|append|resiz|expand|mutable"]

[[points]]
say = "A String is a pointer, a length and a capacity; a &str is only a pointer and a length"
words = ["len", "capacity|len cap|len and cap"]

[[points]]
say = "A &str owns nothing: it is a borrowed view of text stored somewhere else"
words = ["borrow|view|slice|does not own|doesn't own|doesnt own|owns nothing|not own|non-owning|reference"]

[[points]]
say = "A function that only reads the text should take &str, so callers can pass a String or a literal"
words = ["read|either|flexible|general|coerc|deref|str unless|str by default|str param|str arg|str in function|str for function|str as a param|str as the param"]

[[points]]
say = "A function that keeps the text, for example in a struct, should take String"
words = ["keep|struct|store it|stores it|store the|stores the|to store|take ownership|takes ownership|taking ownership|needs ownership|needs to own|need to own|hold on to"]

[why]
reason = "Rust makes you choose between two text types in almost every function, where other languages have one."
satisfies = "Applying ownership to the data type that programs use most."
adds = "You can choose the right parameter type and know which conversions copy the text and which are free."
importance = "Readers would keep copying text for no reason, or fight the compiler over every text parameter."
+++

Rust has two main string types, `String` and `&str`.

What is each one made of, and which should a function take as a parameter?

<!-- answer -->

**Short answer:** a `String` owns its text and can grow. A `&str` (called a *string slice*) owns nothing: it is a borrowed view of text that is stored somewhere else. A function that only reads text should take `&str`, because then callers can pass either type.

## Start from the problem

Text has no fixed length. "hi" is 2 bytes and a book is a million, and the text may still grow. Local variables need a fixed size, so the text itself must live somewhere else, and a small fixed-size handle must point to it.

In Rust somebody must also be responsible for freeing that memory. That gives the handle for the owner: `String`.

But most code only wants to **read** text. Think of a function that checks whether a name starts with "A". If only owned strings existed, there would be two bad choices: hand over your string and lose it, or copy it for every call. C avoids the copy by passing a bare pointer, but then nothing says how long the text is or whether it is still valid.

So there is a second type for "I only want to look": the address where the text starts and how long it is, with the compiler checking that the text stays alive. That is `&str`.

## What each one is made of

Both hold text as **UTF-8** bytes. UTF-8 is the standard way to store text as bytes: an English letter takes 1 byte, and other characters take 2 to 4.

- A **`String`** is three numbers: a pointer to bytes on the **heap** (memory the program asks for while it runs), the **length** (bytes in use), and the **capacity** (bytes reserved). It owns the buffer, so it can grow it, and it frees it when the `String` goes out of scope.
- A **`&str`** is two numbers: a pointer and a length. It has no capacity because it cannot grow. It frees nothing because it does not own the bytes.

## A worked example

```rust
fn main() {
    let owned: String = String::from("hello world"); // 11 bytes on the heap
    let view: &str = &owned[0..5];   // bytes 0 to 4 of owned: "hello"
    let literal: &str = "hello";     // text stored inside the program itself

    println!("{} {}", owned.len(), view.len());   // prints "11 5"
    println!("{}", view == literal);              // prints "true": same text
}
```

| Variable | Type | Where its pointer points | Length | Capacity | Does it own the bytes? |
|---|---|---|---|---|---|
| `owned` | `String` | The start of its own heap buffer | 11 | 11 | Yes |
| `view` | `&str` | The same heap buffer, at byte 0 | 5 | It has none | No, it borrows from `owned` |
| `literal` | `&str` | Bytes stored in the compiled program file | 5 | It has none | No, the program file holds them |

No bytes were copied to make `view`. It is only a pointer and a length, which is why slices are cheap to create and pass around. Because `view` borrows from `owned`, the compiler does not let you change or drop `owned` while `view` is still in use.

A string literal such as `"hello"` has the type `&'static str`. The `'static` part means the text is valid for the whole run of the program, because it is part of the program file.

## Side by side

| Question | `String` | `&str` |
|---|---|---|
| Does it own the text? | Yes | No, it borrows it |
| Where are the bytes? | On the heap | Anywhere: the heap, the stack, or the program file |
| What is it made of? | Pointer, length and capacity (24 bytes on a 64-bit machine) | Pointer and length (16 bytes on a 64-bit machine) |
| Can it grow? | Yes, for example with `push_str` | No |

## Which one should a function take?

Take **`&str`** when the function only reads the text. Take **`String`** when the function needs to keep the text, for example to store it in a struct.

```rust
fn shout(text: &str) -> String {        // only reads the text, so it borrows
    text.to_uppercase()                 // builds and returns a new String
}

struct User {
    name: String,                       // the struct keeps the text, so it owns it
}

fn new_user(name: String) -> User {     // takes ownership because it stores the text
    User { name }
}

fn main() {
    println!("{}", shout("hi"));                  // a literal is already a &str
    println!("{}", shout(&String::from("hi")));   // a &String is accepted too
    let user = new_user(String::from("asha"));
    println!("{}", user.name);                    // prints "asha"
}
```

The second call works because Rust turns a `&String` into a `&str` automatically.

**Why not take `&String`?** It would accept less. A caller who has a literal or a slice would first have to build a new `String`, which means asking for heap memory and copying the bytes for no benefit.

To convert between the two:

- `&str` to `String`: `text.to_string()` or `String::from(text)`. This allocates memory and copies the bytes.
- `String` to `&str`: `&s` or `s.as_str()`. This copies nothing.

## A common mistake

`len()` returns the number of **bytes**, not characters. `"héllo".len()` is 6, not 5, because `é` takes 2 bytes in UTF-8.

For the same reason `s[0]` does not compile. A byte position could land in the middle of a character, so Rust does not allow indexing a string with a single number. Use `s.chars().nth(0)` to get a character, and `s.chars().count()` to count characters.

## Say it in one breath

"`String` is an owned, growable buffer on the heap: a pointer, a length and a capacity. `&str` is a borrowed view of UTF-8 bytes: only a pointer and a length. A function that only reads text takes `&str`, and a function that keeps the text takes `String`."
