package memoize.model;

/** "Will it compile?": answer yes or no, then read why. */
public class CompileTask extends Card {

    private final boolean compiles;

    public CompileTask(CardData data) {
        super(data, "Will this code compile?");
        this.compiles = data.compiles.trim().toLowerCase().startsWith("y");
    }

    @Override
    public String typeLabel() {
        return "WILL IT COMPILE?";
    }

    @Override
    public String instruction() {
        return "Type y (yes) or n (no).";
    }

    @Override
    public boolean isAutoChecked() {
        return true;
    }

    @Override
    public boolean isValidAnswer(String input) {
        return toBoolean(input) != null;
    }

    @Override
    public boolean check(String input) {
        Boolean answer = toBoolean(input);
        return answer != null && answer == compiles;
    }

    @Override
    public String solution() {
        return compiles ? "Yes, it compiles." : "No, it does not compile.";
    }

    /** Returns true / false, or null if the input is not y/n. Accepts Russian too. */
    private static Boolean toBoolean(String input) {
        String s = input.trim().toLowerCase();
        if (s.equals("y") || s.equals("yes") || s.equals("д") || s.equals("да")) {
            return true;
        }
        if (s.equals("n") || s.equals("no") || s.equals("н") || s.equals("нет")) {
            return false;
        }
        return null;
    }
}
