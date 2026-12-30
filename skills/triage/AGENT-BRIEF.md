# Writing agent briefs

The brief is the contract an agent works from when it picks the ticket up. The request above it is context.

## Principles

### Durability over precision

The ticket may wait for weeks while the code changes. Write the brief so it stays useful when files are renamed, moved or refactored.

- **Do** describe interfaces, types and behavioural contracts, and name the types, functions or config shapes to look for
- **Don't** reference file paths or line numbers: they go stale
- **Don't** assume the current structure will remain

### Behavioural, not procedural

Describe **what** the system should do, not **how** to build it. The agent explores the code fresh and makes its own implementation decisions.

- **Good:** "The `SkillConfig` type should accept an optional `schedule` field of type `CronExpression`"
- **Bad:** "Open src/types/skill.ts and add a schedule field on line 42"

### Complete acceptance criteria

Each criterion is concrete and can be checked on its own.

- **Good:** "Running the CLI with `--json` on a missing file prints valid JSON and exits with 1"
- **Bad:** "Errors should work correctly"

### Explicit scope

Say what is out of scope, so the agent doesn't gold-plate or guess about neighbouring features.

### Name what it waits for

Work that needs another PR or ticket to be merged first says so on a line of its own: `Depends on #<n>`. `/next` leaves the ticket alone until that PR is merged or that ticket is closed. When a PR is closed without a merge, ask Quan whether the work still makes sense, then change or remove the line.

## Template

```markdown
## Request

> <Quan's words>

## Agent brief

**Summary:** one line on what needs to happen

**Current behaviour:** what happens now. For a bug: the broken behaviour, how you reproduced it and what you saw.

**Desired behaviour:** what happens once the work is done, with edge cases and error conditions.

**Key interfaces:**
- `TypeName` or `functionName()`: what changes and why

**Acceptance criteria:**
- [ ] Specific, testable criterion

**Out of scope:**
- What this ticket must leave alone
```

Drop "Key interfaces" when there are none to name.

## Example

```markdown
## Request

> the long descriptions are cut in the middle of a word, fix it

## Agent brief

**Summary:** Skill description truncation cuts mid-word

**Current behaviour:** A description over 1024 characters is cut at exactly 1024, whatever the word boundary. Reproduced with a 1100-character description: the output ends in "wants to confi".

**Desired behaviour:** Truncation breaks at the last word boundary before 1024 characters and appends "...".

**Key interfaces:**
- `SkillMetadata.description`: the type stays; the logic that fills it must respect word boundaries

**Acceptance criteria:**
- [ ] Descriptions of up to 1024 characters are unchanged
- [ ] Longer ones end at a word boundary, followed by "..."
- [ ] The total length, "..." included, is at most 1024

**Out of scope:**
- Changing the 1024 limit
```
