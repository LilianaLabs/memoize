package memoize.app;

import memoize.model.Card;
import memoize.model.Course;
import memoize.model.TheoryCard;
import memoize.ui.ConsoleUI;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import static memoize.ui.ConsoleUI.BOLD;
import static memoize.ui.ConsoleUI.GREY;
import static memoize.ui.ConsoleUI.LIME;
import static memoize.ui.ConsoleUI.RESET;
import static memoize.ui.ConsoleUI.ROSE;
import static memoize.ui.ConsoleUI.TEXT;
import static memoize.ui.ConsoleUI.TIFFANY;

/** One study session: picks the cards that are due, asks them one by one, moves them between boxes. */
public class StudySession {

    /** How many never-seen cards can join one session. */
    public static final int NEW_PER_SESSION = 7;

    private final Course course;
    private final int session;
    private int right;
    private int mistakes;

    public StudySession(Course course, int session) {
        this.course = course;
        this.session = session;
    }

    /** Due cards first (hardest box first), then a few new ones in course order. */
    public static List<Card> buildQueue(Course course, int session) {
        List<Card> due = new ArrayList<>();
        List<Card> fresh = new ArrayList<>();
        for (Card card : course.unlockedCards()) {
            if (card.isDue(session)) {
                due.add(card);
            } else if (card.isNew() && fresh.size() < NEW_PER_SESSION) {
                fresh.add(card);
            }
        }
        due.sort(Comparator.comparingInt(Card::getBox));
        due.addAll(fresh);
        return due;
    }

    public void run() {
        List<Card> queue = buildQueue(course, session);
        int openBefore = course.unlockedCount();

        if (queue.isEmpty()) {
            ConsoleUI.clear();
            ConsoleUI.blank();
            ConsoleUI.success("Nothing to repeat right now. Your memory is in good shape.");
            ConsoleUI.note("Cards come back on their own schedule. Start another session later.");
            ConsoleUI.blank();
            ConsoleUI.waitEnter("Enter → menu");
            return;
        }

        for (int i = 0; i < queue.size(); i++) {
            boolean keepGoing = play(queue.get(i), i + 1, queue.size());
            if (!keepGoing) {
                break;
            }
        }
        showSummary(openBefore);
    }

    // ── One card ────────────────────────────────────────────

    /** Shows one card and handles the answer. Returns false if the user wants to stop. */
    private boolean play(Card card, int index, int total) {
        drawCard(card, index, total);

        ConsoleUI.note(card.instruction());
        String help = card.getHints().isEmpty() ? "" : LIME + "?" + GREY + " hint   ·   ";
        ConsoleUI.line(GREY + help + LIME + "q" + GREY + " finish the session");

        int hintsShown = 0;
        String input;
        while (true) {
            input = ConsoleUI.ask(card.isAutoChecked() ? "your answer" : "Enter");
            if (input.equalsIgnoreCase("q")) {
                return false;
            }
            if (input.equals("?")) {
                if (hintsShown < card.getHints().size()) {
                    ConsoleUI.hint("hint " + (hintsShown + 1) + "/" + card.getHints().size(),
                            card.getHints().get(hintsShown));
                    hintsShown++;
                } else {
                    ConsoleUI.note("No more hints. You can do it.");
                }
                continue;
            }
            if (!card.isAutoChecked()) {
                break;
            }
            if (!input.isEmpty() && card.isValidAnswer(input)) {
                break;
            }
            ConsoleUI.error("Not a possible answer here. " + card.instruction());
        }

        int oldBox = card.getBox();
        boolean ok;
        if (card.isAutoChecked()) {
            ok = card.check(input);
            reveal(card, ok);
        } else if (card instanceof TheoryCard) {
            ConsoleUI.blank();
            ok = !ConsoleUI.ask("Got it?  y = yes   n = show it again next time").toLowerCase().startsWith("n");
        } else {
            reveal(card, null);
            ok = askYesNo("Did you get it right?  y / n");
        }

        if (ok) {
            card.markCorrect(session);
            right++;
        } else {
            card.markWrong(session);
            mistakes++;
            sendLinkedTopicBack(card);
        }
        showBoxMove(oldBox, card.getBox());

        ConsoleUI.blank();
        String next = ConsoleUI.ask(index < total ? "Enter → next card" : "Enter → results");
        return !next.equalsIgnoreCase("q");
    }

    private void drawCard(Card card, int index, int total) {
        ConsoleUI.clear();
        ConsoleUI.blank();
        System.out.println("  " + TIFFANY + BOLD + "MEMOIZE" + RESET + GREY + "   session " + session
                + "  ·  card " + index + "/" + total + "   " + RESET
                + ConsoleUI.progressBar((index - 1) / (double) total, 20));
        ConsoleUI.blank();

        String left = TIFFANY + BOLD + "M" + card.getModule() + RESET + GREY + "  ·  " + RESET
                + TEXT + card.typeLabel() + RESET;
        String right = card.isNew()
                ? LIME + "✦ new" + RESET
                : ConsoleUI.boxDots(card.getBox(), Card.MAX_BOX) + GREY + " box " + card.getBox() + RESET;
        ConsoleUI.frameTop(left, right);
        ConsoleUI.frameEmpty();
        ConsoleUI.frameLine(TEXT + BOLD + card.getTitle() + RESET);
        ConsoleUI.frameEmpty();
        ConsoleUI.frameText(card.getPrompt(), TEXT);
        if (!card.getCode().isBlank()) {
            ConsoleUI.frameEmpty();
            ConsoleUI.frameCode(card.getCode());
        }
        if (!card.extraLines().isEmpty()) {
            ConsoleUI.frameEmpty();
            for (String option : card.extraLines()) {
                ConsoleUI.frameLine("  " + LIME + BOLD + option.substring(0, 2) + RESET + TEXT + option.substring(2) + RESET);
            }
        }
        ConsoleUI.frameEmpty();
        ConsoleUI.frameBottom("");
        ConsoleUI.blank();
    }

    /** After the answer: right or wrong, the solution, the fix or model code, the checklist and "why". */
    private void reveal(Card card, Boolean ok) {
        ConsoleUI.blank();
        if (ok != null) {
            if (ok) {
                ConsoleUI.success("Correct!");
            } else {
                ConsoleUI.error("Not quite.");
            }
        }
        if (ok == null || !ok) {
            ConsoleUI.line(TEXT + card.solution());
        }
        if (!card.revealCode().isBlank()) {
            ConsoleUI.frameTop(GREY + "solution" + RESET, "");
            ConsoleUI.frameCode(card.revealCode());
            ConsoleUI.frameBottom("");
        }
        if (!card.checklist().isEmpty()) {
            ConsoleUI.blank();
            ConsoleUI.line(TIFFANY + "Check your code:");
            for (String item : card.checklist()) {
                ConsoleUI.line("  " + LIME + "▸ " + RESET + TEXT + item);
            }
        }
        if (!card.getExplanation().isBlank()) {
            ConsoleUI.blank();
            ConsoleUI.hint("why", card.getExplanation());
        }
        ConsoleUI.blank();
    }

    /** A wrong answer in a "mix" task means an older topic is fading: send it back to box 1. */
    private void sendLinkedTopicBack(Card card) {
        if (card.getLinkedId().isBlank()) {
            return;
        }
        Card linked = course.findCard(card.getLinkedId());
        if (linked != null && linked.getBox() > 1) {
            linked.sendBackToFirstBox(session);
            ConsoleUI.note("↺ The older topic \"" + linked.getTitle() + "\" goes back to box 1. We will repeat it.");
        }
    }

    private void showBoxMove(int oldBox, int newBox) {
        String from = oldBox == 0 ? "new" : "box " + oldBox;
        String color = newBox > oldBox && newBox > 1 ? LIME : ROSE;
        String when = newBox <= 1 ? "comes back next session"
                : "comes back in " + Card.intervalFor(newBox) + " sessions";
        System.out.println("  " + GREY + from + "  →  " + RESET + color + BOLD + "box " + newBox + RESET + "   "
                + ConsoleUI.boxDots(newBox, Card.MAX_BOX) + "   " + GREY + when + RESET);
    }

    private boolean askYesNo(String question) {
        while (true) {
            String answer = ConsoleUI.ask(question).toLowerCase();
            if (answer.startsWith("y") || answer.startsWith("д")) {
                return true;
            }
            if (answer.startsWith("n") || answer.startsWith("н")) {
                return false;
            }
        }
    }

    // ── End of the session ──────────────────────────────────

    private void showSummary(int openBefore) {
        ConsoleUI.clear();
        ConsoleUI.blank();
        int answered = right + mistakes;
        double share = answered == 0 ? 0 : right / (double) answered;

        ConsoleUI.frameTop(TIFFANY + BOLD + "SESSION " + session + " COMPLETE" + RESET, "");
        ConsoleUI.frameEmpty();
        ConsoleUI.frameLine(TEXT + "right    " + RESET + ConsoleUI.progressBar(share, 30) + "  "
                + LIME + BOLD + right + RESET + GREY + " / " + answered + RESET);
        ConsoleUI.frameEmpty();
        if (mistakes > 0) {
            ConsoleUI.frameText("Mistakes are not a failure here: those cards simply come back sooner.", GREY);
        } else if (answered > 0) {
            ConsoleUI.frameLine(LIME + "Clean session. Every card moved up a box." + RESET);
        }
        int openNow = course.unlockedCount();
        if (openNow > openBefore) {
            ConsoleUI.frameEmpty();
            var module = course.getModules().get(openNow - 1);
            ConsoleUI.frameLine(LIME + BOLD + "✦ New module unlocked: " + RESET + TEXT + module.getNumber() + ". "
                    + module.getTitle() + RESET);
        }
        ConsoleUI.frameEmpty();
        ConsoleUI.frameBottom("");
        ConsoleUI.blank();
        ConsoleUI.waitEnter("Enter → menu");
    }
}
