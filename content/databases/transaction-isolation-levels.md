+++
title = "What can go wrong when two transactions overlap, and how much of it should you accept?"
difficulty = "hard"
important = false
tags = ["transactions", "isolation", "concurrency"]
author = "santhosh"

[[points]]
say = "The four levels, from weakest to strictest: Read Uncommitted, Read Committed, Repeatable Read, Serializable"
words = ["uncommitted", "read committed", "repeatable", "serializable|serialisable"]

[[points]]
say = "Dirty read: you read a change that another transaction has not committed"
words = ["dirty"]

[[points]]
say = "Non-repeatable read: you read the same row twice and get two different values"
words = ["non repeatable|nonrepeatable|unrepeatable|fuzzy read"]

[[points]]
say = "Phantom read: you run the same search twice and a new row has appeared"
words = ["phantom"]

[[points]]
say = "Stricter levels cost speed: more locks, more waiting, and more cancelled transactions to run again"
words = ["slow|wait|lock|retr|deadlock|performance|throughput|speed|expensive|block|abort|cancel|concurrency"]

[[points]]
say = "So keep the database's default level and raise it only for the transactions that need it"
words = ["default|only for|only when|only where|raise|per transaction|needs it|need it"]

[why]
reason = "Databases knowingly allow some wrong results by default, and most people find out only after a bug in production."
satisfies = "It covers the direct trade between correct and fast: each surprise you forbid costs waiting or cancelled work."
adds = "You can decide, for one particular transaction, which surprise would do harm and which level or lock removes it."
importance = "You would trust the word transaction too much and never notice that two withdrawals can still overwrite each other."
+++

Your transaction reads an account balance of 500 and does some work. Before it finishes, another transaction changes that balance to 400. Your code is still using 500.

Which surprises like this can happen, which of them does each SQL isolation level allow, and why do databases not simply forbid them all?

<!-- answer -->

**Short answer:** an **isolation level** is a setting that decides how much a transaction can see of changes made by other transactions running at the same time. The SQL standard defines four, from weakest to strictest: **Read Uncommitted**, **Read Committed**, **Repeatable Read** and **Serializable**. Each stricter level rules out one more kind of wrong result, called an **anomaly**, but it also makes transactions wait or fail more often, which is why the strictest level is not the default.

## Start from the problem

The safest way to run transactions is one at a time. Nobody can ever see anybody else's work, so every result is right.

It is also a waste. A transaction spends much of its life waiting, for the disk or for the application to send its next statement. With one at a time, everyone else waits too, even people working on completely different rows.

So databases let transactions overlap. If they touch different data, nothing goes wrong. If they touch the same data, one can see the other's changes in the middle of its own work.

Could the database hide every effect of the overlap? Yes, but it must then make transactions wait, or watch them and cancel some. Many transactions do not need that. A page that shows one product does not care if its price changes a moment later. A transaction that checks a balance and then spends it cares a lot.

The database cannot know which kind yours is. So it lets you say which surprises you accept.

## The three surprises, one example each

A transaction's changes become permanent when it **commits**. If it **rolls back**, they are thrown away.

An `accounts` table has two rows: account 1 with a balance of 500, and account 2 with a balance of 800. Transaction A reads. Transaction B writes.

**Dirty read: A reads a change that B has not committed.**

| Time | Transaction A | Transaction B |
|---|---|---|
| 1 | Has not read anything yet | Changes the balance of account 1 from 500 to 400, but does not commit |
| 2 | Reads the balance of account 1 and gets 400 | Still not committed |
| 3 | Carries on working with 400 | Rolls back, so the balance is 500 again |

A used 400, a value that was never really in the database.

**Non-repeatable read: A reads the same row twice and gets two different values.**

| Time | Transaction A | Transaction B |
|---|---|---|
| 1 | Reads the balance of account 1 and gets 500 | Has not started yet |
| 2 | Busy with other work | Changes the balance to 400 and commits |
| 3 | Reads the balance of account 1 again and gets 400 | Finished |

This time B's change is real, because B committed. The problem is inside A: it now holds two different answers for one row, so a check it made with the first value may no longer be true.

**Phantom read: A runs the same search twice and gets a different set of rows.**

| Time | Transaction A | Transaction B |
|---|---|---|
| 1 | Counts the accounts with a balance over 300 and gets 2 | Has not started yet |
| 2 | Busy with other work | Inserts account 3 with a balance of 900 and commits |
| 3 | Counts again and gets 3 | Finished |

No row that A read has changed. A new row has appeared in its result, like a phantom.

## What each level allows

This is the table from the SQL standard:

| Isolation level | Dirty read | Non-repeatable read | Phantom read |
|---|---|---|---|
| Read Uncommitted | Possible | Possible | Possible |
| Read Committed | Prevented | Possible | Possible |
| Repeatable Read | Prevented | Prevented | Possible |
| Serializable | Prevented | Prevented | Prevented |

In words:

- **Read Uncommitted**: you may see changes that other transactions have not committed.
- **Read Committed**: every statement sees only committed data, but two statements in the same transaction can see different data.
- **Repeatable Read**: a row you have read stays the same for the rest of your transaction.
- **Serializable**: the result is the same as if the transactions had run one after another, in some order. No anomaly of any kind is possible.

You choose the level for each transaction, for example `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;` in PostgreSQL. In MySQL you run `SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;` just before `START TRANSACTION;`.

## Why not always use Serializable?

Because the overlap has to be controlled somehow, and both ways cost more at stricter levels.

- **Waiting.** With locks, a stricter level locks more data for longer, so transactions queue up. Two that each wait for the other form a **deadlock**, and the database has to cancel one.
- **Retrying.** Other databases let transactions run on and watch for results that could not have happened one at a time. When they find such a case, they cancel a transaction, and your application has to run it again.

Keeping several versions of each row (MVCC, which has its own question) makes the middle levels cheap, but it does not remove this price at Serializable. So most databases default to a weaker level, and you raise it only for the work that needs it.

## Real databases differ from the standard

The standard says what each level must prevent. A database is allowed to prevent more.

| Database | Default level | How it differs from the standard table |
|---|---|---|
| PostgreSQL | Read Committed | Read Uncommitted behaves like Read Committed, so dirty reads never happen. Repeatable Read gives the transaction one snapshot, so it prevents phantom reads too |
| MySQL (InnoDB engine) | Repeatable Read | Plain `SELECT` statements read from one snapshot, so they normally do not see phantoms either |
| Oracle | Read Committed | Of the four standard levels, offers only Read Committed and Serializable. Its Serializable is built on snapshots and can still allow write skew (explained below) |
| SQL Server | Read Committed | Has all four levels, plus a separate Snapshot level |

## Two surprises the standard table leaves out

**Lost update.** A and B both read the balance 500. A writes 500 - 100 = 400. Then B writes 500 - 50 = 450. The final balance is 450, but it should be 350: A's withdrawal is lost. Read Committed allows this. PostgreSQL's Repeatable Read detects it and cancels the second transaction. MySQL's Repeatable Read does not. Two common fixes: let the database do the arithmetic in one statement (`SET balance = balance - 100`), or lock the row when you read it with `SELECT ... FOR UPDATE`.

**Write skew.** A hospital rule says at least one doctor must be on call. Two doctors are on call, and both ask to leave at the same moment. Each transaction checks "is another doctor on call?", sees yes, and takes its own doctor off call. They changed different rows, so neither overwrote the other, but now nobody is on call. Snapshot-based levels such as PostgreSQL's Repeatable Read allow this. PostgreSQL's Serializable prevents it.

## Say it in one breath

"Isolation levels control what a transaction can see of other transactions running at the same time. The standard has four: Read Uncommitted, Read Committed, Repeatable Read and Serializable, and each one removes one more anomaly: dirty reads, then non-repeatable reads, then phantom reads. Stricter levels cost waiting and retries, so I keep the database's default and raise the level only for transactions that need it."
