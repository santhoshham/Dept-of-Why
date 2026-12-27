+++
title = "Relational databases already worked, so why did NoSQL databases appear?"
difficulty = "medium"
important = false
tags = ["sql", "nosql", "data-modeling"]
author = "santhosh"

[[points]]
say = "A relational database keeps each fact in its own table and joins the tables when you ask"
words = ["table|relational", "join"]

[[points]]
say = "When data outgrows one machine, joins and transactions have to cross the network"
words = ["one machine|one server|single machine|single server|many machines|many servers|several machines|across machines|network|shard|distribut"]

[[points]]
say = "NoSQL databases keep what is read together in one record on one server, found by a key"
words = ["together|one record|one document|same record|same server|nested|in one place|by key|by its key|a key|by a key"]

[[points]]
say = "They gave up joins, checks between records and wide transactions, so that work moves to the application"
words = ["gave up|give up|gives up|lose|lost|without|no join|weaker|sacrific|trade|application"]

[[points]]
say = "The design suits the questions planned in advance; a new question can be slow or awkward"
words = ["in advance|new question|access pattern|known question|planned|plan for|unplanned"]

[why]
reason = "New kinds of database appeared when a well-tested kind already existed, so something must have stopped fitting."
satisfies = "It shows the largest choice in the topic: which guarantees to give up when the data no longer fits on one machine."
adds = "You can choose a database by naming what you need and what you would lose, not by comparing lists of features."
importance = "NoSQL would look like a newer and faster replacement for SQL, and teams would lose joins and checks without noticing."
+++

For decades, most applications kept their data in relational databases such as Oracle and MySQL, and it worked. Then companies such as Google and Amazon, who could have used them for everything, built different databases of their own.

What had stopped working, how did the new databases solve it, and what did they give up?

<!-- answer -->

**Short answer:** a relational database splits data into tables and puts it back together when you ask. That works very well while all the data is on one machine. When the data or the traffic outgrew one machine, putting it back together meant crossing the network. **NoSQL** databases avoid this by keeping whatever is read together in one record on one server. In exchange they gave up some joins, checks and transactions, and that work moved into the application.

## Start from the problem

An online shop runs on one relational database. Customers are in one table and orders in another. To show a customer's orders, the database **joins** the tables: it combines the rows whose ids match.

The shop grows until one server cannot keep up. Each obvious step helps for a while:

- **Buy a bigger server.** Prices climb steeply, and there is a largest one.
- **Add copies for reading.** Reads are shared out, but every copy still has to apply every write.
- **Split the rows over several servers.** This is called **sharding**. Now writes are shared too.

But sharding breaks what made the database pleasant. Rows that belong together may live on different servers. A join sends data over the network. A transaction needs several servers to agree, and one slow server holds up the rest.

So the question became: what if the data is arranged so that a normal request needs only **one** server?

## Follow one request on four servers

Asha is customer 42. She has ordered a keyboard for 1500 and a mouse for 600. A simple rule decides where a row lives: its id, divided by 4, and the remainder is the server.

| Row | Placed by | Server |
|---|---|---|
| Customer 42 | 42 mod 4 | 2 |
| Order 1001, keyboard | 1001 mod 4 | 1 |
| Order 1007, mouse | 1007 mod 4 | 3 |

Showing Asha's orders now involves three servers, and the system has to find out which three. (Real systems use better placement rules, but the problem is the same.)

A **document database** such as MongoDB can store one record instead:

```json
{
  "_id": 42,
  "name": "Asha",
  "orders": [
    { "item": "Keyboard", "price": 1500 },
    { "item": "Mouse", "price": 600 }
  ]
}
```

The key is 42, so the whole record is on server 2. One request, one server, no join. Add more servers and each one still does a small, separate share of the work.

## What was given up

Now ask a question nobody planned for: "what did we earn from each item?" In the relational design it is one short query on the `orders` table. Here the orders are buried inside customer records, so every server has to open every customer.

| You lose | So the application must |
|---|---|
| Easy joins | Store data in the shape it will be read, often as several copies |
| Checks between records, such as "this order belongs to a real customer" | Do the checking itself |
| Cheap transactions over many records | Keep related changes inside one record, or handle half-finished work |
| Always reading the latest value, in some systems | Accept that copies can disagree for a short time (**eventual consistency**) |

This is a trade, not progress in one direction. You get an easy path for the questions you knew in advance, and pay on all the others.

## NoSQL is not one thing

The name covers several designs, and each fits one kind of question:

- **Key-value** (Redis, DynamoDB): give a key, get a value. Sessions, shopping carts.
- **Document** (MongoDB): objects that are read and written as a whole.
- **Wide-column** (Cassandra, HBase): rows grouped by a key, for huge amounts of writing.
- **Graph** (Neo4j): data where the connections matter most. This one is not about size: it exists because following many links takes many joins.

A second reason also helped: many of these databases accept records of different shapes, so a team can add a field without changing a table first.

## How to choose

Start relational when data is connected, mistakes are expensive, or you cannot predict tomorrow's questions. One modern server handles more than most applications will ever need. Choose NoSQL when you know the questions, they are simple, and the size or the changing shape really demands it.

The line has blurred since. PostgreSQL stores JSON, MongoDB supports transactions across documents, and databases such as CockroachDB offer SQL and transactions over many servers, paying with extra network messages.

## A common wrong answer

"NoSQL is faster and has no schema." It is fast for the questions it was arranged for. And the structure still exists: it has moved into the application code, which must cope with every shape of record ever saved.

## Say it in one breath

"Relational databases split data into tables and join them when you ask, which is ideal on one machine. When data outgrew one server, joins and transactions had to cross the network. NoSQL databases keep what is read together in one record on one server, found by its key. They gave up easy joins, checks and wide transactions for that, so they suit questions you know in advance."
