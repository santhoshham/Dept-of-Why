+++
title = "Why does TCP need three messages to open a connection, and not two?"
difficulty = "easy"
tags = ["tcp"]
author = "santhosh"

[[points]]
say = "The three messages are SYN, then SYN-ACK, then ACK"
words = ["syn ack|synack|syn and ack"]

[[points]]
say = "Each side picks a starting sequence number and sends it in its SYN"
words = ["sequence|seq|starting number|initial number|start number|start counting|numbering"]

[[points]]
say = "Each side must get a confirmation (an acknowledgement) that its number arrived"
words = ["acknowledg|confirm|acks|acked|receiv|arrived|got|be sure"]

[[points]]
say = "Two messages are not enough: the server would not know that the client received its number"
words = ["both sides|both directions|each side|each direction|two way|bidirectional|would not know|wouldn t know|server cannot|server can t|server doesn t|server never|no way to know"]

[[points]]
say = "The third message also protects the server from an old, delayed SYN"
words = ["old|delayed|stale|duplicate|earlier|half open|rst|reset"]

[why]
reason = "Two messages look like enough to say hello and hear a reply, so the third needs a reason."
satisfies = "It covers how two machines reach a shared starting point over a wire that can lose, repeat and delay messages."
adds = "You can work out the three messages from what each side must know, instead of memorising SYN, SYN-ACK, ACK."
importance = "Without it, sequence numbers, half-open connections and SYN floods have no starting point."
+++

Describe the three steps that open a TCP connection.

Why three steps, and not two?

<!-- answer -->

**Short answer:** before any data is sent, the client and the server exchange three short messages: **SYN**, **SYN-ACK** and **ACK**. In these messages each side tells the other the number it will start counting from, and gets a confirmation that the number arrived. Three is the smallest number of messages that lets both sides be sure.

## Start from the problem

The network under TCP (called IP) can lose a packet, deliver it twice, or deliver it very late. To repair that, TCP numbers its bytes. The receiver can then sort them, drop repeats, and see gaps.

But numbering from where? The easy answer is "always from 0", and then no opening talk is needed. Now imagine that you close a connection and quickly open another between the same two programs. A late packet from the old one arrives, holding "bytes 0 to 99". It fits the new connection perfectly, so old data slips into the new conversation.

So every connection should start from a fresh number that is hard to guess. The other side cannot know it, so it has to be told. And the message that tells it can be lost, so it has to be **confirmed**.

Data flows both ways, so both sides have a number to send and a confirmation to wait for. The handshake is the shortest exchange that does all of this.

## The words you need first

- **TCP** (Transmission Control Protocol) delivers data between two programs reliably and in order.
- A **segment** is one TCP message: a small header, and sometimes data after it.
- **Sequence number** (`seq`): the number of the first byte in this segment. Each side has its own numbering.
- **Acknowledgement number** (`ack`): the receiver's reply. It means "I have everything before this number. Send me this number next."
- **Flags** are one-bit switches in the header. **SYN** (synchronise) means "I want to open a connection, and here is my starting number". **ACK** means "the acknowledgement number in this segment is valid".

## The three steps, with real numbers

Say the client picks 1000 as its starting number and the server picks 5000.

```text
Client                                      Server
  |                                            |
  |  1. SYN        seq=1000                    |
  |------------------------------------------->|
  |                                            |
  |  2. SYN-ACK    seq=5000   ack=1001         |
  |<-------------------------------------------|
  |                                            |
  |  3. ACK        seq=1001   ack=5001         |
  |------------------------------------------->|
  |                                            |
  |      connection is open, data can flow     |
```

| Step | Segment | `seq` | `ack` | What it says |
|---|---|---|---|---|
| 1 | SYN, from the client | 1000 | Not used (the ACK flag is off) | "I want to connect. My numbering starts at 1000." |
| 2 | SYN-ACK, from the server (SYN and ACK flags both on) | 5000 | 1001 | "I got your 1000, so send 1001 next. My numbering starts at 5000." |
| 3 | ACK, from the client | 1001 | 5001 | "I got your 5000, so send 5001 next." |

**Why 1001 and not 1000?** An acknowledgement number always names the *next* byte the receiver expects. A SYN carries no data, but TCP makes the SYN itself use up one sequence number, as if it were one byte, so that it can be confirmed like data. So the reply to `seq=1000` is `ack=1001`, and the reply to `seq=5000` is `ack=5001`.

After step 3, the client's first byte of data will be number 1001 and the server's first byte will be number 5001.

Real starting numbers are 32-bit values. Being hard to guess also stops an attacker from easily faking segments for someone else's connection. The small numbers here keep the arithmetic easy.

## Why three steps, and not two

Four things have to happen:

1. The client sends its starting number.
2. The server confirms it.
3. The server sends its starting number.
4. The client confirms it.

The server does the second and third in one segment (the SYN-ACK). That leaves three messages.

With only two messages, the fourth thing never happens: the server would not know whether the client received its starting number. This causes a real problem with **old SYNs**.

Suppose a SYN from an earlier connection attempt was delayed inside the network and reaches the server late. The client is no longer waiting for that connection.

- **With two steps**, the server would reply and treat the connection as open at once. It would reserve memory and wait for data from a client that is not trying to connect.
- **With three steps**, the server replies with a SYN-ACK and waits. The client sees a reply to a SYN it is not waiting for, and answers with an **RST** (reset) segment. The server drops the connection.

The third message is the client saying: "Yes, this request is current, and I received your number."

## A common mistake

Saying that the acknowledgement number is the number of the last byte received. It is the number of the next byte expected. That is why both acknowledgements in the handshake are "the other side's number plus one".

## Follow-up questions

- **SYN flood attack**: an attacker sends many SYNs and never sends step 3. The server keeps a record for every half-open connection, so its table fills up and real clients are refused. **SYN cookies** defend against this: the server packs the information it needs into the starting number it sends in step 2, and stores nothing until a valid step 3 arrives.
- **Closing a connection** normally takes four segments (FIN, ACK, FIN, ACK), because each direction is closed separately. One side can finish sending while the other still has data to send.

## Say it in one breath

"The client sends a SYN with its starting sequence number. The server replies with a SYN-ACK that carries its own starting number and acknowledges the client's. The client sends a final ACK. It takes three messages because both sides must send a number and have it confirmed, and the third message also protects the server from old, delayed SYNs."
