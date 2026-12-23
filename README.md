# Release action

[![Release](https://github.com/8beets/release-action/actions/workflows/release.yml/badge.svg)](https://github.com/8beets/release-action/actions/workflows/release.yml)

Release a repository from its [Conventional Commits](https://www.conventionalcommits.org/) with
[semantic-release](https://github.com/semantic-release/semantic-release). The action tags the checked-out commit on
`main`, writes the notes to GitHub Releases and can publish to npm. It never commits to the repository.

The release tools live here, with one lockfile, so repositories that use the action need no release configuration or
dependencies of their own.

## Usage

```yaml
name: Release

on:
  push:
    branches: [main]

permissions: {}

concurrency:
  group: release-main
  cancel-in-progress: false

jobs:
  release:
    runs-on: ubuntu-latest
    environment: npm
    permissions:
      contents: write # tag and GitHub release
      id-token: write # npm trusted publishing
    steps:
      - uses: actions/checkout@<commit>
        with:
          fetch-depth: 0
          persist-credentials: false
      - run: npm ci
      - uses: 8beets/release-action@<commit>
        with:
          npm-publish: ${{ vars.PUBLISH_TO_NPM }}
```

Pin the action to a commit SHA. Run your tests in a job that `release` needs.

| Input | Default | |
| --- | --- | --- |
| `npm-publish` | `false` | `true` publishes the package in the workspace to npm |
| `github-token` | the job's token | Pushes the tag and creates the GitHub release |

| Output | |
| --- | --- |
| `version` | The released version without the `v`, or empty when nothing was released |

A `fix` or `perf` commit releases a patch, `feat` a minor, and `!` or a `BREAKING CHANGE:` footer a major, including on
0.x. Other types release nothing. Without an earlier `v*` tag the first release is 1.0.0, so tag `v0.1.0` by hand to
start lower.

The action installs Node 26 and leaves it on the `PATH`. Its settings take precedence over any semantic-release
configuration in your repository.

### npm

The npm plugin uses [trusted publishing](https://docs.npmjs.com/trusted-publishers) with provenance, so no token is
needed. On npm, name **your** repository, the workflow file that uses this action and its environment. A package that
is not on npm yet needs a first version published by hand. Keep `version` in `package.json` at a placeholder such as
`0.0.0-development`; the real one is set in the runner while packaging.

### Another registry

Leave `npm-publish` off and pass the `version` output to a later job:

```yaml
  publish:
    needs: release # declare version under the release job's outputs
    if: needs.release.outputs.version != ''
```

### After a failure

If the tag exists but publishing failed, check the registry first. Running the release again skips a version that is
already tagged.

## Pull request titles

`pr-title` fails when a pull request title is not a Conventional Commit subject, which matters when you squash. It
needs no checkout and no permissions.

```yaml
on:
  pull_request:
    types: [opened, edited, reopened, synchronize]

permissions: {}

jobs:
  title:
    name: Conventional PR title
    runs-on: ubuntu-latest
    steps:
      - uses: 8beets/release-action/pr-title@<commit>
```

## Pull request commits

`commits` fails when a commit of the pull request is not a Conventional Commit, which matters when you merge without
squashing, because each commit then counts for the release. Merge commits are left out. It needs the full history.

```yaml
      - uses: actions/checkout@<commit>
        with:
          fetch-depth: 0
          persist-credentials: false
      - if: github.event_name == 'pull_request'
        uses: 8beets/release-action/commits@<commit>
```

## Development

Run `npm ci --ignore-scripts` and `npm test` with Node 26.13 or later. The tests release a throwaway repository
against a local stand-in for the GitHub API. Merging to `main` releases this action with itself.

Licensed under [MIT](LICENSE).
