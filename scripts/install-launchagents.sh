#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
PLIST_DIR="$PROJECT_DIR/launchd"
LAUNCH_AGENTS_DIR="$HOME/Library/LaunchAgents"

AGENTS=(
    "com.krzysztofsikora.command-center"
    "com.krzysztofsikora.command-center-refresh"
    "com.krzysztofsikora.command-center-browser"
)

# Ensure logs directory exists
mkdir -p "$PROJECT_DIR/logs"

echo "Installing LaunchAgents..."

for agent in "${AGENTS[@]}"; do
    plist="$agent.plist"
    src="$PLIST_DIR/$plist"
    dest="$LAUNCH_AGENTS_DIR/$plist"

    if [ ! -f "$src" ]; then
        echo "  ERROR: $src not found"
        exit 1
    fi

    # Unload if already loaded
    launchctl bootout "gui/$(id -u)/$agent" 2>/dev/null || true

    cp "$src" "$dest"
    launchctl bootstrap "gui/$(id -u)" "$dest"
    echo "  Installed and loaded: $agent"
done

echo ""
echo "All LaunchAgents installed. Command Center will:"
echo "  1. Start the dev server on login"
echo "  2. Refresh data (emails, transcripts, news) 15s after login"
echo "  3. Open the dashboard in your browser 20s after login"
echo ""
echo "To check status: launchctl list | grep command-center"
echo "To view logs:    tail -f ~/command-center/logs/*.log"
