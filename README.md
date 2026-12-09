# Recall

A small Java console app I made for myself: a spaced-repetition trainer for Java OOP.
It shows theory and tasks ("trace the output", "will it compile?", "find the bug", "write it")
and uses the Leitner method, so what I forget comes back sooner and what I know comes back rarely.

Built with AI as my teacher. Standard Java only, no libraries.

## Run

```bash
./run.sh
```

Or open the folder in IntelliJ and run `recall.app.Main` (working directory: this folder).
Colors look best in the macOS Terminal.

## Map of the house

```
src/recall/
  app/    Main (front door: menu), StudySession (one lesson), Screens (menu rooms), Stats (numbers)
  model/  Card (abstract) + 6 kinds of cards, Module, Course, CardData
  data/   ContentLoader (reads content/*.txt), Storage (saves progress to data/)
  ui/     ConsoleUI (all colors, frames, code highlighting)
content/  the course: one text file per module, written by hand
data/     my progress (created on first run, not in Git)
```

## Kinds of cards (polymorphism)

| Class | Task | Checked by |
|---|---|---|
| TheoryCard | read a short rule | me |
| OutputTask | type what the code prints | the app |
| CompileTask | will it compile? y / n | the app |
| ChoiceTask | a, b, c or d | the app |
| BugTask | find the bug, compare with the fix | me |
| WriteTask | write code, compare with a model solution and checklist | me |

## Leitner boxes

Box 1 every session, box 2 every 2nd, box 3 every 4th, box 4 every 8th, box 5 every 16th.
Right answer: one box up. Wrong answer: back to box 1.
A "mix" task that goes wrong also sends the older topic it is linked to back to box 1.
A new module opens when 80% of the tasks in the previous one are in box 2 or higher.

## Roadmap

- v0.1 (now): modules 1–5, built-in hints
- v0.2: modules 6–12 (inheritance, polymorphism, abstract, interfaces, exceptions, enum)
- v0.3: dates instead of sessions (LocalDate), topic decks
- v1.0: an AI helper that explains a task when I am stuck
