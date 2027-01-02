+++
title = "How do you limit each client's requests without blocking a normal short burst?"
difficulty = "hard"
important = false
tags = ["system-design", "scalability", "distributed-systems", "rate-limiting"]
author = "santhosh"

[[points]]
say = "Token bucket: each client has a bucket of tokens, and every request spends one"
words = ["token bucket|bucket|token"]

[[points]]
say = "Tokens are added at a fixed rate up to a capacity: the rate sets the average, the capacity sets the largest burst"
words = ["refill|added|adds|top up|fills", "capacity|burst|maximum"]

[[points]]
say = "A request that finds the bucket empty is refused with HTTP 429 Too Many Requests"
words = ["429|too many requests|refuse|reject|deny|denied"]

[[points]]
say = "A fixed-window counter lets a client send twice the limit across a window boundary"
words = ["window", "boundary|edge|twice|double"]

[[points]]
say = "With many servers the bucket lives in a shared store such as Redis, not in each server's memory"
words = ["redis|shared|central"]

[[points]]
say = "The check and the update must be one atomic step, or two servers both allow the last request"
words = ["atomic|lua|race"]

[why]
reason = "One client in a loop can use up a service that everyone shares, yet real users also arrive in bursts."
satisfies = "Shows how a shared service protects itself, and why a simple count becomes hard across many servers."
adds = "You can derive the token bucket from the two needs, and see why check and update must be one step."
importance = "Without it, a reader would trust a per-minute counter that lets twice the limit through at the boundary."
+++

Your public API must stop any single client from sending too many requests. A short spike is fine, but on average a client may send only a fixed number of requests per second.

Design the rate limiter: which algorithm decides whether a request goes through, what goes wrong with the simplest approach, and where the counters live when the API runs on many servers.

<!-- answer -->

**Short answer:** give each client a **token bucket**. Tokens are added at a fixed rate up to a maximum, each request spends one token, and a request that finds the bucket empty is refused. The refill rate sets the long-term average and the bucket size sets the largest burst. When the API runs on many servers, the bucket lives in a shared store such as Redis and is updated in one atomic step.

## Start from the problem

One client with a bug in a loop can send thousands of requests per second and slow the service down for everybody. So each client needs a limit, and the obvious way is to count.

The simplest counter is a **fixed window**: count the requests in the current clock minute, and start again from zero when the next minute begins. Take a limit of 5 per minute. A client sends five requests at 0:59 and five more at 1:00. Each minute on its own contains only five, so all ten go through within two seconds. That is **twice the limit**, and a client can do it at every boundary.

The other obvious idea is to force a gap: one request every 12 seconds. That is strict, but it punishes normal behaviour. Opening one page may send five requests at once and then nothing for a minute.

So there are two separate needs: a limit on the **average**, and an allowance for a **burst**. The counter mixes them into one number. We want something that saves up a little unused allowance, but only up to a maximum, and never resets all at once.

## What the requirements decide

- **Who is a client?** Use the API key or the user ID. An IP address is a fallback only, because many people can share one (a whole office, for example).
- **What happens over the limit?** Answer with HTTP status `429 Too Many Requests` and a `Retry-After` header that says how many seconds to wait.

## The token bucket, traced

The bucket has two settings: a **capacity** (5 tokens here) and a **refill rate** (1 token per second here). It starts full.

| Time | Tokens when the request arrives | Decision | Tokens left |
|---|---|---|---|
| 0.0 s, five requests at once | 5.0 | All five go through | 0.0 |
| 0.0 s, a sixth request | 0.0 | Refused with 429 | 0.0 |
| 0.5 s | 0.5 | Refused: less than one token | 0.5 |
| 1.0 s | 1.0 | Goes through | 0.0 |
| 3.0 s | 2.0 | Goes through | 1.0 |
| 3.0 s | 1.0 | Goes through | 0.0 |
| 3.0 s | 0.0 | Refused with 429 | 0.0 |
| 20.0 s | 5.0 (17 seconds have passed, but the bucket holds at most 5) | Goes through | 4.0 |

The client got its burst of five, then one request per second, and waiting a long time did not let it save up more than five.

```python
class TokenBucket:
    def __init__(self, capacity, refill_per_second):
        self.capacity = capacity             # the largest burst
        self.rate = refill_per_second        # the long-term average
        self.tokens = capacity               # start full
        self.last = 0.0                      # when tokens were last added

    def allow(self, now):
        elapsed = now - self.last            # no timer: add tokens for the time that passed
        self.tokens = min(self.capacity, self.tokens + elapsed * self.rate)
        self.last = now
        if self.tokens >= 1:
            self.tokens -= 1                 # spend one token on this request
            return True
        return False                         # empty: answer 429

bucket = TokenBucket(capacity=5, refill_per_second=1)
for t in [0, 0, 0, 0, 0, 0, 0.5, 1, 3, 3, 3, 20]:
    print(t, bucket.allow(t))                # prints the decisions in the table
```

```java
class Main {
    static class TokenBucket {
        final double capacity;               // the largest burst
        final double rate;                   // the long-term average, per second
        double tokens;
        double last = 0;                     // when tokens were last added

        TokenBucket(double capacity, double refillPerSecond) {
            this.capacity = capacity;
            this.rate = refillPerSecond;
            this.tokens = capacity;          // start full
        }

        boolean allow(double now) {
            double elapsed = now - last;     // no timer: add tokens for the time that passed
            tokens = Math.min(capacity, tokens + elapsed * rate);
            last = now;
            if (tokens >= 1) {
                tokens -= 1;                 // spend one token on this request
                return true;
            }
            return false;                    // empty: answer 429
        }
    }

    public static void main(String[] args) {
        TokenBucket bucket = new TokenBucket(5, 1);
        for (double t : new double[] {0, 0, 0, 0, 0, 0, 0.5, 1, 3, 3, 3, 20}) {
            System.out.println(t + " " + bucket.allow(t));   // prints the decisions in the table
        }
    }
}
```

```rust
struct TokenBucket {
    capacity: f64,                           // the largest burst
    rate: f64,                               // the long-term average, per second
    tokens: f64,
    last: f64,                               // when tokens were last added
}

impl TokenBucket {
    fn new(capacity: f64, refill_per_second: f64) -> Self {
        TokenBucket { capacity, rate: refill_per_second, tokens: capacity, last: 0.0 }   // start full
    }

    fn allow(&mut self, now: f64) -> bool {
        let elapsed = now - self.last;       // no timer: add tokens for the time that passed
        self.tokens = self.capacity.min(self.tokens + elapsed * self.rate);
        self.last = now;
        if self.tokens >= 1.0 {
            self.tokens -= 1.0;              // spend one token on this request
            return true;
        }
        false                                // empty: answer 429
    }
}

fn main() {
    let mut bucket = TokenBucket::new(5.0, 1.0);
    for t in [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.5, 1.0, 3.0, 3.0, 3.0, 20.0] {
        println!("{t} {}", bucket.allow(t));   // prints the decisions in the table
    }
}
```

Notice that nothing runs in the background. The bucket stores two numbers per client, the token count and the time of the last refill, and works out the refill when a request arrives.

## What the bucket promises

Compare it with the fixed window on the same traffic. Take a bucket with a capacity of 5 and a refill of 5 per minute. The five requests at 0:59 empty it. One second later it holds only 1/12 of a token, so all five requests at 1:00 are refused. There is no boundary to take advantage of, because nothing is ever reset.

In any period of T seconds, the bucket lets through at most capacity + rate × T requests. The burst is allowed on purpose, and you choose its size.

| Algorithm | What it stores for each client | Weakness |
|---|---|---|
| Fixed window counter | One counter | Twice the limit across a boundary |
| Sliding window log | The time of every recent request | Exact, but the memory grows with the limit |
| Sliding window counter | The counts for this window and the previous one | An estimate, not exact |
| Token bucket | A token count and a time | Allows a burst up to the capacity, by design |
| Leaky bucket | A queue that is emptied at a fixed rate | Output is smooth, but a burst has to wait or is dropped |

## Many servers

If each server keeps buckets in its own memory, the limit is multiplied. Three servers behind a load balancer each give the client a bucket of 5, so 15 requests go through at once.

```text
Client --> Load balancer --> API server 1 --+
                         --> API server 2 --+--> Redis: one bucket per client
                         --> API server 3 --+
```

So the buckets move to a **shared store** that every server reads, usually Redis, an in-memory key-value store. Each client has one key that holds its token count and last refill time.

Sharing brings back a race condition. Two servers handle two requests from the same client at the same moment. Both read "1 token", both let their request through, and both write "0". Two requests passed on one token. The read, the arithmetic and the write must be **atomic**, meaning one step that nothing can interrupt. In Redis you put them in a Lua script, because Redis runs a whole script without running any other command in between.

## What if Redis is down?

Decide in advance. **Fail open** lets every request through: the API stays up but is unprotected. **Fail closed** refuses every request. A general API limit usually fails open, and a limit on login attempts usually fails closed.

## Say it in one breath

"I would use a token bucket per client: tokens are added at a fixed rate up to a capacity, each request spends one, and a request that finds the bucket empty gets a 429. The rate sets the long-term average and the capacity sets the largest burst, which avoids the fixed-window problem of twice the limit across a window boundary. With many servers the bucket lives in a shared store such as Redis, and the check-and-update runs as one atomic step."
