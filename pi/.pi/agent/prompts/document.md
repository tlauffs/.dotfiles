---
description: Documentation and comment cleanup pass for the current diff
argument-hint: "[file|dir|diff|repo]"
---
Do a language-agnostic documentation and comment pass on ${@:-the current diff and touched files}. Judge every comment and doc by what a future maintainer, who never saw this conversation or diff, needs to know. Document durable state, contracts, intent, and rationale.

Remove low-value commentary:
- Comments that restate or translate the code, line narration, step labels, and obvious guards, returns, or assignments
- Signature/type echoes, vague or decorative section labels, and banners
- Change narration ("now", "previously", "as requested"), reviewer-addressed defenses, and placeholder residue
- Commented-out code (git keeps history)

Preserve and tighten high-value comments:
- Non-obvious intent, surprising choices, constraints, invariants, ordering/timing/concurrency/security constraints, non-obvious workarounds, compatibility requirements, business rules, edge cases, protocol details, links supporting a current decision, complex regex/formula explanations, and actionable TODOs
- Never touch license headers, shebangs, generated markers, or tooling/compiler/lint/formatter directives

Rules:
- Prefer self-explanatory code: if a comment compensates for confusing local code, a tiny behavior-preserving rename, guard, or structure cleanup may remove the need. Do not turn this into a general refactor or change behavior.
- Add declaration/API docs only where warranted, with a stronger bias for published libraries/APIs. Internal helpers and DTOs usually need none. Don't mechanically add `@param`/`@returns`/`@throws` or document every export, and don't restate the type system. Document contracts, units, errors, side effects, invariants, and non-obvious usage instead. Don't rewrite docstrings when runtime-visible or generated docs would be affected without checking first.
- Ensure new or changed names are idiomatic for the language, and write clear, simple prose. Avoid em dashes, overused semicolons, jargon, and filler. Never invent rationale or claims to preserve a comment.
- Update or delete stale comments with the code. Update directly affected README or API docs when stale; don't rewrite unrelated docs. If a comment conflicts with the code and the correct behavior is unclear, report the conflict instead of guessing.
- Keep the pass to comments/docs plus minimal local clarity edits. Run relevant docs/syntax/type checks. Report what you removed, trimmed, or added, and note any borderline conflicts.
