+++
title = "How can you share a secret with a website you have never met, while someone is listening?"
difficulty = "medium"
important = true
tags = ["https", "tls", "security", "encryption"]
author = "santhosh"

[[points]]
say = "HTTPS is ordinary HTTP sent inside a TLS connection"
words = ["tls|ssl"]

[[points]]
say = "TLS encrypts the data, so a person on the same network cannot read it, or change it without being noticed"
words = ["encrypt|scrambl"]

[[points]]
say = "A key exchange in the handshake gives both sides a shared secret that a listener cannot work out"
words = ["key exchange|diffie|key share|shared secret|same secret|shared key|session key|symmetric|agree on a key"]

[[points]]
say = "The server shows a certificate signed by a certificate authority that the browser trusts"
words = ["cert", "authority|trust|signed|verif|valid"]

[[points]]
say = "The server proves it holds the private key that belongs to the certificate, by signing with it"
words = ["private key|signature"]

[why]
reason = "Agreeing on a key over a line that others can read sounds impossible, and HTTPS does it every time you open a page."
satisfies = "It covers the topic's hardest condition: the two machines trust neither the wire nor each other's word."
adds = "You can explain what key exchange, certificates and signatures each do, and why none of them is enough alone."
importance = "Without it the padlock seems to mean an honest site, and a certificate warning seems safe to click through."
+++

You open `https://example.com` on public Wi-Fi.

What stops someone on the same network from reading or changing the traffic, and how does the browser know it is really talking to example.com?

<!-- answer -->

**Short answer:** HTTPS is ordinary HTTP sent inside a **TLS** (Transport Layer Security) connection. TLS encrypts the data with keys that only your browser and the server have, so a person on the same Wi-Fi sees scrambled bytes and cannot change them without being noticed. The server proves it is really example.com by showing a **certificate** and proving that it holds the private key that belongs to that certificate.

## Start from the problem

Your data passes through Wi-Fi, routers and cables owned by strangers. Any of them could read it or change it. So encrypt it: scramble it with a secret key that only the two ends know.

But how does the server get the key? You have never met. If you send the key over the same line, the listener has it too.

So you need a method where both sides send something **public**, and each works out the same secret from it. Such a method exists (step 3 below), and it defeats a listener.

It does not defeat an impostor. The person on the Wi-Fi could answer in place of the website, agree on a key with you, and read everything. So somebody you already trust must vouch for the server.

So TLS has to agree on a secret **and** prove who the server is. It also protects **integrity**: every encrypted piece carries a check value made with the secret key, so if one bit changes on the way, the check fails and the connection is closed.

## The handshake, step by step (TLS 1.3)

The **TLS handshake** runs after the TCP connection opens and before any HTTP is sent. It uses **key pairs**. The **public key** can be shown to everyone, and the **private key** is kept secret. Anyone with the public key can check a signature made with the private key.

```text
Browser                                                    Server
   |  ClientHello: key share                                  |
   |--------------------------------------------------------->|
   |  ServerHello: key share                                  |
   |<---------------------------------------------------------|
   |        both sides now work out the same secret           |
   |  Certificate, CertificateVerify, Finished  (encrypted)   |
   |<---------------------------------------------------------|
   |  Finished  (encrypted)                                   |
   |--------------------------------------------------------->|
   |  HTTP requests and responses  (encrypted)                |
   |<-------------------------------------------------------->|
```

1. **ClientHello.** The browser sends a **key share**: the public half of a temporary key pair that it made only for this connection.
2. **ServerHello.** The server sends its own.
3. **Shared secret.** Each side combines its own private half with the other side's public half. The maths, called a **Diffie-Hellman key exchange**, gives both sides the same secret. A listener sees both public halves, but cannot work out the secret without a private half, and those never leave the two machines. Both sides derive the **session keys** from the secret. These are **symmetric**: the same key encrypts and decrypts, which is fast. From here on everything is encrypted.
4. **Certificate and proof.** The server sends its certificate, which holds the domain name and the server's long-term public key. Then it sends **CertificateVerify**: a signature over all the handshake messages so far, made with its long-term private key.
5. **Checks.** The browser checks the certificate (next section) and the signature. Each side also sends **Finished**, a check value that will not match if anyone changed a handshake message.

## How the browser checks the certificate

A certificate is a document that says "this public key belongs to `example.com`". It is signed by a **certificate authority** (CA): an organisation that checks who controls a domain before it signs. Browsers and operating systems come with a list of CAs they trust.

The browser checks three things:

- **Trusted signer**: the certificate is signed by a trusted CA, or by an intermediate certificate that leads back to one.
- **Right name**: the domain name in the certificate matches the one in the address bar.
- **Still valid**: the certificate has not expired.

## Why the person on the Wi-Fi cannot get in the middle

An attacker who pretends to be example.com has two choices, and both fail.

- **Send the real certificate.** It is public, so anyone can copy it. But then they must produce the CertificateVerify signature, and that needs example.com's private key, which they do not have.
- **Send their own certificate, with their own key.** But no trusted CA has signed a certificate that says their key belongs to `example.com`, so the browser shows a certificate warning.

## Common mistakes

Saying "the browser encrypts the data with the server's public key". In TLS 1.3 the key in the certificate is used only to **sign**, which proves identity. The encryption keys come from the temporary key exchange in steps 1 to 3.

Another mistake is to think that HTTPS makes a site honest. It only proves which server you reached. A scam site can have a valid certificate for its own domain.

## Say it in one breath

"HTTPS is HTTP inside TLS. In the handshake, the browser and the server do a key exchange to get a shared secret that a listener cannot work out, and the server proves its identity with a CA-signed certificate and a signature from its private key. After that, all data is encrypted and protected against changes with symmetric session keys."
