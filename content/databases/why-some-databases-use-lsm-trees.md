+++
title = "Why do some databases never update data in place, and use LSM trees instead of B-trees?"
difficulty = "hard"
important = false
tags = ["lsm-tree", "b-tree", "storage", "performance"]
author = "santhosh"

[[points]]
say = "A B-tree updates pages in place, so a small random change can rewrite a whole page"
words = ["in place|whole page|scattered|random"]

[[points]]
say = "An LSM tree collects writes in sorted order in memory, then writes them out as one file"
words = ["memory|memtable", "sorted|in order|one file|sequential|batch|flush"]

[[points]]
say = "The files are never changed, so the newest version of a key wins"
words = ["newest|latest|most recent|never change|immutable|never modif"]

[[points]]
say = "Reads may have to check several files, and Bloom filters skip most of them"
words = ["several files|many files|multiple files|more files|each file|bloom"]

[[points]]
say = "Compaction merges files in the background and drops old versions, which costs extra disk work"
words = ["compact|merg"]

[why]
reason = "B-trees work well for most databases, so a rival design needs a reason: a flood of writes to scattered keys."
satisfies = "It shows that making writes faster is paid for somewhere else: in reads, in space or in background work."
adds = "You can predict from the mix of reads and writes which design fits, and why an LSM database is busy while idle."
importance = "Readers would think the B-tree is the only way to keep data sorted on disk, and never see the choice behind it."
+++

A company records readings from millions of sensors, around the clock. In a database built on a B-tree, the disk becomes the limit. Moving to Cassandra or RocksDB, which use an LSM tree, can take far more writes on the same hardware.

What does an LSM tree do differently, and what does it make worse?

<!-- answer -->

**Short answer:** a **B-tree** changes data in place, so each small change can mean rewriting a whole page somewhere on disk. An **LSM tree** (log-structured merge tree) never changes a file. It collects writes in memory, keeps them sorted, and writes them out together as a new file. That makes writes cheap. In exchange, a read may have to look in several files, and the database must keep merging files in the background.

## Start from the problem

To find data quickly, it must be kept in some order. A B-tree keeps sorted keys in **pages**, blocks of a fixed size, and each key has exactly one home.

Now store a 100-byte reading. Its home is one page out of millions. The database must have that page in memory, change it, and later write it back. In MySQL's InnoDB a page is 16 KB (16,384 bytes), so in the worst case 100 bytes of news cause about 160 times as much writing. If the keys arrive in random order and the data is larger than memory, nearly every write touches a different page.

What about not sorting at all? Append each reading to the end of one file. Nothing is faster to write. But finding a key means reading the whole file.

So sorting helps reads and hurts writes, because we sort **on disk, one item at a time**. But sorting in memory is cheap. What if we wait until we have many items, sort them there, and write them out in one go?

## How it works

1. A write goes into a sorted structure in memory, the **memtable**. It is also appended to a log on disk, so a crash does not lose it.
2. When the memtable is full, it is written out as one sorted file, an **SSTable** (sorted string table). That file is never changed again.
3. A read looks in the memtable first, then in the files from newest to oldest, and stops at the first match.

## Follow seven writes

The memtable here holds 3 keys. Real ones hold many megabytes.

| Write | Memtable afterwards | Files afterwards, newest first |
|---|---|---|
| mia = 10 | mia 10 | None |
| bob = 20 | bob 20, mia 10 | None |
| zoe = 30 | Full, so it is written out and emptied | File 1: bob 20, mia 10, zoe 30 |
| amy = 40 | amy 40 | File 1 |
| mia = 55 | amy 40, mia 55 | File 1 |
| leo = 60 | Full, so it is written out and emptied | File 2: amy 40, leo 60, mia 55. Then File 1 |
| bob = 25 | bob 25 | File 2, File 1 |

`mia` was updated, but File 1 still says 10. Nobody went back to change it. Now read:

| Read | Where it looks | Answer |
|---|---|---|
| bob | Memtable | 25 |
| mia | Memtable, File 2 | 55 |
| zoe | Memtable, File 2, File 1 | 30 |
| kim | Memtable, File 2, File 1 | Not found |

The newest value is always met first, so the old 10 can do no harm. But the reads for `zoe` and `kim` had to visit everything. That is the bill for the cheap writes.

## Paying the bill

**Skip files.** Each file usually has a **Bloom filter**, a small summary in memory that can say "this key is definitely not here". Most useless visits disappear. It does not help a range such as "all keys from a to m", which must combine every file that may hold such keys.

**Merge files.** A background job called **compaction** reads several files and writes one new one, keeping only the newest value of each key. Files 1 and 2 become: amy 40, bob 20, leo 60, mia 55, zoe 30. The files are already sorted, so merging needs one pass through each.

A delete is also a write. It stores a marker called a **tombstone**, which means "this key is gone". The space comes back only when compaction reaches it.

## Which one should you want?

| Question | B-tree | LSM tree |
|---|---|---|
| Many writes to random keys | Many scattered page writes | Large writes in order |
| Reading one key | One path, predictable | Perhaps several files |
| Reading a range | Follow neighbouring leaves | Combine several files |
| Background work | Little | Constant compaction |
| Examples | PostgreSQL, InnoDB, SQLite | RocksDB, Cassandra, LevelDB |

## A common wrong answer

"An LSM tree writes each piece of data only once." Compaction writes the same data again and again as it moves into larger files. The total can still be lower than for a B-tree, and the writes are large and in order. But if compaction cannot keep up, files pile up, reads slow down, and the database may have to hold back new writes.

## Say it in one breath

"A B-tree updates pages in place, so random writes rewrite whole pages all over the disk. An LSM tree sorts new writes in memory and flushes them as one sorted file that never changes, and the newest version wins. The price is that reads may check several files, helped by Bloom filters, and that compaction must keep merging files in the background."
