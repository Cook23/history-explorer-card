---
paths:
  - "src/history-options.js"
  - "src/card-config.js"
  - "src/card-yaml.js"
  - "src/history-yaml.js"
  - "full-reference-config.yaml"
---

# Options, YAML, mini-graph-card

## Every option may be at every level

Any option may be extended to every level — the card, `entityOptions`, a graph (and beside a
`group:`), an entity — even where its use is doubtful or none: the most precise one always wins
(entity, then graph, then its `group:`, then `entityOptions`, then the card). It's allowed, not a task: an option gets its
full scope when it's touched or needed, never in a rework of all options. Never restrict an
option's scope because it "seems logical".

## The user's actions are checked, the YAML is free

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

## mini-graph-card — the product's direction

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
  mini-graph-card's defaults. No code reads `look` but `_withLook` (history-options.js), which
  only merges `LOOKS.mini` under the options of the level it's set at; every key of `LOOKS.mini` is an
  option of the card, documented.
- **A mini-graph-card function this card lacks is added to it**, mini-graph-card's code
  (MIT) taken as the example, and becomes a function of this card like any other: in its
  part, through its contracts, documented, tested, usable in this card's own syntax too.
- For the UI, this card's gestures and actions stay.
