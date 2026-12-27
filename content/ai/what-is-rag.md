+++
title = "How does RAG let a model answer from documents it never saw in training?"
difficulty = "medium"
important = true
tags = ["rag", "llm", "embeddings", "vector-search"]
author = "santhosh"

[[points]]
say = "RAG first retrieves the text that is relevant to the question, then the model writes the answer"
words = ["retriev|search|fetch|look up|looks up|looked up"]

[[points]]
say = "The retrieved text is put into the prompt, next to the question"
words = ["prompt|context|paste|insert|added to|put into|puts them into"]

[[points]]
say = "Documents are split into chunks and embedded ahead of time"
words = ["chunk|split|passage|pieces", "embed|vector|index"]

[[points]]
say = "The model is not retrained: when a document is updated, you only index it again"
words = ["train|retrain|re train|weights|fine tun"]

[[points]]
say = "Use it when the knowledge is private, changes often or is too big for the prompt"
words = ["private|change|fresh|up to date|out of date|current|recent|too large|too big|too long"]

[[points]]
say = "The answer can cite its sources, and it is only as good as the chunks that were retrieved"
words = ["source|cite|citation|reference"]

[why]
reason = "A model's knowledge stops at its training data, but most useful questions are about private or changing documents."
satisfies = "It explains how to give a model new knowledge without changing the model."
adds = "The reader can trace a question from search to prompt to answer, and knows to test the search step by itself."
importance = "Without it, readers would think a model must be trained on company documents before it can answer from them."
+++

Your company wants a chatbot that answers employees' questions about the HR handbook. The language model behind it has never seen the handbook, and the handbook is rewritten every few months.

What is RAG, why is it built the way it is, and how does one question travel through it?

<!-- answer -->

**Short answer:** **RAG** stands for retrieval-augmented generation. It means "look it up first, then write". Before the model answers, the system searches your documents for the passages relevant to the question and puts them into the prompt, so the model answers from that text and not from memory. The model itself is not changed.

## Start from the problem

A large language model (LLM) knows only what was in its training data, and it never saw your handbook. There are three obvious things to try.

- **Just ask.** The model writes a guess that sounds right.
- **Train it on the handbook.** Training is slow, has to be repeated after every rewrite, and the model still cannot show which page an answer came from.
- **Paste the whole handbook into every prompt.** This works for a short document. But a model can only take in a limited amount of text per request, called its **context window**, and you pay for all of it every time. Say the handbook has 200 pages of 500 tokens (a token is a word or part of a word; the numbers are made up). That is 100,000 tokens per question.

But one question needs only a few sentences of the handbook. Three passages of 300 tokens are 900 tokens. So the real problem is **finding the right passages**, and that is a search problem. RAG puts a search step in front of the model.

## The two phases

```text
Ahead of time (indexing)
  handbook -> split into chunks -> embed each chunk -> store in a vector index

For every question
  question -> embed it -> find the nearest chunks -> build the prompt -> model writes the answer
              \________ retrieve ________/           augment             generate
```

- A **chunk** is a short passage, usually a few sentences or paragraphs.
- An **embedding** is a list of numbers that represents the meaning of a text. Texts with similar meaning get similar lists.
- A **vector index** stores the embeddings and finds the ones nearest to a new one.

## Follow one question through

The handbook has been split into four chunks. An employee asks: "How many days of paid leave do new employees get?"

To let this example run with no model at all, the code below scores a chunk by counting the words it shares with the question. A real system compares embeddings at this step. The rest of the pipeline is the same.

```python
import re

chunks = [
    "New employees get 18 days of paid leave per year.",
    "Unused paid leave carries over to the next year, up to 5 days.",
    "The office is closed on public holidays.",
    "Laptops are replaced every three years.",
]

def words(text):
    return set(re.findall(r"[a-z0-9]+", text.lower()))    # lowercase words, no punctuation

def score(question, chunk):
    # Stand-in for comparing embeddings: count the words both texts share.
    return len(words(question) & words(chunk))

question = "How many days of paid leave do new employees get?"

# 1. Retrieve: keep the 2 best-scoring chunks (scores are 7, 3, 0, 0)
top = sorted(chunks, key=lambda c: score(question, c), reverse=True)[:2]

# 2. Augment: put those chunks and the question into one prompt
sources = "\n".join(f"[{i + 1}] {c}" for i, c in enumerate(top))
prompt = (
    "Answer using only the sources below. Cite the source number.\n"
    "If the answer is not in the sources, say you do not know.\n\n"
    f"Sources:\n{sources}\n\nQuestion: {question}"
)
print(prompt)
```

```java
import java.util.*;

class Main {
    static final List<String> CHUNKS = List.of(
        "New employees get 18 days of paid leave per year.",
        "Unused paid leave carries over to the next year, up to 5 days.",
        "The office is closed on public holidays.",
        "Laptops are replaced every three years.");

    static Set<String> words(String text) {               // lowercase words, no punctuation
        return new HashSet<>(Arrays.asList(text.toLowerCase(Locale.ROOT).split("[^a-z0-9]+")));
    }

    static int score(String question, String chunk) {
        // Stand-in for comparing embeddings: count the words both texts share.
        Set<String> shared = words(question);
        shared.retainAll(words(chunk));
        return shared.size();
    }

    public static void main(String[] args) {
        String question = "How many days of paid leave do new employees get?";

        // 1. Retrieve: keep the 2 best-scoring chunks (scores are 7, 3, 0, 0)
        List<String> top = new ArrayList<>(CHUNKS);
        top.sort(Comparator.comparingInt(c -> -score(question, c)));
        top = top.subList(0, 2);

        // 2. Augment: put those chunks and the question into one prompt
        StringBuilder sources = new StringBuilder();
        for (int i = 0; i < top.size(); i++) {
            sources.append("[").append(i + 1).append("] ").append(top.get(i)).append("\n");
        }
        System.out.println(
            "Answer using only the sources below. Cite the source number.\n"
            + "If the answer is not in the sources, say you do not know.\n\n"
            + "Sources:\n" + sources + "\nQuestion: " + question);
    }
}
```

```rust
use std::cmp::Reverse;
use std::collections::HashSet;

const CHUNKS: [&str; 4] = [
    "New employees get 18 days of paid leave per year.",
    "Unused paid leave carries over to the next year, up to 5 days.",
    "The office is closed on public holidays.",
    "Laptops are replaced every three years.",
];

fn words(text: &str) -> HashSet<String> {                 // lowercase words, no punctuation
    text.to_lowercase()
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|word| !word.is_empty())
        .map(String::from)
        .collect()
}

fn score(question: &str, chunk: &str) -> usize {
    // Stand-in for comparing embeddings: count the words both texts share.
    words(question).intersection(&words(chunk)).count()
}

fn main() {
    let question = "How many days of paid leave do new employees get?";

    // 1. Retrieve: keep the 2 best-scoring chunks (scores are 7, 3, 0, 0)
    let mut top = CHUNKS.to_vec();
    top.sort_by_key(|chunk| Reverse(score(question, chunk)));
    top.truncate(2);

    // 2. Augment: put those chunks and the question into one prompt
    let sources: Vec<String> = top.iter().enumerate().map(|(i, c)| format!("[{}] {c}", i + 1)).collect();
    println!("Answer using only the sources below. Cite the source number.");
    println!("If the answer is not in the sources, say you do not know.\n");
    println!("Sources:\n{}\n\nQuestion: {question}", sources.join("\n"));
}
```

| Chunk | Words shared with the question | Score | Sent to the model? |
|---|---|---|---|
| New employees get 18 days of paid leave per year. | new, employees, get, days, of, paid, leave | 7 | Yes, as source 1 |
| Unused paid leave carries over to the next year, up to 5 days. | paid, leave, days | 3 | Yes, as source 2 |
| The office is closed on public holidays. | none | 0 | No |
| Laptops are replaced every three years. | none | 0 | No |

The program prints the prompt. Step 3, **generate**, is one call to the model, shown here as pseudocode:

```text
Answer using only the sources below. Cite the source number.
If the answer is not in the sources, say you do not know.

Sources:
[1] New employees get 18 days of paid leave per year.
[2] Unused paid leave carries over to the next year, up to 5 days.

Question: How many days of paid leave do new employees get?

--- pseudocode, not a real library ---
answer = call_llm(prompt)
# a typical answer: "New employees get 18 days of paid leave per year [1]."
```

The model's **weights** (the numbers inside it that training sets) never changed. Nothing was trained. When the handbook is rewritten, you remove the old chunks and index the changed pages again, and the next question already uses the new text. The source numbers also let the employee open the page and check the answer.

## Where it does not fit

- **A small, stable document.** If it fits in the prompt, paste it in. A search step can only lose information.
- **Questions about the whole collection**, such as "how many policies mention overtime?". Retrieval returns a few chunks, not a count. Use a database query.
- **An answer spread over many places.** If a rule is on one page and its exception on another, the search may find only the rule.

## A common mistake

Saying that RAG "trains the model on your documents", or that it stops the model from making things up. It does neither. It lowers the chance of invented answers, but the answer is only as good as what was retrieved. If the search returns the wrong chunk, the model answers from the wrong text, or falls back on a guess. So test the retrieval step by itself: for a set of test questions, check that the right chunk is among the top results.

## Say it in one breath

"RAG is retrieval-augmented generation. Documents are split into chunks and embedded ahead of time; for each question the system retrieves the most relevant chunks, puts them into the prompt, and the model answers from them and cites its sources. Nothing is retrained, so it suits knowledge that is private or changes often. I would test the retrieval step first, because a missed chunk means a wrong answer."
