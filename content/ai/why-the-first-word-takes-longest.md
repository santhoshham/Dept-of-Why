+++
title = "Why does a chatbot pause before the first word and then write the rest quickly?"
difficulty = "medium"
important = false
tags = ["llm", "performance", "caching", "streaming"]
author = "santhosh"

[[points]]
say = "Before the first word, the model must process the whole prompt"
words = ["whole prompt|entire prompt|all of the prompt|full prompt|read the prompt|reads the prompt|process the prompt|all the input"]

[[points]]
say = "The prompt is known, so its tokens are processed together; the answer comes one token at a time"
words = ["together|parallel|at once|same time", "one token|one by one|one at a time|one after"]

[[points]]
say = "The work done for earlier tokens is kept in a cache, so each new token needs only its own work"
words = ["cache|kept|stored|saves|reuse"]

[[points]]
say = "Prompts that start the same can reuse stored work, so put the fixed text first"
words = ["start|beginning|prefix|first", "same|fixed|unchanged|stable|reuse"]

[[points]]
say = "The price is memory: the cache grows with every token of the conversation"
words = ["memory", "grow|cache|every token|longer|more"]

[why]
reason = "The pause and the fast stream feel like one thing, 'the model is slow', but they have different causes and different cures."
satisfies = "It covers the running cost of a model: where the seconds go between sending a prompt and having the answer."
adds = "You can work out if a slow reply comes from a long prompt or a long answer, and order a prompt so its start is reused."
importance = "Without it, people shorten the answer to cure a slow start, or put a changing date first and lose the cache every time."
+++

You paste a long document into a chatbot and ask a question. For a moment nothing happens. Then the first word appears, and the rest flows quickly.

What was it doing during the pause? And if you wanted a faster reply, what would you change?

<!-- answer -->

**Short answer:** during the pause, the model processes your **whole prompt**. Only then can it choose the first word. It keeps the results of that work, so every later word needs just a small extra step. The length of the prompt decides much of the pause, and the length of the answer decides how long the writing takes.

## Start from the problem

A model writes one **token** (a word or part of a word) at a time, and each choice depends on all the tokens before it. The direct way to do that is: read everything, pick a token, add it, read everything again, pick the next.

Count that for a prompt of 2,000 tokens and an answer of 300. The first step reads 2,000 tokens, the second 2,001, and the last 2,299. Together that is 644,850 tokens of reading, almost all of it repeated.

Is the repetition needed? In a model that writes text, a token only looks at tokens **before** it. So a new token at the end changes nothing about the earlier ones. Their results would come out the same every time.

Then keep them. Process the prompt once, store the results, and process only the new token at each step. Now it is 2,000 + 299 = 2,299 tokens, about 280 times fewer. (The last token is written but never has to be read.)

The two phases you notice, the pause and the stream, come from this.

## What is stored?

For each token, a model calculates lists of numbers that later tokens compare themselves with, called **keys** and **values**. The store is therefore called the **KV cache**. A new token calculates its own lists, looks at the stored ones, and adds its own to the store.

## Why is reading fast and writing slow?

Per token, reading is much **quicker** than writing. All tokens of the prompt are known at the start, so the hardware can work on many of them at the same time. The tokens of the answer are not known: number 51 cannot start before number 50 has been chosen. They have to go one by one.

Here is an example with made-up speeds: 5,000 tokens per second for reading and 50 per second for writing.

| Case | Prompt | Answer | Pause | Writing time | Total |
|---|---|---|---|---|---|
| Normal | 2,000 | 300 | 0.4 s | 6 s | 6.4 s |
| Long document | 50,000 | 300 | 10 s | 6 s | 16 s |
| Short answer | 2,000 | 50 | 0.4 s | 1 s | 1.4 s |

So first ask which part is slow. A long pause calls for a shorter prompt. A long stream calls for a shorter answer.

Showing each word when it is ready is called **streaming**. It does not make the total shorter, but after 0.4 seconds the user has something to read, instead of after 6.4.

## Can the pause be skipped?

Partly. A chat sends the same instructions and the same earlier messages again with every request. If the service keeps the stored results, it can continue from there. This is called **prompt caching** or prefix caching.

It works only for an identical **beginning**. The results for a token depend on everything before it, so one changed token makes the results of all later tokens unusable. Order matters:

```text
good:  [fixed instructions] [document] [today's question]
bad:   [current time] [fixed instructions] [document] [question]
```

In the good order, only the question is new. In the bad order, the time changes on every request, and everything after it is processed again. With the speeds above, reusing 1,800 of 2,000 tokens cuts the reading from 0.4 to 0.04 seconds.

## What it costs

- **Memory.** The cache grows with every token, and each user's conversation needs its own. This limits how many conversations one machine can serve at once.
- **It does not live forever.** Services drop stored results after some time, so the next request pays the full pause again.

The pause can have other causes too. Your request may wait in a queue. A search may run before the model starts. And some models first write reasoning that you are not shown, so the hidden part feels like a pause although it is writing.

## A common wrong answer

"It thinks of the whole answer during the pause and then types it out." The answer does not exist yet. When the first word appears, only that word has been chosen.

## Say it in one breath

"Before the first word, the model has to process the whole prompt. The prompt is known, so its tokens are processed in parallel, but the answer comes one token at a time. The work for earlier tokens is kept in a cache, so each new token is a small step, and the price is memory. Prompts with the same beginning can reuse it, so fixed text goes first."
