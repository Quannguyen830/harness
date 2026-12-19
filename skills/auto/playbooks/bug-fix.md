# Bug fix

Be scientific. Every shipped line traces to something you saw at runtime. A change that "might help" is a hypothesis, not a fix: it does not ship. When evidence refutes a hypothesis, revert what it motivated. Ship the smallest change the evidence justifies.

1. **Reproduce it yourself** on the surface where it happens. If it won't reproduce directly, synthesize the trigger, tighten conditions, or add logging until it fires. Ask Quan only with a specific reason you can't reach it.
2. **Binary-search the cause.** List the hypotheses, seeded by a trace of the code and by `git log` and `git blame` for when it broke. Each pass, take the split that rules out the most, and get runtime evidence. Confirm the surviving mechanism before fixing.
3. **Fix the cause, not the symptom.** A guard is a fix only when the state it handles is legitimate.
4. **Verify on the same surface.** The original repro now passes. A unit test shows branch behaviour, not the absence of the bug.
5. **Keep the repro as a test** when a cheap one can catch it, committed before the fix so history shows it failing. Skip it when it would be expensive or unclear, and say so.

**Report:** what was broken, the cause, the fix, and the repro's output before and after.
