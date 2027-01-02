---
description: Write a handoff prompt for a fresh agent
argument-hint: "[next session focus]"
---
Write a handoff prompt for another highly capable, trusted agent. Return it as a fenced Markdown code block in chat; do not create a file unless explicitly asked.

Trust the next agent; don't be overly defensive.

Include:
- The date and time you wrote it, and a note that state may have moved on since then: re-check branches, PRs, and issues before acting.
- The current state and key decisions.
- Next steps and relevant constraints or gotchas.
- Artifacts by path or URL; don't duplicate what specs, plans, commits, or diffs already capture.
- Suggested skills or commands for the next agent when useful.

Redact secrets, API keys, credentials, and private data.

If a focus was provided, tailor the handoff to it: ${@:-not provided}
