+++
title = "What is a deadlock, and why can code with correct locks get stuck forever?"
difficulty = "medium"
important = true
tags = ["concurrency", "locks"]
author = "santhosh"

[[points]]
say = "A deadlock is threads each waiting for something another one holds, so none of them can ever continue"
words = ["each other|another|forever|never|stuck|none of them|indefinitely|cannot continue|can t continue|cannot proceed|can t proceed|no progress"]

[[points]]
say = "Condition 1, mutual exclusion: a resource can be held by only one thread at a time"
words = ["mutual exclusion|mutually exclusive|exclusive|one thread at a time|only one thread"]

[[points]]
say = "Condition 2, hold and wait: a thread keeps what it holds while it waits for more"
words = ["hold and wait|holds and waits|holding and waiting|hold wait|while holding|while it waits|while waiting"]

[[points]]
say = "Condition 3, no preemption: a resource cannot be taken away from the thread that holds it"
words = ["preempt|pre empt|taken away|take away|forcibly|by force"]

[[points]]
say = "Condition 4, circular wait: the waiting forms a circle, each thread waiting for the next"
words = ["circular|circle|cycle|cyclic"]

[[points]]
say = "Prevent it by making every thread take its locks in the same order, which makes a circular wait impossible"
words = ["order|hierarch|same sequence"]

[why]
reason = "Locks fix lost updates but bring a new failure: a program that stops for good without crashing or printing an error."
satisfies = "It covers what goes wrong when threads need more than one shared resource at the same time."
adds = "You can draw who waits for whom, find the circle, and remove it by choosing one order for taking locks."
importance = "Without it, readers would learn to add locks without learning that the order they are taken in can freeze the whole program."
+++

A banking program locks both accounts before it moves money. It passes every test. One day, two transfers stop halfway and never finish. There is no crash and no error message.

What has happened, what has to be true for it to happen, and how would you prevent it in real code?

<!-- answer -->

**Short answer:** a **deadlock** is when two or more threads are each waiting for something that another one of them is holding, so none of them can ever continue. It needs four conditions to be true at the same time: mutual exclusion, hold and wait, no preemption and circular wait. In real code, the usual prevention is to make every thread take its locks in the same order.

## Start from the problem

A bank program moves money between accounts using many threads. If two threads change one balance at the same moment, money can vanish, so the program needs a **lock**: only one thread holds it at a time, and any other thread that asks for it has to wait.

- **Use one lock for the whole bank.** This is safe and cannot deadlock. But a transfer between two people now blocks every other customer, so all the other threads stand still.
- **Give each account its own lock.** Now unrelated transfers run at the same time.

The second design is the natural choice, but a transfer changes **two** accounts, so it needs two locks. It cannot take both in one instant. It takes one and then asks for the other, and so there is a moment when it **holds something while waiting for something else**. If the thread it waits for is in the same position, neither will ever let go.

Nobody wrote a wrong line. The problem is in how the lines meet.

## Watch a deadlock happen

Each transfer locks the account the money leaves, then the one it goes to.

Thread A transfers from account 1 to account 2. At the same moment, Thread B transfers from account 2 to account 1.

| Time | Thread A (1 to 2) | Thread B (2 to 1) | Who holds what |
|---|---|---|---|
| 1 | Locks account 1 | Has not started yet | A holds 1 |
| 2 | Paused | Locks account 2 | A holds 1, B holds 2 |
| 3 | Asks for account 2. B has it, so A waits | Paused | A holds 1 and waits for 2 |
| 4 | Still waiting | Asks for account 1. A has it, so B waits | Each one waits for the other |

A will release account 1 only after it gets account 2. B will release account 2 only after it gets account 1. Neither can happen, so both threads wait forever. The program does not crash and prints no error. The two threads stop for good, and so does any other thread that later needs account 1 or account 2.

Like a race condition, this depends on timing. If A had taken both locks before B started, nothing would have gone wrong.

## The four conditions

These are called the Coffman conditions. A deadlock needs all four at once.

| Condition | What it means | In the example |
|---|---|---|
| Mutual exclusion | A resource can be held by only one thread at a time | Only one thread can lock an account |
| Hold and wait | A thread keeps what it holds while it waits for more | A keeps account 1 while it waits for account 2 |
| No preemption | A resource cannot be taken away from a thread; the thread must release it itself | Nobody can force A to give up account 1 |
| Circular wait | The waiting forms a circle: each thread waits for the next, and the last waits for the first | A waits for B, and B waits for A |

Because all four are needed, you prevent deadlock by making any one of them impossible.

## How to prevent it in code

| Fix | Condition it removes | How it works |
|---|---|---|
| Lock ordering | Circular wait | Every thread takes locks in the same fixed order, for example the lower account number first. This is the most common fix. |
| Take all locks at once | Hold and wait | A thread gets every lock it needs in one step, or none of them, so it never waits while holding one. |
| Try-lock with a timeout | No preemption | If the second lock does not come within a short time, the thread releases the first, waits a moment and starts again. |
| Share less | Mutual exclusion | Give each thread its own data, or pass messages between threads, so there are fewer locks to take. |

Here is lock ordering in the example. Both threads now ask for account 1 first. B asks while A has it, so B waits, but B holds nothing. A takes account 2, finishes and releases both. Then B runs. No circle can form.

```java
class Account {
    final int id;                          // unique for every account
    int balance;
    Account(int id, int balance) { this.id = id; this.balance = balance; }
}

class Bank {
    // Can deadlock: A locks 1 then 2, while B locks 2 then 1.
    static void unsafeTransfer(Account from, Account to, int amount) {
        synchronized (from) {              // lock the first account
            synchronized (to) {            // wait for the second while holding the first
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }

    // Cannot deadlock: every thread locks the smaller id first.
    static void safeTransfer(Account from, Account to, int amount) {
        Account first  = from.id < to.id ? from : to;    // the account with the smaller id
        Account second = from.id < to.id ? to : from;    // the account with the larger id
        synchronized (first) {
            synchronized (second) {
                from.balance -= amount;
                to.balance += amount;
            }
        }
    }
}
```

## Other ways systems deal with it

- **Avoidance**: before it grants a resource, the system checks that every thread could still finish afterwards (the Banker's algorithm). It must know in advance the most each thread will ever ask for, so it is rare outside textbooks.
- **Detection and recovery**: let deadlocks happen, look for a circle of waiting threads, and break it by stopping one of them. Databases such as PostgreSQL and MySQL do this: they cancel one of the transactions with an error, and the application runs it again.

## Terms that get mixed up

| Term | Are the threads running? | What goes wrong |
|---|---|---|
| Deadlock | No. They are all asleep, waiting | Each one waits for another, and nothing ever changes |
| Livelock | Yes. They are busy | They keep reacting to each other but finish no work. Example: two threads using try-lock both release and try again at the same moment, again and again. A random wait before each retry fixes it |
| Starvation | The others are, but one is not | One thread never gets the resource because others always get it first. The rest of the system still makes progress |

## Say it in one breath

"A deadlock is a set of threads each waiting for a lock that another one holds, so none of them can continue. It needs four conditions together: mutual exclusion, hold and wait, no preemption and circular wait. I prevent it by always taking locks in the same order, which makes a circular wait impossible."
