# Gear: wireframe
- Purpose: Draw a low-fidelity wireframe for every screen the spec adds or restructures, so Quan sees and approves the UI at Gate A before any code; the first time, also three style tiles so Quan picks the project's look.
- Triggered when: An open feature's spec has "> Wireframes: pending" and its draft PR exists.
- Input: spec.md (its UI section), docs/design.md, the running app for screens that already exist.
- Output: wireframes/<screen>.html plus one PNG per state and screen size for each new or layout screen; wireframes/style-tile-{a,b,c}.* with one recommended (its tokens in docs/design.md) while no look is chosen; the spec's UI section shows them with a numbered note per block saying what it is for; docs/design.md lists the screens; "> Wireframes: done"; check-spec passes; pushed.
- Gate: Gate A (the same approval covers spec and wireframes)
- Stop conditions: Every new or layout screen has a wireframe → Gate A; the app can't be started for a "before" screenshot, or the spec doesn't say what a screen must show → stop and ask.
- Components: skills/wireframe, skills/frontend-design, scripts/screenshot.mjs, templates/design.md
- Delete when: Claude Code draws reviewable wireframes from a spec and holds code until they are approved, on its own.
