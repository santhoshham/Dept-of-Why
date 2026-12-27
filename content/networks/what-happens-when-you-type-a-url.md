+++
title = "What has to happen between pressing Enter on a URL and seeing the page?"
difficulty = "medium"
important = true
tags = ["http", "dns", "tcp"]
author = "santhosh"

[[points]]
say = "DNS turns the host name into an IP address"
words = ["dns"]

[[points]]
say = "The browser opens a TCP connection to that address with a three-way handshake"
words = ["tcp|three way|3 way|syn"]

[[points]]
say = "A TLS handshake checks the server's certificate and sets up encryption"
words = ["tls|ssl|certificate|encrypt"]

[[points]]
say = "The browser sends an HTTP GET request, and the server replies with the HTML"
words = ["request|get", "html|respon|200|replies|reply"]

[[points]]
say = "The browser fetches the other files the HTML refers to: CSS, JavaScript and images"
words = ["css|javascript|js|image|script|stylesheet|font|asset|resource"]

[[points]]
say = "The browser builds the page from the HTML and CSS and draws it on the screen (rendering)"
words = ["render|dom|paint|layout|draw|display"]

[why]
reason = "One key press sets off a chain of protocols, and each exists because the one before it leaves something unsolved."
satisfies = "It joins the separate protocols of this topic into one trip, so you can see where each takes over."
adds = "You can name the stage where a page fails or is slow: name, connection, encryption, server or drawing."
importance = "Without it DNS, TCP, TLS and HTTP stay separate facts, with no reason for the order they run in."
+++

You type `https://example.com` into the browser and press Enter.

Describe what happens, step by step, until the page appears.

<!-- answer -->

**Short answer:** the browser finds the server's IP address with DNS, opens a TCP connection to it, and sets up encryption with a TLS handshake. Then it sends an HTTP request, receives HTML in the response, fetches the other files the HTML refers to, and draws the page.

## Start from the problem

The browser wants to send one line: "give me the page `/`". Why can it not just send it?

- **To whom?** The network delivers to numbers, and you typed a name. So the browser first needs an address: **DNS**.
- **Would it arrive?** The network can lose packets or mix up their order. Half a page is useless, so the two sides first agree to number and confirm their data: **TCP**.
- **Who else can read it, and who is answering?** The data crosses machines owned by strangers. So the browser checks who the server is and agrees on secret keys: **TLS**.

Only now is it safe to ask the question: **HTTP**. And the answer is text, not a picture, so one job is left: **rendering**.

## The whole trip at a glance

| Step | What happens | Result in this example |
|---|---|---|
| 1 | The browser parses the URL | Scheme `https`, host `example.com`, port 443, path `/` |
| 2 | DNS lookup | `example.com` is at `104.20.23.154` |
| 3 | TCP handshake | A reliable connection to `104.20.23.154`, port 443 |
| 4 | TLS handshake | The server's identity is checked and encryption keys are agreed |
| 5 | HTTP request | The browser asks for `/` |
| 6 | HTTP response | The server replies `200 OK` with the HTML |
| 7 | Rendering | The page appears on the screen |

## 1. Parse the URL

The browser splits `https://example.com` into parts:

- **Scheme** `https`: which protocol to use.
- **Host** `example.com`: which server to contact.
- **Port**: none is written, so the browser uses the default for `https`, which is 443. A port number identifies one program on the server.
- **Path**: none is written, so it is `/`, the home page.

## 2 to 4. Get ready to ask

**DNS** (Domain Name System) turns the name into an address. Most of the time the answer is already saved on your computer or at a nearby DNS server. If not, that server finds it by asking others. Here the answer is `104.20.23.154` (when this was written; it can change).

**TCP** (Transmission Control Protocol) opens a connection to that address on port 443. Three short messages cross the network (SYN, SYN-ACK, ACK), so that both sides know where the other starts counting its bytes.

**TLS** (Transport Layer Security) then makes the connection private. The server shows a **certificate**, a signed document that says which key belongs to `example.com`, and proves that it holds that key. Both sides work out the same secret keys without ever sending them.

Each of these costs time on the wire. Suppose one round trip to the server takes 100 ms. With TLS 1.3, TCP takes one round trip, TLS one more, and the HTTP request a third. So the first byte of the page cannot arrive before about 300 ms, plus the DNS lookup, however fast the server is.

## 5. HTTP request

The browser sends a request through the encrypted connection. In HTTP/1.1 it is plain text:

```http
GET / HTTP/1.1
Host: example.com
User-Agent: Mozilla/5.0
Accept: text/html
```

- `GET /` means "send me the resource at path `/`".
- `Host` says which site is wanted, because one server can host many sites on one IP address.
- The other headers describe the browser, the formats it accepts, and any cookies it holds for this site.

Most sites today use HTTP/2 or HTTP/3. Those send the same information in a compact binary form, not as text.

## 6. The server responds

The request reaches an application server, which may read from a database and then builds the response:

```http
HTTP/1.1 200 OK
Content-Type: text/html; charset=UTF-8

<!doctype html>
<html>
  ...
</html>
```

The first line holds the **status code**. `200` means success. The headers describe the body, and the body is the HTML.

## 7. Rendering

The browser turns the HTML into a page:

1. It parses the HTML into the **DOM** (Document Object Model), a tree of the page's elements.
2. The HTML refers to other files: CSS, JavaScript, images and fonts. The browser requests each of them, which repeats steps 5 and 6, usually over the same connection.
3. It parses the CSS into the **CSSOM**, a similar tree for the style rules.
4. It runs the JavaScript, which can change the DOM.
5. It combines the DOM and the CSSOM, works out the size and position of every element (**layout**), and draws the pixels (**paint**).

In practice these overlap: the browser starts fetching files and drawing while it is still parsing.

## A common mistake

Starting the answer at "the browser sends an HTTP request". On a first visit, three things come before it: the DNS lookup, the TCP handshake and the TLS handshake. The opposite mistake is to think they happen every time. On your next click the address is remembered and the connection is usually still open, so the browser goes straight to the request.

## Say it in one breath

"The browser parses the URL, uses DNS to turn the host name into an IP address, opens a TCP connection with a three-way handshake, and does a TLS handshake to check the server and set up encryption. Then it sends an HTTP GET request, receives HTML, fetches the CSS, JavaScript and images the HTML refers to, and renders the page."
