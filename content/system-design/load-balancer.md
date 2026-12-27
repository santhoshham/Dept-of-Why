+++
title = "How does a load balancer choose a server, and how does it notice that one has died?"
difficulty = "medium"
important = false
tags = ["load-balancing", "scalability", "availability"]
author = "santhosh"

[[points]]
say = "It gives many servers one address and spreads the requests across them, so no server is overloaded"
words = ["spread|distribut|shares|split|divide|evenly|overload"]

[[points]]
say = "Round robin: the servers take turns"
words = ["round robin|take turns|in turn|rotat"]

[[points]]
say = "Least connections: pick the server with the fewest requests in progress"
words = ["least conn|fewest|least busy|least loaded|least response"]

[[points]]
say = "IP hash: a hash of the client's IP address picks the server, so one client keeps reaching the same server"
words = ["hash"]

[[points]]
say = "Health checks find a failed server, and the load balancer stops sending it traffic"
words = ["health|heartbeat|failed|fails|failure|crash|dead|goes down|is down|unhealthy"]

[[points]]
say = "So you can add servers to scale, and the service stays up when one server dies"
words = ["scal|capacity|add more|more servers|availab|stays up|uptime|redundan"]

[why]
reason = "Several identical servers are useless until something decides, for every request, which of them gets it."
satisfies = "Covers how work is spread over machines and how one machine can fail without users losing the service."
adds = "You can match a balancing rule to a kind of traffic, and say what happens between a crash and its discovery."
importance = "Without it, 'add more servers' skips the part that makes several machines behave like one."
+++

Your application runs on five identical servers behind a single address. Some requests take 50 milliseconds and some take 30 seconds, and now and then a server crashes.

How does the load balancer decide where each request goes, and how does it avoid a server that has stopped working?

<!-- answer -->

**Short answer:** a **load balancer** is a server that sits in front of your application servers. Clients connect to its one address, and it passes each request to one of the servers behind it. It does two jobs: it spreads the work so that no server is overloaded, and it stops sending requests to a server that has failed. It picks a server with a rule such as round robin (take turns) or least connections (pick the least busy one).

## Start from the problem

You have five servers, but a user types one name into the browser. Who decides which server gets the request?

The first idea is to let the client choose: give it all five addresses. DNS, the system that turns names into addresses, can do this. But clients remember the old list for a while, so when server 3 dies, some keep calling it. The client also cannot see that server 1 is busy and server 2 is idle.

The decision needs two facts, **who is alive** and **who is busy**, and only something close to the servers can keep them up to date. So put one component in front of them, give clients only its address, and let it decide for every request.

```text
                              +--> Server 1
                              +--> Server 2
Clients --> Load balancer ----+--> Server 3
            (one address)     +--> Server 4
                              +--> Server 5
```

Servers can now join or leave without any client noticing a change of address.

## How it chooses a server

| Algorithm | How it picks | Works well when | Weak point |
|---|---|---|---|
| Round robin | Servers take turns: 1, 2, 3, 4, 5, then 1 again | Servers are equal and requests cost about the same | It ignores how busy each server is |
| Weighted round robin | Servers take turns, but a server with weight 2 gets twice as many turns as a server with weight 1 | Some servers are more powerful than others | Weights are set by hand and still ignore the live load |
| Least connections | The server with the fewest open connections (requests in progress) right now | Some requests take much longer than others | The load balancer must keep a count for every server |
| Least response time | The server that has been answering fastest | Server speed changes over time | The load balancer must keep measuring every server |
| IP hash | A hash function turns the client's IP address into a number, and the number picks the server | The same client should keep reaching the same server | Many users behind one address (an office, for example) all land on one server |

## Round robin and least connections, with numbers

Seven requests arrive. With **round robin** they go to servers 1, 2, 3, 4, 5, 1, 2. That is fair when every request costs the same.

Now suppose request 1 is a large report that takes 30 seconds, and the others take 50 milliseconds. Round robin still gives server 1 every fifth request, although it is still busy with the report.

**Least connections** looks at the live numbers. Say the five servers have 12, 3, 9, 7 and 10 requests in progress. The next request goes to server 2, because 3 is the lowest count. A server that is stuck on slow requests gets fewer new ones.

## How it knows a server is down

The load balancer runs **health checks**. Every few seconds it sends each server a small test request, for example `GET /health`, and expects a `200 OK` reply.

If server 3 fails a few checks in a row, the load balancer takes it out of the list, and round robin becomes 1, 2, 4, 5. The checks continue, and when server 3 passes again it is put back.

There is a gap. With a check every 5 seconds and three failures required, a dead server can stay in the list for up to about 15 seconds. Many load balancers therefore also watch real requests, and try another server when a connection is refused. Requiring several failures is deliberate: removing a server after one slow reply would push its load onto the others, and they might then be slow too.

## Layer 4 and layer 7

The names come from the layer numbers of the OSI model, a standard way to describe networks in seven layers. Layer 4 is the transport layer (TCP and UDP). Layer 7 is the application layer (HTTP).

| Question | Layer 4 load balancer | Layer 7 load balancer |
|---|---|---|
| What does it look at? | Only IP addresses and port numbers | The HTTP request itself: URL path, host name, headers, cookies |
| What can it decide by? | Where the connection comes from and which port it wants | The content, for example `/api/` to one group of servers and `/images/` to another |
| Which traffic can it handle? | Any TCP or UDP traffic | HTTP and HTTPS |
| How much work per request? | Little, because it does not read the content | More, because it must read the request, and decrypt it first if it is HTTPS |

A layer 7 load balancer often does **TLS termination**: it decrypts HTTPS itself and passes plain HTTP to the servers. The certificate then lives in one place, and the servers do not spend time on encryption.

## When the same client must reach the same server

If a server keeps user data in its own memory, the load balancer has to keep sending that user back to it. This is a **sticky session**, done with a cookie or the client's IP address. It works against both jobs of the load balancer: the load becomes uneven, and when that server dies, the data is lost. The better design keeps the servers **stateless**, with user data in a shared store, so the load balancer is free to pick any server.

## A common mistake

Forgetting that the load balancer itself can fail. One load balancer in front of five servers is a **single point of failure**: if it goes down, all five servers are unreachable. Real setups run at least two load balancers, and the second takes over the address if the first stops responding.

## What happens to IP hash when a server is removed?

A common formula is `hash mod number of servers`. Going from 5 servers to 4 changes the result for about 80% of clients, although only the 20% on the removed server had to move. **Consistent hashing** is a different way to map clients to servers that moves only those 20%.

## Say it in one breath

"A load balancer gives many servers one address and spreads requests across them, using a rule such as round robin, least connections or a hash of the client's IP. It runs health checks and stops sending traffic to servers that fail, which is how the service scales and stays available. I would keep the servers stateless, so that any server can take any request."
