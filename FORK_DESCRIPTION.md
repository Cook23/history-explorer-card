# History Explorer Card (Cook23 fork) — what it adds

This fork started from version 1.0.54 of [SpangleLabs/history-explorer-card](https://github.com/SpangleLabs/history-explorer-card). It has been rewritten since: the same idea — explore the history of any entity, over any time range —, but nearly another product. Your YAML still works.

How to use it: [README.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README.md); every detail: [README_Full.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/hero.png" alt="The card: two temperatures, the pressure and a timeline over one day" width="924">

## At a glance

Both cards tried side by side in a real Home Assistant (2026.11):

| | 1.0.54 | This fork |
|---|---|---|
| **Opening 3 months** | nothing for 4.5 s | first curves in 0.4 s |
| **A short peak, seen over a week** | can be lost: two car charges of 17 and 14 kW drawn under 3 kW | shown |
| **°C and W on one graph** | one axis: the temperature is a flat line at 0 | two Y axes |
| **New values** | on the next load, unless turned on | live, the curves grow and slide |
| **Changing a curve** | in the YAML | in its menu, on the card |
| **Entities added from the card** | on that browser only | on all your devices |
| **Two fingers on a graph** | nothing | zoom and pan |
| **Longest time range** | 1 year | 10 years |
| **Home Assistant's history popup** | no longer replaced | replaced |
| **An entity missing when the page is loaded** | no graph at all | the other graphs shown |

## Fast

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/performance.png" alt="Opening 3 months of history: first curves 10 times sooner, longest page freeze 16 times shorter" width="800">

The same 20 graphs and 42 entities, in seconds (1.0.54 → this fork, median of 5 runs). The data: a real house's, its sensors made as talkative as unfiltered ones (power every 10 s), with Home Assistant's default 10 days of history:

| Time range | First curves | Screen complete | All graphs complete | Longest freeze |
|---|---|---|---|---|
| **1 day** | 1.1 → 0.46 | 1.1 → 0.78 | 1.1 → 3.6 | 0.45 → 0.14 |
| **1 week** | 3.4 → 0.45 | 3.4 → 1.4 | 3.4 → 1.9 | 1.6 → 0.13 |
| **3 months** | 4.5 → 0.43 | 5.9 → 1.2 | 5.9 → 2.3 | 2.1 → 0.13 |
| **1 year** | 4.6 → 0.45 | 8.1 → 1.8 | 8.1 → 6.4 | 2.2 → 0.14 |

- **What you look at first** — the graphs on the screen before the others: over 1 day, those further down the page come later than with 1.0.54
- **Smooth drags** — over a week, the longest stop during a drag: 0.07 s instead of 0.74 s
- **Less memory** — 92 MB instead of 238 MB with 3 months shown
- **Quiet sensors** — filtered, 10 times fewer values (by [Lowpass DT](https://github.com/Cook23/lowpass_dt), for example): over 1 day, both cards show the screen in 0.4 to 0.6 s, 1.0.54 slightly sooner; over 3 months, the first curves still come 10 times sooner
- **Only what the screen can show** — the history, or the 5-minute, hourly or daily statistics, chosen by the time range; what is next to it loaded ahead

📖 [Long term statistics](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#long-term-statistics) · [Data decimation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#data-decimation)

## Adding entities

- **A selector with search** — by type of data, device, then entity, each with its current value; all with the keyboard too
- **Attributes** — a thermostat's setpoint, a weather's wind or forecast…, shown like any entity
- **Display type** — line, bars, direction arrows or timeline, the most fitting one pre-selected
- **Recorded or not** — an icon says it for each entity
- **Entities not recorded** — drawn live all the same, their values kept 10 days on your device

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/adding-entities.png" alt="Adding an entity: its type, its device, the entity" width="600">

📖 [Adding entities](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#adding-entities) · [Entities not recorded](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#entities-not-recorded)

## Menus and gestures

- **A menu for each curve, each graph and the card** — a long press or a right click: display type, color, fill, points, width, Y axis, tooltip, export…
- **Nothing needs a drag** — every action of a gesture is also in a menu, *Cut* and *Paste* included
- **Mouse, finger and pen** — two fingers zoom and pan; a swipe up or down still scrolls the page
- **Elastic box** — drawn on a graph, it zooms the time, the Y axis or both
- **Precision settings** — for a less steady hand

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-curve.png" alt="A curve’s menu" width="600">

📖 [Menus](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#menus) · [Interactive navigation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#interactive-navigation) · [Gesture settings](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#gesture-settings)

## Organizing the graphs

- **Drag** — a label to reorder the curves or move one to another graph, a handle to reorder the graphs
- **Double-click** — on a label, takes the curve out into its own graph
- **Linked graphs** — moved as one block, their plots lined up
- **Bars and curves** on the same graph
- **Graphs lined up** — on a wide card, all their plots on both sides

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-label.png" alt="A curve dragged by its label to another graph" width="600">

📖 [Interactive graph management](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#interactive-graph-management) · [Linked graphs](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#linked-graphs)

## Y axis

- **Two Y axes** — two units on one graph, or a much smaller curve on its own axis, with graduations that match
- **Automatic scale** — steady: the noise of a quiet hour doesn't fill the graph, a peak nearby is taken into account
- **By hand** — dragged, zoomed, locked by its padlock
- **Bounds** — fixed or soft (`~0`), a smallest range, a logarithmic scale
- **Values easy to read** — 4 significant digits, W or kW by their size, in your number format

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/two-y-axes.png" alt="A graph with two Y axes" width="600">

📖 [Y axis scaling](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#y-axis-scaling) · [Two Y axes](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#two-y-axes) · [How a value is written](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#3-how-its-written)

## Curves and colors

- **Smart line** — a silent sensor drawn as a flat dashed line, not as a slope that never happened
- **True minimums and maximums** — in the tooltip and as a band around the curve, whatever the zoom
- **Angles** — a wind direction drawn without jumping at 0/360, its arrows as long as the wind is strong
- **Five interpolations** — the default one never goes past the values
- **Aggregation** — a point an hour, a day…: mean, median, sum, maximum…
- **Changing colors** — by thresholds, or from another entity (heat red, cool blue)
- **Automatic colors** — by what a curve measures, by what a state means; each one adjustable

📖 [Line appearance](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#line-appearance) · [Colors of curves and bars](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#colors-of-curves-and-bars) · [Aggregation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#aggregation)

## Tooltip and real time

- **Tooltip** — for the curves you choose, the nearest one or all; it follows the pointer and shows real values only, with their source
- **Cursor line** — on one graph, or on all at the same time
- **Real time** — the window follows the present; the time is your Home Assistant profile's

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tooltip.png" alt="The tooltip, at the value pointed at" width="600">

📖 [Tooltip](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#tooltip) · [The cursor line](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-cursor-line) · [The clock](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-clock)

## Kept and synced

- **Across devices** — what you add and change from the card follows your Home Assistant account
- **On this device only** — what is a comfort of viewing, such as a hidden curve
- **YAML graphs** — back to their YAML at each refresh, unless you allow the changes to be kept

📖 [What is kept, and where](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#what-is-kept-and-where)

## Export, import, reset

- **CSV** — the history, the statistics, the live values or the entities' list, of the card, a graph or a curve
- **YAML** — the card exported with your choices, a YAML file imported
- **Reset** — back to the YAML, your additions kept or not

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-export.png" alt="The Export menu" width="485">

📖 [Exporting data as CSV](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#exporting-data-as-csv) · [Exporting the configuration as YAML](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#exporting-the-configuration-as-yaml)

## In place of other cards

- **mini-graph-card** — its YAML works: change its `type`, and add `look: mini` to keep its look
- **Home Assistant's history popup** — replaced by this card, if you turn it on
- **Narrow cards** — readable from 168 px wide

📖 [mini-graph-card compatibility](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#mini-graph-card-compatibility) · [Info panel](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#info-panel--replacing-the-ha-more-info-popup)

## Options

- **At every level** — the card, `entityOptions`, a graph or an entity: the most precise one wins
- **By pattern** — `entityOptions` for `sensor.*_power`
- **An error in the YAML** — said in the console, without breaking the card

📖 [The same options at every level](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-same-options-at-every-level)
