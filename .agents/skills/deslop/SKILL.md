---
name: deslop
description: Review the current diff against the base branch and remove AI-generated noise while preserving behavior and project conventions.
---

# Deslop

Use this skill before committing or opening a pull request. Inspect the current diff against `main` (or the repository's configured default branch), then clean only changes introduced by the current work.

## Check for

- Comments that merely narrate obvious code or explain a single line.
- Defensive null checks on values already validated by the surrounding control flow.
- Unnecessary `try/catch` wrappers that swallow or repackage errors without a project convention.
- `any` casts, `@ts-ignore`, and other type escapes added to bypass a real type issue.
- Inline Python imports where module-level imports are the local convention.
- Abstractions, helpers, or configuration added without a concrete reuse case.
- Formatting or naming that is inconsistent with the surrounding file.

## Workflow

1. Read the relevant files and inspect `git diff main...HEAD` plus any uncommitted diff.
2. Separate intentional product behavior from stylistic noise.
3. Make the smallest safe cleanup; do not rewrite unrelated code.
4. Run the narrowest relevant checks (typecheck, lint, tests, or build).
5. Report what was removed and any findings that require a product decision.

Never remove error handling, validation, comments, or types merely because they look verbose; preserve them when they encode a real boundary, security rule, accessibility requirement, or non-obvious domain decision.
