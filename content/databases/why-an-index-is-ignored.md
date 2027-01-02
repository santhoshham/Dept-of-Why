+++
title = "You added an index, but the query is still slow. Why does the database ignore it?"
difficulty = "medium"
important = false
tags = ["indexing", "query-planner", "performance"]
author = "santhosh"

[[points]]
say = "The database estimates the cost of each way to run the query and picks the cheapest"
words = ["estimat|planner|optimi|cheap|cost"]

[[points]]
say = "If a large part of the table matches, reading the whole table is faster than jumping back and forth"
words = ["large part|most of|most rows|many rows|too many|half the|whole table|full scan"]

[[points]]
say = "A function on the column hides it from the index, because the index stores the original values"
words = ["function|lower|calculat"]

[[points]]
say = "Order matters: a pattern starting with %, or skipping the first column of an index, cannot use the sort order"
words = ["first column|leftmost|starting with|starts with|leading|wildcard|sort order|beginning"]

[[points]]
say = "Use EXPLAIN to see what the database really does"
words = ["explain|query plan"]

[why]
reason = "Adding an index and seeing no improvement is common, and it looks like a fault in the database until you see its reasoning."
satisfies = "It shows that the fastest route depends on the data, so the database must estimate the cost of each route before choosing."
adds = "You can read a query plan, tell cannot use the index from not worth using it, and choose the matching fix."
importance = "People would answer every slow query with one more index, and pay for it on every write without gaining anything."
+++

A `users` table has an index on `email` and another on `(last, first)`. This query still reads every row:

```sql
SELECT * FROM users WHERE LOWER(email) = 'sam@example.com';
```

Why is the index not used, what other situations cause this, and how do you find out?

<!-- answer -->

**Short answer:** an index is a **sorted** copy of a column. It helps only if the query can use that sort order, and only if it saves work. Here the index stores `email`, but the query asks for `LOWER(email)`, which is a different value. In other cases the index would work, but the database calculates that reading the whole table is cheaper.

## Start from the problem

It would be simple if the database always used an index when one exists. Two things make that a bad rule.

First, an index is only a sorted list, and sorting helps one kind of search. Think of a phone book sorted by last name. Finding "Kumar" is quick. Finding everyone whose **first** name is "Sam" means reading the whole book, although it is perfectly sorted.

Second, an index is a detour. It tells you where a row is, and then you still have to go and fetch that row. For one row the detour saves a huge amount of work. For half the table it adds work.

You could let the programmer name the index in every query. But the best choice changes as the data grows, and the query text does not. So the database decides again from what it knows about the data. The part that decides is the **query planner** (also called the optimizer), and it asks:

1. **Can** this index answer the condition?
2. Is it **cheaper** than reading the whole table?

## When the index cannot be used

I created a table with 20,000 users in SQLite and asked for the plan of each query. `SEARCH` means it used the index, and `SCAN` means it read every row:

| Condition | Plan | Why |
|---|---|---|
| `email = 'u5@example.com'` | SEARCH | Exactly how the index is sorted |
| `LOWER(email) = 'u5@example.com'` | SCAN | The index holds the original values, not the lowercase ones |
| `email LIKE '%@example.com'` | SCAN | The beginning is unknown, and the sorting starts at the beginning |
| `last = 'L5'` | SEARCH | `last` is the first column of the index `(last, first)` |
| `first = 'F5'` | SCAN | Skips the first column, like searching the phone book by first name |

Another cause is **mixed types**. In MySQL, comparing a text column with a number (`phone = 12345`) makes it convert every row, so the index is useless. Write `phone = '12345'`.

## When the index could work but is not worth it

Say 60% of 1,000,000 users live in India and you search for `country = 'IN'`.

- **With the index:** find 600,000 entries, and for each one jump to the row in the table. Those jumps go all over the place.
- **Without it:** read the table from start to end, once.

Reading in order is much cheaper per row than jumping, so the full scan wins. The same index is excellent for a country with 50 users. A tiny table is similar: reading it all is already instant.

The planner has to guess how many rows will match, using **statistics** it collected earlier. If they are out of date, the guess is wrong, and so is the plan.

## How to find out

Put `EXPLAIN` in front of the query. In PostgreSQL and MySQL 8, `EXPLAIN ANALYZE` also **runs** the query and shows the real row counts and times. Be careful with it on queries that change data.

Look for a scan over a large table, and for a big difference between estimated and actual rows.

## How to fix it

- **Function on the column:** store the value in lowercase, or index the expression. In PostgreSQL and SQLite: `CREATE INDEX idx_lower ON users (LOWER(email));`
- **Wrong column order:** put the column you always filter by first, or add another index.
- **`LIKE '%word%'`:** use full-text search or a trigram index.
- **Old statistics:** run `ANALYZE`.
- **Too many rows match:** index two columns together, such as `(country, city)`, so that each search matches fewer rows.

## A common mistake

Adding an index for every column. Each index must be updated on every insert, so writes become slower, and the planner still may not use it. Look at the plan first, then add the index the query needs.

## Say it in one breath

"An index is a sorted copy of a column, so it only helps if the query can use that order. A function on the column, a pattern starting with a wildcard, or skipping the first column of the index breaks that. And if most rows match, the planner estimates that a full scan is cheaper. I check with EXPLAIN."
