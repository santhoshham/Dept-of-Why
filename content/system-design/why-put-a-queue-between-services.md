+++
title = "Why put a queue between two services when one could simply call the other?"
difficulty = "easy"
important = true
tags = ["queue", "system-design", "reliability", "scalability", "message-queue"]
author = "santhosh"

[[points]]
say = "A direct call ties the two together: if the called service is slow or down, the caller is stuck too"
words = ["direct|call|both|same time|same moment", "slow|down|wait|stuck|fail"]

[[points]]
say = "A queue stores the message, so the sender can continue at once and the receiver can work later"
words = ["store|stored|keeps|holds|saved|written", "later|when it is ready|own speed|own pace|catch up|continue"]

[[points]]
say = "A queue absorbs a short burst: the backlog grows, then shrinks when the traffic drops"
words = ["burst|spike|peak|backlog|buffer|smooth"]

[[points]]
say = "It adds no capacity: if messages always arrive faster than they are handled, the queue grows without end"
words = ["capacity|faster than|forever|without end|average|never empt|keeps growing|grows"]

[[points]]
say = "A message can arrive twice, so the receiver must handle repeats safely"
words = ["twice|duplicate|repeat|more than once|at least once|again"]

[why]
reason = "A direct call is simpler, so adding a third component needs a real reason."
satisfies = "Shows how one part of a system can be slow or broken without stopping the parts around it."
adds = "You can calculate how a backlog grows and empties, and tell when a queue only hides a lack of capacity."
importance = "Without it, a queue looks like a magic way to go faster, and its delays and repeats come as a surprise."
+++

A shop has an order service and an email service. When a customer places an order, the order service calls the email service to send a receipt. During a sale, orders arrive faster than emails can be sent.

Many teams would put a queue between the two. What does the queue change, and what can it not fix?

<!-- answer -->

**Short answer:** a direct call needs both services to be working, and fast enough, **at the same moment**. A **queue** is a store of messages waiting to be handled. The sender puts a message in and continues, and the receiver takes messages out at its own speed. This lets the receiver be slow or down for a while. It does not make the receiver faster.

## Start from the problem

With a direct call, the order service waits for the email service to answer. So the customer waits for an email to be sent before seeing "order placed". If the email service is down, the order fails too, although the order itself was fine.

There are obvious repairs:

- **Ignore the error.** The order succeeds, but the receipt is never sent.
- **Try again until it works.** The customer waits even longer, and the unsent receipt exists only in the memory of the order service. If that crashes, it is gone.
- **Make the email service big enough for the busiest minute of the year.** It works, but most of that hardware is idle on every other day.

All three keep the same assumption: the work must happen *now*. But a receipt may arrive a minute later and nobody minds. What must happen now is only that we **do not forget it**. So write the request down somewhere safe, and let the email service come for it. That safe place is the queue.

## Follow a burst through the queue

The email service can send 40 emails per second. A sale brings 100 orders per second for 10 seconds, and then traffic falls to 20 per second.

| Time | Orders per second in the period before | Emails sent per second | Messages waiting |
|---|---|---|---|
| 0 s | None yet | 0 | 0 |
| 5 s | 100 | 40 | 300 |
| 10 s | 100 | 40 | 600 |
| 20 s | 20 | 40 | 400 |
| 30 s | 20 | 40 | 200 |
| 40 s | 20 | 40 | 0 |

During the burst, 60 messages per second are left over. Afterwards the service has 20 per second to spare, so the backlog empties. The worst wait is for the order at second 10: 600 messages are ahead of it, so its receipt is sent about 15 seconds later. Every order was accepted immediately.

With direct calls, 60 requests per second would have had to wait or fail.

## Why a crash does not lose the message

The receiver does not remove a message by reading it. It reads the message, sends the email, and then tells the queue "done". This reply is called an **acknowledgement**. If the receiver crashes before it, the queue gives the message out again.

That has a price. If the crash comes after the email was sent but before the acknowledgement, the message is handled **twice**. So the receiver should recognise a repeat, for example by remembering the order numbers it has handled.

## What a queue cannot fix

- **Too little capacity.** If orders arrive at 60 per second all day and only 40 are handled, the queue grows by 20 per second. That is 72,000 more messages every hour. A queue moves work from a busy moment to a quiet one, so there must be a quiet one. Otherwise add receivers, or refuse some work.
- **A message that always fails.** One with a broken address would be retried for ever. After a few attempts it is moved to a separate list, a **dead letter queue**, for a person to look at.
- **The gap before the queue.** The order service can save the order and crash before it sends the message. A common cure is to save the message in the same database transaction as the order, and have a small program copy it to the queue. This is called an **outbox**.

You also have one more system to run and watch. The most useful number to watch is the age of the oldest message.

## A common mistake

Putting a queue where the caller needs the answer. "Is this password correct?" cannot be answered later, so a queue only adds a delay. Ask: can the user continue without the result? If yes, a queue fits. If no, call directly.

## Say it in one breath

"With a direct call, both services must be up and fast at the same moment, so a slow receiver makes the sender wait or fail. A queue stores the message, so the sender continues and the receiver works at its own speed, which absorbs a burst. It adds no capacity: if work always arrives faster than it is handled, the backlog keeps growing. And a message can be delivered twice, so the receiver must handle repeats."
