+++
title = "How can a list of numbers hold a song, and why does it take 44,100 of them per second?"
difficulty = "medium"
important = false
tags = ["sound", "sampling", "images", "numbers"]
author = "santhosh"

[[points]]
say = "Sound is changing air pressure, and a microphone turns it into a changing voltage"
words = ["pressure|voltage|wave|vibrat"]

[[points]]
say = "The computer measures the height of the wave at regular moments; each measurement is a sample"
words = ["sample|sampling|measure"]

[[points]]
say = "You need more than two samples for each vibration of the highest tone"
words = ["twice|two samples|two measurements|double|2 samples|more than two|nyquist"]

[[points]]
say = "People hear up to about 20,000 vibrations per second, so a little over 40,000 samples is enough"
words = ["20 000|20 khz|20000|twenty thousand|we can hear|people hear|people can hear|human hearing|hearing"]

[[points]]
say = "With too few samples a high tone turns into a false lower one, called aliasing"
words = ["alias|false|wrong tone|lower tone|looks like a lower|different tone"]

[why]
reason = "A song is smooth and a list of numbers has gaps, so it is not obvious that nothing you can hear gets lost."
satisfies = "It covers how something from the real world enters a computer, after the topic's pages on numbers and text."
adds = "You can work out how many measurements a signal needs, and how big an uncompressed recording or photo is."
importance = "Without it, sample rates and pixel counts are just settings where more seems better, with no reason to ever stop."
+++

Sound is smooth. Between any two moments there are endless other moments. A computer can only store a list of separate numbers.

A CD stores 44,100 numbers for each second and each speaker, and it sounds complete. Why is that enough, and why such an odd number?

<!-- answer -->

**Short answer:** the computer measures the height of the sound wave at regular moments. Each measurement is a **sample**. To catch a tone, you need more than two samples for each of its vibrations. People hear up to about 20,000 vibrations per second, so a little over 40,000 samples per second hold everything we can hear.

## Start from the problem

Sound is air pressure that goes up and down. A microphone turns it into a voltage that goes up and down in the same way.

Older recordings copied that wave directly, as a groove in a record. But every scratch becomes part of the copy, and a copy of a copy is worse again. Numbers can be copied perfectly, so we want numbers.

A wave has endless points, and we can store only some. Too few, and part of the sound is lost. Too many, and the file is huge for nothing. So how often is **often enough**?

It depends on how fast the wave can change. A slow wave does nothing surprising between two measurements. A fast one could go up and come back down, and we would never know.

## What goes wrong with too few

Take 8,000 samples per second, a rate used for ordinary phone calls. Measure two pure tones: one vibrates 3,000 times per second (3,000 **hertz**, or Hz), the other 5,000 times. Both start at their highest point.

| Sample | Tone of 3,000 Hz | Tone of 5,000 Hz |
|---|---|---|
| 0 | 1.000 | 1.000 |
| 1 | -0.707 | -0.707 |
| 2 | 0.000 | 0.000 |
| 3 | 0.707 | 0.707 |
| 4 | -1.000 | -1.000 |

The numbers are **the same**, and they stay the same for ever. From this list, nobody can tell which tone was played. The computer would play 3,000 Hz, so the high tone comes back as a false lower one. This is called **aliasing**.

The limit is half the sample rate. With 8,000 samples per second, tones below 4,000 Hz are safe. In general you need **more than two samples per vibration** of the highest tone. This is known as the Nyquist limit. Higher tones must be filtered out **before** measuring, because afterwards the false tone looks like a real one.

## Why 44,100

Twice 20,000 is 40,000. Real filters cannot cut off sharply at one exact tone, so some extra room is needed.

The exact number comes from history. Early digital sound was stored on video recorders, as patterns in the picture. With 3 samples on a line, 245 usable lines and 60 pictures (fields) per second, you get 3 × 245 × 60 = 44,100. CDs kept that number. Video today mostly uses 48,000.

## How exact is each number?

A sample must be rounded to a value the computer can store. On a CD it has 16 bits, so there are 65,536 possible heights. The small rounding errors are heard as very quiet noise. With 8 bits there are only 256 heights, and the noise is easy to hear.

So two choices decide the size:

```text
44,100 samples × 2 bytes × 2 speakers = 176,400 bytes per second
                                      = about 10.6 MB per minute
```

That is why music is usually compressed. Formats like MP3 throw away details that people hardly notice.

## A picture is the same idea

A camera measures light at regular **places** instead of regular moments. Each place is a pixel, usually with three numbers: red, green and blue. At 1 byte per number, a photo with 12 million pixels takes 36 MB before compression.

Aliasing happens here as well. A shirt with very thin stripes can show strange wavy patterns on video, because the stripes are finer than the pixels can follow.

## A common wrong answer

"Digital sound is a staircase, so the smooth parts are missing." The samples are points, not steps. When the sound is played, a filter draws a smooth wave through them. If the wave had no tones above the limit, only **one** wave fits those points: the original, apart from the rounding. So more samples do not make it smoother. They only allow higher tones.

## Say it in one breath

"A microphone turns air pressure into a wave, and the computer measures its height many times per second. Each measurement is a sample. You need more than two samples for each vibration of the highest tone, and we hear up to about 20,000 per second, so 44,100 is enough. With too few samples, a high tone turns into a false lower one, which is called aliasing."
