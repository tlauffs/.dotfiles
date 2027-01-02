---
description: Break current work into incremental commits
argument-hint: "[scope or instructions]"
---
Break this work down into incremental commits on top of each other. We don't want anything too small, and we don't want one mega commit. Prioritize each commit shipping coherent, reviewable, self-contained work.

Guardrails:
- Stage only files touched in this task; never use `git add -A` or `git add .`.
- Match the repository's existing commit style. Use an imperative summary under 72 characters and explain why in the body when useful.
- Do not add AI or co-author attribution. Do not push.
- If the scope is unclear or the working tree has unrelated changes, stop and ask before committing.

Scope/instructions: ${@:-current working tree changes}
