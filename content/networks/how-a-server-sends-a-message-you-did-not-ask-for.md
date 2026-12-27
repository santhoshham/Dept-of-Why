+++
title = "How can a server send you a message you did not ask for?"
difficulty = "medium"
important = false
tags = ["http", "websocket", "real-time", "api-design"]
author = "santhosh"

[[points]]
say = "The server cannot simply connect to you, so your side must open the connection"
words = ["client|browser|your side|you open|the page", "open|start|connect"]

[[points]]
say = "Polling asks again and again: simple, but wasteful and late"
words = ["polling|poll|again and again|keeps asking|every few seconds"]

[[points]]
say = "Server-sent events keep one reply open, and the server adds messages to it"
words = ["server sent event|sse|event stream|eventsource"]

[[points]]
say = "A WebSocket lets both sides send at any time"
words = ["websocket|web socket", "both|two way|either|bidirectional"]

[[points]]
say = "Open connections use memory and break, so clients must reconnect and catch up"
words = ["reconnect|break|drop|memory|catch up|missed"]

[why]
reason = "HTTP only answers questions, yet chats and live scores appear on your screen without being asked for."
satisfies = "It covers the direction that request and reply leaves out: the server having something to say first."
adds = "You can pick polling, server-sent events or WebSocket by asking who needs to speak and how soon."
importance = "Without it WebSocket looks like the answer to everything live, even when a request every minute would do."
+++

You are watching an order page. After 17 seconds the parcel is marked as shipped, and the page updates by itself. You did not click anything.

But in HTTP the server only replies to requests. How did it reach you, and why did it not simply connect to your browser?

<!-- answer -->

**Short answer:** it cannot normally connect to you, so your browser must open a connection first and give the server a way to use it later. The browser can ask repeatedly (**polling**), keep one reply open for the server to add to (**server-sent events**), or turn the connection into a two-way channel (**WebSocket**).

## Start from the problem

The obvious design is that the server calls you when it has news. Two things prevent this.

- **You cannot be reached.** Your device usually sits behind a home router or a mobile network that drops connections started from outside. Its address also changes.
- **Nobody is listening.** A web server waits at a known address and port. A web page does not.

But a connection that **you** opened works in both directions for as long as it lasts. So every solution has the same shape: the client opens it, and the server uses it.

What remains is a choice: how long should it stay open, and who may speak on it?

## Four ways, on the same 17 seconds

The page opens at second 0, and the parcel ships at second 17.

| Method | What travels | When you learn |
|---|---|---|
| **Polling** every 5 seconds | Requests at 0, 5, 10, 15 and 20. The first four get "no news" | Second 20: three seconds late |
| **Long polling** | One request at 0. The server does not answer until it has news. Then the client asks again | About second 17 |
| **Server-sent events** | One request at 0. The reply never ends, and a new line is added at 17 | About second 17 |
| **WebSocket** | One request at 0 that turns the connection into a two-way channel | About second 17 |

Polling shows the basic trade-off. Ask more often and you waste requests: every 5 seconds is 720 an hour, even if nothing happens. Ask less often and the news is later. The other three avoid the trade-off by leaving something open.

## Server-sent events: a reply that never finishes

HTTP does not say a reply must arrive all at once. So the server sends the start of one and keeps going:

```text
HTTP/1.1 200 OK
Content-Type: text/event-stream

id: 1
data: Order packed

id: 2
data: Order shipped
```

The second message can come a second or an hour after the first. A blank line ends each message. In the browser, a built-in object called `EventSource` reads this. If the connection breaks, it reconnects and sends the last `id` it saw, so the server can send what was missed.

It is ordinary HTTP, but it goes one way. If the page has something to say, it sends a separate request.

## WebSocket: stop speaking HTTP

A chat or a shared drawing needs both sides to talk often. A full HTTP request with headers for each tiny message is heavy. So the browser sends one HTTP request asking to change protocol:

```http
GET /chat HTTP/1.1
Host: example.com
Connection: Upgrade
Upgrade: websocket
Sec-WebSocket-Version: 13
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
```

The server replies `101 Switching Protocols`. From then on the same connection carries small WebSocket messages, and either side may send at any moment. Starting as HTTP lets it use the usual web ports and pass through most existing network equipment.

## What an open connection costs

- **The server must hold it.** 100,000 people watching means 100,000 open connections using memory, even in silence.
- **The message must find the right server.** With ten servers, the one that learns about the parcel may not be the one holding your connection. The servers need a way to pass messages to each other.
- **Silence looks like failure.** Routers and proxies close quiet connections, so systems send small **heartbeat** messages to show the line is alive.
- **You must handle the gap.** WebSocket has no built-in reconnecting or catching up. Your code must do both.

So choose the simplest that fits. News that may be a minute old: polling. A one-way feed, such as scores or progress: server-sent events. Fast talk in both directions: WebSocket.

## A common wrong answer

"With push notifications the server connects to the phone." When an app is closed, it has no connection of its own. But the phone's operating system keeps one open to Apple or Google. The app's server gives the message to them, and they send it down that line. Even here, the phone called first.

## Say it in one breath

"A server usually cannot connect to me, so my browser opens the connection and the server uses it. Polling asks again and again, which is simple but late and wasteful. Server-sent events keep one reply open for messages in one direction, and a WebSocket lets both sides send at any time. Open connections cost memory and break, so the client must reconnect and catch up."
