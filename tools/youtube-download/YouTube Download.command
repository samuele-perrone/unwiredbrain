#!/bin/bash
# Double-click to start Unwired Brain's YouTube download tool. Leave the window open while you use it.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(process.features.typescript ? 0 : 1)' 2>/dev/null; then
  echo "This needs Node.js 22.18 or newer. Install it from https://nodejs.org (or run: brew install node), then double-click again."
  read -r -p "Press Return to close."
  exit 1
fi
exec node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON server.ts
