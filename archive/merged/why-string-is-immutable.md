+++
title = "Why is String immutable in Java?"
difficulty = "easy"
important = false
tags = ["strings", "immutability"]
author = "santhosh"

[[points]]
say = "String pool: one shared copy of each literal saves memory, which is only safe if strings cannot change"
words = ["pool|intern|literal|one copy|saves memory|save memory|reuse"]

[[points]]
say = "Thread safety: many threads can read the same string with no locks"
words = ["thread|lock|concurren|synchron"]

[[points]]
say = "Security: a string that was checked cannot be changed before it is used"
words = ["security|secure|check|validat|password|tamper|malicious|attack"]

[[points]]
say = "Its hash code never changes, so a String is a reliable HashMap key"
words = ["hash|map key|as a key|as keys|as key|keys in"]

[[points]]
say = "Enforced by: the class is final, its array is private and never given out, and methods return a new String"
words = ["final|private|new string|new object|returns a new|return a new|subclass|copies|no setter"]
+++

Once a `String` object is created in Java, its contents can never change.

Why was it designed this way, and how does the class enforce it?

<!-- answer -->

**Short answer:** immutable means the characters of a `String` object can never change after it is created. Java made this choice because strings are shared everywhere: between variables, between threads, and as keys in maps. Sharing is only safe if nobody can change the shared object. The class enforces it by being `final`, keeping its characters private, and returning a new `String` from every method that looks like a change.

## See it first

```java
String a = "hello";
String b = a;             // a and b point to the same object
a = a.concat(" world");   // builds a new String and points a to it

System.out.println(a);    // hello world
System.out.println(b);    // hello
```

| After this line | Object that `a` points to | Object that `b` points to |
|---|---|---|
| `String a = "hello";` | `"hello"` | `b` does not exist yet |
| `String b = a;` | `"hello"` | The same `"hello"` object |
| `a = a.concat(" world");` | A new object, `"hello world"` | Still the original `"hello"` |

`concat` did not edit `"hello"`. It built a second object, and the variable `a` was moved to it. That is why `b` still prints `hello`. The *variable* can be pointed somewhere else, but the *object* cannot be changed.

## Why it was designed this way

**1. The string pool.** Java stores one copy of each string literal (text in double quotes in the code) in a shared area called the **string pool**. If 1,000 places in a program use `"OK"`, they all point to one object, which saves memory. This is only safe because strings cannot change. If one place could change that object to `"NO"`, the other 999 would see `"NO"` too.

**2. Security.** Code often checks a string and then uses it. Say a method checks that the path `"/tmp/report.txt"` is allowed and then opens it. If strings could change, the caller could change the same object to `"/etc/passwd"` after the check and before the open. With an immutable string, the value that was checked is the value that is used.

**3. Thread safety.** An object that never changes can be read by many threads at once with no locks. There is no moment when it is half updated.

**4. Reliable map keys.** A `HashMap` uses the key's hash code to decide where to store an entry. If a key could change after it was stored, its hash code would change, and the map would look in the wrong place. A string cannot change, so its hash code cannot either. `String` even calculates it only once and stores it for later calls.

## How the class enforces it

- `String` is declared `final`, so nobody can write a subclass that adds a method to change the characters.
- The characters are in a `private final` array (a `byte[]` since Java 9, a `char[]` before). No method gives that array out: `toCharArray()` and `getBytes()` return copies, and a constructor that takes an array copies it.
- No method writes to the array. `concat`, `replace`, `trim` and `toUpperCase` leave the original alone and return the result as another `String`.

Note that `final` on the array field only stops the field from pointing to a different array. The contents stay fixed because no method writes to the array or gives it away.

## The cost, and the fix

Every "change" creates a new object and copies the characters. In a loop this adds up:

```java
String s = "";
for (int i = 0; i < 1000; i++) {
    s = s + i;                  // each pass copies all of s into a new String
}

StringBuilder sb = new StringBuilder();
for (int i = 0; i < 1000; i++) {
    sb.append(i);               // adds to the same buffer, no new String on each pass
}
String result = sb.toString();  // one String at the end
```

`StringBuilder` holds characters that *can* be changed. Use it when you build text piece by piece in a loop.

## A common mistake

Calling a `String` method and ignoring what it returns:

```java
String s = "hello";
s.toUpperCase();            // the new String is thrown away
System.out.println(s);      // hello

s = s.toUpperCase();        // keep the result
System.out.println(s);      // HELLO
```

The first call cannot change `s`, because no method can. You have to store the returned value.

Immutable also does not mean the variable is constant: `s = s.toUpperCase()` points `s` at a different object. To stop that, declare the variable `final`.

## What interviewers ask next

- **`StringBuilder` or `StringBuffer`?** Both can be changed. The methods of `StringBuffer` are `synchronized`, so it is safe to share between threads but slower. `StringBuilder` is the usual choice.
- **What does `new String("hi")` do?** It always creates a new object outside the pool, while the literal `"hi"` comes from the pool. Calling `intern()` returns the pooled copy.
- **Why are passwords kept in a `char[]`?** You can overwrite the array with zeros when you are done. A `String` cannot be wiped, so the password stays in memory until the garbage collector removes it.

## Say it in one breath

"A String never changes after it is created, so it can be shared safely: one pooled copy per literal, no locks between threads, no change after a security check, and a stable hash code for HashMap keys. The class is final, its array is private and never given out, and every method that looks like a change returns a new String."
