package memoize.model;

import java.util.ArrayList;
import java.util.List;

/** The whole course: all modules in order. A module opens when the one before it is mastered. */
public class Course {

    private final List<Module> modules = new ArrayList<>();

    public void addModule(Module module) {
        modules.add(module);
    }

    public List<Module> getModules() {
        return modules;
    }

    public boolean isUnlocked(Module module) {
        int index = modules.indexOf(module);
        return index <= 0 || modules.get(index - 1).isMastered();
    }

    public int unlockedCount() {
        int count = 0;
        for (Module module : modules) {
            if (isUnlocked(module)) {
                count++;
            }
        }
        return count;
    }

    public List<Card> allCards() {
        List<Card> all = new ArrayList<>();
        for (Module module : modules) {
            all.addAll(module.getCards());
        }
        return all;
    }

    /** Cards of open modules only, in course order. */
    public List<Card> unlockedCards() {
        List<Card> open = new ArrayList<>();
        for (Module module : modules) {
            if (isUnlocked(module)) {
                open.addAll(module.getCards());
            }
        }
        return open;
    }

    public Card findCard(String id) {
        for (Card card : allCards()) {
            if (card.getId().equals(id)) {
                return card;
            }
        }
        return null;
    }

    public Module findModule(int number) {
        for (Module module : modules) {
            if (module.getNumber() == number) {
                return module;
            }
        }
        return null;
    }
}
