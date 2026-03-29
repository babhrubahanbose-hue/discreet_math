#!/bin/bash
# Launch the Prisoner's Dilemma game directly in a browser

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HTML_FILE="file://$SCRIPT_DIR/prisoner_dilemma/index.html"

# Try browsers in order of preference
if command -v google-chrome &> /dev/null; then
    google-chrome "$HTML_FILE" &
elif command -v firefox &> /dev/null; then
    firefox "$HTML_FILE" &
elif command -v chromium-browser &> /dev/null; then
    chromium-browser "$HTML_FILE" &
elif command -v xdg-open &> /dev/null; then
    xdg-open "$HTML_FILE" &
elif command -v open &> /dev/null; then
    open "$HTML_FILE"
else
    echo "Could not find a browser. Please open manually:"
    echo "$HTML_FILE"
fi
