+++
title = "How does TCP find a safe sending speed on a network it cannot see?"
difficulty = "hard"
important = false
tags = ["tcp", "transport", "performance", "congestion-control"]
author = "santhosh"

[[points]]
say = "The sender keeps a congestion window: how much data it may have sent but not yet had acknowledged"
words = ["congestion window|cwnd"]

[[points]]
say = "Slow start: the window starts small and doubles every round trip"
words = ["slow start", "doubl|exponential"]

[[points]]
say = "Past a threshold, congestion avoidance adds only one segment per round trip"
words = ["congestion avoidance|additive|linear|one segment|by one"]

[[points]]
say = "Three duplicate ACKs mean one segment was lost: resend it and halve the window"
words = ["duplicate|dup", "half|halv"]

[[points]]
say = "A timeout is worse: the window drops to one segment and slow start begins again"
words = ["timeout|time out|times out|timer"]

[[points]]
say = "Flow control protects the receiver; congestion control protects the network"
words = ["flow control|receive window|receiver s window|rwnd"]

[why]
reason = "No machine tells a sender how fast the path is, yet downloads settle near a speed the network can carry."
satisfies = "It covers the wire itself being shared: a sender has to avoid drowning strangers' traffic as well as its own."
adds = "You can trace the window through growth and loss, and explain why a download starts slowly and dips."
importance = "Without it, sending faster always looks better, and the way the early internet nearly stopped has no explanation."
+++

A server starts sending a large file over TCP. It has no idea how fast the path is: somewhere in the middle there may be a slow link or a busy router.

How does TCP find a safe speed, and what does it do when a packet goes missing? Trace how the amount it sends changes over time.

<!-- answer -->

**Short answer:** TCP cannot see the network, so it probes. The sender keeps a number called the **congestion window**: how much data it may have sent but not yet had acknowledged. It raises the window while acknowledgements keep coming back, and cuts it sharply when a packet is lost.

## Start from the problem

Suppose every sender transmits as fast as its own cable allows. Somewhere in the middle is a slower link. The router in front of it stores what it cannot pass on, runs out of space, and drops packets. The senders notice the loss and send again, which adds even more traffic. The links are full, but mostly with repeats.

This happened. In October 1986 the speed between two sites in Berkeley, a few hundred metres apart, fell from 32,000 bits per second to 40. It is called **congestion collapse**.

- **Pick one fixed speed?** Too slow for a fast path, too fast for a slow one.
- **Ask the network?** There is nobody to ask. The path crosses many routers with different owners, and the free space changes every moment as others start and stop.

But the sender does get one signal for free: its data is confirmed, or it is not. So it can experiment. Send a little. If it arrives, send more. If something is lost, send less. The rest is deciding how much more, and how much less.

## The terms

- **Segment**: one packet's worth of TCP data. Its largest size is the **MSS** (maximum segment size), 1,460 bytes on ordinary Ethernet. This answer counts in whole segments.
- **ACK**: the receiver's acknowledgement. It names the next byte the receiver is waiting for.
- **Round trip**: the time for a segment to reach the receiver and for its ACK to come back.
- **cwnd**: the congestion window. Only the sender knows it.
- **ssthresh**: the slow start threshold, the sender's guess of where trouble begins.

## The four rules

These are the classic rules, known as TCP Reno. Linux and macOS now use **CUBIC** by default, which follows the same grow-and-cut idea.

1. **Slow start**, while cwnd is below ssthresh: every ACK adds one segment to cwnd, so the window **doubles every round trip**. It is "slow" only compared with sending everything at once.
2. **Congestion avoidance**, once cwnd reaches ssthresh: the window grows by **one segment per round trip**. The sender is near the limit now, so it creeps forward.
3. **Three duplicate ACKs.** When one segment is lost but later ones arrive, the receiver repeats the same ACK for each of them. Three repeats tell the sender which segment is missing. It resends that segment at once (**fast retransmit**), sets ssthresh to half of cwnd, and continues with cwnd equal to the new ssthresh.
4. **Timeout.** No ACKs arrive at all and the sender's timer runs out. It sets ssthresh to half of cwnd, sets cwnd back to **1**, and begins slow start again.

Why two reactions? Duplicate ACKs prove that packets are still getting through, so halving is enough. A timeout means that, as far as the sender can tell, nothing is getting through, so it starts again from the bottom.

## Trace: thirteen round trips

Start with cwnd = 1 and ssthresh = 8. One segment is lost in round 8, and everything is lost in round 10.

| Round trip | cwnd: segments sent | ssthresh | Phase | What happens at the end of the round |
|---|---|---|---|---|
| 1 | 1 | 8 | Slow start | All acknowledged: cwnd doubles to 2 |
| 2 | 2 | 8 | Slow start | All acknowledged: cwnd doubles to 4 |
| 3 | 4 | 8 | Slow start | All acknowledged: cwnd doubles to 8 |
| 4 | 8 | 8 | Congestion avoidance | cwnd has reached ssthresh, so it grows by one: 9 |
| 5 | 9 | 8 | Congestion avoidance | All acknowledged: 10 |
| 6 | 10 | 8 | Congestion avoidance | All acknowledged: 11 |
| 7 | 11 | 8 | Congestion avoidance | All acknowledged: 12 |
| 8 | 12 | 8 | Congestion avoidance | Three duplicate ACKs: ssthresh = 12 / 2 = 6, cwnd = 6 |
| 9 | 6 | 6 | Congestion avoidance | All acknowledged: 7 |
| 10 | 7 | 6 | Congestion avoidance | Timeout: ssthresh = 7 / 2 = 3 (rounded down), cwnd = 1 |
| 11 | 1 | 3 | Slow start | All acknowledged: cwnd doubles to 2 |
| 12 | 2 | 3 | Slow start | Doubling would give 4, but slow start stops at ssthresh: 3 |
| 13 | 3 | 3 | Congestion avoidance | All acknowledged: 4 |

Two things were simplified to keep the numbers small. A real connection starts with ssthresh set very high, so the first slow start normally runs until the first loss. And current systems start with a cwnd of about 10 segments (RFC 6928), not 1.

## Why this shape

Drawn over time, cwnd climbs slowly, drops by half, and climbs again, like the teeth of a saw. The pattern is called **AIMD**: additive increase, multiplicative decrease.

- **Increase gently**, because each step up is a test of a network the sender cannot see.
- **Decrease sharply**, because a full queue hurts every connection that passes through that router, and it must drain quickly.
- **It is fair.** When several senders share a link, halving takes more from the sender with the larger window, while adding one gives everyone the same. Over time their shares move towards equal.

## A common mistake

Do not confuse congestion control with **flow control**.

| Question | Flow control | Congestion control |
|---|---|---|
| What does it protect? | The receiver, whose buffer could fill up | The network between the two |
| Who sets the limit? | The receiver. It puts its free buffer space, the **receive window**, in every ACK | The sender. It works cwnd out from ACKs and losses |
| Is the limit sent over the network? | Yes | No |

The sender obeys both: the data it has sent but not had acknowledged never exceeds the smaller of cwnd and the receive window.

## Say it in one breath

"TCP keeps a congestion window, which limits how much unacknowledged data it may have in the network. It begins with slow start, doubling the window every round trip, and after a threshold it switches to congestion avoidance, adding one segment per round trip. Loss is the signal to back off: three duplicate ACKs halve the window, and a timeout drops it to one segment and restarts slow start."
