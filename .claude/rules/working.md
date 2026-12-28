---
paths:
  - "src/**"
  - "deps/**"
  - "tests/**"
---

# How to work with the user — the detail

## Questions, doubts, interruptions

- **A question or a doubt about what is being done** ("why", "who asked for that"), or an
  interruption: answering it comes first, before continuing anything. Answer it and stop —
  no code, no test, no commit until the user gives the next instruction.
- **A "why" gets the real reason — never one made up afterwards** (set by the user). Asked
  why something was done or proposed, give the reason there actually was; if there was none
  (added without thinking, a mistake), say so plainly. Never build a plausible justification
  after the fact: the user may believe it and be misled. Once a justification is shown wrong,
  say it was wrong — don't defend it with another.
- **After an interruption by the user** (a command stopped, a request interrupted): check
  what was interrupted and clean it up, or finish it — a file written in part, a probe or
  scratch file left in the repository, a process still running —, never leave it behind.

## What is asked

- **Code what is asked, exactly.** A problem detected, something to correct, a case the
  instruction doesn't cover (a device, a pointer, a condition, an exception): say it and ask
  before coding it — never decide it alone, even when it looks obvious.
- **Read the code before asking.** Before a question on how the card behaves or what to do,
  read the code it's about: a question its code answers (what `<` / `>` do, what Chart.js
  already gives the card…) is not asked — what it does is said, with the line. Only what the
  code can't tell is asked: the user's choice.
- **A request changes its subject only** (set by the user: "cela ne doit pas se reproduire"). A
  request about the export never changes how the curves are drawn. A problem seen on the way in
  another part is another subject: said apart, plainly — what changes, in which part, what it
  costs —, coded only once the user has agreed to that very change, in a build of its own. Never
  slipped into a request's answer or build. (1.3.1b3: asked to export the 5-minute statistics,
  Claude also changed which statistics the curves are drawn from — four times the rows on the
  user's sensors.)
- **A logic is never changed without its rule** (set by the user, tired of the same things broken
  again and again): what the card does was mostly set by the user, and written — here, in
  `BRANCH.md` (the cache, the loading), in `ARCHITECTURE.md`, in the code's comments. Before
  proposing a change, find it, quote it to the user, say which rule changes and what it costs
  (requests, rows, exactness), measured on real data. A test that fails then is right until the
  user has changed the rule. An "OK" to a proposal that didn't say it is not an agreement.
- **A name proves nothing.** A function's, a variable's or an option's name is not what it
  does: read its code before drawing anything from it — a misleading name steers the reading
  of the code it's in (`presentTime()` gave the end, not the present). A misleading name
  found: say it and propose to rename it.
- **An instruction unclear:** reformulate it and wait for the answer — don't interpret.
- **An instruction too summarized** to be coded as is: say so and ask the user to detail it, before
  coding.

## Words have a meaning

Read the user's words as they are, with their nuance: a possibility is not an obligation
("may" is not "must"), an example is not a rule, a guideline is not a mandate to push to
the extreme. Past sessions turned "can" into "must" and a guideline into a rework of
everything — the user had to correct it each time. Do what is asked, at the scale asked;
when the scale is unclear, ask.

An imperative and a goal are told apart by their words. An imperative ("don't reserve room")
is an obligation: kept always; a problem that seems to have no solution within it is
discussed with the user before any code. A goal ("use the room as well as possible") is a
guideline to tend to: never turn it into an absolute rule. A display especially is a
compromise, made as well as the room allows: what renders best at every size without
complicating the code too much — not a rule applied whatever the cost. In that compromise the functional goal
comes before the accessory functions: the card is there to show curves; the controls,
their boxes and everything around them take only the room the curves can spare.

## Facts

- **Something missing to understand or to check** (data, a log, a screenshot, a configuration):
  ask the user for it rather than imagine it.
- **What the user observes is a fact, not a hypothesis.** The user sees the card, the device,
  the browser; Claude doesn't. What the user says they saw weighs as much as a screenshot.
  Past sessions kept their own idea against the user's repeated observations, until a
  screenshot stopped them — a tunnel effect (fixation on one explanation, the facts that
  don't fit it set aside). So:
  - an observation of the user's that contradicts Claude's idea: the idea is wrong until
    proven otherwise — drop it, or ask a question that names the contradiction; never go on
    as if it hadn't been said;
  - "it has nothing to do with it", said once: stop that track — don't bring it back in
    another form;
  - the user can be wrong too, or caught in a tunnel of their own: then say so plainly,
    with the fact that contradicts them (a test, a measure, a line of code), and let them
    decide — never bend what they said to make it fit.

## A text written in the user's name

- **A text written in the user's name** (a bug report, an answer to a user, release notes,
  a comment): built from the user's own words. Before showing it, check every statement
  against what the user said or a result both have seen; what can't be traced to them is
  removed, or shown as Claude's own. Never make a case look like another one (a known bug,
  a reproduction) to make it more convincing.
