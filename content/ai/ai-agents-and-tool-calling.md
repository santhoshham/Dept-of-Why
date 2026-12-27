+++
title = "How can a model that only writes text check the weather or send an email?"
difficulty = "medium"
important = false
tags = ["agents", "tool-calling", "llm"]
author = "santhosh"

[[points]]
say = "An agent is a model running in a loop: it picks a step, sees what came back, and picks the next step"
words = ["loop|repeat|iterat|again and again|until"]

[[points]]
say = "You describe each tool to the model: its name, what it does and its parameters"
words = ["descri|schema|definition|define|declare|list of tools"]

[[points]]
say = "The model does not run anything: it replies with a structured request that names the tool and the arguments"
words = ["request|asks|structured|json|arguments"]

[[points]]
say = "Your own code runs the tool"
words = ["your code|my code|our code|own code|application|app|program|developer", "run|execut|perform|invoke"]

[[points]]
say = "The result is sent back to the model, which then continues or gives the final answer"
words = ["result|output|return", "back|append|added|feed|fed"]

[[points]]
say = "The model can be wrong, so check its arguments, limit what tools can do and cap the number of steps"
words = ["valid|check|permission|approv|limit|cap|allow"]

[why]
reason = "It looks impossible that a text generator can act in the world, and the answer shows who is really acting."
satisfies = "It covers how to build with a model: who chooses a step, who runs it, and how the result gets back."
adds = "The reader can write the loop themselves and knows where to put the checks, the limits and the approvals."
importance = "Without it, readers would believe the model runs the tools, and would try to control it with wording instead of code."
+++

A language model can only produce text. Yet an AI assistant can look up today's weather, query a database or send an email.

What is an AI agent, and how does tool calling let a text-only model take actions? Walk through one tool call from start to finish.

<!-- answer -->

**Short answer:** an **AI agent** is a language model that runs in a loop with access to tools. It chooses a step, sees the result, and chooses the next step, until the task is done. **Tool calling** is how one step works. The model does not run anything. It writes a structured request such as "call `get_weather` with city = Chennai", your code runs the function, and the result goes back to the model as more text.

## Start from the problem

A model's knowledge was fixed when its training ended, and its only output is text. It cannot know today's weather, and it cannot press "send".

You could decide in your own code: if the message contains "weather", call the weather service. But "Do I need an umbrella in Chennai today?" does not contain that word. People ask in endless ways, and understanding them is exactly what the model is good at. So the **model** should choose.

You could let the model write any command and have your program run it. Now one wrong sentence can delete your files, and free text is hard for code to read reliably.

So split the work. The model chooses, but only from a list you wrote, and it states the choice in a fixed format. Your code checks the request and acts. The model also cannot plan everything in advance, because the second step often depends on the result of the first. So the result goes back to it and it chooses again. That is the loop.

## Tools: giving a text model hands

A **tool** is an ordinary function in your program: read a file, query a database, call a web API.

With every request, you send the model a description of each tool:

- its **name**;
- a sentence that says what it does and when to use it;
- its **parameters**, usually written as JSON Schema, a standard way to describe the shape of JSON data.

The model has been trained to reply in one of two ways: with a normal answer, or with a tool request in a fixed format that your code can parse.

## Trace one tool call

The user asks: "Do I need an umbrella in Chennai today?" There is one tool, `get_weather(city)`.

| Step | Who acts | What happens |
|---|---|---|
| 1 | Your code | Sends the user's message and the description of `get_weather` to the model |
| 2 | The model | Cannot know today's weather, so it replies with a request and not an answer: `{"tool": "get_weather", "arguments": {"city": "Chennai"}}` |
| 3 | Your code | Checks that the tool exists and the arguments are valid, runs `get_weather("Chennai")` and gets `{"condition": "rain", "temp_c": 29}` |
| 4 | Your code | Adds the request and the result to the conversation and calls the model again |
| 5 | The model | Reads the result and writes the final answer: "It is 29 C with rain in Chennai. Carry an umbrella." |

That is two calls to the model and one run of the tool. The model keeps no memory between calls, so step 4 sends the whole conversation again, now with the tool result in it.

Here is the same loop in code. `fake_model` is a scripted stand-in for the real model call, so the file runs offline. Everything else is what a real program does.

```python
import json

def get_weather(city):                        # an ordinary function in YOUR code
    return {"city": city, "condition": "rain", "temp_c": 29}   # fixed data for the demo

TOOLS = {"get_weather": get_weather}          # the only tools the model may ask for

def fake_model(messages):
    # Scripted stand-in for the LLM call.
    if messages[-1]["role"] == "user":        # first call: it needs data, so it asks for a tool
        return {"tool": "get_weather", "arguments": {"city": "Chennai"}}
    r = json.loads(messages[-1]["content"])   # second call: the tool result is the last message
    return {"text": f"It is {r['temp_c']} C with {r['condition']} in {r['city']}. Carry an umbrella."}

messages = [{"role": "user", "content": "Do I need an umbrella in Chennai today?"}]

for step in range(5):                         # hard cap, so a confused model cannot loop forever
    reply = fake_model(messages)
    if "text" in reply:                       # a normal answer: the loop is done
        print(reply["text"])
        break
    func = TOOLS[reply["tool"]]               # unknown tool name: KeyError, nothing runs
    result = func(**reply["arguments"])       # YOUR code runs the tool, not the model
    print("ran", reply["tool"], "->", result)
    messages.append({"role": "assistant", "content": json.dumps(reply)})   # what the model asked for
    messages.append({"role": "tool", "content": json.dumps(result)})       # what came back

# ran get_weather -> {'city': 'Chennai', 'condition': 'rain', 'temp_c': 29}
# It is 29 C with rain in Chennai. Carry an umbrella.
```

```java
import java.util.*;
import java.util.function.Function;

class Main {
    record Message(String role, Object content) {}
    record ToolCall(String tool, String city) {}          // the model asks for a tool
    record Weather(String city, String condition, int tempC) {}

    static Weather getWeather(String city) {              // an ordinary method in YOUR code
        return new Weather(city, "rain", 29);             // fixed data for the demo
    }

    // the only tools the model may ask for
    static final Map<String, Function<String, Weather>> TOOLS = Map.of("get_weather", Main::getWeather);

    static Object fakeModel(List<Message> messages) {
        // Scripted stand-in for the LLM call.
        Message last = messages.get(messages.size() - 1);
        if (last.role().equals("user")) {                 // first call: it needs data, so it asks for a tool
            return new ToolCall("get_weather", "Chennai");
        }
        Weather w = (Weather) last.content();             // second call: the tool result is the last message
        return "It is " + w.tempC() + " C with " + w.condition() + " in " + w.city() + ". Carry an umbrella.";
    }

    public static void main(String[] args) {
        List<Message> messages = new ArrayList<>();
        messages.add(new Message("user", "Do I need an umbrella in Chennai today?"));

        for (int step = 0; step < 5; step++) {            // hard cap, so a confused model cannot loop forever
            Object reply = fakeModel(messages);
            if (reply instanceof String text) {           // a normal answer: the loop is done
                System.out.println(text);
                break;
            }
            ToolCall call = (ToolCall) reply;
            var tool = TOOLS.get(call.tool());
            if (tool == null) throw new IllegalArgumentException("unknown tool");   // nothing runs
            Weather result = tool.apply(call.city());     // YOUR code runs the tool, not the model
            System.out.println("ran " + call.tool() + " -> " + result);
            messages.add(new Message("assistant", call)); // what the model asked for
            messages.add(new Message("tool", result));    // what came back
        }
    }
}

// ran get_weather -> Weather[city=Chennai, condition=rain, tempC=29]
// It is 29 C with rain in Chennai. Carry an umbrella.
```

```rust
#[derive(Debug, Clone)]
struct Weather { city: String, condition: String, temp_c: i32 }

#[allow(dead_code)]                                   // the demo model does not read every field
enum Message {
    User(String),
    Assistant { tool: String },                       // what the model asked for
    Tool(Weather),                                    // what came back
}

enum Reply {
    Text(String),
    CallTool { tool: String, city: String },
}

fn get_weather(city: &str) -> Weather {               // an ordinary function in YOUR code
    Weather { city: city.into(), condition: "rain".into(), temp_c: 29 }   // fixed data for the demo
}

fn fake_model(messages: &[Message]) -> Reply {
    // Scripted stand-in for the LLM call.
    match messages.last() {
        Some(Message::Tool(w)) => Reply::Text(format!(   // second call: the tool result is the last message
            "It is {} C with {} in {}. Carry an umbrella.", w.temp_c, w.condition, w.city)),
        _ => Reply::CallTool { tool: "get_weather".into(), city: "Chennai".into() },   // it needs data
    }
}

fn main() {
    let mut messages = vec![Message::User("Do I need an umbrella in Chennai today?".into())];

    for _step in 0..5 {                               // hard cap, so a confused model cannot loop forever
        match fake_model(&messages) {
            Reply::Text(text) => {                    // a normal answer: the loop is done
                println!("{text}");
                break;
            }
            Reply::CallTool { tool, city } => {
                let result = match tool.as_str() {    // the only tools the model may ask for
                    "get_weather" => get_weather(&city),   // YOUR code runs the tool, not the model
                    _ => panic!("unknown tool"),      // nothing runs
                };
                println!("ran {tool} -> {result:?}");
                messages.push(Message::Assistant { tool });
                messages.push(Message::Tool(result));
            }
        }
    }
}

// ran get_weather -> Weather { city: "Chennai", condition: "rain", temp_c: 29 }
// It is 29 C with rain in Chennai. Carry an umbrella.
```

## From one call to an agent

That `for` loop is the agent. For a task such as "find the cheapest flight and add it to my calendar", the model might search, read the results, search again with new dates, and then call the calendar tool. Nobody wrote that order down.

This is the difference from a **workflow**, where you write the steps in code and the model only fills in each one. A workflow is more predictable. An agent is more flexible. Use the simpler one when it is enough.

## What can go wrong

- **Bad requests.** The model can ask for a tool that does not exist or pass wrong arguments. Validate every request before you run it.
- **Endless loops.** Cap the number of steps, as the code does, and watch the cost.
- **Harmful actions.** A tool that sends, deletes or pays should have the smallest permissions that work, and risky calls should wait for a person to approve them. This matters even more when a tool returns text written by strangers, which may contain instructions aimed at the model.
- **Long chains.** Small error rates add up. If each step is right 95% of the time (a made-up rate) and nothing corrects mistakes, ten steps in a row all succeed only 0.95 to the power of 10, about 60% of the time.

## A common wrong answer

"The model calls the API." It only asks. Every real action is taken by your code, so your code is the place to decide what is allowed.

## Say it in one breath

"An agent is a language model in a loop with tools. I describe each tool to the model; when it needs one it replies with a structured request, the tool name and arguments, and it does not run anything itself. My code validates the request, runs the tool and sends the result back, and the loop repeats until the model gives a final answer."
