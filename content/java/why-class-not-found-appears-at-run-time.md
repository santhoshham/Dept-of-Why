+++
title = "Your Java code compiled, so why can it still fail with \"class not found\" when it runs?"
difficulty = "medium"
important = false
tags = ["jvm", "class-loading", "classpath"]
author = "santhosh"

[[points]]
say = "The compiler puts only the names of other classes into a class file, not their code"
words = ["name"]

[[points]]
say = "The JVM looks for a class when the program first needs it, not at the start"
words = ["first need|first use|first time|when needed|when it is needed|only when|lazy|lazily|on demand"]

[[points]]
say = "A class loader searches the classpath, which can differ between building and running"
words = ["classpath|class path|class loader|classloader|jar"]

[[points]]
say = "Each loader asks its parent first, so nobody can replace a core class such as String by accident"
words = ["parent"]

[[points]]
say = "ClassNotFoundException comes from asking for a name as text; NoClassDefFoundError from a class your code was compiled with"
words = ["classnotfound|noclassdef|class not found exception|no class def"]

[why]
reason = "A successful build feels like a promise that all the parts are there, and in Java it is not one."
satisfies = "It covers the step between the class file and the running program, which the question on the JVM skips."
adds = "You can read the two similar errors correctly and check the right thing: the classpath of the running program."
importance = "Broken deployments would be treated as code bugs, and plugins and frameworks would look like magic."
+++

Your program compiles without a warning. On the server it starts, works for an hour, and then one click produces `NoClassDefFoundError: Report`.

The compiler checked that class. How can it be missing now, and why did it take an hour to notice?

<!-- answer -->

**Short answer:** the compiler saw `Report` on **your** machine, but it wrote only its **name** into the result. The code of `Report` stays in its own file. The JVM, the program that runs Java, looks for that file when the class is needed for the first time. If the file was not copied to the server, everything works until that moment.

## Start from the problem

A program needs its own code and the code of many libraries. When should they be joined?

The simplest answer is **while building**: copy everything into one big file. Then nothing can be missing later. Many C, Go and Rust programs are built mostly this way. But every fix in a library means building again, and nobody can add a part afterwards.

Java was made for another situation. In its early years, small programs were sent to web browsers over slow lines. Sending all code before showing anything would have taken too long. It was better to fetch a class when the program really reached it.

So Java joins the parts **while running**. `javac` produces one `.class` file for each class. Where your code uses `Report`, the file only says: "call `print` in the class called `Report`". Somebody has to find that class later. That somebody is a **class loader**.

## Follow one missing class

```java
public class Shop {
    public static void main(String[] args) {
        System.out.println("open");
        if (args.length > 0) {
            Report.print();
        }
    }
}
```

`Report` is another class with a static method `print`. Compile both, then delete `Report.class`:

| Command | What the JVM does | Result |
|---|---|---|
| `java Shop` | Loads `Shop`. The `if` is false, so `Report` is never needed | Prints `open` and ends normally |
| `java Shop x` | Loads `Shop`, prints, and then reaches `Report.print()`. It searches for `Report` and finds nothing | Prints `open`, then `NoClassDefFoundError: Report` |

The program was broken in both cases. Only the second run noticed. In the story above, the "hour" was the time until somebody clicked the right button.

(The standard JVM waits like this. The Java rules also allow a JVM to look earlier, but the error may be reported only when the code uses the class.)

## Where does the JVM look?

It searches the **classpath**: a list of folders and `.jar` files (a jar is a zip file full of classes). You give it when starting the program, for example `java -cp app.jar:lib/report.jar Shop` on Linux or macOS. The compiler had a classpath too, and nothing forces the two to be equal.

There are several loaders, arranged like a family. Since Java 9 they are:

1. The **bootstrap** loader, for the core classes such as `String`.
2. The **platform** loader, for other parts of the JDK.
3. The **application** loader, for your classpath.

When a loader is asked for a class, it normally asks its **parent** first and searches itself only if the parent has nothing. Without this, a jar containing its own `java.lang.String` could replace the real one. With it, everyone gets the same core classes.

A found class is then checked for illegal instructions, and its static fields are set up on first use. After that it stays loaded, so the search happens once.

## Two errors with similar names

- **`ClassNotFoundException`**: the code asked for a class by a name in **text**, such as `Class.forName("org.example.Driver")`. The compiler could not check that text. Look for a typing mistake or a missing jar.
- **`NoClassDefFoundError`**: the class was there when you compiled, and the JVM cannot get it now. Usually a jar is missing. It can also mean that the class was found, but setting up its static fields failed earlier. Then the first error in the log is the one to read.

A third relative is `NoSuchMethodError`: the class was found, but in a different **version** from the one you compiled with. Often two libraries need different versions of a third, and only one is on the classpath.

## What Java gets in return

Late joining is also a feature. A server can load a plugin it has never seen. A database driver can be chosen by a line in a settings file. The price is that a missing part shows up late.

You can reduce that risk. Let a build tool such as Maven or Gradle collect the jars, pack them with the program, and run at least one test against the **packed** result and not only in your editor.

## A common wrong answer

"The import is missing." An `import` does not load anything and is not needed when the program runs. It only lets you write `List` and not `java.util.List`. If an import were wrong, the code would not have compiled.

## Say it in one breath

"The compiler writes only the names of other classes into a class file. The JVM looks for each class when it is first needed, by letting class loaders search the classpath, parent first. So if a jar is missing on the server, the program starts and fails later. NoClassDefFoundError means a class I compiled with is gone, and ClassNotFoundException means I asked for a name in text."
