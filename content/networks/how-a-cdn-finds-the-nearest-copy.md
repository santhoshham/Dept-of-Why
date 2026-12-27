+++
title = "How can one website be fast on every continent, and how does your request find the nearest copy?"
difficulty = "medium"
important = false
tags = ["cdn", "caching", "dns", "latency"]
author = "santhosh"

[[points]]
say = "Distance costs time on every round trip, so a CDN keeps copies of files in many cities"
words = ["cop|cache", "many cities|many places|near the|close to|nearby|around the world"]

[[points]]
say = "One way to find a copy: DNS gives different users different addresses for the same name"
words = ["dns", "different address|different answer|nearby address|address of a|address near"]

[[points]]
say = "Another way: anycast, where many places announce one address and routing picks one of them"
words = ["anycast|same address|same ip|one address"]

[[points]]
say = "The first request for a file misses and goes to the origin; later ones are answered nearby"
words = ["miss|origin|main server|first request|first visitor"]

[[points]]
say = "Copies can be old, so files need a lifetime, or a new name when they change"
words = ["old|stale|out of date|expire|lifetime|max age", "new name|version|purge|lifetime|expire|max age|rename"]

[why]
reason = "One name in the address bar leads people in Chennai and in Paris to different machines, and neither of them chose one."
satisfies = "It connects two parts of the topic, name lookup and routing, by showing how both are used to shorten a distance."
adds = "You can say which parts of a site a CDN will speed up, and why a visitor may still get yesterday's file."
importance = "Without it, the reader knows that distance is slow but not how large sites avoid it, or why an update does not appear everywhere at once."
+++

A shop keeps its web server in Virginia, in the United States. A customer in Chennai opens the site, and the pictures appear almost at once. A customer in Paris sees the same.

Both typed the same name. The server did not move. So which machine answered them, and who decided that?

<!-- answer -->

**Short answer:** a machine nearby answered. A **CDN** (content delivery network) has servers in many cities, and each keeps copies of the shop's files. The request is guided there without the customer noticing, in one of two ways: **DNS**, the system that turns names into addresses, answers with a nearby server's address, or many cities share one address and the internet's own routing picks one.

## Start from the problem

A signal needs time to cross an ocean, and opening a page takes several trips there and back. More bandwidth does not shorten them. Only less distance does.

- **Move the server.** Then it is close to Chennai and far from Paris.
- **Run the whole shop in 100 cities.** Now 100 databases must agree on every order, which is hard and expensive.

Look at what is being sent. Most of the bytes are pictures, style files and scripts, and they are **the same for everybody**. Only a small part, such as the basket, is personal. So copy the shared part to many cities and leave the rest in one place.

The city machines are called **edge servers**. The shop's own server is the **origin**.

Now a new problem appears. There is one name and 100 copies. Somebody must pick.

## Two ways to pick

**By name.** The shop points its name at the CDN's DNS servers. When a question arrives from an Indian network, they answer with the address of a server in India. A question from France gets another address. The same name has different answers.

**By route.** All the cities announce the **same IP address** to the networks around them. Each network simply sends the packet along the path it prefers, and that usually ends at a city nearby. This is called **anycast**. No machine chooses for each visitor. The choice comes out of ordinary routing.

| Question | DNS method | Anycast |
|---|---|---|
| What does the visitor's computer get? | An address chosen for its region | The same address as everyone |
| Who picks the city? | The CDN's DNS server | The networks on the way |
| What can go wrong? | The DNS server may see your resolver (the machine that asks for you), not you, and guess the wrong place | The path a network prefers is not always the shortest |

Large CDNs use one or both.

## Follow three requests

Take a round trip of 200 ms from Chennai to Virginia, and 10 ms to an edge server in Chennai. These numbers are examples. A new HTTPS connection needs three round trips, the last of which fetches the file. We ignore the servers' working time.

| Request | What happens | Time |
|---|---|---|
| No CDN | 3 × 200 | 600 ms |
| CDN, first visitor | 3 × 10 to the edge. The file is not there (a **miss**), so the edge asks the origin over a connection it already has open: + 200 | 230 ms |
| CDN, next visitor | 3 × 10. The edge has the file (a **hit**) | 30 ms |

Even the miss is faster. The slow steps that open a connection happen over the short distance, and only one trip crosses the ocean.

## Limits

- **Copies become old.** The origin sends a lifetime with each file, for example `Cache-Control: max-age=3600`, which allows a copy to be used for an hour. If the picture changes after five minutes, some visitors see the old one. A common answer is to give each new version a new name, such as `logo.8f3a.png`. Many CDNs can also be told to delete a copy.
- **Personal pages must not be shared.** If a CDN stores Asha's account page by mistake, the next visitor may see it. Such pages are marked `Cache-Control: private` or `no-store`.
- **Rare files gain less.** Copies nobody asks for are thrown out, so an unpopular file often misses.
- **One supplier serves many sites.** When a large CDN has a fault, thousands of unrelated sites can fail together.

You can often see the result yourself. In the browser's developer tools, many CDNs add a response header such as `x-cache` or `cf-cache-status`, with the value `HIT` or `MISS`.

## A common wrong answer

"A CDN hosts the website." Usually it holds copies, while the origin still owns the data and handles orders. If the origin fails, files that are already copied may keep working, but the checkout does not. Some CDNs can also run code at the edge, but the shared data must still live somewhere.

## Say it in one breath

"Distance makes every round trip slow, so a CDN keeps copies of shared files in many cities. The visitor reaches one through DNS, which gives a nearby address, or through anycast, where many cities announce the same address. The first request misses and goes to the origin, and later ones are answered nearby. Copies can become old, so they need a lifetime or a new name."
