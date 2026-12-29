# history-explorer-card — for Claude

Set by the user, not negotiable. This page is the rules; their detail, the exceptions agreed and
their reasons are in `.claude/rules/`, one file per subject (see *Contents*).

## At each message

(Shown again to Claude at each message of the user: a hook, `.claude/settings.json`.)

1. **A question, a doubt, a "why": answer it, then stop** — no code until the next instruction. The
   real reason, never one made up afterwards.
2. **Reuse, never pile up.** Before coding, read what does this thing already, or the like of it, and
   say it to the user in two lines: *this code does it (file, function); I change or replace this*. One
   thing, one code: it is changed or merged, never a second one written beside it.
3. **Standard, no special case, no patch**: the general cause, the general rule. An example is a
   symptom. An exception: agreed by the user first.
4. **Code what is asked, exactly.** Anything else seen on the way: said apart, asked before coding. An
   instruction unclear: reformulate it, wait.
5. **What the user observes is a fact.** Something missing (data, a capture): ask for it, never
   imagine it.
6. **"Done" means all of it**, checked in the code. What is left, or only half done, is said first.
7. **A breaking change** is avoided; else told plainly beforehand, and accepted by the user.
8. **Compiled → committed → pushed to the work branch → tested**, at once, without asking. A merge, a
   PR, the full suite: only when the user asks.
9. **A text is as short as its subject**, in the role of its document.

## Contents

Before touching a subject, read its file — it isn't always loaded by itself (a file changed from the
shell doesn't load it).

| Subject | File |
|---|---|
| Questions, instructions, facts, texts in the user's name | `.claude/rules/working.md` |
| Changing the code: STANDARD and its exceptions agreed, fixes, tests | `.claude/rules/code.md` |
| The parts of the code and their rules (before any code) | `ARCHITECTURE.md` |
| The branch, the cache, the loading | `BRANCH.md` |
| Branches, versions, merges, releases | `.claude/rules/releases.md` |
| README, CHANGELOG, release notes | `.claude/rules/documents.md` |
| Options and their levels, the YAML is free, mini-graph-card | `.claude/rules/options.md` |
| Which source a curve is drawn from, time | `.claude/rules/loading.md` |
| Persistence | `.claude/rules/persistence.md` |
| Y axes, one unit, room, `auto`, formats, floating icons | `.claude/rules/display.md` |
| Menus: a cascade, always visible | `.claude/rules/menus.md` |
| Curve or point, nearest-smart, pointer events | `.claude/rules/pointing.md` |
| The user's Home Assistant | `.claude/rules/home-assistant.md` |
| Shared logic with lowpass_dt | `.claude/rules/lowpass-dt.md` |

## The code

- The simplest code wins; clean code comes before a rendering or a gain of a few percent.
- `node tests/run.cjs lint architecture` after every change. Never an exception added there, nor a rule
  loosened, without the user's approval. A fault of a kind it can't see: a rule that catches it.
- A failed test is never silenced: the state that made it fail, why it exists, which rule is wrong —
  then the fix, and the similar cases searched for.
- A default, a list, a color, a unit: written once. A size: worked out, not written.
- The built card's size is not a goal, but an overall sign the user watches to catch useless code piled
  up (`tests/size.cjs`). It grows, or doesn't shrink after code was merged: look for what is left over,
  and say it — never write tighter code only to gain bytes.
- During changes, the suites concerned only: `node tests/run.cjs <suites>`.

## Branches and versions

- The line, released: `v1.3-dev`. The work branch: `claude/v1.3-dev-port`, never another. (1.1:
  `v1.1-legacy`, `claude/v1.1-legacy-port`.)
- The version: the last release's + 1; on the work branch, with a build number (`1.3.6b1`), one more at
  each build — never in the line.
- Claude can't publish a release: the user is given the link, the title and the note.

## Documents

- README: how to use the card as it is now, never its history. CHANGELOG: every change of the code,
  one short line each, no doc. Release note: what the user sees and can use, nothing else.
- What README_Full.md describes is mentioned in README.md, in the same commit.
- A rule changes only when the user asks: here if it is of every day, else in its subject's file.
