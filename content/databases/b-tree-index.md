+++
title = "How does an index find one row among millions, and why is it a B-tree?"
difficulty = "medium"
important = true
tags = ["indexing", "b-tree", "performance"]
author = "santhosh"

[[points]]
say = "Without an index the database has to read every row: a full table scan"
words = ["scan|every row|all rows|all the rows|whole table|entire table|each row|one by one|all ten million|read all"]

[[points]]
say = "An index is a sorted copy of a column, where each value points to its row"
words = ["sort|ordered|in order|pointer|points to|maps"]

[[points]]
say = "A B-tree is wide and balanced: each node is one page that holds hundreds of keys"
words = ["page|node|root|leaf|leaves|branch|balanced|wide|hundreds of keys|many keys"]

[[points]]
say = "So finding one value among millions takes only three or four page reads: O(log n)"
words = ["log|three or four|3 or 4|few|handful|shallow|small number"]

[[points]]
say = "The leaves are linked in sorted order, which makes range queries fast"
words = ["range|linked|neighbour|neighbor|sideways"]

[[points]]
say = "The cost: every write must also update the index, and the index takes extra space"
words = ["write|insert|updat|space|storage|memory"]

[why]
reason = "Finding one email in ten million rows feels instant, although the rows themselves are in no useful order."
satisfies = "It explains the main tool for fast reads, and why its shape comes from the way storage is read in whole pages."
adds = "You can estimate how many page reads a lookup needs, and weigh that against the slower writes the index causes."
importance = "Planner, join and LSM tree questions all assume you know what a sorted tree of pages can and cannot do quickly."
+++

This query takes several seconds on a table with ten million rows:

```sql
SELECT * FROM users WHERE email = 'sam@example.com';
```

How does an index make it fast, what does a B-tree index look like inside, and what does the index cost you?

<!-- answer -->

**Short answer:** an **index** is a separate, sorted copy of a column, where each value points to its row, so the database can find a row without reading the whole table. Most databases store an index as a **B-tree**: a wide, shallow tree that finds one value among millions in three or four steps. The cost is that every write must also update the index.

## Start from the problem

The rows of a table are not stored in order of `email`. With no index, the only way to find Sam is to read all ten million rows and compare each one. This is a **full table scan**.

Sorting would help, because in sorted data you can halve the search area at every step. But a table can be stored in only one order, and people also search by name and by date. So keep a separate sorted list of emails, each pointing to its row, like the index at the back of a book.

Two designs for that list look obvious:

- **A sorted array.** Searching is quick, but inserting `bob` means shifting every entry after it.
- **A binary search tree.** Inserting is cheap, but each node has only two branches, so ten million rows need about 24 levels, and each level can be a separate disk read.

The second problem holds the clue. Storage is read in whole blocks, never one key at a time. If a read brings thousands of bytes anyway, fill them with hundreds of keys, and let one read choose between hundreds of branches.

## Inside a B-tree

You create an index with `CREATE INDEX idx_users_email ON users (email);`.

A database reads and writes its files in fixed-size blocks called **pages** (8 KB in PostgreSQL, 16 KB in MySQL's InnoDB engine). Each node of the tree is one page, and one page holds hundreds of sorted keys.

Here is a tiny B-tree. Each name stands for a full email address.

```text
                        [ kim | sam ]                           root page
                   /          |          \
[ amy  bob  eve ] <-> [ kim  lee  raj ] <-> [ sam  tia  zoe ]   leaf pages
   |    |    |           |    |    |           |    |    |
  row  row  row         row  row  row         row  row  row     pointers to table rows
```

To find `sam`:

1. Start at the **root page**. It says: values before `kim` are under the first branch, values from `kim` up to `sam` are under the second, and `sam` or later are under the third. Take the third branch.
2. Arrive at a **leaf page**. The leaves hold every indexed value in sorted order, each with a pointer to its row. Find `sam` there.
3. Follow the pointer and read Sam's row from the table.

Two more things to know:

- The tree is **balanced**: every leaf is at the same depth, so every lookup takes the same number of steps.
- The leaves are **linked to their neighbours**. For a range such as "emails from `kim` to `sam`", the database finds `kim` and then walks sideways along the leaves.

Strictly, a tree that keeps all values in linked leaves is a B+ tree. Databases call it a B-tree.

## Why three or four steps are enough

Suppose each page holds 300 keys. For ten million rows the tree looks like this:

| Level | Pages at this level | What those pages point to |
|---|---|---|
| Root | 1 | About 112 inner pages |
| Inner (between the root and the leaves) | About 112 | About 33,334 leaf pages |
| Leaf | About 33,334 | The 10,000,000 rows |

A lookup reads 3 index pages and then 1 table page: 4 page reads, where the full scan read the whole table. Each extra level multiplies the capacity by 300, so four levels would cover about 8 billion rows. This is what "O(log n)" means in practice.

## What the index costs

- **Slower writes.** Every `INSERT` and `DELETE`, and every `UPDATE` that changes an indexed column, must change the index too. When a new key belongs in a page that is already full, the page must also be split in two.
- **More space.** The index is a second copy of the column, on disk and in memory.

So index the columns you filter, join and sort on. Do not index every column.

## What the sorted order can and cannot do

An index helps only when matching values sit together in its order. `email = 'sam@example.com'` is one walk down the tree, and a range is one walk plus a move along the leaves. Emails that **end** with `sam` are scattered everywhere, so the order is no help.

A **composite index** covers several columns, for example `(last_name, first_name)`. It is sorted by last name first, like a phone book, so it helps a search by last name, or by both names, but not by first name alone. This is the **leftmost prefix rule**. Why a database may ignore an index that looks right is a question of its own.

## Follow-up questions

- **Clustered index**: the leaves hold the table rows themselves, in key order, so a table can have only one. In MySQL's InnoDB the primary key is the clustered index, and every other index stores the primary key as its pointer.
- **Covering index**: an index that contains every column the query asks for, so the database answers from the index and skips the table.
- **Hash index**: finds exact matches quickly but keeps no order, so it cannot serve ranges or sorting.

## Say it in one breath

"An index is a sorted structure that maps a column's values to their rows, so the database does not scan the whole table. A B-tree keeps hundreds of keys in each page, so even ten million rows are three or four page reads away, and its linked leaves make range queries fast. The price is slower writes and extra space, so I index only the columns I search, join or sort on."
