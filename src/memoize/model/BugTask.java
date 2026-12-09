package memoize.model;

/** "Find the bug": you look for the mistake, then compare with the fix and grade yourself. */
public class BugTask extends Card {

    private final String fix;

    public BugTask(CardData data) {
        super(data, "Find the bug.");
        this.fix = data.fix;
    }

    @Override
    public String typeLabel() {
        return "FIND THE BUG";
    }

    @Override
    public String instruction() {
        return "Find it in your head (or fix it in IntelliJ), then press Enter.";
    }

    @Override
    public boolean isAutoChecked() {
        return false;
    }

    @Override
    public String solution() {
        return "The fix:";
    }

    @Override
    public String revealCode() {
        return fix;
    }
}
