+++
title = "Your device already has an IP address, so why does it need a MAC address too?"
difficulty = "medium"
important = false
tags = ["arp", "mac-address", "ip", "fundamentals"]
author = "santhosh"

[[points]]
say = "An IP address says where a device is, so it changes when the device joins another network"
words = ["where|location|place", "chang|network|block|move"]

[[points]]
say = "A MAC address identifies a network card on the local network and says nothing about location"
words = ["mac", "card|local|hardware|identif"]

[[points]]
say = "ARP finds the MAC address: ask everyone on the local network who has this IP address"
words = ["arp|who has|asks everyone|ask everyone|broadcast"]

[[points]]
say = "For a distant server, the device asks for the router's MAC address, not the server's"
words = ["router|gateway"]

[[points]]
say = "At each hop the MAC addresses are replaced, while the destination IP address stays"
words = ["each hop|every hop|each step|each router|every router|one hop"]

[why]
reason = "Two addresses for one device look like a mistake, and the usual explanation names them without saying why one cannot do both jobs."
satisfies = "It covers the last few metres of delivery, where an IP address must be turned into a real device on a cable or on Wi-Fi."
adds = "You can say which device a packet is handed to first, and read the table that your own computer keeps with arp -a."
importance = "Without it, routing would end at the right network with no way to reach the right machine inside it."
+++

A laptop at `192.168.1.10` wants to print on a printer at `192.168.1.20`. It knows the printer's IP address. Yet before it sends anything, it calls out to the whole network: "who has `192.168.1.20`?"

It already has an address, so what is it still missing? And why are there two kinds?

<!-- answer -->

**Short answer:** an **IP address** says **where** a device is in the world's networks, so that routers can bring a packet to the right network. A **MAC address** identifies one **network card** on the local network, so that the last step reaches the right device. The question the laptop shouts is **ARP** (Address Resolution Protocol). It finds the MAC address that belongs to an IP address.

## Start from the problem

On a local network, many devices share the same Wi-Fi or are joined by a **switch**, a box that passes data between cables. Each card must know which data is meant for it. So each card has a number, normally given by its maker: the MAC address, 48 bits long, such as `00:00:5e:00:53:20`.

Why not use that number for everything?

- **Only MAC addresses.** The number says nothing about location. Two neighbouring cards may come from different factories. A router would need one row for every device on earth, and a new route each time a phone moves. IP addresses are given out in blocks by network, so one row covers a whole block.
- **Only IP addresses.** This could be designed, but then every card and switch must understand IP. Local networks were built to carry any protocol, and a card must be reachable before it has an IP address: a new device uses its MAC address when it asks for one.

So there are two jobs: find the right network, and find the right card in it. The first number depends on where you are. The second does not. What is missing is a link between them, and it cannot be fixed in advance, because IP addresses are lent and change.

## Ask everybody

The simplest link is a question. A message to the special address `ff:ff:ff:ff:ff:ff` is a **broadcast**: every device on the local network receives it.

| Step | Who | What is sent |
|---|---|---|
| 1 | Laptop, to everyone | "Who has `192.168.1.20`? Tell `192.168.1.10`" |
| 2 | Printer, to the laptop | "I do. My MAC address is `00:00:5e:00:53:20`" |
| 3 | Laptop | Saves the pair in its ARP table |
| 4 | Laptop, to that MAC address | The document |

Other devices ignore step 1. The saved row is used for the next packets, and is checked or removed after a while, because the printer may get another IP address. You can see your own table with `arp -a` on macOS, Windows and many Linux systems.

## What if the server is far away?

Now the laptop opens a page on `203.0.113.5`. It must not shout for that address, because a broadcast does not leave the local network.

The laptop first compares addresses. Its settings say that its network is `192.168.1.0/24`, which covers `192.168.1.0` to `192.168.1.255`. The server is outside. So the laptop hands the packet to its router, `192.168.1.1`, and it asks ARP for the **router's** MAC address.

| Part of the journey | Destination MAC | Destination IP |
|---|---|---|
| Laptop to home router | The home router's card | `203.0.113.5` |
| Home router to provider | The provider's router | `203.0.113.5` |
| Last router to server | The server's card | `203.0.113.5` |

The IP address names the end of the journey. The MAC address names only the next stop, and each router replaces it. (Some links between routers join only two machines and need no MAC addresses at all.)

This also means that a website does not receive your MAC address from the network. It is gone after the first hop.

## Limits

- **ARP believes anyone.** There is no proof in the answer. A bad device on the same Wi-Fi can claim "I am the router" and receive your traffic. This is **ARP spoofing**. Managed networks can block it, and encryption such as HTTPS keeps the contents safe even when it works.
- **Shouting does not scale.** Every device must look at every broadcast. That is one reason large networks are cut into smaller ones with routers between them.
- **IPv6 does it differently.** It uses Neighbor Discovery, which asks a small group and not everyone. The idea is the same.

## A common wrong answer

"A MAC address is permanent and unique, so it is the device's real identity." Software can change it. Modern phones normally use a made-up one for each Wi-Fi network, so that shops cannot follow a person from place to place. It needs to be unique only on its own local network.

## Say it in one breath

"An IP address says where a device is, so routers can find its network, and it changes when the device moves. A MAC address identifies a card on the local network. ARP connects them by asking everyone locally who has an IP address. For a distant server I ask for the router's MAC address, and at each hop the MAC addresses are replaced while the destination IP stays."
