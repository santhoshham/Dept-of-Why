+++
title = "Nobody labelled the internet, so how does a language model learn from it?"
difficulty = "medium"
important = false
tags = ["training", "llm", "fundamentals"]
author = "santhosh"

[[points]]
say = "Hide the next token and let the model guess it: the text itself holds the right answer, so no labels are needed"
words = ["next token|next word|following word|what comes next", "itself|already|no label|without label|own answer|hidden|hide"]

[[points]]
say = "The loss measures how wrong the guess was: a low chance for the real token gives a high loss"
words = ["loss|error|how wrong|penalty"]

[[points]]
say = "Each weight is moved a little in the direction that lowers the loss, over and over"
words = ["weight|parameter|adjust|nudge", "lower|reduce|smaller|decrease|less"]

[[points]]
say = "After this stage it continues text well, but it is not yet a helpful assistant"
words = ["continu|complete|assistant|helpful"]

[[points]]
say = "Then it is tuned with example answers and human feedback on which answers are better"
words = ["human|feedback|people|prefer|rated|ranking|example answer|example conversation"]

[why]
reason = "Teaching a machine usually needs labelled examples, and nobody could label the amount of text a model learns from."
satisfies = "It explains where a model's abilities come from, before any prompt is written."
adds = "The reader can follow one learning step in numbers and tell what each training stage is responsible for."
importance = "Without it, readers would not see why a model copies the habits of its training text and tends to please its raters."
+++

To teach a program to recognise cats, people first label thousands of photos: "cat", "not cat". A language model learns from far more text than any group of people could ever label.

So who tells it what is right and what is wrong?

<!-- answer -->

**Short answer:** the text does. Hide the next word, let the model guess it, then show the real one. Every position in every document becomes a question with its answer attached. The model's internal numbers are moved a little after each guess so that the real word becomes more likely. That makes a model that continues text well. A second, much smaller stage uses human examples and feedback to turn it into a helpful assistant.

## Start from the problem

A model is a large set of adjustable numbers, called **weights**. They start out random, so its output is nonsense. To improve it, you need a way to say "that was wrong, and by this much", a huge number of times.

People could write the rules of language into the program. But language has more exceptions than anyone can list. People could write questions with correct answers. That works, but slowly: at one a minute, a million of them take almost two years without a break, and a million is tiny for this job.

So look for a task where the right answer already exists. Any sentence someone has written is one. Cover the last word of "the cat sat on the mat", and the sentence itself holds the answer. Better still, guessing well demands a lot: you need grammar, some facts, and sometimes arithmetic, as in "two plus three is".

## Follow one learning step

After each guess, the training program calculates the **loss**, one number for how wrong the guess was. The usual formula is minus the natural logarithm of the chance the model gave to the real next **token** (a word or part of a word). A chance near 1 gives a loss near 0. A small chance gives a large loss.

Then, for every weight, it works out which direction would make the loss smaller, and moves the weight a little that way. This is called **gradient descent**.

Here is a toy model that knows three words and adjusts one score per word. The text is "the cat sat on the ...", and the real next word is "mat".

| Steps done | Chance of "mat" | Chance of "floor" | Chance of "moon" | Loss |
|---|---|---|---|---|
| 0 | 0.333 | 0.333 | 0.333 | 1.099 |
| 1 | 0.576 | 0.212 | 0.212 | 0.551 |
| 2 | 0.720 | 0.140 | 0.140 | 0.329 |
| 3 | 0.796 | 0.102 | 0.102 | 0.228 |

These values are calculated, with a step size of 1. The rule for each score is short: subtract the chance the word got, and add 1 if it was the real word.

A real model sees many different texts. Some say "sat on the floor", so "floor" is pushed up too, while "moon" rarely is. The chances settle near how often each word follows in such texts. And because all sentences share the same weights, what is learned from one helps with others.

## From continuing text to answering

This first stage is called **pre-training**. Its result continues text, and that is not the same as helping. Given "What is the capital of France?", it might continue with "What is the capital of Spain?", because lists of quiz questions look like that.

So a second stage follows:

1. **Examples.** The model is trained further on conversations that show good answers.
2. **Feedback.** People compare two answers and pick the better one. Usually a second model learns to predict their choices, and the language model is tuned to score well with it. This is called **reinforcement learning from human feedback**.

Many teams also use automatic checks, such as whether generated code passes its tests.

## What this explains

- **It learns what is usual, not what is true.** A mistake that is common in the text is learned like anything else.
- **It can learn to please.** If raters prefer confident or agreeable answers, tuning pushes towards those.
- **Its knowledge stops.** Text written after training was never seen.

## A common wrong answer

"The model stores the internet and looks things up." It keeps weights, not documents. It can still repeat passages word for word, mostly ones that appeared many times, so private text should not be in the training data.

## Say it in one breath

"The text itself is the teacher: hide the next token, let the model guess it, and compare. The loss says how wrong the guess was, and every weight is adjusted a little to lower it, a huge number of times. That gives a model that continues text, and then example answers and human feedback tune it into a helpful assistant."
