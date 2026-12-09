import javax.tools.JavaCompiler;
import javax.tools.ToolProvider;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Checks the whole course in docs/content, like a teacher who re-solves every task before class:
 *
 *  - TRACE THE OUTPUT: compiles and runs the code, the printed output must match the answer
 *  - WILL IT COMPILE:  compiles the code, the result must match yes / no
 *  - BUILD THE CODE:   the lines in the right order must compile
 *  - WRITE IT:         the model solution must compile
 *  - every card:       has a title, valid links, a correct option that exists, a bug line inside the code
 *
 * Run from the project folder:   java tools/ContentCheck.java
 * Exit code 0 = all good, 1 = something is wrong (GitHub Actions shows a red ✘).
 */
public class ContentCheck {

    static final Set<String> KEYS = Set.of("title", "text", "prompt", "code", "answer", "compiles", "option", "correct",
            "hint", "explain", "fix", "solution", "check", "link", "line", "lines", "skill", "input", "setup");
    static final Pattern KEY_LINE = Pattern.compile("^([a-z]+):\\s?(.*)$");
    static final Pattern MAIN_MARK = Pattern.compile("^// in (Main\\.)?main:\\s*$");
    static final Pattern FILE_MARK = Pattern.compile("^// file: (\\S+\\.java)\\s*$");

    static int passed = 0;
    static final List<String> failures = new ArrayList<>();

    public static void main(String[] args) throws Exception {
        Path folder = Path.of(args.length > 0 ? args[0] : "docs/content");
        List<Map<String, Object>> cards = new ArrayList<>();
        try (Stream<Path> files = Files.list(folder)) {
            for (Path f : files.filter(p -> p.toString().endsWith(".txt")).sorted().toList()) {
                cards.addAll(parse(Files.readAllLines(f), f.getFileName().toString()));
            }
        }
        Set<String> ids = new HashSet<>();
        for (Map<String, Object> c : cards) {
            if (!ids.add(id(c))) fail(c, "duplicate id");
        }
        for (Map<String, Object> c : cards) {
            checkStructure(c, ids);
            checkCode(c);
        }
        System.out.println();
        System.out.println("  " + cards.size() + " cards, " + passed + " checks passed, " + failures.size() + " failed");
        if (!failures.isEmpty()) {
            System.out.println();
            failures.forEach(f -> System.out.println("  ✘ " + f));
            System.exit(1);
        }
        System.out.println("  ✔ BUILD SUCCESSFUL: the course is correct");
    }

    // ── structure ──────────────────────────────────────────

    static void checkStructure(Map<String, Object> c, Set<String> ids) {
        String type = str(c, "type");
        ok(c, !str(c, "title").isBlank(), "has no title");
        if (!str(c, "link").isBlank()) ok(c, ids.contains(str(c, "link")), "links to unknown id " + str(c, "link"));
        if (type.equals("CHOICE")) {
            int index = str(c, "correct").isBlank() ? -1 : str(c, "correct").trim().charAt(0) - 'a';
            ok(c, index >= 0 && index < list(c, "option").size(), "correct option does not exist");
        }
        if (type.equals("BUG") && !str(c, "line").isBlank()) {
            int lines = str(c, "code").split("\n", -1).length;
            for (String n : str(c, "line").split(",")) {
                int line = Integer.parseInt(n.trim());
                ok(c, line >= 1 && line <= lines, "bug line " + line + " is outside the code");
            }
        }
        if (type.equals("OUTPUT")) ok(c, !str(c, "answer").isBlank(), "has no answer");
        if (type.equals("COMPILE")) ok(c, !str(c, "compiles").isBlank(), "does not say if it compiles");
    }

    // ── code ───────────────────────────────────────────────

    static void checkCode(Map<String, Object> c) throws Exception {
        switch (str(c, "type")) {
            case "OUTPUT" -> {
                Program p = Program.from(join(str(c, "setup"), str(c, "code")));
                Result r = p.compileAndRun(str(c, "input"));
                if (!r.compiled) { fail(c, "does not compile:\n" + indent(r.errors)); return; }
                if (!r.error.isBlank()) { fail(c, "crashed while running:\n" + indent(r.error)); return; }
                ok(c, normalize(r.output).equals(normalize(str(c, "answer"))),
                        "prints \"" + r.output.strip() + "\" but the answer says \"" + str(c, "answer") + "\"");
            }
            case "COMPILE" -> {
                boolean expected = str(c, "compiles").trim().toLowerCase().startsWith("y");
                Result r = Program.from(join(str(c, "setup"), str(c, "code"))).compile();
                ok(c, r.compiled == expected, expected
                        ? "the card says it compiles, but javac says:\n" + indent(r.errors)
                        : "the card says it does NOT compile, but it compiles");
            }
            case "PARSONS" -> {
                Result r = Program.from(join(str(c, "setup"), str(c, "lines"))).compile();
                ok(c, r.compiled, "the right order does not compile:\n" + indent(r.errors));
            }
            case "WRITE" -> {
                Result r = Program.from(join(str(c, "setup"), str(c, "solution"))).compile();
                ok(c, r.compiled, "the model solution does not compile:\n" + indent(r.errors));
            }
            default -> { }
        }
    }

    /** Turns a snippet from a card into real Java files. */
    static class Program {
        final Map<String, String> files = new LinkedHashMap<>(); // path → source
        String mainClass;

        static Program from(String code) {
            Program p = new Program();
            List<String> lines = List.of(code.split("\n", -1));
            if (lines.stream().anyMatch(l -> FILE_MARK.matcher(l).matches())) {
                p.splitFiles(lines);
            } else if (code.contains("static void main")) {
                String name = className(code, "Main");
                p.files.put(name + ".java", code);
                p.mainClass = name;
            } else {
                p.wrapInMain(lines);
            }
            return p;
        }

        /** "// file: bank/Account.java" markers: several files and packages. */
        void splitFiles(List<String> lines) {
            String path = null;
            StringBuilder body = new StringBuilder();
            for (String line : lines) {
                Matcher m = FILE_MARK.matcher(line);
                if (m.matches()) {
                    if (path != null) files.put(path, body.toString());
                    path = m.group(1);
                    body.setLength(0);
                } else if (path != null) {
                    body.append(line).append('\n');
                }
            }
            if (path != null) files.put(path, body.toString());
            for (Map.Entry<String, String> f : files.entrySet()) {
                if (f.getValue().contains("static void main")) {
                    mainClass = f.getKey().replace(".java", "").replace('/', '.');
                }
            }
        }

        /** Classes before "// in main:" stay classes, the lines after it go into main(). */
        void wrapInMain(List<String> lines) {
            int mark = -1;
            for (int i = 0; i < lines.size(); i++) if (MAIN_MARK.matcher(lines.get(i)).matches()) mark = i;
            List<String> decls = new ArrayList<>();
            List<String> body = new ArrayList<>();
            if (mark >= 0) {
                decls.addAll(lines.subList(0, mark));
                body.addAll(lines.subList(mark + 1, lines.size()));
            } else if (lines.stream().filter(l -> !l.isBlank()).findFirst().orElse("").matches("^(public )?(abstract |final )?(class|interface|enum) .*")) {
                decls.addAll(lines);
            } else {
                body.addAll(lines);
            }
            StringBuilder src = new StringBuilder("import java.util.Scanner;\n\n");
            for (String d : decls) src.append(d.replaceFirst("^public ((abstract |final )?(class|interface|enum) )", "$1")).append('\n');
            src.append("\npublic class Main {\n    public static void main(String[] args) throws Exception {\n");
            for (String b : body) src.append("        ").append(b).append('\n');
            src.append("    }\n}\n");
            files.put("Main.java", src.toString());
            mainClass = "Main";
        }

        Result compile() throws IOException {
            Path dir = Files.createTempDirectory("memoize-check");
            List<String> paths = new ArrayList<>();
            for (Map.Entry<String, String> f : files.entrySet()) {
                Path file = dir.resolve(f.getKey());
                Files.createDirectories(file.getParent());
                Files.writeString(file, f.getValue());
                paths.add(file.toString());
            }
            JavaCompiler javac = ToolProvider.getSystemJavaCompiler();
            ByteArrayOutputStream err = new ByteArrayOutputStream();
            List<String> argsList = new ArrayList<>(List.of("-d", dir.resolve("out").toString(), "-Xlint:none", "-nowarn"));
            argsList.addAll(paths);
            int code = javac.run(null, OutputStream.nullOutputStream(), err, argsList.toArray(new String[0]));
            Result r = new Result();
            r.dir = dir;
            r.compiled = code == 0;
            r.errors = firstLines(err.toString(StandardCharsets.UTF_8).replace(dir + "/", ""), 4);
            return r;
        }

        Result compileAndRun(String input) throws Exception {
            Result r = compile();
            if (!r.compiled || mainClass == null) return r;
            Process p = new ProcessBuilder("java", "-cp", r.dir.resolve("out").toString(), mainClass).start();
            p.getOutputStream().write((input.isEmpty() ? "" : input + "\n").getBytes(StandardCharsets.UTF_8));
            p.getOutputStream().close();
            if (!p.waitFor(10, TimeUnit.SECONDS)) {
                p.destroyForcibly();
                r.error = "timed out after 10 s";
                return r;
            }
            r.output = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            r.error = firstLines(new String(p.getErrorStream().readAllBytes(), StandardCharsets.UTF_8), 3);
            deleteTree(r.dir);
            return r;
        }
    }

    static class Result {
        Path dir;
        boolean compiled;
        String errors = "", output = "", error = "";
    }

    // ── parsing the course (same rules as the apps) ─────────

    static List<Map<String, Object>> parse(List<String> lines, String file) {
        List<Map<String, Object>> cards = new ArrayList<>();
        Map<String, Object> card = null;
        String blockKey = null;
        List<String> block = new ArrayList<>();
        for (String line : lines) {
            if (card == null) {
                if (line.startsWith("@")) {
                    String[] head = line.substring(1).trim().split("\\s+");
                    card = new LinkedHashMap<>();
                    card.put("type", head[0]);
                    card.put("id", head.length > 1 ? head[1] : head[0]);
                    card.put("file", file);
                }
                continue;
            }
            if (line.trim().equals("@END")) {
                save(card, blockKey, block);
                cards.add(card);
                card = null;
                blockKey = null;
                block = new ArrayList<>();
                continue;
            }
            Matcher m = KEY_LINE.matcher(line);
            if (m.matches() && KEYS.contains(m.group(1))) {
                save(card, blockKey, block);
                block = new ArrayList<>();
                if (m.group(2).trim().isEmpty()) {
                    blockKey = m.group(1);
                } else {
                    blockKey = null;
                    put(card, m.group(1), m.group(2).trim());
                }
            } else if (blockKey != null) {
                block.add(line);
            }
        }
        return cards;
    }

    static void save(Map<String, Object> card, String key, List<String> block) {
        if (key == null) return;
        int end = block.size();
        while (end > 0 && block.get(end - 1).isBlank()) end--;
        put(card, key, String.join("\n", block.subList(0, end)));
    }

    @SuppressWarnings("unchecked")
    static void put(Map<String, Object> card, String key, String value) {
        if (key.equals("option") || key.equals("hint") || key.equals("check")) {
            ((List<String>) card.computeIfAbsent(key, k -> new ArrayList<String>())).add(value);
        } else {
            card.put(key, value);
        }
    }

    // ── helpers ────────────────────────────────────────────

    static String str(Map<String, Object> c, String key) {
        Object v = c.get(key);
        return v instanceof String s ? s : "";
    }

    @SuppressWarnings("unchecked")
    static List<String> list(Map<String, Object> c, String key) {
        Object v = c.get(key);
        return v instanceof List<?> l ? (List<String>) l : List.of();
    }

    static String id(Map<String, Object> c) {
        return str(c, "id");
    }

    static void ok(Map<String, Object> c, boolean condition, String problem) {
        if (condition) passed++;
        else fail(c, problem);
    }

    static void fail(Map<String, Object> c, String problem) {
        failures.add(str(c, "file") + " · " + id(c) + " (" + str(c, "type") + "): " + problem);
    }

    static String join(String setup, String code) {
        return setup.isBlank() ? code : setup + "\n" + code;
    }

    static String normalize(String s) {
        return s.replace("\"", "").trim().replaceAll("\\s+", " ").toLowerCase();
    }

    static String className(String code, String fallback) {
        Matcher m = Pattern.compile("public\\s+class\\s+(\\w+)").matcher(code);
        return m.find() ? m.group(1) : fallback;
    }

    static String firstLines(String text, int n) {
        return String.join("\n", text.lines().filter(l -> !l.isBlank()).limit(n).toList());
    }

    static String indent(String text) {
        return text.lines().map(l -> "      " + l).reduce((a, b) -> a + "\n" + b).orElse("");
    }

    static void deleteTree(Path dir) {
        try (Stream<Path> walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
        } catch (IOException ignored) {
            // temp files: the OS cleans them up anyway
        }
    }
}
