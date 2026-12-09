#!/bin/bash
# Double-click me: opens Recall in your browser. Close this window to stop it.
cd "$(dirname "$0")/docs"
PORT=7531
echo ""
echo "  Recall is running at http://127.0.0.1:$PORT"
echo "  Close this window when you are done."
echo ""
( sleep 1; open "http://127.0.0.1:$PORT" ) &
"$(/usr/libexec/java_home)/bin/jwebserver" -b 127.0.0.1 -p $PORT -d "$(pwd)" -o none
