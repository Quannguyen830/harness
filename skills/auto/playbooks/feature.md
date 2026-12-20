# Feature

You own the design. Plan, build, verify.

1. Trace the part of the system the change touches.
2. Name the data shape before writing logic: the types and structure that hold it (a table instead of branches, one state instead of several booleans) and who owns each piece of state. Keep boring code where the shape is already clear. For a change that crosses module boundaries, sketch two shapes and take the one where callers need to know least.
3. Split the work into the smallest units that can each be checked. Build, verify and commit one before starting the next, test-first where a cheap test fits (`harness:tdd`).
4. Write the code yourself. Hand a unit to a subagent only when it is large and independent; give it the file paths, the data shape and what success looks like, then review its diff.
5. Verify on the surface the user sees: the running page or the real CLI. "Inconclusive" or the wrong surface is not a pass.

**Report:** what you built, what you chose and why, open decisions.
