+++
title = "Nobody told the AI to be unfair, and it never saw the applicants' gender. So why can it still be biased?"
difficulty = "medium"
important = false
tags = ["bias", "fairness", "training", "evaluation"]
author = "santhosh"

[[points]]
say = "The model learns to repeat past decisions, including the unfair ones"
words = ["past|history|historical|old decision|previous|earlier decision", "learn|repeat|copy|copies|train"]

[[points]]
say = "Removing the sensitive column is not enough, because other data stands in for it: a proxy"
words = ["proxy|proxies|stands in|stand in|correlat|linked to|postcode|gives it away"]

[[points]]
say = "A fixed cut-off can turn a small difference in the data into a large one"
words = ["cut off|threshold|amplif|larger|bigger|worse"]

[[points]]
say = "Check by comparing the results for each group, not one overall accuracy"
words = ["each group|per group|by group|between groups|groups", "compare|measure|check|rate|separate"]

[[points]]
say = "There are several definitions of fair that can conflict, so people must choose and stay responsible"
words = ["definition|meaning of fair|kinds of fair|conflict|trade", "people|person|human|choose|decide"]

[why]
reason = "People call software neutral because it has no opinions, but a model gets its behaviour from decisions made by people."
satisfies = "It covers harm that no error message shows: a system that works as built and still treats people unequally."
adds = "You can find where unfairness enters a system, and check it with a comparison that anyone can calculate."
importance = "Without it, deleting one column would look like a solution, and a good overall score would hide who pays for the errors."
+++

A company trains a model on ten years of its hiring decisions, to choose whom to call for an interview. To be careful, it removes gender from the data. The model still calls far more men than equally good women.

Nobody wrote a rule like that. Where did it come from, and how would you notice it?

<!-- answer -->

**Short answer:** the model was asked to repeat past decisions, and the past decisions were not fair. Removing one column does not help much, because other data can stand in for it. The model then finds the pattern and may even make it stronger. You notice it only if you compare the results **for each group**. One overall score hides it.

## Start from the problem

Choosing among thousands of applications by hand is slow, and people judge differently before and after lunch. So use a machine, which applies the same rule to everyone.

But which rule? Writing "a good employee is..." as a program is very hard. So instead you give the machine examples and let it find the rule. Now you need examples with the right answer attached. Nobody has a list of "people who would have been good". What the company does have is a list of **people who were called**.

That small exchange is the source of the trouble. You wanted "who is good?" and trained on "whom did we choose before?". If earlier managers overlooked good women, the data records that as the correct answer. A model that copies it perfectly is unfair **and** scores well.

## Follow the numbers

These numbers are made up. There are 200 applicants, 100 men and 100 women, and **all are equally qualified**. In the past, 60% of such men were called and 30% of such women.

Gender is removed, but the data still says which sports club people belong to. 80 of the men and 20 of the women are in club North. The others are in club South.

| Club | Men | Women | Called in the past | Rate the model learns |
|---|---|---|---|---|
| North | 80 | 20 | 80 × 0.6 + 20 × 0.3 = 54 | 54 of 100 = 54% |
| South | 20 | 80 | 20 × 0.6 + 80 × 0.3 = 36 | 36 of 100 = 36% |

The club says nothing about how well someone works. But it does predict past decisions, so the model uses it. A feature that stands in for a hidden one is called a **proxy**. Postcodes, first names, schools and gaps in a career often work this way.

Now the model must decide, so the company sets a cut-off: call everyone with a rate of at least 50%. That means everyone in North and nobody in South.

| Group | Called in the past | Called by the model |
|---|---|---|
| Men | 60% | 80% |
| Women | 30% | 20% |

The gap grew from 30 to 60 percentage points. The cut-off turned "a bit more likely" into "always" and "never".

## Other ways it gets in

- **Too few examples.** If one group is rare in the data, the model makes more mistakes for it, for example with less common accents or languages.
- **Feedback.** The model's choices become next year's data. People it never picks can never prove it wrong.
- **Language.** A language model learns from text written by people, with the habits in it. If "nurse" mostly appears near "she", the model tends to continue that way.

## How do you check?

1. **Compare groups.** Calculate the results for each one: how many qualified people were called, and how many were wrongly refused. You need to know the groups to do this, so deleting gender everywhere also removes your ability to check. Keep it apart, for testing only.
2. **Change one thing.** Send the same application twice with only the name changed. A different result needs an explanation. This also works for a chatbot whose inside you cannot see.
3. **Question the target.** Ask what the training answers really record. This is often where the best repair is: a different target helps more than a cleverer model.

## What it cannot give you

"Fair" has more than one meaning. You can ask for equal call rates, or for equal chances among qualified people. When the groups differ in the data, you usually cannot have every kind at once. That is a choice about values, and arithmetic cannot make it. People must choose, write down why, and give applicants a way to ask for a human review.

Fixing the numbers for one group can also hide a problem in a smaller one, such as older women. So check combinations too.

## A common wrong answer

"The data is only facts, so the result is objective." The data holds true facts about **decisions**. That someone was refused is a fact. That they deserved it is not in the table.

## Say it in one breath

"The model learns to repeat past decisions, so it copies the unfair ones too. Removing the sensitive column is not enough, because a proxy such as a postcode stands in for it, and a cut-off can make the gap larger. I would compare the results for each group instead of one overall score. And since definitions of fair can conflict, people have to choose one and stay responsible."
