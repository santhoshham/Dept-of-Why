+++
title = "You saved a change and refreshed the page. Why is the old value back?"
difficulty = "medium"
important = false
tags = ["replication", "consistency", "distributed-systems"]
author = "santhosh"

[[points]]
say = "Writes go to the primary, while reads may be answered by a replica, which is a copy"
words = ["primary|leader|master|main database", "replica|copy|copies|follower|secondary"]

[[points]]
say = "The primary confirms the write before the replica has applied it, so the copy is briefly behind"
words = ["behind|lag|not yet|has not|late|delay|catch up|before the replica"]

[[points]]
say = "Waiting for every replica on each write would be slower, and one broken replica could stop all writes"
words = ["slow|stop|block|wait for every|wait for all|synchronous"]

[[points]]
say = "Fix it for the person who wrote: read from the primary, or from a replica that has reached their write"
words = ["from the primary|to the primary|from the leader|has reached|caught up|position|own write|own change"]

[why]
reason = "Losing sight of your own saved change looks like lost data, although every part of the system worked as designed."
satisfies = "It shows what happens to correctness once copies of the data are added to make reads faster."
adds = "You can tell a late copy from a lost write, and fix it for the one user who notices without slowing everyone."
importance = "Every other question here has one copy of the truth, so the surprises caused by a second copy would go unexplained."
+++

You change your profile name from "Asha K" to "Asha Kumar". The site says "Saved". The page reloads and shows "Asha K". You refresh once more, and now it says "Asha Kumar".

Nothing crashed and nothing was lost. Where did the old value come from, and how would you stop this from happening?

<!-- answer -->

**Short answer:** the save went to one database server and the reload was answered by another. Busy systems send writes to a **primary** and share out reads among **replicas**, which are copies that follow it. The primary usually confirms a write before the replicas have it. For a moment a replica still has the old value. This delay is called **replication lag**.

## Start from the problem

One database server can answer only so many requests. Most applications read far more than they write, so the natural step is to add copies and let them share the reads. If the server fails, a copy can also take over.

But now each change has to reach every copy, and that takes time. When should the primary say "Saved"?

- **After every replica has applied it.** Then no copy is behind. But each write waits for the slowest replica, and if one replica is broken, all writes stop. You added machines, and the system became easier to stop.
- **As soon as the primary has it.** Writes stay quick, and a broken replica harms nobody. But the copies are always slightly late.

Many systems choose the second. PostgreSQL and MySQL both do so by default. It is called **asynchronous replication**: asynchronous means that the primary does not wait.

## Follow the two refreshes

The primary writes every change into a log, and each entry has a position. Replicas receive that log and apply it in order. So "how far behind is this replica?" is a simple question: compare positions.

| Time | What happens | Primary | Replica |
|---|---|---|---|
| 0 ms | Before the change | Position 500, Asha K | Position 500, Asha K |
| 10 ms | You save. The primary commits and answers "Saved" | Position 501, Asha Kumar | Position 500, Asha K |
| 40 ms | The page reloads. The read goes to the replica | Position 501, Asha Kumar | Position 500, Asha K |
| 90 ms | The replica applies entry 501 | Position 501, Asha Kumar | Position 501, Asha Kumar |
| 2,000 ms | You refresh again, and the replica answers | Position 501, Asha Kumar | Position 501, Asha Kumar |

The times are an example. The lag is often far below a second, but it has no fixed limit. A replica that is overloaded, or busy with a huge change, can fall minutes behind.

## Fix it for the person who notices

Other people reading "Asha K" for a moment are not harmed. They do not know that it changed. You do, so the promise needed is small: **a user must always see their own writes**. This is called read-your-own-writes consistency.

| Fix | How it works | What it costs |
|---|---|---|
| Read your own data from the primary | Your profile page asks the primary for a short time after you save | The primary does more work, and a fixed time can be too short |
| Remember the position | The save returns 501. A read uses a replica only if it has reached 501, or waits, or asks the primary | The application has to carry the position along |
| Show what was just sent | The page displays the new name without asking again | It helps only that page, not your phone |

Choose by harm. A late profile name is a small annoyance. A late account balance before a payment is not, so a decision like that should read from the primary, inside the transaction that acts on it.

With several replicas there is one more surprise. The first refresh may reach an up-to-date copy and the second a late one, so the new name appears and then **disappears**. Sending each user to the same replica every time avoids most of this.

## A common wrong answer

"Turn on synchronous replication and the problem is gone." It depends on what the primary waits for. In PostgreSQL, `synchronous_commit = on` with a synchronous replica waits until the replica has **stored** the log entry safely. The replica may not have applied it yet, so a read there can still show the old name. That setting protects you from losing data. Only `remote_apply` waits until the change is visible on that replica, and then every write pays for the wait.

## Say it in one breath

"Writes go to the primary, but reads may go to a replica, and the primary confirms a write before the replica has applied it. So a quick reload can show the old value from a copy that is behind. Waiting for every replica would make writes slow and fragile. Instead I read the user's own data from the primary, or from a replica that has reached the position of their write."
