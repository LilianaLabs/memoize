package memoize.model;

import java.util.ArrayList;
import java.util.List;

/** One topic of the course, e.g. "static vs instance", with its theory and tasks. */
public class Module {

    /** Share of tasks that must reach box 2+ before the next module opens. */
    public static final double UNLOCK_THRESHOLD = 0.8;

    private final int number;
    private final String title;
    private final String subtitle;
    private final List<Card> cards = new ArrayList<>();

    public Module(int number, String title, String subtitle) {
        this.number = number;
        this.title = title;
        this.subtitle = subtitle;
    }

    public void add(Card card) {
        cards.add(card);
    }

    /** From 0.0 to 1.0: how many tasks you have answered right at least once. */
    public double mastery() {
        int tasks = 0;
        int learned = 0;
        for (Card card : cards) {
            if (card.countsForMastery()) {
                tasks++;
                if (card.getBox() >= 2) {
                    learned++;
                }
            }
        }
        return tasks == 0 ? 0 : learned / (double) tasks;
    }

    public boolean isMastered() {
        return mastery() >= UNLOCK_THRESHOLD;
    }

    public int getNumber() {
        return number;
    }

    public String getTitle() {
        return title;
    }

    public String getSubtitle() {
        return subtitle;
    }

    public List<Card> getCards() {
        return cards;
    }
}
