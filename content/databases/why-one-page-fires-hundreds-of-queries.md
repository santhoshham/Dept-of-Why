+++
title = "Why can loading one list send a hundred queries to the database? The N+1 problem"
difficulty = "easy"
important = true
tags = ["n-plus-one", "orm", "sql", "performance"]
author = "santhosh"

[[points]]
say = "One query loads the list, and then one more query runs for each item in it"
words = ["one query|first query|1 query|single query", "each|every|per item|per post|per row|n more"]

[[points]]
say = "Each query is fast, but each one also pays for a trip over the network and back"
words = ["round trip|network|trip|travel|latency|waiting"]

[[points]]
say = "An ORM hides it: reading a field that looks like memory quietly runs a query"
words = ["orm|lazy|hidden|hides|quietly|looks like"]

[[points]]
say = "Fix it by asking for everything together: a join, or a second query with all the ids"
words = ["join|in list|all the ids|all ids|together|batch|eager|two queries"]

[[points]]
say = "Find it by counting the queries per page, because no single query looks slow"
words = ["count|number of queries|how many queries|log"]

[why]
reason = "The code is a plain loop and every query is fast, so nothing in sight explains why the page is slow."
satisfies = "It covers the cost that lies between the program and the database, which no index can remove."
adds = "You can spot a query hidden in a loop, and choose between a join and a second query with a list of ids."
importance = "People would tune queries that already take under a millisecond, and never notice that there are a hundred of them."
+++

A page lists 100 posts, each with the name of its author. The code loads the posts, then loops over them and prints `post.author.name`. Every query in the log takes less than a millisecond, but the page is slow.

What is happening, and why did nobody notice it while writing the code?

<!-- answer -->

**Short answer:** the first query loads the posts. Then, inside the loop, each `post.author` sends **another** query to fetch one author. That is 1 query for the list and N for its items: 101 queries for one page. Each is fast, but each also makes a trip to the database and back. Ask for all the authors at once and you need one or two queries.

## Start from the problem

A program holds objects: a post has an author. A relational database holds rows in separate tables: a post has an `author_id`. Something must translate between them. Many programs use an **ORM** (object-relational mapper), a library that turns rows into objects.

When you load a post, what should the ORM do about its author?

- **Always load it.** But an author has posts, posts have comments, and comments have authors. Loading one post could pull in half the database.
- **Never load it.** Then you must write every extra query yourself, which is the work the ORM was meant to remove.

So many ORMs choose a middle way: load the author **when somebody first reads it**. This is **lazy loading**. For one post it is ideal. You pay only for what you use.

In a loop the same choice becomes a trap. The ORM sees one request for one author, then another one. It cannot know that 99 more are coming. Only you know that, because you wrote the loop.

## Follow the queries

```sql
SELECT id, title, author_id FROM posts ORDER BY id DESC LIMIT 100;
SELECT name FROM authors WHERE id = 21;
SELECT name FROM authors WHERE id = 20;
SELECT name FROM authors WHERE id = 19;
-- and 97 more
```

I built this in SQLite with 100 posts by 40 different authors, and counted the queries for three ways to get the same result. The last column is calculated: it assumes that one trip to a database on another machine and back takes 1 ms.

| Method | Queries | Waiting for the network |
|---|---|---|
| One query per post, in the loop | 101 | 101 ms |
| Posts first, then all authors in one query | 2 | 2 ms |
| One query with a join | 1 | 1 ms |

The database hardly worked in any of them. The time went into asking, waiting and asking again. It is like going to the shop 100 times for one egg each.

An index does not help here. It makes the search inside the database faster, but the search was never the slow part.

## Two ways to ask once

**A join** lets the database combine the tables:

```sql
SELECT p.title, a.name
FROM   posts p JOIN authors a ON a.id = p.author_id
ORDER  BY p.id DESC LIMIT 100;
```

**A second query with a list** collects the ids first, then asks for them together: `WHERE id IN (21, 20, 19, ...)`. The program matches authors to posts in memory.

Which one? Each post has one author, so a join is natural. But suppose each of the 100 posts has 50 comments. A join returns 5,000 rows, and every post's title and text is repeated 50 times. Two queries send each post once.

ORMs offer both, usually under the name **eager loading**: you say in advance what you will need.

## Limits and trade-offs

- **Do not load everything early.** If the page never shows the author, eager loading is wasted work.
- **It depends on distance.** SQLite runs inside your program, so there is no network trip, and many small queries cost much less. The problem is worst when the database is far away.
- **It is not only about databases.** Calling another service once per item in a loop has the same shape and the same cure: one call that accepts many ids.

## A common mistake

Looking for a slow query. There is none, so a slow-query log stays empty. And with 5 posts on a test machine, 6 local queries feel instant. The cost grows with the length of the list.

Look at the **number** of queries for each page instead. If it grows when the list grows, you have found it. Some teams write a test that fails when a page uses more than a fixed number.

## Say it in one breath

"One query loads the list, and then the loop runs one more query for each item. Each is fast, but each pays for a network round trip, so a hundred of them are slow. An ORM hides this, because lazy loading makes a query look like reading a field. I fix it by fetching everything together, with a join or a second query for all the ids, and I find it by counting queries per page."
