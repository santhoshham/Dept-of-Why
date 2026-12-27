+++
title = "How does a language model work out what \"it\" refers to in a sentence?"
difficulty = "hard"
important = true
tags = ["attention", "transformer", "llm", "fundamentals"]
author = "santhosh"

[[points]]
say = "Older models read word by word and kept everything in one fixed-size summary, so early words faded"
words = ["summary|fixed size|one note|fade|fading|recurrent|rnn|squeeze"]

[[points]]
say = "Attention lets each token look directly at the other tokens it can see"
words = ["attention", "direct|look back|looks back|looks at|look at"]

[[points]]
say = "Each token has a query, what it looks for, that is compared with the keys of the others"
words = ["query|looking for|looks for", "key|match|compare|score"]

[[points]]
say = "Softmax turns the scores into weights, and the token takes in a weighted mix of the others"
words = ["weight|softmax|share|mix|blend"]

[[points]]
say = "Comparing every token with every other is costly: twice the text means about four times the pairs"
words = ["pair|quadratic|four times|every other|n squared|square"]

[why]
reason = "A word like 'it' means nothing alone, so a model must have some way to connect words that are far apart."
satisfies = "It opens the one step the topic otherwise takes for granted: how a model uses the text before each token."
adds = "The reader can calculate which word 'it' takes its meaning from, and see the result flip when one verb changes."
importance = "Without it, reading the context would stay a magic step, and the cost of long texts would have no explanation."
+++

Read these two sentences:

- "Sam poured the soup into the bowl and ate it."
- "Sam poured the soup into the bowl and washed it."

You know at once that the first "it" is the soup and the second is the bowl. Only one word changed. How can a model that only does arithmetic get this right?

<!-- answer -->

**Short answer:** through a step called **attention**. Each word compares itself with the words before it, gives each one a score for how relevant it is, and takes in a mix of them, with the most relevant counting most. After this step, the numbers that stand for "it" contain mostly "soup" in the first sentence and mostly "bowl" in the second.

## Start from the problem

A model first turns each **token** (a word or part of a word) into a list of numbers. But "it" gets the same list in both sentences, so its meaning must come from the other words.

A fixed rule such as "take the nearest noun" gives "bowl" both times. Rules written by hand break on the next sentence.

Earlier models, called **recurrent networks**, read one word at a time and kept a running summary in a list of fixed size. Think of retelling a book on one small card: with every page, older details get squeezed out. A word from far back was often lost by the time it was needed. And word 500 could not be processed before word 499, so training could not use hardware that does many calculations at once.

So keep every word, not only a summary. When a word needs information, let it **look directly** at all the words it can see. Then only one question is left: which of them matter?

## Three lists for each token

The model answers that by matching. From each token it calculates three lists of numbers:

- a **query**: what am I looking for?
- a **key**: what do I offer?
- a **value**: what do I pass on if I am chosen?

Multiply a query and a key position by position and add the results. This is the **dot product**. A large result means a good match. A function called **softmax** then turns the scores into **weights**, shares that add up to 1.

## Work it out for "it"

The numbers are made up, and each position has a meaning we can read: [is a thing, can be eaten, can be washed]. In a real model the lists are much longer, are learned in training, and rarely have a clear meaning.

The model works in **layers**, one after another. Say an earlier layer has already mixed the verb into "it". After "ate", its query is [1, 3, 0]: a thing, and above all something to eat. After "washed", it is [1, 0, 3]. To keep the table small, only three of the words are shown.

| Token | Key | Score after "ate" | Weight after "ate" | Score after "washed" | Weight after "washed" |
|---|---|---|---|---|---|
| Sam | [0, 0, 0] | 0 | 0.017 | 0 | 0.017 |
| soup | [1, 1, 0] | 1×1 + 3×1 + 0×0 = 4 | 0.936 | 1×1 + 0×1 + 3×0 = 1 | 0.047 |
| bowl | [1, 0, 1] | 1×1 + 3×0 + 0×1 = 1 | 0.047 | 1×1 + 0×0 + 3×1 = 4 | 0.936 |

The new list for "it" is 0.936 of the soup's value, 0.047 of the bowl's and 0.017 of Sam's, added to what "it" already held. Change the verb and the weights swap. No rule about pronouns was written anywhere.

Real models do this many times side by side, so one token can follow several kinds of connection at once. Each of these is called an **attention head**. The scores are also scaled down a little before softmax, which is left out here.

## What it costs

- **Work grows fast.** Comparing every token with every other makes about 1 million pairs for 1,000 tokens, and about 4 million for 2,000. That is the standard design; some newer ones skip part of the comparisons to save work.
- **Order must be added.** The matching itself ignores position, so "dog bites man" and "man bites dog" would look alike. Models add information about each token's position.
- **Text generators look only backwards.** In a model that writes text, a token can see earlier tokens, not later ones, because those are not written yet. That halves the pairs, but twice the text still means four times the work.
- **It can be wrong.** If the sentence is unclear, or the pattern is rare, the weights can favour the wrong word.

## A common wrong answer

"The attention weights show the model's reasoning." They show where one head took information from, in one layer. The answer comes from many heads and layers together, so one neat table is not an explanation.

## Say it in one breath

"Older models squeezed everything they had read into one fixed-size summary, so early words faded. With attention, each token looks directly at the others: its query is compared with their keys, softmax turns the scores into weights, and it takes in a weighted mix of their values. The price is that every token is compared with every other, so twice the text means about four times the pairs."
