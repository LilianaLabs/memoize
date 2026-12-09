package memoize.model;

/** A short rule to read before the tasks. You decide yourself if you understood it. */
public class TheoryCard extends Card {

    public TheoryCard(CardData data) {
        super(data, "");
    }

    @Override
    public String typeLabel() {
        return "THEORY";
    }

    @Override
    public String instruction() {
        return "Read it carefully, then press Enter.";
    }

    @Override
    public boolean isAutoChecked() {
        return false;
    }

    @Override
    public String solution() {
        return "";
    }

    /** Reading a rule is not a skill yet: only tasks count for unlocking the next module. */
    @Override
    public boolean countsForMastery() {
        return false;
    }
}
