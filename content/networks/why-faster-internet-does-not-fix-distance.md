+++
title = "Why does a faster internet plan not make a distant website feel closer?"
difficulty = "easy"
important = false
tags = ["latency", "bandwidth", "performance", "internet"]
author = "santhosh"

[[points]]
say = "Bandwidth is how much data can pass each second; latency is how long one message takes to arrive"
words = ["bandwidth|how much|per second|each second", "latency|how long|delay"]

[[points]]
say = "Latency over long distances is set mainly by the speed of light in the cable, which no plan can raise"
words = ["speed of light|light in|light travels|distance|physics"]

[[points]]
say = "Opening a page needs several round trips, one after another, so small pages are mostly waiting"
words = ["round trip|back and forth|there and back|handshake"]

[[points]]
say = "Bandwidth decides the time for big transfers such as downloads"
words = ["large|big|download|huge"]

[[points]]
say = "To beat latency, make fewer round trips or move the data closer"
words = ["fewer|less round trips|reuse", "closer|nearer|nearby|near the user|cdn"]

[why]
reason = "Internet plans are sold with one number and called fast, but that number does not describe the waiting that people feel on many pages."
satisfies = "It covers the one limit of networks that engineering cannot remove: a signal needs time to cross a distance."
adds = "You can estimate whether more bandwidth will help a given task, using only its size and its number of round trips."
importance = "Without it, connection reuse, CDNs and the newer HTTP versions would all be answers to a problem nobody had stated."
+++

You upgrade your home internet from 100 to 1,000 megabits per second. Large downloads now finish far sooner. But a small website hosted on another continent opens with the same short pause as before.

You are paying for ten times the speed. Why did this page not become ten times faster?

<!-- answer -->

**Short answer:** the plan sells **bandwidth**, which is how much data can pass each second. The pause is **latency**, which is how long one message needs to get there. Over a long distance, latency depends mainly on the speed of light in the cable. A small page is mostly a few questions and answers crossing that distance in turn, so extra bandwidth has almost nothing to improve.

## Start from the problem

We say "fast internet" for two different things. Think of a motorway between two cities. Adding lanes lets more cars arrive each hour. It does not make one car arrive earlier.

If cable makers can add lanes, why can they not shorten the trip? In glass fibre, light travels about 200,000 km each second, roughly two thirds of its speed in empty space. A server 10,000 km away is therefore at least 50 ms away (a millisecond, ms, is a thousandth of a second). The answer needs another 50 ms. That makes a **round trip** of 100 ms before any computer has done any work. Real cables are not straight and routers add delay, so the true number is higher.

- **Buy more bandwidth.** This adds lanes.
- **Use a more powerful server.** This shortens its thinking time, not the trip.

Neither touches the distance. So the useful question is a different one: how many times must we cross it?

## Two tasks, two plans

Opening a page over HTTPS on a new connection usually takes three round trips: one to open the TCP connection, one to agree on encryption (TLS 1.3), and one for the request and its answer. With a 100 ms round trip, that is 300 ms of waiting.

Then the data itself must pass. A page of 10 KB is 80,000 bits, and a file of 1 GB is 8,000,000,000 bits. This simple estimate assumes that the whole path can use the full speed:

| Task | Waiting | Transfer at 100 Mbit/s | Transfer at 1,000 Mbit/s | Total before | Total after |
|---|---|---|---|---|---|
| 10 KB page | 300 ms | 0.8 ms | 0.08 ms | 300.8 ms | 300.08 ms |
| 1 GB file | 300 ms | 80 s | 8 s | 80.3 s | 8.3 s |

The large file became almost ten times faster. The page became less than one millisecond faster. Both results come from the same line:

**total time = round trips × latency + size ÷ bandwidth**

When the first part is larger, buy less distance. When the second part is larger, buy more bandwidth.

## What does help

- **Fewer round trips.** Keep a connection open and use it again: the next request needs one round trip, not three. Newer versions of HTTP and TLS were designed partly to remove round trips.
- **A shorter distance.** Keep a copy of the page near the reader. At 1,000 km the smallest possible round trip is 10 ms, so the same three cost 30 ms. Networks of such copies are called CDNs.
- **Asking for things together.** A page that loads one file, discovers it needs a second, and then a third, pays for each step. Requests sent at the same time share one wait.

## Where the two meet

Bandwidth and latency are separate, but they affect each other.

- **Latency can waste bandwidth.** A sender may have only a limited amount of unconfirmed data on the way. If that limit is 64 KB (65,536 bytes) and a round trip takes 100 ms, at most ten such loads cross each second. That is about 5 Mbit/s, on any plan. Modern systems raise the limit during a transfer, but it takes some round trips to grow.
- **A full line adds latency.** When someone at home uploads a large video, packets queue in the router. A call on the same line then lags. Here a bigger plan can help, because the queue empties sooner. So "more bandwidth never reduces delay" is also wrong.

And not every slow site is far away. The server may be slow, or the page may ask your phone to run too much code.

## A common wrong answer

"My speed test says 900, so the site must be the problem." A speed test usually picks a server near you and measures how much data passes. It says little about the trip to another continent. Look at the **ping** value instead: that is the round trip, but only to the server that was tested.

## Say it in one breath

"Bandwidth is how much data passes each second, and latency is how long one message takes. Over long distances latency comes from the speed of light in the cable, so no plan can remove it. A small page is mostly round trips, while a large download is mostly bandwidth. To beat latency, make fewer round trips or move the data closer."
