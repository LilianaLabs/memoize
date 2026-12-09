package memoize.app;

import memoize.data.ContentLoader;
import memoize.data.Storage;
import memoize.model.Course;
import memoize.ui.ConsoleUI;

import java.io.IOException;
import java.nio.file.Path;

/**
 * The front door. Main only connects the rooms:
 * load the course → load your progress → show the menu → save on exit.
 */
public class Main {

    private static final Path CONTENT_FOLDER = Path.of("docs", "content");
    private static final Path DATA_FOLDER = Path.of("data");

    public static void main(String[] args) {
        Course course;
        try {
            course = ContentLoader.load(CONTENT_FOLDER);
        } catch (IOException e) {
            System.out.println("Cannot read the course from '" + CONTENT_FOLDER.toAbsolutePath() + "'.");
            System.out.println("Run the app from the project folder (where 'content' is).");
            return;
        }

        Storage storage = new Storage(DATA_FOLDER);
        storage.loadProgress(course);
        int session = storage.loadSession();

        Screens.splash();

        boolean running = true;
        while (running) {
            Screens.home(course, session);
            String choice = ConsoleUI.ask("choose");
            switch (choice) {
                case "1" -> {
                    session++;
                    new StudySession(course, session).run();
                    storage.save(course, session);
                }
                case "2" -> Screens.courseMap(course);
                case "3" -> Screens.memory(course);
                case "4" -> Screens.howItWorks();
                case "0", "q" -> running = false;
                default -> {
                    ConsoleUI.error("Type 1, 2, 3, 4 or 0.");
                    ConsoleUI.pause(900);
                }
            }
        }

        storage.save(course, session);
        Screens.goodbye(session);
    }
}
