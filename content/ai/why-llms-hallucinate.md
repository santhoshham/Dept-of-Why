+++
title = "Why do LLMs state false things so confidently, and how do you reduce it?"
difficulty = "medium"
important = true
tags = ["llm", "hallucination", "rag", "reliability"]
author = "santhosh"

[[points]]
say = "The model is trained to produce likely text, not to check facts"
words = ["likely|plausible|probable|predict|fluent"]

[[points]]
say = "Ground it: put the real source text in the prompt and tell the model to answer only from that"
words = ["ground|rag|retriev|source|document"]

[[points]]
say = "Allow the model to say it does not know, so it does not fill a gap with a guess"
words = ["not know|don t know|not sure|unsure|uncertain|abstain|no answer"]

[[points]]
say = "Verify the output in code, for example check that each quote or citation really exists in the source"
words = ["verif|check|validat|quote|citation|cite"]

[[points]]
say = "It cannot be removed completely, so answers that matter still get a human review"
words = ["eliminat|completely|entirely|fully|zero|human|review"]

[why]
reason = "A confident false answer is the failure that hurts users most, and it looks exactly like a correct one."
satisfies = "It covers when not to trust a model, and derives that from how the text is produced."
adds = "The reader can add checks that catch an invented claim, such as testing every quote against the source."
importance = "Without it, readers would treat false answers as a rare bug and ship features with nothing in place to catch them."
+++

Your support chatbot tells a customer, in perfect English, that refunds arrive within 5 business days. Your refund page says nothing of the kind.

Why does a large language model invent things like this, and what would you do to make it happen less often?

<!-- answer -->

**Short answer:** a large language model (LLM) is trained to write text that is *likely*, not text that has been checked. When it lacks a fact, it still produces a fluent sentence that fits the pattern, and that sentence can be false. This is called a **hallucination**. You reduce it by giving the model the real source text, allowing it to say "I do not know", and verifying its output in code. You cannot remove it completely.

## Start from the problem

Ask a database for the refund time and there are two results: the row is there, or it is not. "Not found" is built in. We expect a chatbot to work the same way.

It cannot. A database can only return what somebody stored, and a language model must handle sentences nobody has written before. So it does not look anything up. It learns which words usually follow which, and writes the answer one **token** (a word or part of a word) at a time. After "Refunds arrive within", the words "5 business days" are likely, because refund pages often say that. Your page was never consulted, and no step reports "not found".

Would training only on true text solve it? No. From "Asha was born in Pune" and "Ravi was born in Delhi", a model learns the pattern "a person was born in a city". Asked about Meera, it can fill in a city. The pattern is right and the fact is invented. The skill that lets it write new sentences also lets it write false ones.

## Why it sounds so sure

- **Likely is not the same as true.** Common true statements are likely, which is why models are often right. Later training steps reward better answers, which helps, but they cannot check every fact. If a confident guess scores better than "I do not know", they can even teach guessing.
- **Its knowledge is blurred, not stored.** There is no table of facts inside the model. What it learned is spread across its **weights**, the numbers that training sets. Common facts come back reliably. Rare, recent or private details come back blurred, or were never there.
- **It always produces something.** The model says "I do not know" only when those words are the likely continuation, and it is not reliably aware of the gaps in its own knowledge.
- **The prompt can push it.** A question that assumes an answer exists ("which clause covers refunds?") invites the model to supply one.

## How to reduce it

1. **Ground the answer.** Put the real text in the prompt, pasted in or fetched by search (this is RAG, retrieval-augmented generation), and tell the model to answer only from it.
2. **Allow "I do not know".** Say in the instructions what to do when the sources do not contain the answer. Without this, the model tends to fill the gap.
3. **Verify in code.** Ask for the exact quote behind every claim, then check the quotes yourself. For structured output, validate it: the ID exists, the date is real, the numbers add up.
4. **Use tools for exact work.** Let ordinary code do arithmetic, database lookups and anything that needs today's data, and hand the result to the model.
5. **Measure.** Keep a set of test questions with known answers and run it after every change.
6. **Keep a human in the loop** where a wrong answer is expensive, such as medical, legal or money decisions.

## Catch the invented claim

The chatbot is given the refund page and told to return each claim with its supporting quote. Your code then checks every quote against the page. The `claims` list below is an example of what a model might return.

```python
source = (
    "Refunds are available within 30 days of purchase. "
    "Shipping fees are not refunded."
)

# What the model returned: each claim with the quote it says supports it.
claims = [
    {"claim": "You can get a refund for 30 days.",
     "quote": "Refunds are available within 30 days of purchase."},
    {"claim": "The money arrives in 5 business days.",
     "quote": "Refunds are processed within 5 business days."},
]

for c in claims:
    supported = c["quote"] in source          # is the quote really in the document?
    print("KEEP" if supported else "DROP", "-", c["claim"])

# KEEP - You can get a refund for 30 days.
# DROP - The money arrives in 5 business days.
```

```java
import java.util.List;

class Main {
    record Claim(String claim, String quote) {}

    public static void main(String[] args) {
        String source = "Refunds are available within 30 days of purchase. "
            + "Shipping fees are not refunded.";

        // What the model returned: each claim with the quote it says supports it.
        List<Claim> claims = List.of(
            new Claim("You can get a refund for 30 days.",
                "Refunds are available within 30 days of purchase."),
            new Claim("The money arrives in 5 business days.",
                "Refunds are processed within 5 business days."));

        for (Claim c : claims) {
            boolean supported = source.contains(c.quote());   // is the quote really in the document?
            System.out.println((supported ? "KEEP" : "DROP") + " - " + c.claim());
        }
    }
}

// KEEP - You can get a refund for 30 days.
// DROP - The money arrives in 5 business days.
```

```rust
struct Claim { claim: &'static str, quote: &'static str }

fn main() {
    let source = "Refunds are available within 30 days of purchase. Shipping fees are not refunded.";

    // What the model returned: each claim with the quote it says supports it.
    let claims = [
        Claim { claim: "You can get a refund for 30 days.",
                quote: "Refunds are available within 30 days of purchase." },
        Claim { claim: "The money arrives in 5 business days.",
                quote: "Refunds are processed within 5 business days." },
    ];

    for c in &claims {
        let supported = source.contains(c.quote);         // is the quote really in the document?
        println!("{} - {}", if supported { "KEEP" } else { "DROP" }, c.claim);
    }
}

// KEEP - You can get a refund for 30 days.
// DROP - The money arrives in 5 business days.
```

| Claim | Quote the model gave | Found in the source? | Result |
|---|---|---|---|
| You can get a refund for 30 days | "Refunds are available within 30 days of purchase." | Yes | Shown to the customer |
| The money arrives in 5 business days | "Refunds are processed within 5 business days." | No, the model invented the quote | Dropped |

The second claim never reaches the customer. This check is simple and has a limit: it proves that a quote exists, not that the claim really follows from it. It still catches the most damaging kind of error, a source that was made up.

## Common wrong answers

- **"Set the temperature to 0."** Temperature controls how much randomness is used when the next token is picked. At 0 the answers become consistent, so you get the same wrong answer every time.
- **"Add 'do not hallucinate' to the prompt."** The model does not reliably know which of its statements are invented, so it cannot simply stop.
- **"Ask it: are you sure?"** It may defend a wrong answer, or give up a right one. That is not a check.

Each step above lowers the rate of hallucination. None brings it to zero. Design the system so that a wrong answer is caught, or is cheap when it gets through.

## Say it in one breath

"An LLM is trained to predict likely text, not to check facts, so when it lacks the information it still writes something plausible. I would ground it by putting the real source in the prompt, allow it to say it does not know, and verify its quotes or citations in code. That reduces hallucination but cannot eliminate it, so high-stakes answers still get a human review."
