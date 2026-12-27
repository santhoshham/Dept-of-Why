+++
title = "How does a packet cross the world when no machine knows the whole route?"
difficulty = "medium"
important = false
tags = ["ip", "routing", "internet"]
author = "santhosh"

[[points]]
say = "Each router decides only the next hop, not the whole route"
words = ["next hop|next router|next step|one step|neighbo"]

[[points]]
say = "Routers store blocks of addresses (prefixes), not single addresses"
words = ["prefix|block|range|group"]

[[points]]
say = "When several entries match, the most specific (longest) prefix wins"
words = ["longest|most specific|more specific"]

[[points]]
say = "Networks tell their neighbours which addresses they can reach, using BGP"
words = ["bgp|announce|advertis|tell their neighbo|tell each other"]

[[points]]
say = "A counter called TTL drops by one at every router, so a lost packet cannot circle forever"
words = ["ttl|time to live|hop limit|counter", "loop|circle|forever|endless|zero|dropped"]

[why]
reason = "An IP address says who should get a packet, but nothing in it says how to get there."
satisfies = "It covers the step between having an address and reaching it, across networks owned by different companies."
adds = "You can read a routing table, choose the entry that wins, and explain what traceroute is showing you."
importance = "Without it the middle of the internet stays a cloud on a diagram, and a routing outage looks like magic."
+++

You send a packet from your laptop to `203.0.113.5`, a server on another continent. It passes through perhaps fifteen routers owned by several companies. The packet holds the destination address, but no directions.

No router on the way knows the full route. So how does the packet arrive?

<!-- answer -->

**Short answer:** nobody needs the full route. Each **router** (a machine that passes packets between networks) answers one small question: "for this destination, which neighbour is the best next step?" It looks the address up in its own table, hands the packet over, and forgets it. If every router moves the packet a step closer, it arrives.

## Start from the problem

The obvious design is a map. Two versions come to mind, and both break.

- **One central computer knows every route.** Each packet would have to wait for its answer. If it fails, the whole internet stops. And the companies that own the networks would have to trust one operator with all their traffic.
- **The sender writes the full route into the packet.** Then your laptop needs an up-to-date map of the world. If a cable breaks while the packet is travelling, its directions are already wrong.

Both fail for the same reason: the network is too large, and changes too often, for one machine to know it all.

But a router does know its own direct connections, and it can ask its neighbours what they can reach. So keep the knowledge local. Each router decides one step, called a **hop**, using what it knows now. If a cable breaks, only the routers' tables change. The packet does not.

## A table of blocks, not of addresses

IPv4 has about 4.3 billion addresses. A row for each would be a huge table that never stops changing. So addresses are given out in blocks, and a router stores one row per block.

A block is written as a **prefix**. `203.0.113.0/24` means "the first 24 bits are fixed", which here is the first three numbers. It covers the 256 addresses from `203.0.113.0` to `203.0.113.255`. A smaller number after the slash means a bigger block: `203.0.0.0/16` covers 65,536 addresses.

Suppose router R1 holds these rows:

| Block | Send to |
|---|---|
| `0.0.0.0/0` (everything) | R9 |
| `203.0.0.0/16` | R3 |
| `203.0.113.0/24` | R2 |

Blocks can overlap, so one rule settles it: **the most specific match wins**, meaning the longest prefix.

| Destination | Rows that match | Goes to |
|---|---|---|
| `203.0.113.5` | `/0`, `/16` and `/24` | R2 |
| `203.0.7.9` | `/0` and `/16` | R3 |
| `8.8.8.8` | `/0` only | R9 |

The `/0` row is the **default route**: "if I know nothing better, send it there". Your home router needs little more than that one row, pointing at your internet provider.

## Follow one packet

| Where the packet is | What that machine knows | What it does | TTL when it leaves |
|---|---|---|---|
| Laptop | The address is not on my Wi-Fi | Sends it to the home router | 64 |
| Home router | Only the default route | Sends it to the provider's router, R1 | 63 |
| R1 | The three rows above | Chooses R2 | 62 |
| R2 | `203.0.113.0/24` is plugged directly into me | Delivers it to the server | 61 |

The last column guards against a danger of local decisions. Two routers with wrong tables could pass a packet back and forth for ever. So each packet carries a counter, the **TTL** (time to live; DNS uses the same name for something else). Every router lowers it by one, and drops the packet when it reaches zero. The `traceroute` tool uses this: it sends packets with a TTL of 1, then 2, then 3, and notes which router reports each drop.

## Who fills in the tables?

Inside one company, routers share information about their links and calculate good paths. Between companies, they use **BGP** (Border Gateway Protocol). Each network tells its neighbours, "you can reach this block through me", and they pass the news on with their own name added to the path.

## Limits

- **The chosen path is not always the fastest.** Companies choose neighbours partly by cost and contract. The reply may even return by a different path.
- **Delivery is not promised.** A busy router drops packets, and tables take time to settle after a failure. Noticing and resending is left to TCP.
- **BGP was built on trust.** In 2008 Pakistan Telecom tried to block YouTube inside Pakistan by announcing a `/24` that belonged to YouTube. The news leaked to the world. YouTube's own row was a wider `/22`, so the more specific wrong row won, and much of its traffic went to Pakistan. Signed records of who owns each block now stop many such mistakes, but not all.

## A common wrong answer

"DNS finds the route." DNS only turns a name into an address, and its work is finished before the first packet leaves for the server. Finding the way there is the routers' job, done again for every packet.

## Say it in one breath

"No machine knows the whole route. Each router looks up the destination in a table of address blocks, picks the most specific match, and passes the packet to the next hop. Networks learn which blocks their neighbours can reach through BGP. A TTL counter goes down at every router, so a packet caught in a loop is dropped."
