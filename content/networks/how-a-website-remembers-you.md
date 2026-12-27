+++
title = "How does a website remember you when HTTP remembers nothing?"
difficulty = "easy"
important = true
tags = ["http", "cookies", "security", "authentication"]
author = "santhosh"

[[points]]
say = "HTTP is stateless: every request stands alone"
words = ["stateless|stands alone|on its own|independent|forget|no memory|remembers nothing"]

[[points]]
say = "After login the server sends a cookie, and the browser sends it back with every request"
words = ["cookie"]

[[points]]
say = "With a session, the cookie holds a random ID and the server keeps the details"
words = ["session", "random|id|guess"]

[[points]]
say = "With a signed token, the details travel with the client and the server checks the signature"
words = ["token|jwt", "sign"]

[[points]]
say = "A session can be ended at once; a signed token normally works until it expires"
words = ["expir|revoke|log out|logout|cancel|delete|end it"]

[why]
reason = "The protocol forgets you after every reply, yet you stay logged in, so something must carry the memory."
satisfies = "It covers how two sides keep a shared identity over separate messages, when the server cannot trust what a client claims."
adds = "You can choose between a session and a signed token by asking who holds the memory and how it is taken back."
importance = "Without it, logging in seems to unlock a connection, and a stolen cookie does not look like a stolen account."
+++

You log in to a shop once. For the next week, every page knows your name and what is in your basket. But HTTP, the protocol carrying those pages, treats each request as if it had never seen you before.

Who is doing the remembering, and what stops you from pretending to be someone else?

<!-- answer -->

**Short answer:** you carry the proof. After you log in, the server gives your browser a small piece of text called a **cookie**, and the browser sends it back with every later request to that site. The cookie holds either a random ID that points to a record on the server (a **session**), or the facts themselves with a signature that cannot be faked (a **signed token**).

## Start from the problem

HTTP is **stateless**: each request must make sense on its own. This is deliberate. A server that remembers nothing between requests can restart without confusing anyone, and any of a hundred servers can answer your next click.

But a shop must know who is asking. Try the obvious ideas:

- **Recognise the IP address.** A whole office can share one address, and your phone's address changes when you leave the house.
- **Recognise the connection.** Connections close all the time, and your next one may reach a different server.
- **Send the password with every request.** This works, but the password must then be kept ready on the device and checked slowly each time. If one request leaks, so does the password.
- **Send a note saying "I am user 42".** Anyone can write 43.

So the browser must send something with each request that is **not the password** and that **nobody can invent**. There are two ways to make such a thing.

## Way 1: a random ID (session)

```http
HTTP/1.1 200 OK
Set-Cookie: sid=9f2c41d07be85a36c1f0e2947d3b6a58; Secure; HttpOnly; SameSite=Lax
```

| Step | What is sent | What the server does |
|---|---|---|
| 1. Log in | Name and password | Checks them, makes a random ID, and saves "9f2c... is user 42" |
| 2. The reply | The `Set-Cookie` line above | Nothing more. It can now forget the connection |
| 3. Open the basket | `Cookie: sid=9f2c...`, added by the browser | Looks up the ID, finds user 42, shows that basket |
| 4. Log out | The same cookie | Deletes the record. The ID now means nothing |

The ID contains no information. It is safe because it is too long and random to guess.

The cost: every server that might answer you must be able to reach the same store of sessions, and look in it on each request.

## Way 2: a signed note (token)

The server can also hand the memory to you. It writes the note `user=42` and adds a **signature**: a value calculated from the note and a secret key that only the server has.

I calculated these with HMAC-SHA-256, a common signing method, and the key `server-secret`. Only the first 16 characters are shown.

| Note | Correct signature |
|---|---|
| `user=42` | `4f4bb0fb2802013e` |
| `user=43` | `4e9997e9d4eca8a7` |

If you change 42 to 43 but keep the old signature, the server recalculates it, sees that the two differ, and refuses. You cannot work out the new one without the key. A popular format for such notes is the **JWT** (JSON Web Token).

Now any server that has the key can check you, with no shared store.

## The trade-off: taking it back

With a session, logging out deletes the record, and the ID is useless at once. With a token there is no record to delete. A stolen copy keeps working until the expiry time written inside it. You can keep a list of cancelled tokens, but then every request needs a lookup again, which is what tokens were meant to avoid. A common compromise is a token that lives for minutes, plus a longer-lived one, checked against a store, that is used to get the next.

## Whoever holds it is you

The server cannot tell your cookie from a stolen copy. That is why the example carries three extra words:

- `Secure`: send it only over HTTPS, so nobody on the network can read it.
- `HttpOnly`: JavaScript on the page cannot read it, so an injected script cannot copy it.
- `SameSite=Lax`: do not attach it to most requests started by other websites.

## A common wrong answer

"The token is safe because it is encrypted." An ordinary JWT is **signed**, not encrypted. Anyone who holds it can read it. The signature only stops them from changing it, so never put a secret inside.

## Say it in one breath

"HTTP is stateless, so the browser has to bring proof with every request, usually in a cookie. With a session, the cookie is a random ID and the server keeps the details. With a signed token, the details travel with the client and the signature stops changes. A session can be deleted at once, while a token normally works until it expires."
