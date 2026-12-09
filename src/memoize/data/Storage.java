package memoize.data;

import memoize.model.Card;
import memoize.model.Course;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Remembers your progress between runs, in plain text you can open and read:
 *   data/progress.txt   id|box|correct|wrong|lastSession
 *   data/session.txt    the number of the last session
 * The course itself (content/) is never changed by the app.
 */
public class Storage {

    private final Path progressFile;
    private final Path sessionFile;

    public Storage(Path dataFolder) {
        this.progressFile = dataFolder.resolve("progress.txt");
        this.sessionFile = dataFolder.resolve("session.txt");
    }

    public int loadSession() {
        try {
            if (Files.exists(sessionFile)) {
                return Integer.parseInt(Files.readString(sessionFile).trim());
            }
        } catch (IOException | NumberFormatException e) {
            System.out.println("  (could not read session number, starting from 0)");
        }
        return 0;
    }

    public void loadProgress(Course course) {
        if (!Files.exists(progressFile)) {
            return; // first run: nothing to load yet
        }
        try {
            for (String line : Files.readAllLines(progressFile)) {
                String[] p = line.split("\\|");
                if (p.length < 5) {
                    continue;
                }
                Card card = course.findCard(p[0]);
                if (card != null) {
                    card.restoreProgress(Integer.parseInt(p[1]), Integer.parseInt(p[2]),
                            Integer.parseInt(p[3]), Integer.parseInt(p[4]));
                }
            }
        } catch (IOException | NumberFormatException e) {
            System.out.println("  (could not read progress: " + e.getMessage() + ")");
        }
    }

    public void save(Course course, int session) {
        List<String> lines = new ArrayList<>();
        for (Card card : course.allCards()) {
            if (!card.isNew()) {
                lines.add(card.getId() + "|" + card.getBox() + "|" + card.getCorrect() + "|"
                        + card.getWrong() + "|" + card.getLastSession());
            }
        }
        try {
            Files.createDirectories(progressFile.getParent());
            Files.write(progressFile, lines);
            Files.writeString(sessionFile, String.valueOf(session));
        } catch (IOException e) {
            System.out.println("  (could not save progress: " + e.getMessage() + ")");
        }
    }
}
