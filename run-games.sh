#!/usr/bin/env bash
# ===========================================================================
# run-games.sh — Discrete Mathematics Lab launcher
# Serves the entire lab via a local HTTP server and opens the hub in a browser.
#
# Usage:
#   ./run-games.sh              # serve hub on default port 8080
#   ./run-games.sh 9000         # serve on port 9000
#   ./run-games.sh --game turing_machines   # open a specific game directly
#   ./run-games.sh --list       # list available games
#   ./run-games.sh --stop       # stop any running server on the default port
# ===========================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_PORT=8080
PORT="${1:-$DEFAULT_PORT}"
OPEN_PATH="index.html"

# ---- Argument parsing -------------------------------------------------------
while [[ $# -gt 0 ]]; do
    case "$1" in
        --list)
            echo "Available games:"
            echo "  game_of_life        The Wealth Game (non-ergodicity)"
            echo "  prisoner_dilemma    Prisoner's Dilemma (evolutionary game theory)"
            echo "  von_neumann_probe   Von Neumann Probes (self-replication simulation)"
            echo "  small_world         Small World Networks (graph theory)"
            echo "  turing_machines     Turing & Lambda (computability)"
            echo "  von_neumann_game    Von Neumann: Life & Works  [coming soon]"
            echo "  combinatory_logic_game  Combinatory Logic  [coming soon]"
            echo ""
            echo "Olympiad collections: olympiads/{mathematics,physics,chemistry,"
            echo "  biology,astronomy,informatics,science_junior,entrance_exams}"
            exit 0
            ;;
        --game)
            shift
            GAME_DIR="${1:-}"
            if [[ -z "$GAME_DIR" ]]; then
                echo "Error: --game requires a directory name." >&2
                exit 1
            fi
            if [[ ! -d "$SCRIPT_DIR/$GAME_DIR" ]]; then
                echo "Error: game directory '$GAME_DIR' not found." >&2
                exit 1
            fi
            OPEN_PATH="${GAME_DIR}/index.html"
            shift
            ;;
        --stop)
            echo "Stopping server on port ${DEFAULT_PORT}..."
            pkill -f "python.*${DEFAULT_PORT}" 2>/dev/null || true
            pkill -f "http-server.*${DEFAULT_PORT}" 2>/dev/null || true
            echo "Done."
            exit 0
            ;;
        [0-9]*)
            PORT="$1"
            shift
            ;;
        *)
            shift
            ;;
    esac
done

# ---- Find a server ----------------------------------------------------------
start_server() {
    local port="$1"
    local dir="$2"

    if command -v python3 &>/dev/null; then
        echo "Starting Python 3 HTTP server on port ${port}..."
        python3 -m http.server "$port" --directory "$dir" &
        SERVER_PID=$!
    elif command -v python &>/dev/null; then
        echo "Starting Python 2 HTTP server on port ${port}..."
        ( cd "$dir" && python -m SimpleHTTPServer "$port" ) &
        SERVER_PID=$!
    elif command -v npx &>/dev/null; then
        echo "Starting npx http-server on port ${port}..."
        npx http-server "$dir" -p "$port" -c-1 --silent &
        SERVER_PID=$!
    else
        echo "Error: No suitable HTTP server found."
        echo "Install Python 3 (python3 -m http.server) or Node.js (npx http-server)."
        # Fall back to file:// URL
        open_browser "file://${dir}/${OPEN_PATH}"
        exit 0
    fi
}

# ---- Open browser -----------------------------------------------------------
open_browser() {
    local url="$1"
    echo "Opening: $url"
    if command -v xdg-open &>/dev/null; then
        xdg-open "$url" &
    elif command -v google-chrome &>/dev/null; then
        google-chrome "$url" &
    elif command -v chromium-browser &>/dev/null; then
        chromium-browser "$url" &
    elif command -v firefox &>/dev/null; then
        firefox "$url" &
    elif command -v open &>/dev/null; then
        open "$url"
    else
        echo "Browser not found. Navigate to: $url"
    fi
}

# ---- Main -------------------------------------------------------------------
URL="http://localhost:${PORT}/${OPEN_PATH}"

# Check if port is already in use.
if lsof -i :"$PORT" &>/dev/null 2>&1; then
    echo "Port ${PORT} is already in use. Opening existing server..."
    open_browser "$URL"
    exit 0
fi

start_server "$PORT" "$SCRIPT_DIR"

# Give the server a moment to start.
sleep 0.5

echo ""
echo "  Discrete Mathematics Lab"
echo "  Hub:  http://localhost:${PORT}/index.html"
echo ""
echo "  Games:"
echo "    Wealth Game       http://localhost:${PORT}/game_of_life/index.html"
echo "    Prisoner Dilemma  http://localhost:${PORT}/prisoner_dilemma/index.html"
echo "    Von Neumann Probe http://localhost:${PORT}/von_neumann_probe/index.html"
echo "    Small World       http://localhost:${PORT}/small_world/index.html"
echo "    Turing & Lambda   http://localhost:${PORT}/turing_machines/index.html"
echo ""
echo "  Press Ctrl+C to stop the server."
echo ""

open_browser "$URL"

# Wait for server to exit (keeps script running so Ctrl+C kills server).
wait "${SERVER_PID:-}" 2>/dev/null || true
