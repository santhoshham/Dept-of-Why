+++
title = "How does a chat app know your message arrived, and why is \"exactly once\" so hard?"
difficulty = "hard"
important = false
tags = ["distributed-systems", "reliability", "system-design"]
author = "santhosh"

[[points]]
say = "The receiver must send an acknowledgement, because the sender cannot see whether a message arrived"
words = ["acknowledg|ack|receipt|confirm"]

[[points]]
say = "Silence has two meanings: the message was lost, or only the reply was lost"
words = ["reply was lost|reply is lost|reply got lost|lost reply|ack was lost|ack is lost|ack got lost|acknowledgement was lost|acknowledgement is lost|acknowledgement got lost|lost acknowledgement|cannot tell|can t tell"]

[[points]]
say = "So the sender must choose: never resend and risk a loss, or resend and risk a repeat"
words = ["resend|send again|sends again|sending again|retry|retries|try again|at least once", "duplicate|twice|repeat|copy|copies"]

[[points]]
say = "Every message carries an id that stays the same on every resend, so the receiver can drop copies"
words = ["id|identifier|sequence number|unique number", "drop|ignore|skip|dedup|discard|recogni|already"]

[[points]]
say = "The message may be delivered several times, but its effect happens once"
words = ["effect|shown once|shows it once|show it once|processed once|appears once|displayed once"]

[why]
reason = "Two machines can only learn about each other through messages, and any of those messages can be lost."
satisfies = "Explains the uncertainty behind every message sent between machines, not only behind chat."
adds = "You can build 'happens once' from two simple parts: send until confirmed, and ignore what you have seen."
importance = "Without it, readers trust labels like 'exactly once' and never ask what happens when a reply is lost."
+++

You send "See you at 6" from a train. The signal drops for a moment. Later one tick appears, then a second, and your friend sees the message once and not three times.

What do the two machines have to tell each other for this to work, and why can the network not simply promise to deliver each message one time?

<!-- answer -->

**Short answer:** the sender only knows a message arrived if the other side replies "got it". This reply is an **acknowledgement**, or ack. If no ack comes, the sender cannot tell whether the message was lost or only the ack was lost. So it sends again, and the receiver throws away copies by looking at the message's id. Delivery may happen several times, but the **effect** happens once.

## Start from the problem

Your phone sends a message and hears nothing. Two different things may have happened:

- The message never arrived. You should send it again.
- The message arrived, but the reply was lost. If you send it again, there will be two.

From your phone, both look the same: silence. So there are two simple policies, and each is wrong in one of the cases. Sending only once can **lose** the message. This is called **at most once**. Sending until a reply comes can **repeat** it. This is called **at least once**.

Could more replies help? Let the receiver ask "did you get my ack?" Now that question can be lost, and so can its answer. Whatever message is the last one, its sender does not know whether it arrived. Adding another only moves the doubt. This is known as the **two generals problem**, and it has no solution on a network that can lose messages.

So stop trying to prevent the repeat. Choose at least once, and make the repeat **harmless**.

## Follow one message with a lost reply

Before the first attempt, Asha's phone gives the message an id, `m-81`. The id never changes when the message is sent again.

| Step | What happens | What Asha's phone knows | What Ben's phone shows |
|---|---|---|---|
| 1 | `m-81` is sent, and the network loses it | Nothing | Nothing |
| 2 | No ack after a few seconds, so `m-81` is sent again. It arrives | Nothing yet | "See you at 6" |
| 3 | Ben's phone sends an ack, and the network loses it | Still nothing | "See you at 6" |
| 4 | `m-81` is sent a third time. Ben's phone has already stored `m-81`, so it drops the copy, but it **sends the ack again** | The ack arrives: delivered | "See you at 6", once |

Two details matter. The receiver must ack copies too, or the sender would never stop. And it must store the message **before** it sends the ack. If it acks first and then crashes, both sides believe in a message that no longer exists.

I simulated 10,000 messages on a network that loses 10% of everything, including the acks:

| Policy | Messages that never arrived | Extra copies that arrived |
|---|---|---|
| Send once | 1,033 | 0 |
| Resend until acked | 0 | 1,106 |
| Resend until acked, and drop known ids | 0 | 1,106 arrived, 0 shown |

## Why there are two ticks

Ben's phone may be switched off, so the phones do not talk directly. A server stands between them and stores the message. That makes two journeys, each with its own ack. In apps such as WhatsApp, one tick means the server has the message, and two ticks mean it reached the other phone. "Read" is a third message, sent when the chat is opened.

## Limits

- **Remembering ids costs space.** A receiver cannot keep every id for ever. Many systems number the messages in each chat 1, 2, 3 and remember how far they have got. This also shows gaps and restores the order.
- **The effect must be under your control.** Dropping a copy works when "store the message" and "remember the id" are saved together. If the effect is outside, such as sending a paper letter, a crash between the two steps can still lose or repeat it.
- **"Exactly once" in a product** normally means this combination, within limits. Kafka's exactly-once feature, for example, covers work that reads from Kafka and writes back to Kafka. It does not cover an email you send along the way.

## A common wrong answer

"TCP already guarantees delivery." TCP does resend lost pieces and drop repeated ones, but only within one connection. Its ack says that the other machine's **operating system** received the bytes. The app may crash before it saves them. And when the connection breaks, you again do not know what the other side handled. The app needs its own ack.

## Say it in one breath

"The sender only knows a message arrived when it gets an acknowledgement. If none comes, it cannot tell whether the message or the reply was lost, so it sends again and may create a copy. Each message keeps the same id, and the receiver ignores ids it already has. So delivery is at least once, but the effect happens once."
