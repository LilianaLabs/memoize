package memoize.model;

import java.util.List;

/** "Write it": you write real code yourself, then compare with a model solution and a checklist. */
public class WriteTask extends Card {

    private final String modelSolution;
    private final List<String> checklist;

    public WriteTask(CardData data) {
        super(data, "Write the code.");
        this.modelSolution = data.solution;
        this.checklist = List.copyOf(data.checks);
    }

    @Override
    public String typeLabel() {
        return "WRITE IT";
    }

    @Override
    public String instruction() {
        return "Write it in IntelliJ or on paper. Press Enter when you are done.";
    }

    @Override
    public boolean isAutoChecked() {
        return false;
    }

    @Override
    public String solution() {
        return "One possible solution:";
    }

    @Override
    public String revealCode() {
        return modelSolution;
    }

    @Override
    public List<String> checklist() {
        return checklist;
    }
}
