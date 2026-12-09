package memoize.model;

/** "Trace the output": read the code and type exactly what it prints. */
public class OutputTask extends Card {

    private final String expected;

    public OutputTask(CardData data) {
        super(data, "What will this code print?");
        this.expected = data.answer;
    }

    @Override
    public String typeLabel() {
        return "TRACE THE OUTPUT";
    }

    @Override
    public String instruction() {
        return "Type the output on one line.";
    }

    @Override
    public boolean isAutoChecked() {
        return true;
    }

    @Override
    public boolean check(String input) {
        return normalize(input).equals(normalize(expected));
    }

    @Override
    public String solution() {
        return "It prints:  " + expected;
    }

    /** Extra spaces, quotes and letter case should not make a right answer wrong. */
    private static String normalize(String text) {
        return text.replace("\"", "").trim().replaceAll("\\s+", " ").toLowerCase();
    }
}
