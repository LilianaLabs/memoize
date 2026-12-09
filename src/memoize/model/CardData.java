package memoize.model;

import java.util.ArrayList;
import java.util.List;

/**
 * A simple "box of raw data" that the content loader fills while reading a text file.
 * Later a real Card is built from it. Fields are public on purpose: this class has no rules,
 * it only carries values from one place to another.
 */
public class CardData {
    public String type;
    public String id;
    public int module;
    public String title = "";
    public String prompt = "";
    public String code = "";
    public String answer = "";
    public String compiles = "";
    public String correct = "";
    public String explain = "";
    public String fix = "";
    public String solution = "";
    public String link = "";
    public List<String> options = new ArrayList<>();
    public List<String> hints = new ArrayList<>();
    public List<String> checks = new ArrayList<>();
}
