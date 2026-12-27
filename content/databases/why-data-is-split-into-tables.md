+++
title = "Why do databases split data into many tables, only to join it back together?"
difficulty = "easy"
important = true
tags = ["sql", "data-modeling", "normalization", "fundamentals", "normalisation", "normalization"]
author = "santhosh"

[[points]]
say = "If one fact is stored in several rows, an update can change some copies and miss others"
words = ["copies|copy|duplicate|several rows|repeated|many rows|several places|twice", "miss|disagree|contradict|inconsisten|out of sync|different|forget|wrong"]

[[points]]
say = "Normalisation stores each fact once and refers to it by an id"
words = ["once|one place|single place|only one", "id|key|refer|point"]

[[points]]
say = "Mixing two things in one row means that deleting one can lose the other"
words = ["delet|remov|cannot add|can t add"]

[[points]]
say = "The price is a join on every read that needs the pieces together"
words = ["join"]

[[points]]
say = "Copy data on purpose only when reads need it, and decide who keeps the copy correct"
words = ["on purpose|denormal|deliberate|measured|counter", "correct|keep|update|sync|refresh"]

[why]
reason = "Splitting data and joining it again on every read looks like wasted work until you see what one wide table does."
satisfies = "It covers keeping data correct by design: a fact that is stored once cannot contradict itself."
adds = "You can look at a table, spot a fact that is stored twice, and decide whether that copy is a mistake or a choice."
importance = "Transactions protect a group of changes, but nothing else here explains how a table design makes contradictions possible."
+++

A shop could keep everything in one wide table: each order row holds the item, the price, and the customer's name and email. Every question could be answered from one place.

Instead, the usual advice is to split it into a `customers` table and an `orders` table, and join them again for almost every page. Why do the extra work, and when is it right not to?

<!-- answer -->

**Short answer:** in one wide table, the same fact is stored many times. Asha's email appears in every one of her orders, so an update can change some copies and miss others, and then the database contradicts itself. Splitting the data so that **each fact is stored once** makes that impossible. This is called **normalisation**. The price is a **join**, which combines the rows again when you read.

## Start from the problem

Here is the wide table:

| id | customer | email | item | price |
|---|---|---|---|---|
| 1 | Asha | asha@old.com | Keyboard | 1500 |
| 2 | Asha | asha@old.com | Mouse | 600 |
| 3 | Ravi | ravi@mail.com | Mouse | 600 |

Asha changes her email. A careless update touches only the order she is looking at, row 2. Now the table says she has two addresses, and nothing in it can tell you which one is right.

You could promise always to update every row. But that promise has to be kept by every program, every script and every new colleague, for years. You could run a job that looks for differences. It can find a contradiction, but it cannot know which side is true.

Both ideas manage the copies. The better question is why there are copies at all. Her email is a fact about **Asha**, not about an order. It was written in the wrong place.

## Store each fact once

Give each kind of thing its own table, and let the others refer to it by id.

| customers.id | name | email |
|---|---|---|
| 1 | Asha | asha@old.com |
| 2 | Ravi | ravi@mail.com |

| orders.id | customer_id | item | price |
|---|---|---|---|
| 1 | 1 | Keyboard | 1500 |
| 2 | 1 | Mouse | 600 |
| 3 | 2 | Mouse | 600 |

`customer_id` is a **foreign key**: a column that holds the id of a row in another table. The database can check that this row exists.

## The same changes in both designs

I ran these in SQLite:

| Change | One wide table | Two tables |
|---|---|---|
| Asha's email changes, and the update touches one row | Two different emails for Asha | One row holds the email, so every order shows the new one |
| Ravi's only order is deleted | Ravi's email is gone from the database | Ravi is still in `customers` |
| Meera signs up but has not ordered | She does not fit, unless you invent an empty order | One new row in `customers` |

All three problems have one cause: a row was describing two things at once.

A simple test finds most of these mistakes. For each column ask: **is this a fact about the thing this row stands for?** An item is a fact about the order. An email is not.

## When to break the rule

The join is paid on every read. With an index on the id it is usually cheap, but not always cheap enough.

Say a site shows the number of comments beside each post on a busy front page. Counting them every time is a lot of repeated work, so you store a `comment_count` in the post's row. That is **denormalisation**: keeping a copy on purpose to make reads faster.

You have now brought back the original risk. So do it only after measuring a real problem, and decide who keeps the copy correct. For example, add the comment and raise the count in the same transaction, so that both happen or neither does.

## A common mistake

Removing something that only looks like a copy. Suppose there is a `products` table with today's price. Should `orders.price` be deleted, since the price can be looked up? No. If the mouse goes up to 700 next month, Asha's old receipt must still say 600. "What the mouse costs now" and "what Asha paid" are two different facts that happened to be equal for a while.

## Say it in one breath

"If a fact is stored in several rows, an update can miss some copies and the data contradicts itself. Normalisation stores each fact once, in the table of the thing it describes, and other tables refer to it by id. The price is a join when reading. I copy data on purpose only when I have measured a need, and then I decide how the copy is kept correct."
