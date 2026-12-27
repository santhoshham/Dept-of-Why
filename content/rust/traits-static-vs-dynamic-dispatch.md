+++
title = "Why does Rust give you two ways to call a trait method, generics and dyn?"
difficulty = "medium"
important = false
tags = ["traits", "generics", "dispatch"]
author = "santhosh"

[[points]]
say = "A trait is a named set of methods that a type can implement, like an interface"
words = ["interface|implement|set of methods|shared behavio|contract|methods a type|methods that a type|methods that types"]

[[points]]
say = "Generics use static dispatch: the compiler builds a separate copy of the function for each type"
words = ["monomorph|copy|copies|version|each type|every type|per type|specializ|specialis|duplicat"]

[[points]]
say = "So the method is chosen at compile time: the call is direct and can be inlined, which is fast"
words = ["compile|inlin|direct|zero cost|fast|no overhead|statically|build time"]

[[points]]
say = "dyn uses dynamic dispatch: one copy of the function, and each call finds the method in a vtable at runtime"
words = ["vtable|v-table|virtual|runtime|run time|while the program runs|fat pointer|looked up|lookup|look up|indirect"]

[[points]]
say = "dyn is a little slower, but it lets one collection hold values of different types"
words = ["different types|mixed|heterogen|collection|vec|list|several types|multiple types|many types|plugin|stored together|known at runtime|known only at runtime"]

[why]
reason = "The same method call can compile in two very different ways, and Rust makes you choose."
satisfies = "Understanding how Rust shares code between types, and the price of each way."
adds = "You can decide between generics and dyn by weighing speed, program size and flexibility."
importance = "Readers would copy one style without knowing that the other exists or when it fits better."
+++

What is a trait in Rust?

Explain the difference between writing `fn draw<T: Shape>(shape: &T)` and `fn draw(shape: &dyn Shape)`, and when you would choose each.

<!-- answer -->

**Short answer:** a trait is a named set of methods that a type can implement, like an interface in Java. `fn draw<T: Shape>(shape: &T)` uses **static dispatch**: the compiler knows the real type at every call and builds a separate copy of `draw` for each type. `fn draw(shape: &dyn Shape)` uses **dynamic dispatch**: there is one copy of `draw`, and the method to run is looked up while the program runs.

**Dispatch** means deciding which function body a call such as `shape.area()` actually runs.

## Start from the problem

You want one function, `draw`, that works for circles, squares and shapes nobody has written yet. Two things stand in the way.

**First, what may `draw` assume?** It must know that the shape has an `area` method, without knowing the type. So we need a way to say "any type that can do this". That is a **trait**.

**Second, a CPU can only jump to an address.** `shape.area()` has to become "jump to this exact code", but `Circle` and `Square` have different code. Somebody must choose the address, and there are only two moments to do it:

- **While compiling.** Then the compiler must know the exact type at each call, so it makes one version of `draw` per type.
- **While running.** Then one version of `draw` is enough, but the value must bring along the addresses of its own methods.

Rust gives you both and makes you write which one you want, because they have different costs.

## One program with both kinds

The two functions are named `draw_static` and `draw_dyn` here so they can sit in one file.

```rust
use std::f64::consts::PI;

trait Shape {
    fn area(&self) -> f64;              // every Shape must provide this method
}

struct Circle(f64);                     // holds the radius
struct Square(f64);                     // holds the side length

impl Shape for Circle {
    fn area(&self) -> f64 { PI * self.0 * self.0 }
}
impl Shape for Square {
    fn area(&self) -> f64 { self.0 * self.0 }
}

// Static dispatch: T is replaced by the real type when the program is compiled.
fn draw_static<T: Shape>(shape: &T) {
    println!("area = {}", shape.area());
}

// Dynamic dispatch: accepts any Shape, and finds its area() at runtime.
fn draw_dyn(shape: &dyn Shape) {
    println!("area = {}", shape.area());
}

fn main() {
    draw_static(&Circle(1.0));          // prints "area = 3.141592653589793"
    draw_static(&Square(2.0));          // prints "area = 4"
    draw_dyn(&Circle(1.0));             // same output, reached a different way
    draw_dyn(&Square(2.0));

    // Two different types in one Vec: only possible with dyn.
    let shapes: Vec<Box<dyn Shape>> = vec![Box::new(Circle(1.0)), Box::new(Square(2.0))];
    for shape in &shapes {
        draw_dyn(shape.as_ref());       // as_ref() turns the Box into a &dyn Shape
    }
}
```

`trait Shape` lists what every shape must be able to do. Each `impl Shape for ...` block is one type's own way of doing it.

## Static dispatch: what the compiler does

`main` calls `draw_static` with a `Circle` and with a `Square`. So the compiler writes two versions of the function, as if you had written one that takes `&Circle` and another that takes `&Square`. This copying is called **monomorphization**.

Each copy knows exactly which `area` it calls. The call is a direct jump to that method, and the compiler can even paste the body of `area` into the caller (this is called **inlining**). That makes static dispatch as fast as code written by hand for each type.

The cost is size: one copy per type means a larger program file and a longer compile time.

## Dynamic dispatch: what happens at runtime

There is only one `draw_dyn`, and it cannot know which type it will receive. So `&dyn Shape` is a **fat pointer**, made of two pointers side by side:

- one pointer to the data (the `Circle` or the `Square`), and
- one pointer to a **vtable**: a small table, built by the compiler once for each type, that holds the addresses of that type's methods.

Follow the call `draw_dyn(&Circle(1.0))`:

1. The caller builds the fat pointer: the address of the circle, and the address of the vtable for `Circle` as a `Shape`.
2. Inside `draw_dyn`, the call `shape.area()` follows the vtable pointer and reads the entry for `area`.
3. That entry holds the address of `Circle`'s `area`, so the program jumps there and passes the data pointer as `self`.
4. The method returns `PI * 1.0 * 1.0`, which is about 3.14.

With `&Square(2.0)` the steps are the same, but the vtable pointer leads to `Square`'s table, so `Square`'s `area` runs and returns 4.

The lookup itself is a small cost. The bigger cost is that the compiler usually cannot inline the call, because it does not know which method will run.

What you get in return is the `Vec` at the end of the program. A `Vec<T>` holds one single type, so `vec![Circle(1.0), Square(2.0)]` does not compile. `Vec<Box<dyn Shape>>` works, because every element has the same type: a `Box` (a pointer to a value on the heap) that holds "some `Shape`".

## Side by side

| Question | Static: `T: Shape` | Dynamic: `dyn Shape` |
|---|---|---|
| When is the method chosen? | When the program is compiled | While the program runs |
| How is the method called? | Directly, and it can be inlined | Through the vtable, and it usually cannot be inlined |
| How many copies of the function are compiled? | One for each type it is used with | One |
| Can one `Vec` hold different types? | No | Yes |
| Size of the reference on a 64-bit machine | 8 bytes (one pointer) | 16 bytes (two pointers) |

## When to choose each

- **Use generics by default.** They are the fastest, and the compiler keeps full knowledge of the type.
- **Use `dyn Trait` when the type is only known at runtime, or when different types must be stored together.** Examples are a list of different shapes, plugins loaded by name, or an error value that can be any error type (`Box<dyn Error>`).

## What an interviewer may ask next

- **Can every trait be used as `dyn Trait`?** No. If a trait has a method with its own generic parameter, or a method that returns `Self`, the compiler cannot build a vtable for it. This rule is called **dyn compatibility**. Its older name is **object safety**.
- **Why is `dyn Shape` always behind a pointer?** Different types that implement `Shape` can have different sizes, so `dyn Shape` alone has no known size. It always sits behind a pointer such as `&`, `Box` or `Arc`.

## A common mistake

Thinking that `fn draw(shape: &impl Shape)` is dynamic dispatch. It is not. `impl Shape` in a parameter is a shorter way to write the generic version, so it is static dispatch. Only the `dyn` keyword gives dynamic dispatch.

## Say it in one breath

"A trait is a set of methods that a type promises to implement. With generics the compiler makes one copy of the function for each concrete type, so calls are direct and can be inlined: that is static dispatch. With `dyn Trait` there is one function and each call goes through a vtable at runtime, which is a little slower but lets me put different types in one collection."
