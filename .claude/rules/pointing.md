---
paths:
  - "deps/*.js"
  - "src/card-gestures.js"
  - "src/card-selector.js"
  - "src/card-values.js"
---

# Curve or point, pointer events

## Curve or point, nearest-smart or nearest, X and Y or X only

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

## Pointer events — what the browsers send (measured on the user's tablet)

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
