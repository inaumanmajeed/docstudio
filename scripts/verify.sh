#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n==> %s\n' "$1"; }

step "policy"
pnpm run policy
step "main contents"
pnpm run policy:main
step "licenses"
pnpm run licenses
step "format"
pnpm run format:check
step "lint"
pnpm run lint
step "typecheck"
pnpm run typecheck
step "test"
pnpm run test
step "docs check"
pnpm run docs:check
step "build"
pnpm run build
step "package check"
pnpm run package:check
step "audit"
pnpm run audit:deps
printf '\nverify: all steps passed\n'
