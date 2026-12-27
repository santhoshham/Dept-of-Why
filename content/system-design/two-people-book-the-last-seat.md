+++
title = "Two people book the last seat at the same moment. How does the system sell it only once?"
difficulty = "medium"
important = true
tags = ["system-design", "concurrency", "transactions", "consistency"]
author = "santhosh"

[[points]]
say = "Checking that the seat is free and then booking it are two steps, and another request can come between them"
words = ["check|read|look", "between|gap|both see|both saw|two steps|separate steps"]

[[points]]
say = "A lock inside one server does not help, because the other request may be on another server"
words = ["another server|different server|other server|many servers|several servers|two servers|one server"]

[[points]]
say = "Let the database do both in one conditional update: take the seat only if it is still free"
words = ["condition|only if|where|atomic|one step|single step|single statement|one statement|unique"]

[[points]]
say = "The number of changed rows tells each request whether it won: one row or zero"
words = ["row|zero|affected|count"]

[[points]]
say = "Paying takes minutes, so the seat is held with an expiry time and becomes free again if nobody pays"
words = ["hold|held|reserv", "expir|time limit|timeout|minutes|runs out"]

[why]
reason = "One seat and two buyers is the smallest case where being fast and being correct pull against each other."
satisfies = "Shows how many servers agree on a single winner, even while a person takes minutes to pay."
adds = "You can move a decision into one conditional update, and use a hold that expires while the user pays."
importance = "Without it, a reader would check first and then book, and only discover the double sale at the door."
+++

One seat is left for a show. Asha and Ben both see it as free, and both press "Book" at the same moment. Their requests reach two different servers.

How does the system make sure that only one of them gets the seat, and what happens to the seat while the winner is typing in card details?

<!-- answer -->

**Short answer:** the servers must not decide by themselves. Both send the database one instruction: "give this seat to me **only if it is still free**". The database handles the two one after the other, so the first succeeds and the second changes nothing. Because paying takes minutes, the winner first gets a **hold** that expires, not the seat itself.

## Start from the problem

The natural code has two steps: read the seat, and if it is free, write the buyer's name.

| Time | Server 1 (Asha) | Server 2 (Ben) | Seat in the database |
|---|---|---|---|
| 1 | Reads: free | Has not started | Free |
| 2 | Paused | Reads: free | Free |
| 3 | Writes "Asha" | Paused | Asha |
| 4 | Tells Asha "booked" | Writes "Ben" | Ben |
| 5 | Finished | Tells Ben "booked" | Ben |

Both were told yes. The answer to "is it free?" was true when it was read and false when it was used.

The first repair is a lock in the program, so that only one request at a time does both steps. On one server that works. But a lock lives in one server's memory, and Ben's request is on another. Checking twice only makes the gap smaller.

The two servers share just one thing: the database. So the check and the write must happen **there**, with nothing in between.

## One statement instead of two steps

Put the check inside the write:

```sql
UPDATE seats
SET    held_by = 'asha'
WHERE  show_id = 7 AND seat = 'A12'
AND    held_by IS NULL;          -- only if it is still free
```

A database lets only one transaction change a row at a time. Say Asha's statement is first. Ben's waits. When Asha's change is final, Ben's condition is tested on the new row, which is no longer free.

The database reports how many rows each statement changed:

| Request | Rows changed | What the server tells the user |
|---|---|---|
| Asha | 1 | "The seat is yours" |
| Ben | 0 | "Sorry, this seat has just been taken" |

I ran the same two statements in SQLite and got 1 and 0. Nobody had to compare times or decide who was first. The database put them in **some** order, and any order gives one winner.

PostgreSQL and MySQL behave this way at their default settings. At PostgreSQL's stricter isolation levels, Ben's statement ends with an error instead, and the server must try again.

Another way is to insert a booking row and declare that the pair (show, seat) must be unique. The second insert is then refused.

## The slow part is the person

Asha now needs three minutes to pay. Keeping a database transaction open that long is a bad idea: it holds a lock and a connection, and she may have closed the browser.

So record the hold as ordinary data, with an end time:

```sql
UPDATE seats
SET    held_by = 'asha', held_until = :now + 300      -- 300 seconds
WHERE  show_id = 7 AND seat = 'A12'
AND    sold_to IS NULL
AND    (held_until IS NULL OR held_until <= :now);    -- free, or the old hold has expired
```

If Asha disappears, nothing has to clean up. After five minutes the condition is true again and Ben can take the seat. When she pays, a last conditional update sets `sold_to`, only if she still holds the seat.

## Limits and trade-offs

- **Payment can finish too late.** The money may arrive just after the hold has expired and Ben has the seat. The last update then changes 0 rows, and Asha must get a refund. It is better to reserve the money first and collect it only after the seat is confirmed.
- **The length of the hold is a compromise.** A short one is unfair to slow users. A long one makes a show look full while seats go unsold.
- **One very popular row is a queue.** All attempts on one seat are handled one by one. Big sales often put users in a waiting room before they reach this step.
- **The seat needs one place that decides.** If two copies of the database could both accept bookings while disconnected, the double sale would return.

## A common mistake

Trusting the screen. "The page showed it as free" is only a hint that was true a moment ago. The page may be out of date, and that is fine, as long as the final update checks again.

## Say it in one breath

"Checking that a seat is free and then booking it are two steps, and another request can get in between. A lock in one server does not help, because the other request may be on another server. So I use one conditional update in the database: take the seat only if it is still free, and look at whether one row or zero rows changed. While the user pays, the seat is held with an expiry time, so an abandoned booking frees itself."
