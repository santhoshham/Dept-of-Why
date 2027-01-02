+++
title = "Why does a container start in under a second when a virtual machine has to boot?"
difficulty = "medium"
important = false
tags = ["containers", "docker", "processes", "kernel"]
author = "santhosh"

[[points]]
say = "A virtual machine runs a complete operating system of its own, with its own kernel, on simulated hardware"
words = ["own kernel|own operating system|whole operating system|complete operating system|full operating system|guest", "virtual machine|vm|hypervisor"]

[[points]]
say = "A container is a normal process, or a group of them, on the host's kernel"
words = ["ordinary process|normal process|just a process|just process|group of process|regular process|shares the kernel|share the kernel|host s kernel|same kernel|one kernel"]

[[points]]
say = "Namespaces limit what the process can see: its own process list, files and network"
words = ["namespace|what it can see|what it sees|private view|own view"]

[[points]]
say = "Cgroups limit how much CPU and memory it can use"
words = ["cgroup|control group|how much it can use|how much it may use|limit the memory|memory limit"]

[[points]]
say = "Sharing one kernel makes containers quick and light, but the wall is thinner than a virtual machine's"
words = ["weaker|thinner|less isolat|kernel bug|bug in the kernel|bug in that kernel|escape|stronger"]

[why]
reason = "A container looks like a small separate computer from the inside, yet it appears far too quickly for a computer to have started."
satisfies = "It shows how the operating system can isolate a whole application and its files, beyond the private memory that every process has."
adds = "You can choose between a container and a virtual machine by asking whether sharing a kernel is acceptable."
importance = "Without it, containers would seem to be small virtual machines, and their speed and their security limits would both be surprising."
+++

You start a Linux container. In less than a second you have what looks like a fresh machine, with its own files, its own network address and only one process running. A traditional virtual machine often needs many seconds to give you the same thing.

What did the container skip?

<!-- answer -->

**Short answer:** it skipped starting an operating system. A **virtual machine** (VM) is a simulated computer that must load its own **kernel**, the core of an operating system. A **container** is an ordinary process on a kernel that is already running. The kernel gives that process a private view of the system and a limit on what it may use.

## Start from the problem

Two applications share one server. One needs version 1 of a library and the other needs version 2. Both want port 80. One leaks memory until the other stops working.

A process already has private memory, but that is not enough. All processes still see the same files, the same network ports and the same list of running programs.

- **Buy a server for each application.** It works, but most of them sit idle.
- **Run a virtual machine for each.** A program called a **hypervisor** gives each VM simulated hardware. The separation is strong, but every VM starts and stores a whole operating system, only to run one application.

Ask what the applications needed. Not separate hardware, and not separate kernels. They needed separate **files, ports and process lists**. The kernel is what hands those out. So let one kernel give different processes different answers.

## Two kernel features

On Linux, containers are built mainly from these:

- **Namespaces** decide what a process can **see**. There is a separate kind for process numbers, for the network, for the file system and more. A process in a new network namespace has its own port 80.
- **Cgroups** (control groups) decide how much a group of processes can **use**, such as 512 MB of memory or half of one CPU.

The files come from an **image**, a packed folder tree holding the application and its libraries. It becomes the container's top directory, `/`.

## One process, two views

A web server is started in a container with a 512 MB limit. The process numbers are examples.

| Question | Answer inside the container | Answer on the host |
|---|---|---|
| What is the server's process number? | 1 | 4120 |
| How many processes are running? | 1 | 230 |
| What is in `/`? | The files from the image | The host's own files |
| Which kernel is running? | The host's kernel | The host's kernel |

There is one web server, not two. The host sees it as process 4120 in its normal list. The last row is the key: both sides give the same answer.

Now compare the work needed to start it:

| Step | Virtual machine | Container |
|---|---|---|
| Set up simulated hardware | Yes | No |
| Load and start a kernel | Yes | No, it is already running |
| Start background services | Usually | No |
| Create namespaces and cgroups | No | Yes, a few requests to the kernel |
| Start the application | Yes | Yes |

The container's list is close to that of starting any program. If the application itself needs 20 seconds to get ready, a container does not make it faster.

## What sharing costs

- **The wall is thinner.** Every container talks to the same kernel, so one serious bug in that kernel can let a process escape. A VM has its own kernel, and an attacker must also break the hypervisor. Clouds therefore usually put different customers in different VMs.
- **The kernel must fit.** A Linux program needs a Linux kernel. Docker on a Mac or on Windows quietly runs a Linux VM and puts the Linux containers inside it.

The gap is also narrower than it was. Small VMs with almost no simulated hardware can start in well under a second. They are fast for the same reason: they skip most of the boot work.

## A common wrong answer

"A container is a lightweight virtual machine." Nothing is being simulated. The container's instructions run as those of any other process, and stopping the container means stopping its processes.

It is also not a safe box for any unknown program. A container running as the administrator, with the host's folders shared into it, can damage the host.

## Say it in one breath

"A virtual machine boots its own operating system on simulated hardware. A container is just a process on the host's kernel, so there is nothing to boot. Namespaces limit what it can see, and cgroups limit how much it can use. The price of sharing one kernel is weaker isolation, because a kernel bug affects every container."
