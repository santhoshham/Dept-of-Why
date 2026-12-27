+++
title = "How can a long report read rows that others are changing, without anyone waiting?"
difficulty = "hard"
important = false
tags = ["transactions", "isolation", "concurrency", "mvcc"]
author = "santhosh"

[[points]]
say = "An update does not overwrite the row: it creates a new version and keeps the old one"
words = ["version"]

[[points]]
say = "Each version is stamped with the ID of the transaction that created it"
words = ["transaction id|xmin|trx id|created it|created by|creator"]

[[points]]
say = "A reader works from a snapshot and sees only the versions committed when the snapshot was taken"
words = ["snapshot"]

[[points]]
say = "Readers take no row locks, but two writers on the same row still wait for each other"
words = ["same row|two writers|writers still|write write|row lock"]

[[points]]
say = "Old versions that nobody can see must be cleaned up: VACUUM in PostgreSQL, purge in InnoDB"
words = ["vacuum|purge|clean|garbage"]

[why]
reason = "A long read and a stream of updates want the same rows, and with one copy of each row somebody has to wait."
satisfies = "It shows the mechanism that lets correct reads and fast writes happen together, and the clean-up that it costs."
adds = "You can work out which version of a row a transaction sees, and why one forgotten open transaction makes a table grow."
importance = "Isolation levels would look like magic settings, and the need for VACUUM in PostgreSQL would have no explanation."
+++

A report reads a table for 30 seconds. During that time other transactions keep updating the same rows. With plain locking, either the report waits for the updates, or the updates wait for the report.

How do databases such as PostgreSQL and MySQL let both run at once, and which values does the report see?

<!-- answer -->

**Short answer:** they use **MVCC**, multi-version concurrency control. An update does not overwrite a row. It writes a new **version** of the row and keeps the old one. Every reader works from a **snapshot**, a fixed view of which transactions had committed at one moment, and reads the versions that belong to that view. The reader needs no lock, so readers and writers do not wait for each other.

## Start from the problem

Give each row one place on disk and one value. While the report reads, an update wants to write over a value that the report still needs. There are three obvious answers:

- **Lock the row.** Readers and writers take turns. This is correct, but one 30-second report stops every update to the rows it has read.
- **Do not lock.** Nobody waits, but the report adds up some balances from before a transfer and some from after it. The total is wrong.
- **Copy the whole table for the report.** Correct and without long waits, but copying millions of rows for each reader is far too expensive.

Look at why they collide. The writer **destroys** the old value, and the reader still wants it. If the old value were kept, there would be nothing to fight over. And only the rows that really change need a second copy.

What remains is a bookkeeping problem: when a row has two values, which one belongs to which reader?

## The idea

Three pieces make it work:

- **Transaction IDs.** Every transaction that changes data gets a number. The numbers go up: 100, 101, 102.
- **Stamps on every version.** Each version of a row records the ID of the transaction that created it and, once it has been replaced or deleted, the ID of the transaction that did that.
- **Snapshots.** A snapshot is a small record of which transactions had committed at the moment it was taken. It is not a copy of the data.

A version is **visible** to a snapshot when both of these are true:

1. The transaction that created it had committed when the snapshot was taken.
2. No transaction that had committed by then has replaced or deleted it.

## Trace: one reader, one writer

This uses PostgreSQL's names. It keeps the two stamps in hidden columns on every version: `xmin` is the creator and `xmax` is the transaction that replaced or deleted it.

Account 1 has a balance of 500, written by transaction 100, which committed long ago. The report runs at the Repeatable Read isolation level, so it keeps one snapshot for its whole transaction.

| Step | What happens | Versions of the row | What is read |
|---|---|---|---|
| 1 | The report takes its snapshot. It contains transaction 100 | V1: 500, xmin 100, xmax none | The report reads 500 |
| 2 | Transaction 201 sets the balance to 400 and has not committed | V1: 500, xmin 100, xmax 201. V2: 400, xmin 201, xmax none | The report reads 500. V2's creator, 201, is not in its snapshot, so V2 is hidden and V1 still counts |
| 3 | Transaction 201 commits | The same two versions | The report reads 500 again. 201 committed after the snapshot was taken |
| 4 | A new transaction starts. Its snapshot contains 100 and 201 | The same two versions | The new transaction reads 400. V1 was replaced by a committed transaction, so it is hidden |
| 5 | The report ends. No snapshot can see V1 any more | V1 is dead and will be removed. V2 remains | Nothing is being read |

Nobody waited. The writer did not wait for the 30-second report, and the report never saw a half-finished change.

The visibility rule as a small model (this is the idea, not PostgreSQL's real code):

```python
def visible(version, snapshot):
    # snapshot: the IDs of the transactions that had committed when it was taken
    created = version["xmin"] in snapshot        # its creator had committed
    replaced = version["xmax"] in snapshot       # a committed transaction replaced it
    return created and not replaced

v1 = {"xmin": 100, "xmax": 201, "balance": 500}
v2 = {"xmin": 201, "xmax": None, "balance": 400}

report = {100}                                   # taken before 201 committed
print(visible(v1, report), visible(v2, report))  # True False: the report reads 500

later = {100, 201}                               # taken after 201 committed
print(visible(v1, later), visible(v2, later))    # False True: a new reader gets 400
```

```java
import java.util.Set;

class Main {
    record Version(int xmin, Integer xmax, int balance) {}

    static boolean visible(Version version, Set<Integer> snapshot) {
        // snapshot: the IDs of the transactions that had committed when it was taken
        boolean created = snapshot.contains(version.xmin());      // its creator had committed
        boolean replaced = version.xmax() != null
            && snapshot.contains(version.xmax());                 // a committed transaction replaced it
        return created && !replaced;
    }

    public static void main(String[] args) {
        Version v1 = new Version(100, 201, 500);
        Version v2 = new Version(201, null, 400);

        Set<Integer> report = Set.of(100);                        // taken before 201 committed
        System.out.println(visible(v1, report) + " " + visible(v2, report));   // true false: the report reads 500

        Set<Integer> later = Set.of(100, 201);                    // taken after 201 committed
        System.out.println(visible(v1, later) + " " + visible(v2, later));     // false true: a new reader gets 400
    }
}
```

```rust
#[allow(dead_code)]                                       // balance is only there to show the row
struct Version { xmin: u32, xmax: Option<u32>, balance: i32 }

fn visible(version: &Version, snapshot: &[u32]) -> bool {
    // snapshot: the IDs of the transactions that had committed when it was taken
    let created = snapshot.contains(&version.xmin);       // its creator had committed
    let replaced = version.xmax.is_some_and(|id| snapshot.contains(&id));   // a committed transaction replaced it
    created && !replaced
}

fn main() {
    let v1 = Version { xmin: 100, xmax: Some(201), balance: 500 };
    let v2 = Version { xmin: 201, xmax: None, balance: 400 };

    let report = [100];                                   // taken before 201 committed
    println!("{} {}", visible(&v1, &report), visible(&v2, &report));   // true false: the report reads 500

    let later = [100, 201];                               // taken after 201 committed
    println!("{} {}", visible(&v1, &later), visible(&v2, &later));     // false true: a new reader gets 400
}
```

## When the snapshot is taken

The mechanism stays the same, and only the age of the snapshot changes. In both PostgreSQL and InnoDB:

- **Read Committed** takes a new snapshot for every statement. If the report ran another statement after step 3, it would read 400.
- **Repeatable Read** takes one snapshot at the first query and keeps it. That is the trace above.

## PostgreSQL and InnoDB do it differently

| Detail | PostgreSQL | MySQL (InnoDB engine) |
|---|---|---|
| Where old versions are kept | In the table itself, next to the new version | The table holds only the newest version. Older ones are rebuilt from the **undo log**, a separate record of the previous values |
| How versions are stamped | Hidden columns `xmin` and `xmax` on each version | Hidden columns `DB_TRX_ID` (the last transaction to change the row) and `DB_ROLL_PTR` (a pointer to the undo record holding the previous version) |
| How an old version is read | The old version is read directly | Start at the newest row and follow the undo records back until a visible version is reached |
| How old versions are cleaned up | `VACUUM`, normally run by the autovacuum process | Purge threads delete undo records that no snapshot needs |

## What MVCC does not solve

- **Two writers on the same row still wait.** A writer takes a row lock. A second transaction that updates the same row waits until the first one commits or rolls back. In PostgreSQL at Repeatable Read, if the first one commits, the second fails with `could not serialize access due to concurrent update` and has to be run again.
- **Old versions cost space.** A version can be removed only when no snapshot can still see it. A transaction left open for hours holds its snapshot all that time, so nothing it might need can be cleaned up. In PostgreSQL the tables grow, which is called bloat. In InnoDB the undo log grows.

## A common wrong answer

"With MVCC the database does not use locks." Plain reads take no row locks, but writes do, and a locking read such as `SELECT ... FOR UPDATE` waits like a writer.

## Say it in one breath

"MVCC means an update never overwrites a row: it writes a new version, stamped with the transaction ID that created it, and keeps the old one. Every reader works from a snapshot and sees only the versions that were committed when the snapshot was taken, so readers and writers never wait for each other. Two writers on the same row still wait, and old versions must be cleaned up later: VACUUM in PostgreSQL, purge in InnoDB."
