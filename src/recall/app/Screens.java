package recall.app;

import recall.model.Card;
import recall.model.Course;
import recall.model.Module;
import recall.ui.ConsoleUI;

import java.util.List;

import static recall.ui.ConsoleUI.BOLD;
import static recall.ui.ConsoleUI.DARK;
import static recall.ui.ConsoleUI.GREY;
import static recall.ui.ConsoleUI.ITALIC;
import static recall.ui.ConsoleUI.LIME;
import static recall.ui.ConsoleUI.RESET;
import static recall.ui.ConsoleUI.ROSE;
import static recall.ui.ConsoleUI.TEXT;
import static recall.ui.ConsoleUI.TIFFANY;

/** The rooms of the house you can walk into from the menu. */
public final class Screens {

    private Screens() {
    }

    /** Modules that are planned but not written yet. */
    private static final String[] COMING_SOON = {
            "Overloading", "Inheritance: extends & super", "Overriding & polymorphism",
            "Abstract classes", "Interfaces", "Exceptions", "Enum"
    };

    public static void splash() {
        ConsoleUI.clear();
        ConsoleUI.blank();
        ConsoleUI.blank();
        ConsoleUI.logo(true);
        ConsoleUI.blank();
        ConsoleUI.typewriter("spaced repetition for my brain", GREY + ITALIC, 28);
        ConsoleUI.line(DARK + "v0.1  ·  a Java OOP trainer  ·  made by Liliana, built with AI");
        ConsoleUI.blank();
        ConsoleUI.pause(500);
    }

    public static void home(Course course, int session) {
        ConsoleUI.clear();
        ConsoleUI.blank();
        ConsoleUI.logo(false);
        ConsoleUI.blank();
        ConsoleUI.line(GREY + ITALIC + "spaced repetition for my brain");
        ConsoleUI.blank();

        int waiting = StudySession.buildQueue(course, session + 1).size();
        int open = course.unlockedCount();
        ConsoleUI.line(GREY + "session " + RESET + TEXT + BOLD + session + RESET
                + GREY + "     cards waiting " + RESET + LIME + BOLD + waiting + RESET
                + GREY + "     modules open " + RESET + TIFFANY + BOLD + open + RESET
                + GREY + "/" + (course.getModules().size() + COMING_SOON.length));
        ConsoleUI.blank();
        ConsoleUI.menuItem("1", "Study", waiting > 0 ? waiting + " cards are waiting for you" : "all caught up");
        ConsoleUI.menuItem("2", "Course map", "what is open and what is next");
        ConsoleUI.menuItem("3", "My memory", "boxes, accuracy, hardest cards");
        ConsoleUI.menuItem("4", "How it works", "the Leitner method in one minute");
        ConsoleUI.menuItem("0", "Save & exit", "");
        ConsoleUI.blank();
    }

    public static void courseMap(Course course) {
        ConsoleUI.clear();
        ConsoleUI.blank();
        ConsoleUI.frameTop(TIFFANY + BOLD + "COURSE MAP" + RESET, GREY + "80% to unlock the next" + RESET);
        ConsoleUI.frameEmpty();
        for (Module module : course.getModules()) {
            boolean open = course.isUnlocked(module);
            String icon;
            if (module.isMastered()) {
                icon = LIME + BOLD + "✔" + RESET;
            } else if (open) {
                icon = TIFFANY + BOLD + "◉" + RESET;
            } else {
                icon = DARK + "○" + RESET;
            }
            String titleColor = open ? TEXT + BOLD : DARK;
            String title = String.format("%-30s", module.getNumber() + ". " + module.getTitle());
            int percent = (int) Math.round(module.mastery() * 100);
            ConsoleUI.frameLine(icon + "  " + titleColor + title + RESET + " "
                    + ConsoleUI.progressBar(module.mastery(), 16) + "  " + GREY + String.format("%3d%%", percent) + RESET);
            ConsoleUI.frameLine("     " + (open ? GREY : DARK) + ITALIC + module.getSubtitle() + RESET);
            ConsoleUI.frameEmpty();
        }
        int number = course.getModules().size() + 1;
        for (String title : COMING_SOON) {
            ConsoleUI.frameLine(DARK + "○  " + number + ". " + title + "   · coming soon" + RESET);
            number++;
        }
        ConsoleUI.frameEmpty();
        ConsoleUI.frameBottom("");
        ConsoleUI.blank();
        ConsoleUI.waitEnter("Enter → menu");
    }

    public static void memory(Course course) {
        Stats stats = new Stats(course);
        ConsoleUI.clear();
        ConsoleUI.blank();
        ConsoleUI.frameTop(TIFFANY + BOLD + "MY MEMORY" + RESET,
                GREY + stats.seenCards() + " of " + stats.totalCards() + " cards seen" + RESET);
        ConsoleUI.frameEmpty();

        int seen = Math.max(1, stats.seenCards());
        String[] notes = {"", "trouble zone", "warming up", "getting there", "almost yours", "mastered"};
        for (int box = 1; box <= Card.MAX_BOX; box++) {
            int count = stats.countInBox(box);
            ConsoleUI.frameLine(TEXT + "box " + box + "  " + RESET + ConsoleUI.progressBar(count / (double) seen, 28)
                    + "  " + LIME + BOLD + String.format("%2d", count) + RESET + "   " + GREY + ITALIC + notes[box] + RESET);
        }
        ConsoleUI.frameLine(DARK + "new    " + stats.countInBox(0) + " cards you have not met yet" + RESET);
        ConsoleUI.frameEmpty();

        int accuracy = (int) Math.round(stats.accuracy() * 100);
        ConsoleUI.frameLine(TEXT + "accuracy  " + RESET + ConsoleUI.progressBar(stats.accuracy(), 20)
                + "  " + LIME + BOLD + accuracy + "%" + RESET);
        ConsoleUI.frameEmpty();

        List<Card> hardest = stats.hardest(3);
        ConsoleUI.frameLine(TIFFANY + BOLD + "hardest cards" + RESET);
        if (hardest.isEmpty()) {
            ConsoleUI.frameLine(GREY + "no mistakes yet" + RESET);
        }
        for (Card card : hardest) {
            ConsoleUI.frameLine(ROSE + "✘ " + card.getWrong() + RESET + "  " + TEXT + card.getTitle() + RESET
                    + GREY + "   M" + card.getModule() + RESET);
        }
        ConsoleUI.frameEmpty();
        ConsoleUI.frameBottom("");
        ConsoleUI.blank();
        ConsoleUI.waitEnter("Enter → menu");
    }

    public static void howItWorks() {
        ConsoleUI.clear();
        ConsoleUI.blank();
        ConsoleUI.frameTop(TIFFANY + BOLD + "HOW IT WORKS" + RESET, GREY + "the Leitner method" + RESET);
        ConsoleUI.frameEmpty();
        ConsoleUI.frameText("Every card lives in one of 5 boxes. The higher the box, the rarer you see the card.", TEXT);
        ConsoleUI.frameEmpty();
        for (int box = 1; box <= Card.MAX_BOX; box++) {
            int every = Card.intervalFor(box);
            String when = every == 1 ? "every session" : "every " + every + " sessions";
            ConsoleUI.frameLine("  " + ConsoleUI.boxDots(box, Card.MAX_BOX) + "   " + TEXT + "box " + box + RESET
                    + "   " + GREY + when + RESET);
        }
        ConsoleUI.frameEmpty();
        ConsoleUI.frameLine(LIME + BOLD + "✔ right" + RESET + TEXT + "   the card moves one box up" + RESET);
        ConsoleUI.frameLine(ROSE + BOLD + "✘ wrong" + RESET + TEXT + "   the card goes back to box 1" + RESET);
        ConsoleUI.frameEmpty();
        ConsoleUI.frameText("So what you know fades away, and what you forget stays in front of you. "
                + "Mix tasks check older topics too: miss one, and that old topic comes back.", GREY);
        ConsoleUI.frameEmpty();
        ConsoleUI.frameText("A new module opens when 80% of the tasks in the previous one are in box 2 or higher.", GREY);
        ConsoleUI.frameEmpty();
        ConsoleUI.frameBottom("");
        ConsoleUI.blank();
        ConsoleUI.waitEnter("Enter → menu");
    }

    public static void goodbye(int session) {
        ConsoleUI.clear();
        ConsoleUI.blank();
        ConsoleUI.typewriter("Progress saved. See you in session " + (session + 1) + ".", TIFFANY, 18);
        ConsoleUI.blank();
    }
}
