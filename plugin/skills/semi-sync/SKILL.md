---
name: semi-sync
description: Bring every app up to date with its brand kit and Semi - upgrade @semi/ui (and the brand kit, when the app has one) to the latest release tag from github:hoanghuynh296/semi-ui-kit - install it, refresh the Semi rules block in AGENTS.md, show the CHANGELOG of the skipped releases, run those releases' migrations (code changes for their breaking changes), and check tsc. No audit, no refactor. Triggered by /semi-sync.
---

# Sync an app with its brand and Semi (`/semi-sync`)

One job: move apps that already use `@semi/ui` to the latest release, including the code changes that release ships
for its own breaking changes (release migrations, like Storybook `upgrade` or `ng update`). It does not audit or
refactor (that is `/semi-check`, which is also how an app without `@semi/ui` adopts it).

## Workflow

1. Run the update on the workspace root:
   ```bash
   node "<path-to-this-skill>/scripts/update.mjs" --cwd "<workspace-or-app-dir>"
   ```
   Per app it installs the latest tag, refreshes the managed Semi block in `AGENTS.md` (where it already is; a new one goes to the web app's own `AGENTS.md` when it has one, else the root's, so move the `semi-design-system` and `semi-brand` blocks into the app's file when the root one also serves backend agents), prints the CHANGELOG sections
   between the old and the new version, runs the migrations of those releases
   (`node_modules/@semi/ui/migrations/<version>-<id>.mjs`, in version order) and runs `tsc`.
2. Read the diff of the migrations. If `tsc` still fails, the CHANGELOG "Migration" notes say what the migrations
   could not do by themselves: fix those call sites. That is part of finishing the upgrade; nothing else is changed.
3. **Brand kit** (`"brand"` in `semi-lint.json`): it is updated first, to its newest tag. A major tag (brand colours /
   fonts changed) is skipped with a message: ask the user, and if they agree run again with `--accept-major`. The kit's
   `"semi"` range caps the `@semi/ui` version; when it holds the app back, the script says so: run `/semi-brand update`
   in the brand repo, release, then `/semi-sync` again.
4. **Crossing 1.0** (from 0.x): follow `node_modules/@semi/ui/docs/MIGRATION-1.0.md`. Rebuild the brand kit first
   (`/semi-brand update` in the brand repo: the first 1.0 rebuild is major), then run this with `--accept-major`. The
   script prints the CHANGELOG of every release since your version and runs every migration since your version (the
   `1.0.0-*` ones included); do each hand fix it flags with the guide's
   table (e.g. a `bg-accent` that became `bg-primary`: keep it only on a main button or an attention mark, else
   `bg-inverted` / `bg-item-selected`; a `text-label` that is content → `text-ui`). Then delete the app's stand-ins
   listed in `docs/MIGRATION-1.0.md`. Check each key screen at 375 and 1280 in both themes:
   one `h1`, at most one filled brand button per page or modal.
5. Since 1.0 Semi has one look: if the script says a style is left in `semi-lint.json` / `<html>`, it is ignored; `/semi-check` foundation removes it. Add the `next/font` lines it prints for missing fonts to the layout.
6. **Crossing 1.6.0** (dense text size by default): an app that sets no text size now renders dense (15px content on a
   phone, 44px controls on touch, icons by role) and gets the `icon-size` / `text-chrome-pressed` warnings. The script
   says so and prints one command that keeps the v1.4.0 sizes (`look.mjs --text-size legacy`: `data-text-size="legacy"` on
   `<html>` and `"textSize": "legacy"` in `semi-lint.json`; on an `<html {...props}>` it says what to write by hand
   instead); the `1.6.0 text-size-default` migration lists every `data-text-size` the app computes (an `undefined` /
   `null` branch is now dense), sets or removes after mount (a remove meant the v1.4.0 sizes, now dense) and puts on a
   wrapper. Tell the user both, and run the opt-out only if they want the old look; otherwise look at the key pages at
   390, 820 and 1180 (touch) and 1440.
7. Report in a few lines: `old version → new version`, each migration that ran and the files it changed, and the
   CHANGELOG points that matter for this app. New lint rules of the release show up at the next `/semi-check`.
