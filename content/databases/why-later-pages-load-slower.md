+++
title = "Why does page 1 load instantly while page 10,000 of the same list is slow?"
difficulty = "easy"
important = false
tags = ["pagination", "sql", "indexing", "performance"]
author = "santhosh"

[[points]]
say = "OFFSET does not jump: the database walks through every skipped row and throws it away"
words = ["skip|throw|discard|walk|count", "every|all|each|one by one"]

[[points]]
say = "An index is sorted by value, but it does not know which entry is number 199,980"
words = ["position|number|counted|how many", "index|sorted|value"]

[[points]]
say = "Instead, remember the last row shown and ask for the rows after it"
words = ["last row|last item|last one|last value|cursor|keyset|bookmark"]

[[points]]
say = "The index can jump straight to that value, so every page costs about the same"
words = ["straight|directly|jump|seek", "same|constant|any page|every page"]

[[points]]
say = "The price is that you can go to the next page, but not jump to page 500"
words = ["next page|next and previous|cannot jump|no jump|page number|page 500"]

[why]
reason = "Two queries that return 20 rows each look equally cheap, but one of them can do thousands of times more work."
satisfies = "It shows that the cost of a query is the rows it must visit, not the rows it returns."
adds = "You can replace page numbers with a remembered position, and say what the user loses in exchange."
importance = "A list would pass every test with little data, then slow down as it grows, although it has the right index."
+++

A site shows posts, newest first, 20 per page. The query uses `LIMIT 20 OFFSET 0` for page 1 and `LIMIT 20 OFFSET 199980` for page 10,000. There is an index on the date, and both pages return 20 rows.

Why is the second one so much slower, and how do you make every page fast?

<!-- answer -->

**Short answer:** `OFFSET 199980` does not mean "start at row 199,981". It means "produce the rows in order, and throw away the first 199,980". The database really walks past all of them. The cure is to remember the last row you showed and ask for the rows **after it**. An index can jump to a value, so every page then costs about the same.

## Start from the problem

You want part of a long sorted list. The obvious way is to give a position: skip this many, then take 20. In an array that is instant, because the place of item 199,981 can be calculated.

A table is not an array. Rows have different sizes, and they are added and deleted all the time. Could the database keep a number on every row? Then one new post at the top would change the number of every post below it. One insert would become a million updates.

So an index stores no positions. It is sorted by **value**. It can quickly answer "where is 14 March, 10:05?" but not "which entry is number 199,981?". To answer that, the database must count from the start.

The way out is to stop asking for a position, and ask for a value instead.

## Use the last row as a bookmark

Suppose the last post on the current page has `created_at = 1700266667` and `id = 800001`. The next page is:

```sql
SELECT id, created_at, title
FROM   posts
WHERE  (created_at, id) < (1700266667, 800001)
ORDER  BY created_at DESC, id DESC
LIMIT  20;
```

This is called **keyset pagination**, or cursor pagination. With an index on `(created_at, id)`, the database goes down the tree to that value and reads the next 20 entries.

Why is `id` there too? Several posts can have the same time. If a page ends in the middle of such a group, the time alone cannot say which of them were already shown. Adding a unique column gives every row its own exact place.

## Both ways, measured

I made a table with 1,000,000 posts in SQLite and counted the internal steps of each query. The times are from one laptop, with the data already in memory:

| Page | Steps with OFFSET | Time | Steps with keyset | Time |
|---|---|---|---|---|
| 1 | 171 | 0.01 ms | 270 | 0.01 ms |
| 100 | 6,111 | 0.03 ms | 271 | 0.01 ms |
| 10,000 | 600,111 | 2.5 ms | 271 | 0.01 ms |
| 50,000 | 3,000,111 | 17 ms | 287 | 0.01 ms |

With `OFFSET`, each skipped row costs 3 steps. With the bookmark, the depth no longer matters.

A few milliseconds may look harmless. But this table is small and in memory, and there was one user. When the skipped rows must come from disk, or many visitors read deep pages at once, the wasted work adds up.

## OFFSET can also show the wrong rows

Positions move when data changes. You read page 1, posts 100 down to 81. Then someone publishes post 101. Now "skip 20" skips posts 101 to 82, so page 2 begins with post 81, which you have already seen. If a post is deleted instead, one post is never shown.

A bookmark does not move. "Older than post 81" means the same thing after the insert.

## Limits and trade-offs

- **No jumping.** You can go to the next page, and to the previous one with the reverse query, but not to page 500. Endless scrolling fits this well. Numbered pages do not.
- **The order must match an index.** If users can sort by five different columns, each order needs its own index.
- **A total is a separate cost.** "Page 3 of 50,000" needs a count of all matching rows, which can also be slow. Many sites show only "next".

`OFFSET` is fine for a small list, or when nobody goes beyond the first few pages. Search robots do go deep, however.

## A common mistake

"It is slow, so an index is missing." The index was there in this test. It saves the sorting, but it cannot save the counting.

## Say it in one breath

"OFFSET does not jump. The database walks through every skipped row and throws it away, because an index is sorted by value and does not know positions. So I remember the last row on the page and ask for the rows after it. The index goes straight to that value, so every page costs about the same. The price is that users can go to the next page but cannot jump to page 500."
