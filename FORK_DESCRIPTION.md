# History Explorer Card (Cook23 fork) — feature overview

## Adding and organizing entities

Entities can be added through a searchable selector — by type of data, then device, then entity, each with its current value (its id in a tooltip) —, or defined statically in YAML — the two can be freely combined on the same card. Wildcard patterns (`sensor.*power*`) add every matching entity at once, sorted alphabetically. A symbol before each entity says whether it would be a new curve (⊕) or a second one of an entity already shown (⊜), before anything is added. An entity can also be shown through its attributes (a thermostat's measured temperature, its setpoint…): `attribute:` in the YAML, or a submenu of the selector listing the entity's value then its attributes. A graph's menu adds an entity to that graph (*Add ▸*).

Every entity added goes through its display types — line (smart, curve, straight or stepped), bar, direction arrows, or timeline — with the most fitting type pre-selected, so the display can be checked before anything is added; they open even when the entity can only be shown as a timeline. The curve's menu changes them at any time afterward, with its look, its interpolation and its behavior.

With `combineSameUnits`, entities added from the UI with compatible units (including SI-prefixed ones like W/kW) combine onto the same graph automatically. A graph defined in YAML always shows all its entities together, whatever their units — and it can mix bars and curves: the curves are drawn over the bars, never stacked, and keep their own line mode. A graph mixing two groups of units (a power and a temperature, energy bars and a power curve) gets two Y axes, left and right, each with its own scale — `yAxis` puts an entity on the side of your choice, or gives a much smaller curve its own axis. Graphs can be linked into a block, their plots lined up, from the YAML (`group:`) or from the card.

## Interactive editing directly on the graphs

A click on a curve's or an entity's name shows or hides it; on its value, opens the entity's dialog. A double-click on its label takes it out of its graph into its own, *linked* to it — a chain icon joins the two graphs, they move as one block; a click on the chain (or dragging the label back) merges them again, a double-click unlinks them. Changing a curve's display type works the same way: a curve that can't share its graph moves to a linked graph, and comes back when its type is changed back. A long-press or a right click on a legend or timeline/arrowline label opens the curve menu for that entity, in submenus — *Display*, *Appearance*, *Interpolation*, *Behavior* (*Separate*, *Merge back*, *Cut*, *Delete*…), *Export* — so that every action of a gesture is also in a menu. A long-press or a right click on a graph's handle opens the graph's own menu — an entity added, the same submenus for all its curves, cut, delete, reset — and *Cut*, of a graph or of a curve, shows on every graph's handle where it can be pasted: nothing needs a drag. Curve and entity labels can be dragged to reorder them within a graph, or dragged onto a different graph to move them there (any line or bar graph accepts a curve, whatever its unit, YAML graphs included — a second group of units gets its own Y axis; only the display type can refuse a drop, with visual feedback showing whether it is allowed; a drop is saved only when both graphs are), and whole graphs can be dragged by a handle to reorder them on the card. The Y axis can be dragged by its labels to pan it — each axis on its own when a graph has two — and zoomed with Shift + wheel or a pinch, with a padlock click to lock the range to its current view. Shift + drag moves the time and the Y axis together, and holding Alt shows every sample of the curves.

## Touch, pen and mouse

On a phone or a tablet, a swipe up or down on a graph scrolls the page, a swipe left or right moves the time; to drag a label, a graph or the Y axis, tap it, then press it again right away and drag. Two fingers zoom and pan the time and the Y axis.

The tooltip opens on a click or a tap near a curve, for that curve — several can show theirs —, then follows the pointer from value to value; on a large screen, hovering a value is enough. Its behavior (the curves selected, the value nearest, both, every curve) is set by screen size, in the YAML or a menu. A long-press near a curve shows or hides its points. A label, a button or a curve is picked when touched just beside it, never about halfway between two. How long a long-press lasts and how precise a pointer is (how far it moves before it drags, how near a target it must be) can be set, for a mouse or a pen and for a finger — for a less steady hand. A pen's tip works as a finger, and the tooltip follows the pen held above the screen, in the browsers that report it; *Tests (beta) ▸ Pen events*, in the options menu, shows what a browser or app reports of a pen, to send as a report.

## Line appearance and statistics

Curves can be drawn between their values by five interpolation algorithms — `monotone` (the default), `steffen`, `makima`, `catmullrom` or `bspline` (mini-graph-card's) — set with the `interpolation` option or from the curve menu.

The *smart* line mode draws a curve while a sensor reports at its usual rhythm, and a flat dashed line — the last known value held — over each silence, instead of a long spline or diagonal suggesting a gradual change that never happened (the silence detection of the [lowpass_dt](https://github.com/Cook23/lowpass_dt) integration).

Angles — a wind direction, for example — are drawn without jumping across the whole graph at each crossing of 0/360: they're drawn as a continuous curve around their average direction, while the tooltip and the Y axis keep showing the real values. Automatic for entities in `°` or with state class `measurement_angle`, adjustable per entity with `circular` (another period, `2pi`, or off).

A curve's or bar's `color` can also come from another entity — a sensor or template holding a color — or from thresholds on its own value or on another entity's value or states (`{ entity: sensor.heat_pump_mode, heat: red, cool: blue }`): the curve then changes color along its history, point by point. Its fill — none, fading out, light or solid — and the length of direction arrows (a wind's direction, its arrows as long as the wind is fast) are read the same ways. All three can be chosen from the curve menu too, *Appearance ▸ Color*, *Fill* or *Length ▸ Entity*: an entity or one of its attributes, searched as in the entity selector, then its value as it is or thresholds on it.

Line graphs also support a shaded min/max statistical band (drawn from either long-term statistics or full history), sample dots at each measurement (none, the hovered one, all), and custom dash patterns (including a full custom Canvas dash array, not just the built-in named styles). Display options — color, fill, line width, dash style, and more — can be set per entity, or targeted at a whole family of sensors at once with `entityOptions` — by device class or domain, or, in its list form, by a glob/wildcard pattern (e.g. `match: "sensor.*_power"`). Timeline graphs come with a broad set of sensible default state colors across most Home Assistant domains (green for active/good, red for stopped/armed/locked, amber for transitional, grey for unknown), customizable per state via `stateColors`.

## Persistence and multi-device sync

Entities added from the card — and every interactive change made to them: their order, grouping, display type, look, interpolation and bar interval — are remembered automatically and synced across every device signed into the same Home Assistant account, via HA's own user storage; what is only a comfort of viewing (a curve hidden, its points, its tooltip) stays on the device. Whatever the source — the YAML, this device, or another one — the last change made wins: editing the YAML applies it, and a change made on one device reaches the others. For entities defined in YAML, persistence can be enabled or disabled per field, so a dashboard can either always reset to its YAML defaults or remember specific user adjustments, as needed.

## Export and import

The history, the statistics and the entities' list are exported as CSV — the card's, a graph's or a curve's —, and the configuration as YAML, with the choices made in the menus; a YAML file's graphs can be added to the card. *Reset* brings back the YAML's configuration, the additions made from the card kept or not.

## Replacing mini-graph-card

A [mini-graph-card](https://github.com/kalkih/mini-graph-card)'s YAML is read as is: its `type` changed to `custom:history-explorer-card` and `look: mini` added, its look is kept, with this card's pan, zoom and menus.

## Replacing Home Assistant's own history popup

The card can stand in for Home Assistant's native "more info" history graph entirely — every entity's popup gets the same pan/zoom/type-menu capability as the main card. Loaded as a frontend module, it works on every page of Home Assistant (Settings, History…), not only once a dashboard has been shown. A YAML option sets this enabled by default across the dashboard, rather than requiring it to be toggled by hand for each card.

## Configuration flexibility

Every display option can be set on an individual entity, as a default for an entire graph, in `entityOptions`, or once for the whole card, the most specific value always winning — and every spelling an option has is accepted at every level. Entity filtering (`filterEntities`, `excludeFilterEntities`, and per-entity `exclude`) accepts a plain string, a list of strings, or a more explicit object form, whichever is more convenient for a given case.

Malformed YAML — an incorrectly-shaped `exclude:`, for instance — is logged to the console and skipped for just that one entry, rather than breaking the whole card.
