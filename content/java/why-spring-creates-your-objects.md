+++
title = "In Spring you never write new for your services. Who creates them, and why?"
difficulty = "medium"
important = false
tags = ["dependency-injection", "spring", "reflection", "annotations"]
author = "santhosh"

[[points]]
say = "A class that creates its own helpers with new is tied to them, and cannot be tested with a fake"
words = ["tied|fixed|fake|test|swap|replace|hard coded"]

[[points]]
say = "Dependency injection: a class asks for its helpers in the constructor and somebody else provides them"
words = ["constructor", "asks|receive|given|from outside|passed|provide|inject"]

[[points]]
say = "Then somebody must create everything in the right order, and that is the container's job"
words = ["order|container|wiring|wire|one place"]

[[points]]
say = "The container reads constructor parameters through reflection, and annotations tell it which classes to manage"
words = ["reflect", "annotation|component|service|label|mark"]

[[points]]
say = "The price: mistakes appear when the program starts and not when it compiles, and creation is hidden"
words = ["start|run time|runtime", "compile|hidden|hide|harder to follow|invisible"]

[why]
reason = "Most Java jobs use such a framework, and beginners copy its annotations without knowing what reads them."
satisfies = "It connects core Java (constructors, reflection) with the way real Java applications are put together."
adds = "You can build a tiny container in your head, and explain why an object you made yourself has empty fields."
importance = "Spring would stay magic, and its startup errors could only be solved by searching for the message."
+++

You put `@Service` above a class and list another class in its constructor. You never write `new Checkout(...)` anywhere, yet a finished `Checkout` is there when a request arrives.

Who created it, how did they know what to pass in, and why not simply write `new`?

<!-- answer -->

**Short answer:** a part of the framework called the **container** creates it when the program starts. It finds the classes you marked, reads what each constructor needs, creates those things first, and passes them in. The reason is that a class which creates its own helpers is tied to them for ever. Receiving them from outside is called **dependency injection**, and the container does the boring part of it.

## Start from the problem

A `Checkout` has to send an email. The direct way is this:

```java
class Checkout {
    private final Mailer mailer = new Mailer("smtp.shop.example");
}
```

It works, and it causes trouble later. A test of `Checkout` sends real emails. Another address means changing this class. And if ten classes do the same, there are ten mailers with ten connections.

The cause is one word: `new` fixes **which** object is used, at the place where it is **used**.

So let the class ask, and let somebody else decide:

```java
class Checkout {
    private final Mailer mailer;
    Checkout(Mailer mailer) { this.mailer = mailer; }
}
```

A test can now pass a fake mailer. That is all dependency injection is, and it needs no framework.

But the `new` has not disappeared. It moved to `main`, which must create every object in the right order: settings, then the mailer, then the checkout. With five classes this is pleasant and clear. With three hundred it is a long list that changes whenever a constructor changes. Yet the list contains nothing new: every constructor already says what it needs. A program could work it out.

## A container in a few lines

Java has **reflection**: a running program can inspect classes, list their constructors and call them. That is enough:

```java
Map<Class<?>, Object> made = new HashMap<>();

Object get(Class<?> type) throws Exception {
    if (made.containsKey(type)) return made.get(type);     // create each only once

    Constructor<?> c = type.getDeclaredConstructors()[0];  // assume there is only one
    Class<?>[] needs = c.getParameterTypes();
    Object[] parts = new Object[needs.length];
    for (int i = 0; i < needs.length; i++) {
        parts[i] = get(needs[i]);                          // first create what it needs
    }
    Object result = c.newInstance(parts);
    made.put(type, result);
    return result;
}
```

Say `Checkout` needs a `PriceList` and a `Mailer`, and both of those need `Settings`. Follow `get(Checkout.class)`:

| Step | Asked for | Needs | What happens |
|---|---|---|---|
| 1 | `Checkout` | `PriceList`, `Mailer` | Must wait for both |
| 2 | `PriceList` | `Settings` | Must wait |
| 3 | `Settings` | nothing | Created first |
| 4 | `PriceList` | ready | Created second |
| 5 | `Mailer` | `Settings` | Already made, so the same one is used. Created third |
| 6 | `Checkout` | ready | Created last |

Nobody wrote down the order. It follows from the constructors.

Spring's container does the same basic work, with far more options. For example, if a constructor asks for an interface, it looks for a managed class that implements it.

## What the annotations do

An **annotation** such as `@Service` is only a label. It contains no behaviour. At startup Spring searches your packages for classes with such labels and adds them to its list. Without something that reads it, the label does nothing.

Because the container hands out the objects, it can also hand out a **wrapper**. For a method marked `@Transactional`, you normally receive an object that starts a database transaction, calls your method, and then commits.

## What it costs

- **Errors move to startup.** If you forget to pass a helper to `new`, the program does not compile. If the container finds no `Mailer`, you learn it when the program starts.
- **Circles are impossible to build.** If A needs B and B needs A in their constructors, neither can be first. Our small version would call itself until the stack is full. Spring detects this and stops with an error. It usually means that the two classes should be divided differently.
- **Objects are shared.** By default Spring makes one object per definition, and all requests use it at once. A field that changes, such as `currentUser`, will mix up customers.
- **Creation is hidden**, and startup takes longer. Some tools, such as Dagger and Micronaut, prepare the wiring while compiling, to avoid part of this.

For a small program, writing the few `new` lines in `main` is a perfectly good choice.

## A common mistake

Writing `new Checkout()` yourself and expecting fields marked `@Autowired` ("fill this in") to be set. The container never saw that object, so they are `null`, and `@Transactional` does nothing. With constructor parameters this mistake does not compile, which is a good reason to prefer them.

## Say it in one breath

"If a class creates its helpers with new, it is tied to them and hard to test. With dependency injection it asks for them in the constructor. Something must then create everything in the right order, and that is the container: annotations tell it which classes to manage, and reflection shows it what each constructor needs. The price is that creation is hidden, and mistakes appear at startup and not when compiling."
