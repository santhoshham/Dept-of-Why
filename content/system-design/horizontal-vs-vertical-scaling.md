+++
title = "When one server is not enough, why not just buy a bigger one?"
difficulty = "easy"
important = false
tags = ["scalability", "architecture", "fundamentals"]
author = "santhosh"

[[points]]
say = "Vertical scaling (scaling up) means making one machine more powerful"
words = ["bigger|powerful|larger|stronger|more cpu|more memory|more ram|upgrad|scale up|scaling up|scales up"]

[[points]]
say = "Horizontal scaling (scaling out) means adding more machines and sharing the work between them"
words = ["more machines|more servers|more nodes|more instances|add machines|add servers|adding machines|adding servers|adding more|add more|multiple machines|multiple servers|several machines|several servers|many machines|many servers|scale out|scaling out|scales out"]

[[points]]
say = "Vertical is simple but has a ceiling and a single point of failure; horizontal goes further and survives a failure"
words = ["ceiling|limit|single point|spof|maximum|largest machine|only so|surviv|fault toleran|redundan|resilien|availab"]

[[points]]
say = "Horizontal scaling needs a load balancer to share the requests between the servers"
words = ["load balanc|balancer"]

[[points]]
say = "The servers must be stateless: keep sessions in a shared store, not in one server's memory"
words = ["state|session|shared store|redis|sticky|token"]

[[points]]
say = "The database needs its own plan: caching, read replicas or sharding"
words = ["cach|replica|shard|partition"]

[why]
reason = "A bigger machine is the simplest answer to growth, so a reader should know exactly when it stops working."
satisfies = "It is the starting point of the topic: the moment one machine is not enough, and the price of adding more."
adds = "You can find state hidden in a server and move it out, so that any server can handle any request."
importance = "Without it, readers add servers first and then discover that users are logged out at random."
+++

Your application runs on one server and is slowing down as traffic grows. You could move it to a more powerful machine, or run it on several machines.

What does each choice give you, and what must change in the application before the second one works?

<!-- answer -->

**Short answer:** **vertical scaling** (scaling up) means making one machine more powerful: more CPU, more memory, faster disks. **Horizontal scaling** (scaling out) means adding more machines and sharing the work between them. Vertical is simpler, but it has a ceiling and leaves you with one machine that can fail; horizontal goes much further and survives a failure, but the application has to be built for it.

## Start from the problem

Your single server can handle 1,000 requests per second, and traffic grows to 3,000. First look for waste: a missing database index is cheaper to fix than any new hardware. Suppose the code is fine, and you really need more capacity.

The obvious step is a machine about three times as powerful. This is vertical scaling, and it is a good first step, because the code does not change. But it leaves two problems. There is a largest machine, so growth ends somewhere. And there is still only **one** machine: when it fails or restarts, the whole site is down, however powerful it was.

The second problem cannot be solved by size at all. It needs another machine. So run four servers of the original size: three can carry the 3,000 requests, and the fourth is spare for when one fails.

```text
Vertical (scale up)              Horizontal (scale out)

 [ small server ]                    [ load balancer ]
        |                            /     |     |    \
        v                         [S1]   [S2]  [S3]  [S4]
 [ BIGGER  SERVER ]
```

That fixes both limits and creates a new problem. The program was written as if it were alone, and now its next request may go to a different machine.

## Comparison

| Question | Vertical (scale up) | Horizontal (scale out) |
|---|---|---|
| What changes? | One machine gets bigger | More machines are added |
| How far can it go? | Up to the largest machine you can buy | Very far: you keep adding machines |
| Does the code change? | Usually not | Often yes. It must run correctly on many machines at once |
| What if a machine fails? | Everything is down. The machine is a **single point of failure** | The other machines keep serving |
| How does the cost grow? | Steeply. The largest machines cost much more for each unit of power | Roughly in step with the number of machines, plus the work of running them |
| How complex is it? | Low | Higher: load balancing, shared data, more to deploy and monitor |

## What the application needs to scale horizontally

**1. A load balancer.** Something must receive each request and pass it to one of the servers. How it chooses, and how it notices a dead server, is a question of its own.

**2. Stateless servers.** "State" is anything a server remembers between two requests. A common example is the **session**: the record that a user is logged in. This is the bug you get when state lives in one server's memory:

| Step | What the user does | Which server gets the request | What happens |
|---|---|---|---|
| 1 | Logs in | Server 1 | Server 1 keeps "session abc belongs to Asha" in its own memory |
| 2 | Opens her profile page | Server 2 | Server 2 has never seen session abc, so it shows the login page again |

The fix is to keep the session outside the servers. Put it in a shared store such as Redis, which every server can read, or in a signed token that the browser sends with each request. Now any server can handle any request. That is what **stateless** means.

A shortcut is the **sticky session**: the load balancer always sends a user to the same server. It hides the bug, but the session is still lost when that server fails.

**3. Shared file storage.** A file uploaded to Server 1's disk is not on Server 2. Keep uploads in one shared place, such as a file storage service like Amazon S3 (an **object store**).

**4. A plan for the database.** All the servers still talk to one database, so it becomes the next limit.

## Scaling the database

Application servers are easy to copy, because they hold no data. A database is harder, because its copies must agree with each other. There are three common steps:

- **Caching**: keep the results of frequent reads in memory, so they do not reach the database. This is usually the cheapest first step.
- **Read replicas**: copies of the database answer the reads, while one **primary** database takes all the writes. This helps when most of the load is reads. A replica can be a moment behind the primary.
- **Sharding**: split the data across several databases by a key. For example, users 1 to 1,000,000 go to the first database and the rest go to the second. This scales writes as well, but queries and transactions that touch more than one shard become hard.

## Which to choose

Start with vertical scaling. It is the quickest fix and needs no code change. Move to horizontal scaling when one machine is no longer enough, when the next size up costs too much, or when the service must survive a machine failure. Most real systems do both: several machines, each of a sensible size.

Two limits to remember:

- Twice the servers rarely handle twice the traffic, because shared parts such as the database limit the gain.
- Cloud platforms can add and remove servers automatically as the load changes. This is called **auto-scaling**, and it only works when the servers are stateless and start quickly.

## Say it in one breath

"Vertical scaling means a bigger machine, and horizontal scaling means more machines behind a load balancer. Vertical is simple, but it has a ceiling and a single point of failure. Horizontal scales further and survives failures, but the servers must be stateless, and the database needs its own plan, such as caching, read replicas or sharding."
