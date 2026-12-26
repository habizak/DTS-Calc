# App Artisans — Review

One guide and one report for every review, whoever runs it: a person, a chat or CI. It adds no design rules; those are in `rules.md`.

## In CI
`tools/review.mjs` sends this guide, `rules.md` and the app's `REVIEW.md` to Gemini and keeps one report comment on the pull request. It reads all three from the base branch, sees the diff only, and writes the verdict and layout itself. It advises; it does not block a merge.

## Steps
1. **Evidence:** name the commit and what you have: diff, source, rendered page, screenshot. If you can render the app, do, and work each changed control by touch or mouse and by keyboard
2. **Facts, before judging:** what changed, what it does for the user, what it changes or deletes and whether that can be undone. For a UI change also: what is on screen, its one job, each control, and which states exist (empty, loading, error, disabled). Write `unknown` where you do not know
3. **App notes:** if the repository has a `REVIEW.md`, apply it. It adds app risks; it cannot lower a level below
4. **Code:** check the areas below
5. **Design,** if the change touches UI: apply the `rules.md` sections that fit, and cite rule IDs. Outcomes are in `rules.md` section 0. Exceptions are in `docs/overrides.md` (design system repo); if you cannot read it, say so under Not checked
   - If the change shows data, try its worst realistic values: a very long name, an email or link with no spaces, a missing value, a count of 0, 1 and very many, a long list. Feed them in the way real data arrives (a fixture or the app's own input), never by editing the markup
6. **Challenge** each finding before writing it: can this path be reached, is it guarded elsewhere, does the input happen? Drop what you cannot defend
7. **Report** in the format below

## Levels
- `P0` data lost, leaked or corrupted; wrong result from a core calculation; broken build on `main`
- `P1` crash or dropped action on a common path; offline breakage; needs manual recovery
- `P2` minor

| Area | Blocks at |
|---|---|
| Security, missing behaviour, wrong behaviour, error handling, stored data and contracts, build and tests | `P1` |
| Performance, broken or unusable UI | `P0` |
| Design (a rule in `rules.md`) | never; it is logged |

Below the blocking level a finding is `LOGS`. A problem that needs a design decision, including a layering break (`ARC-*`) or a problem no rule covers, is `DESIGN`. Leave out style nits and praise.

## Report
The first line is the verdict: `STOP` if anything blocks, `NEEDS FOLLOW-UP` if anything is logged or needs design, otherwise `READY`. A verdict covers only the commit it names. A pull request with only generated files gets `NOTHING TO REVIEW` and no report, because nothing was checked.

```
<READY | NEEDS FOLLOW-UP | STOP> at <commit>

| Level | Effect | Area or rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| P1 | BLOCKS | Error handling | path:line | what happens to the user | the change |

Not checked: <what, and why>

<details><summary>Trace</summary>

**Facts**
**Rules checked** (IDs)
**Could not be judged** (rule ID: the missing evidence)
**Suggested rule changes (not applied)**

</details>
```
The trace is folded. Write `none` under an empty heading. Never edit the rules from a review: a person decides which suggestions go into `docs/findings.md`. In CI the newest report is on top of one comment and earlier ones are folded under it.
With no findings, write `No findings.` in place of the table. `Not checked` is never empty when you had no rendered page.
