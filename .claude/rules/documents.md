---
paths:
  - "*.md"
  - "deps/*.md"
  - "full-reference-config.yaml"
  - "tests/docs-review.cjs"
---

# Documents — the detail

## A README is not a changelog

(Said more than ten times by the user.)

Three documents, three roles — never mixed. The README answers the user's needs: "how do I use
the product" (the README itself) and "oh, that's new, I must try it" (its version highlights);
the CHANGELOG is the traceability:

| Document | What it says |
|---|---|
| README.md, README_Full.md | How to use the card **as it is now**. Never what changed, when, or what it was before: no version number, no "(1.2.25)", "since 1.2.23", "now", "no longer", "was", "is ignored since". An option kept only for compatibility is described as it is today ("accepted, no effect"), without its history. |
| "📋 Version highlights" (README.md, before the table of contents, formatted as lowpass_dt's — the only place in a README naming versions; README_Full links to it, it is never deleted) | **When each important feature appeared, usable.** One line per important feature, at the one version where it first worked and could be used — never a range of versions. Not the versions before it (not usable yet), not the ones after it (refinements, more options, bug fixes, polish: the feature didn't really change). A version of bug fixes and refinements only has no line at all — but **a notable change of the default display always has one** (set by the user), with the option that puts it back, if any (*Don't like it? …*). Only the versions of its own branch (1.1 on `v1.1-legacy`; 1.2 then 1.3, which goes on from it, on `v1.3-dev`; never mixed). |
| CHANGELOG.md | **Everything the code does differently, version by version**: every change, fix, refinement — the full traceability. Never the documentation's updates (README.md, README_Full.md, `deps/*.md`, full-reference-config.yaml, images…): no `### Docs` section, no line about a doc (set by the user). |
| The release notes | What the version's CHANGELOG section says, without its Tests lines, **and** its documentation's updates — the only place they are told. **Reasonable and readable** (set by the user): never a copy of the CHANGELOG — several documents are made for several roles, not to copy one onto another — one short line per change, as the user sees it, no code names, its issue linked; the documentation one line per file, naming the sections changed. |

Before adding a version to the highlights, ask: does it bring an important feature that
wasn't usable before, or change the default display notably? If it only improves, extends or fixes one already there — no line.
Before any README edit, check the whole file against this rule.

**Before each merge, the documentation's review** (set by the user: each version's lines more
verbose than the last, modelled on the ones before, which had drifted already):
`node tests/docs-review.cjs` lists every line of CHANGELOG.md, README.md and README_Full.md
added or changed since the last release, the most loaded first (length, asides, code names,
what it was, a copy of another document). An alert, never a pass or a fail: each line listed
is read again with its question — *can I say the same thing, with the same meaning, without
useless details?* —, and rewritten whenever the answer is yes. Its signals' limits are fixed
in it, never taken from the lines before.

**How the drift happens** (seen by the user, measured on the CHANGELOG): a version of a few
plain fixes has little to say, so its lines get filled with details to make up volume — the
mechanism, the cause, what it was, the code's names (1.2.61: 9 lines of 430 characters on
average; 1.2.79: 33 lines of 197). The next version takes that as its model, and the usual
level of detail rises a notch each time (some 200 to 250 characters a line around 1.2.58,
250 to 370 by 1.2.90–1.2.95). So: **a line is as long as its change, never as long as a
version should look** — a version of two fixes is two short lines; never written to match
the version before, nor modelled on it.

## README structure

- The header holds the title, the links (README_Full, FORK_DESCRIPTION) and the disclaimer,
  nothing else.
- **The plan** — README.md makes it, README_Full.md follows it (each of its sections in the
  part where README.md's section linking to it is): the header; *Overview* (the presentation:
  its sentence and its picture); *📋 Version highlights* (README.md only, summed up as much as
  possible); the table of contents; then the parts — *Install*, *Quick configuration* (a basic
  YAML card, the YAML export as a help in Home Assistant's card editor, the sidebar panel, the
  info panel), *Usage* (the whole user interface), *Detailed configuration* (every parameter),
  *Options* (the table of options).
- **Whatever README_Full.md describes is mentioned in README.md** (set by the user): README_Full
  is reached by the README's links — what the README doesn't name, nobody looks for. A few words
  are enough, very summed up, in the section whose link leads to the detail. Each change of
  README_Full.md is checked against the README, in the same commit.
- The table of contents is the list of the headings, each under its parent, with their own
  titles — one entry per section, every section listed but *Overview* and *📋 Version
  highlights*, no two entries to one place.
- Each paragraph goes in the section of its subject (a color in Colors, an axis in the Y
  axis section, a mini-graph-card option in mini-graph-card compatibility…), never where
  it was convenient to add it.
- After a README edit, check every link and every table-of-contents entry against the
  anchors of GitHub's rendering (`gh api repos/…/contents/README.md?ref=<branch>` with
  `Accept: application/vnd.github.html`).
