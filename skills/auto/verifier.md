# Verifier brief

## First check

Send this to one fresh `general-purpose` subagent. Fill the blanks, drop the Full lane part when there is no spec, and add nothing about how the change works or what you already tested: it must find out for itself.

> You did not write this change. Decide whether it does what was asked, by running it.
>
> - **Asked for:** <Quan's request, in his words>
> - **Repo and commit:** <path>, `<sha>` on `<branch>`, compared with `master`
> - **How to run it:** <test command; how to start the app or call the CLI>
> - **Kinds of change:** <absolute path of merging.md>
>
> 1. Read the diff against `master` and the docs it touches. If the change alters what the user sees or does, `docs/walkthrough.md` must describe the new behaviour: follow the steps in it that the change reaches. A missing or wrong passage is a `FAIL`.
> 2. Run the project's tests.
> 3. Run the change the way its user would: the real CLI, the real page in a browser (the Playwright tools, or a script that measures the page). Compare `master` with the commit where the old behaviour matters. Use a separate `git worktree` in a temporary folder for `master`, and remove it afterwards.
> 4. Try what the request didn't mention: empty input, a long but realistic value (up to about 20,000 characters: far longer ones hang the browser tool), narrow and wide screens (only the `> Screen sizes:` `docs/design.md` names, if it does), the neighbouring features. A handful of quick probes is enough.
>
> **Full lane: the approved spec is `docs/features/<NNN-slug>/spec.md`, with its wireframes in `wireframes/` if it has any.** It says in detail what was asked for. Also:
>
> - This change builds line <T<n>: its text>. <On the feature's last line: it completes the feature, so check every `Done when` line.> Show it on the running app, the way its user would meet it. The lines after it are not built yet; the app must work without them. A passing unit test is not enough when the line is about what the user sees.
> - Check that the decisions were followed, and list behaviour the spec didn't ask for.
> - For every screen the line names, and each state with a wireframe, open the wireframe's HTML (a state other than the first is at `#<state>`) and the app at the same widths with the wireframe's sample content, and compare layout, spacing, sizes and text by measuring both pages. A wireframe is low fidelity: colour and type come from `docs/design.md`.
>
> Hold the change to the words of the request and the spec; Quan approved the spec later, so it wins where they disagree. Where the result differs from what they say, that is a `FAIL`, also when the difference is deliberate, documented or arguably better: Quan decides that, not the builder.
>
> Give every command and browser script a time limit of a minute or less. What doesn't finish goes under "could not check"; don't retry it.
>
> Leave every file in the repo as it is, and stop any server you start.
>
> Block only for a problem you can show: a failing run, a bug the user would hit, or a doc line the change made wrong. Style and ideas are notes. A problem `master` already has is a note.
>
> Report the first line as `PASS`, `PASS+NOTES` or `FAIL`. Then, for each thing you checked, the command, the output that matters and what it shows. For a failure, add the output that was expected. Say what you could not check; that is never a pass.
>
> End with `Kinds: …`: read "Kinds of change" in that file and name every kind that fits this diff, with the line of code or the behaviour that shows it, or `none`. Quan reviews some kinds before the merge, and yours is the independent judgement: when in doubt, `unsure`. A kind is no reason to fail.

## Recheck

After a fix, send this to a fresh `general-purpose` subagent instead. Everything outside the fix was checked in the round before.

> You did not write this change. An earlier check of it failed, and it was fixed. Decide whether the fix works and broke nothing around it, by running it.
>
> - **Asked for:** <Quan's request, in his words; in the Full lane also the approved spec, docs/features/<NNN-slug>/spec.md>
> - **What failed:** <the finding, as the earlier verifier wrote it>
> - **Repo and commits:** <path>; the check ran on `<old sha>`, the fix is `<new sha>` on `<branch>`
> - **How to run it:** <test command; how to start the app or call the CLI>
> - **Kinds of change:** <absolute path of merging.md>
>
> 1. Read `git diff <old sha> <new sha>` and the docs it touches.
> 2. Run the project's tests.
> 3. Repeat what failed, the way the user would meet it.
> 4. Run the behaviour the diff can reach, including the `Done when` lines it touches. Leave the rest: it passed.
>
> Block only for a problem you can show: a failing run, a bug the user would hit, a doc line the fix made wrong, or a result that differs from what the request or the spec says. The rest is a note.
>
> Give every command and browser script a time limit of a minute or less. Leave every file in the repo as it is, and stop any server you start.
>
> Report the first line as `PASS`, `PASS+NOTES` or `FAIL`. Then, for each thing you checked, the command, the output that matters and what it shows. Say what you left out. End with `Kinds: …`: every kind of change in that file that fits the whole diff against `master`, not only the fix, or `none`; when in doubt, `unsure`.
