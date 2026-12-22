// Runs release.mjs against a throwaway repository and a stand-in for the GitHub API.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

const script = join(import.meta.dirname, "..", "release.mjs");
const repository = "https://github.com/acme/widgets";

async function release(t, message) {
  const root = mkdtempSync(join(tmpdir(), "release-"));
  const cwd = join(root, "work");
  const remote = join(root, "remote.git");
  const output = join(root, "output");
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", remote]);
  execFileSync("git", ["init", "-q", "-b", "main", cwd]);
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.org");
  git("config", "commit.gpgsign", "false");
  git("config", `url.${remote}.insteadOf`, repository);
  git("remote", "add", "origin", repository);
  git("commit", "-q", "--allow-empty", "-m", "feat: first version");
  git("tag", "v0.1.0");
  git("commit", "-q", "--allow-empty", "-m", message);
  git("push", "-q", "origin", "main", "--tags");
  writeFileSync(output, "");

  const releases = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    response.setHeader("Content-Type", "application/json");
    if (request.method === "POST" && request.url === "/repos/acme/widgets/releases") {
      releases.push(JSON.parse(body));
      response.statusCode = 201;
      response.end(JSON.stringify({ id: 1, html_url: `${repository}/releases/1` }));
    } else {
      response.end(JSON.stringify({ permissions: { push: true }, clone_url: repository, full_name: "acme/widgets" }));
    }
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => {
    server.close();
    rmSync(root, { recursive: true, force: true });
  });

  await promisify(execFile)(process.execPath, [script], {
    cwd,
    env: {
      PATH: process.env.PATH,
      HOME: root,
      GITHUB_ACTIONS: "true",
      GITHUB_EVENT_NAME: "push",
      GITHUB_REF: "refs/heads/main",
      GITHUB_REPOSITORY: "acme/widgets",
      GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`,
      GITHUB_TOKEN: "test",
      GITHUB_OUTPUT: output,
    },
  });
  return { releases, output: readFileSync(output, "utf8"), tags: git("ls-remote", "--tags", "origin"), head: git("rev-parse", "HEAD") };
}

for (const [message, version] of [
  ["fix(parser): keep empty items", "0.1.1"],
  ["feat: add a parser", "0.2.0"],
  ["feat!: rename the parser", "1.0.0"],
]) {
  test(`"${message}" releases ${version}`, async (t) => {
    const { releases, output, tags, head } = await release(t, message);
    assert.equal(output, `version=${version}\n`);
    assert.ok(tags.includes(`${head}\trefs/tags/v${version}`));
    assert.equal(releases.length, 1);
    assert.equal(releases[0].tag_name, `v${version}`);
  });
}

test("a CI commit releases nothing", async (t) => {
  const { releases, output, tags } = await release(t, "ci: cache less");
  assert.equal(output, "");
  assert.equal(releases.length, 0);
  assert.equal(tags.split("\n").length, 1);
});
