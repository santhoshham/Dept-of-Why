+++
title = "How does the operating system decide who runs next, and why is there no perfect answer?"
difficulty = "medium"
important = false
tags = ["scheduling", "processes"]
author = "santhosh"

[[points]]
say = "Running jobs in arrival order is simple and wastes little time on switching, but one long job holds up everyone behind it"
words = ["arrival|first come|fcfs|fifo|order they arrive", "long|convoy|stuck|hold up|holds up|behind"]

[[points]]
say = "Running the shortest job first gives the lowest average wait, but long jobs can starve and lengths are not known in advance"
words = ["shortest|sjf|srtf|short jobs first", "starv|not known|unknown|predict|guess|in advance|wait forever"]

[[points]]
say = "Giving everyone short turns means a quick first response for all"
words = ["turn|round robin|time slice|quantum", "respon|quick|fair"]

[[points]]
say = "Shorter turns mean more switching, so less useful work gets done"
words = ["switch|overhead", "throughput|useful work|less work|waste|cost|overhead"]

[[points]]
say = "Real schedulers watch how each program behaves and favour the ones that mostly wait, such as an editor"
words = ["behav|watch|observ|history|feedback|mlfq|recent|past"]

[why]
reason = "Many programs want the same core at the same moment, and any rule for choosing one makes some other program wait."
satisfies = "It covers how the operating system divides CPU time, and which goals it must trade against each other."
adds = "You can work out who gains and who loses under any scheduling rule, without memorising a list of algorithms."
importance = "Without it, the reader would know how a core is handed from one thread to another but not who chooses the next one, or why a busy computer can still feel quick."
+++

You are typing in an editor while a video is being converted in the background. Both want the same CPU core. The editor needs it for a moment after each key press. The conversion could use it for an hour.

Who should run next? Is there a rule that is best for both?

<!-- answer -->

**Short answer:** the **scheduler**, a part of the operating system, picks the next program each time a core becomes free or a turn ends. There is no perfect rule because the goals fight each other. Quick response needs short turns, getting the most work done needs long turns, and the lowest average wait means treating long jobs unfairly. Real schedulers compromise: they give short turns, and favour programs that use little CPU.

## Start from the problem

One core can run one program at a time, and several are ready. What would a good choice look like? It depends on who you ask:

- The person typing wants **response time**: a short delay before their program first runs.
- The owner of a machine that works through reports all night wants **throughput**: the most jobs finished per hour.
- Everyone wants **fairness**: nobody should wait forever, which is called **starvation**.

The scheduler also has a handicap: it cannot see the future. A program does not say whether it needs the CPU for one millisecond or one hour.

The obvious rule is a queue, as in a shop: first come, first served. In a shop, though, most customers take about the same time. On a computer, one job can be a million times longer than the next. So let us try the queue, see what hurts, and repair it.

## Three rules, the same three jobs

Jobs A, B and C are ready at time 0, in that order. They need 7, 1 and 4 ms of CPU. Each letter below is 1 ms.

```text
Arrival order     A A A A A A A B C C C C
Shortest first    B C C C C A A A A A A A
Turns of 2 ms     A A B C C A A C C A A A
```

**Waiting time** is the total time a job is ready but not running. **First run** is when it first gets the core.

| Rule | Waiting time of A, B, C | Average wait | First run of A, B, C | Switches between jobs |
|---|---|---|---|---|
| Arrival order | 0, 7, 8 | 5 ms | 0, 7, 8 | 2 |
| Shortest first | 5, 0, 1 | 2 ms | 5, 0, 1 | 2 |
| Turns of 2 ms | 5, 2, 5 | 4 ms | 0, 2, 3 | 5 |

Each rule repairs one thing and breaks another:

1. **Arrival order** (First Come First Served) switches rarely. But B needed 1 ms and waited 7, stuck behind a long job. This is the **convoy effect**.
2. **Shortest first** (Shortest Job First) gives the lowest average wait possible here, because each short job that leaves early is one fewer job waiting. But A pays for it. If short jobs keep arriving, A may never run. The rule also needs the lengths, which nobody knows in advance.
3. **Taking turns** (Round Robin) needs no knowledge of the future, and every job starts within 3 ms. The price is more switches, and a worse average wait than shortest first.

## Why not make the turns tiny?

Shorter turns give a faster response. But each switch costs time in which no job makes progress. Say a switch costs 0.01 ms:

| Length of a turn | Share of time lost to switching | Longest wait for a first turn, with 100 jobs |
|---|---|---|
| 0.01 ms | 50% | About 2 ms |
| 1 ms | About 1% | About 100 ms |
| 100 ms | About 0.01% | About 10 seconds |

Response and throughput pull in opposite directions. No length wins on both, so somebody has to choose.

## How real systems compromise

The scheduler cannot see the future, but it can watch the past. A program that keeps stopping early to wait for a key press is probably **interactive**. One that always uses its whole turn is probably a long calculation.

A **Multilevel Feedback Queue** is built on this. New programs start in a high-priority queue. Using up a whole turn moves a program down. Stopping early keeps it up. From time to time everyone is moved back to the top, so nobody starves. The editor stays near the top, and the video conversion sinks and uses the time that is left over.

Windows, broadly, uses priorities that it raises for a while and then lowers again. Linux reaches a similar result from fairness: it tracks how much CPU time each task has had and favours those that are owed time. (Its scheduler was called CFS from version 2.6.23, and EEVDF from 6.6.) An editor uses so little that it is nearly always owed some.

Important work can also be given a higher **priority** by hand. That brings starvation back, so some systems use **aging**: the longer a program waits, the higher its priority becomes.

## A common wrong answer

"Shortest Job First is the best algorithm." It is best at one measure, the average wait, when all jobs are ready together and their lengths are known. It says nothing about fairness. Always ask "best for what?" before you compare schedulers.

## Say it in one breath

"Running jobs in arrival order lets one long job hold up everyone behind it. Shortest first gives the lowest average wait, but long jobs can starve and the lengths are not known in advance. Short turns give everyone a quick response, but more switching means less useful work. So real schedulers compromise: they watch how each program behaves and favour the ones that use little CPU."
