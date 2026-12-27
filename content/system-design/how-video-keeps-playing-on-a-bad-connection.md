+++
title = "How does a video keep playing when your connection gets worse?"
difficulty = "easy"
important = false
tags = ["system-design", "streaming", "http", "performance"]
author = "santhosh"

[[points]]
say = "The video is cut into short pieces, each a few seconds long"
words = ["segment|piece|chunk|short part|small part|cut into|split into"]

[[points]]
say = "Every piece is stored in several qualities, so the player can switch between pieces"
words = ["qualit|resolution|bitrate|version", "switch|change|choose|chooses|pick|lower|drop"]

[[points]]
say = "The player downloads ahead and keeps some seconds in a buffer, which hides a slow moment"
words = ["buffer|ahead|in advance|reserve"]

[[points]]
say = "The player measures how fast the last pieces arrived and picks the next quality from that"
words = ["measure|estimate|how fast|speed of|download speed|how long"]

[[points]]
say = "The player decides, not the server, so ordinary web servers and caches can deliver the pieces"
words = ["player decid|player choos|player chose|player pick|client decid|client choos|client pick|phone decid|not the server|ordinary|plain file|simple file|cache|cdn"]

[why]
reason = "A film needs a steady flow of data, but a phone on a moving train never gets a steady connection."
satisfies = "Shows a system that gives slightly less when resources shrink, instead of stopping completely."
adds = "You can work out when a video will stall by comparing download time with the seconds already saved."
importance = "Without it, the topic only covers failures as errors, and never lowering quality on purpose."
+++

You are watching a video on a train. The connection drops from fast to very slow. The picture becomes blurry for a while, but it does not stop, and a minute later it is sharp again.

Nobody pressed a button. Who noticed the change, and how was the video prepared so that this is possible?

<!-- answer -->

**Short answer:** the video is stored as many short pieces, and each piece exists in several qualities. The player downloads a few pieces ahead, measures how fast they arrive, and chooses the quality of each **next** piece. When the connection slows down, it asks for smaller pieces, and the seconds it has already saved cover the change. This is called **adaptive bitrate streaming**.

## Start from the problem

The simplest design is one video file that the player downloads while it plays. The size of a video is given by its **bitrate**: how much data one second of video needs. A sharp picture may need 6 megabits for each second.

If your connection delivers 8 megabits per second, all is well. If it falls to 1.5, one second of video takes four seconds to arrive. The player runs out and shows the spinning circle.

There are obvious repairs:

- **Download everything first.** Then nothing can go wrong, but you wait minutes before the first picture, and pay for the whole film even if you leave early.
- **Store a small, blurry version for everyone.** It always plays, but people with good connections get a bad picture.
- **Ask the user to choose.** The choice is right for this minute and wrong in the next tunnel.

The real trouble is that the choice is made **once**, for the **whole** file, while the connection changes all the time. So make the choice small and repeat it often: cut the video into pieces and choose again for each one.

## How the video is prepared

Before anyone watches, the service cuts the video into pieces of a few seconds, called **segments**. It stores every segment in several qualities. All versions are cut at the same moments, so segment 8 in low quality can follow segment 7 in high quality without a jump in the story.

A small text file, the **manifest**, lists the qualities and where the pieces are. The player reads it first, then fetches pieces one by one with normal HTTP requests. HLS and MPEG-DASH are the two common formats.

## Follow a connection that gets worse

Segments last 4 seconds. The qualities are 6, 3 and 1 megabits per second. The player has 20 seconds of video saved. This reserve is the **buffer**. As segment 1 starts to download in high quality, the connection falls from 8 to 1.5 megabits per second.

Every download uses up as many seconds of buffer as it takes, and then adds 4 seconds.

| Segment | Quality chosen | Size | Download time at 1.5 | Buffer afterwards |
|---|---|---|---|---|
| 1 | 6, chosen before the drop | 24 megabits | 16.0 s | 20 - 16 + 4 = 8.0 s |
| 2 | 1, because segment 1 was slow | 4 megabits | 2.7 s | 9.3 s |
| 3 | 1 | 4 megabits | 2.7 s | 10.7 s |
| 4 | 1 | 4 megabits | 2.7 s | 12.0 s |

The buffer survives the surprise, and the low quality fills it again. Now see what happens without the switch. Segment 2 in high quality also needs 16 seconds, but only 8 are saved. The picture freezes for 8 seconds, and for 12 more on every segment after that.

So the two parts have different jobs. The **buffer** gives the player time to react to a drop. The **lower quality** makes the drop survivable for longer than the buffer lasts.

## Why the player decides and not the server

Only the player knows its own buffer and how fast pieces really arrive. This also keeps the server simple. It does not have to follow each viewer. It only hands out files, and the same files go to everyone. So copies can be kept in caches close to the viewers, on a network of such servers called a **CDN** (content delivery network).

## Limits and trade-offs

- **Short segments react faster**, but they mean more requests and compress less well.
- **A large buffer is safer**, but it wastes data when people leave, and in a live match it puts you further behind the real event.
- **Changing too eagerly is annoying.** The connection speed jumps around, so players choose a quality somewhat below what they measured.
- **Storage grows**, because every video is stored several times.
- **There is a floor.** If the connection cannot carry even the lowest quality, the video stops when the buffer is empty.

## A common wrong answer

"The server notices that my connection is slow and compresses the video more." Usually nothing is compressed for you at that moment. All versions were made in advance, and your player simply asked for a smaller one.

## Say it in one breath

"The video is cut into segments of a few seconds, and each one is stored in several qualities. The player downloads ahead into a buffer, measures how fast segments arrive, and picks a lower quality for the next one when the connection slows. The buffer hides the sudden drop, and the smaller segments keep it filled. The player decides, so the server only has to hand out plain files."
