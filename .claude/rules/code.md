---
paths:
  - "src/**"
  - "deps/**"
  - "tests/**"
---

# Changing the code — the detail, the exceptions agreed

## STANDARD. EVERYTHING IS STANDARD.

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

## No patch for a special case

A special case that looks like a problem (an old saved state, compatibility with a former
version…) is reported to the user, and decided together — never handled on one's own by a
patch. A compatibility problem at a version change happens once; ugly code stays forever.
Keep the code clean.

A clean code and a clean architecture are priority goals, above every other goal (a
rendering, the best use of the room…): never hundreds of particular cases. An improvement
is taken only when it comes from a general rule that doesn't complicate the code beyond
reason; otherwise the particular case stays as it is.

## An example is a symptom

An example the user gives (a screenshot, a width, an entity, a case) is a symptom, never
the thing to fix. Never patch for it: no value tuned to it, no special case, no test built
around it. Search globally for the general cause it shows — which rule, in which part,
produces it for every case — explain that cause to the user, and propose the general rule
that fixes it. The example then only checks that the rule holds.

## Fixing is not removing; a breaking change is accepted by the user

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

## Tests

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

## The logic is the cake, the tests the cherry

A test is built on one example or a few — that is normal —, so a test never validates a logic:
the reasoning does. The code's robustness comes from its logic, its standardization and its
generality — the cake; the tests are the cherry on it. A change is right because its rule is
general and logical, checked by reasoning over every case it covers; its tests passing only
confirm it on their examples.

## A bad configuration met by chance is a gift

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

## Architecture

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
