#!/bin/bash
# Unwired Brain YouTube Download.app: finds Node, starts the local tool, which opens its page in the browser.
# Packaged as Contents/Resources/launcher.sh (run by the compiled Contents/MacOS/launcher) by scripts/package-youtube-tool.mts. Log: ~/Library/Logs/Unwired Brain YouTube Download.log
APP_DIR="$(cd "$(dirname "$0")/app" && pwd)"
LOG="$HOME/Library/Logs/Unwired Brain YouTube Download.log"

# Apps opened from Finder don't get the Terminal's PATH, so look where Node usually lives.
works() { [ -n "$1" ] && [ -x "$1" ] && "$1" -e 'process.exit(process.features.typescript ? 0 : 1)' >/dev/null 2>&1; }
NODE=""
for c in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.volta/bin/node" $(ls -dr "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null) "$(/bin/zsh -lic 'command -v node' 2>/dev/null | tail -1)"; do
  if works "$c"; then NODE="$c"; break; fi
done

if [ -z "$NODE" ]; then
  answer=$(osascript -e 'button returned of (display dialog "Unwired Brain YouTube Download needs Node.js (version 22.18 or newer).\n\nInstall it from nodejs.org, then open the app again." buttons {"Cancel", "Get Node.js"} default button 2 with title "Unwired Brain YouTube Download" with icon caution)' 2>/dev/null)
  [ "$answer" = "Get Node.js" ] && open "https://nodejs.org/en/download"
  exit 1
fi

mkdir -p "$(dirname "$LOG")"
cd "$APP_DIR" || exit 1
# Run the tool in the background and finish straight away, so opening the app again always works:
# if the tool is still running, the new copy sees the busy port and just reopens the page.
UB_APP=1 nohup "$NODE" --disable-warning=MODULE_TYPELESS_PACKAGE_JSON server.ts >>"$LOG" 2>&1 &
disown
exit 0
