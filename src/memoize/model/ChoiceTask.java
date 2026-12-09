package memoize.model;

import java.util.ArrayList;
import java.util.List;

/** A question with options a, b, c, d. */
public class ChoiceTask extends Card {

    private final List<String> options;
    private final char correctLetter;

    public ChoiceTask(CardData data) {
        super(data, "Choose the right answer.");
        this.options = List.copyOf(data.options);
        this.correctLetter = data.correct.trim().toLowerCase().charAt(0);
    }

    @Override
    public String typeLabel() {
        return "CHOOSE";
    }

    @Override
    public String instruction() {
        return "Type a letter: " + lettersRange() + ".";
    }

    @Override
    public boolean isAutoChecked() {
        return true;
    }

    @Override
    public boolean isValidAnswer(String input) {
        String s = input.trim().toLowerCase();
        return s.length() == 1 && s.charAt(0) >= 'a' && s.charAt(0) < 'a' + options.size();
    }

    @Override
    public boolean check(String input) {
        return input.trim().toLowerCase().charAt(0) == correctLetter;
    }

    @Override
    public String solution() {
        return "Right answer:  " + correctLetter + ")  " + options.get(correctLetter - 'a');
    }

    /** The options become extra lines under the question: "a)  ...". */
    @Override
    public List<String> extraLines() {
        List<String> lines = new ArrayList<>();
        for (int i = 0; i < options.size(); i++) {
            lines.add((char) ('a' + i) + ")  " + options.get(i));
        }
        return lines;
    }

    private String lettersRange() {
        StringBuilder letters = new StringBuilder();
        for (int i = 0; i < options.size(); i++) {
            if (i > 0) {
                letters.append(", ");
            }
            letters.append((char) ('a' + i));
        }
        return letters.toString();
    }
}
