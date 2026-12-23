# Spec: {{title}}

> Status: draft
> Feature: {{feature}} · Grill: [grill.md](grill.md) · Created: {{date}}

<!-- Half a page: at most 250 words over the four sections, and no other section except UI. check-spec enforces it. -->

## Problem

<!-- One sentence: who has the problem and what it costs them. -->

<problem>

## Decisions

<!-- One line per choice that is costly to change, with the way not taken. Smaller choices are the builder's and don't belong here. -->

- <choice>, because <reason>. Not <the other way>: <why not>.

## Done when

<!--
One line per result Quan can see, in the order they are built. Each line is one task and one commit; G3 ticks it.
Format: - [ ] T<n>: <result> → <test or command that shows it> (after: T<m>) (screens: <screen>)
"after" and "screens" only where they apply.
-->

- [ ] T1: <result> → `<test or command>`

## Out of scope

- <what this feature will not do>

## UI

<!--
Only when the feature changes what the user sees; otherwise delete this whole section. It doesn't count towards the half page.
One block per screen. A screen's name is its id across the project (docs/design.md lists them): reuse it when changing a screen.
Kind:
  new     the screen doesn't exist yet                                   → wireframe before Gate A
  layout  changes the structure, content or flow of an existing screen   → wireframe + "before" screenshot before Gate A
  style   spacing, colour or type only, within docs/design.md            → before/after screenshots at Gate B only
Any new or layout screen: add "> Wireframes: pending" under the Status line; the wireframe gear draws them and sets it to done.
Every screen is built by at least one task that names it.
-->

### Screen `<screen>` — new

<what the screen is for; the states it has (e.g. empty, loading, error, has data)>
