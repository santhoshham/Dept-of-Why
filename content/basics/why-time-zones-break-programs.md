+++
title = "Why do time zones break programs, and when is saving everything in UTC not enough?"
difficulty = "medium"
important = false
tags = ["time-zones", "utc", "dates", "fundamentals"]
author = "santhosh"

[[points]]
say = "A moment is the same everywhere, but the clock on the wall differs from place to place"
words = ["moment|instant|point in time", "clock|local time|wall"]

[[points]]
say = "UTC is one shared clock, good for storing things that already happened"
words = ["utc|unix time", "past|happened|log|shared|same for everyone"]

[[points]]
say = "Daylight saving moves the local clock, so a day can have 23 or 25 hours"
words = ["daylight|summer time|clocks change|clock change|23|25"]

[[points]]
say = "For a future meeting, store the local time and the name of the place"
words = ["future|meeting|appointment|plan", "zone name|name of the|place|city|local time"]

[[points]]
say = "Governments can change the rules, so a UTC time calculated early can become wrong"
words = ["government|rules|law|countries change|politic"]

[why]
reason = "Time looks like a simple number, and the usual advice to store it in UTC fails quietly for events in the future."
satisfies = "It covers the one everyday value in this topic whose meaning is set by laws and places, and not by the machine."
adds = "You can decide for each date whether to store a moment or a local time with a place, and test the right two days."
importance = "Without it, meetings move by an hour twice a year and the bug seems to appear and vanish by itself."
+++

A team in Berlin meets every Wednesday at 9:00. The program saves the first meeting, then adds exactly 7 days of 24 hours for each next one. It works for months.

One week in spring, the calendar suddenly says 10:00. Nobody touched the code. What happened?

<!-- answer -->

**Short answer:** the clocks in Berlin moved forward, so one day that week had only 23 hours. A program must keep two ideas apart: a **moment**, which is the same for the whole world, and a **local time**, which is what a clock in one place shows. UTC is right for moments, such as things that already happened. A future meeting is a local time, so it needs the time **and** the place.

## Start from the problem

People want noon to be near the middle of the day, so places around the world set their clocks differently. "9:00" alone is not a moment. It happens again and again as the day moves around the Earth.

Programs need to compare and sort moments, so they need one clock for everybody. That clock is **UTC**. A place is described by its distance from it, the **offset**: India is UTC+5:30. Many systems store **Unix time**, the number of seconds since the start of 1970 in UTC. It is just a number, so sorting and subtracting are easy.

It would end there if every place kept one offset. But many countries use **daylight saving time**: they move the clock forward by an hour in spring and back in autumn. And the dates are chosen by governments, which can change them. So the offset depends on the place **and** the date, and no formula gives it. Computers carry a table of all these rules, the **time zone database**, and it is updated several times in a typical year.

## Follow the meeting

In 2026, Berlin's clocks go forward on Sunday 29 March: after 01:59 comes 03:00.

| Date and method | Berlin offset | UTC | Berlin clock |
|---|---|---|---|
| Wednesday 25 March, first meeting | +1 | 08:00 | 09:00 |
| Wednesday 1 April, after adding 7 × 24 hours | +2 | 08:00 | **10:00** |
| Wednesday 1 April, same local time | +2 | 07:00 | 09:00 |

Adding 168 hours did exactly what it was told. But the team did not mean "168 hours later". They meant "when our clock shows 9:00 again". Here "a week later" and "168 hours later" are different things.

## Two strange days

- **In spring, some times do not exist.** 02:30 on 29 March 2026 never appears on a clock in Berlin. That day has 23 hours.
- **In autumn, some times happen twice.** On 25 October 2026 the clock goes from 02:59 back to 02:00. So 02:30 comes once at 00:30 UTC and again at 01:30 UTC. That day has 25 hours.

A daily job planned for 02:30 local time may be skipped on the first day and run twice on the second. What really happens depends on the scheduler, so many teams plan such jobs in UTC.

## What to store

| What you have | Store | Why |
|---|---|---|
| A payment, a log line, a message sent | The moment in UTC | It happened, and no new rule can change it |
| A meeting next year | Local time and zone name, such as 09:00 `Europe/Berlin` | People follow the clock on their wall |
| A birthday | Only the date | It has no time and no zone |

The second row is where "always store UTC" fails. Suppose you turn next year's 9:00 into 08:00 UTC today, and then the government ends daylight saving. The stored number still points to the old plan, and the meeting is an hour off. With the local time and zone name, an updated table gives the right answer.

Store the zone's **name**, not only an offset like +1. An offset is true for one date. The name leads to all the rules.

## A common mistake

Testing only on your own computer. If it is set to India, where the clocks do not change, the bug can never appear there, and the server may be set to UTC and hide it as well. Write tests with a fixed date just before and after a clock change, in a place that has one.

## Say it in one breath

"A moment is the same everywhere, but the local clock depends on the place and the date, because of daylight saving. So a day can have 23 or 25 hours, and adding 24 hours is not the same as adding a day. I store things that happened in UTC. For a future meeting I store the local time and the zone name, because governments can change the rules."
