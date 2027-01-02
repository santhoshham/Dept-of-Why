+++
title = "How do undo and redo work in an editor, and why does typing something new remove redo?"
difficulty = "easy"
important = false
tags = ["stack", "fundamentals"]
author = "santhosh"

[[points]]
say = "Undo reverses the most recent action first, so the actions are kept on a stack"
words = ["stack|last in"]

[[points]]
say = "Undone actions move to a second stack, and redo takes them back from there"
words = ["second stack|two stacks|another stack|other stack|redo stack"]

[[points]]
say = "Each action stores what is needed to reverse it, not a copy of the document"
words = ["reverse|opposite|inverse|how to undo|command", "action|change|edit|step"]

[[points]]
say = "A new action clears the redo stack"
words = ["clear|empt|thrown away|throw away|delete the redo|discard"]

[why]
reason = "Everybody knows that redo vanishes after typing something new, but few have asked why it has to."
satisfies = "It shows a stack being chosen because of the order in which changes depend on each other, not because a book says so."
adds = "You can design undo and redo yourself: what to store for each action, where to keep it, and when to throw it away."
importance = "It is the clearest everyday use of a stack; without it the reader would not see why reversing changes demands last in, first out."
+++

You type three words, press Ctrl+Z twice and one word is left. Press redo and a word comes back. But if you type something new after an undo, redo stops working.

Which data structure is behind this, and why does redo disappear?

<!-- answer -->

**Short answer:** the editor keeps two **stacks**, one for undo and one for redo. Every action goes on the undo stack. Undo takes the newest action off, reverses it and puts it on the redo stack. A new action empties the redo stack, because those old steps no longer fit the document.

## Start from the problem

When an editor changes text, the old text is gone. To go back, something must be kept.

The simplest plan is a **copy of the whole document** before every change. It works, but a 5 MB file with 1,000 edits would need about 5 GB if every copy is complete. Almost all of each copy is the same as the one before. So keep only **the change**, with enough information to reverse it.

Now the order matters. Type `one `, then `two ` after it. The second change says "4 characters inserted at position 4", and that position is only right while `one ` is still there. Remove `one ` first and the note about `two ` points to the wrong place. Each change was built on the ones before it, so the **newest must be reversed first**.

A **stack** gives exactly this order. It is a pile: you add on top and take from the top, so the last thing in is the first thing out.

## Follow it

The document starts empty. The top of each stack is on the right.

| You do | Document | Undo stack | Redo stack |
|---|---|---|---|
| type `one ` | `one ` | one | empty |
| type `two ` | `one two ` | one, two | empty |
| type `three ` | `one two three ` | one, two, three | empty |
| undo | `one two ` | one, two | three |
| undo | `one ` | one | three, two |
| redo | `one two ` | one, two | three |
| type `new ` | `one two new ` | one, two, new | **empty** |

In the last step, "three" is thrown away. It was an edit made straight after "two", and now something else is in that place. Redoing it could put text in the wrong position.

## What is stored for each action?

Each entry must hold everything needed to go back. "Inserted `two ` at position 4" is reversed by "delete 4 characters at position 4". For a deletion, you must store the deleted text, or you could not bring it back.

This is known as the **command pattern**: every action is an object that knows how to do itself and how to undo itself.

```python
class Editor:
    def __init__(self):
        self.text = ""
        self.undo_stack = []
        self.redo_stack = []

    def insert(self, position, new):
        self._apply(position, new)
        self.undo_stack.append((position, new))   # enough to reverse it later
        self.redo_stack.clear()                   # the old future is gone

    def _apply(self, position, new):
        self.text = self.text[:position] + new + self.text[position:]

    def undo(self):
        if not self.undo_stack:
            return                                # nothing to undo
        position, new = self.undo_stack.pop()     # newest action first
        self.text = self.text[:position] + self.text[position + len(new):]
        self.redo_stack.append((position, new))

    def redo(self):
        if not self.redo_stack:
            return
        position, new = self.redo_stack.pop()
        self._apply(position, new)
        self.undo_stack.append((position, new))

editor = Editor()
editor.insert(0, "one ")
editor.insert(4, "two ")
editor.undo()
print(editor.text)       # one
editor.redo()
print(editor.text)       # one two
editor.undo()
editor.insert(4, "new ")
editor.redo()            # does nothing: the redo stack was cleared
print(editor.text)       # one new
```

```java
import java.util.*;

class Main {
    record Insert(int position, String added) {}

    static class Editor {
        StringBuilder text = new StringBuilder();
        Deque<Insert> undoStack = new ArrayDeque<>();
        Deque<Insert> redoStack = new ArrayDeque<>();

        void insert(int position, String added) {
            text.insert(position, added);
            undoStack.push(new Insert(position, added));   // enough to reverse it later
            redoStack.clear();                             // the old future is gone
        }

        void undo() {
            if (undoStack.isEmpty()) return;               // nothing to undo
            Insert last = undoStack.pop();                 // newest action first
            text.delete(last.position(), last.position() + last.added().length());
            redoStack.push(last);
        }

        void redo() {
            if (redoStack.isEmpty()) return;
            Insert next = redoStack.pop();
            text.insert(next.position(), next.added());
            undoStack.push(next);
        }
    }

    public static void main(String[] args) {
        Editor editor = new Editor();
        editor.insert(0, "one ");
        editor.insert(4, "two ");
        editor.undo();
        System.out.println(editor.text);   // one
        editor.redo();
        System.out.println(editor.text);   // one two
        editor.undo();
        editor.insert(4, "new ");
        editor.redo();                     // does nothing: the redo stack was cleared
        System.out.println(editor.text);   // one new
    }
}
```

```rust
#[derive(Default)]
struct Editor {
    text: String,
    undo_stack: Vec<(usize, String)>,
    redo_stack: Vec<(usize, String)>,
}

impl Editor {
    fn insert(&mut self, position: usize, new: &str) {
        self.text.insert_str(position, new);
        self.undo_stack.push((position, new.to_string()));   // enough to reverse it later
        self.redo_stack.clear();                             // the old future is gone
    }

    fn undo(&mut self) {
        if let Some((position, new)) = self.undo_stack.pop() {   // newest action first
            self.text.replace_range(position..position + new.len(), "");
            self.redo_stack.push((position, new));
        }                                                    // otherwise nothing to undo
    }

    fn redo(&mut self) {
        if let Some((position, new)) = self.redo_stack.pop() {
            self.text.insert_str(position, &new);
            self.undo_stack.push((position, new));
        }
    }
}

fn main() {
    let mut editor = Editor::default();
    editor.insert(0, "one ");
    editor.insert(4, "two ");
    editor.undo();
    println!("{}", editor.text);   // one
    editor.redo();
    println!("{}", editor.text);   // one two
    editor.undo();
    editor.insert(4, "new ");
    editor.redo();                 // does nothing: the redo stack was cleared
    println!("{}", editor.text);   // one new
}
```

## Details real editors add

- **Grouping.** Undoing one letter at a time is annoying, so letters typed quickly are joined into one action.
- **A limit.** Many editors drop the oldest actions after some number, so memory does not grow forever.
- **A tree instead of two stacks.** Vim and Emacs do not throw the old future away; you can still get back to it.
- **Several people at once.** In a shared document, undo should reverse **your** last change and not somebody else's. Two simple stacks are not enough for that.

## A common mistake

Forgetting to clear the redo stack after a new action. It seems to work until somebody presses undo, types and then presses redo. Then old text appears in the wrong place.

## Say it in one breath

"The editor keeps actions on a stack, because undo reverses the last one first. Each action stores the change and how to reverse it. An undone action moves to a second stack, so redo can bring it back, and any new action clears that redo stack because the old steps no longer fit."
