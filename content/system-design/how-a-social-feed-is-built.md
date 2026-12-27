+++
title = "You follow a thousand people. How does the app build your feed in an instant?"
difficulty = "medium"
important = false
tags = ["fan-out", "news-feed", "system-design", "caching", "scalability"]
author = "santhosh"

[[points]]
say = "Fan-out on read: collect the posts of everyone you follow when you open the app, which makes reading slow"
words = ["on read|when you open|when the user opens|at read time|when reading|every read"]

[[points]]
say = "Fan-out on write: put each new post into every follower's ready-made list, so that reading is one step"
words = ["on write|when someone posts|every follower|each follower|followers", "list|inbox|timeline|ready"]

[[points]]
say = "People read feeds far more often than they post, so doing the work at posting time usually saves work"
words = ["more often|far more|more reads|read more|reads than|rarely post"]

[[points]]
say = "An account with millions of followers breaks this: one post becomes millions of writes"
words = ["celebrit|famous|millions of writes|popular|huge account"]

[[points]]
say = "So real feeds mix both: famous accounts are added when the feed is read"
words = ["mix|hybrid|both|combine|merge"]

[why]
reason = "A feed looks like one simple query, but it is a different list for every person, made from a thousand sources."
satisfies = "It covers when to do the work: once for each write, or again for each read."
adds = "You can calculate the cost of both designs from a few numbers, and see which users need the other one."
importance = "Without it, a reader would pick one method for everyone and be surprised by the first account with 30 million followers."
+++

Asha follows 1,000 people. When she opens the app, the newest posts from all of them appear at once, in order. Millions of others do the same, and each of them sees a different list.

Does the app search a thousand accounts every time? And what changes when one of those accounts has 30 million followers?

<!-- answer -->

**Short answer:** usually it does not search at all. Each user has a ready-made list of posts, and when somebody posts, the post's id is added to the list of **every follower**. Opening the app then reads one list. This is **fan-out on write**. It breaks down for accounts with millions of followers, so their posts are left out and added at the moment of reading. Real feeds mix the two.

## Start from the problem

The direct design stores each post once, under its author. To show Asha's feed, take the newest posts of the 1,000 people she follows, and merge them by time. This is **fan-out on read**. "Fan-out" means that one action spreads into many.

It is simple and always correct. But Asha opens the app ten times a day, and each time the same thousand accounts are searched, usually to find almost the same posts. The authors may be spread over many machines, so she waits for the slowest one.

Can the finished feed be kept in a cache? Yes, but any of 1,000 people may post at any second, so when is the copy out of date?

Turn the question around. A feed changes only when somebody **posts**. That is the moment when we know exactly what is new and whose feeds it belongs to. So do the work then.

## Follow one post

Ben has three followers. He publishes post 77.

| Step | What happens | Asha's list | Carl's list | Dina's list |
|---|---|---|---|---|
| Before | Lists are ready | 75, 70 | 76, 71 | 60 |
| 1 | Post 77 is stored once, under Ben | 75, 70 | 76, 71 | 60 |
| 2 | Ben's followers are looked up, and 77 is added to each list | 77, 75, 70 | 77, 76, 71 | 77, 60 |
| 3 | Asha opens the app: one list is read, then the posts are fetched | 77, 75, 70 | 77, 76, 71 | 77, 60 |

Step 2 happens in the background, through a queue, so Ben does not wait for it. The lists hold only **ids**. The text is stored once, so an edit or a deletion is one change.

## Which is less work?

Take a service with 1,000,000 users. Each follows 200 people, posts once a day and opens the app ten times a day. The number of "follows" is the same seen from either end, so each user also has 200 followers on average.

| Design | Work when posting, per day | Work when reading, per day |
|---|---|---|
| Fan-out on read | 1 million writes | 10 million opens × 200 accounts = 2,000 million lookups |
| Fan-out on write | 1 million posts × 200 followers = 200 million list writes | 10 million list reads |

Fan-out on write does about a tenth of the work, because people read much more often than they post. It also moves the work to a time when nobody is waiting.

## The account with 30 million followers

The average hides the extremes. If a famous singer posts once, that is 30 million list writes. At 100,000 per second it takes 300 seconds. Some fans see the post five minutes after others, and everyone else's posts are stuck behind it.

For her, the first design is better. Her posts are requested so often that a cache can hold them in memory. So:

1. Normal accounts are fanned out when they post.
2. Famous accounts are not. Their posts stay in one place.
3. When Asha opens the app, her list is merged with the newest posts of the few famous accounts she follows.

Asha now needs perhaps 10 extra lookups, not 1,000, and the singer's post needs one write.

## Limits and trade-offs

- **Many lists are written for nobody.** A user who left a year ago does not need a fresh one. Skip inactive users, and build the list again if they return.
- **Lists must be cut.** Keep the newest few hundred ids, and use the slow way for the rare user who scrolls further.
- **Following and unfollowing need extra work.** After Asha unfollows Ben, his posts are still in her list. A check at reading time can remove them.
- **Feeds are a little late.** For a feed that is fine. For a bank balance it would not be.

Many apps also sort by predicted interest, not by time. The same lists then supply the candidates, and a ranking step orders them.

## A common mistake

Choosing one design for all users because it wins on average. The average account has 200 followers, but the system falls over because of the one with 30 million. Always ask what the largest user does to the design.

## Say it in one breath

"I could collect posts from everyone you follow when you open the app, but that repeats the same work on every read. People read far more often than they post, so each new post is added to a ready-made list for every follower, and opening the feed reads one list. A famous account would need millions of writes per post, so real systems mix both: those posts are merged in at reading time."
