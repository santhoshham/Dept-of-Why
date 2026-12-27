+++
title = "How can one thread serve thousands of connections at once?"
difficulty = "hard"
important = false
tags = ["concurrency", "system-calls", "performance", "event-loop"]
author = "santhosh"

[[points]]
say = "A blocking read makes the thread wait on one silent connection while the others are ignored"
words = ["block"]

[[points]]
say = "Instead the thread asks the kernel which sockets are ready, and reads only from those"
words = ["ready|readiness|readable"]

[[points]]
say = "select and poll hand over the whole list on every call, and the kernel checks every socket: O(n)"
words = ["every call|each call|every time|each time|whole list|full list|scan|linear|o n"]

[[points]]
say = "epoll registers each socket once, and returns only the ones that are ready"
words = ["once|regist|interest list"]

[[points]]
say = "This design is an event loop: its handlers must be quick and must never block"
words = ["event loop|non blocking|nonblocking|never block"]

[why]
reason = "One thread can only wait for one thing at a time with an ordinary read, yet real servers hold thousands of connections on one thread."
satisfies = "It covers how a program can wait for many slow devices at once by letting the kernel do the watching."
adds = "You can explain why servers such as nginx and Node.js need few threads, and why one slow handler freezes all their users."
importance = "Without it, one thread per connection would look like the only way to serve many users, and event loops would seem like magic."
+++

A chat server keeps 10,000 connections open. At any moment most of them are silent. One thread per connection costs too much memory and too much switching between threads.

How can a single thread look after all of them? Explain what `select`, `poll` and `epoll` do, and why `epoll` copes better with large numbers.

<!-- answer -->

**Short answer:** the thread never waits on one connection. It asks the kernel "which of my connections have something for me?", handles exactly those, and asks again. `select` and `poll` make the kernel check every connection on every call. `epoll` on Linux, and `kqueue` on macOS and BSD, keep the list inside the kernel and return only the connections that are ready.

## Start from the problem

Two terms first. A **socket** is one end of a network connection. A **file descriptor** is the small number a process uses to name an open file or socket, such as 7.

A normal `read()` on a socket that has no data **blocks**: the kernel puts the thread to sleep until data arrives. While the thread sleeps on connection A, connections B and C wait too, even if their data is already here. The obvious ways out:

- **One thread per connection.** With 10,000 connections that is 10,000 stacks in memory, and the kernel keeps switching between threads that mostly have nothing to do. This limit is known as the **C10k problem**.
- **Never sleep: try every socket in a loop.** The reads can be told to return at once when there is no data. But now the thread makes 10,000 system calls per round, nearly all for nothing, and keeps a core busy even when nobody is chatting.

The kernel already knows which sockets have data, because every packet passes through it. So let the thread sleep on **all** the sockets together, and let the kernel say which ones to read.

## The idea: ask which sockets are ready

A socket is **ready** to read when a read would return at once: data has arrived, or the other side has closed. The thread then runs this loop, called an **event loop**:

```text
loop forever:
    ready = wait until at least one socket is ready     (the only place the thread sleeps)
    for each socket in ready:
        read it and handle the data                     (no waiting: the data is already there)
```

Watching many sockets with one call is called **I/O multiplexing**. The three system calls differ in how the question "which are ready?" is asked.

## Three ways to ask, with 10,000 sockets and 3 of them ready

| Call | What you hand over on each call | What the kernel does on each call | What comes back |
|---|---|---|---|
| `select` | A bitmap with one bit per descriptor | Checks every descriptor in the bitmap | The same bitmap, which you scan to find the ready ones. By default on Linux and macOS it only holds descriptors numbered below 1,024, so it cannot watch 10,000 sockets at all |
| `poll` | An array of 10,000 entries | Checks all 10,000 sockets | The same array, with 3 entries marked. You scan all 10,000 to find them |
| `epoll` | Nothing: each socket was registered once | Nothing per socket: it hands over a list it already has | A list of the 3 ready sockets |

`select` and `poll` are **stateless**: the kernel forgets your list as soon as the call returns. Every call copies the whole list in, checks every socket and copies it back, so the work is O(n) in the number of open sockets, even when only 3 have data.

`epoll` keeps state in the kernel. You use three calls:

1. `epoll_create1` makes an epoll object.
2. `epoll_ctl` adds a socket to its **interest list**. You do this **once** per connection.
3. `epoll_wait` sleeps until something is ready and returns only those sockets.

The trick is when the work happens. When a packet arrives for a socket, the kernel adds that socket to a **ready list** at that moment. `epoll_wait` only has to hand over the ready list, so its cost depends on the number of ready sockets, not on the number of open ones.

## The difference, measured

Python 3.12 on an Apple Silicon Mac, so `kqueue` stands in for `epoll`. All sockets are idle except one. The time is for one call:

| Open sockets | `poll` | `kqueue` |
|---|---|---|
| 100 | About 12 microseconds | About 0.3 microseconds |
| 1,000 | About 120 microseconds | About 0.3 microseconds |
| 10,000 | About 1,250 microseconds | About 0.3 microseconds |

Ten times the sockets costs `poll` ten times as much, and costs `kqueue` nothing extra. The exact numbers depend on the machine. The shape does not.

## A server in one thread

Python's `selectors` module picks the best call for the system it runs on.

```python
import selectors, socket

sel = selectors.DefaultSelector()            # epoll on Linux, kqueue on macOS and BSD
server = socket.socket()
server.bind(("127.0.0.1", 9000))
server.listen()
server.setblocking(False)                    # calls on this socket never wait
sel.register(server, selectors.EVENT_READ)   # registered once, not on every loop

while True:
    for key, _ in sel.select():              # sleeps here, returns only ready sockets
        sock = key.fileobj
        if sock is server:
            conn, _ = server.accept()        # a new client is waiting
            conn.setblocking(False)
            sel.register(conn, selectors.EVENT_READ)
        else:
            data = sock.recv(4096)           # does not wait: the kernel said data is here
            if data:
                sock.sendall(data.upper())   # fine for short replies; large ones need a wait for EVENT_WRITE
            else:                            # empty read: the client closed
                sel.unregister(sock)
                sock.close()
```

Tested with 1,000 clients connected at once: all 1,000 got their reply, and the server used one thread.

## Common mistakes

- **"epoll makes the I/O faster."** It only reports readiness. Your thread still does every read and write itself. So the sockets must be **non-blocking**, and each handler must be quick. One slow handler, such as a long calculation or a blocking database call, freezes all 10,000 connections. Servers built this way, such as nginx, Node.js and Redis, keep handlers short and move slow work elsewhere.
- **"epoll is always better."** With ten sockets, `poll` is just as good and simpler. The gain comes from many connections of which few are active.

## Follow-up questions

- **Level-triggered or edge-triggered?** By default `epoll` is level-triggered: it reports a socket for as long as unread data remains. With the `EPOLLET` flag it is edge-triggered: it reports only when new data arrives, so you must keep reading until the kernel answers `EAGAIN` ("nothing left"). If you stop early, the leftover data sits there until more arrives.
- **What about other systems?** `kqueue` on macOS and BSD follows the same model as `epoll`. Windows offers I/O completion ports, which tell you that an operation has finished, not that a socket is ready.

## Say it in one breath

"A blocking read would leave the thread stuck on one silent connection, so an event loop asks the kernel which sockets are ready and reads only those. select and poll pass the whole list on every call and the kernel scans all of it, which is O(n) per call. epoll registers each socket once and returns only the ready ones, so the cost follows the number of active connections; kqueue is the same idea on macOS and BSD."
