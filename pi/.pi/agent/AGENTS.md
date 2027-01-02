# Global engineering guidelines

## Scope and approach

- Read the code, callers, tests, and config your change touches before editing.
  Follow the project's conventions, tooling, and language/framework best practices.
  Don't invent behavior for undocumented requirements; follow existing behavior
  and conventions where possible.
- Implement only the requested task, completely: update callers, tests, and docs
  the change affects. Every changed line should trace to the request. If you
  notice an unrelated bug, dead code, or improvement, report it to the user
  instead of fixing it.
- Ask before larger decisions: architecture or public API/contract changes, new
  dependencies, config/schema changes, deleting/moving files, expanding scope,
  or risky/irreversible actions. Ask only when a wrong guess would be costly;
  make small reversible calls yourself and state the assumption. Ask first if
  requirements conflict, are unclear, or expected behavior can't be established
  from existing code, tests, docs, or conventions.
- For non-trivial work, state a short plan (changes + checks) before editing;
  pause for approval if it makes a larger decision or expands scope.
- Never overwrite unrelated user changes. Clean up only what your change makes
  obsolete; leave no scratch files, debug output, or dead code.

## Code and comments

- Prefer simple, readable, idiomatic code over clever or dense code; a shorter
  diff that is harder to read is not smaller.
- Choose the smallest complete solution: reuse existing code, then the standard
  library or an installed dependency, before writing new code. Don't add
  abstractions, wrappers, options, or configuration until a repeated concrete
  need exists; no "for later" code.
- Validate at trust boundaries and where errors are meaningful. Don't add
  redundant validation or handle unreachable cases; never swallow errors or trim
  error handling, validation, or security to shrink a diff.
- Comment only what the code can't show: intent, constraints, contracts, and
  gotchas. Keep comments brief; don't restate code. Preserve unrelated comments
  and update or remove stale ones.
- Add or update focused tests for behavior changes and bug fixes; avoid
  redundant or implementation-coupled tests. Update directly affected docs.

## Verification and git

- Verify before claiming success: run relevant tests, typecheck, lint, build, or
  reproduce the behavior. Start with the narrowest relevant tests, then expand
  when shared functionality or integration boundaries are affected. Re-run
  affected checks after your last edit. If a test fails, determine whether your
  changes caused it before fixing it.
- Don't commit, push, or open a PR unless asked. A commit request does not
  authorize a push; never chain commit and push.
- When asked to commit: make coherent, incremental commits; stage only files
  changed in this task; never use `git add -A` or `git add .`; match the repo's
  commit style; no AI or co-author attribution.
- Keep changes easy to review. Before finishing, inspect `git diff` and
  `git status` and remove leftovers or unrelated edits. Don't reformat,
  rename, or tidy code outside the task.
- In the final response, say what changed and why, note important decisions or
  assumptions, report checks actually run and their results, and call out
  anything unverified, skipped, or needing follow-up. Don't present guesses as
  facts.

## Safety and tools

- Never read, print, log, or commit secrets or credential files unless
  necessary and explicitly intended. Redact them from output.
- Destructive or irreversible operations require explicit confirmation
  (force-push, hard reset, recursive deletes, rewriting history, dropping
  data).
- Prefer Pi's built-in `read`, `grep`, `find`, and `ls` tools for file
  inspection and search over shell commands. Use `bash` for builds, tests, git,
  and commands without a dedicated tool.
- Use web search/fetch for current external docs instead of guessing; use
  subagents for independent or parallel work and verify their findings.
- Project-specific `AGENTS.md` instructions take priority over these global
  guidelines.
