+++
title = "You added a file to .gitignore. Why does Git still show it as changed?"
difficulty = "easy"
important = false
tags = ["git", "gitignore", "staging-area"]
author = "santhosh"

[[points]]
say = "Ignore rules only apply to untracked files, files that Git does not know yet"
words = ["untracked|not tracked|does not know|new files|never added|not know"]

[[points]]
say = "A file that was added once is tracked: it is in the staging area and Git keeps comparing it"
words = ["tracked|staging area|index|already added|already committed"]

[[points]]
say = "git rm --cached stops tracking the file and leaves it in your folder"
words = ["rm cached|cached|stop tracking|untrack|remove it from the staging area"]

[[points]]
say = "Old commits still contain the file, so ignoring a secret does not remove it"
words = ["old commit|history|earlier commit|still contain|past commit", "secret|password|contain|remain|stay|still"]

[why]
reason = "The file name is in .gitignore, spelled correctly, and Git seems to disobey the rule without any message."
satisfies = "It covers how Git decides which files in your folder it cares about, a step before staging and committing."
adds = "You can stop tracking a file safely, and warn your team that the change deletes the file on their side."
importance = "Without it, people ignore a password file that is already committed and believe that it is now private."
+++

Your project has a file `config.local` with your own settings. You notice that it is in the repository, so you write `config.local` into `.gitignore`. You change the file, run `git status`, and there it is again: modified.

The rule is spelled correctly. Why does Git not follow it?

<!-- answer -->

**Short answer:** `.gitignore` does not mean "ignore this file". It means "do not offer to **add** this file". It only affects files that Git does not track yet. `config.local` was committed earlier, so it is **tracked**, and Git keeps watching it until you tell it to stop with `git rm --cached config.local`.

## Start from the problem

A project folder contains more than your work: compiled programs, downloaded libraries, logs, personal settings. You do not want them in the history.

Git could record only the files you name. It does, and that is what `git add` is for. But then `git status` must also help with the opposite mistake: a new source file you **forgot** to add. So it lists every file it does not know as **untracked**.

Now the list is useless again, because 3,000 generated files hide the one you forgot. You need a way to say "I know about these, stop mentioning them". That is the whole job of `.gitignore`: a filter on the list of unknown files. It also stops `git add .` from picking them up by accident.

Should the filter also hide files that are already in the project? Imagine that it did. Someone adds the rule `*.txt`, and from then on your edits to a committed `notes.txt` are left out of every commit, without a word. Hiding real changes is worse than showing too many. So being tracked wins over being ignored.

## What does "tracked" mean?

A file is tracked if it is listed in the **staging area**, Git's record of what the next commit will contain. A file enters that list with `git add` and stays there after the commit. `git ls-files` prints it.

So for each file in your folder, Git asks two questions in this order:

| Is it in the staging area? | Does an ignore rule match? | What `git status` does |
|---|---|---|
| Yes | Not asked | Reports every change |
| No | Yes | Says nothing |
| No | No | Lists it as untracked |

## Follow the file

I repeated the situation in a test repository. `config.local` was committed, then I added the rules `config.local` and `*.log`, changed the file and created `new.log`.

| Step | What `git status` shows |
|---|---|
| Rules added, file changed | `config.local` as modified; `new.log` is not mentioned |
| `git rm --cached config.local` | `config.local` as deleted, ready to commit |
| Commit, then change the file again | Nothing |

Both names match a rule, but only `new.log` was unknown to Git.

`git rm --cached` removes the file from the staging area and leaves the one in your folder alone. After the commit it is untracked, and now the ignore rule finally applies.

```bash
git ls-files config.local       # prints the name if the file is tracked
git rm --cached config.local    # stop tracking, keep my copy
git commit -m "Stop tracking local settings"
```

## Two surprises

**Your teammates lose their copy.** The new commit says that the file no longer exists. In my test, the second clone had `config.local` before the pull and not after it. If the file had local changes there, Git would refuse the pull instead. Warn people, so that they can save their copy.

**The past does not change.** After that pull, `git show HEAD~1:config.local` still printed the old contents. Every earlier commit keeps its snapshot. If the file held a password, treat it as leaked: change the password first.

## A better habit

Write `.gitignore` before the first commit. For settings that differ for each person, commit an example file such as `config.example`, and let everyone copy it to an ignored name.

## A common wrong answer

"The cache is broken, delete the repository and clone again." The clone tracks the file as well, because tracking comes from the commits. The option name `--cached` adds to the confusion: "cache" is an old name for the staging area.

## Say it in one breath

"An ignore rule only filters untracked files, the ones Git does not know yet. My file was already committed, so it is tracked, and Git reports every change to it. git rm --cached stops tracking it and leaves it in my folder. Old commits still contain it, so a password in there must be changed."
