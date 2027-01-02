+++
title = "Why can a chatbot write a good essay but fail to count letters or multiply, until it writes out the steps?"
difficulty = "medium"
important = false
tags = ["llm", "tokens", "reasoning", "tool-calling"]
author = "santhosh"

[[points]]
say = "The model sees tokens, numbers that stand for pieces of text, so the letters are not visible to it"
words = ["token|pieces|chunk", "letter|spell"]

[[points]]
say = "It does a fixed amount of work for each token, so a long calculation does not fit into one step"
words = ["fixed amount|same amount|limited work|limited amount|fixed work|one step|single step|no time"]

[[points]]
say = "Steps it has written down become input, so later tokens can build on them"
words = ["written|writes|writing|write down|intermediate", "input|build on|reread|read again|use them|continue from"]

[[points]]
say = "Exact work belongs in a tool such as a calculator or a small program"
words = ["tool|calculator|program|run code|python|code"]

[[points]]
say = "Extra steps cost time and money, and they cannot add a fact the model does not have"
words = ["cost|slow|waste|time|expensive", "fact|knowledge|does not know|simple|easy|missing"]

[why]
reason = "Failing at a child's task while writing like an expert looks absurd, so people conclude that the model is either stupid or broken."
satisfies = "It covers which tasks do not fit the way a model reads and works, however well it was trained."
adds = "You can tell in advance which requests need written steps, which need a tool, and which need neither."
importance = "Without it, readers would trust a fluent wrong sum, or pay for long thinking on questions that do not need it."
+++

A chatbot writes you a clear essay in seconds. Then you ask how many times the letter r appears in "raspberry", or what 47 × 86 is, and it confidently gives a wrong number. You ask it to work step by step, and now it is right.

Why are these small tasks hard for it, and why does writing the steps help?

<!-- answer -->

**Short answer:** there are two separate reasons. The model reads **tokens**, pieces of text turned into numbers, so it does not see the letters. And it does a **fixed amount of work** for each token it writes, so a calculation with many steps does not fit into one answer token. Written steps help because each one becomes input for the next. For exact results, a tool such as a calculator is better still.

## Start from the problem

We expect a computer to be good at counting. An ordinary program is, because a person wrote a procedure for it: go through the letters, add one for each r.

A language model has no such procedure. It learned one thing: to predict the next token of a text. For an essay, this fits well. Many next words are acceptable, and a slightly different one does no harm.

Counting and multiplying are different. Only one answer is right, a near miss is worthless, and the result depends on every detail. You could hope that more training solves it. That helps with sums that appear often, but there are 8,100 different pairs of two-digit numbers, and 81 million pairs of four-digit numbers. Nobody can learn them all by heart.

So look at what the model has when it must answer.

## Reason 1: the letters are hidden

Before the model reads "raspberry", a program cuts it into pieces and replaces each with a number. With a made-up vocabulary:

```text
you see:          r a s p b e r r y
the model gets:   [rasp] [berry]   ->   5021  884
```

Nothing in 5021 says that it contains one r. The model may still know, because texts about spelling were in its training data. But it has to **remember** the letters. It cannot look at them. Rare names and long words are harder.

If it first writes "r, a, s, p, b, e, r, r, y", the letters usually become separate tokens. Now they are visible, and counting to 3 is easier.

## Reason 2: the work per token is fixed

A model passes its input through a fixed number of layers and then outputs the next token. A hard question gets no extra layers.

Now look at multiplication. An answer is written from left to right, so the first digit comes first. But that digit depends on everything:

| Sum | Result | First digit |
|---|---|---|
| 47 × 85 | 3995 | 3 |
| 47 × 86 | 4042 | 4 |

Changing the **last** digit of the question changed the **first** digit of the answer. To write that 4 straight away, the model would need the whole calculation finished inside one step.

With written steps, each token has a small job:

| Step the model writes | What it needs |
|---|---|
| 47 × 80 = 3760 | 47 × 8 and a zero |
| 47 × 6 = 282 | One short product |
| 3760 + 282 = 4042 | The two lines above |

The model reads its own output again as input, so the text works like paper for notes. This is called **chain of thought**. Many models are now trained to write such steps before they answer. They are often called reasoning models.

## When is thinking first a waste?

Every step is made of tokens, which you wait for and usually pay for.

- **It helps** when one step depends on another: maths, planning, finding a bug, comparing several conditions.
- **It adds little** when the answer is one easy step, such as translating a word or changing the tone of an email.
- **It cannot help** when a fact is missing. Thinking for a long time about your company's holiday rules does not reveal them.

Steps can also be wrong, and then the mistake is carried forward. And the text of the steps is not a reliable report of what happened inside the model.

## The better fix for exact work

Let the model do what it is good at: understanding the question. Then let ordinary code do the counting. The model writes `"raspberry".count("r")`, or asks for a calculator, and the application runs it and returns `3`. The result does not depend on a prediction. Only the request does, so check that the right numbers were passed.

## A common wrong answer

"It got the sum wrong, so it understands nothing" or "it writes so well, so the sum must be right". Both judge one skill by another. Good language is no evidence for exact arithmetic, in either direction.

## Say it in one breath

"The model reads tokens, not letters, so it has to remember the spelling instead of looking at it. It also does a fixed amount of work per token, so a long calculation does not fit into one step. When it writes the steps down, each one becomes input for the next. That costs time and cannot add a missing fact, and for exact results I would give it a tool such as a calculator."
