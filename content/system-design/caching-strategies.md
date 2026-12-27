+++
title = "Once a cache holds a second copy of your data, how do you keep that copy from being wrong?"
difficulty = "medium"
important = false
tags = ["caching", "performance", "consistency"]
author = "santhosh"

[[points]]
say = "Cache-aside: read the cache first, and on a miss load from the database and store the result in the cache"
words = ["cache aside|aside|lazy load|miss"]

[[points]]
say = "Other patterns are read-through, write-through and write-behind, where the cache itself talks to the database"
words = ["read through|write behind|write back|write through cach|write through pattern|write through strateg|write through is|write through means|use write through|with write through|or write through"]

[[points]]
say = "Give every entry a TTL (an expiry time), which puts a limit on how stale it can get"
words = ["ttl|time to live|expir|timeout"]

[[points]]
say = "On a write, change the database and then delete the cache entry, so the next read loads fresh data"
words = ["delet|remov|evict|purg|clear|drop|invalidate on|invalidate when|invalidate the entry|invalidate the key|invalidate it"]

[[points]]
say = "Two traps: a stampede when a popular entry expires, and a rare race that leaves an old value cached until the TTL removes it"
words = ["stampede|thundering|dogpile|herd|jitter|race|old value|older value"]

[why]
reason = "Adding a cache is easy, but it creates a second copy of the data that nothing keeps correct by itself."
satisfies = "Shows how a system takes repeated reads off its database, and what that costs in correctness."
adds = "You can pick a read and write pattern, and explain why deleting an entry is safer than updating it."
importance = "Without it, a cache looks like free speed, and users seeing old prices or old names would be a mystery."
+++

Your database is the bottleneck, so you add a cache such as Redis in front of it.

Which patterns can you use to read and write through the cache, and how do you stop it from serving stale data?

<!-- answer -->

**Short answer:** a **cache** keeps copies of data in memory, so most reads get a fast answer and never reach the database. The four common patterns are **cache-aside**, **read-through**, **write-through** and **write-behind**. A cached copy becomes **stale** (out of date) when the database changes, so give every entry an expiry time, called a **TTL** (time to live), and delete the entry whenever its data is changed.

## Start from the problem

A popular page is opened 1,000 times a minute, and each time the database does the same work to find the same answer. A database is also harder to copy than an application server, so it is often the first part to run out of room. The obvious fix is to do the work once and remember the answer in memory.

But now the data exists in two places, and only one of them is the truth. When the truth changes, the copy does not know. The simple answers all fall short:

- **Never cache data that can change.** Then almost nothing can be cached.
- **Keep every copy for only a second.** The copy is never very wrong, but rarely requested data is fetched again on almost every read.
- **Change both places on every write.** The database and the cache are two separate systems. A crash or an unlucky order between the two steps leaves them different.

So the design has to answer two questions: who fills the copy, and what removes it when it is out of date?

## Follow one user through the cache

The most common pattern is **cache-aside**: the application talks to both the cache and the database. Take a user with id 42 whose name is "Asha".

1. **First read.** The application asks the cache for `user:42`. Nothing is there. This is a **cache miss**. The application reads the row from the database, stores a copy in the cache with a TTL of 10 minutes, and returns "Asha". This read was slow.
2. **Second read.** The application asks the cache for `user:42` and finds the copy. This is a **cache hit**. It returns "Asha" without touching the database. This read was fast.
3. **A write.** Asha changes her name to "Asha Rao". The application saves the new name in the database, then **deletes** `user:42` from the cache.
4. **Next read.** It is a miss again, so the application reads "Asha Rao" from the database and caches it.

In code, where `cache` and `database` stand for your own client objects:

```java
User getUser(long id) {
    User user = cache.get(id);
    if (user == null) {                       // cache miss
        user = database.findUser(id);
        if (user != null) cache.put(id, user, Duration.ofMinutes(10));   // TTL of 10 minutes
    }
    return user;
}

void updateUser(User user) {
    database.save(user);                      // 1. change the real data
    cache.delete(user.getId());               // 2. remove the old copy
}
```

## The four patterns

| Pattern | How a read works | How a write works | Trade-off |
|---|---|---|---|
| Cache-aside (lazy loading) | The application checks the cache. On a miss it reads the database and fills the cache | The application writes to the database and deletes the cache entry | Simple, and only data that is asked for gets cached. The first read is slow, and an entry can be stale for a while |
| Read-through | The application asks only the cache. On a miss the cache itself loads the data from the database | Not covered. Pair it with one of the two write patterns below | Application code is simpler. The cache product must support loading from your database |
| Write-through | The application reads from the cache | The application writes to the cache, and the cache saves to the database before it confirms the write | If every write goes through the cache, it does not fall behind the database. Every write is slower, because it is saved twice |
| Write-behind (write-back) | The application reads from the cache | The application writes to the cache only. The cache saves to the database a little later, often in batches | Writes are very fast. If the cache crashes before it has saved, those writes are lost |

## How to keep the cache fresh

Removing or replacing entries that are out of date is called **invalidation**.

- **TTL.** Each entry expires after a set time. This puts a limit on staleness: with a TTL of 10 minutes, a wrong copy disappears after about 10 minutes at most. Choose the TTL per kind of data. A product description can be minutes old. An account balance cannot.
- **Delete on write.** After changing the database, delete the entry, as in step 3. The next read loads fresh data.
- **Change events.** When several services cache the same data, the service that changes it publishes an event, and each of the others deletes its own copy.

In practice, use delete on write together with a TTL. The next section shows why delete on write alone is not enough.

## The race that delete on write does not close

| Time | Request A (reads user 42) | Request B (changes the name) | What the cache holds |
|---|---|---|---|
| 1 | Gets a cache miss and reads "Asha" from the database | Has not started yet | Nothing |
| 2 | Paused before it fills the cache | Saves "Asha Rao" in the database and deletes the cache entry, which is already empty | Nothing |
| 3 | Stores its old "Asha" in the cache | Finished | "Asha" (stale) |

The database says "Asha Rao" and the cache says "Asha". No later write is coming to correct it, so only the TTL removes the wrong copy. This overlap is rare, but it does happen. The TTL also covers a simpler failure: the application saves to the database and crashes before it deletes the cache entry.

**Why delete the entry and not update it?** Two writes that arrive close together can reach the database in one order and the cache in the other. The cache then keeps the older value. Two deletes cannot go wrong in this way: whatever their order, the entry is gone, and the next read reloads it.

## Three problems to know by name

- **Cache stampede.** A popular entry expires, and hundreds of requests miss at the same moment and all query the database. Fix: let one request rebuild the entry while the others wait.
- **Many entries expiring together.** Entries loaded at the same time with the same TTL also expire at the same time. Fix: add a small random amount to each TTL.
- **Lookups for data that does not exist.** A request for an id that is not in the database misses the cache every time, so it reaches the database every time. Fix: cache the "not found" answer for a short time.

**Eviction is a different thing.** When its memory is full, the cache removes entries to make room, for example the least recently used ones (LRU). Eviction removes entries that are still correct. Invalidation removes entries that are wrong.

## Say it in one breath

"I would use cache-aside: read from the cache, and on a miss load from the database and store the result with a TTL. On a write I update the database and delete the cache entry, and the TTL catches the rare race where an old value is cached anyway. I would also protect the database from a stampede when a popular entry expires."
