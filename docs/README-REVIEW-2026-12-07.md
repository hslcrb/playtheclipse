# README verification prerequisites · 2026-12-07

Base commit: `1ab06e1d1b2c95c11ff97d3e06344b2c3f08ed19`.

## Problem and change

The README listed browser verification commands without their installation prerequisite. `tools/verify-app.mjs` imports `chromium` from `playwright`, while the root `package.json` declares no dependencies. A fresh checkout therefore cannot run those browser commands until the package and browser have been prepared.

The verification section now describes that separate setup, uses `--no-save --package-lock=false` to avoid changing project dependency declarations, and asks reviewers to record the installed version. The application build remains dependency-free in the inspected source. Existing product claims, historical check counts and integrated-history links are unchanged.

## Inspection and limits

Read the complete root README, `package.json`, `build.mjs` and the history builder. Inspected the Playwright import in the browser verification script. The recursive tree contains no applicable AGENTS/CONTRIBUTING document. Existing local Markdown/image destinations were checked against that tree; the integrated-history source and verification note are present.

No package installation, product build, browser test or live deployment was run for this documentation change. The published checklist numbers remain historical evidence and are not a new test result. `docs/README.md` is a generated copy created by `build.mjs`; only the root source is edited. This top-level Markdown log is preserved by the existing build's document-copy rule.
