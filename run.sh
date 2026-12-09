#!/bin/bash
# Compile and start Memoize (console version). Run from anywhere: ./run.sh
cd "$(dirname "$0")"
javac -d out $(find src -name "*.java") && java -cp out memoize.app.Main
