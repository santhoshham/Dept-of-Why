+++
title = "Prompting, RAG or fine-tuning: which one fixes a bad answer?"
difficulty = "medium"
important = false
tags = ["llm", "prompting", "rag", "fine-tuning"]
author = "santhosh"

[[points]]
say = "Start with the prompt: it is the cheapest and fastest thing to change"
words = ["start|first|begin|cheapest|simplest|fastest|quickest"]

[[points]]
say = "RAG fixes missing knowledge: private or fresh information is searched for and added to the prompt"
words = ["knowledge|facts|information"]

[[points]]
say = "Fine-tuning fixes behaviour, such as tone or one narrow task done consistently"
words = ["behaviour|behavior|tone|style|format|consisten|narrow task"]

[[points]]
say = "Fine-tuning trains the model further on your examples, which changes its weights"
words = ["train|weights|examples"]

[[points]]
say = "Decide with an evaluation set: test questions with known good answers, run again after every change"
words = ["eval|test set|test questions|test cases|measure|benchmark"]

[why]
reason = "Teams argue about these three as if they were rivals, but each one repairs a different fault."
satisfies = "It covers the build decision: which part of the system to change when the answers are not good enough."
adds = "The reader can sort failed answers into missing knowledge or wrong behaviour, and pick the cheapest fix for each."
importance = "Without it, a reader who knows each technique could still spend weeks training a model that only lacked one document."
+++

You are building a support assistant on top of a large language model, and its answers are not good enough yet. One teammate wants to rewrite the prompt. A second wants to add RAG. A third wants to fine-tune the model.

What does each option actually change, and how do you decide which one to use?

<!-- answer -->

**Short answer:** start with the prompt, because it is the cheapest thing to change. If the model is missing knowledge, add RAG, which puts the right documents into the prompt. If the model has the knowledge but behaves wrongly, and a better prompt cannot fix it, fine-tune. Decide with an evaluation set, not by opinion, and remember that the three can be combined.

## Start from the problem

"The answers are bad" does not tell you what to change. So ask what an answer is made from. A language model has only two inputs: the **text you send** and its **weights**, the numbers inside it that training sets. Every fix must change one of them.

The text has two parts, so there are three things you can change:

- the instructions in the text: **prompting**;
- the information in the text: **RAG** (retrieval-augmented generation), which searches your documents for each question and adds the passages it finds;
- the weights: **fine-tuning**, which trains the model further on your own examples.

It is tempting to choose the most powerful one, and changing the model itself sounds most powerful. But each one repairs a different kind of fault. Perfect instructions cannot supply a fact the model never saw, and more facts do not fix a rude tone. So first find out which part is at fault, then try the cheapest repair for it.

## What each one can and cannot fix

| Option | What it changes | What it fixes | What it does not fix | Effort |
|---|---|---|---|---|
| Prompting | The instructions and examples sent with each request | An unclear task, the wrong tone or format, skipped steps | Knowledge the model does not have | Minutes to try, nothing new to run |
| RAG | The information in the prompt | Knowledge that is missing, private or out of date, and answers that must show their source | Wrong behaviour | A search pipeline to build and keep up to date |
| Fine-tuning | The weights of the model | Behaviour that must be consistent: a house style, one narrow task done the same way thousands of times | Facts that change, because they cannot be updated or cited easily | A set of good examples (often hundreds or more), training runs, and the same work again when the base model is replaced |

## The question that decides: knowledge or behaviour?

Look at the answers that failed and ask what kind of failure each one is.

- **A knowledge gap:** the model does not have the information. Put it in the prompt. If there is too much to send every time, use RAG.
- **A behaviour gap:** the model has the information but acts wrongly. Improve the prompt. If that is still not reliable, fine-tune.

For one kind of behaviour there is a cheaper step in between. If you need an exact format such as JSON, many model services can force the output to follow it, and your code can check it. Try that before training anything.

```text
Answers are not good enough
        |
        v
Improve the prompt (clear instructions, a few examples)     <- always first
        |
        v
Still failing? Read the failures.
        |
        +-- facts are missing or out of date --------------> add RAG
        |
        +-- facts are right, behaviour is unreliable ------> fine-tune
        |
        +-- both ------------------------------------------> RAG and fine-tuning together
```

## One assistant, three failures

First, build an **evaluation set**: real customer questions, each with the answer you expect. A few dozen are enough to start. Run the assistant on all of them and sort the failures.

| Failure seen in the evaluation set | Kind of gap | Fix chosen | Why this fix |
|---|---|---|---|
| Replies are five paragraphs long and stiff | Behaviour | Prompting: add "reply in at most three sentences, in a friendly tone" and two example replies | One instruction is enough, and there is nothing to build |
| It states a return period that is not the shop's policy | Knowledge | RAG over the policy pages | The policy is private and gets revised. Indexing a page again is quick. Training again is not |
| Tickets that fit two labels are sorted differently from how the support team sorts them, even with the rules and ten examples in the prompt | Behaviour | Fine-tune a small model on a few thousand tickets the team has labelled | The team's judgement is hard to write as rules but easy to show in examples. The task is narrow, and the prompt becomes much shorter |

After each fix, run the same evaluation set again. It shows whether the fix helped, whether it broke something that used to work, and whether you need the next, more expensive step at all.

## Common mistakes

- **Fine-tuning to teach facts.** "Train it on our documents" sounds natural, but it is the wrong tool. A fine-tuned model usually picks up the *style* of the documents more reliably than their exact facts. It cannot point to where a fact came from. And when a fact changes, you have to train again. Use RAG for facts.
- **Changing things with no evaluation set.** Without one, you cannot tell an improvement from a lucky example.

## Say it in one breath

"I start with the prompt, because it is the cheapest to change. If the model is missing knowledge, such as private or fresh information, I add RAG; if it has the knowledge but the behaviour is wrong, such as tone or judgement on a narrow task, and the prompt cannot fix it, I fine-tune, which trains the model further on examples. I decide with an evaluation set, not by guessing."
