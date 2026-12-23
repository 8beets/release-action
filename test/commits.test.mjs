import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const root = join(import.meta.dirname, "..");
const bash = (cwd, ...args) => spawnSync("bash", args, { cwd, encoding: "utf8" });

/** Checks a pull request with these commits, merged the way GitHub tests it. */
function check(t, messages) {
  const parent = mkdtempSync(join(tmpdir(), "commits-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const cwd = join(parent, "work");
  execFileSync("git", ["init", "-q", "-b", "main", cwd]);
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org", "-c", "commit.gpgsign=false", ...args], { cwd, stdio: "pipe" });
  const commit = (message) => git("commit", "-q", "--allow-empty", "-m", message);
  commit("Not checked, because it is on main already");
  git("switch", "-qc", "change");
  for (const message of messages) commit(message);
  git("switch", "-q", "main");
  commit("Not checked either");
  git("switch", "-q", "change");
  git("merge", "-q", "--no-ff", "-m", "Merge branch 'main' into change", "main");
  git("switch", "-q", "main");
  commit("Nor this one");
  git("merge", "-q", "--no-ff", "-m", "Merge change into main", "change");
  execFileSync("git", ["clone", "-q", "--depth=2", `file://${cwd}`, join(parent, "shallow")], { stdio: "pipe" });
  return { full: bash(cwd, join(root, "commits/check.sh")), shallow: bash(join(parent, "shallow"), join(root, "commits/check.sh")) };
}

test("accepts Conventional Commits", (t) => {
  const { full } = check(t, ["feat: add a parser", "fix(parser)!: drop empty items\n\nBREAKING CHANGE: they are gone"]);
  assert.equal(full.status, 0, full.stdout);
});

test("names each other commit", (t) => {
  const { full } = check(t, ["Add a parser", "feat: test it", "feat:missing space"]);
  assert.equal(full.status, 1);
  assert.equal(full.stdout.match(/::error::Commit/g).length, 2);
});

test("refuses a shallow checkout", (t) => {
  const { shallow } = check(t, ["feat: add a parser"]);
  assert.equal(shallow.status, 1);
  assert.match(shallow.stdout, /fetch-depth: 0/);
});

test("checks a pull request title", () => {
  const subject = (text) => bash(root, "check-subject.sh", text).status;
  assert.equal(subject("feat(client): support pagination"), 0);
  assert.equal(subject("Support pagination"), 1);
  assert.equal(subject("feat: "), 1);
  assert.equal(subject("wip\nfeat: hidden"), 1);
});
