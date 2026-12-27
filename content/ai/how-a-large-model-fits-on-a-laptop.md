+++
title = "How can a huge language model be made small enough to run on a laptop?"
difficulty = "medium"
important = false
tags = ["llm", "quantization", "distillation", "memory", "performance"]
author = "santhosh"

[[points]]
say = "The size is the number of weights times the bytes for each weight"
words = ["weight|parameter", "byte|bit|times|multipl"]

[[points]]
say = "Quantisation stores each weight with fewer bits, by rounding it to one of a few steps"
words = ["quanti|fewer bits|4 bits|less precise|lower precision", "round|step|precis|fewer bits"]

[[points]]
say = "Small rounding errors partly cancel, because each result adds up many weights"
words = ["cancel|average out|add up|adds up|sum", "error|round|small"]

[[points]]
say = "Distillation trains a smaller model to copy the outputs of a large one"
words = ["distil|teacher|student", "smaller|small|copy|imitat|learn"]

[[points]]
say = "Both lose some quality, so test the small model on your own task"
words = ["lose|loss|worse|quality|drop", "test|measure|check|compare|evaluat"]

[why]
reason = "The same model is offered in files of very different sizes, and nothing on the download page says what was given up."
satisfies = "It covers the physical side of a model, memory and bits, which decides where it can run at all."
adds = "You can estimate if a model fits into your machine, and choose between fewer bits and fewer weights."
importance = "Without it, readers would believe that good models only run in data centres, or that a smaller file costs nothing."
+++

A model has 8 billion weights. Stored in the usual way, that is 16 GB, and your laptop has 16 GB of memory for everything. Yet people run such models on laptops like yours.

What did they take out, and what did they lose?

<!-- answer -->

**Short answer:** the size of a model is the **number of weights × the bytes per weight**, so there are two ways to shrink it. **Quantisation** keeps all the weights but stores each one less precisely. **Distillation** trains a new model with fewer weights to copy the big one. Both cost some quality, and quantisation is much cheaper to do.

## Start from the problem

A model's **weights** are the numbers it learned in training. To choose one **token** (a word or part of a word), a standard model uses all of them. So they should all be in fast memory.

Could you leave them on the disk and load them when needed? It works, but the whole model would be read again for every token, and that is painfully slow.

Could you compress the file like a ZIP? The weights look almost random, so there is little repetition to remove, and they would have to be unpacked for use anyway.

So something real must be given up. Ask what the model needs least. Does it matter if a weight is 0.8200 or 0.8314? If not, you are paying for digits that hardly change the answer.

## Way 1: store each weight with fewer bits

| Bits per weight | Size of 8 billion weights |
|---|---|
| 32 | 32 GB |
| 16 (a common starting point) | 16 GB |
| 8 | 8 GB |
| 4 | 4 GB |

With 4 bits you can write only 16 different values. So the weights are split into small groups, and each group gets its own ruler. Take the largest weight in the group, divide its size by 7, and call that one **step**. Then store every weight as a whole number of steps, from -7 to 7.

Here is a group of four made-up weights. The largest is 0.97, so one step is 0.97 / 7 = 0.1386.

| Weight | In steps | Stored as | Read back as | Error |
|---|---|---|---|---|
| 0.82 | 5.92 | 6 | 0.831 | +0.011 |
| -0.31 | -2.24 | -2 | -0.277 | +0.033 |
| 0.05 | 0.36 | 0 | 0.000 | -0.050 |
| -0.97 | -7.00 | -7 | -0.970 | 0.000 |

You store four small numbers and one step size. The step size is shared by the group, so real files are a little larger than the table of sizes says.

Why does the model survive this? It never uses a weight alone. It multiplies many weights by inputs and adds the results, and errors that go up and down partly **cancel**. The model's choice also only changes if the error is large enough to put a different token on top.

**Where it hurts.** Suppose the last weight were -9.7. The step becomes 1.386, and the others are stored as 1, 0 and 0. One extreme value has ruined its neighbours. That is why groups are small, and why better methods treat extreme or sensitive weights separately. With 8 bits the loss is usually hard to notice. At 4 bits it is often acceptable, and below that it tends to grow quickly.

There is a bonus: fewer bytes to read per token often means faster answers.

## Way 2: train a smaller model to copy the big one

What if 4 GB is still too much? Then you need fewer weights, and you cannot simply delete most of them.

In distillation, the big model is the **teacher** and a new, smaller one is the **student**. Why not train the student on normal text? Because the teacher gives a richer lesson. With made-up numbers, for "The sky is":

| Source of the lesson | blue | clear | green |
|---|---|---|---|
| The text itself | 1 | 0 | 0 |
| The teacher | 0.70 | 0.25 | 0.05 |

The text shows one right word. The teacher also shows that "clear" would be fine and "green" would be odd. Often the student simply learns from answers the teacher wrote.

The cost is a new training run. The student also has less room, so it may do well on the tasks it was taught and much worse on others. It copies the teacher's mistakes as well. And check the licence: some models may not be used for this.

## Will it fit?

Take weights × bytes, and leave room for the system and for the model's notes on the conversation, which grow with its length. An 8-billion model at 4 bits needs about 4 GB plus that extra space, so a laptop with 16 GB can manage it.

## A common wrong answer

"A 4-bit model knows a quarter as much." It has the same number of weights, only rounded. But "it is the same model" is wrong too. Small losses show up in some tasks before others, so test it with your own questions against the original.

## Say it in one breath

"A model's size is its number of weights times the bytes for each one. Quantisation rounds each weight so it needs fewer bits, for example 4 and not 16, and it works because small errors partly cancel when many weights are added up. Distillation trains a smaller student model to copy a large teacher. Both lose some quality, so I would test the small one on my own task."
