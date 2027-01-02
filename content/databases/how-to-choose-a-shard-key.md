+++
title = "One database is split over many machines. How do you decide which row goes where?"
difficulty = "hard"
important = false
tags = ["sharding", "partitioning", "distributed-systems", "scalability"]
author = "santhosh"

[[points]]
say = "Each row goes to a shard chosen from one of its columns, the shard key"
words = ["shard key|partition key|chosen column|one column|the key"]

[[points]]
say = "A good key spreads the load evenly, so no single machine gets most of the work"
words = ["even|spread|balanc|hot|overload"]

[[points]]
say = "A good key also keeps together what is used together, so most queries visit one shard"
words = ["one shard|single shard|together|same shard"]

[[points]]
say = "A query without the key must ask every shard and wait for the slowest one"
words = ["every shard|all shards|all the shards|each shard|slowest"]

[[points]]
say = "Transactions, unique checks and joins across shards need messages between machines"
words = ["transaction|unique|join", "across|between|cross|several"]

[why]
reason = "Splitting the rows sounds simple, but the column you split by decides which queries stay fast for years."
satisfies = "It covers how a database grows past one machine for writes, and which abilities are weakened on the way."
adds = "You can test a possible key against your real queries, and predict which machine will be overloaded."
importance = "A team could split its data by date or country, buy ten machines, and find that one still does nearly all the work."
+++

A shop's orders no longer fit on one database server, and the writes are too many for it. You decide to spread the rows over four servers. Each order has an id, a customer, a country and a date.

Which of these should decide where an order lives, and what becomes harder afterwards?

<!-- answer -->

**Short answer:** this is **sharding**, and each part is a **shard**. The column that decides the place is the **shard key**. A good key does two things: it spreads the work evenly, and it keeps rows that are used together on one shard. Here the customer id is a good choice. Any question that does not include the key must be sent to **every** shard.

## Start from the problem

Copies of a database help with reading, but every copy must apply every write. If writing is the problem, each server must hold **different** rows.

Then two simple ideas come up:

- **Put each new row on the emptiest server.** The sizes stay equal. But where is order 1001 now? You would have to ask everyone, every time.
- **Keep a list of where each row is.** Now that list has an entry for every row, and every request needs it. You have built a new bottleneck.

The place should be **calculated** from the row itself. So one column must decide. But a query can use the calculation only if it knows that column. Choosing the key therefore means choosing which questions will be easy.

## Try each column

I generated 100,000 orders, with 60% from India, and placed them on four shards:

| Shard key | Share of the four shards | What happens |
|---|---|---|
| Date, one range per shard | All new orders go to the newest shard | Three servers rest while one takes every write |
| Country | 60%, 20%, 10%, 10% | India's shard is overloaded, and one country cannot be split further |
| Hash of the order id | About 25% each | Even, but one customer's orders are on all four |
| Hash of the customer id | 25.2%, 25.0%, 25.0%, 24.9% | Even, and each customer's orders are together |

A **hash** turns a value into a number that looks random, so neighbouring ids land on different shards. (Real systems use a rule that also survives adding a server, such as consistent hashing.)

The last two are equally even. What separates them is the most common query: "show my orders". With the customer id as key, it goes to one shard. With the order id, it goes to four.

## What a query without the key costs

"How many keyboards were sold today?" does not mention a customer. The system must ask all shards and combine the answers. This is called **scatter-gather**.

The work is shared, but the wait is as long as the **slowest** reply. Suppose each shard is slow for 1 request in 100, independently of the others:

| Shards asked | Chance that at least one is slow |
|---|---|
| 1 | 1% |
| 4 | 3.9% |
| 10 | 9.6% |
| 100 | 63% |

So a query that is rare and slow on one server becomes normally slow on a hundred. Reports like this usually run on a separate copy of the data.

## What else becomes harder

- **Transactions.** Moving money between two customers on different shards needs several machines to agree before either change is final.
- **Unique values.** Each shard can check only its own rows. If the key is the customer id, two shards can both accept the same email address. You need a separate table that is sharded by email.
- **Joins.** Joining orders with customers is cheap if both use the same key, because matching rows are on the same shard. Small tables such as countries can be copied to every shard.
- **Changing your mind.** A new key means moving nearly every row while the shop stays open.

## Hashing does not cure everything

Suppose one company places 30% of all orders. All of its orders have the same key, so they all go to one shard. In my test that shard had 48% of the rows, and the others about 17% each. This is a **hot shard**. Adding servers does not help, because one key cannot be split. Such a customer can get its own shard, or a longer key, for example customer id plus month.

## A common mistake

Sharding too early. It makes the simple things above permanently harder. First try better indexes, a cache, read copies and a larger machine. Shard when the writes or the size really do not fit any more.

## Say it in one breath

"Each row goes to a shard calculated from one column, the shard key. A good key spreads the load evenly and keeps rows that are used together on one shard, like all orders of one customer. A query without the key must ask every shard and wait for the slowest. Transactions, unique checks and joins across shards need messages between machines, so I shard only when one machine is really not enough."
