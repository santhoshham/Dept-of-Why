+++
title = "Why is your phone's IP address different from the one websites see?"
difficulty = "easy"
important = false
tags = ["ip", "nat", "internet", "fundamentals"]
author = "santhosh"

[[points]]
say = "There are only about 4.3 billion IPv4 addresses, too few for one per device"
words = ["4 3 billion|4 billion|four billion|32 bit|run out|ran out|not enough|too few|shortage"]

[[points]]
say = "Inside the home, devices use private addresses that other homes reuse"
words = ["private|reuse|local address"]

[[points]]
say = "The router replaces the private address with its own public address on the way out (NAT)"
words = ["nat|network address translation|translat|rewrit|replac|swap", "router"]

[[points]]
say = "It gives each conversation a port and remembers it in a table, so replies reach the right device"
words = ["port", "table|remember|record|map"]

[[points]]
say = "A packet from outside that matches no table entry has nowhere to go, so outsiders cannot simply connect in"
words = ["outside|stranger|incoming|unexpected|unsolicited|inbound|from the internet"]

[why]
reason = "Your phone reports one address and a website reports another, and both are telling the truth."
satisfies = "It explains how billions of machines communicate when there are not enough IPv4 addresses for all of them."
adds = "You can follow a reply back through a home router, and explain why a server on your laptop is not reachable from outside."
importance = "Without it, one address per machine looks true, and port forwarding, shared IP bans and call relays make no sense."
+++

Your phone's Wi-Fi settings say its IP address is `192.168.1.11`. A "what is my IP" website says `198.51.100.7`. Your laptop, on the same Wi-Fi, sees that same second address on the website.

Which address is real? And if the phone and the laptop share one, how does a reply reach the right device?

<!-- answer -->

**Short answer:** both are real, in different places. `192.168.1.11` is a **private address** that works only inside your home. `198.51.100.7` is the **public address** of your router. The router replaces the private address with its own on every packet that leaves, and keeps a table so it can send each reply to the right device. This is called **NAT** (network address translation).

## Start from the problem

A packet carries two addresses: where it is going, and where the reply should go. The simplest plan is a different address for every device in the world.

The older and still very common version of IP, **IPv4**, writes an address in 32 bits. That allows 4,294,967,296 addresses, fewer than one per person. By the 1990s it was clear they would run out.

The proper fix is a longer address. **IPv6** has 128 bits, which is plenty. But an IPv4-only machine cannot talk to an IPv6-only one, so nearly every network and website has to be upgraded before the old version can go. That has taken decades.

A quicker idea needs no change to the rest of the internet: let a whole home share **one** public address. Inside, devices use addresses from ranges set aside for private use, such as `192.168.x.x` and `10.x.x.x`. Millions of homes can reuse the same ones, because these never appear on the public internet.

That leaves one difficulty. If every reply comes back to the same address, whose reply is it?

## Where the private address comes from

You never typed `192.168.1.11`. When the phone joined the Wi-Fi, it did not even know who to ask, so it called out to the whole local network: "can anyone give me an address?" The router answered with a free one, on loan for a limited time. This protocol is **DHCP** (Dynamic Host Configuration Protocol). It also tells the phone the router's address and which DNS resolver to use.

## Follow two devices through one router

The trick uses **port numbers**. A port is a number from 0 to 65535 that tells a machine which conversation a packet belongs to.

The laptop and the phone both contact the web server `203.0.113.5` on port 443. By chance, both chose port 51000 for their own side.

| Device | Address inside | The router rewrites it to | Row saved in the router's table |
|---|---|---|---|
| Laptop | `192.168.1.10:51000` | `198.51.100.7:62001` | 62001 belongs to `192.168.1.10:51000` |
| Phone | `192.168.1.11:51000` | `198.51.100.7:62002` | 62002 belongs to `192.168.1.11:51000` |

Now the server answers the phone:

1. The server sends its reply to `198.51.100.7:62002`. That is the only address it ever saw.
2. The router looks up port 62002 and finds `192.168.1.11:51000`.
3. It writes that address into the packet and sends it over the Wi-Fi. The phone never knows anything was changed.

The server sees two connections from one address, told apart only by port.

## What this costs

- **Outsiders cannot start a conversation.** If a packet arrives for port 62050 and no row matches, the router does not know which device should get it, so it drops it. To run a game server at home you must add a permanent row by hand, called **port forwarding**. Video calls need helper servers so that two people behind routers can reach each other.
- **The table forgets.** Rows for quiet conversations are removed after a while. This is one reason apps send small "still here" messages.
- **An address is not a person.** Blocking one address can block a whole office. Mobile operators and some internet providers also place many customers behind one address, so thousands of people may share it.

With IPv6, devices normally have public addresses of their own and this translation is not needed.

## A common wrong answer

"NAT is a firewall." It does drop unexpected packets, but only because it does not know where to send them. A **firewall** decides on purpose what is allowed. The difference matters with IPv6: there is usually no NAT, so the router needs a real firewall rule to keep strangers out. NAT also does nothing about a harmful connection that a device inside opens itself.

## Say it in one breath

"There are too few IPv4 addresses for every device, so a home shares one public address and uses private ones inside. The router rewrites each outgoing packet with its public address and a port, and remembers in a table which device that port belongs to. Replies are matched against the table. An unexpected packet from outside matches nothing, so it is dropped."
