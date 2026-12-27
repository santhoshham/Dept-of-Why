+++
title = "How does your computer find a website's address when no single server knows them all?"
difficulty = "easy"
important = true
tags = ["dns", "internet", "caching"]
author = "santhosh"

[[points]]
say = "The browser and the operating system check their own caches first"
words = ["browser|operating system|os|computer|device|local|hosts file", "cache|already know|remember"]

[[points]]
say = "If the name is not cached, the computer asks a recursive resolver, which does the searching for it"
words = ["resolver|recursive|isp|internet provider"]

[[points]]
say = "The resolver asks a root server, which points to the servers for the top-level domain"
words = ["root"]

[[points]]
say = "The top-level domain server (for example the .com server) points to the domain's own server"
words = ["tld|top level|com server|com name|com zone|com domain|com then|dot com"]

[[points]]
say = "The domain's authoritative server holds the real records and returns the IP address"
words = ["authoritative|domain s own|own name server|own server|server of the domain|server for the domain|servers of the domain|servers for the domain|domain s name server|domain s nameserver|domain s server"]

[[points]]
say = "Every answer is cached for its TTL (time to live), so most lookups stop at the resolver"
words = ["ttl|time to live|expir|cached for|saved for|kept for"]

[why]
reason = "You type a name, the network only understands numbers, and no machine holds the full list that connects them."
satisfies = "It covers the first step of any connection: finding out which address to contact at all."
adds = "You can trace a lookup from server to server, and explain why a changed address does not reach everyone at once."
importance = "Without it a DNS failure looks like the website being down, and a slow address change looks like a bug."
+++

Computers connect to IP addresses, but people type names like `www.example.com`.

Walk through how that name is turned into an IP address, and which servers are involved along the way.

<!-- answer -->

**Short answer:** **DNS** (Domain Name System) turns a name such as `www.example.com` into an IP address such as `104.20.23.154`. Your computer first checks whether it already knows the answer. If it does not, it asks a server called a **recursive resolver**, and the resolver finds the answer by asking three kinds of name server in turn: a root server, a top-level domain server, and the domain's own authoritative server.

## Start from the problem

The simplest design is a list of every name and address, copied to every computer. The early internet did this, with one shared file called `HOSTS.TXT`. As the network grew, the file changed all the time and every copy was soon out of date.

The next idea is one big server that everyone asks. It would have to answer the whole world, a single failure would stop all names from working, and one organisation would have to enter every change made by every site owner.

The way out is in the name itself. `www.example.com` has levels, so the list can be split along them. Whoever runs `.com` only needs to know who looks after `example.com`, and the owner of `example.com` looks after their own addresses. Nobody holds the full list, but everyone knows who to ask next.

That makes a lookup several questions long. Since addresses change rarely, answers are remembered for a while, and most lookups never make the full trip.

## Who is involved

A name is read from right to left: first `com`, then `example`, then `www`. The search follows the same order.

| Server | What it knows | Example |
|---|---|---|
| Recursive resolver | Nothing permanent. It does the searching for you and remembers recent answers | Your internet provider's resolver, or a public one such as `8.8.8.8` (Google) or `1.1.1.1` (Cloudflare) |
| Root name server | Which servers handle each top-level domain | `a.root-servers.net` |
| TLD name server | Which servers handle each domain under one top-level domain | `a.gtld-servers.net`, one of the servers for `.com` |
| Authoritative name server | The real records of one domain. Its answer is final | `hera.ns.cloudflare.com`, one of the servers for `example.com` |

A **top-level domain** (TLD) is the last part of a name, such as `.com`, `.org` or `.in`.

## Walk through `www.example.com`

Assume nothing is cached yet.

1. **Browser cache.** The browser checks whether it looked up this name a short time ago. It did not.
2. **Operating system.** The browser asks the operating system, which checks the `hosts` file (a local text file that maps names to addresses by hand) and its own cache. Nothing there.
3. **Recursive resolver.** The operating system sends the question "what is the IPv4 address of `www.example.com`?" to its resolver, say `8.8.8.8`. The resolver has no saved answer, so it starts from the top.
4. **Root server.** The resolver asks a root server. (Every resolver comes with the root servers' addresses built in.) The root server does not know the address, but it knows who handles `.com`. It replies with a **referral**: "I do not know. Ask `a.gtld-servers.net`."
5. **TLD server.** The resolver asks that `.com` server the same question. It replies with another referral: "`example.com` is handled by `hera.ns.cloudflare.com`."
6. **Authoritative server.** The resolver asks that server. It holds the real records for the domain, so it gives the answer: "`www.example.com` is at `104.20.23.154`. You may keep this answer for 300 seconds."
7. **Back to you.** The resolver saves the answer and sends it to the operating system, which passes it to the browser. The browser can now connect to `104.20.23.154`.

```text
Browser --> OS --> Resolver --- "www.example.com?" ---> Root server
                            <-- "ask the .com servers"
                            --- "www.example.com?" ---> .com TLD server
                            <-- "ask hera.ns.cloudflare.com"
                            --- "www.example.com?" ---> Authoritative server
                            <-- "104.20.23.154, keep for 300 s"
```

The resolver does all the asking. The other servers never talk to each other.

The names and addresses here were real when this was written. (The domain returned two addresses; one is shown.) They can change, but the steps do not.

## Why most lookups are much shorter

Every DNS answer carries a **TTL** (time to live): the number of seconds it may be kept in a cache. In step 6 it was 300 seconds.

For the next five minutes, anyone who asks that resolver for `www.example.com` gets the saved answer at once, so the lookup ends at step 3. Your own browser and operating system saved it too, so your next lookup ends at step 1 or 2. The resolver also saves the referrals. The one for `.com` has a TTL of two days, so the resolver almost never needs to ask a root server.

The owner of the domain chooses the TTL. A short TTL lets an address change reach users quickly, but causes more lookups. A long TTL does the opposite. This is why a changed address does not reach everyone at once: nobody sends the news out, and each cache keeps its old copy until the time runs out.

## See it yourself

`dig` is a command-line DNS lookup tool, available on macOS and Linux. `@server` chooses which server to ask, and `+norecurse` means "do not search for me, only tell me what you know".

```sh
# The final answer only
dig +short www.example.com

# Step 4: a root server replies with a referral to the .com servers
dig @a.root-servers.net www.example.com +norecurse

# Step 5: a .com server replies with a referral to the domain's servers
dig @a.gtld-servers.net www.example.com +norecurse

# Step 6: the domain's own server replies with the address
dig @hera.ns.cloudflare.com www.example.com +norecurse
```

On Windows, `nslookup www.example.com` gives the final answer.

## A common mistake

Saying that your computer asks the root server, or that the root server knows the address. Your computer only talks to the resolver. The root servers only know which servers handle each top-level domain.

## Say it in one breath

"The browser and the operating system check their caches first. If the name is not there, a recursive resolver asks a root server, which points to the `.com` servers, which point to the domain's authoritative server, which returns the IP address. Every answer is cached for its TTL, so most lookups never go past the resolver."
