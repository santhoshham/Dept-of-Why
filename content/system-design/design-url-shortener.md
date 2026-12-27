+++
title = "How would you design a URL shortener, and which requirement forces each decision?"
difficulty = "medium"
important = true
tags = ["system-design", "hashing", "caching", "scalability"]
author = "santhosh"

[[points]]
say = "It is one big key-value mapping from a short code to a long URL"
words = ["key value|mapping|map|lookup table|table|dictionary|primary key|keyed"]

[[points]]
say = "Codes must never clash, so take the next unique number from a counter"
words = ["counter|unique|increment|sequence|snowflake|collision|clash"]

[[points]]
say = "Write that number in base62 (0-9, a-z, A-Z) to get a short code"
words = ["base62|base 62|62|base64|base 64|base36|base 36"]

[[points]]
say = "Reads far outnumber writes, so put a cache in front of the database"
words = ["cache|caching|redis|memcache|in memory"]

[[points]]
say = "Serve redirects from stateless servers behind a load balancer, so you can add servers as traffic grows"
words = ["stateless|load balanc|more servers|horizontal|scale out|replica|shard"]

[[points]]
say = "Return a 302 (temporary) redirect, not a 301, so every click passes through the service and can be counted"
words = ["302|301|temporar|permanent"]

[why]
reason = "It is small enough to design completely, so every choice can be traced back to the need that caused it."
satisfies = "Practises the main skill of the topic: turning rough numbers into decisions about storage and scaling."
adds = "You can start from expected traffic and explain why codes, storage, cache and redirect type follow."
importance = "Without a whole worked design, caching, counters and stateless servers stay separate facts with no use."
+++

Design a service like a link shortener: it takes a long URL and returns a short one, and visiting the short URL redirects to the original.

Cover the API, how the short code is generated, how the data is stored, and how the system handles a very large number of redirects.

<!-- answer -->

**Short answer:** a URL shortener is one big lookup table from a **short code** to a **long URL**. Creating a link adds one entry, and visiting a link looks up one entry by its code and sends the browser to the long URL. Links are visited far more often than they are created, so two things matter most: generating codes that never clash, and making the lookup fast with a cache.

## Start from the problem

A link of 200 characters does not fit in a printed leaflet or a text message. We want one of about 30 characters that leads to the same page.

The first idea is to **compress** the long URL into the short one, so that nothing has to be stored. That cannot work in general. Seven characters have a fixed number of combinations, and there are far more possible long URLs than that, so different URLs would have to share a code. A short code cannot *contain* the long URL. It can only **point** to it.

So something must remember which code belongs to which URL. That single fact gives the core of the design: a table that is written once per link and read on every visit.

## Follow one link through the system

1. A user sends `POST /urls` with the long URL `https://example.com/articles/how-b-trees-work`.
2. The service takes the next unique number, say 123456, and turns it into the code `w7e` (explained below). It stores `w7e` together with the long URL, and returns `https://short.example/w7e`.
3. Later, someone opens `https://short.example/w7e`. The browser sends `GET /w7e`.
4. The service looks up `w7e` in the cache, and in the database if the cache does not have it. It answers with status `302` and the header `Location: https://example.com/articles/how-b-trees-work`, and the browser loads that address.

## State the requirements and rough numbers first

- **Qualities**: redirects must be fast and must keep working. One code must never point to two URLs.
- **Scale**, assumed for this answer: 100 million new links a month, which is about 40 per second. With 100 visits for each new link, that is about 4,000 redirects per second. After five years there are 6 billion links. At about 500 bytes each, that is about 3 TB of data.

These numbers make decisions for us:

| What the numbers say | What it forces |
|---|---|
| 40 writes per second | One database can take the writes. Splitting the data can wait |
| 4,000 reads per second, 100 times the writes | The read path needs a cache |
| 6 billion codes | Six symbols from `0-9`, `a-z` and `A-Z` would do (62^6 is about 57 billion). Seven leave plenty of room |
| 3 TB after five years | It fits on one large disk today, but plan for splitting it later |

## The API

| Request | What it does | Response |
|---|---|---|
| `POST /urls`, with the long URL in the body | Creates a short link | `201 Created`, with the short URL |
| `GET /{code}` | Looks up the code | A redirect to the long URL, or `404 Not Found` if the code is unknown |

## Generating the short code

The usual choice is **a counter plus base62**. Every new link takes the next number from a counter, so no two links share a number. The number is then written in **base62**, a number system with 62 symbols (`0-9`, `a-z`, `A-Z`), which makes it short.

To encode 123456, divide by 62 again and again, and keep each remainder:

| Step | Number | Number divided by 62 (whole part) | Remainder | Symbol for that remainder |
|---|---|---|---|---|
| 1 | 123456 | 1991 | 14 | `e` |
| 2 | 1991 | 32 | 7 | `7` |
| 3 | 32 | 0 | 32 | `w` |

Read the symbols from the last step up to the first: `w7e`.

```java
String encode(long id) {
    String chars = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (id == 0) return "0";
    StringBuilder sb = new StringBuilder();
    while (id > 0) {
        sb.append(chars.charAt((int) (id % 62)));   // symbol for the remainder
        id /= 62;
    }
    return sb.reverse().toString();                 // the last remainder comes first
}
```

The alternatives:

| Approach | How it works | What is good | What goes wrong |
|---|---|---|---|
| Counter plus base62 | Encode the next unique number | The same code is never produced twice | Codes come in order, so anyone can guess the next link |
| Hash of the URL | Hash the long URL and keep the first 7 symbols | No counter is needed, and the same URL always gives the same code | Two different URLs can get the same code. This **collision** must be detected and resolved |
| Random string | Pick 7 random symbols | Codes cannot be guessed | Every create must check the database for a clash, and try again if there is one |

With several application servers, one shared counter slows every create. A common fix is to give each server its own block of numbers: server 1 hands out 1 to 1,000,000, server 2 hands out 1,000,001 to 2,000,000, and a server asks for a new block when its block runs out.

## Storing the data

| Field | Example value | Why it is there |
|---|---|---|
| `code` | `w7e` | The key that every lookup uses |
| `long_url` | `https://example.com/articles/how-b-trees-work` | Where to redirect |
| `created_at` | 2026-12-26 10:15 | For reports and clean-up |
| `expires_at` | Empty, or a date | For links that should stop working |

The only query is "find the entry with this code". A **key-value store**, which is a database that finds a value by its key, fits this well. A relational database with `code` as the primary key also works. When one machine is not enough, split the entries across several machines by code. This is called **sharding**.

## Handling the redirects

```text
Browser --> Load balancer --> App servers --> Cache      (checked first)
                                   |
                                   +--------> Database   (only on a cache miss)
                                   |
                                   +--------> Queue --> Click counter
```

- **Cache.** A small share of the links gets most of the visits. Keep those codes in an in-memory cache such as Redis, and most redirects never touch the database. A link is almost never changed after it is created, so a cached entry is rarely out of date.
- **Stateless servers behind a load balancer.** The application servers keep no data of their own, so you can add more when traffic grows. The load balancer spreads the requests across them.

## Decisions that depend on what you need

- **301 or 302?** A `301` means "moved permanently". The browser remembers it and goes straight to the long URL next time. That lowers your load, but you can no longer count clicks. A `302` means "moved temporarily", so every visit passes through your service.
- **Counting clicks.** Do not update a counter in the database during the redirect. Put a message on a queue and count it later, so the redirect stays fast.

## Say it in one breath

"It is a key-value mapping from a short code to a long URL. I take a unique number from a counter, encode it in base62 to get the code, and store the pair in a database keyed by the code. Reads far outnumber writes, so redirects are served by stateless servers with a cache in front of the database, and I return a 302 so that every click can be counted."
