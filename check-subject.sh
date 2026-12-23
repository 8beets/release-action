#!/usr/bin/env bash
# Fails unless the argument is a Conventional Commit subject.
pattern='^(build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test)(\([[:alnum:]_./-]+\))?!?: [^[:space:]]'
[[ "$1" =~ $pattern ]]
