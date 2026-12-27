+++
title = "When two servers cannot reach each other, what does the CAP theorem force you to choose?"
difficulty = "medium"
important = true
tags = ["distributed-systems", "consistency", "availability"]
author = "santhosh"

[[points]]
say = "CAP is about data that is copied across several machines (a distributed system)"
words = ["distribut|several machines|multiple machines|many machines|node|replica|copies|copied|multiple servers|cluster"]

[[points]]
say = "Consistency: every read returns the latest written value"
words = ["consisten", "latest|same data|same value|same answer|up to date|most recent|one copy|single copy|agree|stale|out of date|outdated|wrong answer|correct"]

[[points]]
say = "Availability: every request that reaches a working machine gets a real answer, not an error"
words = ["availab", "answer|respon|error|reply|refus|timeout|keeps working|operational|every request"]

[[points]]
say = "Partition: a network fault that stops some machines from talking to each other, and it cannot be avoided"
words = ["partition"]

[[points]]
say = "During a partition the system must choose: refuse requests to stay consistent, or keep answering and risk stale data"
words = ["partition|network", "choose|trade|either|give up|sacrific|both|or availab|or consisten|versus|between consisten|between availab"]

[[points]]
say = "Choose consistency where a wrong answer is worse (payments), and availability where an error is worse (feeds, carts)"
words = ["payment|booking|bank|money|ticket|stock|feed|cart|etcd|zookeeper|cassandra|dynamo|inventory|financ"]

[why]
reason = "Copying data to several machines protects it, but the copies can lose contact, and then something has to give."
satisfies = "Covers the one trade-off that no design can remove once data lives on more than one machine."
adds = "You can decide, for each kind of data, whether an error or a possibly wrong answer does less harm."
importance = "Without it, 'pick two of three' sounds like a menu, and people plan as if network faults were optional."
+++

A shop keeps its stock on two servers that copy every change to each other. The connection between them breaks, but customers can still reach both.

What does the CAP theorem say about this moment, what does each letter mean, and why is "you can only pick two of the three" a misleading way to put it?

<!-- answer -->

**Short answer:** the **CAP theorem** is about data that is copied across several machines. It says that when the network between those machines breaks, the system has to choose: stay **consistent** and refuse some requests, or stay **available** and risk giving out-of-date answers. It cannot do both until the network is repaired.

## Start from the problem

A ticket shop keeps its stock on two servers, N1 and N2, so that it survives the loss of one. Each copies every change to the other. One ticket is left, so both hold `tickets = 1`. Then the cable between them breaks. Both servers are still running, and customers can still reach both.

```text
Client A ---> [ N1 ] ---X--- [ N2 ] <--- Client B
            tickets = 1    tickets = 1
```

Client A asks N1 for the last ticket. Client B asks N2 for the same ticket.

The obvious idea is "ask the other server first", but the message cannot arrive. "Wait for a reply" means the customer waits as long as the cable is broken. "Assume the other server is dead" is a guess: from N2, a dead N1 and a cut cable look exactly the same, which is silence.

So N2 has only two moves. It can answer from its own copy and perhaps be wrong, or it can refuse. No clever code adds a third, because the fact it needs is on the other side of the break. The CAP theorem is this situation, stated in general.

## The three letters

Each machine in the system is called a **node**. A **network partition** is a network fault that splits the nodes into groups that cannot send messages to each other, although every node is still running.

| Letter | Property | What it means |
|---|---|---|
| C | Consistency | Every read returns the latest written value, as if there were only one copy of the data |
| A | Availability | Every request that reaches a working node gets a real answer, not an error or a timeout |
| P | Partition tolerance | The system keeps working even when a partition stops some nodes from talking to each other |

## The two choices, side by side

The designers have to decide in advance what a node does:

| Choice | What the nodes do during the partition | Result |
|---|---|---|
| Consistency first (CP) | A node that cannot check with the other one refuses the request with an error such as "try again later" | Nobody gets a wrong answer, but customers get errors until the link is repaired |
| Availability first (AP) | Both nodes keep answering from their own copy. N1 sells the ticket to A, and N2 sells the same ticket to B | Every request succeeds, but one ticket is sold twice. When the link returns, the nodes must reconcile, and the shop has to cancel one order |

## Why P is not really a choice

Cables are cut, switches fail and machines stop responding for a while. Any system that runs on more than one machine will see a partition sooner or later, so you cannot opt out of P. What you choose is how the system behaves when a partition happens: CP or AP.

This is why the popular "pick any two of the three" is misleading. It suggests that you could take C and A and give up P. But P is something that happens to you, not a feature you buy. Only a system on a single machine avoids it, because it has no network between copies to break. The honest version is: **when there is a partition, pick one of C and A**.

## What real systems pick

- **CP**: etcd and ZooKeeper, which store configuration and decide which server is the leader. For them a wrong answer is worse than no answer. During a partition, the side that still has a majority of the nodes keeps working, and the smaller side refuses writes. (ZooKeeper's ordinary reads are answered by one server and can be slightly behind, so even here the label is not the whole story.)
- **AP**: Cassandra with its default settings, and other stores built on Amazon's Dynamo design. By default, one reachable copy of the data is enough for a read or a write to succeed, and the copies are brought back in line afterwards. This is called **eventual consistency**.

To choose, ask which is worse for this data: an error or a wrong answer.

- If a wrong answer is worse, choose consistency. Examples are payments, bookings and the stock of the last item.
- If an error is worse, choose availability. Examples are like counts, a shopping cart and a news feed.

One product can make both choices, for different parts of its data.

## Common mistakes

- **Thinking the trade-off is always there.** When the network is healthy, a system can be both consistent and available. The trade-off then is between consistency and speed, because waiting for every copy to confirm a write takes longer. The **PACELC** rule adds this to CAP: if there is a Partition, choose Availability or Consistency; Else, choose Latency (delay) or Consistency.
- **Mixing up the two C's.** In CAP, consistency means every node returns the latest value. In ACID, the guarantees of a database transaction, it means the data obeys its rules, such as "a balance is never negative".
- **Treating CP or AP as a fixed label.** Many databases let you choose for each request. Suppose there are N copies of the data, a write waits for W of them, and a read asks R of them. When `R + W > N`, at least one copy the read asks has the latest completed write. For example, with N = 3, W = 2 and R = 2, any two copies must share at least one with any other two.

## Say it in one breath

"CAP says that when a network partition splits a distributed system, each side must either refuse requests to stay consistent, or keep answering and risk stale data. Partitions cannot be avoided, so the real choice is between consistency and availability during a partition. I would choose consistency for things like payments, and availability for things like feeds and shopping carts."
