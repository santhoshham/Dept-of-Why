+++
title = "TCP repairs lost data and UDP does not, so why does UDP still exist?"
difficulty = "easy"
important = true
tags = ["tcp", "udp", "transport"]
author = "santhosh"

[[points]]
say = "TCP opens a connection with a handshake before any data; UDP has no connection"
words = ["connection|handshake|setup|set up|sets up"]

[[points]]
say = "TCP makes sure every byte arrives: it numbers, confirms and resends lost data"
words = ["reliab|guarantee|resend|retransmi|confirm|acknowledg|every byte|complete|sent again|sends again"]

[[points]]
say = "TCP delivers the data in the order it was sent"
words = ["order|sequence"]

[[points]]
say = "UDP sends separate messages and does not check that they arrived, so it is light and quick"
words = ["no guarantee|unreliable|not reliable|best effort|does not check|fast|quick|light|overhead|speed|latency|no setup|no waiting"]

[[points]]
say = "Use TCP when the data must be complete: web pages, files, email, databases"
words = ["web|http|file|email|mail|database|ssh|download|ftp"]

[[points]]
say = "Use UDP when being on time matters more than one lost packet: calls, games, DNS"
words = ["calls|a call|voice|video|voip|gam|dns|live|real time|realtime"]

[why]
reason = "On paper TCP does everything UDP does and more, so the continued use of UDP needs explaining."
satisfies = "It shows that hiding the faults of the wire has a price, and that not every program wants to pay it."
adds = "You can choose a transport by asking whether late data is still useful, instead of learning lists of examples."
importance = "Without it UDP looks like a worse TCP, and building calls, games or QUIC on it looks like a mistake."
+++

TCP notices when data goes missing and repairs it. UDP lets it go missing and tells nobody. Yet some of the most demanding programs on your phone choose UDP.

Why would anyone pick the one that loses things? Compare the two, and say where each one fits.

<!-- answer -->

**Short answer:** TCP and UDP are the two main ways a program sends data over the internet. **TCP** makes sure every byte arrives, once and in order, and pays for that with extra setup and waiting. **UDP** sends each message and does not check whether it arrived, which keeps it light and quick. Use TCP when the data must be complete, and UDP when being on time matters more than being complete.

## Start from the problem

**IP** (Internet Protocol) moves packets from one computer to another, but it promises nothing. A packet can be lost, arrive twice, or arrive out of order. It also stops at the computer: it does not say which **program** the data is for.

The obvious answer is to repair everything once, for everybody. That is **TCP** (Transmission Control Protocol). It numbers every byte, confirms what arrived, resends what did not, and passes data on in order.

But repair takes time. To replace a lost packet, the sender must first notice the loss, and the new copy must cross the network. Meanwhile, everything behind it waits. In a phone call, a word that arrives half a second late is useless, and it has held up the words after it. No clever code removes this. If you insist on complete and in order, you sometimes wait.

So some programs need a way to say "do not repair it for me". **UDP** (User Datagram Protocol) is that way. It adds only what every program needs: **port numbers**, which pick the right program, and a checksum, a small check value that reveals damaged data.

## See the difference with one lost packet

A program sends three messages, `A`, `B` and `C`. The network loses the packet that carries `B`.

| Moment | With TCP | With UDP |
|---|---|---|
| `A` arrives | The receiver gives `A` to the program and confirms it to the sender | The receiver gives `A` to the program |
| `B` is lost | Nothing arrives, so nothing is confirmed | Nothing arrives, and nobody is told |
| `C` arrives | The receiver holds `C` back, because `B` is still missing | The receiver gives `C` to the program |
| A moment later | The sender sees that `B` was never confirmed and sends it again | Nothing more happens |
| What the program gets | `A`, `B`, `C`: complete and in order, but `C` was delayed | `A`, `C`: on time, but `B` is gone |

Neither result is wrong. For a file download, the TCP result is the one you want. For a voice call, the UDP result is better: a tiny gap in the sound is less annoying than the whole call pausing to wait for an old piece of audio.

## Side by side

| Feature | TCP | UDP |
|---|---|---|
| Connection | Opened with a handshake of three short messages before any data | None. The first packet already carries data |
| Lost data | Every byte is numbered and confirmed. Data that is not confirmed in time is sent again | Stays lost |
| Order | The program receives bytes in the order they were sent | Messages can arrive in any order |
| Flow control (protects a slow receiver) | Yes. The receiver says how much free space it has, and the sender never sends more | No |
| Congestion control (protects a busy network) | Yes. When packets start to get lost, TCP slows down | No |
| What the program sees | One continuous stream of bytes | Separate messages called **datagrams** |
| Header size | 20 to 60 bytes | 8 bytes |
| Cost | One round trip before the first data, and delays when packets are lost | No setup and no waiting |

The "stream of bytes" row surprises people. If you send `HEL` and then `LO` over TCP, the receiver may read `HELLO` in one piece. TCP does not remember where one send ended, so the program has to mark message boundaries itself. UDP delivers each message whole, or not at all.

## Where each is used, and why

**TCP**: web pages over HTTP/1.1 and HTTP/2, email, file transfer, SSH (remote login) and database connections. One missing or misplaced byte would corrupt the page, the file or the query, so complete delivery is worth the wait.

**UDP**:

- **Voice calls, video calls and online games.** Data that arrives late is useless, so it is better to skip a lost packet than to wait for it.
- **DNS lookups.** The question and the answer usually fit in one small packet each. Opening a TCP connection first would take longer than the lookup itself. If no answer comes, the client asks again.
- **HTTP/3.** It runs on a protocol called QUIC, which is built on UDP.

## A common mistake

Saying "UDP is unreliable, so it is only for data that does not matter". UDP itself does not resend anything, but the program on top of it can. **QUIC**, the protocol under HTTP/3, runs over UDP and does its own confirmations, resending, congestion control and encryption.

It uses UDP because TCP offers one fixed set of promises, and QUIC needed a slightly different one: order within each request, but not between requests.

A related mistake is "all video uses UDP". Video on a streaming site is sent over HTTP, so it uses TCP or QUIC. The player loads a few seconds ahead, so waiting for a resent packet does no harm. A live call cannot wait, which is why calls use UDP.

## Say it in one breath

"TCP sets up a connection and makes sure every byte arrives in order, by numbering, confirming and resending data, so I use it for web pages, files and databases. UDP sends separate messages with no guarantee and almost no overhead, so I use it for calls, games and DNS, where speed matters more than one lost packet."
