+++
title = "Why do analytics databases store each column separately instead of keeping rows together?"
difficulty = "medium"
important = false
tags = ["columnar", "storage", "analytics", "performance"]
author = "santhosh"

[[points]]
say = "A report reads a few columns of very many rows, while an application reads whole rows, a few at a time"
words = ["few columns|two columns|one column|some columns|only the columns", "many rows|millions|all rows|every row|whole row"]

[[points]]
say = "Storage is read in blocks, so in a row store the unused columns are read too"
words = ["block|page|unused|not needed|does not need|unneeded|drags"]

[[points]]
say = "In a column store each column lies together, so a query reads only the columns it names"
words = ["only the columns|skip|column lies|columns it needs|column together|each column"]

[[points]]
say = "Similar values next to each other compress much better"
words = ["compress|smaller|run length"]

[[points]]
say = "The price: adding, changing or fetching one row touches every column"
words = ["one row|single row|single insert|update"]

[why]
reason = "A table looks the same in both kinds of database, so it is surprising that a report can be many times faster in one."
satisfies = "It shows that the order of bytes on disk must be chosen for one kind of question, at the expense of the other."
adds = "You can estimate how much a query must read in each layout, and tell which workload belongs in which database."
importance = "Without it, running a second database such as ClickHouse or BigQuery beside PostgreSQL looks like pointless duplication."
+++

A shop keeps a million orders in its normal database. Showing one order is instant. But "total sales in India" reads the whole table and slows everyone down. The same report on the same data is far faster in a database such as ClickHouse or BigQuery.

Both hold the same table. What do they do differently on disk?

<!-- answer -->

**Short answer:** a normal database is a **row store**: all the values of one order lie next to each other. An analytics database is a **column store**: all the amounts lie together, then all the countries, and so on. A report uses a few columns of very many rows, so it reads only those columns and skips the rest. The price is that working with **one** row now touches many places.

## Start from the problem

A table has two directions, rows and columns. A disk has only one: bytes, one after another. So somebody must decide which values become neighbours.

The natural choice is to keep each row together. A user opens order 2, and one read brings all of it. A new order is written in one place.

Now ask for the total amount. The query needs one number from each row, but storage is read in whole blocks of several kilobytes. The block that holds the amounts also holds names, dates and addresses. You cannot leave them behind.

Would an index help? An index on `(country, amount)` would, for this one report. But analysts ask new questions every day, and an index for each combination would slow down every new order.

The waste comes from the neighbours. So change who the neighbours are.

## The same three orders, twice

| id | country | amount |
|---|---|---|
| 1 | IN | 500 |
| 2 | IN | 300 |
| 3 | US | 900 |

```text
Row store:     1 IN 500 | 2 IN 300 | 3 US 900
Column store:  1 2 3 | IN IN US | 500 300 900
```

For "total amount in India", the column store reads the country part and the amount part. It never touches the ids. How does it know which amount belongs to which country? By **position**: the second country and the second amount belong to the same order. So positions 1 and 2 match, and 500 + 300 = 800.

## Count the bytes

I generated 1,000,000 orders with five columns: id, time, customer, country and amount. In a simple binary format, one row takes 30 bytes.

| What must be read for the report | Row layout | Column layout |
|---|---|---|
| Uncompressed | 30 MB, everything | 6 MB: country 2 MB, amount 4 MB |
| Compressed with zlib | 10.9 MB | 2.4 MB |

That is about 5 times less data, with only five columns. Real reporting tables often have a hundred, and a report still uses three or four, so the gap becomes much larger.

## Why columns also shrink better

Compression works by finding repetition. In a column, every value has the same type and often the same content. My country column had only four different values, and it shrank from 2 MB to 0.3 MB.

If the data is **sorted** by country, it gets better still. Instead of `IN IN IN ...` the database can store "IN, 600,000 times". This is called **run-length encoding**. The database can even count the orders for a country from that one entry.

There is a gain in the CPU too. A long run of plain numbers of the same type can be added up in a tight loop, several at a time.

## The price

- **Reading one whole row** means collecting a piece from every column. Showing a single order is what this layout does worst.
- **Adding one row** means writing to every column. So column stores prefer to receive thousands of rows at once.
- **Changing one value** inside a compressed block means rewriting the block. Many column stores record the change separately and merge it later.

That is why many companies use both. The application writes to a row store, and the data is copied to a column store for reports. The copy is a little behind, and somebody must look after the copying. But a heavy report no longer slows down customers.

With a small table, none of this is worth it. A row store can total a million rows quickly enough for most needs.

## A common mistake

Thinking that Cassandra or HBase are column stores because they are called "wide-column" databases. They group data by **row key**, so that everything about one key can be found together. That is closer to a row store.

And even in a real column store, `SELECT *` throws the advantage away, because it asks for every column.

## Say it in one breath

"A report needs a few columns of millions of rows, but a row store reads whole blocks, so it drags the unused columns along. A column store keeps each column together, so a query reads only the columns it names, and similar values next to each other compress well. The price is that adding, changing or fetching a single row touches every column. So applications use row stores and reports use column stores."
