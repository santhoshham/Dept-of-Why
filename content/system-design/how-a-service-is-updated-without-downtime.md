+++
title = "How can a busy service be updated in the middle of the day without anyone noticing?"
difficulty = "medium"
important = false
tags = ["deployment", "zero-downtime", "rolling-update", "canary", "reliability"]
author = "santhosh"

[[points]]
say = "Servers are replaced a few at a time while the others keep answering: a rolling update"
words = ["rolling|few at a time|one at a time|one by one|gradually"]

[[points]]
say = "A server finishes its open requests before it stops, and gets traffic only when it is ready"
words = ["finish|drain|complete", "request|traffic|ready"]

[[points]]
say = "For a while old and new code run together, on the same database"
words = ["old and new|both versions|two versions|same time|together|side by side"]

[[points]]
say = "So a database change is split: add the new form, move to it, and remove the old form last"
words = ["add", "remove|drop|delete|last"]

[[points]]
say = "A canary gives the new version a small share of users first, so a fault harms few and can be reversed"
words = ["canary|small share|small part|few users|1%|5%|percent"]

[why]
reason = "Software changes every day while people use it, yet replacing a running program means stopping it somewhere."
satisfies = "It covers how a system stays available during planned change, and not only during accidents."
adds = "You can plan a database change as a series of safe steps, and choose between rolling, blue-green and canary."
importance = "The reader would replace servers carefully, then rename one column and break every server that still runs old code."
+++

A shop runs on four servers behind a load balancer. The new version changes some code and renames a database column from `name` to `full_name`. Customers are buying things all day.

How is the new version put in place without an error page, and why is the renamed column the dangerous part?

<!-- answer -->

**Short answer:** the servers are replaced a few at a time, so the others keep answering. This is a **rolling update**. It has one consequence that shapes everything else: for a while, old and new code run **at the same time**, on the same database. So every step must work for both. A rename is therefore split into small steps: add the new column, move to it, and remove the old one last.

## Start from the problem

The simple way is to stop the service, install the new version and start it again. Everyone sees an error for as long as that takes. If the new version is broken, they see errors until the old one is back.

You could do it at 3 a.m. But a worldwide service has no quiet night, and problems then appear when nobody is awake to fix them.

You already have several servers in case one breaks. An update can use the same spare capacity: a server that is being replaced looks like a server that is missing. So replace them in turn.

## Replacing one server

1. The load balancer stops sending **new** requests to server 1.
2. Server 1 finishes the requests it already has. This is called **draining**.
3. The new version starts and loads what it needs.
4. When its health check says "ready", it gets traffic again. Then server 2 is next.

Without step 2, some customers lose a request halfway. Without step 4, the first ones reach a program that is still starting. And the three remaining servers must be able to carry the full load.

## The column

Halfway through, servers 1 and 2 run the new code and servers 3 and 4 the old. If the column has been renamed, the old code fails. I tried it in SQLite: `no such column: name`. If it has not been renamed, the new code fails. No single moment is right for the rename.

So keep both columns for a while, and move in steps. Each code version is rolled out fully before the next step:

| Step | Change | Reads | Writes |
|---|---|---|---|
| 1 | Add an empty column `full_name` | `name` | `name` |
| 2 | Roll out code version 2 | `name` | Both |
| 3 | Copy `name` to `full_name` in the old rows | `name` | Both |
| 4 | Roll out code version 3 | `full_name` | Both |
| 5 | Roll out code version 4 | `full_name` | `full_name` |
| 6 | Remove the column `name` | `full_name` | `full_name` |

I tested each pair of neighbours in this table: whatever one version wrote, the other could read. Skipping a step breaks that. If versions 1 and 3 run together, version 1 writes only `name`, and version 3 reads an old value from `full_name`. One more trap: before step 5, `name` must be allowed to stay empty, or the database may refuse new rows.

This is called **expand and contract**. The same rule applies to messages and to calls between services: accept the new form first, and drop the old form when nobody uses it.

## Three ways to switch

| Method | How it works | Strength | Price |
|---|---|---|---|
| Rolling | Replace servers in turn | Little extra hardware | Going back is another slow round |
| Blue-green | Start a complete second set, then switch all traffic to it | Going back is one switch | Twice the servers for a while |
| Canary | Give the new version perhaps 1% of users first, and watch the errors | A fault harms few people | Needs good measurements and enough traffic |

They can be combined. Blue-green does not remove the database problem, because both sets normally use the same database.

## Limits and trade-offs

- **Slow rollouts keep two versions alive longer.** Fast ones spread a fault sooner.
- **Data does not go back.** You can return to old code in minutes, but not if the old column is already gone. That is why step 6 waits, often for days.
- **Big tables need care.** Step 3 should copy in small batches, so that it does not block customers.

Many teams also hide a new feature behind a **feature flag**, a setting that turns it on without new code. Then installing the code and showing the feature are two separate decisions.

## A common mistake

Testing only the new version. The new code passes, and the old code passed last week. The failure lives in the **mixture**, which exists only during the rollout. Ask of each change: what if the previous version runs beside this one?

## Say it in one breath

"Servers are replaced a few at a time. Each one finishes its open requests first, and gets traffic again only when it is ready. So old and new code run together on one database, and each step must suit both. For a rename I add the new column, write both, copy the old data, switch the reads, and remove the old column last. A canary gives the new version to a few users first, so a fault does little harm."
