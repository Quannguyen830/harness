---
name: wireframe
description: Harness gear Wireframe. Draw a low-fidelity HTML wireframe, rendered to a PNG per screen size, for every new or layout screen in a feature spec's UI section, so Quan approves the UI at Gate A before code. Use when /next picks the wireframe step.
---

# Wireframe

The spec is on the draft PR with `> Wireframes: pending`. Draw one wireframe per **new** or **layout** screen in its `## UI` section, so Quan approves what each screen shows at Gate A, before any task builds it. A wireframe answers *what is on the screen and where*. How the project looks (colour, type) is decided once, by Quan picking one of the **style tiles** (step 2b), the first time a feature has screens; after that every screen follows `docs/design.md`.

## 1. Load the context

You are on `feature/<NNN-slug>`, pulled. Read the whole spec (the UI section, the decisions, the `Done when` lines that name each screen), `docs/design.md` if it exists, and `docs/product.md`. Read [example.html](example.html): it is the fidelity and style every wireframe matches.

**Screen sizes:** `docs/design.md` names the sizes the app is built for in its `> Screen sizes:` line: `mobile` (390px wide), `desktop` (1280px wide) or both. Draw, render and show only those. If the file or the line is missing, add it now (the file comes from `${CLAUDE_PLUGIN_ROOT}/templates/design.md`, with `{{name}}` replaced by the project name) with the sizes the spec or `docs/decisions.md` names; name both when neither says.

## 2. Draw each screen

For every `### Screen \`<screen>\` — new` or `— layout` block, write `docs/features/<NNN-slug>/wireframes/<screen>.html`:

- **Low fidelity:** grey boxes, borders, placeholder bars for images and secondary text; one system font; no colour except the red number badges. Copy example.html's CSS and change only the layout.
- **Real content:** real labels, button text and sample data from the spec's domain, so Quan judges the actual screen.
- **One picture per state** the spec names (has data, empty, loading, error, ...), never two in one picture. Each state is an element with `class="state"` and its name as `id`, as in example.html: the page opens on the first, the one Quan will see most, and shows another at `#<state>`. What all states share is drawn once, outside them.
- **Every block earns its place.** Say in one plain sentence what the user does with it. Drop a block when the spec doesn't need it, and show each fact in one place only. Details the user needs only sometimes start closed.
- **Responsive:** one file that lays out at every screen size of the app; show what appears or hides at each.
- **Numbered badges** on every block, matching the notes you write in step 4. For a `layout` screen, number only what changes.

## 2b. Style tiles (only while the visual direction is not chosen)

If `docs/design.md` is missing or its Visual direction still says _Not chosen yet_, this feature fixes the project's look, like a stack or schema, before any code. Quan is not a designer: you propose, he picks by sight.

1. Call the Skill tool with `harness:frontend-design` and work out **3 directions that differ at a glance** (palette, type, density), each fitting `docs/product.md` and Quan's answers on feel, and each obeying `docs/decisions.md` (a project that allows no external dependencies gets system fonts, not web fonts). Pick the one you recommend.
2. For each direction `a`, `b`, `c`, write `docs/features/<NNN-slug>/wireframes/style-tile-<x>.html`: one page in full colour with its name, the palette as named swatches (hex values), the type scale with real text, and the project's basic parts (button, input, a card or list row, an error message), using real content from this feature's screens. It is a sample sheet, not a screen.
3. Write the recommended direction's tokens into `docs/design.md`'s Visual direction, so approving without a pick keeps it.

Render each in step 3 like a screen without states (prefix `wireframes/style-tile-<x>`). In step 4, put a `### Style tiles` block at the top of the UI section: one table row per tile (`A — <name>`, one picture per screen size), then `Recommended: <x> — <why, one line>`, then one line per tile saying in plain words what it feels like. Quan picks by commenting the letter; approving without one takes the recommendation.

## 3. Render

For each file run `node "${CLAUDE_PLUGIN_ROOT}/scripts/screenshot.mjs" docs/features/<NNN-slug>/wireframes/<screen>.html docs/features/<NNN-slug>/wireframes/<screen>`. It writes `<screen>-<size>.png` for each screen size, showing the first state. For every other state run it again with `<screen>.html#<state>` and the prefix `wireframes/<screen>-<state>`. Open every image and check them yourself: nothing clipped or overlapping, every badge visible, every state present. Fix the HTML and render again until they are clean.

For a **layout** screen, also capture the screen as it is today, from the running app: start it with the command in the project's `CLAUDE.md` or `package.json`, then run the same script on the screen's URL with the prefix `wireframes/<screen>-before`. If the app can't be started or the screen can't be reached by URL, stop and ask.

## 4. Show it in the spec

Under each screen's block in the spec, below its description, add this, with one column per screen size and one row per state:

```markdown
| State | Mobile | Desktop |
|---|---|---|
| <first state> | ![<screen> mobile](wireframes/<screen>-mobile.png) | ![<screen> desktop](wireframes/<screen>-desktop.png) |
| <state> | ![<screen> <state> mobile](wireframes/<screen>-<state>-mobile.png) | ![<screen> <state> desktop](wireframes/<screen>-<state>-desktop.png) |

Source: [<screen>.html](wireframes/<screen>.html)

1. **<block>:** <what the user does with it>. <how it behaves, if that isn't obvious>
2. ...
```

For a layout screen, put a `Before` row with the `-before` images above the wireframe rows. One note per badge, one line each, so Quan can comment on a single line of the PR.

## 5. Register the screens

Under `## Screens` in `docs/design.md`, add each new screen and point each drawn screen's wireframe link at this feature.

## 6. Check, commit, stop at Gate A

1. Set `> Wireframes: done` in the spec header. If the spec was `> Status: approved`, set it back to `> Status: draft`: Quan approves code-bound wireframes before any task uses them.
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-spec.mjs" docs/features/<NNN-slug>/spec.md` and fix every problem.
3. One commit `docs(<NNN>): wireframes`, with the HTML, the PNGs, the spec and `docs/design.md`; push.
4. Show the wireframes on the PR page, so Quan reviews them without opening the spec: add (or replace) a `## Wireframes` section in the draft PR body. Its first line links the spec's UI section on the branch, `https://github.com/<owner>/<repo>/blob/<branch>/docs/features/<NNN-slug>/spec.md#ui`, where the pictures always show beside their notes. Then one table per screen (and the style tiles first, if there are any), its images linked absolute and pinned to the commit you just pushed (`https://github.com/<owner>/<repo>/blob/<sha>/<path>?raw=true`). Write the body to a file and run `gh pr edit <number> --body-file <file>`.
   **Check the pictures arrived:** some sessions turn embedded images into text on the way to GitHub. `gh api repos/<owner>/<repo>/pulls/<number> -H "Accept: application/vnd.github.full+json" --jq .body_html | grep -o "<img" | wc -l` must give the number of images you wrote. If it gives fewer, replace every image with a link to it, `[<screen>, <state>](<url>)`, and check that the links are there.
5. ⛔ Gate A: tell Quan in chat (in his language) which screens were drawn, the style tiles and your recommendation if this feature fixes the look ("comment A, B or C; approving alone takes <x>"), the open UI choices you made, and the PR link. For each screen, list its blocks with what each is for, name the one you would drop first, and ask him which he can do without: wireframes are cheap to change, built screens aren't. He comments on any note line or on the PR; approving means saying "approved" here or commenting "approved" on the PR, and covers the spec and the wireframes together. Stop.
