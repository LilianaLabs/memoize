package memoize.app;

import memoize.model.Card;
import memoize.model.Course;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** The analyst of the house: counts numbers about your memory. It never prints anything. */
public class Stats {

    private final Course course;

    public Stats(Course course) {
        this.course = course;
    }

    public int countInBox(int box) {
        int count = 0;
        for (Card card : course.allCards()) {
            if (card.getBox() == box) {
                count++;
            }
        }
        return count;
    }

    public int totalCards() {
        return course.allCards().size();
    }

    public int seenCards() {
        return totalCards() - countInBox(0);
    }

    /** Right answers divided by all answers, from 0.0 to 1.0. */
    public double accuracy() {
        int right = 0;
        int all = 0;
        for (Card card : course.allCards()) {
            if (card.countsForMastery()) {
                right += card.getCorrect();
                all += card.getCorrect() + card.getWrong();
            }
        }
        return all == 0 ? 0 : right / (double) all;
    }

    /** The cards you got wrong most often. */
    public List<Card> hardest(int howMany) {
        List<Card> withMistakes = new ArrayList<>();
        for (Card card : course.allCards()) {
            if (card.getWrong() > 0) {
                withMistakes.add(card);
            }
        }
        withMistakes.sort(Comparator.comparingInt(Card::getWrong).reversed());
        return withMistakes.subList(0, Math.min(howMany, withMistakes.size()));
    }
}
