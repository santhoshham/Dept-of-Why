+++
title = "Why does the browser block a request that works fine in curl?"
difficulty = "medium"
important = false
tags = ["http", "cors", "security", "browser"]
author = "santhosh"

[[points]]
say = "The browser holds your cookies and runs code from every site you visit, so one site could act as you on another"
words = ["cookie|logged in|login|acts as you|act as you|your identity"]

[[points]]
say = "The same-origin policy stops a page from reading replies from a different origin"
words = ["same origin", "read"]

[[points]]
say = "An origin is the scheme, host and port together"
words = ["scheme|protocol", "port"]

[[points]]
say = "CORS lets the server give permission, with an Access-Control-Allow-Origin header"
words = ["cors|access control|header", "allow|permi|opt in"]

[[points]]
say = "The rule protects the user, not the server: a blocked request may still have reached it"
words = ["protects the user|protect the user|not the server|not protect the server|still reach|still arriv|still run|already"]

[why]
reason = "The same URL succeeds in one program and fails in another, so the block cannot be coming from the server."
satisfies = "It covers trust between two websites that meet inside one browser, which TLS and logins do not handle."
adds = "You can read a CORS error correctly, fix it on the right side, and know what the fix gives away."
importance = "Without it people switch the protection off with a wildcard, or think it guards their server when it does not."
+++

Your page at `http://localhost:8801` calls an API at `http://localhost:8802`. The browser console shows a CORS error and your code gets nothing. You run the same request with `curl`, a command-line tool, and the data appears.

The server is the same both times. Who is blocking the request, and who is being protected?

<!-- answer -->

**Short answer:** the browser is, and it is protecting **you**, the user. A browser holds your logins for many sites and runs code from any page you open. So by default it does not let a page read replies from a different site: this is the **same-origin policy**. The other server can give permission with a response header, and that system is called **CORS** (cross-origin resource sharing). `curl` runs no strangers' code, so it has nothing to protect you from.

## Start from the problem

You are logged in to `bank.example`. In another tab you open `evil.example`, and its JavaScript runs on your computer.

Browsers were built to attach a site's cookies to requests for that site, whichever page started them. So if the script requests `https://bank.example/account`, the bank could see your valid cookie and send your balance. With no rule, any page you visit could read your bank account.

- **Trust pages to behave?** You cannot know what a page will do before you open it.
- **Forbid all requests to other sites?** That breaks the web. Pages show pictures from other servers, link to other sites and send forms to them.
- **Let the bank refuse?** To the bank the request looks normal, because it really does come from your browser.

Only the browser knows **which page** started the request. So the browser must hold the rule, and the rule should be narrow: a page may often **send** to other sites, but its scripts may not **read** what comes back.

## What counts as a different site?

The browser compares the **origin**: scheme, host and port together.

| Compared with `https://shop.example` | Same origin? | Why |
|---|---|---|
| `https://shop.example/cart` | Yes | Only the path differs |
| `http://shop.example` | No | The scheme differs |
| `https://api.shop.example` | No | The host differs |
| `https://shop.example:8443` | No | The port differs |

That is why two programs on your own laptop, on ports 8801 and 8802, count as strangers.

## CORS: the server gives permission

Many sites do want to share. The browser adds a line to the request saying who is asking: `Origin: http://localhost:8801`. If the server agrees, it answers with:

```http
Access-Control-Allow-Origin: http://localhost:8801
```

The browser sees its page named there and hands over the reply.

## What really reaches the server

I ran this setup in Chrome, with an API that writes down every request it receives.

| The page sends | The API sends the permission header? | What the API received | What the page got |
|---|---|---|---|
| `GET /plain` | No | The `GET`, and it answered | `Failed to fetch` |
| `GET /allowed` | Yes | The `GET`, and it answered | The data |
| `POST /transfer` with plain text | No | The `POST`, **and it ran** | `Failed to fetch` |
| `DELETE /item` | No | Only an `OPTIONS` request | `Failed to fetch` |

Look at row 3. The page saw an error, but the server had already done the work. The browser hid only the **reply**.

Row 4 is different. Plain HTML forms could always send `GET` and simple `POST` requests to other sites, so servers already had to expect those. A page could not send a `DELETE` that way. So for the newer kinds, the browser asks first with an `OPTIONS` request, called a **preflight**, and sends the real one only if the server agrees. A `POST` with a JSON body needs a preflight too.

## What it does not protect

- **It does not guard your server.** `curl`, scripts and other servers ignore it. Your API must still check who is calling.
- **It does not stop every unwanted action**, as row 3 shows. Tricking your browser into sending such a request is called **CSRF** (cross-site request forgery). Defences include `SameSite` cookies, which the browser leaves out of most requests started by other sites, and secret values in forms.

## A common wrong answer

"Just add `Access-Control-Allow-Origin: *`." The star means that any page may read the reply. That is fine for public data. Browsers refuse the star for requests that carry cookies, and some people work round this by copying back whatever `Origin` arrives while also allowing cookies. Then `evil.example` has permission too. List the origins you trust.

And the fix belongs on the **API**, not in the page: a page cannot give itself permission.

## Say it in one breath

"The browser holds my cookies and runs code from any site, so the same-origin policy stops a page from reading replies from another origin, meaning another scheme, host or port. CORS lets that server allow it with a header. curl has no such rule. It protects the user, not the server: a blocked request may still have run."
