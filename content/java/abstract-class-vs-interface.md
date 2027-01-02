+++
title = "Interfaces can have code now, so why does Java still need abstract classes?"
difficulty = "easy"
important = false
tags = ["oop", "inheritance", "interfaces"]
author = "santhosh"

[[points]]
say = "An abstract class can hold state: instance fields, set up by a constructor"
words = ["field|state|constructor|instance variable|member variable"]

[[points]]
say = "An interface has no instance fields and no constructor, even though its default methods have code"
words = ["no instance|no state|no field|no constructor|stateless|without state|without field|cannot hold|cannot have|can't have|can't hold|cannot store|not state|never state"]

[[points]]
say = "A class can extend only one class, but it can implement many interfaces"
words = ["only one|extend one|extends one|one class|one parent|one superclass|just one|single", "many|multiple|several|any number|more than one"]

[[points]]
say = "With two parent classes, shared state could exist twice or be set up twice: the diamond problem"
words = ["diamond|twice|two copies|two parents|duplicate|ambigu|conflict|clash"]

[[points]]
say = "If two interfaces bring the same default method, the class must override it and choose"
words = ["overrid|must choose|has to choose|class choose|class decide|compiler error|compile error|does not compile|resolve"]

[why]
reason = "Since Java 8 interfaces can contain code, so the textbook difference no longer explains why both exist."
satisfies = "It shows which rule of the language is a real limit, and which is only a habit from older versions."
adds = "You can choose between the two by asking one thing: does this shared code need its own data?"
importance = "Readers would memorise a table of differences without seeing that all of it follows from state."
+++

Before Java 8 the difference was easy: an abstract class could contain code, an interface could not. Now an interface can have `default` methods with full bodies.

So why does Java keep both? What can an abstract class do that an interface still cannot, and why was it left that way?

<!-- answer -->

**Short answer:** the difference that remains is **state**, meaning data stored in each object. An **abstract class** can have instance fields and a constructor to set them up. An **interface** cannot, even though its methods may have code. This is on purpose: a class can implement many interfaces safely exactly because none of them brings data. A class that does bring data can be extended only one at a time.

## Start from the problem

You want to share code between classes. The obvious tool is a parent class. And if one parent is good, several should be better: a `Duck` could extend both `Swimmer` and `Flyer`.

Now give both of those a common parent, `Animal`, with a field `energy`. The family tree has the shape of a diamond:

```text
          Animal (energy)
          /            \
     Swimmer          Flyer
          \            /
              Duck
```

Does a `Duck` have one `energy` or two? If one, and `Swimmer` starts it at 10 and `Flyer` starts it at 50, who wins? This is the **diamond problem**. C++ allows it and gives you extra rules to control it.

Java's designers wanted to avoid those rules. But a class still needs to be used in many roles. So they split the idea in two. One parent may bring data. Any number of others may bring only **promises**: methods the class must have. Promises cannot collide the way data can.

## Why interfaces got code later

A pure promise has a weakness: you can never add to it. If a new method is added to an interface, every class that implements it stops compiling until somebody writes that method.

Java 8 needed to add methods such as `forEach` to the collection interfaces, which are implemented by countless classes outside Java itself. The answer was the **default method**: a method in an interface with a body, used by any class that does not write its own. Old classes kept working.

So default methods were added to let interfaces **grow**, not to replace abstract classes. Fields were still left out, because fields would bring the diamond back.

## One example with both

```java
abstract class Animal {
    private int energy;                       // state: each animal stores its own

    protected Animal(int energy) {            // runs when a subclass calls super(...)
        this.energy = energy;
    }
    void spend(int amount) { energy -= amount; }
    int energy() { return energy; }
}

interface Swimmer {
    void spend(int amount);                   // promise: the class must have this
    default void move() { spend(2); }         // code, but no data of its own
}

interface Flyer {
    void spend(int amount);
    default void move() { spend(5); }
}

class Duck extends Animal implements Swimmer, Flyer {
    Duck() { super(10); }

    @Override
    public void spend(int amount) { super.spend(amount); }

    @Override
    public void move() {                      // required: two defaults have the same name
        Swimmer.super.move();                 // choose the swimming version
    }
}
```

| Line | What runs | `energy` afterwards |
|---|---|---|
| `Duck d = new Duck();` | The `Animal` constructor sets the only copy | 10 |
| `d.move();` | `Duck.move`, then `Swimmer.move`, then `spend(2)` | 8 |

`Swimmer` can use energy only by calling a method. It has nowhere to store any. So there is one `energy`, set once, by one constructor.

Both interfaces have a `move()` with a body. If `Duck` did not override it, the code would not compile. The compiler never guesses. This conflict is easy to solve because it is only about **which code to run**, and one line answers that. A conflict about data has no such easy answer.

## The differences that follow

| Question | Abstract class | Interface |
|---|---|---|
| Instance fields | Yes | No. Every field is a shared constant (`public static final`) |
| Constructor | Yes, to set up the fields | No, there is nothing to set up |
| How many per class | One | Any number |
| Methods that are not public | Yes | Only `private` helper methods |

## How to choose

Ask: **does the shared code need its own data?**

- **Yes:** use an abstract class. It can also protect that data, because `energy` is `private`.
- **No:** use an interface. A `Duck`, a `Fish` and a `Robot` can all be a `Swimmer` with nothing else in common, and each keeps its one parent free for something else.

Often you want both. In the Java library, `List` is the interface that callers use, and `AbstractList` is an abstract class that does most of the work for people writing a new kind of list.

## A common wrong answer

"An interface cannot contain any code." That was true before Java 8. Today an interface can have `default`, `static` and `private` methods with bodies. What it cannot have is state.

## Say it in one breath

"The real difference is state. An abstract class can have fields and a constructor, so a class can extend only one, because two parents with data would bring the diamond problem. An interface can have default methods but no instance fields, so a class can implement many. If two defaults clash, the class must override and choose."
