+++
title = "What stops one user's program from reading another user's files?"
difficulty = "easy"
important = false
tags = ["permissions", "users", "files", "security"]
author = "santhosh"

[[points]]
say = "Every process carries the identity of the user who started it"
words = ["process|program", "user id|identity|uid|user who started|user number|on behalf of|runs as"]

[[points]]
say = "Every file records its owner, its group and what each kind of user may do"
words = ["owner|group", "permission|read|mode"]

[[points]]
say = "The kernel compares the two when the file is opened, and no program can skip it"
words = ["kernel|operating system", "open|check|compar"]

[[points]]
say = "Setuid lets a trusted program run with its owner's rights, for one controlled job"
words = ["setuid|set user id|owner s rights|owner s identity|runs as its owner|run as its owner"]

[[points]]
say = "Permissions separate users, not programs: anything you run can read all your files"
words = ["everything you run|anything you run|every program you run|any program you run|all your files|all of your files|everything you can|same rights as you|not between program|not program"]

[why]
reason = "All the files lie on one disk and all programs run on one CPU, so something must know whose program is asking for whose file."
satisfies = "It covers protection between people who share a computer, which is a different wall from the one between two processes."
adds = "You can predict whether an open will be allowed from a line such as rw-r-----, and see why administrator rights are dangerous."
importance = "Without it, permission denied would be an annoyance to switch off, and few would notice that a downloaded program has all their rights."
+++

Asha and Ravi have accounts on the same Linux server. Asha's file `salary.txt` is on the same disk as everything else. When Ravi runs `cat salary.txt`, he gets "Permission denied".

The program `cat` is the same one Asha uses. What told it no? And how can Ravi change his own password, when the file of passwords is closed to him too?

<!-- answer -->

**Short answer:** the **kernel**, the core of the operating system, said no. Every process carries the identity of the user it runs for, and every file records its owner and who may use it. When a program opens a file, the kernel compares the two. For jobs that need more rights, a few trusted programs run with the rights of their owner instead of yours.

## Start from the problem

Several people share one computer and one disk. They need privacy.

- **Let each program check.** `cat` could look at who is asking. But Ravi can write his own `cat` without the check.
- **A password on every file.** Then you type passwords all day, and every program you use must handle them.
- **Encrypt everything.** This helps if the disk is stolen, but sharing a file with three colleagues becomes difficult.

The check must be in a place no program can avoid. There is one: a normal program cannot touch the disk by itself and must ask the kernel to open a file. So the check goes there. The kernel needs two facts: **who is asking**, and **who is allowed**.

## The two facts

**Who is asking.** At login, the system starts your first process with your **user ID**, a number. Each program you start gets the same number from the process that started it. An ordinary process cannot choose another one.

**Who is allowed.** Each file stores an owner, a **group** (a named list of users) and three sets of permissions: for the owner, for the group, and for everybody else. They are often shown as nine characters: `rw-r-----` means the owner may read and write, the group may read, and others may do nothing.

## Follow three requests

`salary.txt` belongs to Asha and to the group `finance`, with permissions `rw-r-----`. Meena is in `finance`. Ravi is not.

| Who runs `cat` | Which set applies | It says | Result |
|---|---|---|---|
| Asha | Owner | `rw-` | Opened |
| Meena | Group | `r--` | Opened for reading |
| Ravi | Others | `---` | Permission denied |

Only the **first** set that fits is used. I tested this on a Mac with a file of my own set to `-------r--`: others could read it, but I, the owner, was refused. (An owner can change the permissions back.)

The folders on the way are checked too. If Ravi may not enter Asha's folder, the file's own permissions do not matter.

## The controlled exception

On Linux, password hashes are usually kept in `/etc/shadow`, which ordinary users cannot read. Yet Ravi must be able to change his own.

Giving him access to the file would let him change everybody's. So he gets access to a **program** instead. On many Linux systems `passwd` belongs to **root**, the administrator, and has a mark called **setuid**: "run me with my owner's rights, whoever starts me". It asks for Ravi's old password, changes only Ravi's line, and ends. The `sudo` command works through the same mark.

The danger is clear. A bug in a setuid program gives an attacker the rights of root. So there should be few of them, and they should be small.

## What this does not protect

- **Root.** The administrator normally passes these checks. That is why a server program should not run as root.
- **A stolen disk.** Another computer can ignore the permissions. Only encryption helps there.
- **Files that are already open.** The check happens at the moment of opening. In my test, a file I had opened stayed readable after I removed all its permissions.

## A common wrong answer

"File permissions protect me from bad programs." They separate **users**, not programs. A game you download runs as you, so by these rules it can read every document you can read. Phones fix this by giving each app its own identity or its own closed area, and macOS adds a question when an app wants folders such as Desktop. On a plain Linux account there may be no such extra wall.

## Say it in one breath

"Every process carries a user ID, and every file has an owner, a group and permissions. The kernel compares them when the file is opened, so no program can skip the check. Setuid programs run with their owner's rights to do one controlled job. But this separates users, not programs: anything you run can read all your files."
