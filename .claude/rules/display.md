---
paths:
  - "src/card-charts.js"
  - "src/card-yscale.js"
  - "src/card-graphs.js"
  - "src/card-timerange.js"
  - "src/card-values.js"
  - "src/history-units.js"
  - "deps/*.js"
---

# Axes, units, room, formats, floating icons

## Two Y axes: the right one's graduations tied to the left one's

What the user wants, a quality to the eye: **the right graduations pleasantly spaced, and a link
between the left ones and the right ones** ("je veux avoir une graduation droite espacée
agréablement et où il y a un lien entre les graduations entre gauche et droite"). Never 7
graduations on one side and 8 on the other, only the first and the last ones facing; never a
right axis almost without graduations, for the rule to be kept; never 3/4 nor 4/3. The left axis
never changes for it, but by **one graduation more, one only** (set by the user: "une graduation de
plus mais une seule"), where the right curves gain more height by it than the left ones lose
(`_hecOneMore`): 19–25 °C left the right axis to 12 kW for 9.2, 19–26 to 9.33; the grid shown or not; labels never overlapping. How (Claude's, to get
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

## A value is in its one unit, everywhere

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

## The time labels: the same step on every graph of the card

Set by the user ("il n'y a aucune raison pour avoir une graduation en x différente selon les axes
si la logique est homogène"; "oui mais proprement. Les graphes sont des objets indépendants"):
every graph has the same time labels' step, whatever its own Y axes, its width and its group. Each
graph chooses it on its own, by the one rule (`Chart.hecTimeTicks`), with the same number given
by the card: the room of the widest Y axes (`card-timerange.js` `_timeStepRoom`). No label of the
step chosen is ever left out.

## The card's room: the priorities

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

`alignment: auto` (set by the user): `justified` on a card 1000 px wide or more (`WIDE_CARD_PX`) — room
to spare, and the only one where the same time is in line on every graph —, else `none`, for every
kind of graph.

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

## The three formats, the margins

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

## Floating icons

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

## Colors by day and by night

Set by the user. A state's color says what it means: light grey, not known (`unknown`, `unavailable`);
medium grey, at rest; a bright color, active; bright red, an alert or an error only. In a dark theme,
the same colors, all multiplied by the same number, the greys too (`history-default-colors.js`
`nightColor`) — never a color of its own by night, never a second list;
the YAML's colors as they are.

**A color given by a text** — its name among the text's words, whole ones, in the card's language or in
English (`Jour rouge`), else its icon's main color (🔴) — is read the same way everywhere, by one code
(`history-default-colors.js` `colorIn`): a timeline's state, every color option, a color read from an
entity. `rouge` is CSS's `red`, one color everywhere.

**A color is always seen on what is behind it** — a general rule, set by the user, whatever gives the
color: the YAML, an entity, thresholds, the card's lists. Being seen comes before being the color
asked, a transparent one too. One test (`deps/chart-hec.js` `hecBlendsIn`); a color that blends in:
a timeline's block is outlined in its text's color; a curve's or a bar's color is moved halfway to the
page's text color; an arrow keeps its color, the band behind it is moved so.
The text of a block solid or fading out is white or dark grey — fading out, or the theme's —: the one
that contrasts the most with the color behind it.
