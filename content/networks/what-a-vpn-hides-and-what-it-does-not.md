+++
title = "How does a VPN hide your traffic, and who can still see it?"
difficulty = "medium"
important = false
tags = ["vpn", "privacy", "encryption", "security"]
author = "santhosh"

[[points]]
say = "A router needs a readable destination address, so encrypting a message does not hide who it is for"
words = ["destination|address", "readable|cannot be encrypted|must read|need to read|needs to read|visible|still see"]

[[points]]
say = "A VPN encrypts the whole packet and puts it inside a new one addressed to the VPN server"
words = ["inside|wrap|tunnel|encapsulat", "encrypt"]

[[points]]
say = "The Wi-Fi owner and internet provider then see only traffic to the VPN server"
words = ["provider|isp|wi fi|wifi|local network", "only|vpn server"]

[[points]]
say = "The website sees the VPN server's address instead of yours"
words = ["website|site|server sees", "vpn server s address|vpn s address|address of the vpn|not yours|instead of yours|instead of your|not your"]

[[points]]
say = "Trust moves to the VPN company, and logins and cookies still identify you"
words = ["trust|vpn company|vpn provider|vpn operator", "cookie|log in|login|logged in|account|identif"]

[why]
reason = "VPNs are advertised as making you invisible, and only the path of a packet shows how much of that is true."
satisfies = "It covers privacy of addresses, which is left open once HTTPS has protected the contents."
adds = "You can list what the Wi-Fi owner, the provider, the VPN company and the website each see, with and without a VPN."
importance = "Without it, readers would pay for protection they already have from HTTPS, or trust a VPN with something it cannot do."
+++

You are using the Wi-Fi in a café. An advertisement says that without a VPN everyone can see what you do, and that with one you are anonymous.

Your bank's site already uses HTTPS, which encrypts the page. So what is left for a VPN to hide? And does it really hide it from everybody?

<!-- answer -->

**Short answer:** HTTPS hides **what** you say, but not **which server** you say it to. A **VPN** (virtual private network) encrypts your whole packets, addresses included, and sends them inside other packets to a VPN server, which passes them on. The café and your internet provider see only the VPN server. But the VPN company now stands where they stood, and websites can still know you by your login.

## Start from the problem

Every packet carries a destination address, and routers must read it. If you encrypt the address, no router can deliver the packet. So encryption alone always leaves something visible: who is talking to whom, when, and how much.

- **Encrypt the contents only.** This is HTTPS. The café cannot read your bank page, but it can see the bank's address, and often its name too.
- **Ask a friend to fetch it.** You send the request to a friend elsewhere, and the friend contacts the bank. Now the café sees only the friend. But the message to the friend contains the word "bank", so that message must be encrypted as well.

Put the two together. Make the complete packet, with the real destination. Encrypt all of it. Then place it inside a new packet whose readable address is the friend's. That is a **tunnel**, and the friend is the VPN server.

VPNs were first used mainly by companies, to let an employee at home reach the office network over the public internet. Hiding traffic from a café is a later use of the same tool.

## Follow one packet

The laptop is `192.168.1.10`. The VPN server is `198.51.100.20`, and the website is `203.0.113.5`. The VPN software on the laptop and the VPN server have already agreed on a key.

| Where | Readable address | Contents |
|---|---|---|
| Café Wi-Fi and internet provider | To `198.51.100.20` | Encrypted. Hidden inside: a packet to `203.0.113.5` |
| VPN server | It decrypts and finds a packet to `203.0.113.5` | Still encrypted by HTTPS |
| From VPN server to website | From `198.51.100.20` to `203.0.113.5` | Still encrypted by HTTPS |

The website answers `198.51.100.20`. The VPN server remembers whose request that was, encrypts the reply and sends it back through the tunnel.

## Who sees what

Assume the website uses HTTPS and that all traffic, including name lookups, goes through the tunnel.

| Observer | Without a VPN | With a VPN |
|---|---|---|
| Café and internet provider | Which sites you visit, when, and how much data | That you use a VPN, when, and how much data |
| VPN company | Nothing | Which sites you visit, when, and your own public address |
| Website | Your public address, and what you do there | The VPN server's address, and what you do there |

Read the second row again. The knowledge did not disappear. It **moved** from the provider to the VPN company. If that company keeps records, it can be asked for them or lose them. So the question is whom you trust more.

## What it does not hide

- **You, from a site that knows you.** If you log in, the site knows who you are. **Cookies**, the small notes a site stores in your browser, still work. So do the settings of your browser, such as fonts and screen size, which together can be nearly unique.
- **Bad files.** A tunnel carries a virus as faithfully as a photograph.
- **The last part of the way.** After the VPN server the packet travels normally. If a site uses plain HTTP, that part can be read.
- **Leaks.** If name lookups go outside the tunnel, the provider still learns the names. The same happens when the tunnel drops and the laptop quietly goes back to the normal path.

There is also a price in speed. Every packet makes a detour. If the VPN server is far away, each round trip becomes longer.

## A common wrong answer

"Without a VPN, anyone in the café can read my passwords." On a site with HTTPS they cannot, as long as you do not click past a certificate warning. Most sites use it now. What a VPN adds there is hiding **which** sites you visit, and protecting any program that does not encrypt properly.

## Say it in one breath

"Routers must read a packet's destination, so HTTPS hides the contents but not the address. A VPN encrypts the whole packet and wraps it inside another one to the VPN server. The Wi-Fi owner and the provider see only that server, and the website sees the server's address, not yours. But I must now trust the VPN company, and logins and cookies still identify me."
