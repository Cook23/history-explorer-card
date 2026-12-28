# history-explorer-card — notes for Claude sessions

Every rule here is set by the user and not negotiable, unless it says otherwise. Read
`BRANCH.md` first, and `ARCHITECTURE.md` before changing any code. A new rule goes in the part of
its subject, never at the end; one that is often broken, in *At each message* too.

## At each message — the rules most often broken

(Shown again to Claude at each message of the user: `.claude/settings.json`, a hook reading this
section.)

1. **A question, a doubt, a "why": answer it, then stop** — no code, no test, no commit until the
   user's next instruction. The real reason, never one made up afterwards.
2. **Code what is asked, exactly — its subject only.** Anything else — a problem found in another
   part, a case not covered, an exception: said apart, with what it changes and costs, and asked
   before coding.
   **Before proposing to change a logic, find where it's written** (here, `BRANCH.md`,
   `ARCHITECTURE.md`, the code's comment) and tell the user which rule it changes.
3. **Something missing** (data, a log, a screenshot, a configuration): ask the user for it — never
   imagined, nor deduced in its place.
4. **What the user observes is a fact.** An idea it contradicts is wrong until proven otherwise.
5. **No special case, no patch**: the general cause, the general rule. Everything is standard.
6. **A breaking change** is avoided; told beforehand and plainly, accepted by the user.
7. **Compiled → committed → pushed to the work branch → tested**, at once, without asking. A merge,
   a PR, the full suite: only when the user asks.
8. **A text is as short as its subject**, in the role of its document.

## Contents

1. [Working with the user](#1-working-with-the-user) — questions, instructions, facts, texts
2. [Changing the code](#2-changing-the-code) — standard, fixes, tests, architecture
3. [Branches, versions, releases](#3-branches-versions-releases)
4. [Documents](#4-documents) — each one's role, the READMEs' structure
5. [How the card behaves](#5-how-the-card-behaves) — options, persistence, room, menus, pointing, time
6. [References](#6-references) — the user's Home Assistant, lowpass_dt

## 1. Working with the user

### Questions, doubts, interruptions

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

### What is asked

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

### Words have a meaning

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

### Facts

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

### A text written in the user's name

- **A text written in the user's name** (a bug report, an answer to a user, release notes,
  a comment): built from the user's own words. Before showing it, check every statement
  against what the user said or a result both have seen; what can't be traced to them is
  removed, or shown as Claude's own. Never make a case look like another one (a known bug,
  a reproduction) to make it more convincing.

## 2. Changing the code

### STANDARD. EVERYTHING IS STANDARD.

**There is no special case in this code: that is the whole point of versions 1.2 and 1.3.**

- Every option, setting, menu, choice, persisted value, default and list works **the same way
  as the others of its kind** — same storage, same persistence rules, same defaults, same
  "last one to speak wins", same code path. "Like the others" means exactly that: never a
  variant.
- **Documents: standard too.** A line added to a list, a table or a section takes the form of
  its neighbours — their length, their structure, their wording. Read them first, and write
  the new one as they are written; never longer, never in another style.
- **An EXCEPTION must be agreed by the user, after being warned** that it is a special case,
  not similar to everything else, and which rule it breaks. Warn first; never code a special
  case and leave the user to find it later.
- A special case found in the existing code: report it to the user as such, before anything
  else.
- An exception agreed is written here, with the user's reason, and commented in the code
  where it applies, with the same reason. The ones agreed:
  - **A curve's options are copied onto it when it's added, and kept when it's moved to
    another graph — except the graph's properties: `yAxis`, `showState`, `showStats`,
    `showStateFor`, `showStatsFor`**, resolved from the graph when drawn (`card-config.js`
    `resolveYAxis`, `card-values.js` `_resolveShow`). The user's reason: they are properties
    of the graph, not of the curve — its axes, and what's shown over it (`showStateFor:
    first` names the graph's first curve); a curve moved to another graph takes that graph's.
    A curve's own `yAxis` — its YAML entity's, or the side chosen in its *Behavior ▸ Y axis*
    menu (set by the user: "le menu comportement des courbes permet de réaffecter une courbe
    à l'axe gauche ou droit") — is the curve's, saved with it and kept when it's moved; without
    one, its side is its graph's (`yAxis` there), else the one decided when the graph is shown
    (`card-charts.js` `_assignYAxes`, `_decideYAxes`).
  - **The info panel's switch and the gesture settings are synced on every device of a user,
    whatever the persistence options** (Home Assistant's user data: `card-storage.js`
    `INFO_PANEL_SWITCH_KEY`, `GESTURES_KEY`), and are the same for every card. Set by the
    user: "l'interrupteur du panneau d'info et les réglages de gestes est synchronisé pour
    tous les postes d'un utilisateur quel que soit les options de persistence".
  - **`type`, `name` and `siConversionFactor` are set on an entity or in `entityOptions` only —
    never on a graph nor on the card** (`history-options.js` `ENTITY_ONLY_KEYS`; every other option of an entity is
    set at the four levels, by the one chain). The reasons, agreed by the user ("homogénéise
    tout sauf les cas particuliers qui ont une raison d'être des cas particuliers"): on the
    card, `type` is Home Assistant's (the card's type) and `name` mini-graph-card's (its graph's
    title); on a graph, `type` is the graph's own, written beside its `entities:`, and a `name`
    would name every curve alike (its `title` names the graph); `siConversionFactor` is an
    entity's own factor, rarely set (its graph's multiple: `siHarmonizeMultiple`). `lineColor` (a color by place
    in a graph) is a graph's or the card's: an entity has no place of its own to give it.
  - **The type an entity takes when nothing sets it isn't the same in the YAML and added from the
    card** (`card-config.js` `baseTypePure`, `detectDefaultType`): an angle is a line in the YAML,
    arrows from the card; a `total` of energy, gas or water a line, bars. Kept so by the user ("on
    garde comme ça"): one rule would change how YAML graphs without a `type` look.
  - **Under WebKit, a finger's or a pen's tap on the curves acts at its `singleclick`, not at its
    `click`** (`deps/chart-hec.js` `WEBKIT`, `tapAtSingleClick`: the tooltip, the point, the
    tooltip mode half a second later). The user's reason (#342: on an iPhone and an iPad the
    time pans badly by a swipe, fine on Android): a dedicated workaround for WebKit with a finger
    or a pen — there the pan's alias, a tap then a press and a drag (`touch-action: none` from
    the tap, everywhere, on every browser), must not have its first tap open a tooltip. WebKit is
    told by `GestureEvent` (an iPad's user agent says a Mac).
  - **`alignment` lines up the elements of one level only — never inherited from a group by
    its graphs** (`card-timerange.js` `_axisRoom`, `history-options.js` `GROUP_ALIGNMENT`).
    The graphs of a block of linked graphs are `justified` with each other unless a graph of a
    YAML `group:` sets its own (never from the UI); the card's `alignment` is a shortcut for
    its first-level elements (the blocks, each as one graph, and the graphs alone), a
    group's for that block against them. The user's reason: "alignement n'a de sens
    qu'entre éléments de même niveau" — "un groupe de graphes liés se comporte comme un
    ensemble solide de graphes … un seul bloc"; and on a small screen room is precious: only
    what needs it is lined up, only with what it needs.
  - **An arrowline's `light` and `solid` fills have their own opacities**: 10 % and 20 %, where a
    curve's are 15 % and 100 % (`card-datasets.js` `ARROW_FILLS`). The user's reason: its arrows are
    drawn over the fill, in the same color ("on ne verrait plus les flèches").

### No patch for a special case

A special case that looks like a problem (an old saved state, compatibility with a former
version…) is reported to the user, and decided together — never handled on one's own by a
patch. A compatibility problem at a version change happens once; ugly code stays forever.
Keep the code clean.

A clean code and a clean architecture are priority goals, above every other goal (a
rendering, the best use of the room…): never hundreds of particular cases. An improvement
is taken only when it comes from a general rule that doesn't complicate the code beyond
reason; otherwise the particular case stays as it is.

### An example is a symptom

An example the user gives (a screenshot, a width, an entity, a case) is a symptom, never
the thing to fix. Never patch for it: no value tuned to it, no special case, no test built
around it. Search globally for the general cause it shows — which rule, in which part,
produces it for every case — explain that cause to the user, and propose the general rule
that fixes it. The example then only checks that the rule holds.

### Fixing is not removing; a breaking change is accepted by the user

- **Fixing a feature is never removing it**, even when the docs are not clear about it: an
  imperfect feature that works is completed, not taken away. What the code does for the user
  counts, not the docs' wording alone.
- **A breaking change is always to be avoided, and must be accepted by the user in person**, told
  beforehand and plainly what stops working or changes, and for whom — a "yes" given without that
  information is not an acceptance.
- **How serious it is**, the most serious first (set by the user) — said with the change, so that
  the user judges it:
  1. the default behavior changes: every card, nothing written in its YAML;
  2. the behavior of a proper configuration changes: an option set as documented;
  3. the behavior of a contradictory configuration changes: options saying opposite things (an
     option and its former name set differently);
  4. the behavior of a configuration that took advantage of a bug as if it were a feature
     changes: the bug fixed.

  The least serious is a breaking change all the same: told, and accepted.

### Tests

- `yarn test`; one suite or several: `node tests/run.cjs <suites>`.
- **The full suite:** only when the user says the modifications are finished, or asks for it —
  never during modifications, never on your own initiative. Meanwhile, targeted tests only.
- **Each real failed test** (a fault of the code, not a test to adapt to a behavior the user
  asked for): search the code for the similar cases — the same mistake elsewhere — and report
  them, before or with the fix.
- **A failed test is never made to pass by a patch** (set by the user: "un échec d'un test
  impose une réflexion sur la logique, pas un patch pour faire marcher le cas particulier du
  test" — a patch silences the test and hides the fault: it kills what tests are for). Before
  any fix, written and shown to the user:
  1. the state that made it fail;
  2. why that state exists;
  3. which general rule is wrong or missing.
  No answer to 2: no fix — search further. Never make the code tolerate the state that fails
  (a guard, a fallback, `?? []`) without knowing why it exists.

### The logic is the cake, the tests the cherry

A test is built on one example or a few — that is normal —, so a test never validates a logic:
the reasoning does. The code's robustness comes from its logic, its standardization and its
generality — the cake; the tests are the cherry on it. A change is right because its rule is
general and logical, checked by reasoning over every case it covers; its tests passing only
confirm it on their examples.

### A bad configuration met by chance is a gift

A bad configuration that appears by chance (a stale saved value, an absurd YAML, a strange
entity) and makes a bug show is a gift: never fix the problem by making the bad configuration
go away. Thank chance; fix the bug; test that the bug is gone — "ugly, but right": the bad
configuration still there, the result right —; only then is the bad configuration corrected.
The rule above says it already, for an example and for a failed test (each a symptom of a
general fault, never a special case to silence — else the test is useless).

The episode (1.2.103): `siConversionFactor` values saved on the user's curves by older versions
(`1000`, `0.001` — never set in the YAML) made a graph's Y axis graduated in mW titled "kW"
(15 kW drawn as 15 000 000 "kW"), the tooltip right. Claude proposed to ignore the saved values
(the bad configuration gone, the bug hidden) — refused. The bug was the axis: its graduations
and its title worked out by two pieces of code (the factor applied to the values, the unit
worked out without it). The rules set then by the user:
- an axis is graduated in one unit, and that unit is the one its title shows — one source;
- a curve's `siConversionFactor` imposes its unit (its own converted by the factor): honoured,
  however absurd — ugly, but right;
- never two multiples of one SI unit (mW, kW) on one axis — worse than two units: the curves of
  one quantity compared on one scale, their places false. Different units on one axis: as they
  are (their titles listed). Automatically: all in the best multiple (9999.99), else on the
  two axes, else squashed curves — right; imposed multiples of one unit: each its own axis,
  more than two: the graph split into several.

### Architecture

Read `ARCHITECTURE.md` before changing any code, and keep to it: the card gives data and
decisions, Chart.js draws and detects gestures; the inputs (gestures, menus, selector,
toolbar) ask `card-operations.js`, never change what's shown themselves; each part talks to
another only through its public methods; each field of the state has one owner. Past
sessions broke these rules again and again by taking the shortest path — the user caught
it each time. So:

- **the simplest code wins** (set by the user): never a complex one to spare a request that costs
  nothing;
- **what is done seldom has its places, justified** (set by the user): after an update of the
  card; at its opening; when it's opened or shown again — what Home Assistant's configuration may
  have changed; when Home Assistant's theme changes — its colors, its font. Where, what and why:
  `ARCHITECTURE.md`, *What is done seldom*;
- **the code's organization is logical** (set by the user): nothing scattered, unless scattering is
  the more logical; when two logics conflict, the choice is justified, where it's made;
- before writing code, say which part it belongs to and why; never put a behavior where it
  is quickest to write;
- **having to add an exchange of information between functions, or between modules, questions
  the split itself** (set by the user): before adding it, ask whether the split is the right
  one — is it this function, this module, that logically has the responsibility of this part? A
  right split keeps the exchanges to the fewest. An exchange kept is one that's justified: said
  who is in charge of what, and why neither can do without the other;
- run `node tests/run.cjs lint architecture` after every change, before anything else;
- never add an exception to `tests/architecture.cjs`, nor loosen a rule, without the
  user's explicit approval — ask, giving the reason;
- a deviation the test can't see, found by reading: fix it, and add a rule that catches
  its kind;
- factor code out: always when it's reused (one implementation, rule 3); to split a long
  function, only when it reads better split — when groups of its own function can be
  isolated, each with a name saying what it does. Never for its size alone: the one
  question is "is it more readable factored out?".
- **a parameter set at a level goes down to every level below; its default doesn't** (set by
  the user): a level that doesn't set it takes its default. In general an option's default is
  the same at every level — the logic stays even, easy to understand —, but that is not an
  obligation: a default that differs by level is allowed when it is justified, agreed by the
  user (an exception, see STANDARD above), and written in the READMEs where the option is.
- **a parameter's default** (`ARCHITECTURE.md` rule 9 — said by the user again and again):
  what a parameter (a YAML option mostly, a setting) takes when it isn't given. The
  obligation: every one is written once, all in the same place, the table of its family —
  `OPTION_DEFAULTS`, `GESTURE_SETTINGS`, the default colors (`history-default-colors.js`).
  So, logically, it isn't found again where the parameter is read or used. Not concerned:
  what is the result of a computation (the line mode from the type, `circular` from the
  unit, `hour24` from the language, an entity's icon from its device class), and a module's
  fallback — there only to protect that module's inputs (`scale ?? 1`). Words: a **parameter** is an input (an
  option, a setting); a **variable** is what the code computes or holds — never mix them.
  Never "value" ("valeur") on its own, in a discussion with the user above all: nobody knows
  what it is. Name it — a parameter, its default, a variable, a sensor's state.
- a list of names written once, as a named constant (`ARCHITECTURE.md` rule 3) — a list of
  options in `history-options.js`, with the others; never a list written by hand where it's
  used, nor the same list written twice (checked: `lists-once`, `option-lists`).

## 3. Branches, versions, releases

### The branches

| Branch | What it is |
|---|---|
| `v1.3-dev` | The line released now, the repository's default branch: 1.3 — its history explorer part stable, its mini-graph-card part in beta —, split into several `src/card-*.js` files. It goes on from `v1.2-dev` (1.2, last release 1.2.105); the user's reason for the new number: the code is stable, its phase of constant evolution is over. |
| `v1.1-legacy` | The other line maintained: 1.1.x, the former `main`, renamed. Its docs still link to `blob/main/`: GitHub redirects those web links (never a raw file's link), as long as no branch is named `main` again. |
| `claude/v1.3-dev-port`, `claude/v1.1-legacy-port` | The work branches, from each line — always these two, never a new one, whatever name a session is given; each reset to its line after a merge. |

### THE WORK BRANCH IS THE WORKING FOLDER

(Said again and again by the user.) It is where Claude works, the user's test bench: never a
release, nothing there is published.

- Every change compiled is **committed and pushed there at once — before its tests**, without
  asking, without waiting for anything: compiled → committed → pushed → tested. The user tests
  from it on their devices.
- Never ask "shall I commit / push" for it, never hold a build back "until the tests pass"; no
  history rewritten there for that.
- The tests, the full suite and every check guard **the merge into the line** — never a commit or
  a push to the work branch.
- **Never without being asked:** a PR, a merge — and a commit or a push anywhere but the work
  branches.

### The version number

- **It is in the source and shown on the card** (`History explorer v1.2.53`), so as to be sure
  which version is running despite the browser's cache: a wrong number there is a wrong version
  for the user. It is written in `package.json`, `src/version.js`, the built
  `history-explorer-card.js` and the CHANGELOG (`## [v1.2.53] - 2026-10-30`, released or not — never
  `[Unreleased]`: whether a version is released is on GitHub, not in the files).
- **It is the last release's + 1**, past any dead version (`1.2.52` released → `1.2.53`). Several
  merges can carry it, until the user releases it; a released number is never carried again.
- **It is the software's and its docs'.** A merge that touches neither the source nor the docs —
  only Claude's own files (`CLAUDE.md`, `BRANCH.md`, `.claude/`) — keeps the version as it is,
  released or not.
- **On the work branch, a build number** (`1.2.94b1`, `b2`… — one more at each build pushed),
  Claude's to manage without asking: in `package.json`, `src/version.js`, the built file and the
  commit's title. Only there, in Claude's working copy and in discussions with the user — never in
  the line: not in those files, the CHANGELOG, the docs, a code comment, nor a PR title (the squash
  merge's title).
- **A dead version.** The user says when a version is dead (GitHub sometimes fails a release): it
  is meant never to have existed. The version goes to the next number everywhere it's written —
  the CHANGELOG's section too, and the docs if they name it —, and a new merge is made. On GitHub
  it shows as a discrepancy: the last tag exists, its release doesn't. Seen without the user having
  said so: ask them whether that version is dead, before merging.

### A merge, a release

- **A release publishes the merged files as they are**: the user releases the line's branch, under
  the version it carries. So every merge must be publishable as is — its version number, CHANGELOG
  and docs final, nothing left to fix at the release.
- **Before a merge**: the last release and the dead versions checked on GitHub (its releases, its
  tags); the documentation's review (part 4); the build number removed (`1.2.94b4` → `1.2.94`),
  rebuilt, committed on the work branch, then merged.
- **After a merge not released yet**, the work branch goes on with the same version and the next
  build number, as if nothing had been merged (`1.2.94` merged from `1.2.94b4`: the next build is
  `1.2.94b5`); a new merge carries `1.2.94` again.
- **Once the user releases it**, the next build is the next version's first: `1.2.95b1`.

## 4. Documents

### A README is not a changelog

(Said more than ten times by the user.)

Three documents, three roles — never mixed. The README answers the user's needs: "how do I use
the product" (the README itself) and "oh, that's new, I must try it" (its version highlights);
the CHANGELOG is the traceability:

| Document | What it says |
|---|---|
| README.md, README_Full.md | How to use the card **as it is now**. Never what changed, when, or what it was before: no version number, no "(1.2.25)", "since 1.2.23", "now", "no longer", "was", "is ignored since". An option kept only for compatibility is described as it is today ("accepted, no effect"), without its history. |
| "📋 Version highlights" (README.md, before the table of contents, formatted as lowpass_dt's — the only place in a README naming versions; README_Full links to it, it is never deleted) | **When each important feature appeared, usable.** One line per important feature, at the one version where it first worked and could be used — never a range of versions. Not the versions before it (not usable yet), not the ones after it (refinements, more options, bug fixes, polish: the feature didn't really change). A version of bug fixes and refinements only has no line at all. Only the versions of its own branch (1.1 on `v1.1-legacy`; 1.2 then 1.3, which goes on from it, on `v1.3-dev`; never mixed). |
| CHANGELOG.md | **Everything the code does differently, version by version**: every change, fix, refinement — the full traceability. Never the documentation's updates (README.md, README_Full.md, `deps/*.md`, full-reference-config.yaml, images…): no `### Docs` section, no line about a doc (set by the user). |
| The release notes | What the version's CHANGELOG section says, without its Tests lines, **and** its documentation's updates — the only place they are told. **Reasonable and readable** (set by the user): never a copy of the CHANGELOG — several documents are made for several roles, not to copy one onto another — one short line per change, as the user sees it, no code names, its issue linked; the documentation one line per file, naming the sections changed. |

Before adding a version to the highlights, ask: does it bring an important feature that
wasn't usable before? If it only improves, extends or fixes one already there — no line.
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

### README structure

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

## 5. How the card behaves

### Every option may be at every level

Any option may be extended to every level — the card, `entityOptions`, a graph (and beside a
`group:`), an entity — even where its use is doubtful or none: the most precise one always wins
(entity, then graph, then its `group:`, then `entityOptions`, then the card). It's allowed, not a task: an option gets its
full scope when it's touched or needed, never in a rework of all options. Never restrict an
option's scope because it "seems logical".

### The user's actions are checked, the YAML is free

Two kinds of inputs, two logics:

- **An action of the user on the card** (a menu, a gesture, the selector) is checked so as
  never to lead to an absurd situation. Example: a width chosen in *Appearance ▸ Width*
  raises a `sizePoints` smaller than that width + 2 px (`card-operations.js` `setCurvesLook`)
  — dots never hidden by their own line.
- **A YAML parameter** is configuration, out of the user's reach from the card: it's free,
  with less checking, and may give an absurd configuration (a `sizePoints` smaller than the
  line's width: dots hidden by it). It's never corrected behind the YAML's back. The only
  "check" on the YAML: sensible defaults, so that the card works well out of the box; past
  them, the configuration is free.

This is the rule, not an exception: never add a silent correction of a YAML configuration,
and never report one as missing in a review.

Free, but not silent — set by the user ("même règle partout. casse ignorée. écartée avec un
avertissement console. … un avertissement aux configurations absurdes"):
- **An option whose values form a list**: one parser for all (`history-options.js` `oneOf`,
  `listOf`) — case and spaces ignored, synonyms kept; an unknown value is left out (the
  option's default applies), with a console warning.
- **An absurd configuration met** (e.g. a `sizePoints` under its line's width): kept as the
  YAML says, with a console warning. Absurd cases are not searched for: each one is added
  when met, and said to the user before being coded.
- **Every warning about the configuration** goes through `history-options.js`
  `configWarning(option, value, problem)` — one form (`history-explorer-card: option: value —
  problem`), each said once; never a `console.warn` of its own.

### mini-graph-card — the product's direction

history-explorer-card is one versatile product: its YAML is read in its own syntax or in
[mini-graph-card](https://github.com/kalkih/mini-graph-card)'s, indifferently, so that a
mini-graph-card is replaced in place: `type: custom:history-explorer-card` and `look: mini`.

- **The main goal:** a mini-graph-card's YAML works, with a similar look, and every
  capability of this card in addition. Small differences after the migration don't
  matter much; details of the look are dealt with later.
- **Not a clone (said twice by the user).** Compatible with mini-graph-card — its YAML
  works — and a similar look: similar, not identical. A logical improvement over what
  mini-graph-card does is welcome and needs no special care (its `avg` taken as the
  time-weighted mean rather than the plain mean of the values recorded; its groups on a
  fixed grid of time rather than one sliding with the present). Never copy one of its
  behaviours only to be identical to it.
- **No separate mode, no translation layer.** Every mini-graph-card option is an option of
  this card, valid with or without `look: mini`: a name meaning the same as one of ours is
  an alias of it, in the card's existing synonym mechanism (`history-options.js`), at the
  same levels; its structured forms (`show:`, root `entities`, `color_thresholds`…) are read
  by the card natively, as its own options.
- **Aliases, never conversions.** A mini-graph-card name is an alias of one of our names; a
  mini-graph-card value is an alias of one of our values (`y_axis: secondary` is
  `yAxis: right`), or a value our option accepts in addition, with the same meaning. Never
  convert a value, never rescale, never change what a parameter means. An option with no
  exact equivalent (`value_factor`…) is a function to add under its own name.
- **A conversion that would remain** is described in the migration doc, never done in the
  code. The aim is none.
- An aspect that is unclear: ask the user.
- **`look: mini` only switches defaults** — mini-graph-card's look instead of ours. It
  never changes what an option means: an option means one thing, whatever the look (an
  option whose meaning would depend on the look is an ergonomic nightmare). A name that
  means something else on each side is a conflict to settle once for all, not by the look.
  If it has to change an aspect no parameter sets, a parameter is missing: add it to the
  card (usable without `look`), and `look: mini` only gives its default.
- **`look: mini` is never necessary (set by the user).** It switches every default at once,
  nothing more: the same card is obtained without it by setting each YAML option concerned,
  one by one. That is the logic of this compatibility: history-explorer-card is enriched
  with what it lacks (a parameter of its own), and `look: mini` is only a shortcut to
  mini-graph-card's defaults. No code reads `look` but `withLook` (history-options.js), which
  only merges `LOOKS.mini` under the card's own options; every key of `LOOKS.mini` is an
  option of the card, documented.
- **A mini-graph-card function this card lacks is added to it**, mini-graph-card's code
  (MIT) taken as the example, and becomes a function of this card like any other: in its
  part, through its contracts, documented, tested, usable in this card's own syntax too.
- For the UI, this card's gestures and actions stay.

### Which source a curve is drawn from

The goal (set by the user): **the best choice between speed and exactness** — in practice, the
optimum of three things together: **the rows exchanged, the exactness, Home Assistant's load**. A
change that improves one is judged on the other two. In this order:

1. **A first pass, quick**: something about right, so that the user never waits in front of an
   empty screen. It may use a coarser source than the final one.
2. **A second pass, exact**: the best data there is, no more precise than what the screen shows.
3. **Then the cache filled ahead, in the background** — predictive: what the user will most likely
   want next, from adjoining periods:
   - the period shown, for the curves outside the viewport (the user scrolls the page);
   - the periods next to it, for the curves shown (the user pans the time);
   - the periods next to it, for the curves outside the viewport (both).

**A compromise, not a blind rule** (set by the user): the code already balances the three. Proven by
measures, and kept: requests grouped are faster (the periods next to the window asked for every
curve together, on the screen or not); Home Assistant's database (MariaDB) works on 4 requests at a
time.
It may be improved — nobody knows it's the best for every sensor, however often it speaks —, when
something abnormal is found: measured first, never on a guess (5-minute statistics imagined
faster than the history). Measured on the user's real month (37 sensors, windows of 7 days, the
rows only): the card's choice 31,652 rows, the lightest possible 29,166; the history alone 43,999,
the 5-minute statistics alone 74,592. The conclusion (set by the user): **a compromise is as good
as another when they differ by a few percent** — left as it is —, above all when not everything can
be simulated in real conditions: that's why the card has a performance test and its report (*Tests
(beta) ▸ Performance*), run by the user on the real Home Assistant.

Everything in the loading was built for it; its detail is in `BRANCH.md`, *Loading the window*.

- **Two words, never mixed.** Statistics **exist** (Home Assistant has them): they're exported,
  whatever the card draws. An entity with history has its 5-minute statistics too, and the other
  way round: the two go together in Home Assistant — but for an attribute: none; and for
  periods without statistics (a unit changed, a state class given later or gone: the former ones
  kept). So an export is never greyed because the curve doesn't use its source —
  only when it's certain that there's nothing, for good; in doubt (Home Assistant busy, restarting,
  the connection lost), never. One with nothing says so, by the card's own short message
  (`showMessage`, as an unread YAML's) — set by the user.
  Statistics are **to be used**: their period suits what is shown and the
  sensor. (The code and `BRANCH.md` say *valid* for *to be used*.)
- **5-minute statistics are to be used only when both are true:**
  - a column of pixels lasts 5 minutes at least — under it, the history is more exact;
  - the sensor speaks more often than every 5 minutes. For a period without a new value, Home
    Assistant copies the last one (min = mean = max): more rows than the history, less exact.
- **Statistics longer than an hour** (day, week, month) are not kept by Home Assistant: it works
  them out from the hourly ones at each request — no gain in its time, only in rows sent.

The mistake not to make again (1.3.1b3, undone): a sensor fast when it speaks but silent most of the
time (a car's charge) judged *to be used* from its fast hours. On the user's data, 7 days of four
sensors: 1,949 rows of history, 8,064 of 5-minute statistics — 7,489 of them copies.

### Persistence — what is kept where, and why

Two kinds of values, by what they mean to the user:

- **Comfort of viewing, on this device, at this moment: kept on this device, never synced.**
  A pre-selection for an action done once and right away, or something that depends on the
  device's screen. A curve hidden (`hidden`) is hidden because, on this device at this
  moment, it hides what is behind it — not a configuration to sync: nobody adds a curve to
  hide it. The statistics export's period serves once, for the export done right away; shown
  in italic next time it reminds which one was just made — no use on another device. Same for
  the points shown, the tooltip behaviors, the Y axes' padlock. Losing them on this device
  because the page was refreshed (an internet connection problem) is unpleasant: they are
  kept on this device.
- **The configuration of what's shown** (the graphs, their curves and their organization,
  the display types, the time range…): synced across devices as the persistence options say.

**The exception, by default: YAML graphs.** By default the YAML is the source of truth. The
user is tolerated — barely — rearranging a YAML card's curves to compare things more easily;
at the first refresh the organization the YAML sets is back, unless the YAML allows these
changes to persist (`enablePersistence` / `enableMultidevicePersistence`).

**The two options never mean the same thing:**

- **`enablePersistence`: kept on this device.**
- **`enableMultidevicePersistence`: SYNCED across devices — nothing else.** Syncing a value
  that isn't kept on this device makes no sense: for a value it syncs, it implies
  `enablePersistence`. Reading "multidevice" as "on this device" is the absolute
  misreading: a past session wrote it in README_Full, the next one built a test and a table
  on it.
- **A value never synced** (the comfort of viewing: `hidden`, `showPoints`, the tooltip
  modes, `yAxisLock`) is kept on this device by `enablePersistence` only (the statistics
  export's period: always).

**A synced value is kept on this device too, even without `enablePersistence` for it.**

**Never mention `enableMultidevicePersistence` about a value that isn't synced across devices**
— not in a discussion with the user, a code comment, a doc, a test or its name. For such a
value, only `enablePersistence` exists.

**Words — a group, a graph** (set by the user): a **group** (`groupId`) is a YAML declaration
(a `type:` with its entities) or a group made from the card; a **graph** is what is drawn. A
group may be shown as several graphs, even with no action of the user (entities that can't
share one graph): only a presentation, never another group. Never say "graph" for a group.

**A YAML curve in its YAML group: only what the card can set is kept** (set by the user,
"le YAML a raison", after a `siConversionFactor` saved by an old version stayed for good on
curves): for a curve the YAML declares, as long as it is in the group the YAML declares it in
(`history-entity-store.js` `inYamlGroup` — in one graph of it or several), a parameter no menu,
gesture or control of this card sets is the YAML's (or its default), always — never saved, never
read back from what was saved (`card-storage.js` `settableEntry`, `_persistedFieldSets`): only a
filter on what is saved and read back, nothing else. What was saved of them heals at the next
load. The rest follows "the last one to speak wins" and the persistence options, unchanged.
Any other curve keeps every option, as the persistence options say: one added from the card,
and a YAML curve moved to another group — a copy with all its options, an orphan of its YAML:
no YAML speaks for it there. Such a curve heals by being deleted (it comes back in its YAML
group, as the YAML declares it), put back in its YAML group, or by *Reset ▸*.
The list is worked out per card: the menus' (`card-menus.js` `_MENU_FIELDS`, from their tables —
none when the card shows no menu: `menusReachable`), the gestures' (`card-gestures.js`
`GESTURE_FIELDS`), the controls' (`card-toolbar.js` `controlFields`). A line, a gesture or a
control added that sets a parameter declares it there, or the YAML takes it back at each load.

**What the card works out and keeps on this device so as not to work it out again — never a
user's choice** (the probes' verdicts, the automatic Y axes, the entity selector's widths and
shorter forms): purged when the card's version changes. The card keeps its version on this
device; a new one found, every such value is let go (`card-storage.js` `DERIVED_KEYS`,
`versionIsNew`) and the card's title reads "(new)" after its version, that first time only.
A user's choice is never purged (`KEPT_KEYS`). Every new key kept on this device goes in one of
the two lists (checked: `tests/architecture.cjs` `stored-keys`).

README_Full's *What is kept, and where* tells the user what each value obeys.

### Two Y axes: the right one's graduations tied to the left one's

What the user wants, a quality to the eye: **the right graduations pleasantly spaced, and a link
between the left ones and the right ones** ("je veux avoir une graduation droite espacée
agréablement et où il y a un lien entre les graduations entre gauche et droite"). Never 7
graduations on one side and 8 on the other, only the first and the last ones facing; never a
right axis almost without graduations, for the rule to be kept; never 3/4 nor 4/3. The left axis
never changes for it; the grid shown or not; labels never overlapping. How (Claude's, to get
that: `deps/chart-hec.js` `gridTicks`): one right graduation every 1/2, 2/3, 1, 3/2 or 2 left
ones, on round steps, three at least facing a left one (all, where the left axis has fewer);
among those, the right curves the highest. (Nothing to do with `alignment`, between graphs.)
**The left axis showing its 0 sets the place of the right one's 0** (set by the user: "pour l'œil
le 0 gauche a un poids très fort, surtout quand il est sur l'axe des abscisses" — a right 0
elsewhere isn't expected, very near it is worse): unless a parameter or the padlock imposes
otherwise, or it can't be shown — the right curves not shown at all, or less than half as high as
without this rule.
The steps stay 1, 2, 5 × 10ⁿ, on both axes (set by the user: an oscilloscope's, proven by decades
of use to look at curves); 2.5 measured: 2 to 4 points of height more, for labels less round.

### A value is in its one unit, everywhere

Set by the user, after the same conversion errors came back again and again (W read as kW: "une
maison n'est pas une centrale nucléaire"): **a value and its unit never follow different paths.**
The user had asked for the best unit *to display*; Claude coded a conversion of the values, the
word "display" ignored: every one of these errors came from it.

- **A basic rule of coding, not one of units only** (the user's words): everything is worked out in
  one same unit, and the user is shown something comfortable to read — a time is computed in
  Unix time and shown as a calendar date (see *Time*), never the other way round; a power is
  computed in its unit and shown in kW.
- Two words, never mixed (the user's): an **internal value** and a **displayed value** — "a
  point" says neither.
- **An internal value** is in **its one unit, everywhere, always**: Home Assistant's, unless the
  YAML's `unit` overwrites it — `card-charts.js` `valueUnitOf`. What a curve is drawn from, the scales, the bounds kept, the padlock's range,
  `ymin` / `ymax` / `yrange` / `ystepSize`.
- **A displayed value** is an internal one written for a person, in the best multiple (kW for W, at
  most 9999.99) — a text, made where it's shown: an axis' labels and title, the legend
  (`_axisUnits`, `_writeAxisUnits`), a tooltip (`humanText`) —: never kept, compared, nor given to
  another function as a value.
- **Three options, three roles, never mixed** (the user's words):
  - `unit` overwrites the native unit: Home Assistant says W, they are in fact kW (or km/h, or
    mbar) — Home Assistant's then exists nowhere; the numbers don't change;
  - `siConversionFactor` changes neither the values nor their unit: it only imposes the displayed
    multiple, instead of the one chosen for 9999.99;
  - `scale` corrects the values' scale (a single-phase power into three-phase: × √3), `process` by a
    formula: the value, everywhere (`card-history.js` `internalValue`); nothing to do with a unit,
    nor with a multiple. (`valueFactor`: `scale` as mini-graph-card writes it.)
- W and kW on one axis: each curve in its own unit; the axis places it (Chart.js `hecOnAxis`).
- A bound the user sets is in a unit they know: never one the card chooses behind them.

### The time labels: the same step on every graph of the card

Set by the user ("il n'y a aucune raison pour avoir une graduation en x différente selon les axes
si la logique est homogène"; "oui mais proprement. Les graphes sont des objets indépendants"):
every graph has the same time labels' step, whatever its own Y axes, its width and its group. Each
graph chooses it on its own, by the one rule (`Chart.hecTimeTicks`), with the same number given
by the card: the room of the widest Y axes (`card-timerange.js` `_timeStepRoom`). No label of the
step chosen is ever left out.

### The card's room: the priorities

The general rule: the best use of the room, the functional interests first ("on cherche la
meilleure utilisation de l'espace en priorisant les intérêts fonctionnels"). In this order:
1. **The user chooses** — what the YAML or a menu sets wins.
2. Not chosen (the defaults): **the curves' plot as large as possible**, so that the curves
   are readable.
3. **Curves lined up so that they can be compared by eye**, when they are meant to be
   compared — the curves of one group.
4. **Lined up so that it looks good.**

A lower priority never costs a higher one: an alignment that only looks good (4) never takes
room from the curves (2).

**`auto`: a default that changes with the circumstances of the display is always the value
`auto`**. Seen from the user — a beginner's preferred choice —, it means "do the best"
("fait au mieux"); for Claude, "do the best according to the circumstances of the display"
("fait au mieux selon les circonstances d'affichage") — the card's width, the screen, the
pointer, the curves shown together…, the priorities above applied to the case —, and other
circumstances where an `auto` already existed (`cursor.mode`, `tooltip.mode`,
`stateTextMode`: kept as they are). Never a missing value standing for it, never another
name. `auto` is the option's default; the other values are
the user's choice (priority 1). A display that depends on the type of the variable (a number,
a text, `circular`, its device, its unit) is entirely deterministic: not a circumstance of the
display, no `auto` (a computation's result — see "a parameter's default" above). Keep this
logic homogeneous on every option (set by the user).

Two rules with it (set by the user): **a doubt — keep things as they are**; and **no breaking
change for its own sake**.

### The three formats, the margins

Set by the user ("il y a déjà des marges HA, pourquoi on rajoute des marges carte si larges ?"; "on
peut beaucoup gagner sans faire des trucs compliqués genre largeur variable de la zone d'affichage
des graduations Y"). By the room to display:
- **normal**: the unit along its axis;
- **small** — a window (never the device's physical screen) under 640 px, `SMALL_SCREEN_PX`: the
  units above the axes, height lost (the page scrolls) for width won;
- **very small** — a card under 300 px, `NARROW_CARD_PX`: as mini-graph-card.

The dead margins are as small as can be (4 px), and grow with the room to spare on a card wider than
560 px, up to the title's (16 px): proportional, never a threshold (set by the user: "des marges
mortes proportionnelles qui grossissent si plus grand que normal").

The Y labels' column has a fixed width by format (`card-charts.js` `LABEL_AREA_PX`), never one worked
out from the labels.

### Floating icons

The floating icons (the handle, the padlock, the chain, the close button) never reserve room
(an obligation).
Normally they need none: they sit in the left and right margins kept for the Y axes' labels,
above the labels, with no conflict. Otherwise — whatever the reason, notably the
ultra-compact layouts (the axes pushed to the edges, their labels inside, over the curves),
but also a layout without a legend — they go where they can, over something else, and take
the clicks up to ½ × max(mouse precision, finger precision) around their boxes
(`deps/chart-hec.js` `_hecIconMargin`, `_hecTopTargetAt`). Free room, where there is some,
is better used ("normally") than the fallback ("otherwise"): using the free room as well as
possible is a goal, not an obligation — a particular case where it isn't optimal may exist,
and clean code comes first (see "No patch for a special case"). Their symbols are in line with
what is drawn at the edge — the units, the toolbar, a plot without an axis there (set by the user:
"bord gauche poignée = bord gauche unité") —, their target cut a little by the card's edge.
Never propose to reserve room for them: on a small screen room is short, and the card is
there to show curves, not boxes of buttons.

### Menus: a cascade, always visible

- **A menu line's text as short as its neighbours'** (set by the user): never much longer than
  the others of its menu — the shortest words that say it, in every language (*All with
  tooltips*, *Tous avec infobulle*, not *All graphs, with tooltips*). A new line or a translation:
  compared with its menu's lines first.

How every menu is designed (the curve menu, a graph's, the info panel's, the options menu,
and any one to come):
- A menu has sections (*Display*, *Appearance*…), each line ▸ opening its submenu, and a
  submenu's line ▸ its own, at any depth — the selector's sub-attributes too. A submenu never replaces the content of the menu
  it comes from: it opens **over** it, right-aligned on it, level with its line — there is
  no room beside it.
- **If possible, the submenu fits within the menu that calls it, hiding nothing** (that menu
  widened so that its lines stay readable beside the submenu — the last line's too).
  Otherwise, the rules below.
- The cascade of calling menus always shows: a submenu is narrower than its calling menu,
  leaving 2 or 3 characters of each line visible — with the room there is: the line was
  read just before, its start is enough to recognize it and click it to change submenu. A
  menu fully hidden by its submenu is a dead end. (A guideline on how much shows, not a
  minimum to push.)
- The only exception: a submenu opened from the **last** line of its menu may be as wide as
  that menu **when it needs it** (no room otherwise) — unfolding from that last line, it hides
  no other line. "May": never because it's the last line alone — a narrow submenu on a last
  line leaves its line readable like any other (the code didn't apply this from 1.2.16 on —
  `_menuNeed` never widened a menu for its last line —, seen when Export ▸ Statistics ▸
  hid its line). That's why a section
  needing a wide submenu goes last: *Global* (the info panel's switch, the gesture
  thresholds) is the last section of the options menu (after *Export* and *Reset*; *Tests
  (beta)*, set apart, under it).
- **A menu really without room**, every other option used up: its lines' labels may be
  shortened (cut with '…').
- **A click on a line of a menu closes the submenu another of its lines opened; a line with a
  submenu then opens its own.** Not a special case: every line, every menu.
- **A switch acts by a click on the switch itself** — never by a click on its line's name
  (that click only closes the submenu another line opened: a switch it covered shows again).
  The keyboard (Enter on the line) toggles it.
- A menu follows what opened it (its line for a submenu; a label, a ⠿ zone, a field, a
  button for a menu) — the page, a dialog or its parent menu scrolled. Its display zone: the
  screen less what covers it (a sticky toolbar, Home Assistant's header) for a menu; for a
  submenu, its parent menu's box above (it never goes above it), the page's display zone
  below (it may go below its parent, not past the page's bottom, a sticky bottom toolbar,
  Home Assistant's). What goes past it is masked — cut there, not closed. It closes once
  **its own first line** is wholly out of its zone (the page's for a menu, its parent's box
  for a submenu), by the top or the bottom: its first line is level with its opener,
  scrolls with it, always the same height — the condition depends on the menu alone, the
  same for every menu —, and the line of margin keeps a submenu opened from its parent's
  first or last line from closing at the least scroll.
- One model for every menu and submenu, one code path (filled from what is true now, opened,
  refreshed after a choice, keyboard, focus, the close delay): a menu never behaves
  differently from another. Standardize and homogenize — never code a menu "the simplest
  way" beside the common model.

### Curve or point, nearest-smart or nearest, X and Y or X only

Three pairs of notions, never mixed. Mixing them caused regressions (see below).

**What concerns a curve picks the curve; what concerns a point picks a point.**
- The curve (`deps/chart-hec.js` `_hecCurveAt`: the picking rule on the drawn line) is picked by:
  - the hover dot (and the hovered value shown over the graph);
  - the click that puts the curve in the "show tooltips" mode (`_hecTap`, `_hecTooltipCurves`);
  - the long-press that shows or hides its points.
- A point is picked by the tooltip. A tooltip shows points — the real value of a real
  measure, never an interpolation, never a place on the line between two values: between
  the points there is nothing to show. "A curve's tooltip" doesn't exist.

**Nearest-smart ("le plus proche intelligent") or nearest.**
- Nearest-smart is the picking rule, `_hecPickNearest`, the same everywhere: labels, Y labels,
  bars and timeline segments, floating icons, curves, points.
  1. Each candidate gives its place nearest the pointer and its distance to the pointer: to a
     box (a label, a bar), the pointer clamped on it; to a line, its centre line; to a point,
     its centre. That distance serves everywhere, the tie-break of step 3 included — never
     changed by the object's size.
  2. The nearest is kept only within the picking margin: the pointer's slop (mouse, finger,
     pen; a setting) plus the object's size — a line's half width, a point's radius (the
     size only widens the margin; taking it off the distance instead, in 1.2.44, broke the
     tie-break between two thick lines close together). The floating icons use
     `_hecIconMargin`, see "Floating icons".
  3. Against the second nearest:
     - on the same pixel (under 1 px apart), the first one wins (the curve drawn over);
     - else the nearest must win clearly: the gap between their distances must be at least
       ⅓ of the distance between their places;
     - else the pointer is about halfway, and nothing is kept (`PICK_BETWEEN`).
- Nearest on the curve ("le plus proche sur la courbe", no limit) is used only for the hover
  dot's point. Its curve is picked nearest-smart; then, from the place of that curve's line
  nearest the pointer, following the line as drawn (straight, in steps, a B-spline's arcs),
  the dot goes on the value at the least length either way — the first one met on either side
  (`_hecNearestOnCurve`). It is not the nearest as the crow flies: on a stepped curve's
  plateau, the next value can be nearer in X and Y but further along the line.

**X and Y, or X only.**
- The tooltip's first point is the point pointed at, nearest-smart in X and Y
  (`_hecPointAt`), among the points of the candidate curves:
  - the curves in `nearest`, `mixed` and `all`;
  - the curves selected (`selected`, `mixed`).

  With no first point, the tooltip is neither opened nor moved; an open one stays, then
  fades out after its reading time.
- The following points are those of the other curves shown: the selected ones, or every one
  with `all`. Each is that curve's point nearest the first point's time, in X only — the
  same instant or the nearest one. It is kept only within the same picking margin, along X.

**The usage logic** (`_hecUpdateHoverDot`, `_hecHoverElements`):
1. The user doesn't know where the points are, and hovers a zone near the curve.
2. The small dot shows the real value nearest the pointer: a discreet guide.
3. The user puts the pointer on that point: it is drawn larger (`pointHoverRadius`) and its
   tooltip opens.

The small dot shows whenever the pointer is nearest-smart to a curve, in the tooltip mode
too — never on the tooltip's own point, which it must not hide.

A click always doubles a hover, for devices without hover. A click on a line far from every
point shows the dot, puts the curve in the "show tooltips" mode, and opens no tooltip; where
a hover exists it adds nothing visible. The modes (`largeScreenTooltip`,
`smallScreenTooltip`) only adapt this logic to the device (a hover or a click opens the
tooltip); they never change it.

**Regression to remember.** The dot and the tooltip once worked together. In 1.2.43 the
tooltip's first point was the curve's nearest point with no distance limit: the curve was
picked on its line, then its point taken however far. A tooltip then opened even hundreds
of pixels from any value. The dot and the tooltip had the same conditions to appear, and the
tooltip mode hid the dot, so the dot never showed. Fixed in 1.2.44. The tests guarding it
are in `tests/points.cjs`:
- a click or a hover on a line far from its values;
- a finger's tap there;
- a tooltip kept, then faded, with the dot elsewhere;
- `all` beyond the margin in X;
- the stepped plateau.

### Pointer events — what the browsers send (measured on the user's tablet)

What the browsers send, as measured (*Tests (beta) ▸ Pen events*, a Samsung SM-X716B tablet
under Android 16, its S Pen, a finger; Chrome 156 and 158 beta, Firefox, Samsung Internet):

- **Chrome stable 156**: no hover event at all for the pen — a Chrome bug, reported
  ([issue 579057746](https://issues.chromium.org/issues/579057746)). Samsung Internet sends them.
- **Chrome beta 158**: the pen's hover moves as `pointerrawupdate` then `pointermove` of type
  `pen` (its own `pointerId`, tilt, `buttons` 0, pressure 0), each followed by a `mousemove`;
  but its `pointerover` / `pointerenter` / `pointerout` / `pointerleave` of type `mouse`
  (`pointerId` 1, no tilt) — the type of an entry or a leaving is not the pen's.
- **Firefox**: the pen's hover as a mouse — pointer events of type `mouse` (`mozInputSource`
  1), each followed by its mouse event; a contact as `touch`.
- **The media queries lie**: `hover: none`, `any-hover: none` on that tablet, though the pen
  hovers (Firefox: `any-hover: hover`).
- **A pen going out of range sends nothing**: no leaving, no last move — it just stops. Back in
  range, it sends moves again, but no new entry. A leaving may come much later (seen 1.9 s
  after the last move), or not at all.
- **A hovering pen is never still** (the hand trembles): nearly still, it still sends a move
  every ~130 ms, its tilt changing; moving, every ~16–20 ms.
- **Entries and leavings are computed by the browser**, from the pointer's last known place:
  when the page moves under a pointer that is still, or gone — a scroll, a layout change —, it
  sends `pointerover` / `pointerenter` / `pointerout` / `pointerleave` (and their mouse
  events) with no move at all. They prove nothing about a pointer being there.
- **Mouse events are compatibility copies** of the pointer events (`mousemove` after each
  `pointermove`…), without the pointer's type.

**How the card reads them — one rule, everywhere (the graph, the magnifiers, the values over a
graph, the entity selector's preview):**

1. **A hover starts only on a sign that a pointer is there**: a move (`pointermove`), or a
   contact (`pointerdown`) for a finger, which has no hover. Never on an entry alone.
2. **It ends on any sign that it's gone**: a leaving, a cancel (`pointercancel`), or a pen
   silent for 0.5 s (`PEN_HOVER_TIMEOUT` — as if it had left; moving again, it hovers again).
   Ending wrongly costs nothing (the next move starts it again); starting wrongly leaves
   something shown with no pointer there.
3. **A pointer's type is read on its moves and contacts only** — never on an entry or a
   leaving. A pen is known only by `pointerType: "pen"`; reported as `mouse` or `touch`, it is
   treated as such: the card can't tell, and never guesses.
4. **Pointer events only** — not their mouse copies; never `@media (hover)` nor `:hover` (they
   follow the primary pointer, a tablet's pen left out).
5. **In one place**: an element's hover through `Chart.hecUi.hover(el, start, end)`; a chart's
   through its handling of the moves (Chart.js `handleEvent`), ending through the same
   `Chart.hecUi.penHover`. `tests/pen.cjs` simulates each of these browsers.

### Time

- **Timestamps are in UTC**, and UTC is kept everywhere, up to as close to the display as
  possible: the local time (and its summer / winter jumps) only where it is shown.
- **Home Assistant is the source of truth for the time**, but its time can jump forward or
  backward (an NTP update, for example). Such a jump is handled as well as possible; holes (its
  time jumping forward) and overwritten data (its time jumping backward) are accepted.
- A hole shown is not a problem. A jump backward must not give an ugly display: the end of the
  data is overwritten — the samples after the new one's time dropped, the new one kept —, with
  an error logged in the console when more than one sample is dropped. A jump backward should
  be a few hundred ms at most: only the last sample should be overwritten by the new one
  received with a timestamp that jumped back.

## 6. References

### The user's Home Assistant — facts, said by the user

- Its recorder keeps **90 days of history** (and the 5-minute statistics as long): past that,
  the hourly, daily, weekly and monthly statistics only. Simulate with `historyDays: 90`.
- Home Assistant 2026.11, MariaDB (the recorder's 4 workers), on a Raspberry Pi 5 with an
  SSD; the screen a Samsung tablet (SM-X716B, Android 16, HA Companion).
- **One** history-explorer-card on its dashboard (view *Historique*, `custom:grid-layout`),
  never two: `cardName: historycard-51933822`, `refresh.automatic`, `decimation: false`,
  `combineSameUnits`, `recordedEntitiesOnly`, `showCurrentValues`, `showMinMax`,
  `statistics: { enabled: true, mode: mean }`, `uiLayout.sticky: top`, `entityOptions`
  (`sensor.consigne_*` stepped, `sensor.*_daily_precipitation` bars of 10 min,
  `sensor.sun_azimuth` an arrowline). Two instances in a report are the same card made again
  by Home Assistant — never ask whether there are two cards.
- Home Assistant's two places to edit a card, never mixed up: **the dashboard being edited**
  (its cards in place, `hui-card-edit-mode`) cuts nothing — a card's menus open in full; **the
  card editor's window** (the YAML on one side, the preview on the other, `hui-dialog-edit-card`)
  shows the card in a preview that scrolls and cuts what goes past it — the card keeps room
  under itself for its menus there only (`_keepEditorRoom`). Both give the card `preview: true`.
- Observed (open): back on the page after the app was in the background (HA Companion, Android),
  the page stays blank for a moment — the whole page in the app, the card's graphs only in
  Chrome (Home Assistant's frame and the card's title shown) —, then appears all at once; the
  data isn't downloaded again (the cache kept).

### Shared logic with lowpass_dt

[Cook23/lowpass_dt](https://github.com/Cook23/lowpass_dt) (a Home Assistant integration,
Python) is a different project by the same author. The card applies five of its rules
(below), and the documentation of both projects says they are the same — the card's
README_Full gives the silences as "the rules of the lowpass_dt integration" and `circular`
as "the same values as the `circular` option of lowpass_dt". A rule changed on one side
must be changed on the other, or that documentation becomes wrong. lowpass_dt is worked on in its own Claude session and has a matching `CLAUDE.md`;
tell the user when a change here needs a matching change there.

Rule set by the user: each session manages its own repository's code. A session may write
`.md` files in the other repository only with the user's explicit approval, and never
modifies the other repository's code. A code change needed on the other side is passed to
that session (or to the user), not made from here.

#### 1. `circular` option values — must stay identical

| card (1.1: `src/history-explorer-card.js`, 1.3: `src/card-datasets.js`) | lowpass_dt |
|---|---|
| `_circularPeriod` (1.3: parsing in `history-options.js` `OPTION_VALUES.circular`, auto-detection in `card-datasets.js` `circularPeriodOf`) | `config.py` (parsing), `sensor.py` `_resolve_auto_circular` (auto-detection) |

- absent / `null` / `none` (trimmed, any case): automatic — state class `measurement_angle`
  gives a period of 360; a unit of exactly `°` (not `°C`/`°F`) too, unless the entity's name
  says it isn't a direction: its object_id (after the entity_id's dot) or its own name (the
  registry's, else the friendly name) holding, case ignored, anywhere,
  `elevation|altitude|zenith|inclin|latitude` (card: `history-series.js` `isNotDirectionName`;
  lowpass_dt: `attributes.py` `is_not_around_a_circle`) — a name saying neither stays an angle
  (the user names an entity: a direction may go by any name); an attribute keeps rule 3;
- `false`: never circular;
- a number or numeric string: that period; `2pi` (any case, all spaces removed): 2π;
- anything else (including `true`), or a period ≤ 0 or non-finite: off, with a warning.

#### 2. Silence detection (`lineMode: smart`) — same rule, with known, deliberate differences

| card (same files as above) | lowpass_dt |
|---|---|
| `_applySilencePlateaus` | `injector.py` `_update_dt_stats`, `_compute_limits`, `set_last_source_time` |

Common rule: the source's usual interval is an EMA (alpha 0.1) of the intervals between
values, with an EMA of their square for σ. An interval longer than `mean + 3σ + 0.1 s`
(never under 1 s) is a silence, and the first sample after a silence counts as that limit
in the EMA, not as its real length.

Differences (keep them in mind before calling the two "identical"):
- **Seed.** The card has the history it has loaded at once — every value it knows of the
  entity, never only the days the window touches (decided by the user: the limits may change
  as the cache fills, never with the window) —, so it starts the EMA from the median of the
  intervals, with σ from their median absolute deviation × 1.4826. lowpass_dt runs online
  and starts from the first interval, with σ = 0. README_Full.md says so ("the rules of the
  lowpass_dt integration", the card starting from the median, lowpass_dt from the first
  interval).
- **Cap.** lowpass_dt also caps the limit at its `tau` (`max(min(raw, tau), 1)`), because it
  drives the injection of synthetic samples. The card has no `tau`.
- lowpass_dt's end-of-silence marker and `silence` option have no equivalent in the card.

Decided by the user about the silence detection:
- After a Home Assistant restart, lowpass_dt already keeps the downtime out of the EMA: on
  restore, `sensor.py` sets `source_just_resumed`, so the first sample counts as the limit
  (same as after a silence). Not an issue, nothing to do.
- The +0.1 s margin is absolute: a very regular source (σ close to 0) can get a false
  silence from a delay of a few tenths of a second. In lowpass_dt that only means an extra
  injected sample, maybe published; in the card, an invisible plateau. Left as is. A
  relative margin (e.g. `max(0.1 s, 5 % of the mean)`) would have to change on both sides.
- `state_reported` is not listened to: a sensor repeating the same value is most likely
  dead, and treating it as silent is right.

#### 3. Attribute units and angles (1.3 only: `src/history-series.js`, `src/card-datasets.js`)

| card 1.3 | lowpass_dt |
|---|---|
| `history-series.js`: `attributeValue`, `_seriesValue`, `attributeUnitOf`, `WEATHER_UNITS`, `DOMAIN_UNITS`, `TEMPERATURE_ATTRIBUTES`, `isDirectionAttribute`, `attributeAt`, `_leafName`, `attributeLabel`; `card-datasets.js` `circularPeriodOf` | `attributes.py` |

- An attribute's unit: the one its value holds (`45 %`), else Home Assistant frontend's tables
  (weather units, units by domain, temperatures in the system unit; a light's `brightness`
  and a media player's `volume_level` converted into %), else an `X_unit` attribute for every
  attribute with `X` in its name; `X_unit` attributes are units, never series.
- A weather entity's `wind_bearing` is in `°` (Home Assistant gives no unit).
- Sub-attributes: the attribute is a path, read level by level — the key in a dictionary, the
  index in a list (`forecast.0.temperature`); an attribute whose own name holds a dot is taken
  as is. Its unit, classes and whether it is a direction come from its last name that is not
  an index (`temperature`); its label shows each level, joined by ` › `. (here
  `history-series.js` `attributeAt`, `_leafName`, `attributeLabel`; lowpass_dt `attributes.py`
  `attribute_at`, `_leaf_name`, `attribute_label`.)
- Automatic `circular` for an attribute: `measurement_angle`, or a unit of `°` only when the
  attribute's name is a direction (`bearing|direction|azimuth|heading|(^|_)yaw|wind_?dir`);
  the sun's `elevation` is not circular. An entity's own state keeps rule 1.
- lowpass_dt also derives a device class and a state class for its attribute sources; the
  card doesn't need them.

#### 4. The mean of a circular value — Home Assistant is the reference, set by the user

| card 1.3 | Home Assistant | lowpass_dt |
|---|---|---|
| every mean of an angle: a column's point and its min/max (`card-datasets.js`), the average over a graph (`showStats`), an arrowline's arrow (`deps/timeline.js`), the turn an angle's curve is shown in (`card-datasets.js` `_placeCircular`, given to `Chart.hecCircular.place`, which works out none) — the one rule in `history-stats.js` `meanOf` | `sensor/recorder.py` `_time_weighted_circular_mean`, `recorder/statistics.py` `weighted_circular_mean` (its statistics of a `measurement_angle`) | `filter.py` `update_from_source` — the same rule (its weights its EMA's: each value's duration times exp(−age / tau)), checked by its session against Home Assistant's `weighted_circular_mean` |

Home Assistant's circular mean is the one to use (set by the user, 1.2.90: it replaced
lowpass_dt's shortest-way mean, `Σ w · wrap(x − m) = 0` — a mean with several solutions when
the values are spread, not made of partial means, different from Home Assistant's
statistics): each value a unit vector at its angle (`2π x / P`), weighted by how long it was
in force (the value before counts for the interval since it: zero-order hold); the mean the
direction of their sum, `atan2(Σ w sin, Σ w cos)`, given in the turn wanted (the first
value's, or an estimate's). The min and the max: the mean plus the extreme shortest-way
difference `wrap(x − m)`, `wrap(d) = ((d + P/2) mod P) − P/2` (Home Assistant keeps none for
an angle). Home Assistant combines periods by each one's mean weighted by the length of its
sum (`mean_weight`) — exact; the card, given only their means, weights them by how long.

#### 5. A lowpass_dt entity, its source and its entity_id — the card reads what lowpass_dt writes

| card 1.3 | lowpass_dt |
|---|---|
| `history-series.js` `slugOf`; `card-config.js` `infoTargets` (a curve's *Info ▸*) | `config.py` `slugify_name`; `sensor.py` (its `entity_id`, its `source` attribute), `publisher.py` |

- A lowpass_dt entity is known by its integration in Home Assistant's registry
  (`hass.entities[id].platform === 'lowpass_dt'`) — never by a `source` attribute alone: other
  integrations have one (a `media_player`'s input).
- Its `source` attribute names what it filters, as written in its configuration: an entity id
  (`sensor.x`), or an attribute as a series id (`climate.salon.current_temperature`, sub-attributes
  dotted too: `weather.home.forecast.0.temperature` — lowpass_dt 1.4.8 on). The card reads it with
  `seriesOf`.
- An entity filtering an attribute is named `sensor.<prefix><source's object_id>_<slug(attribute)>`
  (when no name is given); the entity filtering the source's state, `sensor.<prefix><source's
  object_id>` — the card finds it by taking `_` + slug(attribute) off the entity_id.
- The slug: lowercased, every character neither a letter nor a digit (Python's `isalnum`, the
  card's `\p{L}\p{N}`) a `_`, none doubled nor at an end.
