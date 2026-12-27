+++
title = "Why does the same prompt give different answers, and what does temperature change?"
difficulty = "medium"
important = true
tags = ["llm", "sampling", "temperature", "fundamentals"]
author = "santhosh"

[[points]]
say = "The model writes one token at a time: it predicts the next token, adds it to the text and repeats"
words = ["next token|next word|one token at a time|token by token|one word at a time|word by word|one at a time"]

[[points]]
say = "At each step it gives every token in its vocabulary a probability"
words = ["probabilit|likelihood|distribution|chance"]

[[points]]
say = "The next token is picked at random, weighted by those probabilities; this is called sampling"
words = ["sampl|random|weighted"]

[[points]]
say = "Low temperature makes the output focused and predictable; high temperature makes it more varied"
words = ["focus|predictab|sharp|consisten|varied|variety|divers|creativ|flat|surpris"]

[[points]]
say = "Temperature 0 always takes the most likely token, which is repeatable but can still be wrong"
words = ["most likely|most probable|highest probability|highest scor|greedy|top token", "wrong|incorrect|false|not true|mistake|untrue"]

[why]
reason = "People expect a computer to give the same output for the same input, and a language model breaks that expectation on the first day."
satisfies = "It shows the loop that produces every answer: score all the tokens, pick one, add it to the text, repeat."
adds = "The reader can work out the probabilities by hand and choose a temperature for a task instead of guessing one."
importance = "Without it, readers would keep treating temperature 0 as a setting for truth, when it only removes the random pick."
+++

You send one prompt to a large language model twice and get two different answers. A teammate says: "Set the temperature to 0. Then the answer never changes, and it is correct."

How does the model actually produce its text, what does the temperature setting change, and is your teammate right?

<!-- answer -->

**Short answer:** an LLM writes one token at a time. At each step it gives every token in its vocabulary a probability of coming next, picks one at random according to those probabilities, adds it to the text and repeats. **Temperature** controls that random pick: a low temperature almost always takes the most likely token, and a high temperature gives the less likely tokens a bigger chance. Your teammate is half right. Temperature 0 makes the answer mostly repeatable, but it does not make it correct.

## Start from the problem

Suppose you want a program that can continue any text. The obvious way is to store good answers and look them up. That fails at once, because most prompts are sentences nobody has written before.

Next idea: score every possible answer and return the best one. Count them. With a list of only 1,000 words, there are 1,000 × 1,000 = 1 million two-word answers, and a 1 followed by 60 zeros of twenty-word answers. No computer can score them all.

So make the problem smaller. Choose only the **next** small piece, add it to the text, and ask again. Every step is now a choice from one fixed list.

One problem is left. Usually several continuations are good, so the honest result of a step is not one word but a chance for each word. Something still has to choose. Always taking the top one gives the same text each time, and it is often dull. Choosing at random, weighted by the chances, gives variety. Temperature is the control between the two.

## The loop that writes the answer

A **token** is a piece of text: a short word or part of a longer word. The **vocabulary** is the fixed list of all tokens the model knows.

1. Your prompt is cut into tokens.
2. The model, a neural network called a **transformer**, reads all the tokens so far and outputs one score for every token in the vocabulary. A higher score means "more likely to come next". These raw scores are called **logits**.
3. The scores are turned into probabilities that add up to 1. The function that does this is called **softmax**.
4. One token is chosen at random, weighted by its probability. This is called **sampling**.
5. The chosen token is added to the end of the text and the loop returns to step 2. It stops when the model picks a special "end" token or reaches the length limit you set.

Each token is chosen using everything written so far, so one different pick early on can lead to a very different answer. The loop is also why text appears on your screen a few words at a time.

## Work one step by hand

The prompt is "The sky is". Pretend the vocabulary has only four tokens, with made-up scores. Softmax raises *e* (about 2.718) to the power of each score, then divides each result by the total.

| Token | Score | *e* to the power of the score | Probability (divide by 31.193) |
|---|---|---|---|
| blue | 3.0 | 20.086 | 0.644 |
| clear | 2.0 | 7.389 | 0.237 |
| falling | 1.0 | 2.718 | 0.087 |
| green | 0.0 | 1.000 | 0.032 |
| Total | 6.0 | 31.193 | 1.000 |

So "blue" is picked about 64 times in 100, and "green" about 3 times in 100. That random pick is why the same prompt gave you two different answers.

## What temperature changes

Temperature is a number you send with the request. Every score is **divided by the temperature** before softmax runs.

| Token | Temperature 0.5 | Temperature 1.0 | Temperature 2.0 |
|---|---|---|---|
| blue | 0.865 | 0.644 | 0.455 |
| clear | 0.117 | 0.237 | 0.276 |
| falling | 0.016 | 0.087 | 0.167 |
| green | 0.002 | 0.032 | 0.102 |

- **Below 1**, dividing makes the gaps between the scores wider, so the leader pulls further ahead. The output is focused and predictable.
- **Above 1**, dividing makes the gaps smaller, so the probabilities flatten. The output is more varied, and odd choices such as "green" appear more often.
- **At 0**, the division cannot be done, so systems treat it as a special case: always take the token with the highest score. This is called **greedy decoding**.

```python
import math, random

def softmax(scores, temperature):
    scaled = [s / temperature for s in scores]        # temperature divides every score
    exps = [math.exp(s) for s in scaled]              # e to the power of each score
    total = sum(exps)
    return [e / total for e in exps]                  # share of the total: adds up to 1

tokens = ["blue", "clear", "falling", "green"]
scores = [3.0, 2.0, 1.0, 0.0]                         # made-up scores for "The sky is"

random.seed(1)                                        # fixed seed, so a rerun prints the same
for t in (0.5, 1.0, 2.0):
    probs = softmax(scores, t)
    picks = random.choices(tokens, weights=probs, k=1000)   # sample 1,000 next tokens
    print(t, [round(p, 3) for p in probs], picks.count("blue"))

# 0.5 [0.865, 0.117, 0.016, 0.002] 857
# 1.0 [0.644, 0.237, 0.087, 0.032] 673
# 2.0 [0.455, 0.276, 0.167, 0.102] 449
```

```java
import java.util.*;

class Main {
    static double[] softmax(double[] scores, double temperature) {
        double[] share = new double[scores.length];
        double total = 0;
        for (int i = 0; i < scores.length; i++) {
            share[i] = Math.exp(scores[i] / temperature); // temperature divides every score
            total += share[i];
        }
        for (int i = 0; i < share.length; i++) share[i] /= total;   // share of the total: adds up to 1
        return share;
    }

    static int pick(double[] probs, Random random) {      // a likelier token is picked more often
        double point = random.nextDouble();
        for (int i = 0; i < probs.length - 1; i++) {
            point -= probs[i];
            if (point < 0) return i;
        }
        return probs.length - 1;
    }

    public static void main(String[] args) {
        String[] tokens = {"blue", "clear", "falling", "green"};
        double[] scores = {3.0, 2.0, 1.0, 0.0};           // made-up scores for "The sky is"

        Random random = new Random(1);                    // fixed seed, so a rerun prints the same
        for (double t : new double[] {0.5, 1.0, 2.0}) {
            double[] probs = softmax(scores, t);
            int blue = 0;
            for (int i = 0; i < 1000; i++) {              // sample 1,000 next tokens
                if (tokens[pick(probs, random)].equals("blue")) blue++;
            }
            System.out.printf(Locale.ROOT, "%.1f [%.3f, %.3f, %.3f, %.3f] %d%n",
                t, probs[0], probs[1], probs[2], probs[3], blue);
        }
    }
}

// 0.5 [0.865, 0.117, 0.016, 0.002] 866
// 1.0 [0.644, 0.237, 0.087, 0.032] 617
// 2.0 [0.455, 0.276, 0.167, 0.102] 435
```

```rust
fn softmax(scores: &[f64], temperature: f64) -> Vec<f64> {
    let exps: Vec<f64> = scores.iter().map(|s| (s / temperature).exp()).collect();   // temperature divides every score
    let total: f64 = exps.iter().sum();
    exps.iter().map(|e| e / total).collect()              // share of the total: adds up to 1
}

// Rust's standard library has no random numbers, so here is a small generator: 0.0 up to 1.0.
fn next_random(state: &mut u64) -> f64 {
    *state = state.wrapping_mul(6364136223846793005).wrapping_add(1);
    (*state >> 11) as f64 / (1u64 << 53) as f64
}

fn pick(probs: &[f64], state: &mut u64) -> usize {        // a likelier token is picked more often
    let mut point = next_random(state);
    for (i, p) in probs.iter().enumerate() {
        point -= p;
        if point < 0.0 {
            return i;
        }
    }
    probs.len() - 1
}

fn main() {
    let tokens = ["blue", "clear", "falling", "green"];
    let scores = [3.0, 2.0, 1.0, 0.0];                    // made-up scores for "The sky is"

    let mut state = 1;                                    // fixed seed, so a rerun prints the same
    for t in [0.5, 1.0, 2.0] {
        let probs = softmax(&scores, t);
        // sample 1,000 next tokens
        let blue = (0..1000).filter(|_| tokens[pick(&probs, &mut state)] == "blue").count();
        println!("{t:.1} {probs:.3?} {blue}");
    }
}

// 0.5 [0.865, 0.117, 0.016, 0.002] 875
// 1.0 [0.644, 0.237, 0.087, 0.032] 646
// 2.0 [0.455, 0.276, 0.167, 0.102] 452
```

Out of 1,000 samples, the Python version picked "blue" 857 times at temperature 0.5 and only 449 times at 2.0. The other languages use different random generators, so their counts differ a little, but the pattern is the same.

**Which value to use.** Use a low temperature when you want the same result each time: pulling fields out of a document, classifying, writing code. Use a higher one when variety is the goal: brainstorming names, creative writing. Two related settings cut off the unlikely tail before sampling: **top-k** keeps only the *k* most likely tokens, and **top-p** keeps the smallest group of tokens whose probabilities add up to *p*.

## A common wrong answer

"Temperature 0 makes the model correct." It only removes the randomness from the pick. If the most likely token is wrong, you now get the same wrong answer every time.

Even "the answer never changes" is not a full guarantee. A hosted model can still return slightly different text at temperature 0, because the arithmetic can differ a little between machines, or with the other requests being processed at the same moment. Some hosted models do not let you set the temperature at all. If you need exactly the same output again, store it.

## Say it in one breath

"The model predicts the next token: it gives every token in its vocabulary a probability, samples one, adds it to the text and repeats. Temperature rescales those probabilities before sampling: low makes the output focused and predictable, high makes it more varied. At temperature 0 it always takes the most likely token, which is repeatable but can still be wrong."
