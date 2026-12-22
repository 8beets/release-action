import { appendFileSync } from "node:fs";
import semanticRelease from "semantic-release";

const preset = "conventionalcommits";

// Options passed here win over any semantic-release config in the caller's repository.
const result = await semanticRelease({
  branches: ["main"],
  plugins: [
    ["@semantic-release/commit-analyzer", { preset }],
    ["@semantic-release/release-notes-generator", { preset }],
    ...(process.env.NPM_PUBLISH === "true" ? ["@semantic-release/npm"] : []),
    ["@semantic-release/github", {
      successCommentCondition: false,
      failCommentCondition: false,
      releasedLabels: false,
    }],
  ],
});

if (result) appendFileSync(process.env.GITHUB_OUTPUT, `version=${result.nextRelease.version}\n`);
