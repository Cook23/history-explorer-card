# Chart.js custom changes (Cook23 / history-explorer-card fork)

This documents everything added or changed in this fork relative to
**stock Chart.js 2.7.1** (https://www.chartjs.org/docs/2.7.1/). It does not
repeat anything already covered by the official 2.7.1 docs — only what's
different here.

Where the code is: **`deps/chart-hec.js`** holds everything the fork adds (the
gesture detector, hit-testing, zones, overlays, drag feedback, the Y axis lock, the
floating tooltip, `Chart.hecUi`), added to `Chart.prototype` and
`Chart.Tooltip.prototype` right after **`deps/Chart.js`** loads. `deps/Chart.js`
keeps only small changes to stock code, and the hooks calling into the HEC layer
(§8).

## 0. The contract between Chart.js and the card (frozen in 1.2.0)

**Chart.js owns every mouse/touch interaction on its own canvas** (gesture
detection, hit-testing, zones, cursors, `touch-action`, drag ghost, insertion
markers, Y axis pan/zoom/lock, tooltips). **The card (`src/`) owns
everything that has a meaning** (entities, groups, the shared time window,
Home Assistant state, persistence, menus). They talk through four channels
only:

| Direction | Channel | What goes through it |
|---|---|---|
| Card → Chart.js | `options` (§1) and stock 2.7.1 data/options | Configuration — its parameters: a Y axis' values (`ticks.dataMin` / `dataMax`), bounds, smallest range, margins, step, width; a time axis' unit and step; the magnifier's mode (`zoomSelectMode`, `zoomBoxAxes`) —, and the few answers the card gives during a gesture (`dropAllowed`, `insertionPlace`, `handleButtons`) |
| Card → Chart.js | stock 2.7.1 methods, and `hecYAxisLocked()`, `hecSetYAxisLocked()`, `hecEndTooltip()`, `hecSetValues()`, `hecPlotWidth()`, `hecFurthestTick()`, `hecPlotRect()`, `hecPointsOf()`, `hecReleaseLegend()`, `hecArmClose()`, `hecCloseArmed()` (§1) | `update()`, `resize()`, `getDatasetMeta()`; whether the Y axes are locked, locking or releasing them (the padlock, from a menu); closing the tooltip; the values shown over the chart; the plot area's width and box; the points a dataset drew; the lines the legend no longer needs; the close button armed — nothing else |
| Chart.js → card | `options.customEvent(payload)` (§2) | Every gesture on labels, graphs and icons, already resolved: zone, label index, position along the time axis, drop target |
| Chart.js → card | `options.panX` / `options.zoomX` (§1) | Moves of the time window, the one axis shared by every graph |
| Both | `Chart.hecUi` (§7) | Floating elements, messages, outlines |
| Both | `Chart.hecCircular` (§1) | Values that wrap around (angles): one rule placing them, for the card's samples and Chart.js's view |
| Card → Chart.js | `Chart.helpers.hecAlpha(color, opacity)` | A CSS color at an opacity, as the min–max band and the fading fills draw it (black for one that can't be read) |
| Card → Chart.js | `Chart.helpers.hecVisibleColors(element)` | A function color → the one drawn on the card there: itself, or, blending into the card's background (`hecBlendsIn`), moved halfway to the page's text color — always seen |
| Card → Chart.js | `Chart.helpers.hecMainColor(icon)` | The main color of an emoji as this device draws it (its most numerous pixels' mean); undefined for a sign without colors of its own |
| Both | `src/history-stats.js`, imported by `deps/timeline.js` | The means — `meanOf`, for an angle Home Assistant's circular mean (`wrapDiff`: the differences to it) —: one rule for the card's columns of pixels and each arrow of an arrowline, which Chart.js averages over its zone (`deps/timeline.js.md`). Data only — no DOM, no Chart, no entity |
| Both | `src/history-arrays.js`, imported by `deps/chart-hec.js` and `deps/timeline.js` | What is worked out once and kept in a map (`entryOf`): the colors drawn. Data only too; with `history-stats.js`, the two files of the card Chart.js imports |

Rules that keep it that way (checked by the `architecture` test):

- The card gives parameters; Chart.js lays out and draws with them. The card never writes
  what a chart or a scale holds (its `min`, its `width`, its ticks), never steps into its
  layout (a `before…` / `after…` callback): what it gives is worked out before it asks a
  drawing (`update()`), and during a gesture it writes only its answers. The
  graduation of an axis — its round bounds, its step, whether its labels fit — is
  Chart.js' alone; the card never rounds a value to it.
- Chart.js never writes its parameters: what it changes itself — the Y lock's range, a
  gesture's — is its own state (`_hecLockRanges`), over the parameters while it holds.

- The card never listens to a pointer, mouse, touch or wheel event on a graph
  canvas, never reads a chart's layout (`chartArea`, `legend`, hit boxes, scale
  pixels) and never calls or reads anything `_hec`-prefixed. Whatever position it
  needs comes in the payload: a `zone`, an index, a fraction of the time axis
  (`centerFactor`, `deltaFactor`), or client coordinates.
- Chart.js imports nothing of the card but `src/history-stats.js` (its rules of means), so
  that a mean it works out is never another one than the card's, and `src/history-arrays.js`
  (its tools for lists and maps), never written a second time: data only, both (`chart-imports`).
- Chart.js never knows what an entity, a group or a time window is. When a
  gesture's outcome depends on that (may this curve be dropped there?), it asks
  through `customEvent` and reads the answer the card writes in an option.
- A new interaction is added by extending this contract (an option, a payload
  field, a `gestureType`), documented here — never by reaching across it.

The one place a chart deals with another one: a drag onto another graph (a
curve, a timeline/arrowline row, a whole graph) is followed by the source chart,
which finds the chart under the pointer among `Chart.instances` of the same
`dragScope` and sends it a `dragovergraph` through that chart's own
`customEvent`.

---

## 1. New configuration options

All are read from the same `options` object passed to `new Chart(ctx,
{ options: {...} })`, alongside standard 2.7.1 options like `responsive`
or `maintainAspectRatio`.

| Option | Type | Default | Effect when disabled (`=== false`) |
|---|---|---|---|
| `customEvent` | `function(payload)` | none (opt-in) | If not a function, no custom gesture events are ever fired at all — the whole mechanism described in §2 is inert. |
| `zoomYEnabled` | `boolean` | `true` | Y-axis zoom specifically (wheel Shift+wheel, or the Y-spread of a pinch) is inert. |
| `yAxisPanEnabled` | `boolean` | `true` | Dragging directly on the Y-axis label zone (or Shift+drag anywhere on a `line`/`bar` graph) never pans the Y scale. Never applies to `timeline`/`arrowline` graphs regardless. |
| `yAxisLockChanged` | `function(ranges)` | none | Called each time the Y axes are locked or released, or their locked ranges change — by the padlock, `hecSetYAxisLocked`, a gesture on a Y axis (a drag, a zoom, a double tap there), a change of chart type: `ranges` one `[min, max]` per value Y axis (of a logarithmic one, the logarithm), `null` when released. The card keeps them, to lock the chart on them again (`hecSetYAxisLocked`). |
| `hover.activateOnContact` | `boolean` | `false` | A hover move only moves a tooltip that a click or a tap on the plot area opened (released without a drag, a pinch or a long press — never a press alone): near a curve (`_hecCurveAt`, the picking rule), that curve joins the tooltip mode — several can be in it (what each shows: `hecTooltip`); beside or between the curves, nothing changes; on a chart without curves, or on a bar, the element picked (`_hecElementAt`); leaving the plot area, or the canvas (a pen moving out of hover range), closes it, and the next hover opens nothing. The card sets it to `true`. |
| `tooltips.hecFirstOnly` | `boolean` | `false` | A tooltip shows its first element alone — the one pointed at (`_hecHoverElements`) —, whatever each dataset's `hecTooltip`: no other dataset's element at its time joins it. Read each time the tooltip's elements are searched. The card sets it for its slim tooltips (`tooltip.size`). |
| `hover.dotOnHover` | `boolean` | `false` | A hover — and a click or a tap, for a pointer without hover — on a curve whose points aren't shown draws a discreet guide to where the real values are: the dot alone of the curve picked by the picking rule, along its drawn line (`_hecCurveAt`), at its value nearest the pointer on the curve, however far — from the place of its line nearest the pointer, along the line as drawn, the value at the least length either way (`_hecNearestOnCurve`) — as its point is drawn when shown (its style and border), of a diameter of the line width + 2 px; in the tooltip mode too, but never on the tooltip's own point (drawn larger: `me.active`); it goes when the pointer leaves the curve. The card sets it to `true`. |
| `moveHandleVisible` | `boolean` | `true` | Hides the graph-reorder handle (`⠿`) and neutralizes its touch zone. The card sets this to `false` when there's only one graph total — Chart.js has no way to know the total graph count itself, so the card is the only legitimate source for this value. |
| `panX` | `function({chart, phase, deltaFactor, source, pointerFactors, startFactors, event})` | none | The time axis (the card's — the time window is shared by every graph) is moved by a drag: the one-finger drag on the plot area, and the fingers' common horizontal movement in a pinch. `phase`: `'start'`, `'move'` (`deltaFactor`: the movement since the last call, in widths of the plot area, > 0 rightward) or `'end'`. `source`: `'drag'` or `'pinch'`; for a pinch, at `'start'` and `'end'`, `pointerFactors`: where its two fingers are along the plot area (0 at its left edge, 1 at its right edge), and at `'end'` `startFactors`: where they were at its start. Label drags, graph moves and drags in zoom select mode never call it. |
| `zoomX` | `function({chart, step, centerFactor, source, pointerFactors, startFactors, event})` | none | The time axis is zoomed by one step: `step` +1 zooms in, -1 out, around `centerFactor` (0 at the plot area's left edge, 1 at its right edge). `source`: `'wheel'` or `'pinch'`; `pointerFactors`: where the pointer, or the pinch's two fingers, are now, and `startFactors`: where the fingers were at the pinch's start (the pointer, for the wheel) — same scale as `centerFactor`. From Ctrl+wheel (one step per tick, after the 150 ms debounce — every tick is kept from zooming the page) and from the horizontal spread of a pinch (one step each time the spread changes by ×1.5 from its start — when it's the pinch's way or beyond its dead band, see the `pinch` gesture). |
| `zoomSelectMode` | `boolean` | `false` | When `true`, any drag over the plot area, whatever the pointer, draws the elastic box (handler `zoomBox`) instead of panning, and a drag elsewhere doesn't pan; the canvas' `touch-action` is then `none` (else `pan-y`: a finger's vertical move scrolls the page). Without it, a mouse's drag mostly vertical as it starts (past `slop`) draws the box too (a finger's or a pen's vertical move: the page's scroll) — mostly horizontal, `panX`. The box: drawn from the press to the pointer, kept within the plot area; at its end, each way it spans beyond `slop` and less than the plot area's size but `pinchDeadBand` (a pinch's dead band, at the other end: it would hardly zoom) is zoomed to it — every value Y axis to its values here (`_hecZoomYTo`: the lock engaged, as a pinch's Y zoom), the time by the card (`dragend`'s `zoomSelectFactor0`/`zoomSelectFactor1`); Escape during it, or a box within `slop` both ways, applies nothing. Its start fires `customEvent` `zoombox`. Tried after every object's drag (the floating icons first — drawn over everything —, the Y axis, a label): the box only from the plot itself. Set by the card while its magnifier is on. |
| `zoomBoxAxes` | `'x'`, `'y'` or `'xy'` | `'xy'` | What the elastic box (handler `zoomBox`) zooms, and how it's drawn: `'x'` the time only — a band the plot area's height, from the press to the pointer along the time —; `'y'` the Y axes only — a band the plot area's width —; `'xy'` both, the box from the press to the pointer. The card sets it from its magnifier's mode. |
| `dropAllowed` | `boolean` | `true` | Written by the card on the chart a drag is over, from its `dragovergraph` event (§2): `false` shows that graph's drop highlight as refused (dashed, error color), no insertion marker, and the dragging pointer's cursor as `not-allowed` (otherwise `grabbing`). |
| `insertionPlace` | `{ before, linked }` | `undefined` | Written by the card during a graph move, from the `dragovergraph` it receives (with `dropFactor`): the graph-move insertion marker drawn at that graph's top (`before`) or bottom edge — `linked`, in the accent color with a chain icon in its middle (the graph dropped into that graph's group of linked graphs). |
| `linkMarkerVisible` | `boolean` | `false` | When `true`, the linked-graphs chain icon is drawn between the two graphs, centred on the Y axis' line (the plot's left edge), centred in y between the chart above (`chartAbove`: the bottom of its time labels) and the top of this one's Y axis (its plot's top) (§5); its box touching the lock+handle zone's, right of it. The card sets it on the lower graph of two linked ones. Its gestures fire `customEvent` with `zone: 'linkMarker'`. Laid over what is there, it takes no room; moved right of the lock+handle zone (two of the largest picking margin, `slop`, apart) when their boxes would touch, the two floating icons never taking the same gesture (`_hecTopTargetAt`). |
| `chartAbove` | `Chart` | `null` | The chart right above this one (the card's display order), written by the card: the chain icon centred in the room between them (`linkMarkerVisible`); the floating icons at the top never above its time labels (`_hecControlsTop`). |
| `elementsAbove` | `Element[]` | `[]` | What else is shown above this chart, written by the card (its header; above the first chart, the toolbar's block): with `chartAbove`, the bottom of what is above it (`_hecAboveBottom`) — the chain icon centred under it, the floating icons never above it. |
| `hecControlsBackdrop` | `boolean` | `false` | The controls at the top left — the lock+handle zone (handle, padlock, `handleButtons`), the chain icon — their boxes as opaque as the Y labels' (`Chart.hecUi.background`, 80 %) instead of half see-through, over the legend's labels, which keep no room for them on the left (`legend.leftMargin` 4 px). Without it too, each is in its box (§5): the boxes change nothing to the picking, the controls are floating icons wherever they are drawn (`_hecTopTargetAt`). The card sets it on a card narrower than 300 px, together with no `layout.padding.top` above a timeline's rows; on a wider card, the controls keep the room they need beside the legend's first line. |
| `handleButtons` | `array` | `null` | Buttons drawn over the lock+handle zone (§5) in place of the handle and the padlock, each `{ id, text, disabled }` — `text` an icon, `disabled` greyed and struck through in red. The zone is then 18px per button (at least 33px); a button is picked, within the zone (a floating icon, `_hecTopTargetAt`), by the general picking rule (`_hecPick`, on each one's icon): the one under the point, else the nearest one if near enough and clearly nearer than the next — so just beside a button still picks it, about halfway between two picks none but says so (`handleButtonBetween`), clearly beside them picks none. A click on one fires `customEvent` (`click`) with `handleButton: id`, and neither toggles the lock nor starts a graph drag. A swipe starting on one (or halfway between two) is reported at its end: `dragend` with `swipe` (`'up'`, `'down'`, or `null` within `slop`) and that button's `handleButton` (or `handleButtonBetween`); on touch, the zone keeps that swipe (`touch-action: none`) instead of scrolling the page. The card shows them during a cut (where what was cut can be pasted). |
| `linkMarkerTitle` | `string` | `''` | Hover text of the chain icon (the card's translated text). |
| `closeButtonVisible` | `boolean` | `false` | When `true`, a close button (×) is drawn at the chart's top right corner — a floating icon like the lock+handle zone's, mirrored: a round box of 19×21px, its × in line with what is drawn at the right edge (`layout.padding`), level with the lock+handle zone's box (3 to 24px), its × drawn (10×10px, in the text's color) and centred in it. A click on it fires `customEvent` with `zone: 'closeButton'` (the card removes the graph). It keeps its room beside the legend's first line (`legend.rightMargin`) when the first label fits there; else, or with `hecControlsBackdrop`, it's over the labels. |
| `closeButtonTitle` | `string` | `''` | Hover text of the close button (the card's translated text). |
| `hecTopControl` | `HTMLElement` | — | An element of the chart's owner (the card's bar interval selector) placed by Chart.js in the chart's top row, level with the floating icons, between them: right before the close button (or the right edge) when the legend's first label fits beside it — the legend's first line keeping its room —, else centred between the lock+handle zone and the close button, the legend starting on the second line (`_hecTopRowReserved`): unlike the icons, it can't be drawn over a label. Its width counts only while it's shown. |
| `floatingBoundsSelector` | CSS selector | none | The area Chart.js's floating elements (hover tooltip, truncated-label message) stay in: the closest ancestor of the canvas matching it, else the viewport only (see `Chart.hecUi.clampToViewport`, §7). The card passes `'#maincard'` — Chart.js knows nothing about the card's markup. |
| `legend.labels.hecShortNames` | `function(datasets)` → `[[string]]` | — | The shorter forms of each dataset's `name` (by dataset index, least shortened first), for labels too wide for a legend line (`Chart.hecFitLegendTexts`, from the legend's `fit`): as they are when they all fit; else every name at the same step, the first at which they all fit, what follows the name (`hecLegendValue`) kept as it is; else, at the last step, the names that still don't fit cut, '…' at their end — before a qualifier in parentheses at their end, kept when there's room. A first line left empty is never chosen: a shorter form fitting the first line's room is taken, never a cut. The card gives `src/legend-names.js`'s forms. |
| `legend.hecPosition` | `'top'` \| `'left'` | `'top'` | `'left'`: the legend takes no room (its `fit` 0×0) and is drawn in a column in the room the left Y axis' column leaves free — right of its title, left of its labels (their widest, measured) — or, without a left axis, left of the plot; from the plot's top — or below the lock+handle zone's box when it is over the column — to its bottom (`Chart.hecDrawLegendColumn`). One label a row, its mark first; on two lines when too wide (`Chart.hecWrapLabel`), the second cut with '…'; the rows too tall for the plot: one line each, shortened (`Chart.hecFitLegendTexts`); still too many: the last row '…'. A label shortened, and the '…' row (the labels it hides), shown in full on a hover or a click (`_hecRevealAt`). Its hit boxes and bounds (`legend.left/right/top/bottom`) are the column's: the gestures are the legend's; a drag's insertion marker is horizontal, between rows (`_hecFindColumnLabel`). |
| `legend.leftMargin` / `legend.rightMargin` | `number` (px) | the lock+handle zone's width + 4 (4 without any control, or with `hecControlsBackdrop`) / the close button's room — its box and 4 px (4 without it, or with `hecControlsBackdrop`) | Room kept free at both ends of the legend's first line (`options.legend`, next to the stock legend options) — what is drawn there is no taller than it: the lines below take the whole width, 4 px from each edge. `rightMargin` given: at least that much on the right — the card's, for what it draws over the graph's top right corner (the bar interval selector). The first label not fitting the first line between them — its value and its mark included —: no room kept there, the icons drawn over the labels in boxes as opaque as with `hecControlsBackdrop` (`_hecIconsOverLegend`) — the first line never left empty. |
| `ticks` (any scale's), changed after creation | — | — | Takes effect at the next `update()`: `ticks.minor` and `ticks.major` (Chart.js's copies, from which a scale is drawn) follow `ticks` for every value they took from it (`mergeTicksOptions`, also run by `updateConfig`); a value they set themselves stays theirs. |
| `ticks.hecBackdrop` (a vertical scale's) | `boolean` | `false` | Labels drawn inside the plot (`ticks.mirror`): drawn after the datasets, over them (plugin `hecTickBackdrops`), each in a rounded box of the graph's background, 80 % opaque (`Chart.hecUi.background`, `BOX_OPACITY`); kept within the plot area; a label whose box would come within 3 px of one already drawn is skipped. Opaque while the pointer is near those labels (the column along them, `_hecInsideLabelColumns` — the one a drag of that axis starts in), as the pointer points them out. Their color and opacity are Chart.js's: the card only says whether there are boxes. |
| `ticks.hecLeftLabel` (a horizontal scale's, at the bottom) | `function(min)` | — | A text for the axis' left end (`min`, its time): drawn after the datasets (plugin `hecLeftLabel`) in the margin left of the plot, on the line of the axis' labels, in the font and color of its major ones, right-aligned 4 px from the plot and 6 px clear of the first label drawn; none where it doesn't fit, nor when it returns nothing, nor when the first label drawn is that text already (a month axis' year at its left end). The card gives the year (`YYYY`). |
| `ticks.hecShowOnHover` (a vertical scale's) | `boolean` | `false` | The scale's labels and its unit drawn only while the pointer is over the graph (a mouse or a pen moving over the canvas or one of its relay zones), faded in and out in 0.25 s (`LABELS_FADE`, `_hecSetPointerOver`, `_hecLabelsAlphaOf`); a touch, which has no hover, shows them for their reading time after it (`hecUi.readingTime` of what they say: the tick labels and the title — `_hecHoverLabelsText`). Their place is kept all the same: the room beside the plot, or inside it the boxes a drag of the axis starts in. |
| `hecBarSpacing` (a time scale's, bars) | `number` (px) | — | The room between two bars, instead of `categoryPercentage` / `barPercentage`: each bar as wide as its interval less that room (shared between the stacks of an interval). The card sets it from `barSpacing` (mini-graph-card's `bar_spacing`). |
| `dragScope` | any value | none | A cross-graph drag (curve, label, graph move) only reaches the charts with the same `dragScope` — the card gives each of its instances its own, so two cards on the same dashboard never see each other's drags. |

### Global option: `Chart.defaults.global.gestures`

`{ mouse: { longPressMs, slop }, touch: { longPressMs, slop }, readingWordMs }` (default 500 ms each, 8 px for a mouse or a pen and 12 px for a finger; `readingWordMs` 400: the reading time of a word, every pointer alike — `Chart.hecUi.readingTime`) — the two thresholds every gesture is told apart by, for a mouse or a pen (`mouse`) and for a finger (`touch`), the same for every chart of the page (`Chart.hecGestures(pointerType)` reads them). `longPressMs`: a press held that long is a `longpress`; a second press within that long of a release — and within `slop` of it — is a `dblclickdown`; a click on a draggable zone keeps `touch-action: none` there that long (§5); the barrel button pressed twice within it is a `dblclick`. `slop`: a pointer that moved more than this (px, x + y) is dragging; a swipe on `handleButtons` shorter than it is none; a target within it of the pointer can be picked (`_hecPick`). The card sets them from its `gestures` settings.

None of these existed in stock 2.7.1 — `options.scales.yAxes[0].ticks.min/max`, `options.legend`, etc. are all
standard 2.7.1 options this fork reads/writes but didn't introduce.

### Linear scale option

| Option | Type | Default | Effect |
|---|---|---|---|
| `scales.yAxes[].ticks.hecFormat` | `function(value, decimals)` | none | Each number label of a linear axis written by it — its value and its number of decimals as Chart.js wrote it (after `period`) —; a label not a number (a callback's) as it is. The card writes them as the user writes numbers. |
| `scales.yAxes[].ticks.hecGroupSeparator` | `string` | none | What separates the thousands in the numbers `hecFormat` writes: a number too wide for its axis' column (its unit along it left clear) goes on several lines, cut there only, the axis with fewer graduations; `''`: never cut. None: a label is cut at a word, else at a character. |
| `scales.yAxes[].ticks.hecDigits` | `number` | none | The significant digits of a linear axis' labels, at most: its automatic step no finer (§8, *Linear scale, `buildTicks`*). |
| `scales.yAxes[].ticks.period` | `number` | none | An axis of values that wrap around (angles): each label shows its value brought into [0, period), formatted by Chart.js's own formatter; the top label, at a whole turn, shows the period itself (`0 … 360`, or `300 … 350, 0, 10 … 360`). The card sets it when every curve of a graph is circular with the same period. |
| `scales.yAxes[].ticks.dataMin` / `ticks.dataMax` | `number` | none | The values a linear axis must hold, rounded out to its ticks. With `ticks.min` / `ticks.max` the axis' parameters for each side — §8, *Linear scale, `buildTicks`*: `dataMin` alone, automatic; `min` alone, imposed; both, a soft bound. A side given neither: its data's, as Chart.js reads them. The card gives them as numbers, before each drawing it asks (its `redrawChart`): worked out from what the chart shows; a drawing of Chart.js' own (a resize) keeps the last ones. |
| `scales.yAxes[].ticks.hecTicksApplied` | `function({ axis, step })` | none | Called once the layout is done, at each update, with the step the linear axis was drawn with: its `ticks.stepSize` (the card's `ystepSize`), unless its labels would overlap at the axis' height — then the automatic one (§8, *Linear scale, `buildTicks`*). The card compares it with its `ystepSize` and warns when they differ. |
| `scales.yAxes[].ticks.hecMultiple` | `number` | none | The multiple of the axis' unit its labels are written in (`1000`: an axis in W written in kW): the labels only — the values, the bounds and the graduations stay in the axis' unit |
| dataset `hecAxisFactor` | `number` | `1` | From the dataset's unit to its Y axis' (`1000`: a curve in kW on an axis in W): its values stay in their own unit, multiplied only where they're placed on the axis (`Chart.Scale` `hecOnAxis`: its line, its bars, its stacking, its min/max band, its value gradient) |
| `scales.yAxes[].ticks.hecMinRange` | `number` | none | The smallest range a linear axis shows (the card's `yrange`; without one, 0.01 of the unit its labels are written in): its free sides — not imposed, see `ticks.dataMin` — widened to it, both evenly, a single one when the other is imposed, never across 0 when the values don't cross it. |
| `scales.yAxes[].ticks.hecMarginMin` / `ticks.hecMarginMax` | `boolean` | `false` | A free side's margin (the card's `axisAddMarginMin` / `axisAddMarginMax`): a step more where its value is within half a step of the axis' end. An imposed side: none. |
| `scales.yAxes[].ticks.hecGridOf` | axis id | none | A linear axis' ticks tied to another linear axis' (one laid out before it: a left one for a right one): one every 1/2, 2/3, 1, 3/2 or 2 of its own, three at least facing one of them (all where it has fewer), on round steps, its 0 level with that axis' 0 where it shows it (unless its values can't be held so, or on less than half the height they'd have), the axis no higher than it takes — a free side then an edge, without a label where no tick falls on it; the other axis takes one tick more (`_hecOneMore`: on top, else at the bottom; never on an imposed side nor across 0), one only, where this one gains more height by it than the other loses — else it never changes. Its own ticks where none can: both its sides imposed elsewhere than on them (the Y lock's range moved alone), a step given that can't, the other axis' own sides off its step. The card sets it on the right Y axis. |
| `scales.yAxes[].hecWidth` | `number` (px) | none | A vertical axis' width — its labels' column, the plots of the card's charts aligned —, whatever its labels' own (0: none, its labels inside the plot or not shown). |
| `scales.yAxes[].hecLabelsAbove` | `number` (px) | `0` | What names a vertical axis' labels written above them, in a row that high. A value axis: its unit (`scaleLabel`, shown), across, in a row between the legend and the plot, a line of text above the first graduation, centred on the axis' line — moved from it as the chart's edges (`layout.padding`) and the floating icons there ask. A timeline's or arrowline's axis: each row's name above its band, from the plot's left edge, cut (`…`) to the plot's width; a gesture on it is the row's label's. `0`: the unit along the axis, its letters' top on the axis' outer side; the names in the axis' column. |
| `hecAxisRoom` | `{ left, right }` (px) | `{}` | The room of the Y axes kept on each side of the plot: on a side, what the boxes there (its Y axes, `hecWidth`) leave the plot made up to it — the card's alignment: on a side, the widest room of the charts it lines up with there (`alignment`, the linked graphs of a block). |
| `scales.xAxes[].time.hecStepRoom` | `number` (px) | `0` | A time axis' step is chosen for a plot as wide as the chart less this room, where that's narrower than its own: charts given the same room, on canvases of the same width, choose the same step, each on its own — no chart knows another. The card gives every graph the widest left and right Y axes of all of them (`card-timerange.js` `_timeStepRoom`). |
| `scales.xAxes[].time.hecTicksApplied` | `function({ axis, unit, stepSize })` | none | Called once the layout is done, at each update, with the step a time axis was drawn with: its `time.unit` / `time.stepSize`, unless its labels don't fit side by side — then a longer one (§8, *Time scale, `buildTicks`*). |

### Plugin options (`options.plugins`)

| Option | Type | Default | Effect |
|---|---|---|---|
| `hecCursorLine` | `{ show, shared, tooltips, color }` | none | A vertical line at the time under the pointer while it's over the plot area (plugin `hecCursorLine`): drawn when `show`; with `shared`, on every chart of the same `dragScope` whose `shared` is true too, at that same time — each at its own time axis' pixel for it, wherever its plot area is (charts aligned or not); on those of them whose `tooltips` is true, their tooltip opened at that time (`hecShowTooltipAt()`), closed when the line goes; `color` its stroke. Never a chart drawn again for it: the line painted over what's drawn (the strip of pixels under it kept, put back when it moves; painted again after a chart's own drawing), the tooltips only, once a frame at most. |

### Dataset options

| Option | Type | Default | Effect |
|---|---|---|---|
| `colorSteps` | `[{ x, borderColor, backgroundColor }]`, sorted by `x` | none | A line whose color changes along the X axis: from each `x` on (an X axis value), until the next one, its stroke and fill take that step's colors (one left undefined: the dataset's own `borderColor` / `backgroundColor`), and so do its points (unless no step sets `borderColor`: the points keep their own). A step's `backgroundColor` may be `{ fade: color }` — that color fading out downwards, as `hecFillFade` —: the fill is then a pattern, each step's part of the plot area painted with its own. Drawn as horizontal gradients with hard stops, rebuilt at each update (plugin `hecColorSteps`, `deps/chart-hec.js`). The card puts a step on each point where an entity's color or fill changes. |
| `hecInterpolation` | `'monotone'`, `'steffen'`, `'makima'`, `'catmullrom'` or `'bspline'` | `'monotone'` | For a line dataset with `cubicInterpolationMode: 'monotone'` and a tension: the algorithm of its tangents — `monotone` is Chart.js' own (Fritsch–Carlson); `steffen`, `makima` and `catmullrom` are in `helpers.hecSplineTangents` / `helpers.hecSplineCurve` (`deps/chart-hec.js`). `bspline` is mini-graph-card's smoothing, a quadratic B-spline: each segment drawn from the middle of the one before to its own middle, its first point the control point (`helpers.canvas.lineTo`, with `helpers.canvas.hecLineEnd` closing a run at its last point; the point model's `hecBspline`), for the line and its fill; the curve passes through the middles, not through the points, which stay where the values are; the curve picking follows its arcs. The card sets it from its `interpolation` option. |
| `hecDotDiameter` | `number` | the line width + 2 | A line dataset's dots shown by the chart itself — every sample while Alt is held (`hecShowSamples`), the hover's guide (`hover.dotOnHover`) — of that diameter, in pixels (the owner gives its points' own size: `pointRadius`, `pointHoverRadius`) |
| `showMinMax` | `boolean` | `false` | A line dataset whose points carry `yMin` / `yMax`: the area between them shaded in the dataset's line color as drawn — a color, or the line's gradient where its color varies (`colorSteps`, `hecValueGradient`) — at opacity 0.3, on its own Y axis (plugin `hecMinMaxBand`) — one band per run of consecutive points carrying them, none across a point without, nor between two points where the first one's `xMax` is before the next one's `xMin` (a point's span, when it has one: the time its min and max cover); a point alone in its run drawn as a bar over its span (a pixel wide at least), not drawn without a span; its edges drawn as the line is (`helpers.canvas.lineTo`): straight, in steps, or curves of its interpolation (`tension`, `cubicInterpolationMode`, `hecInterpolation` — the control points as `updateBezierControlPoints` computes them, `bspline` included), clipped to the plot area. |
| `hecLegendValue` | `string` | `''` | A legend label's part after its name (`label`): its value (`'(400 W)'`), after a space (`Chart.hecLegendTail`) — a distinct part, not one text: only the name is shortened (`legend.labels.hecShortNames`) and struck through when hidden; a gesture says which part it's on (`legendPart`: `'value'`, or `'name'` for the rest). The card sets it from its `showCurrentValues`. On a chart with two Y axes (`scales.yAxes`), each label's swatch (`labels.usePointStyle`) is a triangle pointing to its dataset's axis' side (its `position`) instead of the dot, drawn as the dot, its vertical side the font size (`LEGEND_MARK`; the legend item's `hecMark`: `'left'`, `'right'`, `''`). |
| `hecFillFade` | `boolean` | `false` | A line dataset filled with its own `borderColor` fading out downwards (alpha 0.4 at the top of the plot area, 0 at its bottom): its `backgroundColor` set to that gradient after each layout (plugin `hecFillFade`), the color it had kept as `hecFillColor` (its legend label's dot: `Chart.hecLegendFill`). The card sets it from its `fill: fade`, its `backgroundColor` the curve's color at 15 %. A bar dataset's: the same gradient, each bar's in its own `borderColor` (`boolean`, or one a bar), its `backgroundColor` kept. |
| `hecLegendHidden` | `boolean` | `false` | No label in the legend for this dataset: it takes no room and can't be pointed at, the other labels keeping their indexes (a legend item stays at each dataset's index, `hecHidden`). The card sets it from an entity's `show_legend: false`. |
| `hecValueGradient` | `[{ value, color, fill }]` | — | A line dataset colored by its value, its thresholds blended (in increasing `value`, in the units drawn; a circular curve's — `circularPeriod` — in [0, period), the same in each turn its axis shows): its line a gradient along its Y axis, from each threshold's height to the next, the lowest's color below it, the highest's above (plugin `hecValueGradient`); its fill the same with each `fill` (unless `hecFillFade`). Its points keep their own colors (`pointBackgroundColor`). The card sets it from `colorTransition: smooth`. |
| `hecTooltip` | `'selected'`, `'nearest'`, `'mixed'` or `'all'` | `'selected'` | Which datasets a tooltip shows — curves, bars, a timeline's or an arrowline's rows alike, a bar or a segment being an element as a point is (`_hecPointAt`: its box, the pointer clamped on it; the following ones at a time: `_hecElementAtTime`, a segment over it): `selected` — those a click or a tap selected (`hover.activateOnContact`: the tooltip mode — a click selects the curve nearest it, `_hecCurveAt`); `nearest` — the one whose point is pointed at, whether selected or not; `mixed` — that one and those selected; `all` — once a point is pointed at, every one. A tooltip shows points — real values, never a curve's path between them (`_hecHoverElements`): its first point, the point pointed at, by the picking rule on the points themselves, in X and Y, within the picking margin (`_hecPointAt`), among the points of the curves that can show it (the `nearest`, `mixed` and `all` ones, and those selected) — none: nothing opened nor moved, an open tooltip fading out after its reading time —; then, on each other curve shown, its point nearest that one's time, within the picking margin along the time axis. A hover opens the tooltip mode of `nearest`, `mixed` and `all` curves without a click, a click as for `selected`; the same rules from then on. A contact in progress — a press not yet resolved into a click, a drag, a pinch — never opens nor moves a tooltip, whatever the mode. The tooltip's side beside its point (`_hecTooltipXAlign`, read by the tooltip's `determineAlignment`): behind the pointer's move as the hover goes — the gesture engine's direction (`_hecPointerDirX`: the way the pointer went between its last two hover positions) —, decided when it shows a new point, kept while it stays on it; there when it fits, else on the other side, else above or below; without a direction (a finger, no hover yet), the way from the point the tooltip showed before (`_hecTooltipX`, kept when it hides) to this one — further right, on its left, and the other way round —; none either (the first one, the same place), Chart.js's rule of the plot's halves. The card sets it from `largeScreenTooltip` / `smallScreenTooltip`. |
| `circularPeriod` | `number` | none | A line dataset of values that wrap around (angles), the period in the units drawn (360): its points as the card gives them — a continuous curve, or one put in a turn, its jumps marked `hecCircularJump` (and `hecPlateauEnd`, dashed). While a Y range is set by hand (the lock engaged: a pan, a zoom, the padlock), the turn shown is that range's (plugin `hecCircularView`, before each update): the curve made continuous again, then moved by whole periods to sit around the range's middle; spanning more than a turn, each value put in the turn around that middle, its jumps dashed. The range released, the points as given. Each point keeps the card's value (`hecY0`, `hecYMin0`, `hecYMax0`, `hecJump0`, `hecPlateau0`). The card sets it on a circular curve. |
| `hecNoStack` | `boolean` | `false` | A line dataset in a graph of stacked bars: never stacked, drawn in a second pass, over the bars. The card sets it on a curve of a mixed bar/line graph. |

### Data point fields (a line dataset's `data` items)

| Field | Type | Effect |
|---|---|---|
| `hecPlateauEnd` | `true`, `'dotted'` | The point ends a flat stretch: drawn from the previous point as a straight, dashed segment (no tension, not stepped); `'dotted'`: the value coming after one, its segment dotted. |
| `hecCircularJump` | `boolean` | A circular curve's jump across the edge of its turn (`circularPeriod`), drawn as `hecPlateauEnd`. |
| `hecVirtual` | `boolean` | The point only shapes the curve — not a value: no dot, never hit, never hovered nor shown in a tooltip. A bar: drawn, never shown in a tooltip. |

The card sets both where a curve goes on without a new value (a silence of its `lineMode: smart`, after its last value, before a gap), the second one wherever nothing was measured.

---

### Public methods

`Chart.hecCircular` — values that wrap around (an angle: period `Q`, 360), the one rule for
the card and for Chart.js: `wrap(v, Q)` — a value brought into [0, Q), as the tooltip, the
values over the graph and the Y axis' labels (`ticks.period`) show it; `place(values, Q,
first, last, target, mean)` → `{ values, band }` — the values brought into [0, Q), made continuous (a
step of more than half a turn is a crossing of the turn's edge), moved by whole turns for the
middle of those of the window shown (indices `first` to `last`) to sit nearest `target`
(`undefined`: `mean`, their circular mean as the caller works it out — Chart.js works out
none, the card gives the one rule's, `history-stats.js` `meanOf` —, brought into [0, Q);
neither: the first value), those outside it put in the same turn; spanning more than
a turn there, each one put in the turn around `target` instead (`band: true`) — with no `target`
(the Y axis automatic), with a hysteresis: a value crossing the turn's edge goes on past it, up
to `HYSTERESIS` (a twentieth) of a turn, and comes back with no jump; only further does it jump
a turn — no jumps back and forth over the edge, a turn and a tenth at most; `jumps(a, b,
Q)` — whether the step from `a` to `b`, two values placed, crosses the edge of a turn. The
card places a circular entity's samples with it before grouping them by column (a mean across
0 needs them continuous); plugin `hecCircularView` places them again around a Y range set by
hand (`circularPeriod`).

`chart.hecYAxisLocked()` — whether the chart's Y axes are locked (the padlock closed), or
`undefined` on a chart without a lock: what a menu entry shows.

`chart.hecSetYAxisLocked(locked, ranges)` locks (`true`) or releases (`false`) the chart's Y
axes, as a click on the padlock does — for a menu entry that does the same; locked on
`ranges` when given (as `yAxisLockChanged` gave them: a chart built again locked as it was),
else on the ranges it shows. Nothing on a chart without a lock (a
timeline or arrowline).

`chart.hecEndTooltip()` closes the chart's tooltip at once (removed, not faded out) and ends
its tooltip mode, the point it showed back to its normal look, no hover dot — the card calls
it on every chart when one of its menus opens, so nothing of a tooltip stays over the menu.

`chart.hecShowTooltipAt(t)` opens the chart's tooltip at time `t` (ms): on each dataset shown,
its element at that time, within the picking margin along the time axis (the first one alone
with `tooltips.hecFirstOnly`) — the tooltip alone, the chart not drawn again, and nothing done
while those elements stay the same; none there, it closes — another chart's cursor line, shared
(`hecCursorLine`), opens it so (the plugin calls it, not the card).

`chart.hecPlotWidth()` — the width of the chart's plot area in pixels (its whole width
before its first layout): how many columns of pixels the time axis has, for a curve
drawn as one point per column (the card aggregates each column's values: their mean, min and max),
and for whether the history tells more than the statistics at that resolution.

`chart.hecFurthestTick(id)` — the furthest graduation from 0 of Y axis `id`, as last drawn (its
absolute value, in the axis' unit, 0 for none): the card chooses the multiple it's written in from it too.

`chart.hecArmClose(ms)`, `chart.hecCloseArmed()` — the close button armed for `ms` (its ×
drawn red, in a red circle, Home Assistant's error color), and whether it is: the card arms it
at a first click, and closes the graph at a click while it is (a graph closed by mistake
otherwise too easily).

`chart.hecPlotRect()` — the plot area's box in the chart's canvas, in CSS pixels (`{ left, top,
right, bottom }`; the whole canvas before its first layout): where the curves are drawn — for
whether they're on the screen (the card: a graph on the screen is one whose plot area is, at
least in part).

`chart.hecReleaseLegend()` — the room its legend keeps and no longer needs released, for the next
drawing (`true`: there was some) — for the card, a graph coming on the screen or leaving it.

`chart.hecPointsOf(i)` — the points dataset `i` drew, in the chart's canvas, in CSS pixels
(`[{ x, y }]`, those skipped left out): where its values are — for the card's performance test,
the pointer moved along a curve.

`chart.hecSetValues(values)` — the values shown over the chart, given by the card (`null`:
none), drawn by Chart.js in an element of its own right above the chart's box (its canvas'
parent), in the page's flow:
`{ layout: 'row' | 'narrow', states: [{ curve, key, text, unit, color, indicator }], stats:
[{ curve, key, name, color, cells: [{ stat, label, value, time }] }], format(curve, y, x) →
{ text, unit, time }, align: 'left' | 'center' | 'right', fontSize, icon }`. `indicator`: a
dot in the value's color before it; `align`: where the values go along their row (left, the
default: spread from its left; center: evenly; right); `fontSize`: their size, a percentage;
`icon`: an element given by the card, shown at the end of the values' row. `states`: each curve's value now, on a row — `'narrow'`: the first one large,
the others small in a column on its right, each cut ('…') rather than wrapped, the
statistics a little smaller; `stats`: a curve's statistics, `name` above them (`null`: none),
a cell each; all in the given colors (`curve`: its dataset index, `key`: an opaque id kept on
its element). `format`: a value of a curve at a point, as `states` shows one — a circular curve's (`circularPeriod`) given in [0, period), as its labels show it — the value a
hover is on (`hover.dotOnHover`) is shown in its curve's place, with its time, while it lasts.
A click or a tap on a value now reaches `customEvent` (`gestureType: 'click'`, `zone:
'value'`, `curveIndex`); a text cut is shown in full in place while hovered, and on a click
(`Chart.hecUi.reveal`).

## 2. The `customEvent` gesture system

Stock 2.7.1 gives you `options.onClick` (native click only) and
`options.legend.onClick` — nothing for long-press, double-click, drag, or
pinch, and no unified way to know what happened across the whole canvas.
This fork builds all of that from raw Pointer Events into one detector
(`deps/chart-hec.js`: `_hecGestureHandler` hands each pointer or wheel event to
the function of its type — `hecPointerDown`, `hecPointerMove`, `hecPointerUp`,
`hecPointerCancel`, `hecWheel`, `hecContextMenu` — with the event's context; the drags themselves
are the `HEC_DRAG_HANDLERS` table) that fires a single callback:
**`options.customEvent(payload)`**.

### Payload shape (every gesture)

Built in one place (`_hecPayload`), for this chart's gestures and for the
`dragovergraph` another chart sends it. Positions are given in every form the
card may need, so it never has to compute one from the chart's layout.

```js
{
  chart,               // the Chart instance
  gestureType,         // one of the strings below
  x, y,                // the gesture's point, canvas-relative
  clientX, clientY,    // the same point, client (viewport) coordinates
  zone,                // where that point is: 'linkMarker' (chain icon, §5),
                       // 'lockAndHandle' (§5), 'closeButton' (closeButtonVisible, §1),
                       // 'legend' (its band, whole width),
                       // 'yAxis' (a Y axis' label column: left of the plot area, or right
                       // of it on a chart with a right axis), 'plot', or 'other' — and
                       // 'value': a value shown over the chart (hecSetValues, §1; with
                       // curveIndex, no label). A click, a double click or a long
                       // press in the legend's band or a Y axis' column: 'plot' when
                       // what's drawn there is picked over the labels (_hecContactAt) —
                       // legendIndex, yAxisIndex -1 —, 'other' about halfway between
  legendIndex,         // legend label under the point, or -1
  legendPart,          // which part of it: 'value' (what follows its dataset's name —
                       // '(400 W)' — at its end) or 'name' (its swatch too); null off a
                       // label. Hidden, only its name
                       // is struck through
  yAxisIndex,          // timeline/arrowline row under the point, or -1
  labelRect,           // client rectangle {left, top, right, bottom} of that legend
                       // label, else of that row (the whole label column), else null
  pointerType,         // 'mouse' | 'touch' | 'pen'
  handleButton,        // the id of the handleButtons button picked at the point (§1), else
                       // undefined
  handleButtonBetween, // true about halfway between two of them (none picked), else undefined
  curveIndex,          // a contact gesture (click, dblclick, longpress) on the plot area: the
                       // curve (line dataset index) picked at the point (_hecCurveAt), or -1
  curveBetween,        // true about halfway between two curves (none picked), else undefined
  event,               // the native PointerEvent (or the one a touch overlay forwards, §5)
  // ...plus the gestureType's own fields, below
}
```

### `gestureType` values

None of these are native browser event types except in name — all are
reconstructed from raw `pointerdown`/`pointermove`/`pointerup`/
`pointercancel`/`wheel`/`contextmenu`, since the browser only gives you native `click`
and `dblclick`, and nothing at all for long-press or drag.

| `gestureType` | Fires when | Its own payload fields |
|---|---|---|
| `click` | Pointer released, stayed within the immobility distance (`slop`), before the long-press timer fired, and this same press wasn't the second half of a double-click — at the press's point, never the release's | — |
| *(pen)* | The barrel button (secondary button, `buttons & 2`) changes the meaning of a press: held at contact and released without a drag, `longpress` (at release, instead of `click`); held at contact and dragged, a plain drag; pressed twice while the tip stays down, `dblclick` (no `click` at release). Only reaches the page in the browsers that pass the button on (most don't: see `contextmenu` under `longpress`) | — |
| *(mouse)* | A press of any button other than the main one starts no gesture: the right button acts through the browser's `contextmenu` (`longpress`) | — |
| `singleclick` | A `click` confirmed single: `longPressMs` passed since its release without a second press — or a press that isn't a double-click's second, at once (before that press's own gestures). At the click's point; a `click` always fires first, at the release. For what a double-click on the same place means something else (the card's chain icon, its legend labels; the lock+handle zone's padlock) | — |
| `dblclickdown` | A second press lands within `longPressMs` of the release of a click, wherever it lands (its place never checked) — fires at the **second press itself** (`pointerdown`), at the **first press's point**: the gesture's target is the first press's. What a drag following that press needs (touch-action block, Y-axis pan) is armed right away, and the first press's `click` can be undone | — |
| `dblclick` | That second press is released without having become a drag — moved past `slop` from where it was pressed — (and before the long-press timer) — fires at the **second release** (`pointerup`), like the browser's own `dblclick`, at the first press's point: only then is it known to be a double-click rather than a tap-then-drag | — |
| `longpress` | Pointer held stationary (within `slop`) for `longPressMs` without releasing — or the browser's `contextmenu` (a right click, a long press it reports first, a tap with a pen's button in Chrome and its web views: no contact reported, only this). The browser's own menu never opens on the graph. During a contact, it's that contact's `longpress`, fired once; within 0.1 s of the release of a contact whose `longpress` fired, at the same place (within `slop`), it's that one's (a browser reporting it at the release): nothing more | — |
| `dragstart` | Pointer moves past `slop` total (either axis combined) while still down — measured from where it was pressed; the payload's point is the gesture's target: where the press started — a tap-then-drag's, where the tap was | — |
| `dragmove` | Pointer continues moving while a drag is active — the payload's point is the pointer's | `overChart`: the chart of the same `dragScope` under the pointer (this one included), or `null` |
| `dragovergraph` | During a drag, the pointer is over a *different* chart of the same `dragScope` — sent through that chart's own `customEvent`, its payload relative to that chart | for a graph move: `dropFactor` (where the pointer is along that graph's height: 0 its top, 1 its bottom) |
| `zoombox` | The elastic box starts (see `zoomSelectMode`) — the payload's point is where the press started | — |
| `dragend` | Pointer released or gesture cancelled while a drag was active | the elastic box: `zoomBox: true`, and `zoomSelectFactor0`, `zoomSelectFactor1` (its two ends along the time axis: 0 at the plot area's left edge, 1 at its right edge) when it zooms sideways (beyond `slop`, under the plot area's width but `pinchDeadBand`) (its Y already applied by Chart.js). Label or graph drag: `drop` (below). A swipe on `handleButtons` (§1): `swipe`, `handleButton` or `handleButtonBetween`. Any other drag: none of these |

`drop` — where a label or a graph was dropped, resolved by the same lookups as
the insertion marker shown during the drag, so the drop always lands where the
marker said:

```js
{
  chart,         // the chart under the pointer (curve or row drag: this one included;
                 // graph move: another one only), or null
  index,         // curve drag: the legend label to insert next to; row drag: the
                 // nearest row; -1 for none (and always for a graph move)
  insertBefore   // before that label/row, else after it
  dropFactor     // graph move: where along the target graph's height — 0 its top,
                 // 1 its bottom (the card decides what it means)
}
```

### Mutual exclusion rules (all intentional, not incidental)

- `click` and `longpress` are mutually exclusive — if long-press fires,
  the same contact's release never also fires `click`.
- One contact gives one `longpress` at most, whether from the timer or from
  the browser's `contextmenu` (the other is then ignored).
- `click` and `dblclick` are mutually exclusive — the second press of a
  double-click never also produces its own `click` at release.
- `dblclick` and `dragstart` are mutually exclusive — a second press that
  becomes a drag (tap-then-drag) never produces a `dblclick`; it only had its
  `dblclickdown`. Likewise `dblclick` and `longpress`.
- `longpress` and `dragstart` are **not** exclusive — holding, having
  long-press fire, then moving without lifting your finger starts a drag
  normally afterward, in the same continuous contact.
- `dblclickdown` and `dragstart` are **not** exclusive either, for the same
  reason (this is what makes the "tap-then-drag" touch workaround in §5
  possible at all).

---

## 3. Direct high-level behaviors (no callback needed)

Some interactions that 2.7.1 would leave entirely to you (or that this
fork's card previously handled itself) are now applied by Chart.js
directly, since the chart already has every piece of data it needs — no
value needs to come back from the card:

- **Y-axis pan** (dragging an axis' label zone — left, or right on a chart with
  a right axis — or Shift+drag anywhere on a `line`/`bar` chart) — moves the
  range of that axis, or of every Y axis with Shift, directly — the chart's own state
  (`_hecLockRanges`), over the axis' parameters, never written in them
  (`_hecValueYAxes` / `_hecSetYRanges`). With Shift, the time moves too: the
  drag also goes to `panX` (start, move, end), as a plain drag would.
- **Samples shown** (Alt, or Option, held while the pointer moves over the chart) —
  every sample of its curves is drawn as a dot (plugin `hecShowSamples`), until the
  pointer moves without Alt or leaves the chart (`_hecSetShowSamples`).
- **A text shortened or hidden shown in full** — a legend label shortened (`legend.labels.hecShortNames`),
  a timeline/arrowline row name cut to fit its column, a timeline state its bar is too narrow for: a hover
  over one shows it while it stays there, a click on a row name or a legend label for its reading time
  (`_hecRevealAt`, `Chart.hecUi.reveal`) — in place, from the same edge, in its font, in a box of the
  graph's background, 80 % opaque (`Chart.hecUi.background`).
- **Y-axis zoom** (Shift+wheel, or the Y-spread of a 2-finger pinch) —
  same, on every Y axis: Shift+wheel each around its own middle (simple
  scale-factor math on its current min/max), a pinch around the fingers' centre
  — what is under the fingers stays there.
- **Y-axis pan during a pinch** (the vertical movement of the fingers' centre) —
  same as the Y-axis drag: the content follows the fingers.
- **A pinch's way** — of its four changes since it started (the spread along X, the time's zoom, and Y,
  the Y axis' zoom; the centre along X, the time's pan, and Y, the Y axis' pan), the largest, once beyond
  the finger's precision (`slop`), is the only one counted, another only beyond a dead band of 10 % of the
  plot area's smaller side (`pinchDeadBand`) — each only beyond its threshold; applied once per frame, both
  fingers' positions known
- **Y-axis lock** (the padlock icon) — on or off, by a click on it or
  by a gesture on the axis, lives entirely as `chart._hecYAxisLock`, drawn and
  toggled entirely within Chart.js. Locked, each Y axis keeps the range it shows (`_hecSetYRanges(_hecYRanges())`), so new
  data or a time move no longer rescales it; released, it gets its own range back.
  The card never reads or writes `_hecYAxisLock` (see §6 for why that matters): it
  reads it with `hecYAxisLocked()` and sets it with `hecSetYAxisLocked()` (§1).
- **Cursor** — `canvas.style.cursor` changes to `move`/`ns-resize`/etc. on
  hover over a draggable zone, entirely computed from `_hecLegendIndexAt`/
  `_hecYAxisIndexAt` (see §4), no card involvement.

- **Canvas `touch-action`** — `pan-y`, set by Chart.js on its canvas: on touch, a
  vertical swipe scrolls the page, every other gesture is the chart's (§5 for the
  zones where a vertical drag is the chart's too). From a tap on it to the end of a drag
  following it (a tap then a press and a drag, the alias of a horizontal swipe: `panX`),
  `none`, as the zones of §5 — the drag is the chart's whatever way the finger goes —; then
  for twice the long-press duration, the canvas alone (`_hecCanvasTaken`): the next drag on the
  curves pans too, without a tap; the zones of §5 as they are.
- **A tap on the curves under WebKit** — with a finger or a pen in Apple's engine (every
  browser on an iPhone or an iPad: `GestureEvent` defined), the tap (`_hecTap`: the
  tooltip, the point, the tooltip mode) acts at its `singleclick`, not at its `click`: its
  first tap only starts a tap then drag. The reason: WebKit doesn't reliably leave a
  finger's horizontal swipe to the chart (#342) — the tap then drag is its alias.

Contrast with `panX`/`zoomX` (§1), which stay card callbacks — the shared
date range spanning multiple graphs is data the card owns, not Chart.js.

---

## 4. New hit-testing primitives

Methods of every chart (`deps/chart-hec.js`; not present in 2.7.1 at all — the
closest native equivalent, `getElementAtEvent`, only finds *data points*, never
legend items or axis labels):

| Method | Signature | Behavior |
|---|---|---|
| `_hecPick(px, py, rects)`, `_hecPickNearest(cands)` (private) | → index, `-1` or `PICK_BETWEEN` (`-2`) | The one picking rule, for every small target — labels, rows, the controls, `handleButtons`, curves, bars, timeline segments (and the card's toolbar buttons, `Chart.hecUi.pick`): the candidate the point is on; else the nearest one, if within the pointer's `slop` (`Chart.defaults.global.gestures`: the precision of a mouse or a pen, or of a finger), and not in the dead zone — the middle third between it and the next one (a third of the distance between their points nearest the pointer). A point clearly beside every candidate picks none (`-1`); in the dead zone, none either, told apart (`PICK_BETWEEN`). Two on the same pixel (their nearest points less than 1 px apart) are one place: the first one — the smaller target first: a point before its curve, what's drawn before a label (for curves, the one drawn over the other). `_hecPickNearest` takes each candidate's nearest point `{ d, x, y }`. |
| `_hecContactAt(x, y)` | → `{ zone, label }` | Where a contact (a click, a double click, a long press, a tap of the tooltip) or a hover is: `_hecZoneAt`'s zone, except next to the plot area — in the legend's band, in a Y axis' label column — where what's drawn on the plot area (a line's path, a bar, a segment: only what's drawn there, looked for from the point brought onto the plot area's edge, that way added) and the labels there (the legend's, a timeline's rows) are picked by the one picking rule: `'plot'` when what's drawn is, the label's zone when a label is, `'between'` about halfway. The floating icons, drawn over everything, keep their zone. Drags keep `_hecZoneAt`'s (a drop on a Y axis' column stays one). |
| `_hecTopTargetAt(x, y)` | → `'linkMarker'`, `'lockAndHandle'`, `'closeButton'`, a legend index, `-1` or `PICK_BETWEEN` | The small targets at the top. The floating icons first — the lock+handle zone's box (`_hecLockAndHandleRect`: around the icons shown — the handle, the padlock, both, or `handleButtons`), the chain icon's box and the close button's (`_hecCloseButtonRect`), 21px high, where they are drawn (over the legend, the Y labels or the plot area: wherever they fit), never when not drawn: on one, or within half the largest picking margin around it (half the larger `slop`, a finger's or a mouse's, whatever the pointer: 33px targets around a 21px box with the default 12px), the nearest of them (`_hecPick`). Elsewhere a legend label, within the legend's band (`_hecPick`). `_hecZoneAt`, `_hecInLockAndHandleZone`, `_hecOnControl` and `_hecLegendIndexAt` read it. |
| `_hecCurveAt(x, y)`, `_hecElementAt(x, y)` | → dataset index / element, by the picking rule | The curve at a point (each shown line's drawn path: its points joined straight, or in steps), and the bar or timeline/arrowline segment. |
| `_hecPointAt(x, y, only)`, `_hecElementAtTime(i, x)` | → element or `null` | What a tooltip shows (`_hecHoverElements`): the element pointed at — a curve's point, a bar, a segment —, by the picking rule on the elements themselves (a point within the margin and its radius, a box the pointer clamped on it), among the datasets `only(i)` keeps; then each other dataset's element at that time, within the margin along the time axis. |
| `_hecNearestPointOf(i, x, y)`, `_hecNearestValueOf(i, x)`, `_hecNearestOnCurve(i, x, y)` | → element or `null` | Curve `i`'s value drawn on the plot area nearest a point: in X and Y; along the time axis; on the curve — from the place of its line nearest the point, along the line as drawn (the hover dot's). |
| `_hecHandleButtonAt(x, y)` | → a `handleButtons` entry, `PICK_BETWEEN` or `null` | The button picked at this point — `_hecPick` on each one's icon, within the lock+handle zone (`_hecTopTargetAt`). |
| `_hecLegendIndexAt(x, y)` | → index or `-1` | Which legend item is under this point — picked with the controls (`_hecTopTargetAt`), within the legend's band only. |
| `_hecYAxisIndexAt(x, y)` | → index or `-1` | Which Y-axis category row (timeline/arrowline only) is under this point — `_hecPick`, each row spanning the whole label column, within that column only, never on a control. |
| `_hecFindLegendLabel(x, y, excludeIdx, target)` | → `{ idx, insertBefore, markerX, markerY, markerH }` or `null` | Where a legend label dropped at this point lands (closest line, then closest label; `target` = finding an insertion point, skipping `excludeIdx`, the label being dragged; `null` for a no-op). Used by the insertion marker and by `dragend`'s `drop`. |
| `_hecYAxisInsertAt(y, excludeIdx, nearest)` | → `{ idx, insertBefore, markerY }` or `null` | Where a timeline/arrowline row dropped at this height lands: the row it's over (skipping `excludeIdx`), before or after its middle; with `nearest`, the nearest row whatever the distance. Used by the insertion markers and by `dragend`'s `drop`. |
| `_hecInsideLabelColumns(pointerType)`, `_hecInsideLabelSideAt(x, y, pointerType)` | → `[{ side, left, right }]` / `'left'`, `'right'` or `null` | A Y axis whose labels are drawn inside the plot (`ticks.mirror`): the column along them — from the plot's edge, as wide as their boxes (`scale._hecLabelBoxes`, from `hecTickBackdrops`) and the pointer's `slop` more. A point there stays in the zone `'plot'`: the gesture decides — a drag pans that axis (a mouse's at once; a finger's or a pen's only with the lock engaged, by a tap then a second press there, `dblclickdown`), a click, a long press, a hover are the curves'. The axis' touch overlay covers that column then. |
| `_hecZoneAt(x, y)`, `_hecPlotFactor(x)`, `_hecLabelRect(legendIdx, yIdx)`, `_hecChartAt(clientX, clientY)` | | The payload's `zone` and `labelRect`, where a point is along the time axis (0 at the plot area's left edge, 1 at its right edge), and the chart under a client point (`overChart`, `drop.chart`). |

All internal: they are how Chart.js fills the payload (§2). The card calls none
of them.

---

## 5. Overlay elements Chart.js creates and manages

None of these exist in stock 2.7.1. All are plain `<div>`s appended to
the canvas's parent element (never inside the canvas itself, which can't
contain DOM children) — made a stacking context of its own (`isolation:
isolate`): their `z-index` orders them within the chart only, and the chart
stays under what covers it when scrolled there (a sticky toolbar, the page's
header), as its canvas does —, repositioned on every `draw()` call, and — where
relevant — forward every pointer event they receive straight back onto
the canvas via `dispatchEvent(new PointerEvent(...))`, so Chart.js's own
`_hecGestureHandler` still does 100% of the actual interpretation. Their
only reason to exist is that `touch-action` (the CSS property that tells
the browser whether to let a touch gesture become a native page scroll)
can only be set on an element *before* a touch gesture begins on it —
changing it mid-gesture has no effect (confirmed against MDN), so a
single canvas-wide `touch-action` can't selectively protect just one
small zone without also either blocking scroll everywhere on the chart or
nowhere at all.

| Element (property name) | Zone | Purpose |
|---|---|---|
| `_hecLockIconEl` | 10×12px — the padlock's own bounds — centred in its box (`_hecControlSymbolsAt`) | The Y-axis lock padlock SVG: closed in `--error-color` while the Y axis is locked, open in `--success-color` while its range follows the curves (Home Assistant's theme colors). `pointer-events: none` — purely visual, the actual click is handled by the gesture detector (`zone: 'lockAndHandle'`). |
| `_hecMoveHandleIconEl` | 6×11px, centred in its box (`_hecControlSymbolsAt`) | The graph-reorder handle: six dots, as `⠿`, drawn (an SVG — what is seen is what is centred, whatever the font), in the text's color. Also `pointer-events: none`, same reasoning. |
| `_hecHandleButtonsEl` | The lock+handle zone | `handleButtons` (§1), drawn in place of the padlock and the handle while they're set. `pointer-events: none`, like them. |
| `_hecControlsBackdropEl` | `_hecLockAndHandleRect`: 21px high (3 to 24px), the padlock 3px from its top and 4px from its bottom (its shackle thin, its body heavy: centred as it is seen), its corners within a round box (19×21px), round around one icon (the padlock, the handle), oblong — half circles at both ends — around more (the handle and the padlock, `handleButtons`), its symbol in line with what is drawn at the canvas' left edge (`layout.padding`: `_hecIconsEdge`) | The lock+handle zone's box, like the chain icon's: half see-through, as opaque as the Y labels' boxes with `hecControlsBackdrop`; hidden while no icon is shown. `pointer-events: none`. |
| `_hecMoveHandleTouchEl` | the lock+handle zone's width × 28px @ `(0, 0)` — 18px per button with `handleButtons` — (0×0 if `moveHandleVisible` is `false` and no `handleButtons`) | The single real touch target covering **both** the lock icon and the move handle as one zone (see below) — `touch-action` toggled dynamically. |
| `_hecYAxisTouchEl`, `_hecRightYAxisTouchEl` | Match the Y axes' label columns (the right one only on a chart with a right axis); labels drawn inside the plot, the column along them (`_hecInsideLabelColumns('touch')`) | `touch-action` toggled dynamically, following the lock state or a short click-armed window (see the touch workaround below). |
| `_hecLegendTouchEl` | Tight bounding box of the legend's actual `legendHitBoxes`, +4px margin | Same dynamic `touch-action`, for dragging a curve label. Only exists for `line`/`bar` charts. |
| `_hecLabelTouchEl` | Full label column height | Same dynamic `touch-action`, for dragging a timeline/arrowline entity label. Only exists for `timeline`/`arrowline` charts. |
| `_hecLinkMarkerEl` | A round box of 19×21px between this chart and the one above (`chartAbove`), centred on the Y axis' line — right of the lock+handle zone's box when they would touch —, its chain drawn to its own bounds (12×13px) and centred in it | The linked-graphs chain icon (`linkMarkerVisible`), a relay zone like the others: its gestures come back as `customEvent`s with `zone: 'linkMarker'`. Far enough from the lock+handle zone's box for their sensitive zones never to meet. |
| `_hecCloseButtonEl` | A round box of 19×21px at the top right, its × centred, in line with what is drawn at the right edge (`_hecIconsEdge`) | The close button (`closeButtonVisible`), a relay zone like the chain icon: its gestures come back as `customEvent`s with `zone: 'closeButton'`. |

All the relay zones come from one factory, `_hecTouchOverlay(key, cursor)`. They are part of the graph (`_hecInGraph`): the pointer going from the canvas into one of them hasn't left the graph (no `mouseout`), and leaving the graph from one of them is forwarded to the canvas as its own leaving (`pointerout`). Their press
calls `preventDefault()`, for every pointer type: with a mouse or pen it starts no text
selection (dragging out of the zone would leave one on the page, and the next press on it
would start the browser's own drag-and-drop — a `pointercancel` that loses the drag); on
touch, no focus change by the emulated mouse events (the click after a long-press would
otherwise close the curve menu it just opened). Scrolling is never affected: on touch it
only depends on `touch-action`.

The canvas takes the pointer capture at the press, so a drag toward another graph keeps
being followed from the source chart once the pointer leaves it (touch gets this from the
browser; a mouse or pen doesn't). Chart.js's pointer and wheel listeners are not passive
(only the stock `touch*` ones are), so its `preventDefault()` calls take effect.

### Why the lock icon and the move handle share one touch zone

They sit right next to each other — too close to tell reliably which one a
contact meant —, so the zone (its box, 33×21px with the handle and the padlock)
is one, and what a gesture there means depends on the gesture alone: a true
single click (`singleclick`) toggles the Y-axis lock; a double-click, a
tap-then-drag or a drag never does (the drag moves the graph; a double-click
reaches `customEvent`, `zone: 'lockAndHandle'`).

### The touch-action workaround, in general

Every one of the dynamic-`touch-action` elements above follows the same
two-stage pattern, since `touch-action` must be set *before* a touch
gesture starts to have any effect on it:

1. A `click` anywhere relevant arms a window of the **long-press duration** with
   `touch-action: none` already applied — covering the gap up to a
   possible second click.
2. If a second press (`dblclickdown`) follows within that window, whatever it's protecting
   (Y-axis pan, curve/label drag) is now confirmed underway, and the
   block stays in effect for as long as needed (until the gesture's own
   `mouseup`, or — for the Y-axis specifically — until the lock
   disengages).
3. If no second click arrives, the window expires and `touch-action`
   reverts to normal, letting the page scroll freely again.

The canvas follows the same pattern (a tap arms it, a second press keeps it to the drag's
end): a tap then a drag on the curves pans the time whatever way the finger goes — the
alias of a horizontal swipe, there for a browser that takes a swipe for its scrolling.

This is why the *standard* way to drag anything in these zones on a touch
device is **tap, then press again and drag without lifting your finger** — a
single continuous drag (or a long-press-then-drag, which still works but
isn't the primary path anymore) can't reliably block scroll this way,
since there's only one gesture-start moment to set `touch-action` on, and
you don't know yet whether it's a scroll or a chart interaction.

---


While one of these zones is in `touch-action: none`, it also stops its `touchstart` and
`touchmove` from going further up (`stopPropagation`): the gesture is the chart's alone.
`touch-action` only rules the browser's own scrolling, not what another element does in
JavaScript with the touches it gets — Home Assistant's bottom sheet (its entity dialog on
a phone) follows every touch that reaches it and closes when pulled down, a swiping card
changes page. Otherwise, a zone lets its touches go on as the canvas does.

## 6. What stays deliberately private

Every `_hec`-prefixed property or method is internal, those listed in §4 and §5
included. The card never reads or calls any of them: it reacts
to `customEvent`, `panX` and `zoomX` (§1, §2), and writes the `options.*` fields
of §1. To make a change visible right away (after changing `moveHandleVisible`,
say), it calls the stock `chart.update()`, never `_hecUpdateDragTouchOverlays`
or the like.

---

## 7. Shared UI utilities — `Chart.hecUi`

Generic, stateless helpers for floating elements and highlights, public: Chart.js's own
tooltips and drag feedback use them, and so does the card for its own menus and messages —
one implementation, where there used to be a copy on each side. Whatever they keep is
stored on the element they're given; they know nothing about the card (the area to stay in
is passed in).

| Function | Behavior |
|---|---|
| `FADE` | How long a floating element takes to fade out — the hover tooltip's, its points highlighted up to its end. |
| `pick(clientX, clientY, elements)` | The picking rule (`_hecPick`) on page elements — the card's small toolbar buttons: the index of the one picked, `-1`, or `-2` (between two). |
| `readingTime(text)` | How long a message or a tooltip stays up: 0.5 s + `Chart.defaults.global.gestures.readingWordMs` (400 ms by default) per word (`isWord`; words split on spaces and underscores). |
| `isWord(token)` | Is a piece of text a word: two letters or digits at least — not a single letter, a punctuation mark or a symbol on its own. The card counts words with it too (the graph menu's title). |
| `POINT_IN_PX`, `showIfPointShown(el)` | A tooltip shown only while the point it shows is on the screen (the part shown, `shownRect`): hidden as soon as its point leaves it, shown again once its point is `POINT_IN_PX` (10) inside it — a hysteresis, no flicker at the edge —; checked as it's placed and as the page scrolls (once a frame at most). Hidden, never closed: its place and its fade-out the same. `el._hecPoint`: the element the point is on and the point within it. |
| `shownRect()` | The part of the screen the page is shown on, in client px (`{ left, top, right, bottom }`): the viewport less the room the device keeps on its edges — a phone's status bar, its navigation bar, when the page goes under them (an app showing it edge to edge) —, as the page tells it (`--safe-area-inset-*`), else as the browser does (`env(safe-area-inset-*)`): 0 in a browser's window. Wherever something is placed against the screen's edges. |
| `clampToViewport(el, boundsEl)` | Nudges an already-positioned element back inside: left/right/top within the most restrictive of `boundsEl` and the part of the screen shown (`shownRect`), bottom within that part only; `boundsEl` null = that part only. |
| `attachFloating(el, anchorEl)` | Places `el` against `anchorEl`'s `offsetParent` (absolute), or `document.body` (fixed) when there's none, so it scrolls with its anchor; closes it by itself (`closeFloating`) when the anchor disappears or is hidden. An anchor out of the page (another view): `el` closed at once, never hung on the page's body. → whether `el` is attached. |
| `armAutoFade(el, duration)` | (Re)shows `el`, fading in, then fades it out after `duration` and closes it. |
| `startFade(el, duration)` | Fades `el` out after `duration` (`endFloating` then), then closes it. |
| `closeFloating(el)` | Removes `el` and its observer (`endFloating`), then calls `el._hecOnGone` once, if its owner set one, for what stays up to the end of the fade-out: the hover tooltip's highlighted points. |
| `endFloating(el)` | The one end of a floating element, whatever ends it — its fade-out, or closed at once (its anchor gone, a menu): calls `el._hecOnEnd` once, if its owner set one, for what must go with it. The hover tooltip's owner, its chart, ends the hover there: a redraw doesn't show the tooltip again. |
| `showMessage(text, clientX, clientY, align, anchorEl, boundsEl)` | A short message near a point (refused drop, entity already added): one element per document or shadow root, reused; `align` `'left'` (default), `'center'` or `'right'`; `clientX` null: centered over `anchorEl` (a graph's canvas — the card never measures it). |
| `background(el, alpha)`, `BOX_OPACITY` | The background a graph is drawn on (`el`: an element in it) as `rgba(…, alpha)` (default 1): the first ancestor's background that isn't see-through, out of shadow roots too (the card's), else dark grey under a light text, else white — a canvas can't use the theme's CSS variables. The color of every box drawn over a graph (the Y labels inside the plot, the controls, a text shown in full), `BOX_OPACITY` (0.8) opaque. |
| `opaqueBackground(el)` | What `el`'s background looks like, opaque: its own color (see-through, as the toolbars') over the background it's drawn on (`background`), as `rgb(…)` — the card's magnifiers' outline. |
| `reveal(r, sticky, anchorEl, boundsEl)`, `closeReveal(anchorEl, sticky)` | A text shown in full over where it's shortened or hidden: `r` `{ text, left, right, top, bottom (client), align: 'left' \| 'right', font }` — its text from the same edge, in its font, in a box of the graph's background 80 % opaque (`background`); `sticky`: kept until `closeReveal`, else faded out after its reading time. One element per document or shadow root. |
| `Chart.hecWrapLabel(ctx, label, availW)` | A scale's label too wide, on two lines (at a word, else at a character) — what a scale draws, and what tells a row name is cut (a line still too wide). |
| `Chart.hecTickLines(ys, ctx, label)` | A Y axis' label as drawn, an array when on several lines: a number (`ticks.hecGroupSeparator`), cut between its thousands; another, `hecWrapLabel`. `Chart.hecTickLinesMax(ys, ticks)`: the lines its ticks take at most — the linear scale's `getTickLimit(lines)`. |
| `penHover(el, e, end)`, `PEN_HOVER_TIMEOUT` | A pen above the screen hovers only while it sends moves — one gone out of range may send no `pointerleave`. Called with each move over `el` (a pointer event): a pen with no button, `end()` if no other move comes within `PEN_HOVER_TIMEOUT` (0.5 s); anything else, or `e` null (the hover ended otherwise), cancels it. A hovering pen is never still (the hand trembles): still for that long, it has stopped hovering (or gone out of range). Used by a chart's hover (`_hecHoverLeft`, the same end as a genuine `mouseout`; its next move hovers again) and by `hover`. |
| `clicks(el, single, double)` | `el`'s clicks, as a graph's (`singleclick`, `dblclick`): `single(e)` for a click confirmed single — the pointer's long-press duration passed since it without a second one —, `double(e)` for a second click within it. |
| `ofActedPress(e)` | Is event `e` the own of the press whose long press just acted (still held, or released less than 0.1 s before)? The browser's `contextmenu`, the focus it moves with it: neither a new gesture, nor a menu left. |
| `longPress(el, onLong)` | `el`'s long press, as a graph's `longpress`: `onLong()` once the pointer's long-press duration passed, or on the browser's `contextmenu` (a right click, a pen's button) — never both for one press —; the click it ends in does nothing. |
| `hover(el, start, end, move)` | `el`'s hover, every pointer alike: `start()` on a sign that a pointer is over `el` — a `pointermove` over it (a pen back in range, or moving again after being still, sends moves but no new entry), or a `pointerdown` (a finger, which has no hover) —, never on its `pointerenter` alone (the browser sends one when the page moves under a pointer still or gone: a scroll); `end()` when it goes — its `pointerleave`, a `pointercancel`, or a pen still for `PEN_HOVER_TIMEOUT` (`penHover`). Each called once per hover; `move(e)` (optional) at each of its signs — every `pointermove` and `pointerdown` —, its event given (where the pointer is). Used by the values over a chart (a text shown in full), the card's magnifiers and the entity selector's preview. |
| `closeMessage(anchorEl)` | Closes the message of `anchorEl`'s document or shadow root. |
| `frameColor(how)` / `frameLook(how)` | The color, and the border's look, of what is said: `how` `true` allowed, `'notice'` allowed, to notice, `false` refused, `undefined` nothing said (the text's color) — a graph's outline, a message's frame, the entity selector's symbols and title. |
| `outline(el, valid)` / `clearOutline(el[, immediate])` | Outlines a graph's wrapper — solid primary color when valid, dashed error color otherwise (that one fades out when cleared). |

---

## 8. Hooks in the stock code (`deps/Chart.js`)

Taken out of `deps/Chart.js`, used by nothing: the bubble, doughnut, pie, polar area, radar, scatter
and horizontal bar charts, the radial scale, the arc element, the title plugin, the `Chart.Bar`… factories,
the animations (a chart is drawn at once), the tooltip drawn on the canvas, the hover modes and
the elements restyled when hovered, the points' shapes but the dot, the fills but down to the axis' base, the legend beside the chart and its box swatches, the labels rotated, `ticks.reverse`, the time axis' `distribution`, `bounds` and `ticks.source`, the code for browsers without `Math.log10`, `findIndex`…, the time labels skipped (`_autoSkip`) or counted by their width, and the functions
nothing calls (`getElementsAtEvent`…). Its colors (`Chart.helpers.color`) are one small module, only what's used of them. A chart type or a
function needed again: from the stock 2.7.1 (`deps/Chart.source.js`).

What remains changed in `deps/Chart.js` itself — each place marked with a comment
pointing to `deps/chart-hec.js` or to this file:

| Where | Change |
|---|---|
| `Controller.update` | A change of chart type releases the Y axis lock (`_hecYAxisLock`) |
| `Controller.draw` | After drawing: `_hecUpdateYAxisState`, `_hecUpdateDragTouchOverlays`, `_hecUpdateMoveHandleIcon`, `_hecUpdateHandleButtons`, `_hecUpdateLinkMarker` (the overlays follow the layout) |
| `Controller.handleEvent` | Hover hit-test limited to drawn points; a `mouseout` without movement (the browser's, during a scroll) doesn't close the tooltip; every event goes to `_hecGestureHandler`, with the timing constants (`cfg`), before the active elements are applied: a press searches nothing, the click it resolves does (`_hecTap`: the tooltip mode of `hover.activateOnContact`) |
| `Controller.construct`, `render`, `draw` | A chart's first drawing waits for the next frame: drawn by then with its data — its owner giving them in the same task, as the card does when they're in its cache —, that's its only drawing; else drawn then, empty |
| `Controller.eventHandler` | A chart destroyed while it handles an event (its owner built it again — a click on one of its buttons moving a curve) stops there: nothing more of it, nothing drawn |
| `Tooltip` | Drawn as a floating element (`_hecRenderFloatingTooltip`, §7 utilities) instead of on the canvas; only a gesture opens it, a redraw (a refresh of the data) only updates one shown (`_hecShowTooltip`); shown only while its point is on the screen (`showIfPointShown`); whatever ends it ends the hover with it (`endFloating`) |
| Platform (DOM) | Canvas `touch-action: pan-y` (§3) — `none` with `zoomSelectMode`, and from a tap to the end of a drag following it, then twice the long-press duration after the time panned so (`_hecUpdateDragTouchOverlays`); pointer and wheel listeners not passive (§5) |
| Legend | `legend.leftMargin` / `legend.rightMargin` (§1); the room of the lines it had kept while the labels stay the same (the plot not jumping as a value gets shorter): 5 minutes after it needed fewer (`Chart.hecLegendRoom`), or once released (`chart.hecReleaseLegend()`); a dataset whose colors are given per element (arrays: bars colored one by one) shows the last element's in its swatch — on a time axis, the most recent; a point style's dot 0.9 × the font size across, centred on the capitals' middle, ringed 2 px in the line's color, filled as the dataset is (`Chart.hecLegendFill`: `showMinMax` — the line's color at 30 % —, else its fill color — `hecFillColor` with `hecFillFade`, else its `backgroundColor`) |
| Linear scale | `ticks.period` labels, `ticks.hecFormat` (§1); the default formatter's decimals: a step of 0.01 read as such, not as 0.0099999 |
| Linear scale, `buildTicks` | The ticks are `Chart.hecAxisTicks(parameters, maxTicks)` (`deps/chart-hec.js`), from the axis' parameters (§1). Each side: the lowest of `ticks.dataMin` and `ticks.min` (the highest of `ticks.dataMax` and `ticks.max`); imposed as it is — even off the grid of the step — where `dataMin` is not given or is above `min` (`dataMax` not given or below `max`); else rounded out to a multiple of the step — but one it goes past by less than a pixel of the axis (`length`). A side given neither: the data's (`dataMin`). The step: `ticks.stepSize` (the card's `ystepSize`), unless its labels would overlap; else the smallest of 1, 2, 5 × 10ⁿ whose labels don't, of `ticks.hecDigits` significant digits at most (but between two imposed sides) — two labels never nearer than the axis' length over `maxTicks - 1`: a multiple of the step that near an imposed side is left out; two intervals at least when a free side is across 0 (a tick on the grid). Each tick the exact decimal of its multiple. One tick more for the axis tied to it, where it gains (`_hecOneMore`, `ticks.hecGridOf`, §1). The stock rule — the span rounded up, then the step rounded to the nearest — went past `maxTicks` or widened the axis. The step applied (`_hecStep`) is told once the layout is done (`ticks.hecTicksApplied`, §1) |
| Linear scale, `getTickLimit` (vertical) | `maxTicks` from the length the axis is drawn over: its height less the half label the layout keeps above and below it (its `fit`'s `paddingTop` / `paddingBottom`, past the boxes there), which it takes off once the ticks are made — its height over twice the font size — more when its labels take several lines (`Chart.hecTickLinesMax`) —, 11 at most |
| Time scale, `buildTicks` | An axis given a unit and a step (`time.unit`, `time.stepSize` — the card's, from its range and `timeTicks.density`): its ticks are `Chart.hecTimeTicks` (`deps/chart-hec.js`) — that step, the first of `Chart.hecTimeSteps` at least as long, unless its labels, each measured in its font (a day's, major, in the major one), with the room between two (`ticks.autoSkipPadding`), are wider than a step along the axis (as wide as it's drawn, or the chart less `time.hecStepRoom`, the narrower, §1); then the next longer one, the longest at last. The step applied (`_hecTimeStep`) is told once the layout is done (`time.hecTicksApplied`, §1); its labels fitting, none is left out when drawn |
| Scale, `fit` | A vertical axis given `hecWidth` (§1) takes that width; a horizontal axis keeps no room at its ends: the plot takes the whole width the vertical axes leave it (its labels: see `draw`) |
| Scale, `draw` | A horizontal axis' label centred on its tick that would go past the chart's edge (3 px from it) isn't drawn |
| Layout, `update` | `hecAxisRoom` (§1): on each side, the room the boxes there leave the plot made up to it — the vertical boxes on the left moved with the plot, the full-width ones (the legend) as they are —, before the horizontal axes are laid out: the time axis' step is chosen for the width it's drawn at |
| Linear and logarithmic scales, the tick parameters | Read through the scale's `_hecTickOptions()` (`deps/chart-hec.js`): its own `options.ticks`, the Y lock's range over them — a range set by the padlock, a drag or a pinch (`_hecSetYRanges`) is the chart's own state (`_hecLockRanges`), both sides imposed, never written in the axis' parameters; released, the parameters again. Its first and last labels removed when off the grid while it holds (`_hecLockedRange`) |
| Scale, `update` | The data's limits worked out once per layout (`_dataLimitsCached`, cleared by the layout for each box — a timeline's or an arrowline's kept while its size is the same), and given back as they were (`_hecDataLimits`) at each of the layout's passes: making the ticks changes `min` and `max`, so each pass — the first at half the chart's height, the last at the axis' own — makes its ticks from the data's, for its own size, never from the ticks of the pass before |
| Time scale, `generate` | Ticks in hours (`time.unit: 'hour'`, with major ticks): stepped by the clock, day by day — 00:00, then every `stepSize` hours of that day —, not by their length from the first one: a day of 23 or 25 hours (a change of daylight saving time) keeps every midnight ticked, its day labelled; an hour that doesn't exist that day skipped (midnight: the day's start); the hour that comes twice ticked twice, where a step is an hour |
| Logarithmic scale, `getPixelForValue`, `getValueForPixel` | One scale for both (`_hecLog`): the second gave a false value (divided by the axis' start instead of multiplied), also for an axis starting at 0 |
| Scale, `update` | The Y lock's range holding (`_hecLockedRange`): the first and the last labels removed only when off the grid — not a multiple of the step between the labels inside (a logarithmic axis: both removed) |
| Line controller, `updateBezierControlPoints` | `hecInterpolation` (§1): the control points are `helpers.hecControlPoints`'s (deps/chart-hec.js, the min–max band's too): another algorithm than `'monotone'` goes to `helpers.hecSplineCurve` |

