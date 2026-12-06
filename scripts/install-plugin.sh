#!/usr/bin/env bash
# Install or update the ui-kit plugin in Antigravity (~/.gemini/config/plugins/ui-kit).
set -euo pipefail
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_DIR="${HOME}/.gemini/config/plugins/ui-kit"

mkdir -p "$(dirname "$TARGET_DIR")"
rm -rf "$TARGET_DIR"
cp -R "$REPO_DIR/plugin" "$TARGET_DIR"
echo "Installed ui-kit plugin to $TARGET_DIR"
echo "Restart Antigravity (or reload window) to activate /semi-new-app, /semi-check, /semi-sync, /semi-brand, /semi-propose, /semi-triage and the Semi UI rules."
