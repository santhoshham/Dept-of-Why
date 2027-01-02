+++
title = "How can a group of servers agree on one leader when any of them may fail?"
difficulty = "hard"
important = false
tags = ["consensus", "raft", "leader-election", "distributed-systems"]
author = "santhosh"

[[points]]
say = "Silence proves nothing: a dead leader and a broken connection look the same"
words = ["silen|look the same|looks the same|cannot tell|dead or|slow or|not know"]

[[points]]
say = "A server becomes leader only with votes from more than half of all the servers"
words = ["majority|more than half|three of five|3 of 5|quorum"]

[[points]]
say = "Two majorities always share at least one server, and it votes only once, so there cannot be two winners"
words = ["overlap|share|in common|both majorities", "once|one vote|single vote|refuse"]

[[points]]
say = "Each election has a higher number, a term, so messages from an old leader are recognised and refused"
words = ["term|epoch|higher number", "old|refus|reject|ignore|out of date"]

[[points]]
say = "A decision counts only when a majority has stored it, so the next leader still knows about it"
words = ["stored|saved|written|copied|has it", "majority|more than half"]

[why]
reason = "Many designs say 'one server is in charge', and leave out how the others replace it without ending up with two."
satisfies = "It explains how machines can make one shared decision although messages get lost and machines stop."
adds = "You can work out who may lead after a network split, and why five servers survive two failures but not three."
importance = "Failover would seem to need only a timer, and the reader would build a system where two servers both give orders."
+++

Five servers hold the same data. One of them, the leader, decides the order of all changes. One day the other servers stop hearing from it.

They must choose a new leader without a person helping. How do they make sure there are never two leaders whose orders both count?

<!-- answer -->

**Short answer:** a server may lead only if **more than half** of all servers vote for it, and each server votes once per election. Two groups that are both more than half must have a member in common, so two leaders cannot win the same election. Every election also has a higher number than the last, so an old leader that comes back is recognised and refused. This is the idea behind **consensus** systems such as Raft and Paxos.

## Start from the problem

If all servers could accept changes, two of them might accept opposite ones. So one is in charge. The question is what to do when it goes quiet.

- **Let the next server on the list take over.** But silence is not proof of death. The leader may be healthy behind a broken cable. Then there are two leaders, each accepting changes. This is called **split brain**.
- **Wait until the leader answers.** Safe, but if it is really dead, everyone waits for ever.
- **Let one special server decide.** Then who replaces that one?

No server can find out the truth about the leader alone. So stop trying to find out. Look for a rule that is safe **even if the old leader is still alive**.

## Why more than half

Out of five servers, a majority is three. Pick any three, then pick any three again. You have picked six from only five, so at least one server is in both groups.

That shared server is the whole trick. It votes only once per election, so it cannot help two candidates to win. With "at least two votes" the rule would fail, because two separate pairs exist.

Majority means more than half of **all** servers, not of those you can reach. Otherwise both sides of a broken network would call themselves the majority.

## Follow a split

Each election has a number, called a **term** in Raft. Servers A to E are in term 4, with A as leader. A sends a regular "I am here" message, a **heartbeat**. Then the network splits: A and B on one side, C, D and E on the other.

| Step | A and B | C, D and E |
|---|---|---|
| 1 | A still believes it is leader in term 4 | No heartbeat arrives |
| 2 | A receives a change and copies it to B: 2 of 5 have it, so it is not confirmed | C waits a while, then starts term 5 and asks for votes |
| 3 | A keeps trying | C votes for itself, D and E agree: 3 of 5, so C leads |
| 4 | Clients of A get no confirmation | C receives a change, D and E store it: 3 of 5, so it is confirmed |
| 5 | The network is repaired, and A sends an order marked term 4 | C, D and E know term 5 and refuse it |
| 6 | A sees the higher term, steps down, drops its unconfirmed change and copies C's | C remains leader |

For a while there **were** two servers that called themselves leader. That did no harm, because only one could get anything confirmed.

## Why a confirmed change is not lost

A change counts as decided only when a majority has stored it. A new leader also needs a majority of votes. So at least one of its voters has the change.

One more rule makes use of this: a server refuses to vote for a candidate whose records are older than its own. So a server that missed the change cannot win.

## Limits and trade-offs

| Servers | Majority | Failures it survives |
|---|---|---|
| 3 | 2 | 1 |
| 4 | 3 | 1 |
| 5 | 3 | 2 |

- **A fourth server adds nothing here.** That is why the number is usually odd.
- **Without a majority, nothing is decided.** With three of five down, the group stops accepting changes. It prefers no answer to a wrong one.
- **Every decision costs messages.** The leader must hear from others before it confirms, so far-apart servers are slow. Most systems therefore use consensus only for small, important facts, and tools such as etcd exist for that.
- **Two candidates can split the votes**, and then nobody wins. Raft lets each server wait a random time before it tries again, so one usually starts first.

This protects against servers that stop, not against servers that lie.

## A common mistake

Building failover with two servers and a timer: "if I do not hear from you for ten seconds, I take over". Two servers cannot form a majority after losing contact. Add a third voter, even a small one that stores no data.

## Say it in one breath

"Servers cannot tell a dead leader from a broken connection, because both are silence. So a leader needs votes from a majority of all servers. Two majorities always overlap, and the shared server votes only once, so there is one winner. Each election has a higher term, so orders from an old leader are refused. And a change counts only when a majority has stored it, so the next leader still has it."
