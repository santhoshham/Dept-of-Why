+++
title = "Your teammate has just pushed. Why does Git still say your branch is up to date?"
difficulty = "easy"
important = false
tags = ["git", "fetch", "pull", "remotes"]
author = "santhosh"

[[points]]
say = "origin/main is a local note of where the server's branch was when your Git last looked"
words = ["last|remember|note|cached|local copy|bookmark", "origin main|remote tracking"]

[[points]]
say = "git status compares only with that note and does not ask the server"
words = ["status", "compare|not ask|no network|does not contact|offline|without contacting"]

[[points]]
say = "Fetch downloads the new commits and updates the note, but leaves your branch and files alone"
words = ["fetch", "download|update|get|bring"]

[[points]]
say = "Pull is a fetch followed by joining the result into your branch, with a merge or a rebase"
words = ["pull", "merge|rebase|integrat|fast forward"]

[why]
reason = "Git reports 'up to date' in a confident tone at the very moment when a teammate's new work is missing."
satisfies = "It covers how separate copies of a repository learn about each other, which the other questions leave out."
adds = "You can read 'behind', 'ahead' and 'diverged' correctly, and look at new work before it touches your files."
importance = "Without it, pull is a command that sometimes works, and a rejected push looks like a fault on the server."
+++

Ana says: "I pushed my change a minute ago." You run `git status`, and Git answers: "Your branch is up to date with 'origin/main'." But her change is not in your folder.

Is Git wrong? What does that message really compare?

<!-- answer -->

**Short answer:** Git compares your branch with `origin/main`, and that is not the server. It is a **local note** of where the server's branch was the last time your Git looked. `git fetch` updates the note. `git pull` does a fetch and then also joins the new commits into your branch.

## Start from the problem

Several people need the same project history. One design is to keep it only on a server and ask the server for everything. Older systems worked largely like that: without a network, you could not commit or read the full log.

Git chose the other way. Everyone has a complete repository, so work is fast and possible offline. But now there are many copies, and they drift apart. When should yours change?

- **Whenever somebody pushes?** Then your files would change while you are typing.
- **Never check?** Then you do not know that there is new work.

What you want is two separate steps: first **learn** what is new, then **accept** it when you are ready. For the first step, Git needs a place to write down what the server had, apart from your own branch. That place is `origin/main`.

## Three names, not two

**origin** is the usual name for the repository you cloned from.

| Name | Where it lives | Who moves it |
|---|---|---|
| `main` on the server | On the server | Anyone who pushes |
| `origin/main` | On your computer | Your `fetch`, `pull` and `push` |
| `main` | On your computer | Your commits, merges and pulls |

The middle one is called a **remote-tracking branch**. Like any branch, it is only a name that points to a commit, but you do not commit on it yourself.

`git status` compares the last two rows. It does not contact the server, so it can only be as fresh as your last fetch.

## Follow Ana's push

I built this with a local folder as the server and two clones of it. Everyone starts at commit C1. Then Ana pushes C2.

| Moment | Server's `main` | Your `origin/main` | Your `main` | What `git status` says |
|---|---|---|---|---|
| Ana has pushed | **C2** | C1 | C1 | up to date |
| You run `git fetch` | C2 | **C2** | C1 | behind by 1 commit |
| You run `git merge origin/main` | C2 | C2 | **C2** | up to date |

In the first row the message is true about the note, and the note is old.

After the fetch, Ana's commit is on your computer, but her file is not in your folder yet. You can look before you accept:

```bash
git fetch
git log main..origin/main     # commits they have and you do not
git diff main...origin/main   # what those commits changed
git merge origin/main         # accept them
```

`git pull` does the fetch and the last step in one go. Depending on your settings, that last step is a merge or a rebase.

## When both sides have new commits

Say Ana pushes C3, and you have made your own commit S1. Your push is now rejected: moving the server's `main` to S1 would drop C3 from its history. After a fetch, status says the branches "have diverged", with 1 commit on each side.

You are **ahead** by one and **behind** by one. Fetch, join the two lines, then push again. In this state, the Git version I used (2.50) did not let a plain `git pull` guess. It stopped and asked me to choose between merge and rebase.

## What it costs

You have to remember to fetch. Many editors do it for you in the background, which is safe because a normal fetch changes neither your branch nor your files.

Pull is convenient, but it changes your branch straight away. If the new commits touch the lines you changed, you land in a conflict before you have seen what arrived.

## A common mistake

Answering a rejected push with `git push --force`. The rejection means "the server has commits that you do not have". Force makes the server drop them from the branch. Fetch first and see whose work it is.

## Say it in one breath

"origin/main is not the server. It is a local note of where the server's branch was when I last looked, and git status only compares my branch with that note. Fetch downloads the new commits and updates the note without touching my files. Pull is a fetch plus a merge or rebase into my branch."
