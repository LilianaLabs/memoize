package memoize.model;

import java.util.List;

/**
 * One card of the course. It is ABSTRACT: there is no "just a card",
 * there are concrete kinds of cards (theory, trace the output, will it compile...).
 *
 * Every kind decides for itself how to check an answer: that is polymorphism.
 * The card also remembers its Leitner box, so it knows when it should come back.
 */
public abstract class Card {

    public static final int MAX_BOX = 5;

    private final String id;
    private final int module;
    private final String title;
    private final String prompt;
    private final String code;
    private final List<String> hints;
    private final String explanation;
    private final String linkedId;

    // progress (changes while you study)
    private int box;              // 0 = never seen, 1..5 = Leitner boxes
    private int correct;
    private int wrong;
    private int lastSession = -1;

    protected Card(CardData data, String defaultPrompt) {
        this.id = data.id;
        this.module = data.module;
        this.title = data.title;
        this.prompt = data.prompt.isBlank() ? defaultPrompt : data.prompt;
        this.code = data.code;
        this.hints = List.copyOf(data.hints);
        this.explanation = data.explain;
        this.linkedId = data.link;
    }

    // ── What each kind of card must say about itself ────────

    /** Short label shown on the frame, e.g. "TRACE THE OUTPUT". */
    public abstract String typeLabel();

    /** What the user should do, e.g. "Type the output on one line". */
    public abstract String instruction();

    /** true = the app checks the answer itself; false = you check yourself (y/n). */
    public abstract boolean isAutoChecked();

    /** The correct answer in a few words, shown after you answer. */
    public abstract String solution();

    // ── Behaviour that kinds of cards MAY change (override) ──

    /** Is the input even a possible answer? (e.g. only y/n for "will it compile") */
    public boolean isValidAnswer(String input) {
        return true;
    }

    /** Checks an answer. Only auto-checked cards override this. */
    public boolean check(String input) {
        return false;
    }

    /** Extra lines under the question, e.g. answer options. */
    public List<String> extraLines() {
        return List.of();
    }

    /** Code shown after the answer: a fix or a model solution. */
    public String revealCode() {
        return "";
    }

    /** Things to compare your own solution with. */
    public List<String> checklist() {
        return List.of();
    }

    public boolean countsForMastery() {
        return true;
    }

    // ── Leitner logic ───────────────────────────────────────

    /** Right answer: the card moves one box up (a new card jumps straight to box 2). */
    public void markCorrect(int session) {
        correct++;
        box = Math.min(MAX_BOX, Math.max(box, 1) + 1);
        lastSession = session;
    }

    /** Wrong answer: back to box 1, it will come again next session. */
    public void markWrong(int session) {
        wrong++;
        box = 1;
        lastSession = session;
    }

    /** Used when a "mix" task shows you forgot an older topic. */
    public void sendBackToFirstBox(int session) {
        if (box > 1) {
            box = 1;
            lastSession = session;
        }
    }

    /** Box 1: every session, box 2: every 2nd, box 3: every 4th, box 4: every 8th, box 5: every 16th. */
    public static int intervalFor(int box) {
        return 1 << (box - 1);
    }

    public boolean isNew() {
        return box == 0;
    }

    public boolean isDue(int session) {
        return box > 0 && session - lastSession >= intervalFor(box);
    }

    public void restoreProgress(int box, int correct, int wrong, int lastSession) {
        this.box = Math.max(0, Math.min(MAX_BOX, box));
        this.correct = correct;
        this.wrong = wrong;
        this.lastSession = lastSession;
    }

    // ── Getters ─────────────────────────────────────────────

    public String getId() {
        return id;
    }

    public int getModule() {
        return module;
    }

    public String getTitle() {
        return title;
    }

    public String getPrompt() {
        return prompt;
    }

    public String getCode() {
        return code;
    }

    public List<String> getHints() {
        return hints;
    }

    public String getExplanation() {
        return explanation;
    }

    public String getLinkedId() {
        return linkedId;
    }

    public int getBox() {
        return box;
    }

    public int getCorrect() {
        return correct;
    }

    public int getWrong() {
        return wrong;
    }

    public int getLastSession() {
        return lastSession;
    }
}
