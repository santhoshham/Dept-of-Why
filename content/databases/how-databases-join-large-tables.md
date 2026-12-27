+++
title = "How can a database join two huge tables without comparing every pair of rows?"
difficulty = "medium"
important = false
tags = ["sql", "joins", "query-planner", "performance"]
author = "santhosh"

[[points]]
say = "A nested loop looks for matches again for every row of the first table"
words = ["nested loop|every pair|each row|every row|for each"]

[[points]]
say = "A hash join puts the smaller table in a hash table, then reads the larger one once"
words = ["hash"]

[[points]]
say = "A merge join walks through two sorted inputs side by side"
words = ["merge|sorted|sort both"]

[[points]]
say = "An indexed nested loop is best when only a few rows need a match"
words = ["few rows|small number|only a few|handful|index"]

[[points]]
say = "The planner chooses by estimated row counts, so a bad estimate can give a very slow join"
words = ["planner|optimi|estimat|statistic"]

[why]
reason = "A join is described as matching every row with every row, yet real joins of millions of rows finish in seconds."
satisfies = "It explains how the joins that correct, split-up data requires can still be fast."
adds = "You can read nested loop, hash join or merge join in a query plan and judge whether it suits the number of rows."
importance = "Splitting data into tables would seem to make large reports hopeless, and half the words in a query plan would mean nothing."
+++

A shop has 100,000 customers and 1,000,000 orders. A report lists every order with the name of its customer.

Checking every customer against every order would take 100 billion comparisons. The report finishes in seconds. What does the database do instead, and why does it not always do it the same way?

<!-- answer -->

**Short answer:** it organises one side first, so that finding a match no longer means searching. A **hash join** puts the smaller table into a hash table and reads the larger one once. A **merge join** sorts both sides and walks through them together. A **nested loop** searches again for each row, which is best when there are few rows and an index. The database estimates the cost of each and picks one.

## Start from the problem

A **join** combines rows from two tables where a value matches, here `orders.customer_id = customers.id`. The direct way is two loops: for each order, look at every customer.

That is 1,000,000 × 100,000 = 100,000,000,000 comparisons. Even at 100 million per second it takes about 17 minutes.

Nearly all of that work is wasted. The loop forgets everything between one order and the next. Order 1 reads all the customers, and order 2 reads the same customers again, in the same useless order.

An index on `customers.id` helps, because each search becomes a short walk down a tree. But that is still a million separate walks. When you need **every** row anyway, there is a better idea: prepare one side once, and let all the orders use the result.

## Method 1: hash join

Take a tiny case with three customers and four orders.

**Build.** Read the smaller table once and store each row in a **hash table**, a structure that finds a key in about one step: `1: Asha`, `2: Ravi`, `3: Meera`.

**Probe.** Read the larger table once, and look up each row:

| Order | customer_id | Look up | Output |
|---|---|---|---|
| 501 | 2 | Finds Ravi | 501, Ravi |
| 502 | 1 | Finds Asha | 502, Asha |
| 503 | 2 | Finds Ravi | 503, Ravi |
| 504 | 1 | Finds Asha | 504, Asha |

Three inserts and four lookups. No order ever looked at Meera.

For the real tables it is 100,000 inserts and 1,000,000 lookups: 1.1 million steps instead of 100 billion. The multiplication has become an addition.

The smaller table goes into the hash table because that part should fit in memory. If it does not fit, the database splits both tables into matching parts on disk and joins them part by part, which is slower. Hashing also destroys order, so a hash join needs an equality condition. It cannot answer `a.price < b.price`.

## Method 2: merge join

Sort both sides by the customer id, then put one finger on each list:

- If the ids match, output the pair and move the finger on the orders.
- If they differ, move the finger that points at the smaller id.

Neither finger ever goes back, so this also takes about 1.1 million steps. Sorting costs extra, but the data may already be in order because it comes from an index, or the result may have to be sorted anyway.

## Method 3: nested loop with an index

The simple loop is not a bad method. It is bad at large numbers. Change the report to "show today's 5 orders", and five short index walks beat building a hash table of 100,000 customers.

| Method | Best when | Weak point |
|---|---|---|
| Nested loop with an index | Few rows need a match | Repeats the search for each row |
| Hash join | Many rows, joined on equality | Needs memory, and must read a whole side before the first result |
| Merge join | Both sides already sorted | Sorting is expensive if they are not |

## Who chooses?

The **query planner** estimates how many rows each side will produce and picks the cheapest plan. So its weak point is the estimate. If it expects 5 rows and gets 500,000, the nested loop that looked perfect can run for a very long time. When a join is suddenly slow, run `EXPLAIN ANALYZE` in PostgreSQL and compare the estimated rows with the actual ones.

Not every system has all three. PostgreSQL does. MySQL added hash joins in version 8.0.18. SQLite uses only nested loops, and may build a temporary index to help them.

## A common wrong answer

"Joins are slow, so avoid them." A join is slow when the database has to search again and again, for example because an index is missing, or when the planner guesses wrong. A join that finds five rows through an index is among the cheapest things a database does.

## Say it in one breath

"Comparing every pair repeats the same search for every row, so the database prepares one side first. A hash join puts the smaller table in a hash table and reads the larger one once, and a merge join walks through two sorted inputs. For a few rows, a nested loop with an index is better. The planner picks using estimated row counts, so a bad estimate means a slow join."
