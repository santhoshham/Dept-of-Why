+++
title = "Why can retries keep a system down after the original fault is fixed?"
difficulty = "hard"
important = false
tags = ["reliability", "availability", "distributed-systems", "system-design", "circuit-breaker"]
author = "santhosh"

[[points]]
say = "Failed requests come back on top of the normal new ones, so the load rises exactly when the server is weakest"
words = ["on top|extra|more load|more traffic|load grows|load rises|adds load|added load|multipl|pile"]

[[points]]
say = "Refusing or dropping a request also costs work, so a flooded server finishes almost nothing useful"
words = ["refus|reject|costs work|wasted|waste|useless|nothing useful|given up"]

[[points]]
say = "Backoff: wait longer after each failure, so the retry traffic falls"
words = ["backoff|back off|wait longer|longer after|longer each|double the wait|doubles|exponential"]

[[points]]
say = "Jitter: make the wait random, so clients do not all return at the same moment"
words = ["jitter|random"]

[[points]]
say = "Limit the retries, and use a circuit breaker that stops calling a failing service for a while"
words = ["circuit breaker|breaker|limit|budget|give up|stop calling|stops calling|maximum"]

[why]
reason = "Trying again is right for one client and harmful when thousands do it, which is easy to overlook."
satisfies = "Shows how a short fault grows into a long outage through the reactions of healthy parts."
adds = "You can trace retry traffic second by second and explain what backoff, jitter and a breaker each remove."
importance = "Without it, readers learn to retry for safety and never see that the retries can become the outage."
+++

A server that normally copes well stops for ten seconds. Then the fault is fixed and it starts again, with the same power as before. But it does not recover: almost every request still fails, minutes later.

Its clients are programmed to send a failed request again after one second. Why does the server stay down, and what should the clients do differently?

<!-- answer -->

**Short answer:** while the server was down, failed requests piled up, and they all come back **on top of** the normal traffic. The server is now flooded. It spends its power on refusing requests, so most fail again and return again. The original fault is gone, but the retries have become the new one. The cure is to wait longer after each failure (**backoff**), at a random moment (**jitter**), and to stop after a limit.

## Start from the problem

A request fails. Often the cause is tiny, such as one lost packet, and a second attempt works. So retrying is sensible, and nearly every client does it.

But look at it from the server's side when it fails for **everyone**. The usual number of new users still arrives each second, and all the earlier ones come back too. The load is highest exactly when the server is weakest.

There are obvious repairs:

- **Never retry.** Then every small network fault reaches the user as an error.
- **Let the server refuse the extra requests.** This helps, but a refusal is not free. The server must still accept the connection and read something before it can say no.
- **Wait a fixed time before each retry.** This delays the flood, but everyone still returns at the same rate for ever.

What is missing is a **signal**. A failure is information: "I may be overloaded". Clients should react by sending *less*, and by sending even less when it fails again.

## Follow the flood, second by second

This is a small model that I ran, not a measurement of a real server. The server has 100 units of work per second. Answering a request costs 1 unit, and refusing one costs 0.1. Each second 80 new requests arrive, so normally it copes. It is down from second 0 until second 10.

**Plan A** sends a failed request again after 1 second, always. **Plan B** waits a random time of up to 2 seconds, then up to 4, 8, 16, 32 and at most 64.

| Second | Plan A: requests arriving | Plan A: answered | Plan B: requests arriving | Plan B: answered |
|---|---|---|---|---|
| 5 (down) | 480 | 0 | 246 | 0 |
| 10 (server is back) | 880 | 13 | 333 | 74 |
| 30 | 2,462 | 0 | 208 | 88 |
| 60 | 4,862 | 0 | 163 | 93 |
| 90 | 7,262 | 0 | 89 | 89 |
| 120 | 9,662 | 0 | 80 | 80 |

Look at second 10 in plan A. Of the 880 requests, 800 are retries. Refusing nearly all of them uses about 87 of the 100 units, so only 13 requests are answered. But 80 new ones arrive each second, so the crowd **grows**, and soon nothing is answered. The server is healthy and will never recover by itself.

In plan B, the same people are waiting, but they do not all ask every second. At second 30 the server answers 88 requests while 80 new ones arrive. It gains a little each second, and in about two minutes the backlog is gone.

## What each tool removes

- **Exponential backoff** doubles the longest wait after each failure. It lowers the **amount** of retry traffic.
- **Jitter** makes the wait random. It removes the **peaks**. If 800 clients fail at the same instant and all wait exactly 8 seconds, all 800 return in the same instant. Spread at random over 8 seconds, they are about 100 per second.
- **A limit** lets a request fail for good after a few attempts. A **retry budget** is a stricter form: for example, retries may be at most 10% of all requests.
- **A circuit breaker** is a switch in the client. After many failures it opens, and calls fail at once without being sent. After a pause it lets one or two test calls through, and closes again if they work.

## Limits and trade-offs

- **Backoff makes some users wait longer.** In the model, 242 requests out of 24,000 waited more than a minute. When a person is watching, it is often better to show an error early.
- **New users do not back off.** If they alone are more than the server can handle, no retry rule helps. The server must refuse work cheaply, or get more capacity.
- **A retry can repeat the work.** The first attempt may have succeeded with only its reply lost, so retry only what is safe to do twice.

## A common mistake

Retrying at every layer. Suppose the app calls service A, A calls B, and B calls the database, and each of the three makes up to 3 attempts. One click can then become 3 × 3 × 3 = 27 database calls, just when the database is in trouble. Choose one layer to do the retrying.

## Say it in one breath

"When a server fails, the failed requests come back on top of the new ones, and refusing them costs work too. So the server can stay flooded after the original fault is gone. Clients should use exponential backoff, which means waiting longer after each failure, with random jitter so they do not return together. They should also limit their retries, and a circuit breaker should stop calls to a service that keeps failing."
