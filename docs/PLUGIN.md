# The `ui-kit` plugin: pinned to the release tag

Apps install the plugin from the marketplace in this repo (`/plugin marketplace add hoanghuynh296/semi-ui-kit`).

**Its id is `ui-kit` (#317).** `.claude-plugin/marketplace.json` still lists it only under the old id `semi-design`
(description "deprecated: use ui-kit"), so installs under that id keep updating; the release that ships the rename
adds the `ui-kit` entry. Until then install `semi-design@semi-marketplace`. Once the group marketplace `semi` lists it:
`/plugin uninstall semi-design@semi-marketplace`, `/plugin install ui-kit@semi`, restart the session (`/semi-sync`
prints this step when it runs under the old id). `npm run bump` moves the version and `ref` of every entry, and
`check:version` accepts the deprecated `semi-design` entry plus an optional `ui-kit` one, nothing else.
Claude Code reads `.claude-plugin/marketplace.json` from `main`, but the plugin's files come from the **release tag**,
not from `main`:

```json
"source": {
  "source": "git-subdir",
  "url": "https://github.com/hoanghuynh296/semi-ui-kit.git",
  "path": "plugin",
  "ref": "v0.36.1"
}
```

So rules, skills and scripts that are merged into `main` but not released never reach apps that still use the last
release of `@semi/ui`. (Before #160 the source was `"./plugin"`, which installed whatever was on `main`.)

**Installed before the pin?** A plugin installed from `main` while the source was `"./plugin"` is also labelled
0.36.1, and `/plugin marketplace update` / `claude plugin update` compare versions, so they keep that copy. Reinstall
once to get the tag: `claude plugin uninstall semi-design@semi-marketplace`, then
`claude plugin install semi-design@semi-marketplace` (or the same in `/plugin`), then restart the session.

## What follows the pin

- **The plugin's files** (`plugin/`: rules, skills, hooks, the MCP launcher) come from the tag in `ref`.
- **The `@semi/ui` the plugin installs** (`/semi-new-app`, `/semi-check`, `/semi-sync`, `/semi-brand`) is the newest
  release tag **no newer than the plugin's own version** (`plugin/.claude-plugin/plugin.json`, `resolveTargetSpec` in
  `plugin/skills/semi-new-app/scripts/setup.mjs`). A user with an older plugin is told to run
  `/plugin marketplace update semi-marketplace` and is never moved to a release whose rules they do not have; an app
  already on a newer `@semi/ui` is never downgraded.
- **The docs the MCP server answers with** come from the app's installed `@semi/ui` (`plugin/mcp/launch.mjs`), so
  they already match the app.

## Releasing

`npm run bump -- X.Y.Z` writes the version to every manifest **and** moves `ref` to `vX.Y.Z`. `npm run check`
(`check:version`) fails when `ref` is not `v<package.json version>` or the source is not pinned to a tag. Merge the
release commit and push the tag `vX.Y.Z` right away: between the merge and the tag, installs of the plugin fail
because the ref does not exist yet.

## Testing the plugin from `main` or a branch (maintainers)

The pin only applies to the published marketplace. To try unreleased plugin changes:

- One session, no install, from a checkout: `claude --plugin-dir ./plugin` (point it at `plugin/`, not the repo root;
  `/reload-plugins` after edits).
- The full install path from a checkout: copy the repo, set `"source": "./plugin"` in the copy's
  `.claude-plugin/marketplace.json`, then `claude plugin marketplace add <copy>` and
  `claude plugin install semi-design@semi-marketplace` (`ui-kit@semi-marketplace` once the entry exists). Never commit `"./plugin"` (`check:version` fails on it).
- `@semi/ui` from a checkout instead of a tag: `SEMI_UI_SOURCE=file:/path/to/semi-ui-kit` for the skills'
  scripts, or one commit: `SEMI_UI_SOURCE=github:hoanghuynh296/semi-ui-kit#<sha>`. The scripts read the
  source's own version from its `package.json` (a commit is fetched with `git fetch --depth 1`), so `/semi-sync` runs
  the migrations between the installed version and that one, and still refuses an older one. A version it cannot read
  (no access, a short sha) is installed as asked. A plugin from `main` still caps the release tag it installs at its
  own version until the bump.
- Validate the marketplace and the plugin: `claude plugin validate .` and `claude plugin validate ./plugin`.

## Plugin scripts run on Windows too

Users run the skills' scripts from cmd.exe, PowerShell and agent hosts with the default Windows PATH (no `printf`,
no `/dev/null`, no POSIX pipes). Call programs with `execFileSync(cmd, [args], { input })` and `stdio: "ignore"`
instead of a shell string. `getGitHubToken()` is copied in `semi-propose/scripts/propose.mjs` and
`semi-triage/scripts/triage.mjs` (each skill installs as its own folder): edit both, `lint/test/github-token.test.mjs`
fails when they differ or use a shell. The `windows` job of `check.yml` runs that test and both scripts' `--help` on
`windows-latest` (#185).

npm, npx, pnpm, yarn and the app's `node_modules/.bin` tools are `.cmd` shims on Windows, and Node refuses to spawn a
`.cmd` without a shell (CVE-2024-27980: `EINVAL`, `status: null`). Start them with `runTool(bin, args, { cwd })` or
`runLocal(appDir, bin, args)` from `semi-new-app/scripts/setup.mjs`, never `spawnSync("npm" | pm, …)`: on Windows they
run the package's JS entry (its package.json `bin`: `npm-cli.js` next to node, pnpm from the PATH folder that holds
`pnpm.cmd`) with `process.execPath`, and fall back to the `.cmd` through cmd.exe only when no entry is found, saying
so. A run that did not start (`status === null` or `error`) prints `could not run <bin>: <error>` and returns a
non-zero status with `failed: true`. `lint/test/plugin-spawn.test.mjs` covers both branches and runs in the
`windows` job too (#216).
