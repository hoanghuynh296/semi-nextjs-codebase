#!/usr/bin/env bash
# Install or update the design-system plugin in Antigravity (~/.gemini/config/plugins/design-system).
set -euo pipefail
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_DIR="${HOME}/.gemini/config/plugins/design-system"

mkdir -p "$(dirname "$TARGET_DIR")"
rm -rf "$TARGET_DIR"
cp -R "$REPO_DIR/plugin" "$TARGET_DIR"
echo "Installed design-system plugin to $TARGET_DIR"
echo "Restart Antigravity (or reload window) to activate /semi-new-app, /semi-check, /semi-sync, /semi-brand, /semi-propose, /semi-triage and the Semi UI rules."
