+++
title = "Your program saved the file without an error. Why can the data still be lost when the power fails?"
difficulty = "medium"
important = false
tags = ["files", "storage", "durability", "caching", "fsync"]
author = "santhosh"

[[points]]
say = "A successful write only means the kernel has copied the data into RAM"
words = ["ram|memory|page cache", "kernel|operating system"]

[[points]]
say = "This is done because disks are slow, and many small writes can be joined into fewer large ones"
words = ["slow|faster|quick|speed", "disk|drive"]

[[points]]
say = "RAM loses its contents without power, so data not yet on the drive is gone"
words = ["power"]

[[points]]
say = "fsync waits until the data has been sent to the drive, which is safer but much slower"
words = ["fsync|sync"]

[[points]]
say = "To replace a file safely, write a new file, fsync it, then rename it over the old one"
words = ["renam|replac|swap", "new file|temp|second file|another file"]

[why]
reason = "The write call reports success before the data is safe, so a careful program that checks every error can still lose work."
satisfies = "It covers the bargain the operating system makes with slow storage: speed now in exchange for a short time at risk."
adds = "You can say which copies of your data survive a program crash and which survive a power cut, and save a file safely."
importance = "Without it, readers would treat a successful write as a promise, and find out about the gap only after losing data."
+++

A program writes three hours of work to a file. The write reports success. Two seconds later the power fails, and after the restart the file is empty.

The program checked for errors and found none. Where was the data?

<!-- answer -->

**Short answer:** it was in RAM. When a program writes to a file, the **kernel**, the core of the operating system, copies the data into its own memory and reports success at once. It sends the data to the drive later. RAM loses its contents without power. A program that needs certainty must ask for it, with a call named `fsync`, and wait.

## Start from the problem

Drives are far slower than RAM. Suppose each write had to reach the drive before the program could continue. A program that writes a log one line at a time would wait for the drive at each line and do almost nothing else.

- **Tell programs to write less often.** Then every programmer has to solve the same problem again, and programs still cannot combine their writes with each other.
- **Buy a faster drive.** It helps, but even a fast SSD is much slower than copying to RAM.

The kernel sees all writes from all programs. If it keeps them in RAM for a moment, it can join many small writes into a few large ones. If a program changes the same part ten times, only the last version needs to be written. The kernel can also answer a later read straight from RAM.

So the kernel says "done" early. This is a good deal nearly always. The cost is a short time in which "saved" is not yet true.

## Where the data waits

The kernel's copy of file data in RAM is the **page cache**. It is one of several stops:

| Stop | How the data moves on | Survives a program crash? | Survives a power cut? |
|---|---|---|---|
| 1. The program's own buffer | `flush` | No | No |
| 2. The kernel's page cache | `fsync`, or the kernel does it later | Yes | No |
| 3. The drive's own small cache | The drive writes it out | Yes | Only if the drive protects it |
| 4. The storage itself | It has arrived | Yes | Yes |

On Linux, with common settings, data can wait at stop 2 for around 30 seconds.

## Watch data get lost

A program crash is easy to try. This one stops suddenly after writing 19 bytes:

```python
import os, sys

f = open("draft.txt", "w")
f.write("three hours of work")     # 19 bytes, into the program's own buffer
if sys.argv[1] == "flush":
    f.flush()                      # hand them to the kernel
os._exit(1)                        # stop at once, with no clean-up
```

```java
import java.io.*;

class Main {
    public static void main(String[] args) throws IOException {
        Writer f = new BufferedWriter(new FileWriter("draft.txt"));
        f.write("three hours of work");    // 19 bytes, into the program's own buffer
        if (args[0].equals("flush")) {
            f.flush();                     // hand them to the kernel
        }
        Runtime.getRuntime().halt(1);      // stop at once, with no clean-up
    }
}
```

```rust
use std::{env, fs::File, io::{BufWriter, Write}, process};

fn main() -> std::io::Result<()> {
    let mut f = BufWriter::new(File::create("draft.txt")?);
    f.write_all(b"three hours of work")?;             // 19 bytes, into the program's own buffer
    if env::args().nth(1).as_deref() == Some("flush") {
        f.flush()?;                                   // hand them to the kernel
    }
    process::exit(1);                                 // stop at once: f is never cleaned up
}
```

| Run with | Size of `draft.txt` afterwards | Why |
|---|---|---|
| `none` | 0 bytes | The data was at stop 1 and disappeared with the program |
| `flush` | 19 bytes | The kernel had it, and the kernel did not crash |

After a power cut, the second file could be empty as well, because stop 2 is also RAM.

## What certainty costs

I timed writing 4 KB on an Apple Silicon Mac. The middle value of many runs was:

| What the program waits for | Time |
|---|---|
| The kernel has it (`write`) | About 5 microseconds |
| The drive has received it (`fsync`) | About 30 microseconds |
| The drive has stored it (`F_FULLFSYNC`) | About 3,900 microseconds |

The last step is hundreds of times slower than the first, which is why it is not the default. The table also shows a trap. On macOS, `fsync` does not make the drive empty its own cache, so you need `F_FULLFSYNC`. On Linux, `fsync` normally asks the drive to do that too.

## Saving a file safely

Writing over the only good copy is dangerous, because a crash in the middle leaves half a file. So keep the old copy until the new one is safe:

```python
import os

def save(path, text):
    temp = path + ".tmp"
    with open(temp, "w") as f:
        f.write(text)
        f.flush()                  # program -> kernel
        os.fsync(f.fileno())       # kernel -> drive, and wait
    os.replace(temp, path)         # put the new file in place, in one step
```

```java
import java.io.*;
import java.nio.file.*;

static void save(String path, String text) throws IOException {
    Path temp = Path.of(path + ".tmp");
    try (FileOutputStream f = new FileOutputStream(temp.toFile())) {
        f.write(text.getBytes("UTF-8"));   // program -> kernel: this stream has no buffer of its own
        f.getFD().sync();                  // kernel -> drive, and wait
    }
    Files.move(temp, Path.of(path), StandardCopyOption.ATOMIC_MOVE);   // put the new file in place, in one step
}
```

```rust
use std::{fs::{self, File}, io::{self, Write}};

fn save(path: &str, text: &str) -> io::Result<()> {
    let temp = format!("{path}.tmp");
    let mut f = File::create(&temp)?;
    f.write_all(text.as_bytes())?;     // program -> kernel: File has no buffer of its own
    f.sync_all()?;                     // kernel -> drive, and wait
    drop(f);                           // close it
    fs::rename(&temp, path)            // put the new file in place, in one step
}
```

After a crash you should find the complete old file or the complete new one. To be sure that the **rename** itself survives a power cut on Linux, call `fsync` on the folder too.

Do this for data you cannot lose. For a cache or a temporary file it is wasted time.

## A common wrong answer

"I closed the file, so it is on the disk." Closing hands the data to the kernel, which is only stop 2. It does not wait for the drive.

## Say it in one breath

"A successful write only means the kernel has copied the data into RAM. It does this because drives are slow and small writes can be joined together. If the power fails before the data reaches the drive, it is lost. fsync waits for the drive, which is safer but slower, and to replace a file safely you write a new file, fsync it and rename it over the old one."
