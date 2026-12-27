+++
title = "Why does adding one cache server move almost every key, and how does consistent hashing stop it?"
difficulty = "hard"
important = false
tags = ["distributed-systems", "hashing", "partitioning"]
author = "santhosh"

[[points]]
say = "Servers and keys are hashed onto the same ring: a circle of hash values"
words = ["ring|circle|circular"]

[[points]]
say = "A key belongs to the first server you meet moving clockwise from the key"
words = ["clockwise|next server|first server|nearest server|closest server|successor|next node|first node"]

[[points]]
say = "Adding or removing a server moves only the keys next to it on the ring, about 1/N of them"
words = ["only the|only a|only those|only keys|only its|only one|1 n|one in n|fraction|small|few|neighbo|minimal"]

[[points]]
say = "Virtual nodes put each server on the ring many times"
words = ["many times|multiple times|several times|many positions|multiple positions|several positions|many points|multiple points|many places|multiple places|more than once|hundreds"]

[[points]]
say = "That spreads the load evenly, and a failed server's keys are shared among many servers, not passed to one neighbour"
words = ["evenly|even load|even distribution|load is even|more even|equal|balanc|uniform|fair|skew|smooth"]

[why]
reason = "The obvious way to spread keys over servers works until the number of servers changes, and it always changes."
satisfies = "Explains how data can be split over many machines and still survive a machine joining or leaving."
adds = "You can trace which keys move when a server joins, and say why each server needs many places on the ring."
importance = "Without it, adding a server to help an overloaded cache could empty the cache and overload the database."
+++

You spread cache keys across N servers with `hash(key) % N`. When one server is added or removed, almost every key moves to a different server and the cache is effectively emptied.

How does consistent hashing avoid this, and what are virtual nodes for?

<!-- answer -->

**Short answer:** **consistent hashing** places the servers and the keys on the same circle of hash values, called a **ring**, and a key belongs to the first server you meet when you move clockwise from the key. When a server is added or removed, only the keys next to it on the ring change owner, about `1/N` of them, and every other key stays where it was. **Virtual nodes** put each server on the ring many times, so that the load is spread evenly.

## Start from the problem

The keys no longer fit on one server, so every client must be able to work out which server holds a key. One idea is a big list that says where each key lives. But that list has an entry for every key, and every request would have to ask it first. It is better to calculate the answer.

A **hash function** turns a key such as `user:1` into a number. `hash % N` is the remainder when that number is divided by N, and the remainder is used as the server number. Here are five keys, spread over 3 servers and then over 4 servers:

| Key | Its hash | Server when N = 3 (`hash % 3`) | Server when N = 4 (`hash % 4`) | Did it move? |
|---|---|---|---|---|
| `user:1` | 5 | 2 | 1 | Yes |
| `user:2` | 15 | 0 | 3 | Yes |
| `user:3` | 50 | 2 | 2 | No |
| `user:4` | 65 | 2 | 1 | Yes |
| `user:5` | 90 | 0 | 2 | Yes |

One server was added, and four of the five keys moved. `N` is part of the formula, so changing `N` changes the answer for almost every key. In general, going from 3 servers to 4 moves about three quarters of the keys. In a cache, every moved key is a miss, so most requests suddenly go to the database.

The new server only needed a quarter of the keys. So we want a rule in which the number of servers does not appear, and a new server takes keys without disturbing the rest.

## The ring

Take the hash values from 0 to 99 and bend them into a circle, so that 0 comes again after 99. Real systems use a much larger range, but the idea is the same.

1. Hash each server's name to get its position on the ring. Say server A lands on 10, B on 20 and C on 70.
2. Hash each key in the same way.
3. From the key's position, move clockwise (towards larger numbers) until you reach a server. That server owns the key. If you pass 99, continue from 0.

```text
positions:  0     10    20                             70                99
servers:    +-----A-----B------------------------------C-----------------+  (0 comes again after 99)
               ^     ^                     ^        ^               ^
key hashes:    5     15                    50       65              90
```

Now add a fourth server, D, which lands on 60:

| Key | Its hash | Owner with A, B and C | Owner after D joins at 60 | Did it move? |
|---|---|---|---|---|
| `user:1` | 5 | A, at 10 | A | No |
| `user:2` | 15 | B, at 20 | B | No |
| `user:3` | 50 | C, at 70 | D, because 60 now comes before 70 | Yes |
| `user:4` | 65 | C, at 70 | C | No |
| `user:5` | 90 | A, because no server lies between 90 and 99, so the search continues from 0 and reaches 10 | A | No |

Only one key moved, and it moved to the new server. D took over the positions 21 to 60, which belonged to C before.

Removing a server works the same way in reverse. If B now leaves, its positions (11 to 20) pass to the next server clockwise, which is D at 60. So `user:2` moves to D, and no other key moves.

On average, the server that joins or leaves is responsible for about `1/N` of the keys, where N counts that server, and only those keys move.

## Virtual nodes

Look again at the first ring, with only A, B and C. C owns positions 21 to 70, which is half of the ring. B owns only 11 to 20. With one position for each server, the shares depend on luck. A failure makes it worse: the whole load of the failed server lands on one neighbour, which may then fail as well.

The fix is to place each server on the ring many times. For example, give server A 100 positions by hashing `A#0`, `A#1` and so on up to `A#99`. Each position is called a **virtual node**. This helps in two ways:

- With hundreds of positions scattered around the ring, the total share of each server comes out close to equal.
- When a server leaves, its 100 small pieces pass to many different servers, not to one.

## In code

```java
import java.util.Map;
import java.util.TreeMap;

class HashRing {
    private static final int VIRTUAL_NODES = 100;
    private final TreeMap<Integer, String> ring = new TreeMap<>();   // position -> server

    void addServer(String server) {
        for (int i = 0; i < VIRTUAL_NODES; i++) {
            ring.put(hash(server + "#" + i), server);
        }
    }

    void removeServer(String server) {
        for (int i = 0; i < VIRTUAL_NODES; i++) {
            ring.remove(hash(server + "#" + i));
        }
    }

    String serverFor(String key) {
        if (ring.isEmpty()) return null;
        Map.Entry<Integer, String> entry = ring.ceilingEntry(hash(key));   // first position at or after the key
        if (entry == null) entry = ring.firstEntry();                      // passed the end: wrap around
        return entry.getValue();
    }

    private int hash(String s) {
        int h = s.hashCode();                 // on its own this gives A#1 and A#2 neighbouring numbers
        h ^= h >>> 16;  h *= 0x85ebca6b;      // so mix the bits until similar names land far apart
        h ^= h >>> 13;  h *= 0xc2b2ae35;
        return h ^ (h >>> 16);
    }
}
```

A `TreeMap` keeps its keys sorted, so `ceilingEntry` finds the first position at or after the key's hash in O(log n) time for n positions. A production version must also handle two virtual nodes that land on the same position.

With this code, servers A, B and C owned 32.5%, 32.2% and 35.3% of the ring. Adding D then moved 22% of 100,000 test keys, against 75% with `hash % N`.

## A common mistake

**Expecting the ring to balance traffic.** It balances the number of keys. One very popular key still overloads the server that owns it.

## Say it in one breath

"Servers and keys are hashed onto the same ring, and a key belongs to the first server clockwise from it. Adding or removing a server moves only the keys in that server's part of the ring, about one in N, where modulo hashing would move almost all of them. Virtual nodes put each server on the ring many times, so the load is even and a failed server's keys are shared among the others."
