# Memoize

*Java you won't forget.*

[![Check course](https://github.com/LilianaLabs/memoize/actions/workflows/check-course.yml/badge.svg)](https://github.com/LilianaLabs/memoize/actions/workflows/check-course.yml)

**memoize** (verb): what a program does when it remembers a result so it never has to compute it again.
This app does the same for my head.

A Java trainer I made for myself, because the courses I tried felt slow and paywalled,
and I needed practice, not just theory.

It mixes short theory with tasks (trace the output, will it compile, find the bug,
build the code from lines, write it yourself) and uses spaced repetition:
what I forget comes back sooner, what I know comes back rarely.
A mistake brings a *different* task on the same idea, and missed "mix" tasks
send the older topic back for review.

Built with AI as my teacher and pair programmer.

## Use it

- **Looks like an IDE:** project tree = course, files = tasks, the Run console gives feedback.
- **Phone:** open https://lilianalabs.github.io/memoize/ in Safari and choose *Add to Home Screen*. Works offline.
- **Laptop:** open https://lilianalabs.github.io/memoize/ (or double-click `Memoize.command` to run it locally).
- **Terminal version (Java):** double-click `Memoize Console.command`, or run `./run.sh`.

Progress is saved only on the device you use.

## What is inside

```
docs/                 the app (HTML, CSS, JavaScript), served by GitHub Pages
  content/            THE COURSE: one text file per module, shared by both apps
  js/                 app.js (screens), engine.js (Leitner, checking, XP), content.js (reads the course)
src/memoize/          the Java console version
  model/              Card (abstract) + 6 card types, Module, Course
  data/               ContentLoader, Storage
  ui/                 ConsoleUI (colors, frames, code highlighting)
  app/                Main, StudySession, Screens, Stats
```

## Quality checks

`tools/ContentCheck.java` re-solves the whole course: it compiles and runs every
"trace the output" task and compares the output with the answer, checks every
"will it compile" claim with javac, compiles every model solution and every
"build the code" order, and checks ids, links, options and bug lines.
GitHub Actions runs it on every push.

```bash
java tools/ContentCheck.java
```

## Modules

1. Scanner: reading input
2. Arrays
3. Classes & objects
4. Constructors & this
5. public, private & getters
6. static vs instance
7. Calling another class
8. Files & packages (Bank, stage 1)

## Roadmap

- More basics: types, operators, loops, Strings, methods
- OOP: overloading, inheritance, polymorphism, abstract classes, interfaces, exceptions, enum
- **Programmer thinking:** exam-style word problems (shop, library, game club, vending machine)
  broken into classes, fields and methods step by step
- Real code checking on the laptop: write code, press Run, see the tests pass
- Topic decks by date instead of by session
- An AI helper for "explain this to me" moments

## License

- Code: [MIT](LICENSE)
- Course content (`docs/content/`): [CC BY-NC 4.0](docs/content/LICENSE.md)
- Sounds: "Interface Sounds" by [Kenney](https://kenney.nl), CC0
