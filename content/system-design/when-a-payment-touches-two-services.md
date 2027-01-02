+++
title = "An order needs a payment and a reservation in two services. What if the second one fails?"
difficulty = "hard"
important = false
tags = ["saga", "outbox", "transactions", "microservices", "reliability"]
author = "santhosh"

[[points]]
say = "One database transaction cannot cover services that each have their own database"
words = ["own database|separate database|different database|two databases|one transaction|single transaction"]

[[points]]
say = "A saga is a chain of small local transactions, one in each service"
words = ["saga|chain|series|sequence|step by step", "local|small|own transaction|separate transaction|each service|step"]

[[points]]
say = "If a step fails, the finished steps are undone by new actions, such as a refund: compensation"
words = ["compensat|undo|undone|refund|release|cancel"]

[[points]]
say = "Progress is written down, so after a crash the saga continues where it stopped"
words = ["written down|write down|record|saved|stored|log|outbox", "crash|restart|continue|resume|where it stopped"]

[[points]]
say = "A step may run twice, so repeating it must do no harm"
words = ["twice|repeat|again|idempoten|more than once"]

[why]
reason = "The all-or-nothing promise people rely on ends at the edge of one database, and most purchases cross that edge."
satisfies = "It covers how separate services reach a correct final result together without one shared transaction."
adds = "You can list the undo action for each step, order the steps by risk, and say what happens after a crash at any point."
importance = "A customer could be charged for an order that no longer exists, and nobody could say which service should fix it."
+++

A shop has three services, each with its own database: orders, stock and payments. To place order 1001, one keyboard must be reserved and 1500 must be charged.

The keyboard is reserved. Then the card is refused, or the order service crashes at that very moment. How does the system get back to a correct state?

<!-- answer -->

**Short answer:** no single transaction covers all three databases, so nobody can simply roll everything back. Instead, the order becomes a **saga**: a chain of small transactions, one in each service, where each step has an action that makes up for it. If the payment fails, the reservation is released. The progress is saved after each step, so that a crash pauses the saga and does not lose it.

## Start from the problem

Inside one database this is easy. You put all changes in a **transaction**, and either all of them happen or none. But that works because one system controls all the data.

What are the obvious replacements?

- **Call the services one after another and hope.** If the program stops after the reservation, the keyboard is blocked for ever, for an order that does not exist.
- **Catch the error and undo.** Better, but a crashed program catches nothing. The knowledge of what to undo was in its memory.
- **Make all databases commit together.** This exists and is called **two-phase commit**: a coordinator asks everyone to prepare, then tells everyone to commit. But prepared databases hold their locks until the coordinator speaks. If it is down, they wait. And an outside payment company will not take part.

So accept that the steps happen separately. Then two things are needed: a way to go **back**, and a **memory** that survives a crash.

## Every step has an answer

| Step | Service | Action | If a later step fails |
|---|---|---|---|
| 1 | Orders | Create order 1001 as "pending" | Mark it "cancelled" |
| 2 | Stock | Reserve one keyboard | Release the keyboard |
| 3 | Payments | Charge 1500 | Refund 1500 |
| 4 | Orders | Mark it "confirmed" | Not needed, this is the last step |

The actions in the last column are called **compensations**. They are not a rollback. A rollback makes it look as if nothing happened. A refund is a new event, and the customer sees both lines on the bank statement.

## Follow a refused card, with a crash

One keyboard is in stock. The order service leads the saga and saves its progress in its own database.

| What happens | Saved progress | Free keyboards |
|---|---|---|
| Order 1001 is created | created | 1 |
| Stock reserves the keyboard | created, reserved | 0 |
| Payments refuses the card | created, reserved, refused | 0 |
| **The order service crashes and restarts** | created, reserved, refused | 0 |
| It reads its progress and releases the keyboard | created, reserved, refused | 1 |
| The order is marked "cancelled" | finished | 1 |

I wrote this as a small program and stopped it once after each action. After the restart it always ended in one of two states: confirmed with one charge, or cancelled with the keyboard back.

## Two details that make it work

**Steps must be safe to repeat.** The program may crash after the reservation but before saving "reserved". After the restart it asks again. So each request carries the order number, and the stock service answers "already done" the second time. This is called being **idempotent**.

**Saving and sending must not come apart.** The order service has to save "created" and also tell the stock service. If it crashes between the two, the message is lost. So it writes the message into a table in the **same** transaction as the order, and a small program sends it afterwards, repeating if necessary. That table is an **outbox**.

## Limits and trade-offs

- **Others see the middle.** For a moment the keyboard is reserved for an order that will fail. Another customer may read "sold out". Honest states such as "pending" help.
- **Some steps cannot be undone.** A sent email or a shipped parcel stays sent. Put such steps last, after everything that is likely to fail.
- **A compensation can fail too.** It is retried until it works, and after many attempts a person must look at it.

If the data can live in one database, keep it there. One transaction is far simpler than any saga.

## A common mistake

Treating a timeout as a failure. If the payment service does not answer, the card may have been charged. Do not start undoing on a guess. Ask again with the same order number until you get a clear yes or no.

## Say it in one breath

"One transaction cannot cover services with separate databases. So I use a saga: a chain of local transactions, one per service, each with a compensation such as a refund or releasing the stock. The progress is saved after every step, so after a crash the saga continues where it stopped. Steps can run twice, so repeating one must do no harm. If everything fits in one database, a normal transaction is better."
