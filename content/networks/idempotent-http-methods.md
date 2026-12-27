+++
title = "The reply never came. Is it safe to send the request again?"
difficulty = "easy"
important = false
tags = ["http", "rest", "api-design"]
author = "santhosh"

[[points]]
say = "Idempotent means that repeating a request leaves the server in the same state as doing it once"
words = ["same state|same result|same effect|same outcome|same as|nothing more|no further|no additional|no extra|no more|without extra|without additional|without further|without changing|harmless"]

[[points]]
say = "GET, HEAD, OPTIONS, PUT and DELETE are idempotent, so they can be sent again after a timeout"
words = ["put", "delete"]

[[points]]
say = "POST is not idempotent: sending it twice can create two orders or charge a card twice"
words = ["post", "post is not|post isn t|not idempotent|non idempotent|twice|duplicate|second|two orders|another"]

[[points]]
say = "To make POST safe, the client sends an idempotency key: a unique ID that it reuses on every retry"
words = ["idempotency key|idempotent key|unique id|unique key|uuid|request id|unique identifier|unique token"]

[[points]]
say = "The server saves the key with its response, and for a repeat it returns the saved response without doing the work again"
words = ["saved|stored|stores|saves|cached|previous|earlier|original|seen|already|recogni|dedup|skip"]

[why]
reason = "When a reply is lost, the client cannot tell whether the work was done, and it still has to decide what to do."
satisfies = "It covers the uncertainty that remains even with TCP: a delivered request and a lost reply look like no request at all."
adds = "You can decide which requests may be retried, and design a payment call that charges once however often it is sent."
importance = "Without it, retry code that looks helpful creates second orders and second charges on every poor connection."
+++

A client sends a request, the connection times out, and the client does not know whether the server processed it.

Which HTTP methods are safe to send again, what does "idempotent" mean, and how do you make a `POST` safe to retry?

<!-- answer -->

**Short answer:** a method is **idempotent** if sending the same request several times leaves the server in the same state as sending it once. `GET`, `HEAD`, `OPTIONS`, `PUT` and `DELETE` are idempotent, so they can be sent again after a timeout. `POST` is not, and `PATCH` is not guaranteed to be. To retry a `POST` safely, the client sends an **idempotency key**: a unique ID that lets the server recognise the repeat.

## Start from the problem

You press Pay, and no reply comes. The request may have been lost on the way there. Or the server charged the card, and only the **reply** was lost. From your side the two look exactly the same.

- **Never retry.** Then every lost request is a lost order.
- **Always retry.** Then every lost reply is a second charge.
- **Ask the server first whether it happened.** That question can be lost too, and the first request may still be on its way.

No number of messages removes the doubt, because the last one can always be lost. So stop trying to find out. Make a repeat **harmless**, and then you can simply send it again.

Some requests are already like that:

| What really happened | If it resends `PUT /users/7` | If it resends `POST /orders` |
|---|---|---|
| The request never reached the server | The user is updated once. Correct | One order is created. Correct |
| The server did the work, but the reply was lost | The user is set to the same content again. Still correct | A second order is created. Wrong |

## Two words: safe and idempotent

- **Safe**: the request only reads. It does not ask the server to change anything.
- **Idempotent**: the request may change something, but repeating it changes nothing more.

Every safe method is idempotent. Not every idempotent method is safe: `DELETE` changes data, but deleting twice ends in the same place as deleting once.

| Method | Safe (only reads)? | Idempotent (a repeat is harmless)? | Typical use |
|---|---|---|---|
| `GET` | Yes | Yes | Read a resource |
| `HEAD` | Yes | Yes | Read only the headers of a resource |
| `OPTIONS` | Yes | Yes | Ask which methods are allowed |
| `PUT` | No | Yes | Replace a resource with the content sent |
| `DELETE` | No | Yes | Remove a resource |
| `POST` | No | No | Create a resource or trigger an action |
| `PATCH` | No | Not guaranteed | Change part of a resource |

A **resource** is the thing a URL points to, such as one user or one order.

## Why each one behaves that way

- `PUT /users/7` with a full user in the body means "make user 7 look exactly like this". Sending it five times leaves the same user 7. (One warning: if somebody else changed the user between your first try and your retry, the retry overwrites their change. Idempotent means that repeating is harmless, not that nobody else is writing.)
- `DELETE /users/7` removes the user. A second call finds nothing and may return `404 Not Found`. The two responses differ, but the state is the same: user 7 does not exist. Idempotency is about the **state on the server**, not about the response.
- `POST /orders` means "create a new order". Each call creates another one, with a new ID.
- `PATCH` depends on the change. "Set the name to Sam" can be repeated safely. "Add 1 to the login count" cannot.

## Making POST safe to retry

Use an idempotency key.

1. Before the first attempt, the client makes up a unique ID, usually a UUID (a long random string), and sends it in a request header. The usual name for the header is `Idempotency-Key`.
2. The server saves the key, does the work, and stores the response with the key. The key must be claimed **before or together with** the work, in one database transaction where possible. Otherwise two copies arriving at the same moment could both find no key and both do the work.
3. If a request arrives with a key the server has already saved, the server does not do the work again. It returns the saved response.

```http
POST /payments HTTP/1.1
Host: api.example.com
Content-Type: application/json
Idempotency-Key: 7f3c9a2e-41d8-4b6a-9c1e-2d5f8a0b6e11

{"amount": 500, "currency": "INR"}
```

Follow one payment through:

1. The client sends this request. The server charges 500 rupees and creates payment 9001. The reply is lost on the way back.
2. The client sees a timeout and sends the same request again, with the **same** key.
3. The server finds the key, skips the charge, and returns "payment 9001" again. The customer is charged once.

Without the key, step 3 would charge the card a second time and create payment 9002.

`Idempotency-Key` is not part of the HTTP standard itself. It is a convention that payment APIs such as Stripe use.

## Common mistakes

- **Creating a new key for every attempt.** The key must be created once per operation and reused for every retry of it. A fresh key on each retry looks like a new payment to the server, so it protects nothing.
- **Thinking the method name does the work for you.** The HTTP standard says what each method should mean, but your server code has to keep the promise. If a `GET` handler deletes or changes data, then browsers, caches, search engine crawlers and automatic retries, which all assume `GET` is harmless, will change your data.

## Follow-up questions

- **Who retries automatically?** Browsers, proxies and HTTP libraries may resend an idempotent request on their own when a connection fails. The HTTP standard tells them not to do this for `POST` unless they know that a repeat is harmless.
- **Does the same idea appear elsewhere?** Yes. Many message queues deliver "at least once", so a message can arrive twice. The consumer saves the ID of each message it has handled and skips repeats.

## Say it in one breath

"Idempotent means that repeating a request leaves the server in the same state as doing it once. GET, HEAD, OPTIONS, PUT and DELETE are idempotent, so I can retry them after a timeout. POST is not, so I send an idempotency key, and the server returns the saved result instead of doing the work twice."
