// node --test lint/test — the kit's semi-update.yml (/semi-brand): its shell steps run in bash with git remotes, npm,
// npx and gh stubbed, so a run that delivers nothing cannot end green.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { updateWorkflow } from "../../plugin/skills/semi-brand/scripts/update-workflow.mjs";

const steps = parse(updateWorkflow("owner/semi")).jobs.update.steps;
const named = (name) => steps.find((s) => s.name === name);
const rebuild = named("Rebuild with the newest @semi/ui release");
const check = named("Check the rebuilt kit");
const openPr = named("Open a pull request");
const GENERATED = ["dist/brand.css", "dist/brand.json", "BRAND.md", "AGENTS.brand.md"];
const BOT = "41898282+github-actions[bot]@users.noreply.github.com";

/** Run one step's script as the runner does (bash -e) in a kit with committed generated files. */
function run(step, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "semi-update-"));
  const kit = join(dir, "kit");
  const bin = join(dir, "bin");
  mkdirSync(join(kit, "dist"), { recursive: true });
  mkdirSync(bin);
  for (const f of GENERATED) writeFileSync(join(kit, f), "old\n");
  const stub = (name, body) => (writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`), chmodSync(join(bin, name), 0o755));
  const realGit = spawnSync("bash", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
  // Remote commands are faked; local ones are real.
  stub(
    "git",
    `while [ "$1" = "-c" ]; do shift 2; done
case "$1" in
  ls-remote) if [ "$2" = "--tags" ]; then [ -z "$NO_TAGS" ] && echo "abc refs/tags/v9.0.0"; elif [ -n "$BRANCH_BY" ]; then echo "abc refs/heads/x"; fi; exit 0 ;;
  fetch) exit 0 ;;
  push) echo "push $*" >> "$CALLS"; exit 0 ;;
  log) echo "$BRANCH_BY"; exit 0 ;;
esac
exec ${realGit} "$@"`,
  );
  stub("npm", "exit 0");
  stub(
    "npx",
    `[ "$2" = build ] || exit 0
[ "$BUILD" = throws ] && exit 1
for f in ${GENERATED.join(" ")}; do echo "\${CONTENT:-old}" > "$f"; done
[ "$BUILD" = below-aa ] && exit 1
exit 0`,
  );
  stub(
    "gh",
    `echo "gh $*" >> "$CALLS"
[ "$2" = list ] && echo "\${OPEN_PRS:-0}"
[ "$2" = create ] && [ -n "$PR_REFUSED" ] && exit 1
exit 0`,
  );
  const git = (...a) => spawnSync(realGit, a, { cwd: kit });
  git("init", "-q");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "-c", "commit.gpgsign=false", "commit", "-qm", "kit");
  writeFileSync(join(kit, "change"), "x\n"); // something for the pull request step to commit
  const out = join(dir, "output");
  const calls = join(dir, "calls");
  writeFileSync(out, "");
  writeFileSync(calls, "");
  const r = spawnSync("bash", ["-e", "-c", step.run], {
    cwd: kit,
    encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_OUTPUT: out, CALLS: calls, TAG: "v9.0.0", CHECK: "success", GIT_CONFIG_GLOBAL: "/dev/null", ...env },
  });
  const result = { status: r.status, log: r.stdout + r.stderr, output: readFileSync(out, "utf8"), calls: readFileSync(calls, "utf8") };
  rmSync(dir, { recursive: true });
  return result;
}

test("rebuild: reports whether the generated kit changed", () => {
  const same = run(rebuild);
  assert.equal(same.status, 0, same.log);
  assert.match(same.output, /changed=false/);
  const changed = run(rebuild, { CONTENT: "new" });
  assert.equal(changed.status, 0, changed.log);
  assert.match(changed.output, /changed=true/);
});

test("rebuild: a build that writes nothing fails; one that writes the files and exits 1 goes on to the check", () => {
  const thrown = run(rebuild, { BUILD: "throws" });
  assert.notEqual(thrown.status, 0);
  assert.match(thrown.log, /did not write/);
  assert.doesNotMatch(thrown.output, /changed=/);
  const belowAa = run(rebuild, { BUILD: "below-aa", CONTENT: "new" });
  assert.equal(belowAa.status, 0, belowAa.log);
  assert.match(belowAa.output, /changed=true/);
  assert.notEqual(run(rebuild, { NO_TAGS: "1" }).status, 0);
});

test("pull request: opened unless one is already open; a refused gh pr create fails the run, also on the next one", () => {
  const first = run(openPr);
  assert.equal(first.status, 0, first.log);
  assert.match(first.calls, /push .*semi-update\/v9\.0\.0[\s\S]*gh pr create/);
  const already = run(openPr, { OPEN_PRS: "1", BRANCH_BY: BOT });
  assert.equal(already.status, 0, already.log);
  assert.doesNotMatch(already.calls, /push|pr create/);
  assert.notEqual(run(openPr, { PR_REFUSED: "1" }).status, 0);
  // The branch of the refused run is still there: try again, do not end green.
  const retry = run(openPr, { PR_REFUSED: "1", BRANCH_BY: BOT });
  assert.notEqual(retry.status, 0);
  assert.match(retry.calls, /gh pr create/);
  const theirs = run(openPr, { BRANCH_BY: "person@example.com" });
  assert.notEqual(theirs.status, 0);
  assert.doesNotMatch(theirs.calls, /push|pr create/);
});

test("token and check: no persisted credentials, the token only in the pull request step, the kit checked before it", () => {
  assert.equal(steps.find((s) => s.uses?.startsWith("actions/checkout")).with["persist-credentials"], false);
  assert.deepEqual(steps.filter((s) => JSON.stringify(s).includes("github.token")), [openPr]);
  assert.ok(steps.indexOf(rebuild) < steps.indexOf(check) && steps.indexOf(check) < steps.indexOf(openPr));
  assert.match(check.run, /semi-brand check\n.*semi-brand site/);
  assert.equal(check["continue-on-error"], undefined);
  assert.match(openPr.if, /!cancelled\(\)/);
});
