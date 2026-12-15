#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
if ! command -v npm >/dev/null || ! command -v node >/dev/null || ! node -e '
  const [major, minor] = process.versions.node.split(".").map(Number);
  process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1);
'; then
  echo 'Install Node.js 22.12+ with npm (brew install node on macOS), then rerun setup.' >&2
  exit 1
fi
npm ci --include=dev --include=optional --ignore-scripts --no-audit --no-fund
npm run build
npm test
echo 'Ready. Open docs/index.html in a browser.'
