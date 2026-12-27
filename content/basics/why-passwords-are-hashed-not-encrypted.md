+++
title = "Why do websites store a hash of your password and not an encrypted copy?"
difficulty = "medium"
important = true
tags = ["security", "hashing", "passwords"]
author = "santhosh"

[[points]]
say = "Encryption can be undone with a key, and a thief who gets in may get the key too"
words = ["key", "encrypt|decrypt"]

[[points]]
say = "A hash works in one direction, and the site only needs to compare, never to read the password"
words = ["one way|one direction|cannot be undone|not reversible|irreversible|no way back", "compar|match|same hash|same result"]

[[points]]
say = "A salt, a random value for each user, makes equal passwords give different hashes"
words = ["salt"]

[[points]]
say = "The hash is slow on purpose, so guessing millions of passwords takes too long"
words = ["slow", "guess|attack|try|tries"]

[why]
reason = "Encryption sounds safer than a hash, so it is worth asking why sites choose the one that can never be undone."
satisfies = "It shows a use of one-way calculation: checking a value without keeping the value itself."
adds = "You can judge how a site stores passwords, and say what a salt and a slow hash each protect against."
importance = "Without it, one might pick encryption or a fast hash, and a single stolen table would expose every user."
+++

A shop has a table with a million users. If a user forgets the password, the shop can only offer to set a new one. It cannot say what the old one was.

Encryption is made for keeping secrets. Why does the shop not use it here?

<!-- answer -->

**Short answer:** encrypted data can be turned back into the original by anybody who has the key, and a thief who steals the table may steal the key too. A shop never needs to read your password. It only needs to check whether you typed the same one again. A **hash** allows exactly that check and has no way back.

## Start from the problem

A site must recognise you tomorrow, so it has to keep something about your password. Databases do get stolen: through a bug, a lost backup, or a dishonest employee. So plan for the day when a stranger holds the table. Many people use the same password for their email, so the harm goes far beyond one shop.

**Plain text** is the simplest way. The thief can read everything at once.

**Encryption** scrambles the text with a secret key, and the same or a matching key brings it back. But the site needs that key at every login, so it must be somewhere close to the running program. Who breaks in deeply enough gets both.

Now ask what the site really needs. It never has to **show** the password. It only has to answer: "is this the same as last time?" So the best thing to store is something that can answer this question and nothing else.

## A calculation with no way back

A **hash function** turns any text into a fixed-length fingerprint. The same text always gives the same result, but nobody knows a practical way to calculate the text from the result. At sign-up the site stores the hash. At login it hashes what you typed and compares.

The thief is left with guessing: hash "123456", hash "password", and look for a match. So the rest of the design is about making guesses expensive.

## Two users with the same password

Asha and Ravi both chose `summer2024`. I ran both designs in Python. The first uses plain SHA-256, a well-known fast hash. The second uses PBKDF2, which repeats such a hash many times, here 600,000. (Values shortened to 8 characters.)

| User | SHA-256 only | Random salt | PBKDF2 with the salt |
|---|---|---|---|
| Asha | `7d0c50df` | `8f3a11c0` | `89d86b21` |
| Ravi | `7d0c50df` | `1b7c90e2` | `f5218cad` |

The second column gives something away: both have the same password. One correct guess opens both accounts. Worse, a thief can prepare a big list of hashes once and use it against every site.

A **salt** stops this. It is a random value, different for each user, that goes into the hash together with the password. Now each user has to be attacked separately. The salt is stored next to the hash and is not a secret. Its job is to be **different**, not hidden.

## Why slow is good

A fast hash helps the thief. On my Mac, one processor core did a million SHA-256 hashes in about 0.23 seconds, while one PBKDF2 hash took about 0.05 seconds. So a list of ten million likely passwords takes:

| Hash | Calculation | Time for the whole list, one user |
|---|---|---|
| SHA-256 | 10 × 0.23 s | about 2.3 seconds |
| PBKDF2 | 10,000,000 × 0.05 s | 500,000 s, almost 6 days |

You do not notice 0.05 seconds at login. The thief pays it for every guess. Real attackers use many graphics cards and are far faster than my one core. This is why newer password hashes, such as **Argon2id**, also need a lot of **memory** for each guess, which graphics cards cannot give to thousands of guesses at once.

## What it does not solve

- **Weak passwords are still weak.** `123456` is among the first guesses, so it falls even with a slow hash.
- **Slow costs the site too.** Many logins at once need real processor time.
- **It protects a stolen table only.** If you type the password into a fake page, no hash can help.

Encryption is right when you must read the data again, such as an address or a stored message.

## A common mistake

Saying that a site "decrypts the hash" at login. Nothing is turned back. The site hashes your new input with the stored salt and compares the two results. If a site can email you your old password, it is not storing a hash.

## Say it in one breath

"Encryption can be undone with a key, and a thief may get the key as well. A site only needs to compare, so it stores a one-way hash. A random salt for each user makes equal passwords look different, and a slow hash makes every guess expensive."
