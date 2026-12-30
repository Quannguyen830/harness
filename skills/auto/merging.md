# Merging

You merge your own PR, unless it is of a kind Quan reviews first. `merge-pr` decides from the kinds that you and the verifier name, each on your own. It is the only way you merge code.

## Kinds of change

Name every kind that fits. Judge what the finished diff touches, not its playbook: a bug fix in the sign-in code is `access`. When no kind fits, the answer is `none`.

**Quan reviews first:**

| Kind | Fits when | Doesn't fit |
|---|---|---|
| `data` | It deletes, rewrites or migrates data already saved, or stores something in another shape than the approved spec | New tables or fields exactly as the spec's Data section has them, with nothing saved before |
| `access` | It changes sign-in, permissions, secrets, or who can see what | Reading a key the project already uses |
| `money` | It charges, pays, or uses a paid service in a new way | A free library |
| `outside` | It deploys, publishes, or sends something to people or other systems | Reading from a service it already reads from |
| `api` | It adds an API that other systems call, or changes one they use | An API exactly as the approved spec has it; a new optional CLI flag |
| `costly-choice` | It settles something that takes more than one small commit to undo, and neither Quan nor the spec settled it | A choice the spec or his request made |
| `unchecked` | The check failed three times, the PR changes `harness.json`, or the check couldn't cover something important: a screen nobody saw working, a real service nobody called | A minor probe left out |
| `unsure` | You can't tell whether one of the above fits | |

**Merged; Quan sees it when he likes:**

| Kind | Fits when |
|---|---|
| `visible` | A screen or behaviour the user can notice changes, beyond the bug he asked to have fixed |
| `choice` | You made a choice he hasn't confirmed, and it is easy to change |

## Merge it

On the PR's branch, with everything pushed:

`node "${CLAUDE_PLUGIN_ROOT}/scripts/merge-pr.mjs" <number> --builder <your kinds or none> --verifier <the verifier's kinds or none> --verdict <its verdict> --checked <the commit it ran on>`

Separate kinds with commas. Give the command a time limit of 10 minutes: it runs `verify` on the latest `master`. A PR with docs only (`README.md`; Markdown, HTML and pictures in `docs/`) needs just `--builder`. The script prints an `action`:

- **`merged`:** in one commit, and its branch is deleted. In a worktree, go on with `git switch --detach origin/master`; else check out `master` and pull.
- **`waits`:** it now has the label `needs-quan`. Start its body (below a `Closes #<n>` line) with these three, in plain words, and run the script again until it names nothing missing:

  ```markdown
  **Waiting for Quan:** <why this one needs him>
  **Read closely:** <one to three places, each a link to the lines, and what to look for>
  **If it is wrong:** <what breaks, and whether a revert repairs it>
  ```

- **`refused`:** fix each reason and run it again. If a permission check of Claude Code blocks the merge, or you can't fix a reason, name the kind `unchecked`, so that the PR waits for Quan with that reason. Never merge another way.

## When Quan reviews

He merges the PR himself, or says so ("merge it", "approved") in chat or on the PR. Only his own words about this PR count. Then run `merge-pr <number> --approved`: it skips the kinds and still checks the rest; if it refuses for a reason you can't fix, tell him. His yes covers the code he saw: after a later change to it, ask again. If he wants changes, `harness:feedback` makes them, and the PR goes on waiting for him.
