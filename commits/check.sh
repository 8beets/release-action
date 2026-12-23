#!/usr/bin/env bash
# Checks the commits that the checked-out merge commit of a pull request adds. Merge commits are left out.
set -euo pipefail

if [[ "$(git rev-parse --is-shallow-repository)" == true ]] || ! git rev-parse -q --verify HEAD^2 >/dev/null; then
  echo "::error::Check out the pull request's merge commit with fetch-depth: 0 first"
  exit 1
fi
commits=$(git log --no-merges --format=%H HEAD^1..HEAD^2)
status=0
for commit in $commits; do
  message=$(git show -s --format=%B "$commit")
  subject=${message%%$'\n'*}
  if ! bash "$(dirname "$0")/../check-subject.sh" "$subject"; then
    echo "::error::Commit ${commit:0:7} needs a Conventional Commit subject such as feat(client): support pagination"
    status=1
  fi
done
exit "$status"
