---
description: Plan a change and save it to a Markdown file
argument-hint: "[task or scope]"
---
Create an implementation plan for: ${@:-the current task}

Do not edit code, commit, or run mutating commands. Read the project's `AGENTS.md` and the relevant code, tests, config, and docs first. Use the current conversation and any existing specs/plans as needed.

If a missing answer blocks a safe plan, ask before writing. Otherwise record assumptions and open questions in the plan rather than guessing.

Save the plan to a Markdown file:
- If the request names a plan file path, use it.
- Otherwise create `PLAN-<short-kebab-case-slug>.md` in the repository root.
- If the target file already exists, read it first. Update it only if it clearly covers the same work and the user asked to revise it; otherwise pick a new filename or ask before overwriting. Never silently overwrite an existing plan.

Keep the plan concise, proportional to the task, and actionable. Record decisions and contracts, not a full implementation:
- **Goal and success criteria**: what must be true when done, with observable acceptance checks specific enough to catch a plausible wrong implementation.
- **Scope and non-goals**: what changes, what does not, and relevant constraints.
- **Current state**: only findings that shape the plan, with exact file paths and symbols.
- **Approach and decisions**: for material choices, the chosen approach, alternatives/trade-offs, and assumptions. Omit if straightforward.
- **Steps**: ordered steps for the smallest complete change; name exact files/interfaces and note tests and doc updates. Make each step independently checkable where practical, and reuse existing patterns/helpers without speculative abstractions.
- **Verification**: exact commands or checks to run, with expected results where useful.
- **Open questions and risks**: material unknowns or decisions for the user; don't hide uncertainty.

Before saving, self-check: every requirement maps to a step, names/interfaces match across steps, and there are no placeholders. If the work is too large for one reviewable plan, say so and propose splitting it.
Ask only about decisions that materially affect scope or behavior. After writing the file, give a brief summary, the file path, and any blocking questions in chat. Do not paste the full plan or start implementing until the user approves.
