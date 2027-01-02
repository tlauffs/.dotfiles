---
description: Find simplification opportunities that result in net less code
argument-hint: "[diff or scope]"
---
Now do a pass through ${@:-the current git diff} and look for any simplification opportunities that result in net less code.

We want to avoid over-defensive validations that are already asserted ahead of time or that result in acceptable errors downstream. We want to avoid overly generalized functions or small one-time-use helpers. We want to avoid tests that are redundant or not valuable enough. There may be none. If there is nothing worth simplifying, say so.
