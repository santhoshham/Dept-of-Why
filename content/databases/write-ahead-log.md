+++
title = "How can a database promise your data is saved before it has updated the table?"
difficulty = "hard"
important = false
tags = ["transactions", "acid", "durability", "recovery", "wal"]
author = "santhosh"

[[points]]
say = "Every change is written to an append-only log before the changed data page is written"
words = ["log|wal", "before|first|ahead"]

[[points]]
say = "A commit is complete when the log has been flushed to disk; the data pages are written later"
words = ["flush|fsync|forced|synced"]

[[points]]
say = "Appending to one log file is sequential, which is far cheaper than writing many scattered pages"
words = ["sequential|append"]

[[points]]
say = "After a crash the database replays the log to redo the changes that never reached the data files"
words = ["redo|replay|re apply|reapply"]

[[points]]
say = "A transaction with no commit record in the log is undone or ignored"
words = ["commit record|no commit|uncommitted|not committed|unfinished", "undo|undoes|undone|roll|ignor|discard"]

[[points]]
say = "A checkpoint marks how far the data files are up to date, so recovery starts there"
words = ["checkpoint"]

[why]
reason = "A database says a commit is safe while its table files are still out of date, which sounds like a broken promise."
satisfies = "It explains how a commit can be both safe and quick: one small write in order replaces many scattered ones."
adds = "You can follow a crash recovery step by step, and judge what a setting that skips the flush puts at risk."
importance = "Atomicity and durability would stay promises with no visible means, and copying changes to replicas would lose its basis."
+++

A database answers `COMMIT` with success. One millisecond later the power fails. The table's data on disk had not been updated yet, but after the restart the transaction is there, complete.

What did the database write before it answered, why does it work this way, and what does it do when it starts again?

<!-- answer -->

**Short answer:** before it changes its data files, the database appends a description of every change to a separate file, the **write-ahead log** (WAL). A transaction is committed the moment its commit record is safely on disk in that log, even if the tables on disk are still old. After a crash the database reads the log, repeats the changes that never reached the data files, and removes the work of transactions that never committed.

## Start from the problem

Tables and indexes are stored in fixed-size blocks called **pages**: 8 KB in PostgreSQL and 16 KB in InnoDB by default. The database changes pages in memory first, because memory is fast. A page that is newer in memory than on disk is a **dirty page**. When the power fails, dirty pages are gone.

- **Never mind the disk until later.** Fast, but committed data disappears in a crash.
- **Write every dirty page at each commit.** This is slow, because one transaction can touch pages scattered all over the files. It is also unsafe. If the power fails after two of five pages, half a transaction is on disk, and nothing says how to finish it or take it back.

The second problem is the deeper one. Several pages cannot be written in one indivisible step, so a crash can always fall in between. The only way out is to have a note, already safe on disk, that says what was going to happen.

And once that note is safe, the pages are no longer urgent. They can be rebuilt from it.

## The two rules

1. **Log first.** A changed page may go to disk only after the log record describing that change is on disk. This is the "write-ahead" in the name.
2. **Commit means the log is flushed.** The database appends a commit record and **flushes** the log: it asks the operating system, with the `fsync` system call, to push the bytes to the disk itself. Only then does the client hear "success".

Each log record has an **LSN** (log sequence number), its position in the log. Each page remembers the LSN of the last change applied to it.

This is fast because the log is **sequential**: new records are appended to the end of one file, so a commit costs one small write and not many scattered ones. Several transactions that commit together can share one flush. The dirty pages go to disk later, in the background.

## Trace: a crash between the two writes

Transaction T7 moves 100 from account 1 (balance 500, on page 4) to account 2 (balance 800, on page 9) and commits. Then T8 starts taking 50 from account 1. The power fails before T8 commits.

The log on disk at the crash:

| LSN | Transaction | Record |
|---|---|---|
| 101 | T7 | Begin |
| 102 | T7 | Page 4: account 1 changes from 500 to 400 |
| 103 | T7 | Page 9: account 2 changes from 800 to 900 |
| 104 | T7 | Commit. The log is flushed, then the client is told "success" |
| 105 | T8 | Begin |
| 106 | T8 | Page 4: account 1 changes from 400 to 350 |

The data files at the crash:

| Page | LSN stored in the page | Contents | Why |
|---|---|---|---|
| 4 | 100 | Account 1 = 500 | Its changes existed only in memory, and memory is gone |
| 9 | 103 | Account 2 = 900 | The background writer happened to write it before the crash |

Read alone, the data files say 500 and 900: 100 has appeared from nowhere. The log repairs this when the database starts.

**Redo: repeat history.** Go through the log in order. Apply a record only if the page's LSN is lower than the record's LSN.

| Log record | Page's LSN before | Decision | Page afterwards |
|---|---|---|---|
| 102 | Page 4 has 100 | 100 is lower than 102: apply | Account 1 = 400, LSN 102 |
| 103 | Page 9 has 103 | Not lower: the page already has this change, skip | Account 2 = 900, LSN 103 |
| 106 | Page 4 has 102 | 102 is lower than 106: apply | Account 1 = 350, LSN 106 |

**Undo: remove unfinished work.** T8 has no commit record, so its change is rolled back with the old value stored in the record: account 1 goes from 350 back to 400.

The result is account 1 = 400 and account 2 = 900. T7 is complete, exactly as the client was promised, and T8 has left no trace.

The LSN check is what makes redo safe. If the machine crashes again in the middle of recovery, recovery simply runs again and reaches the same result.

## Checkpoints

Without a limit, recovery would have to replay the log from the day the database was created. A **checkpoint** makes sure that every change up to some LSN is in the data files, and records that LSN. Recovery starts at the last checkpoint, and older log can be deleted or reused once nothing else needs it (an unfinished transaction or a replica might). Frequent checkpoints make recovery shorter but cause more page writes while the database is running.

## PostgreSQL and InnoDB

| Detail | PostgreSQL | MySQL (InnoDB engine) |
|---|---|---|
| What the log is called | WAL | Redo log |
| Redo after a crash | Yes, from the last checkpoint | Yes, from the last checkpoint |
| Undo after a crash | No undo step. Rows written by an unfinished transaction stay in the table, but no reader ever treats them as committed, and `VACUUM` removes them later | Yes, as in the trace. It rolls unfinished transactions back using a separate **undo log** |

One detail the trace leaves out: a crash can also leave a single page half written, and then its LSN cannot be trusted. PostgreSQL protects itself by putting a full copy of a page in the log the first time it changes after a checkpoint. InnoDB writes pages to a separate **doublewrite buffer** first.

## Common mistakes

- **"COMMIT writes my rows into the table files."** It writes the log. The table files can be seconds or minutes behind, and that is safe, because the log can rebuild them.
- **Forgetting the flush.** Durability depends on rule 2. Settings such as `synchronous_commit = off` in PostgreSQL, or `innodb_flush_log_at_trx_commit = 2` in MySQL, answer the client before the flush. That is faster, but a power failure can lose the most recent commits (up to about a second of them in MySQL). The database is still consistent; it has only gone back a moment in time.

## Say it in one breath

"The database writes every change to an append-only log before it writes the data page, and a commit is complete once the log is flushed to disk. Appending to a log is sequential and fast, so the data pages can be written later in the background. After a crash it replays the log from the last checkpoint to redo what was lost, then undoes any transaction that has no commit record."
