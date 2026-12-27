+++
title = "How can text in a search box become a database command, and what really stops it?"
difficulty = "easy"
important = true
tags = ["sql", "security", "sql-injection"]
author = "santhosh"

[[points]]
say = "Gluing input into the SQL text mixes data with code"
words = ["glu|concat|paste|join the text|string|inside the sql|into the sql|mix", "code|command|sql"]

[[points]]
say = "A quote in the input ends the text early, so the rest is read as SQL"
words = ["quote", "end|close|rest|break"]

[[points]]
say = "A parameterised query fixes the structure of the SQL first and sends the value separately"
words = ["parameter|placeholder|prepared|bind", "separate|first|before|structure|already|later"]

[[points]]
say = "Escaping by hand is weak, because one forgotten place is enough"
words = ["escap|clean|filter|by hand|blacklist|sanitis|sanitiz", "forg|one place|miss|weak|every|fragile|numbers"]

[[points]]
say = "Table and column names cannot be parameters, so choose them from a fixed list"
words = ["column|table name", "list|allow|whitelist"]

[why]
reason = "The fix is often taught as a rule to obey, but few people can say why it works when cleaning the input does not."
satisfies = "It covers correctness against hostile input: the database runs exactly the question that you wrote."
adds = "You can recognise unsafe query code, including the parts such as sort columns that parameters cannot protect."
importance = "Every other guarantee in this topic is worthless if a stranger can write their own query through a search box."
+++

A shop lets customers search their own orders by item name. Someone types `x' OR 1=1 --` into the box and sees the orders of every customer.

The database was not broken into, and it followed its instructions exactly. How did that text become an instruction, and why do parameterised queries stop it for good?

<!-- answer -->

**Short answer:** the program built its SQL by gluing the customer's text into the middle of a command. The database receives one string and cannot tell which part you wrote and which part a stranger wrote. This is **SQL injection**. A **parameterised query** sends the command with a gap in it, and the value separately. The command is already understood before the value is used, so the value can only ever be data.

## Start from the problem

A program has to put two things together: a command, which the programmer writes, and a value, which the user supplies. The easy way is to join the strings:

```python
sql = "SELECT id, item FROM orders WHERE user_id = 42 AND item = '" + text + "'"
```

```java
String sql = "SELECT id, item FROM orders WHERE user_id = 42 AND item = '" + text + "'";
```

```rust
let sql = format!("SELECT id, item FROM orders WHERE user_id = 42 AND item = '{text}'");
```

With `Mouse` this works. But SQL uses the quote character `'` to mark where text ends, and the user may type that character too. Even an honest search for `O'Brien mug` fails with a syntax error. The attack is the same fault, used with intent.

The obvious answer is to clean the input: remove quotes, or **escape** them (write them in a special way that means "just a character"). Correct escaping can work, but it has to happen in every place, for every kind of value, with rules that differ between databases. And a number has no quotes around it: in `WHERE id = ` followed by `42 OR 1=1`, there is no quote to clean.

Cleaning tries to make a mixture safe. It is better not to mix.

## Follow the attack

The table holds two orders of customer 42 and one of customer 43. I ran both versions in SQLite. The user types `x' OR 1=1 --`, and the glued string becomes:

```sql
SELECT id, item FROM orders WHERE user_id = 42 AND item = 'x' OR 1=1 --'
```

Read it as the database does:

| Part | Meaning |
|---|---|
| `user_id = 42 AND item = 'x'` | The user's quote has closed the text early |
| `OR 1=1` | Now read as SQL. It is true for every row |
| `--` | Starts a comment, so the leftover quote is ignored |

The check on `user_id` is still there, but it no longer matters.

| Typed text | Glued string returns | Parameterised query returns |
|---|---|---|
| `Mouse` | Order 2 | Order 2 |
| `x' OR 1=1 --` | Orders 1, 2 and 3 | Nothing |
| `x' UNION SELECT id, email FROM users --` | Every user's email address | Nothing |
| `O'Brien mug` | A syntax error | Nothing, because there is no such order |

The third row shows how bad it gets. `UNION` adds the result of a second query, so the attacker can read a different table.

## Why the parameter works

```python
sql = "SELECT id, item FROM orders WHERE user_id = 42 AND item = ?"
db.execute(sql, (text,))      # the text travels beside the command, not inside it
```

```java
String sql = "SELECT id, item FROM orders WHERE user_id = 42 AND item = ?";
PreparedStatement query = db.prepareStatement(sql);
query.setString(1, text);     // the text travels beside the command, not inside it
ResultSet rows = query.executeQuery();
```

```rust
// with the rusqlite crate
let sql = "SELECT id, item FROM orders WHERE user_id = 42 AND item = ?";
let mut query = db.prepare(sql)?;
let rows = query.query([text])?;   // the text travels beside the command, not inside it
```

Before a database runs SQL, it **parses** it: it reads the characters and works out the structure. Here the structure is "two conditions, both must be true, and the second compares `item` with one value that comes later".

Only after that is the value put in the gap. Nobody reads it as SQL again, so its quotes and its `OR` are ordinary characters. The database simply looks for an item whose name is `x' OR 1=1 --`, and there is none.

That is the difference: escaping tries to recognise every dangerous text, while a parameter never asks whether the text is dangerous.

Some client libraries can imitate this by escaping the values themselves and sending one string. PHP's PDO does so for MySQL by default. Done by a maintained library it is far safer than your own cleaning, but the separation then happens in the library and not in the database.

## What parameters cannot do

A gap can hold a **value**, not a piece of structure. `SELECT * FROM ?` is a syntax error. `ORDER BY ?` runs in SQLite but does not sort by the column you named, because the database sees a constant text.

If users may choose the sort column, compare their choice with a fixed list you wrote, such as `date` and `price`, and put in **your** text, never theirs.

As a second line of defence, give the application's database account only the rights it needs. That does not stop an injection, but it limits the damage.

## A common mistake

Believing that an ORM (a library that writes SQL for you) makes injection impossible. Its normal methods use parameters, but nearly all ORMs also accept raw SQL. If you glue strings together there, the hole is back.

## Say it in one breath

"SQL injection happens when user input is glued into the SQL text, so a quote can end the value and the rest is read as code. A parameterised query fixes the structure first and sends the value separately, so it can only be data. Escaping by hand is weak, because one forgotten place is enough. Column and table names can't be parameters, so I pick those from a fixed list."
