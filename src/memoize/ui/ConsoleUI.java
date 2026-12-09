package memoize.ui;

import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;
import java.util.Set;

/**
 * The designer of the house: every color, frame and line on the screen comes from here.
 * Other classes never print colors themselves, they ask ConsoleUI.
 *
 * Everything here is static: there is only one screen, so we never need a ConsoleUI object.
 */
public final class ConsoleUI {

    private ConsoleUI() {
        // no objects: this class is a toolbox of static methods
    }

    /** Width of the text area inside a frame. */
    public static final int WIDTH = 64;

    // ── Palette ─────────────────────────────────────────────
    public static final String TIFFANY = rgb(10, 186, 181);
    public static final String TIFFANY_DEEP = rgb(8, 112, 109);
    public static final String LIME = rgb(166, 226, 46);
    public static final String TEXT = rgb(224, 232, 230);
    public static final String GREY = rgb(128, 138, 136);
    public static final String DARK = rgb(58, 68, 67);
    public static final String ROSE = rgb(255, 112, 132);

    public static final String RESET = "\u001B[0m";
    public static final String BOLD = "\u001B[1m";
    public static final String ITALIC = "\u001B[3m";

    private static final Scanner IN = new Scanner(System.in);

    private static final Set<String> KEYWORDS = Set.of(
            "class", "public", "private", "protected", "static", "final", "void",
            "int", "double", "boolean", "char", "long", "String", "new", "return",
            "this", "super", "if", "else", "for", "while", "true", "false", "null",
            "extends", "implements", "abstract", "interface", "import", "package");

    // ── Colors ──────────────────────────────────────────────

    /** Builds an ANSI "true color" code: the terminal paints the next text in (r, g, b). */
    public static String rgb(int r, int g, int b) {
        return "\u001B[38;2;" + r + ";" + g + ";" + b + "m";
    }

    /** A color between Tiffany (t = 0) and lime (t = 1). */
    public static String gradient(double t) {
        double k = Math.max(0, Math.min(1, t));
        int r = (int) Math.round(10 + (166 - 10) * k);
        int g = (int) Math.round(186 + (226 - 186) * k);
        int b = (int) Math.round(181 + (46 - 181) * k);
        return rgb(r, g, b);
    }

    // ── Basic output ────────────────────────────────────────

    public static void clear() {
        System.out.print("\u001B[H\u001B[2J");
        System.out.flush();
    }

    public static void pause(int millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public static void blank() {
        System.out.println();
    }

    public static void line(String text) {
        System.out.println("  " + text + RESET);
    }

    /** Prints text letter by letter, like someone typing. */
    public static void typewriter(String text, String color, int millisPerChar) {
        System.out.print("  " + color);
        for (char ch : text.toCharArray()) {
            System.out.print(ch);
            System.out.flush();
            pause(millisPerChar);
        }
        System.out.println(RESET);
    }

    // ── Logo ────────────────────────────────────────────────

    private static final String[][] GLYPHS = {
            // M
            {"███    ███ ", "████  ████ ", "██ ████ ██ ", "██  ██  ██ ", "██      ██ "},
            // E
            {"███████ ", "██      ", "█████   ", "██      ", "███████ "},
            // O
            {" ██████  ", "██    ██ ", "██    ██ ", "██    ██ ", " ██████  "},
            // I
            {"██ ", "██ ", "██ ", "██ ", "██ "},
            // Z
            {"███████ ", "   ███  ", "  ███   ", " ███    ", "███████ "},
    };
    private static final int[] WORD = {0, 1, 0, 2, 3, 4, 1}; // M E M O I Z E

    /** The big MEMOIZE logo, painted with a Tiffany → lime gradient from left to right. */
    public static void logo(boolean animated) {
        for (int row = 0; row < 5; row++) {
            StringBuilder plain = new StringBuilder();
            for (int letter : WORD) {
                plain.append(GLYPHS[letter][row]);
            }
            String text = plain.toString();
            StringBuilder painted = new StringBuilder("  ");
            for (int col = 0; col < text.length(); col++) {
                char ch = text.charAt(col);
                if (ch == ' ') {
                    painted.append(' ');
                } else {
                    painted.append(gradient(col / (double) (text.length() - 1))).append(ch);
                }
            }
            System.out.println(painted + RESET);
            if (animated) {
                pause(70);
            }
        }
    }

    // ── Frames ──────────────────────────────────────────────

    /** ╭─ left ─────────── right ─╮ */
    public static void frameTop(String left, String right) {
        System.out.println("  " + TIFFANY_DEEP + "╭" + labelledRule(left, right) + "╮" + RESET);
    }

    /** ╰──────────────── right ─╯ */
    public static void frameBottom(String right) {
        System.out.println("  " + TIFFANY_DEEP + "╰" + labelledRule("", right) + "╯" + RESET);
    }

    /** One line inside a frame, padded so the right border stays straight. */
    public static void frameLine(String content) {
        String fitted = fit(content, WIDTH);
        int pad = WIDTH - visibleLength(fitted);
        System.out.println("  " + TIFFANY_DEEP + "│ " + RESET + fitted + " ".repeat(Math.max(0, pad))
                + TIFFANY_DEEP + " │" + RESET);
    }

    public static void frameEmpty() {
        frameLine("");
    }

    /** Text inside a frame, wrapped to the frame width. Lines starting with 4 spaces are shown as code. */
    public static void frameText(String text, String color) {
        for (String paragraph : text.split("\n", -1)) {
            if (paragraph.startsWith("    ")) {
                frameLine("  " + highlight(paragraph.substring(4)));
                continue;
            }
            for (String row : wrap(paragraph, WIDTH)) {
                frameLine(color + row + RESET);
            }
        }
    }

    /** Java code inside a frame: line numbers and syntax colors. */
    public static void frameCode(String code) {
        String[] rows = code.split("\n", -1);
        for (int i = 0; i < rows.length; i++) {
            String number = GREY + String.format("%2d", i + 1) + "  " + RESET;
            frameLine(number + highlight(rows[i].replace("\t", "    ")));
        }
    }

    private static String labelledRule(String left, String right) {
        int inner = WIDTH + 2;
        String l = left.isEmpty() ? "" : " " + left + TIFFANY_DEEP + " ";
        String r = right.isEmpty() ? "" : " " + right + TIFFANY_DEEP + " ";
        int dashes = inner - 1 - visibleLength(l) - visibleLength(r) - 1;
        return "─" + l + "─".repeat(Math.max(1, dashes)) + r + "─";
    }

    // ── Code highlighting ───────────────────────────────────

    /** Paints one line of Java: keywords Tiffany, strings and numbers lime, comments grey. */
    public static String highlight(String line) {
        StringBuilder out = new StringBuilder();
        int i = 0;
        while (i < line.length()) {
            char ch = line.charAt(i);
            if (ch == '/' && i + 1 < line.length() && line.charAt(i + 1) == '/') {
                out.append(GREY).append(ITALIC).append(line.substring(i)).append(RESET);
                break;
            } else if (ch == '"') {
                int end = line.indexOf('"', i + 1);
                if (end < 0) {
                    end = line.length() - 1;
                }
                out.append(LIME).append(line, i, end + 1).append(RESET);
                i = end + 1;
            } else if (Character.isDigit(ch)) {
                int j = i;
                while (j < line.length() && (Character.isDigit(line.charAt(j)) || line.charAt(j) == '.')) {
                    j++;
                }
                out.append(LIME).append(line, i, j).append(RESET);
                i = j;
            } else if (Character.isJavaIdentifierStart(ch)) {
                int j = i;
                while (j < line.length() && Character.isJavaIdentifierPart(line.charAt(j))) {
                    j++;
                }
                String word = line.substring(i, j);
                String color = KEYWORDS.contains(word) ? TIFFANY + BOLD : TEXT;
                out.append(color).append(word).append(RESET);
                i = j;
            } else {
                out.append(TEXT).append(ch).append(RESET);
                i++;
            }
        }
        return out.toString();
    }

    // ── Little widgets ──────────────────────────────────────

    /** A bar that fills from Tiffany to lime. */
    public static String progressBar(double fraction, int width) {
        int filled = (int) Math.round(Math.max(0, Math.min(1, fraction)) * width);
        StringBuilder bar = new StringBuilder();
        for (int k = 0; k < width; k++) {
            if (k < filled) {
                bar.append(gradient(k / (double) Math.max(1, width - 1))).append("█");
            } else {
                bar.append(DARK).append("░");
            }
        }
        return bar + RESET;
    }

    /** ●●○○○ shows which Leitner box a card is in. */
    public static String boxDots(int box, int maxBox) {
        StringBuilder dots = new StringBuilder();
        for (int k = 1; k <= maxBox; k++) {
            dots.append(k <= box ? TIFFANY + "●" : DARK + "○");
        }
        return dots + RESET;
    }

    public static void menuItem(String key, String label, String note) {
        System.out.println("   " + TIFFANY_DEEP + "[" + LIME + BOLD + key + RESET + TIFFANY_DEEP + "]" + RESET
                + "  " + TEXT + label + RESET + (note.isEmpty() ? "" : "   " + GREY + ITALIC + note + RESET));
    }

    public static void success(String text) {
        System.out.println("  " + LIME + BOLD + "✔ " + RESET + LIME + text + RESET);
    }

    public static void error(String text) {
        System.out.println("  " + ROSE + BOLD + "✘ " + RESET + ROSE + text + RESET);
    }

    public static void hint(String label, String text) {
        List<String> rows = wrap(text, WIDTH - 4);
        System.out.println("  " + TIFFANY + "◆ " + label + RESET);
        for (String row : rows) {
            System.out.println("    " + TEXT + ITALIC + row + RESET);
        }
    }

    public static void note(String text) {
        for (String row : wrap(text, WIDTH + 2)) {
            System.out.println("  " + GREY + row + RESET);
        }
    }

    // ── Input ───────────────────────────────────────────────

    /** Shows a prompt and returns what the user typed (trimmed). Returns "q" if input ends. */
    public static String ask(String label) {
        System.out.print("  " + LIME + "›" + RESET + " " + GREY + label + RESET + " ");
        System.out.flush();
        if (!IN.hasNextLine()) {
            return "q";
        }
        return IN.nextLine().trim();
    }

    public static void waitEnter(String label) {
        ask(label);
    }

    // ── Text helpers ────────────────────────────────────────

    /** Length as you see it on screen: color codes take no space. */
    public static int visibleLength(String s) {
        String plain = s.replaceAll("\u001B\\[[0-9;]*m", "");
        return plain.codePointCount(0, plain.length());
    }

    /** Cuts a too long (colored) line and adds … so frames never break. */
    private static String fit(String s, int width) {
        if (visibleLength(s) <= width) {
            return s;
        }
        StringBuilder out = new StringBuilder();
        int visible = 0;
        int i = 0;
        while (i < s.length() && visible < width - 1) {
            if (s.charAt(i) == '\u001B') {
                int end = s.indexOf('m', i);
                out.append(s, i, end + 1);
                i = end + 1;
            } else {
                out.append(s.charAt(i));
                visible++;
                i++;
            }
        }
        return out + "…" + RESET;
    }

    /** Splits a paragraph into lines no longer than width, without cutting words. */
    public static List<String> wrap(String paragraph, int width) {
        List<String> rows = new ArrayList<>();
        if (paragraph.isBlank()) {
            rows.add("");
            return rows;
        }
        StringBuilder current = new StringBuilder();
        for (String word : paragraph.trim().split("\\s+")) {
            if (current.length() > 0 && current.length() + 1 + word.length() > width) {
                rows.add(current.toString());
                current.setLength(0);
            }
            if (current.length() > 0) {
                current.append(' ');
            }
            current.append(word);
        }
        rows.add(current.toString());
        return rows;
    }
}
