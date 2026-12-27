+++
title = "Why are networks built in layers?"
difficulty = "easy"
important = false
tags = ["osi-model", "protocols", "fundamentals"]
author = "santhosh"

[[points]]
say = "Each layer solves one problem, and the layer above can ignore how it is done"
words = ["one job|one problem|ignore|hide|hidden|does not need to know|separate problem|own problem"]

[[points]]
say = "So one layer can be replaced, such as cable by Wi-Fi, without changing the others"
words = ["replac|swap|change|switch", "wi fi|wifi|cable|without|independent"]

[[points]]
say = "Each layer adds its own header on the way down and removes it on the way up"
words = ["header|encapsulat|wrap|envelope"]

[[points]]
say = "MAC addresses are for one local hop, IP addresses are for the whole trip, and ports pick the program"
words = ["mac", "ip", "port"]

[[points]]
say = "The real internet uses four layers (TCP/IP); the seven OSI layers are mostly a shared vocabulary"
words = ["osi|seven|7 layer", "four|4 layer|vocabulary|simpler|describ|tcp ip"]

[why]
reason = "Everyone is told to memorise seven layers, and few are told what problem the layers solve."
satisfies = "It gives the plan the other protocols in this topic fit into: who handles what, and who may ignore it."
adds = "You can place a fault or a device at a layer by asking which header it has to read."
importance = "Without it IP, TCP, TLS and HTTP look like four rivals instead of four parts of one job."
+++

You are reading a page over a network cable. You unplug it, the laptop moves to Wi-Fi, and the browser loads the next page as if nothing had changed. Nobody rewrote the browser to work with radio.

What makes that possible? And what are the "seven layers" people talk about?

<!-- answer -->

**Short answer:** sending data is several separate problems, so each is given to its own **layer**. A layer uses the one below it without knowing how that one works. The browser only knows HTTP, so cable or radio makes no difference to it. The **OSI model** describes seven such layers. The real internet follows a simpler plan with four, called **TCP/IP**.

## Start from the problem

Imagine that each program did everything itself. A browser would have to know how to send bits over cable, over Wi-Fi and over mobile radio, find a route, resend what was lost, and only then ask for a page. An email program would need all of it again.

With 10 kinds of program and 10 kinds of link, that is 10 × 10 = 100 combinations to write. A new kind of radio means changing every program.

A shared library of code would save some work, but both ends must still agree on what each byte means, and they are made by different companies.

So put an agreed meeting point in the middle. Programs learn to talk to it, links learn to carry it, and neither side knows about the other. Now there are 10 + 10 = 20 things to write. On the internet that meeting point is **IP**. The other layers follow from the same idea: find a problem that can be solved alone, solve it once, and hide it.

## What each layer lets the next one ignore

These are the four layers the internet uses, from the bottom up.

| Layer | Problem it solves | What the layer above can now ignore |
|---|---|---|
| Link (Ethernet, Wi-Fi) | Move data to a machine on the same local network | Whether it is copper, glass or radio |
| Internet (IP) | Move data between networks, across the world | Which path it takes and who owns the cables |
| Transport (TCP, UDP) | Reach the right program. TCP also repairs loss and order | Which program is which and, with TCP, that packets get lost |
| Application (HTTP, DNS) | Agree on what the message means | It is the top. Your program uses it directly |

## Follow one request down

Each layer puts its own **header**, a short label with the facts that layer needs, in front of what it was given. This is called **encapsulation**, and it works like putting an envelope inside another envelope.

A laptop asks a web server for a page over plain HTTP:

| Layer | What it adds | Values in this example |
|---|---|---|
| Application | The request | `GET /index.html` |
| Transport | Port numbers, which identify the programs | From port 51000 to port 80 |
| Internet | IP addresses, which identify the two ends | From `192.168.1.10` to `203.0.113.5` |
| Link | MAC addresses, which identify network cards on one local network | From the laptop's card to the home router's card |

```text
[ Link header [ IP header [ TCP header [ GET /index.html ] ] ] ]
```

The link header names the **router**, not the web server. A local address is only good for one hop. At each router that outer envelope is thrown away and a new one is made for the next hop, while the destination IP address inside stays the same. At the server, each layer removes its own header and passes the rest up, until the web server program receives `GET /index.html`.

This tells you where a device works: ask which header it needs to read. A **switch** reads MAC addresses. A **router** reads IP addresses.

## Where do the seven layers come from?

OSI (Open Systems Interconnection) was a separate standard. Its own protocols never came into wide use, but its numbers stayed as vocabulary.

| OSI layers | Internet layer |
|---|---|
| 7 Application, 6 Presentation, 5 Session | Application |
| 4 Transport | Transport |
| 3 Network | Internet |
| 2 Data Link, 1 Physical | Link |

So "a layer 3 problem" means routing or IP addresses, and a "layer 7 load balancer" is one that reads the HTTP request.

## Where the layers leak

The separation is useful, but not perfect.

- **Some protocols fit no single layer.** TLS, which encrypts HTTP, sits between Transport and Application.
- **Some devices cross layers.** A home router also changes the sender's address and port, so it touches the Internet and Transport layers.
- **Hiding can mislead.** TCP often reads a lost packet as "the network is busy" and slows down. On poor Wi-Fi the real cause may be radio noise, but that fact is hidden below.
- **Each header costs space.** IPv4 and TCP together add at least 40 bytes to every packet.

## A common wrong answer

"The internet has seven layers, and data passes through each one." No separate Session or Presentation step runs in most programs. The application does that work itself, or leaves it to TLS. OSI is a way to talk about networks, not a list of parts inside your computer.

## Say it in one breath

"Sending data is several problems, so each layer solves one and hides it from the layer above. That is why I can swap a cable for Wi-Fi without changing HTTP. Each layer adds its own header: MAC addresses for one hop, IP addresses for the whole trip, ports for the right program. The internet uses four layers, and the seven OSI layers are mostly vocabulary."
