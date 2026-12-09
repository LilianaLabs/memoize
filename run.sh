#!/bin/bash
# Compile and start Recall. Run from anywhere: ./run.sh
cd "$(dirname "$0")"
javac -d out $(find src -name "*.java") && java -cp out recall.app.Main
