+++
title = "HTTP/1.1 worked, so why did we need HTTP/2 and then HTTP/3?"
difficulty = "medium"
important = false
tags = ["http", "tcp", "quic", "performance"]
author = "santhosh"

[[points]]
say = "In HTTP/1.1 a connection handles one request at a time, so the others wait in line"
words = ["one at a time|one request|one reply|wait|queue|in line|in turn"]

[[points]]
say = "This is head-of-line blocking: the item at the front holds up everything behind it"
words = ["head of line|hol block|holds up|blocks everything|stuck behind"]

[[points]]
say = "HTTP/2 cuts messages into labelled pieces, so many requests share one connection"
words = ["frame|piece|multiplex|interleav|mix", "one connection|same connection|single connection|share"]

[[points]]
say = "TCP still delivers bytes strictly in order, so one lost packet stops every HTTP/2 stream"
words = ["lost|loss|missing", "tcp"]

[[points]]
say = "HTTP/3 uses QUIC over UDP, which keeps order within each stream separately"
words = ["quic|udp", "stream|separate|independent|only the"]

[why]
reason = "HTTP/2 removed a queue and users still saw the same kind of delay, because a second queue sat one layer below."
satisfies = "It shows how a promise made by one protocol, strict order in TCP, can become a problem for the protocol above it."
adds = "You can say which queue each version removes, and predict when HTTP/3 will help and when it will not."
importance = "Without it the versions are just numbers, and building HTTP/3 on UDP looks like a step backwards."
+++

A page needs 30 small files from one server. HTTP/1.1 can fetch them all correctly. Yet the web moved to HTTP/2, and only a few years later to HTTP/3, which does not even use TCP.

What was slow, and why did one new version not fix it?

<!-- answer -->

**Short answer:** each version removes a queue. In HTTP/1.1, requests on a connection wait for the reply in front of them. HTTP/2 lets many requests share a connection, but they still share TCP's single ordered line of bytes, so one lost packet stops them all. HTTP/3 replaces TCP with **QUIC**, which keeps a separate order for each request.

## Start from the problem

Early web pages were one document with a few pictures. Modern pages often need dozens of files, and distance makes each one expensive. A **round trip** is the time for a message to reach the server and an answer to come back. Say it takes 100 ms.

An HTTP/1.1 connection carries one request and reply at a time. For 30 small files, ignoring everything except round trips, that is 30 × 100 = 3,000 ms, spent almost entirely waiting.

The obvious fix is to open more connections. Browsers do, usually up to six per server. Now it takes 5 rounds of 6, or 500 ms. But every connection needs its own handshake, and each starts slowly because TCP must test the network again.

Another idea is to send all 30 requests without waiting. HTTP/1.1 allows this, but replies must come back in the order they were asked for. If the first is slow, 29 finished replies wait behind it. This is **head-of-line blocking**: the item at the front holds up everything behind it.

The replies have to come in order for a simple reason: nothing in them says which request they answer.

## HTTP/2: put a label on every piece

HTTP/2 cuts each message into small **frames** and writes a **stream number** on each. A stream is one request with its reply. With labels, pieces of many replies can be mixed on one connection and sorted out at the other end.

All 30 requests can leave together, so our simple sum becomes about 100 ms on one connection.

## The second queue

HTTP/2 runs on TCP, and TCP makes a promise: the program receives bytes **in exactly the order they were sent**. TCP does not know about streams. It sees one line of bytes.

Follow three files, A, B and C, of two packets each. One packet arrives per time slot. A1 is lost, and its second copy arrives in slot 10.

| Slot | Packet | HTTP/2 over TCP | HTTP/3 over QUIC |
|---|---|---|---|
| 1 | A1 | Lost | Lost |
| 2 | B1 | Arrived, but held back | Delivered |
| 3 | C1 | Held back | Delivered |
| 4 | A2 | Held back | Held back: A1 is missing |
| 5 | B2 | Held back | Delivered: **B is complete** |
| 6 | C2 | Held back | Delivered: **C is complete** |
| 10 | A1 again | Everything is released: A, B and C complete | A is complete |

Under HTTP/2, B and C are already inside your computer in slots 5 and 6. TCP will not hand them over, because a byte in front of them is missing. The queue did not disappear. It moved down one layer.

## HTTP/3: teach the lower layer about streams

HTTP/2 cannot fix this from above. TCP itself would have to know that B does not depend on A.

But changing TCP is very hard. It lives inside operating systems that take years to update, and many boxes along the network drop TCP packets that look unfamiliar. So the designers built a new protocol, **QUIC**, on top of **UDP**, which adds almost nothing and which most networks already let through. QUIC resends lost data as TCP does, but keeps order **within each stream** only.

Starting fresh gave two more gains. QUIC joins the connection and encryption handshakes into one round trip. And it identifies a connection by an ID instead of by IP address, so a download can survive your phone moving from Wi-Fi to mobile data.

## When it does not help

- **On a clean network** few packets are lost, so HTTP/2 and HTTP/3 often feel the same. The gain appears on poor mobile links and long distances.
- **For one big file** there is only one stream, so there is nobody else to unblock.
- **It can cost more CPU**, because operating systems have had decades of tuning for TCP.
- **Some networks block UDP.** Browsers then fall back to HTTP/2.

## A common wrong answer

"HTTP/3 is faster because UDP skips the checks." QUIC does confirm and resend, and it slows down when the network is busy. It is not faster by being careless. It waits less, because it knows which data really depends on the lost packet.

## Say it in one breath

"In HTTP/1.1 a connection carries one request at a time, so the rest wait: head-of-line blocking. HTTP/2 cuts messages into labelled frames, so many requests share one connection. But TCP delivers bytes strictly in order, so one lost packet stops every stream. HTTP/3 uses QUIC over UDP, where a loss delays only the stream it belongs to."
