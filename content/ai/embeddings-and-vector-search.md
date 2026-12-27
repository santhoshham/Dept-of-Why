+++
title = "How can a search find the right article when it shares no words with the query?"
difficulty = "medium"
important = false
tags = ["embeddings", "vector-search", "llm", "searching"]
author = "santhosh"

[[points]]
say = "An embedding is a list of numbers that represents the meaning of a text"
words = ["numbers|numeric|floats|coordinates", "meaning|semantic"]

[[points]]
say = "Texts with similar meaning get vectors that are close together"
words = ["close|near|same direction|similar direction"]

[[points]]
say = "Closeness is measured with cosine similarity: the angle between two vectors"
words = ["cosine|angle|dot product|distance"]

[[points]]
say = "Search embeds the query with the same model and returns the stored vectors with the highest similarity"
words = ["query|question", "highest|nearest|closest|top k|top few|most similar|best scor"]

[[points]]
say = "Large collections use an approximate nearest-neighbour index, so they do not compare against every vector"
words = ["approximate|hnsw|index|nearest neighbour|nearest neighbor"]

[why]
reason = "Matching letters fails whenever two people use different words for the same thing, which happens all the time in search."
satisfies = "It explains how meaning becomes something a computer can compare, the step that document search for a model depends on."
adds = "The reader can compute a similarity score by hand and knows why a high score does not mean a correct answer."
importance = "Without it, the search inside RAG would be a black box, and its wrong results would be impossible to explain."
+++

A help centre has thousands of articles. A user types "I forgot my login details". The right article is titled "Reset your password", but keyword search returns nothing, because the two sentences have no word in common.

What is an embedding, and how does vector search use embeddings to find that article?

<!-- answer -->

**Short answer:** an **embedding** is a list of numbers that represents the meaning of a piece of text. Texts that mean similar things get lists that are close to each other, even when they share no words. **Vector search** turns every article into an embedding once, turns the user's query into an embedding too, and returns the articles whose embeddings are closest to it.

## Start from the problem

Keyword search compares letters, and here no letters match. The obvious repair is a list of synonyms: "login" means "password", "forgot" means "reset". Somebody has to write it for every word in every language, and it still fails, because meaning depends on the whole sentence. "Charge" is one thing for a battery and another on a bill.

Computers are good at comparing numbers, so could each text get a number, with similar texts close together? One number is not enough. On a line, "refund for a cancelled flight" would have to sit near texts about refunds and also near texts about flights, and those two groups are far apart. Give each text **many** numbers, and it can be close to different texts in different ways.

Nobody can choose those numbers by hand, so a model learns them. It is shown pairs of texts that belong together and pairs that do not, and its numbers are adjusted until the first kind is close and the second kind is far apart.

## Meaning as a point in space

An **embedding model** is a neural network (a program whose behaviour is learned from examples) that takes text in and gives back a fixed-length list of numbers. Such a list is called a **vector**. Real embeddings have hundreds or thousands of numbers. A single number means nothing you can read. What matters is where the whole vector sits compared with other vectors.

After training, "I forgot my login details" and "Reset your password" land close together, because they are about the same thing.

## Measuring "close": cosine similarity

The usual measure is **cosine similarity**. It looks at the angle between two vectors: 1 means they point in the same direction, 0 means they are at a right angle, with nothing in common, and -1 means they point in opposite directions.

```text
cosine(a, b) = dot product of a and b / (length of a × length of b)
```

The **dot product** multiplies the numbers in matching positions and adds the results. The **length** of a vector is the square root of the sum of its squared numbers.

Here is the arithmetic with tiny three-number vectors. The vectors are made up for this example, and a real model would give much longer ones. The arithmetic is exact.

- Query, "I forgot my login details": `[2, 1, 0]`
- Article A, "Reset your password": `[3, 1, 1]`
- Article B, "Refund policy for cancelled orders": `[0, 1, 3]`

| Step | Query and article A | Query and article B |
|---|---|---|
| Dot product | 2×3 + 1×1 + 0×1 = 7 | 2×0 + 1×1 + 0×3 = 1 |
| Length of the query | √(4 + 1 + 0) = √5 = 2.236 | √5 = 2.236 |
| Length of the article | √(9 + 1 + 1) = √11 = 3.317 | √(0 + 1 + 9) = √10 = 3.162 |
| Cosine similarity | 7 / (2.236 × 3.317) = 0.944 | 1 / (2.236 × 3.162) = 0.141 |

Article A scores 0.944 and article B scores 0.141, so A is returned first.

Cosine similarity ignores how long the vectors are and compares only their direction. Many embedding models return vectors of length 1. For those, the cosine similarity is simply the dot product.

## How vector search works

1. **Ahead of time**, run every article through the embedding model and store each vector next to its text. Long articles are first split into shorter passages. The store is called a **vector index** or **vector database**.
2. **At search time**, run the user's query through the same embedding model.
3. **Compare** the query vector with the stored vectors and return the nearest few, for example the top 5.

```python
import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))            # multiply matching positions, add up
    len_a = math.sqrt(sum(x * x for x in a))          # length of a
    len_b = math.sqrt(sum(x * x for x in b))          # length of b
    return dot / (len_a * len_b)                      # 1 = same direction, 0 = right angle

articles = {
    "Reset your password": [3, 1, 1],                 # stored ahead of time
    "Refund policy for cancelled orders": [0, 1, 3],
}
query = [2, 1, 0]                                     # "I forgot my login details"

# exact search: score every article, best first
ranked = sorted(articles, key=lambda t: cosine(query, articles[t]), reverse=True)
for title in ranked:
    print(round(cosine(query, articles[title]), 3), title)

# 0.944 Reset your password
# 0.141 Refund policy for cancelled orders
```

```java
import java.util.*;

class Main {
    static double cosine(double[] a, double[] b) {
        double dot = 0, lenA = 0, lenB = 0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];                           // multiply matching positions, add up
            lenA += a[i] * a[i];
            lenB += b[i] * b[i];
        }
        return dot / (Math.sqrt(lenA) * Math.sqrt(lenB)); // 1 = same direction, 0 = right angle
    }

    public static void main(String[] args) {
        Map<String, double[]> articles = Map.of(          // stored ahead of time
            "Reset your password", new double[] {3, 1, 1},
            "Refund policy for cancelled orders", new double[] {0, 1, 3});
        double[] query = {2, 1, 0};                       // "I forgot my login details"

        // exact search: score every article, best first
        List<String> ranked = new ArrayList<>(articles.keySet());
        ranked.sort(Comparator.comparingDouble(t -> -cosine(query, articles.get(t))));
        for (String title : ranked) {
            System.out.printf(Locale.ROOT, "%.3f %s%n", cosine(query, articles.get(title)), title);
        }
    }
}

// 0.944 Reset your password
// 0.141 Refund policy for cancelled orders
```

```rust
fn cosine(a: &[f64], b: &[f64]) -> f64 {
    let dot: f64 = a.iter().zip(b).map(|(x, y)| x * y).sum();   // multiply matching positions, add up
    let len_a = a.iter().map(|x| x * x).sum::<f64>().sqrt();    // length of a
    let len_b = b.iter().map(|x| x * x).sum::<f64>().sqrt();    // length of b
    dot / (len_a * len_b)                                       // 1 = same direction, 0 = right angle
}

fn main() {
    let articles = [                                            // stored ahead of time
        ("Reset your password", [3.0, 1.0, 1.0]),
        ("Refund policy for cancelled orders", [0.0, 1.0, 3.0]),
    ];
    let query = [2.0, 1.0, 0.0];                                // "I forgot my login details"

    // exact search: score every article, best first
    let mut ranked: Vec<(f64, &str)> = articles.iter().map(|(t, v)| (cosine(&query, v), *t)).collect();
    ranked.sort_by(|a, b| b.0.total_cmp(&a.0));
    for (score, title) in ranked {
        println!("{score:.3} {title}");
    }
}

// 0.944 Reset your password
// 0.141 Refund policy for cancelled orders
```

This code compares the query with every stored vector. That is called exact search, and it is fine for a few thousand vectors. For millions it is too slow, so vector databases build an **approximate nearest-neighbour (ANN) index**. A common one, **HNSW**, links nearby vectors into a graph and walks the graph towards the query, so it looks at only a small share of the vectors. The price is that it can sometimes miss one of the true nearest results.

## Common mistakes

- **Mixing models.** Vectors from two different embedding models cannot be compared. If you change the model, you must embed every article again.
- **Reading the score as a percentage.** With many real models, even unrelated texts score well above 0. A score of 0.7 may be high for one model and ordinary for another. Use scores to rank results, and set any cut-off by testing on your own data.
- **Treating "close" as "correct".** A high score means two texts are about the same subject. It does not mean one answers the other, or that either is true. "How do I reset my password?" and "Why can I not reset my password?" are very close.
- **Throwing keyword search away.** Embeddings are weak on exact strings such as the error code `E1042` or a product number. Many systems run both searches and merge the results, which is called **hybrid search**.

## Say it in one breath

"An embedding is a list of numbers that captures the meaning of a text, so texts that mean similar things get vectors that are close together. Vector search embeds every article once, embeds the query with the same model, and returns the articles with the highest cosine similarity. For millions of vectors you use an approximate nearest-neighbour index and do not compare against every one."
