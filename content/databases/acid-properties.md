+++
title = "Why does a database need transactions, and which failure does each letter of ACID prevent?"
difficulty = "easy"
important = true
tags = ["transactions", "acid", "fundamentals"]
author = "santhosh"

[[points]]
say = "A transaction is a group of changes that the database treats as one unit"
words = ["group|unit|together|bundle|set of|series of|sequence of|one operation|single operation"]

[[points]]
say = "Atomicity: all of the changes happen, or none of them do"
words = ["atomic", "all or nothing|all or none|none|nothing|not at all|entirely|fully|completely|whole|half|partial|roll|undo|undone"]

[[points]]
say = "Consistency: the data still obeys its rules (constraints) after the transaction"
words = ["consisten", "rule|constraint|valid|invariant|integrity"]

[[points]]
say = "Isolation: transactions running at the same time do not see each other's half-finished work"
words = ["isolat", "half|unfinished|uncommitted|same time|concurrent|each other|interfer|other transaction|simultaneous|parallel|intermediate|partial"]

[[points]]
say = "Durability: once a change is committed, it survives a crash or a power cut"
words = ["durab", "surviv|permanent|saved|persist|not lost|never lost|disk|stays|power|even if|after a crash|written"]

[[points]]
say = "Here the transfer never committed, so the database rolls it back after the restart and no money is lost"
words = ["roll|undo|undoes|undone|revert|discard|throws away|thrown away|cancel"]

[why]
reason = "One transfer needs two updates, and a crash can land between them, so something has to tie the two together."
satisfies = "It sets out what keeping data correct means: the promises that logs, locks and row versions exist to keep."
adds = "You can look at a failure, such as a lost payment or a strange total, and name the promise that should have stopped it."
importance = "The log, isolation and MVCC questions would explain machinery without saying which promise each machine is there to keep."
+++

A bank transfer takes 100 from one account and adds 100 to another. The database crashes between the two updates.

What does the database do about the half-finished transfer, and which other failures do the four ACID promises protect you from?

<!-- answer -->

**Short answer:** a **transaction** is a group of changes that the database treats as one unit: either all of them happen, or none of them do. In this crash, the database undoes the half-finished transfer when it restarts, so no money is lost. **ACID** is the name for the four promises a transaction makes: **Atomicity**, **Consistency**, **Isolation** and **Durability**.

## Start from the problem

Asha (account 1) has 500 and Ravi (account 2) has 200. Together they have 700. Asha sends Ravi 100. That is two updates, and the machine can stop between them. Asha then has 400, Ravi still has 200, and 100 has disappeared.

Changing the order does not help. If Ravi is paid first, the same crash creates 100 from nothing.

Could the application check after a restart and repair the damage? It would need to know which transfers were half done, and it kept that in memory, which is gone. It could write its plans to a file first, but then every application would have to build crash recovery itself, and get it right.

So the job belongs in the database. The application only marks where the group of changes starts and ends:

```sql
BEGIN;                                                      -- start the transaction
UPDATE accounts SET balance = balance - 100 WHERE id = 1;   -- Asha: 500 -> 400
UPDATE accounts SET balance = balance + 100 WHERE id = 2;   -- Ravi: 200 -> 300
COMMIT;                                                     -- make both changes permanent
```

## Failure 1: the crash in the middle

| Step | What happens | Asha's balance | Ravi's balance | Total |
|---|---|---|---|---|
| 1 | `BEGIN` starts the transaction | 500 | 200 | 700 |
| 2 | The first `UPDATE` takes 100 from Asha | 400 | 200 | 600 |
| 3 | The database crashes before the second `UPDATE` runs | 400 | 200 | 600 |
| 4 | The database restarts, finds a transaction that never reached `COMMIT`, and undoes it | 500 | 200 | 700 |

The 400 was only a draft, so the database throws it away. This is a **rollback**. The promise is **Atomicity: all or nothing.** Every change in the transaction happens, or none does. The database can keep it because it records what each transaction changed and whether it committed.

## Failure 2: a change that breaks a rule

Asha has 500 and tries to send 600. Nothing crashes, but a balance of -100 makes no sense. If you have declared the rule `CHECK (balance >= 0)`, the database refuses the update, and the transaction is rolled back.

The promise is **Consistency: the rules still hold.** The rules you declare are called **constraints**, and a committed transaction never leaves one broken. The database only knows the rules you gave it. "A transfer must not change the total" still depends on the application writing both updates correctly.

## Failure 3: someone looks at the wrong moment

A report adds up all balances while the transfer is at step 2. If it saw the draft, it would print 600, although no money ever left the bank.

The promise is **Isolation: transactions do not disturb each other.** In its full form, the result is the same as if they had run one after another. The report gets 700, whether it counts before or after the transfer. The database either makes one side wait (**locks**) or lets the report read the old version of the changed rows (**MVCC**, multi-version concurrency control).

## Failure 4: "success", then a power cut

The bank tells Asha the transfer is done. A second later the power fails. If the change was only in memory, the bank has lied.

The promise is **Durability: committed means saved.** Before it confirms the commit, the database writes the change to a file on disk, the **write-ahead log**. After a crash it reads that log and repeats anything missing.

## Common mistakes

- **Mixing up atomicity and isolation.** Atomicity is about failures: a transaction is never left half done. Isolation is about other transactions running at the same time: they never see it half done.
- **Thinking isolation is always complete.** Complete isolation costs waiting and retries, so databases offer weaker settings called **isolation levels**, and the default in most databases is not the strictest one.
- **Confusing this C with the C in the CAP theorem.** In ACID, consistency means the data obeys its rules. In CAP, which is about data copied across several machines, it means every machine returns the latest value.

## Follow-up questions

- **What if the two accounts are in different databases?** One transaction cannot cover both. You need an extra protocol, such as **two-phase commit** (a coordinator asks every database to prepare, then tells all of them to commit) or a **saga** (a chain of separate transactions, each with a step that undoes it).
- **Do all databases give ACID?** No. Some databases that spread their data across many machines relax it to stay fast and available. That approach is called **BASE** (basically available, soft state, eventually consistent).

## Say it in one breath

"A transaction is a group of changes that succeed or fail together. ACID means it is atomic, so all or nothing; consistent, so the data rules still hold; isolated, so others never see half-finished work; and durable, so a committed change survives a crash. Here the transfer never committed, so the database rolls it back after the restart and no money is lost."
