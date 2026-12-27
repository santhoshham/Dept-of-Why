+++
title = "How can many servers create unique ids without asking each other?"
difficulty = "medium"
important = false
tags = ["distributed-systems", "system-design", "scalability", "uuid"]
author = "santhosh"

[[points]]
say = "One shared counter works, but every new id then waits for it, and nothing can be created when it is down"
words = ["counter|one database|central|auto increment", "wait|down|slow|bottleneck|single point|fail"]

[[points]]
say = "Two ids differ if any part of them differs, so put a unique server number inside each id"
words = ["server number|machine number|server id|machine id|node id|worker id|number of the server|own number|own part"]

[[points]]
say = "Add the time and a small counter, so one server never repeats itself"
words = ["time|clock|millisecond", "count|sequence"]

[[points]]
say = "Or use so many random bits that a clash is practically impossible, as in a UUID"
words = ["random|uuid"]

[[points]]
say = "Ids that start with the time sort roughly by age, but a clock that jumps back can cause a repeat"
words = ["sort|order|backward|jumps back|goes back|moves back|set back|wrong clock"]

[why]
reason = "Counting 1, 2, 3 is so natural that the hidden need for one shared counter is easy to miss."
satisfies = "Shows how to avoid coordination: agree on something once, and then work independently."
adds = "You can build an id from time, server number and count, and choose between that and a random one."
importance = "Without it, one id counter could stay the part that every server in a large system must wait for."
+++

A messaging service runs on many servers, and each one creates thousands of messages per second. Every message needs an id that no other message will ever have, on any server.

How can the servers create ids at full speed without contacting a common counter each time, and still never clash?

<!-- answer -->

**Short answer:** two ids are different as soon as **one part** of them is different. So give each server its own number and put that number inside every id it makes. Servers can then never clash with each other, and each one only has to avoid repeating itself, using the time and a small counter. The other way is to pick a random number so large that a clash will practically never happen.

## Start from the problem

With one database, ids are easy: it keeps a counter and hands out 1, 2, 3. With many servers, each new message must first ask that counter over the network. Every id costs a round trip, and when the counter is down, nobody can create anything.

Let each server count for itself? Then server A and server B both produce 1, 2, 3, and everything clashes.

Give A the odd numbers and B the even ones? This works, until you add a third server and have to change the rule on machines that are running.

Look at why the shared counter was needed. The servers asked it only to learn **what the others had already used**. If an id contains something that no other server can write, there is nothing to ask. The servers agree **once**, when they start, on who has which number. After that they need no contact.

## Build one id from three parts

A well-known layout is **Snowflake**, published by Twitter in 2010. It fits into a 64-bit whole number:

| Part | Size | What it prevents |
|---|---|---|
| Time in milliseconds, since a chosen start date | 41 bits | The same server repeating an id at a later time |
| Server number | 10 bits, so 1,024 servers | Two servers making the same id |
| Counter that starts at 0 in every millisecond | 12 bits, so 4,096 values | One server repeating an id within a millisecond |

The parts are joined by moving each one to its own place:

```python
def make_id(ms, server, count):
    return (ms << 22) | (server << 12) | count   # 22 = 10 + 12 bits to the right of the time
```

```java
static long makeId(long ms, long server, long count) {
    return (ms << 22) | (server << 12) | count;   // 22 = 10 + 12 bits to the right of the time
}
```

```rust
fn make_id(ms: u64, server: u64, count: u64) -> u64 {
    (ms << 22) | (server << 12) | count   // 22 = 10 + 12 bits to the right of the time
}
```

Now follow four messages:

| Time (ms) | Server | Count | Id |
|---|---|---|---|
| 123456789 | 5 | 0 | 517815303950336 |
| 123456789 | 5 | 1 | 517815303950337 |
| 123456789 | 6 | 0 | 517815303954432 |
| 123456790 | 5 | 0 | 517815308144640 |

The first and third messages were created in the same millisecond with the same count, and still differ, because the server number differs. No message was sent between the servers.

The time is on the **left** for a reason. The left part of a number decides which of two numbers is larger, so sorting by id also sorts roughly by age. New rows then go near the end of a database index and not into random places.

If a server needs more than 4,096 ids in one millisecond, it waits for the next one. 41 bits of milliseconds last about 69 years.

## The other way: a very large random number

A **UUID version 4** has 122 random bits. Nothing has to be agreed, not even a server number. A clash is possible in theory. But after a billion ids, the chance that any two are equal is about 1 in 10 billion billion (1 in 10^19).

| Question | Time, server, count | Random (UUID v4) |
|---|---|---|
| What must be arranged? | Each server needs its own number | Nothing, only a good source of randomness |
| Size | 64 bits | 128 bits |
| Sorted by age? | Roughly | No |
| What does it reveal? | When and where it was made | Nothing |

**UUID version 7** is a mix: it starts with the time and fills the rest mostly with random bits.

## Limits

- **Clocks can go backwards.** Computers correct their clocks. If a clock is set back, a server can enter a millisecond it has already used and repeat an id. A careful generator remembers the last time it used, and waits or stops.
- **The order is not exact.** Clocks on two servers differ slightly, so a smaller id does not prove that a message is older.
- **Two servers with the same number** break everything, so handing out the numbers needs care.

## A common mistake

Sending such an id to a web page as a number. JavaScript numbers are exact only up to 2^53. The id 517815304179732482 is shown as 517815304179732500, so the page asks for the wrong message. Send large ids as text.

## Say it in one breath

"A single shared counter works, but every id has to wait for it, and it can go down. Instead I give each server its own number once, and build the id from the time, the server number and a small counter, so no two ids have all parts equal. Or I use a UUID, with so many random bits that a clash is practically impossible. Putting the time first makes ids sort roughly by age, but the generator must handle a clock that goes back."
