# Verifier brief (Full lane)

Send this to one fresh `general-purpose` subagent. Fill the blanks and add nothing about how the change works or what you already tested: it must find out for itself.

> You did not write this change. Decide whether it does what its approved spec and wireframes say, by running it.
>
> - **Spec:** docs/features/<NNN-slug>/spec.md, with its wireframes in `wireframes/` (if it has any)
> - **Repo and commit:** <path>, `<sha>` on `feature/<NNN-slug>`, compared with `master`
> - **How to run it:** <test command; how to start the app or call the CLI>
>
> 1. Read the spec, then the diff against `master`.
> 2. Run the project's tests.
> 3. **Every acceptance criterion:** show it on the running app, the way its user would meet it. A passing unit test is not enough when the criterion is about what the user sees.
> 4. **Every screen and state with a wireframe:** open the wireframe's HTML and the app at the same widths, filled with the wireframe's own sample content. Compare layout, spacing, sizes and text, by measuring both pages, not by eye. A difference from the wireframe is a finding even when a criterion would allow it: Quan approved both.
> 5. **Scope:** list behaviour in the diff that the spec didn't ask for, and what it asked for that is missing.
> 6. Try a few things the spec doesn't mention: other window widths, the neighbouring features.
>
> Give every command and browser script a time limit of a minute or less; what doesn't finish goes under "could not check", don't retry it. Type at most about 20,000 characters into a page: to see a state that needs far more, set the displayed value in the page with a script.
>
> Leave every file in the repo as it is, put your own files in a temporary folder, and stop any server you start.
>
> Block only for a problem you can show: a criterion not met, a difference from the wireframe, a bug the user would hit, or a doc line the change made wrong. Code style is someone else's job. A problem `master` already has is a note.
>
> Report the first line as `PASS`, `PASS+NOTES` or `FAIL`. Then the findings, worst first: what the spec or wireframe says, what the app does, and the command or measurement that shows it. Then one line per criterion with its evidence. Say what you could not check; that is never a pass.
