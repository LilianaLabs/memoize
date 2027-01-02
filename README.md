# Memoize

*Java you won't forget.*

[![Check course](https://github.com/LilianaLabs/memoize/actions/workflows/check-course.yml/badge.svg)](https://github.com/LilianaLabs/memoize/actions/workflows/check-course.yml)

**memoize** (verb): what a program does when it remembers a result so it never has to compute it again.
This app does the same for my head.

**Theory without practice is nothing.**

Before my second Java course I had to go over everything again. I had the textbook,
but not enough practice. So I built my own trainer: a short piece of theory,
then tasks right after it.

It mixes short theory with tasks (trace the output, will it compile, find the bug,
build the code from lines, write it yourself) and uses spaced repetition:
what I forget comes back sooner, what I know comes back rarely.
A mistake brings a *different* task on the same idea, and missed "mix" tasks
send the older topic back for review.

## Who did what

- **Me:** the idea, the format of the tasks, the look and the decisions along the way.
- **AI (Claude):** wrote the code and the tasks with me, as my teacher and pair programmer.
- **Checking:** the Java compiler re-checks the code tasks on every push.

The interface and code are in English, the explanations are in Russian.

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

21 modules, 185 cards, every example taken from a real task (a shop, a cash desk, a library, a bank).

| Basics | Objects | OOP | Beyond |
|---|---|---|---|
| 1. Variables, types & operators | 7. Classes & objects | 13. Method overloading | 18. Exceptions |
| 2. Conditions & loops | 8. Constructors & this | 14. Inheritance: extends & super | 19. Enum |
| 3. Strings | 9. public, private & getters | 15. Overriding & polymorphism | 20. ArrayList & HashMap |
| 4. Methods | 10. static vs instance | 16. Abstract classes | |
| 5. Scanner: reading input | 11. Calling another class | 17. Interfaces | |
| 6. Arrays | 12. Files & packages | | 21. Programmer thinking: word problems |

## Roadmap

- Real code checking on the laptop: write code, press Run, see the tests pass
- Topic decks by date instead of by session
- Automatic sync with an account (a sync link already works, no server)
- An AI helper for "explain this to me" moments

## License

- Code: [MIT](LICENSE)
- Course content (`docs/content/`): [CC BY-NC 4.0](docs/content/LICENSE.md)
- Sounds: "Interface Sounds" by [Kenney](https://kenney.nl), CC0
