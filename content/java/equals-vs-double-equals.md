+++
title = "Why can == say two equal strings are different in Java?"
difficulty = "easy"
important = true
tags = ["basics", "strings"]
author = "santhosh"

[[points]]
say = "It prints true, false, true"
words = ["true false true|true then false then true|true false and true|true false then true|a == c is false|a == c false|a == c prints false|a == c gives false|a == c returns false|a == c will be false|second is false|second prints false|second line is false|second line prints false|second one is false"]

[[points]]
say = "== compares references: do both variables point to the same object?"
words = ["reference|address|same object|identity|memory location|pointer|point to|points to|same instance"]

[[points]]
say = "equals() compares content: for a String, the characters"
words = ["content|character|value|text|what is inside|actual string|char by char"]

[[points]]
say = "The two literals share one object in the string pool, so a == b is true"
words = ["pool|intern|literal|reuse|cache"]

[[points]]
say = "new String always makes a separate object, so a == c is false even though the characters are the same"
words = ["separate|different object|new object|another object|second object|distinct|own object|not the same object|two objects|heap"]

[why]
reason = "A comparison with == can pass every small test and then fail on real input, which looks like magic until you know what a variable holds."
satisfies = "It shows the line between a variable, the object it refers to, and the sharing the JVM does without telling you."
adds = "You can predict when two equal-looking strings or Integers are the same object, and choose the right comparison."
importance = "The string pool and the Integer cache would stay invisible, and == bugs would look random."
+++

What does this print, and why?

```java
String a = "java";
String b = "java";
String c = new String("java");

System.out.println(a == b);
System.out.println(a == c);
System.out.println(a.equals(c));
```

<!-- answer -->

**Short answer:** it prints `true`, `false`, `true`. For objects, `==` asks "do these two variables point to the same object?", and `equals()` asks "do these two objects hold the same content?". `a` and `c` hold the same characters but are two different objects, so `==` says `false` and `equals()` says `true`.

## Start from the problem

There are two different questions you can ask about two objects. Are they **the same object**? Or are they two objects that **mean the same thing**?

One operator cannot answer both. Suppose `==` always compared content. For two `Student` objects, what is the content? The roll number, or also the address and the phone number? The JVM cannot know. Only the person who wrote `Student` can decide. You would also lose the first question, which is useful and very cheap to answer.

So Java splits the job. `==` is built into the language and answers the simple question the JVM can always answer: do these two variables hold the same value? `equals()` is an ordinary method, so each class can say what "the same" means for its own objects.

That would be easy to keep apart, except for one thing: to save memory, Java sometimes shares one object between variables that look unrelated. Then `==` says `true` for a reason you did not write.

## A variable holds a reference, not the object

When you write `String a = "java"`, the variable `a` does not contain the characters. It contains a **reference**: the location of a `String` object in memory, like a house address written on a piece of paper.

- `==` compares the two addresses.
- `equals()` goes to both houses and compares what is inside. For `String`, that means comparing the characters one by one.

Primitive types such as `int`, `char` and `boolean` are different. There is no object and no reference; the variable holds the value itself. So for primitives `==` compares values, and it is the correct thing to use.

## The string pool

A **string literal** is text written in double quotes in the code. A large program repeats the same literals many times: `"id"`, `"name"`, `""`. Storing a new object each time would waste memory.

So the JVM keeps a table of strings called the **string pool**, with one object for each different text. When a literal is used, the JVM looks for that text in the table. If it is there, you get the existing object. If not, it is added. This sharing is safe only because a Java string can never change: if `a` could edit its characters, `b` would change too.

Only literals, and constants the compiler can join itself such as `"ja" + "va"`, go into the pool automatically. For any other string you can ask with `c.intern()`, which returns the pooled object with the same text.

## Line by line

1. `String a = "java";` puts one `"java"` object in the pool, and `a` points to it.
2. `String b = "java";` finds `"java"` already in the pool and reuses it. `b` points to the same object as `a`.
3. `String c = new String("java");` builds a second object with the same characters. `new` always creates a new object, so `c` points somewhere else.

| Expression | What is compared | Prints | Why |
|---|---|---|---|
| `a == b` | Two references | `true` | Both point to the one object in the pool |
| `a == c` | Two references | `false` | `c` points to a separate object made by `new` |
| `a.equals(c)` | The characters | `true` | Both objects hold `j`, `a`, `v`, `a` |

## The rule to remember

- Use `==` for primitives, for `null` checks, and for enum constants.
- Use `equals()` to compare everything else, including `String`.

One warning: `a.equals(c)` throws a `NullPointerException` if `a` is `null`. `Objects.equals(a, c)` from `java.util.Objects` does the same comparison and handles `null` safely.

## A common mistake: `==` that works by luck

`a == b` printed `true` above, so `==` can look correct in a small test. It then fails in a real program, because strings that come from user input, a file or a database are created while the program runs. They are not the object in the pool, even when the characters are the same.

`Integer`, the object version of `int`, has the same trap:

```java
Integer x = 127;
Integer y = 127;
System.out.println(x == y);        // true: Java reuses stored objects for -128 to 127

Integer p = 128;
Integer q = 128;
System.out.println(p == q);        // false on a default JVM: two separate objects
System.out.println(p.equals(q));   // true: same value
```

Java keeps ready-made `Integer` objects for the values -128 to 127 and reuses them, so `x` and `y` point to the same object. Outside that range each assignment normally creates a new object, and `==` is `false` even though both hold 128.

## What interviewers ask next

- **What if my class does not define `equals()`?** It inherits the one from `Object`, which does the same thing as `==`. Two `Student` objects with the same roll number are then "not equal" until you override `equals()` to compare the roll number.
- **Why must I override `hashCode()` too?** `HashMap` and `HashSet` use it to decide where to look. Objects that are equal must return the same hash code, or the collection looks in the wrong place.

## Say it in one breath

"`==` compares references, so it is true only when both variables point to the same object. `equals()` compares content, and `String` overrides it to compare characters. The two literals share one object in the string pool, so `==` is true. `new String` makes a separate object, so `==` is false but `equals()` is true."
