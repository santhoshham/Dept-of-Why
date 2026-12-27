+++
title = "What happens if you change an object after using it as a key in a hash map?"
difficulty = "medium"
important = false
tags = ["hash-map", "hashing", "immutability"]
author = "santhosh"

[[points]]
say = "The entry is usually lost: a lookup no longer finds it, though it is still inside the map"
words = ["lost|not find|cannot find|can t find|never find|no longer find|missing|unreachable"]

[[points]]
say = "The slot was chosen from the old hash, and the map does not move the entry"
words = ["old hash|old slot|old bucket|original|does not move|not moved|stays|wrong slot|wrong bucket"]

[[points]]
say = "The new contents give a new hash, so the map looks in a different slot"
words = ["new hash|different hash|hash changes|hash changed|different slot|different bucket|new slot"]

[[points]]
say = "Use immutable keys, or remove the entry, change it and add it again"
words = ["immutable|unchang|never change|not change|read only|frozen|remove"]

[why]
reason = "A hash map silently trusts you not to change its keys, and most people learn this only after a confusing bug."
satisfies = "It shows the hidden condition behind fast lookup: the hash of a key must stay the same while it is stored."
adds = "You can explain a lookup that fails for the very same object, and choose keys that cannot cause it."
importance = "Without it, you would know how a hash map finds a key but not the one everyday action that breaks it."
+++

You store a user object as a key in a hash map. Its hash is calculated from the user's name. Later, somebody renames the user.

You look the user up again with the very same object, and the map says it is not there. Why?

<!-- answer -->

**Short answer:** the map put the entry in a slot chosen from the **old** name. After the rename, the object's hash is different, so the map looks in a different slot and finds nothing. The entry is still inside the map, but it is lost. Keys must not change while they are in the map.

## Start from the problem

A hash map is fast because it does not search. It turns the key into a number (the **hash**), uses that number to pick a slot, and looks only there. This works on one condition: the key must give the same hash at lookup as when it was stored.

What could a map do about a key that changes?

- **Search every slot when a lookup fails.** Then every "not here" answer costs a full search, which is exactly what the map exists to avoid.
- **Be told about each change.** Every object would have to know which maps hold it and warn them each time a field changes. Ordinary objects do not do that.
- **Keep its own full copy of the key.** That is safe, but copying a large object on every insert is slow. In Java and Python the map keeps a reference to your object instead.

So the usual design takes the cheap way out: the map trusts you not to change the key. Here is what happens when you do.

## Follow the rename

Say the map has 8 slots. As a toy hash, add up the character codes of the name; the slot is the remainder after dividing by 8. "sam" gives 321 and slot 1, and "max" gives 326 and slot 6.

| Step | Name in the object | Slot calculated now | Where the entry really is |
|---|---|---|---|
| 1. Store the user | `"sam"` | 1 | 1 |
| 2. Look the user up | `"sam"` | 1 | 1 (found) |
| 3. Rename the user | `"max"` | 6 | 1 (nothing moved) |
| 4. Look the user up | `"max"` | 6 | 1 (not found) |

The map has no idea that step 3 happened. Nobody tells it that the object changed, so the entry stays in slot 1.

## Try it

```python
class User:
    def __init__(self, name):
        self.name = name

    def __hash__(self):
        return sum(ord(c) for c in self.name)   # the toy hash: depends on the name

    def __eq__(self, other):
        return self.name == other.name

user = User("sam")
ages = {user: 30}

print(user in ages)          # True
user.name = "max"            # the key changes inside the map
print(user in ages)          # False: the very same object is not found
print(User("sam") in ages)   # False: right slot, but the names differ now
print(len(ages))             # 1: the entry is still there
```

```java
import java.util.*;

class Main {
    static class User {
        String name;
        User(String name) { this.name = name; }

        @Override public int hashCode() {
            return name.chars().sum();                    // the toy hash: depends on the name
        }
        @Override public boolean equals(Object other) {
            return other instanceof User u && name.equals(u.name);
        }
    }

    public static void main(String[] args) {
        User user = new User("sam");
        Map<User, Integer> ages = new HashMap<>();
        ages.put(user, 30);
        System.out.println(ages.containsKey(user));              // true
        user.name = "max";                                       // the key changes inside the map
        System.out.println(ages.containsKey(user));              // false: the very same object is not found
        System.out.println(ages.containsKey(new User("sam")));   // false: right slot, but the names differ now
        System.out.println(ages.size());                         // 1: the entry is still there
    }
}
```

```rust
use std::cell::RefCell;
use std::collections::{hash_map::DefaultHasher, HashMap};
use std::hash::BuildHasherDefault;
use std::rc::Rc;

// Rust stops you from changing a key. RefCell and Rc go around that protection, to show why it exists.
#[derive(PartialEq, Eq)]
struct User { name: RefCell<String> }

impl std::hash::Hash for User {
    fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
        self.name.borrow().hash(state);                  // the hash depends on the name
    }
}

fn user(name: &str) -> Rc<User> {
    Rc::new(User { name: RefCell::new(name.to_string()) })
}

fn main() {
    let sam = user("sam");
    // a hasher without a random seed, so every run prints the same
    let mut ages: HashMap<Rc<User>, i32, BuildHasherDefault<DefaultHasher>> = HashMap::default();
    ages.insert(sam.clone(), 30);
    println!("{}", ages.contains_key(&sam));             // true
    *sam.name.borrow_mut() = "max".to_string();          // the key changes inside the map
    println!("{}", ages.contains_key(&sam));             // false: the very same object is not found
    println!("{}", ages.contains_key(&user("sam")));     // false: right slot, but the names differ now
    println!("{}", ages.len());                          // 1: the entry is still there
}
```

The third line is the interesting one. A fresh `User("sam")` goes to the correct slot, but the key stored there now says `"max"`, so the comparison fails. Neither the old name nor the new name finds the entry.

## Why this bug is nasty

- **No error appears.** The lookup just says "not found".
- **You can get duplicates.** Store the renamed user again and the map now holds the same object twice.
- **It leaks memory.** A cache with such keys keeps entries that nobody can reach by key.
- **It can come and go.** Two hashes can lead to the same slot by luck. If you use Python's built-in `hash(self.name)` in the example, its results change from run to run, and now and then the renamed user **is** found. A test may pass today and fail tomorrow.

## How to avoid it

1. **Use immutable keys**, meaning values that cannot change after they are created: strings, numbers, or a Java `record` with simple fields. This is one reason strings cannot be changed in Java and Python.
2. **Use a stable id as the key**, such as the user id, not the whole object.
3. **If the key must change,** remove the entry first, change the object, then add it again.

Some languages help. Python refuses to use a list as a key: `TypeError: unhashable type: 'list'`. In Rust, the map owns its keys and does not let you modify them in the normal way.

## A common mistake

Thinking the fix is to change `equals` or `__eq__`. The map never gets that far, because it is already looking in the wrong slot.

## Say it in one breath

"The map picked a slot from the key's old hash. After the change the key has a new hash, so the lookup goes to a different slot and the entry is lost, even though it is still in the map. That is why keys should be immutable, or you remove the entry, change it and insert it again."
