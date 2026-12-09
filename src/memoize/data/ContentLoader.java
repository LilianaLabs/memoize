package memoize.data;

import memoize.model.BugTask;
import memoize.model.Card;
import memoize.model.CardData;
import memoize.model.ChoiceTask;
import memoize.model.CompileTask;
import memoize.model.Course;
import memoize.model.Module;
import memoize.model.OutputTask;
import memoize.model.TheoryCard;
import memoize.model.WriteTask;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Reads the course from the text files in the content folder.
 *
 * File format (one file = one module):
 *   MODULE 4 | static vs instance | subtitle
 *   @OUTPUT m4-out1          ← start of a card: type and id
 *   title: The shared counter
 *   code:                     ← a key with nothing after ":" starts a block of lines
 *   ...lines...
 *   answer: 1 2 2             ← a key with a value is one line
 *   @END                      ← end of the card
 */
public class ContentLoader {

    private static final Set<String> KEYS = Set.of(
            "title", "text", "prompt", "code", "answer", "compiles", "option", "correct",
            "hint", "explain", "fix", "solution", "check", "link", "line", "lines", "skill", "input", "setup");
    private static final Pattern KEY_LINE = Pattern.compile("^([a-z]+):\\s?(.*)$");

    public static Course load(Path folder) throws IOException {
        List<Path> files;
        try (Stream<Path> stream = Files.list(folder)) {
            files = stream.filter(p -> p.toString().endsWith(".txt")).sorted().toList();
        }
        Course course = new Course();
        for (Path file : files) {
            readModule(Files.readAllLines(file), course);
        }
        return course;
    }

    private static void readModule(List<String> lines, Course course) {
        Module module = null;
        CardData data = null;
        String blockKey = null;
        List<String> block = new ArrayList<>();

        for (String line : lines) {
            if (data == null) {
                // outside a card: module header or the start of a card
                if (line.startsWith("MODULE ")) {
                    String[] parts = line.split("\\|");
                    int number = Integer.parseInt(parts[0].replace("MODULE", "").trim());
                    String title = parts.length > 1 ? parts[1].trim() : "";
                    String subtitle = parts.length > 2 ? parts[2].trim() : "";
                    module = new Module(number, title, subtitle);
                    course.addModule(module);
                } else if (line.startsWith("@") && module != null) {
                    String[] head = line.substring(1).trim().split("\\s+");
                    data = new CardData();
                    data.type = head[0];
                    data.id = head.length > 1 ? head[1] : head[0];
                    data.module = module.getNumber();
                }
                continue;
            }

            if (line.trim().equals("@END")) {
                saveBlock(data, blockKey, block);
                Card card = createCard(data);
                if (card != null) {
                    module.add(card); // card types made for the phone (e.g. PARSONS) are skipped here
                }
                data = null;
                blockKey = null;
                block = new ArrayList<>();
                continue;
            }

            Matcher m = KEY_LINE.matcher(line);
            if (m.matches() && KEYS.contains(m.group(1))) {
                saveBlock(data, blockKey, block);
                block = new ArrayList<>();
                String key = m.group(1);
                String value = m.group(2).trim();
                if (value.isEmpty()) {
                    blockKey = key;
                } else {
                    blockKey = null;
                    setValue(data, key, value);
                }
            } else if (blockKey != null) {
                block.add(line);
            }
        }
    }

    private static void saveBlock(CardData data, String key, List<String> block) {
        if (key == null) {
            return;
        }
        int end = block.size();
        while (end > 0 && block.get(end - 1).isBlank()) {
            end--;
        }
        setValue(data, key, String.join("\n", block.subList(0, end)));
    }

    private static void setValue(CardData d, String key, String value) {
        switch (key) {
            case "title" -> d.title = value;
            case "text", "prompt" -> d.prompt = value;
            case "code" -> d.code = value;
            case "answer" -> d.answer = value;
            case "compiles" -> d.compiles = value;
            case "option" -> d.options.add(value);
            case "correct" -> d.correct = value;
            case "hint" -> d.hints.add(value);
            case "explain" -> d.explain = value;
            case "fix" -> d.fix = value;
            case "solution" -> d.solution = value;
            case "check" -> d.checks.add(value);
            case "link" -> d.link = value;
            default -> { }
        }
    }

    /** The "factory": turns raw data into the right kind of card. */
    private static Card createCard(CardData data) {
        return switch (data.type) {
            case "THEORY" -> new TheoryCard(data);
            case "OUTPUT" -> new OutputTask(data);
            case "COMPILE" -> new CompileTask(data);
            case "CHOICE" -> new ChoiceTask(data);
            case "BUG" -> new BugTask(data);
            case "WRITE" -> new WriteTask(data);
            default -> null;
        };
    }
}
