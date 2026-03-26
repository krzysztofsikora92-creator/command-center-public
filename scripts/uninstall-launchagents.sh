#!/bin/bash
set -e

LAUNCH_AGENTS_DIR="$HOME/Library/LaunchAgents"

AGENTS=(
    "com.krzysztofsikora.command-center"
    "com.krzysztofsikora.command-center-refresh"
    "com.krzysztofsikora.command-center-browser"
)

echo "Uninstalling LaunchAgents..."

for agent in "${AGENTS[@]}"; do
    plist="$agent.plist"
    dest="$LAUNCH_AGENTS_DIR/$plist"

    launchctl bootout "gui/$(id -u)/$agent" 2>/dev/null || true

    if [ -f "$dest" ]; then
        rm "$dest"
        echo "  Removed: $agent"
    else
        echo "  Not found (skipped): $agent"
    fi
done

echo ""
echo "All LaunchAgents uninstalled. Command Center will no longer auto-start."
