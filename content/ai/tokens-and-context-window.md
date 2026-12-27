+++
title = "Why does a chatbot forget what you told it earlier? Tokens and the context window"
difficulty = "easy"
important = true
tags = ["llm", "tokens", "context-window", "fundamentals"]
author = "santhosh"

[[points]]
say = "A token is a piece of text, often a short word or part of a longer word"
words = ["piece|chunk|part of a word|parts of words|subword|sub word|fragment"]

[[points]]
say = "The context window is the maximum number of tokens the model can handle in one request"
words = ["maximum|limit|at most|upper bound|largest|fixed size|fixed number"]

[[points]]
say = "The window counts the input and the output together"
words = ["input|prompt", "output|reply|response|completion"]

[[points]]
say = "The model has no memory between requests, so the app sends the conversation again every time"
words = ["no memory|stateless|not remember|resend|re send|sends the whole|send the whole|sent again|whole conversation|entire conversation|history"]

[[points]]
say = "When the conversation no longer fits, the oldest messages are dropped or summarised, so the model never sees them"
words = ["drop|trim|truncat|cut off|remov|summar|oldest|earliest|left out"]

[why]
reason = "A chat that loses the user's name looks like a broken model, but the cause is the text the application sent."
satisfies = "It covers the two basic limits of every model: the unit it reads, and how much it can read in one request."
adds = "The reader can work out which messages fit in a request, and decide what to summarise, pin or drop."
importance = "Without it, readers would believe the model remembers them, and would try to fix lost facts with better wording."
+++

You build a chatbot on top of a large language model. Two things surprise you. The bill is counted in "tokens", not in words or characters. And in a long chat, the bot can no longer tell the user the name she gave in her first message.

What is a token, what is a context window, and why did the bot lose the name?

<!-- answer -->

**Short answer:** a **token** is a small piece of text, often a short word or part of a longer word. It is the unit a language model reads and writes. The **context window** is the maximum number of tokens the model can handle in one request, with the input and the output counted together. The bot lost the name because the chat grew bigger than the window, and the oldest messages were dropped to make it fit.

## Start from the problem

A model is arithmetic, so text must become numbers first. How should you cut it up?

- **By letter.** The list is short and any text can be written, but "unbelievable" takes 12 steps, and the model does work for every step.
- **By word.** The text gets short, but the list is never complete. New names, typing mistakes and code would have no entry.
- **By piece.** Give common words their own entry and build rare words from parts. The list stays limited, and nothing is impossible to write. These pieces are tokens.

Now the second problem. To choose the next token, the model relates the tokens in the text to each other. In the standard design, 1,000 tokens make about 1,000 × 1,000 = 1 million pairs, and 2,000 tokens make 4 million. Twice the text is four times the pairs. The model is also trained only on texts up to some length. So there has to be a limit on how much it reads at once, and that limit is the context window.

## Text becomes tokens before the model sees it

A large language model (LLM) does not read letters or words. A program called a **tokenizer** first cuts the text into pieces taken from a fixed list, the **vocabulary**, and replaces each piece with its number in that list. The model only ever works with those numbers.

Common words are usually one token. Long or rare words are split into several. Here is a toy tokenizer with a vocabulary of seven pieces. Real tokenizers have tens of thousands of pieces or more. They learn the pieces from data, and their rules for cutting are a little different from the "longest match" used here.

```python
# A toy vocabulary: each piece of text has a number. Note the leading spaces.
VOCAB = {"the": 0, " token": 1, "izer": 2, " is": 3, " un": 4, "believ": 5, "able": 6}

def tokenize(text):
    ids = []
    i = 0
    while i < len(text):
        # take the longest vocabulary piece that matches at position i
        piece = max((p for p in VOCAB if text.startswith(p, i)), key=len)
        ids.append(VOCAB[piece])      # the model sees this number, not the letters
        i += len(piece)
    return ids

ids = tokenize("the tokenizer is unbelievable")
print(ids)                            # [0, 1, 2, 3, 4, 5, 6]
print(len(ids), "tokens for 4 words") # 7 tokens for 4 words
```

```java
import java.util.*;

class Main {
    // A toy vocabulary: each piece of text has a number. Note the leading spaces.
    static final Map<String, Integer> VOCAB = Map.of(
        "the", 0, " token", 1, "izer", 2, " is", 3, " un", 4, "believ", 5, "able", 6);

    static List<Integer> tokenize(String text) {
        List<Integer> ids = new ArrayList<>();
        int i = 0;
        while (i < text.length()) {
            // take the longest vocabulary piece that matches at position i
            String piece = "";
            for (String p : VOCAB.keySet()) {
                if (text.startsWith(p, i) && p.length() > piece.length()) piece = p;
            }
            if (piece.isEmpty()) throw new IllegalArgumentException("no piece fits");
            ids.add(VOCAB.get(piece));    // the model sees this number, not the letters
            i += piece.length();
        }
        return ids;
    }

    public static void main(String[] args) {
        List<Integer> ids = tokenize("the tokenizer is unbelievable");
        System.out.println(ids);                                  // [0, 1, 2, 3, 4, 5, 6]
        System.out.println(ids.size() + " tokens for 4 words");   // 7 tokens for 4 words
    }
}
```

```rust
// A toy vocabulary: each piece of text has a number. Note the leading spaces.
const VOCAB: [(&str, u32); 7] = [
    ("the", 0), (" token", 1), ("izer", 2), (" is", 3), (" un", 4), ("believ", 5), ("able", 6),
];

fn tokenize(text: &str) -> Vec<u32> {
    let mut ids = Vec::new();
    let mut rest = text;
    while !rest.is_empty() {
        // take the longest vocabulary piece that matches here
        let (piece, id) = VOCAB
            .iter()
            .filter(|(piece, _)| rest.starts_with(piece))
            .max_by_key(|(piece, _)| piece.len())
            .expect("no piece fits");
        ids.push(*id);                    // the model sees this number, not the letters
        rest = &rest[piece.len()..];
    }
    ids
}

fn main() {
    let ids = tokenize("the tokenizer is unbelievable");
    println!("{ids:?}");                              // [0, 1, 2, 3, 4, 5, 6]
    println!("{} tokens for 4 words", ids.len());     // 7 tokens for 4 words
}
```

As a rough rule for English, one token is about three quarters of a word. It is only a rule of thumb. It changes with the tokenizer and the language, and code, numbers and many non-English languages usually need more tokens for the same amount of text. For a real count, run the tokenizer of the model you use.

Hosted models usually charge per token, for the input and for the output. That is why your bill counts them.

## The context window

Everything the model works with in one request has to fit in the window: your instructions (the **system prompt**), the conversation so far, any documents you add, and the answer it is about to write.

The model keeps **no memory** between requests. A chatbot seems to remember because the application sends the whole conversation again with every new message. Some services store the conversation and do this for you, but the model still reads it all again. So the input grows on every turn.

## Watch the bot lose the name

The numbers here are made up and small, to keep the arithmetic easy. Real windows are far larger, but the logic is the same.

- Window: 1,000 tokens.
- System prompt: 200 tokens.
- Kept free for the answer: 300 tokens.
- Left for the conversation history: 1,000 - 200 - 300 = 500 tokens.

One turn is a user message plus the bot's reply.

| Request | History so far | History tokens | Fits in 500? | What the application sends |
|---|---|---|---|---|
| 2 | Turn 1, where the user says "My name is Asha" | 150 | Yes | Turn 1 |
| 3 | Turns 1 and 2 | 150 + 200 = 350 | Yes | Turns 1 and 2 |
| 4 | Turns 1, 2 and 3 | 350 + 250 = 600 | No, 100 too many | Turns 2 and 3 only (450). Turn 1 is dropped |

In request 4 the user asks "What is my name?". The model did not forget anything. The name is simply not in the text it was sent.

Ways to handle this better than dropping:

- **Summarise** the old turns into a few sentences and send the summary.
- **Pin** important facts, such as the user's name, in a short note that is always sent.
- **Search** the old messages and send only the ones related to the new question.

If the application does nothing, a request that is too big is normally rejected with an error, and an answer that reaches the limit stops in the middle of a sentence.

## A common mistake

Thinking that the context window is the model's memory, and that a bigger window solves everything. The window is only what one request can hold, and filling it is not free. You pay for every token on every request, the answer comes back more slowly, and a detail buried in a very long input is more likely to be missed. Send what the task needs, not everything you have.

## Say it in one breath

"A token is a piece of text, often part of a word, and the model reads text as a list of token numbers. The context window is the maximum number of tokens it can handle in one request, input and output together. The model has no memory between requests, so the app resends the conversation each time, and once it no longer fits, the oldest messages are dropped, which is why the bot lost the name."
