+++
title = "Why do applications keep database connections open instead of opening one per request?"
difficulty = "medium"
important = false
tags = ["connection-pool", "performance", "scalability"]
author = "santhosh"

[[points]]
say = "Opening a connection takes several network round trips and a login before the first query"
words = ["round trip|handshake|log in|login|password|authenticat|tls|set up|setup"]

[[points]]
say = "Each open connection also costs the database memory and a process or thread"
words = ["memory|process|thread"]

[[points]]
say = "A pool keeps a few connections open and lends them out, one request at a time"
words = ["pool|lend|borrow|reuse", "open|return|give back|gives back|given back|reuse"]

[[points]]
say = "When all are busy, new requests wait, which protects the database from too much work at once"
words = ["wait|queue", "limit|protect|too many|too much|overload|busy"]

[[points]]
say = "Hold a connection only while using the database, because holding it longer empties the pool"
words = ["hold|held|keep it|slow call|return it|release|quickly"]

[why]
reason = "Query code hides the connection, so few people notice that connecting can take longer than the query itself."
satisfies = "It covers the cost between the application and the database, where a fast query can still give a slow page."
adds = "You can estimate a sensible pool size and recognise a page that is waiting for a connection, not for a query."
importance = "Tuned indexes and joins would not help when requests queue for a connection or thousands of them swamp the server."
+++

A web page runs one small query that takes 1 millisecond. The first version of the code opens a connection, runs the query and closes the connection. It works, but the page is far slower than the query, and under heavy traffic the database starts refusing connections.

What is the hidden cost, and how does keeping a small set of open connections fix both problems?

<!-- answer -->

**Short answer:** opening a connection is often more work than a small query. It takes several trips over the network, a login, and memory on the database server. A **connection pool** opens a few connections once and lends them to requests, so that cost is paid rarely. The pool also has a maximum size, which keeps thousands of requests from hitting the database at the same moment.

## Start from the problem

A **connection** is a private conversation between your program and the database. The database has to know who is speaking, which transaction is open and which settings apply, so it keeps memory for each one. PostgreSQL starts a whole operating system process per connection. MySQL normally uses a thread.

Setting that up takes several messages. A **round trip** is one message there and one answer back. For PostgreSQL with encryption (TLS 1.3) and a password (its SCRAM method), a usual connection needs:

| Step | Round trips |
|---|---|
| Open the TCP connection | 1 |
| Ask whether the server supports encryption | 1 |
| Agree on encryption keys | 1 |
| Say who you are and learn the login method | 1 |
| Prove you know the password | 2 |
| Run your query | 1 |

If one round trip takes 1 ms, you wait 6 ms to be allowed to ask a question that takes 1 ms of travel.

One idea is to share a single open connection between all requests. But a connection runs one statement at a time, and a transaction belongs to its connection, so different requests would end up inside each other's transactions. Another is to give every user a permanent one. Then thousands sit idle and use memory. PostgreSQL allows only 100 connections by default.

What you want is a few connections, each used by **one request at a time**, and then by the next.

## How a pool works

The pool opens some connections when the program starts. A request **borrows** one, uses it and gives it back. "Closing" a pooled connection in your code usually means returning it.

Say the pool holds 2 connections, and 5 requests arrive together. Each needs a connection for 10 ms:

| Request | Gets a connection at | Finishes at |
|---|---|---|
| A | 0 ms | 10 ms |
| B | 0 ms | 10 ms |
| C | 10 ms | 20 ms |
| D | 10 ms | 20 ms |
| E | 20 ms | 30 ms |

Request E waited 20 ms. That looks like a fault, but it is half of the purpose. The database has a limited number of CPU cores and disks. If far more queries run at once than it can really work on, they compete, and all of them become slower. The pool makes the extra requests wait outside, where waiting is cheap.

## How big should it be?

Multiply how many requests arrive per second by how long each one holds a connection:

- 400 requests per second × 0.020 seconds = **8** connections busy on average.

You add some room for busy moments, so perhaps 15 or 20, not 400. Then test it with real traffic.

Remember to multiply by the number of servers. Twenty copies of an application with a pool of 50 each can open 1,000 connections. When that happens, a shared pooler such as PgBouncer can sit between the applications and the database.

## A common mistake

Holding a connection while doing something else. Suppose the code borrows one, runs its 20 ms of queries, then calls a payment service that takes 500 ms, and only then gives it back. Each request now holds a connection for 0.52 seconds:

- 400 × 0.52 = **208** connections needed, for the same database work.

The pool runs empty, and every page hangs, even pages that never call the payment service. Meanwhile the database looks almost idle. Making the pool larger only hides this. Borrow late, return early, and never wait for another service while holding a connection. Return it after errors too, or the pool slowly leaks away.

## Say it in one breath

"Opening a connection takes several round trips and a login, and each one costs the database memory and a process or thread. A pool keeps a few open and lends each to one request at a time, so setup is paid once. Its limit also makes extra requests wait instead of overloading the database. I hold a connection only while I am using it, or the pool runs empty."
