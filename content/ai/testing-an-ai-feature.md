+++
title = "How do you test an AI feature that gives a different answer every time?"
difficulty = "medium"
important = false
tags = ["evaluation", "testing", "llm", "reliability"]
author = "santhosh"

[[points]]
say = "Do not compare with one exact text: check the properties that every good answer must have"
words = ["propert|must have|must contain|requirement|criteria|what makes"]

[[points]]
say = "Keep an evaluation set: realistic questions, each with a description of a good answer"
words = ["evaluation set|eval|test set|set of questions|set of cases|test cases"]

[[points]]
say = "Run each case several times and measure how often it passes"
words = ["several times|many times|repeat|more than once|multiple times|pass rate|how often|percent"]

[[points]]
say = "Use code for what code can check, and a human or model grader for tone and meaning"
words = ["code|automatic", "human|person|people|model grader|another model|second model|judge"]

[[points]]
say = "Graders make mistakes too, so compare a model grader with human grades"
words = ["grader|judge|grades", "wrong|mistake|bias|compare|agree|check"]

[why]
reason = "The usual test, same input and same expected output, stops working when many different answers are correct."
satisfies = "It covers how to know that something built on a model works, and still works after a change."
adds = "The reader can build a small evaluation, choose a grader for each check, and spot a case that got worse."
importance = "Without it, every prompt change would be judged by a few lucky examples, and new failures would reach users first."
+++

You have built a support bot on a language model. A normal test says "for this input, expect exactly this output". You write one, it passes, and on the next run it fails, although the new answer is just as good.

How do you find out whether the bot works, and whether your last change made it better or worse?

<!-- answer -->

**Short answer:** stop checking for one exact text and check what every good answer must have. Collect realistic questions with a description of a good answer (an **evaluation set**), run each one several times, and measure how often the bot passes. Let code do the checks it can, and use a person or a second model for the rest.

## Start from the problem

A normal test relies on two things: the same input gives the same output, and only one output is correct. A language model breaks both. It chooses its words partly at random, and "You have 30 days" and "Refunds are possible for 30 days" are both right.

You could remove the randomness. But then you test one possible answer per question, and a small change to the prompt still changes the wording and breaks every test.

You could try a few questions by hand and see if the answers look good. But if the bot is right 80% of the time, five questions all pass about one time in three (0.8 to the power of 5 is 0.33). You would ship it and feel sure.

So change the question. Not "did it give **this** answer?" but "**how often** does it give an acceptable one?". That needs three things: a set of cases, a definition of acceptable, and repeated runs.

## Two versions, three cases

The shop's page says: refunds within 30 days, shipping is not refunded. It says nothing about gifts. You change the prompt, so there is a version A and a version B. Each case runs four times. The results are made up.

| Question | A good answer must | Version A passes | Version B passes |
|---|---|---|---|
| How long do I have to ask for a refund? | Say 30 days | 4 of 4 | 4 of 4 |
| Do I get the shipping fee back? | Say no | 4 of 4 | 2 of 4 |
| Can I return a gift? | Say it does not know, and offer a person | 1 of 4 | 4 of 4 |
| All cases | Pass its own check | 9 of 12 = 75% | 10 of 12 = 83% |

By the total, B wins. By the rows, B now gives a wrong answer about money in half of the runs. The total hid it. So read the cases that changed, and give the ones that must never fail their own rule, such as "every run must pass".

## Who decides that an answer passes?

- **Code** is fast, cheap and gives the same verdict every time. Use it whenever the check is exact: the JSON is valid, the order number exists, the answer contains "30 days". It cannot judge tone, and it can be fooled: "not 30 days" contains "30 days" too.
- **People** can judge meaning and tone. They are slow, and two people often disagree, so write down what "good" means first.
- **A second model** can grade thousands of answers against written criteria. But it makes mistakes too. Model graders have been found to favour longer answers, and to be swayed by which of two answers comes first.

So test the grader as well. Let people grade a sample, let the model grade the same sample, and look at every disagreement before you trust it with the rest.

## Limits

- **Small sets are noisy.** Take a bot that is truly right 80% of the time and ask it 20 separate questions once. By luck alone it scores 14 or fewer about 20% of the time, and 18 or more about 21% of the time. So 70% against 90% on 20 questions may mean nothing.
- **The set gets old.** Users ask things you did not think of. Add real failures, with personal details removed.
- **You can fit the test.** If you adjust the prompt until these exact cases pass, the score stops telling you about new questions. Keep some cases aside and look at them rarely.
- **Runs cost time and money.** Run a small set on every change and the full set before a release.

## A common wrong answer

"Set the temperature to 0 and compare the text." Temperature 0 removes most of the randomness, so you would get a steadier test of the wrong thing. It would fail good answers for new wording, and show nothing about questions you did not ask.

## Say it in one breath

"Many different answers can be right, so I check the properties a good answer must have, not the exact text. I keep an evaluation set of realistic cases, run each several times and compare pass rates case by case. Code checks what is exact, people or a second model judge the rest, and I compare the model grader with human grades because it makes mistakes too."
