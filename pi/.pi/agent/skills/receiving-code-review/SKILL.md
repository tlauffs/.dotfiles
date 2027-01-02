---
name: receiving-code-review
description: "Handle code review feedback with technical rigor: verify claims against the codebase, clarify unclear items, push back when warranted, and implement fixes incrementally. Use when the user shares PR review comments or other review feedback for the agent to address."
---

# Code Review Reception

## Overview

Code review requires technical evaluation, not performative agreement or blind implementation.

**Core principle:** Verify before implementing. Ask before assuming. Technical correctness over social comfort.

## The Response Pattern

```
WHEN receiving code review feedback:

1. READ: Read the complete feedback without reacting
2. UNDERSTAND: Restate each requirement in your own words (or ask)
3. VERIFY: Check each claim against codebase reality
4. EVALUATE: Is it technically sound for THIS codebase?
5. RESPOND: Technical acknowledgment or reasoned pushback
6. IMPLEMENT: One item at a time, testing each
```

## Clarify unclear feedback first

If any item is unclear, stop and ask about all unclear items before editing anything. Items may be related; partial understanding produces the wrong fix.

Example: for "Fix 1-6", if you understand 1, 2, 3, 6 but not 4 and 5:

- Wrong: implement 1, 2, 3, 6 now and ask about 4 and 5 later.
- Right: "I understand 1, 2, 3, 6. I need clarification on 4 and 5 before proceeding."

## Source-specific handling

### Feedback from the user

- Trusted: implement after understanding.
- Still ask if scope is unclear.
- Skip performative agreement; briefly state the requirement or just fix it.

### Feedback from external or PR reviewers

Before implementing, check:

1. Is it technically correct for THIS codebase?
2. Could it break existing functionality?
3. Why is the current implementation written this way?
4. Does it work across all supported platforms/versions?
5. Does the reviewer have full context?

If a suggestion seems wrong, push back with technical reasoning. If you can't verify it without more information, say so and ask how to proceed. If it conflicts with the user's prior decisions or architecture, stop and discuss with the user first.

Be skeptical of external feedback, but check it carefully. You and the reviewer both report to the user; don't add a feature simply because a reviewer called it "the proper way".

## YAGNI check for "professional" features

If a reviewer suggests implementing something properly, search the codebase for actual usage:

- If unused: "This endpoint isn't called. Remove it (YAGNI)?"
- If used: then implement it properly.

## Implementation order

For multi-item feedback:

1. Clarify anything unclear first.
2. Then implement in this order:
   - Blocking issues (breaks, security)
   - Simple fixes (typos, imports)
   - Complex fixes (refactoring, logic)
3. Test each fix individually.
4. Verify no regressions.

## When to push back

Push back when a suggestion:

- Breaks existing functionality
- Comes from a reviewer lacking full context
- Violates YAGNI (unused feature)
- Is technically incorrect for this stack
- Ignores legacy or compatibility constraints
- Conflicts with the user's architectural decisions

Use technical reasoning, not defensiveness. Ask specific questions and reference working tests or code. Involve the user for architectural conflicts.

## Acknowledging correct feedback

State the fix briefly and specifically, or just fix it and show the change:

- "Fixed. <Brief description of what changed>."
- "Verified; checked X and it does Y. Updated Z."

Skip performative agreement and empty flattery ("You're absolutely right!", "Great point!"). The code and a factual note show you heard the feedback.

If you pushed back and were wrong, say so factually and move on:

- "You were right; I checked X and it does Y. Fixing now."

Avoid long apologies, defending why you pushed back, or over-explaining.

## Common mistakes

| Mistake | Fix |
|---------|-----|
| Performative agreement | State the requirement or just act |
| Blind implementation | Verify against the codebase first |
| Batching without testing | One item at a time, test each |
| Assuming the reviewer is right | Check whether it breaks things |
| Avoiding pushback | Technical correctness over comfort |
| Partial implementation | Clarify all items first |
| Proceeding without being able to verify | State the limitation, ask for direction |

## GitHub thread replies

When replying to inline review comments on GitHub, reply in the comment thread (`gh api repos/{owner}/{repo}/pulls/{pr}/comments/{id}/replies`), not as a top-level PR comment.
