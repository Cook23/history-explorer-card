[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-orange.svg?style=for-the-badge)](https://www.home-assistant.io/integrations/marketplace/)
[![GitHub release](https://img.shields.io/github/v/release/Cook23/history-explorer-card?style=for-the-badge)](https://github.com/Cook23/history-explorer-card/releases)
[![GitHub stars](https://img.shields.io/github/stars/Cook23/history-explorer-card?style=for-the-badge)](https://github.com/Cook23/history-explorer-card/stargazers)

<a href="https://buymeacoffee.com/thierry_couquillou" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="50"></a>

# History explorer card

> **A custom history card for Home Assistant — fork of [SpangleLabs/history-explorer-card](https://github.com/SpangleLabs/history-explorer-card).**
> 📖 [README_Full.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md) — the complete documentation · What this fork adds: [FORK_DESCRIPTION.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/FORK_DESCRIPTION.md) 🇬🇧 / [FORK_DESCRIPTION_FR.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/FORK_DESCRIPTION_FR.md) 🇫🇷

---

> [!NOTE]
> **Performance** — a 0.5 s delay after a click is normal, to tell apart click, long click and double click. Any other lag, or something out of date shown? Please open an [issue](https://github.com/Cook23/history-explorer-card/issues).
>
> **A sensor that talks too much?** [Lowpass DT](https://github.com/Cook23/lowpass_dt), by the same author, filters it and keeps only what is significant: smoother curves, a lighter recorder, faster graphs.

*Developed with Claude Code.*

---

## Overview

A highly interactive history card for Home Assistant. Pan, zoom, and explore the history of the entities across any time range, with full support for line charts, bar charts, timelines and compass arrow graphs.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/hero.png" alt="The card: two temperatures, the pressure and a timeline over one day" width="924">

---

## 📋 Version highlights

- **v1.3.8** — Graphs lined up on wide cards, grey for what is off. Don't like it? `alignment: none`, `stateColors`.
- **v1.3.6** — Live curves even for the entities Home Assistant doesn't record ([Entities not recorded](#entities-not-recorded)).
- **v1.3.4** — Improved automatic Y axis. Don't like it? Feel free to tune it with `yScaleSteadiness`.
- **v1.3.2** — Timeline names above their rows. Don't like it? `yLabels: outside`.
- **v1.3.0** — Stabilization and code clean-up.
- **v1.2.0** — Complete rewrite: cleaner code, new performance and features.

📖 [CHANGELOG.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/CHANGELOG.md)

---

## Table of contents

- [Install](#install)
  - [Marketplace (recommended)](#marketplace-recommended)
  - [Manual install](#manual-install)
  - [Load at startup](#load-at-startup)
- [Quick configuration](#quick-configuration)
  - [YAML graphs](#yaml-graphs)
  - [YAML export](#yaml-export)
  - [Info panel](#info-panel)
  - [Running as a sidebar panel](#running-as-a-sidebar-panel)
- [Usage](#usage)
  - [Adding entities](#adding-entities)
  - [Navigation](#navigation)
  - [Tooltip](#tooltip)
  - [Managing graphs](#managing-graphs)
  - [Labels and values](#labels-and-values)
  - [Y axis](#y-axis)
  - [Menus](#menus)
  - [CSV export](#csv-export)
- [Detailed configuration](#detailed-configuration)
  - [Graph types](#graph-types)
    - [Lines](#lines)
    - [Bars](#bars)
    - [Timelines](#timelines)
    - [Compass arrows](#compass-arrows)
  - [Colors](#colors)
  - [Values over a graph, look: mini](#values-over-a-graph-look-mini)
  - [Time range](#time-range)
  - [Data sources](#data-sources)
    - [Long term statistics](#long-term-statistics)
    - [Entities not recorded](#entities-not-recorded)
  - [UI configuration](#ui-configuration)
  - [Persistence](#persistence)
- [Options](#options)
  - [Options for all your cards](#options-for-all-your-cards)
  - [Options of a card and its content](#options-of-a-card-and-its-content)
  - [Item and entity options](#item-and-entity-options)
  - [Curve and graph options](#curve-and-graph-options)
  - [Color options](#color-options)
  - [Value and header options](#value-and-header-options)
  - [Y axis options](#y-axis-options)
  - [Tooltip options](#tooltip-options)
  - [Data options](#data-options)
  - [Card options](#card-options)
  - [CSV export options](#csv-export-options)

---

## Install

### Marketplace (recommended)

1. *Settings › Marketplace*; the first time, accept its warning
2. **Add from link** (top right): `https://github.com/Cook23/history-explorer-card`. The first time, Home Assistant asks to connect GitHub
3. Select *history-explorer-card* in the list, then **Install**
4. Reload the page in the browser; in the Home Assistant app: *Settings › Companion app ›* *Troubleshooting › Reset frontend cache* (Android) or *Debugging › Clear web view cache* (iOS)
5. Edit a dashboard, **+ Add card**, search *History Explorer Card*

Before Home Assistant 2026.11, the Marketplace is HACS: *HACS › ⋮ › Custom repositories*, the same link, type *Dashboard*.

### Manual install

1. Copy `history-explorer-card.js` (from the [releases](https://github.com/Cook23/history-explorer-card/releases)) into the `config/www` folder
2. *Settings › Dashboards › ⋮ › Resources › Add resource*: **URL** `/local/history-explorer-card.js`, **Resource type** *JavaScript module*, then **Create**
3. Reload the page and add the card, as above (steps 4 and 5)

### Load at startup

Installed as above, the card is only loaded once a dashboard is opened. This line loads it as soon as Home Assistant opens: the [info panel](#info-panel) and the curves of the [entities not recorded](#entities-not-recorded) then work from any page.

```yaml
# configuration.yaml
frontend:
  extra_module_url:
    - /local/community/history-explorer-card/history-explorer-card.js
```

Then restart Home Assistant. Nothing to change at each update: the new version is there the second time Home Assistant is opened.

📖 [Install](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#install)

---

## Quick configuration

### YAML graphs

`type: custom:history-explorer-card` alone is enough: every entity is then added from the card. The rest of the YAML sets the card's options and, under `graphs:`, the entities shown when the dashboard opens:

```yaml
type: custom:history-explorer-card
defaultTimeRange: 24h                    # the card's options
entityOptions:                           # options by entity: added from the card or listed below
  - match: sensor.*_power
    lineMode: stepped
graphs:                                  # the entities shown when the card opens
  - type: line                           # an item: entities drawn together
    title: Temperatures
    ymin: -10                            # the item's options
    entities:
      - entity: sensor.outside_temperature
        color: '#3e95cd'                 # the entity's options
      - entity: climate.salon
        attribute: current_temperature   # an attribute; forecast.0.temperature: a sub-attribute
  - group:                               # a group: items linked into one block
      - type: line
        entities:
          - entity: sensor.heating_power
      - type: arrowline
        entities:
          - entity: sensor.sun_azimuth
    height: 120                          # the group's options, for its items
  - type: timeline
    title: Doors and motion
    entities:
      - entity: binary_sensor.door_barn
        name: Barn door
      - entity: binary_sensor.pir_*      # a wildcard
```

- **The card** — its options apply to everything in it; `entityOptions`, to the entities it matches, by id or pattern, whether added from the card or listed in `graphs:`.
- **`graphs:`** — a list, each element an item or a `group:`. An item: entities drawn together, with its `type`, `title`, options and `entities`. A `group:`: items linked into one block, their plots lined up, its options beside it.
- **An option** — the most precise level wins: the entity, its item, its `group:`, `entityOptions`, the card.
- **What is drawn** — an item is one graph, or several linked ones when its entities' types can't share one (a timeline or arrows apart from lines and bars); the entities added from the card come after.

An attribute that is a number is shown as a curve, in the unit Home Assistant shows it in (`unit:` to set it), from the history only (Home Assistant keeps no statistics of attributes); anything else as a timeline.

📖 [YAML configuration](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#yaml-configuration-for-preconfigured-graphs) · [Attributes](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#attributes)

### YAML export

*Export ▸ YAML ▸* (the options menu ▾, a graph's or a curve's menu) copies the settings of the card, the graph (an item of `graphs:`) or the curve to the clipboard and to a file, the menus' choices included:
- *Simplified* — what differs from the defaults;
- *Complete* — everything that applies.

**In Home Assistant's card editor** — set the card up in the preview with its menus, export it from the options menu, and paste it in place of the editor's YAML.

**Import YAML** — *Export ▸* of the options menu: the graphs of a YAML file added after the card's, the card's own YAML saved to a file first.

📖 [Exporting the configuration as YAML](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#exporting-the-configuration-as-yaml)

### Info panel

The card can replace the history graph of Home Assistant's more info popup: the switch *Global ▸ Enhanced native history* of the options menu, or `defaultInfoPanel: true`. It works once a dashboard was opened; from any page, with the card loaded [at startup](#load-at-startup).

Its cog opens the curve menu; an icon says whether Home Assistant records the entity (a database) or not (a curve on its axes).

📖 [Info panel](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#info-panel--replacing-the-ha-more-info-popup)

### Running as a sidebar panel

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/sidebar-panel.png" alt="The card as a panel in the sidebar" width="652">

The card on a page of its own, in Home Assistant's sidebar:

- **Dashboard** — *Settings › Dashboards › Add dashboard › New dashboard from scratch*: a title and an icon, **Add to sidebar** on, then **Create**.
- **View** — open it, **Edit dashboard**, then edit its view (✏ beside its name): **Layout**: *Panel (single card)*, then **Save**. A view already holding sections keeps its layout: add a view (**+**) with that one instead.
- **Card** — **+ Add card**: *History Explorer Card*; it takes the whole page.

📖 [Running as a panel in the sidebar](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#running-as-a-panel-in-the-sidebar)

---

## Usage

https://github.com/user-attachments/assets/ccc401af-be63-4838-b540-0079e92ca915

### Adding entities

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/adding-entities.png" alt="Adding an entity: its type, its device, the entity" width="924">

- **1** — type a name or an id in the entity selector (`*` as a wildcard: `*door*`, `sensor.*`).
- **2** — choose its type of data, its device, then the entity (Enter opens the line highlighted); for an entity with attributes, its value or one of its attributes — in blue a new curve, in orange a second one.
- **3** — its display types open, the best one in bold: pick one to add the curve.

Before each entity, its source: a database, Home Assistant records it (its `recorder:` option decides); a curve on its axes, it doesn't (see [Entities not recorded](#entities-not-recorded)). The button on the left of the field lists the recorded ones only, or all.

```yaml
recordedEntitiesOnly: true          # only the entities recorded in the database
filterEntities: 'sensor.*energy*'   # or a list; excludeFilterEntities removes matches again
```

📖 [Adding entities](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#adding-entities)

### Navigation

- **Pan and zoom** — drag left or right to pan. Zoom with the magnifiers − and +, Ctrl + the wheel, or a box drawn on the graph (drag up or down with a mouse, or turn the magnifying glass on). A long press on the glass chooses what its box zooms — the time, the Y axis or both; a double-click on the range gets the default range back.
- **Date and real time** — `<` `>` move the window; a click on the date opens a calendar, a double-click goes back to the present. A window reaching the present follows it: the curves grow and slide, by themselves, every 2 s at most (`refresh`: at a fixed rate, or not — see [Auto refresh](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#auto-refresh)). The times are in the time zone of your Home Assistant profile: the device's, or the house's (see [The clock](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-clock)).
- **Tooltip and points** — click near a curve to put it in the tooltip: it follows the pointer from value to value. Hover a curve to see its nearest point; a long press (or a right click) shows or hides all its points; **Alt** shows every curve's.
- **Touch screen and pen** — a swipe up or down scrolls the page; a swipe left or right pans, as a tap then a drag does, then drags for a second after it; two fingers zoom (horizontally the time, vertically the Y axis) and pan. To drag a label, the ⠿ handle or the Y axis labels: tap, then press again right away and drag. A pen's tip works as a finger, its button (where the browser passes it on) as a right click.

📖 [Interactive navigation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#interactive-navigation)

### Tooltip

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tooltip.png" alt="A click on a curve: the tooltip, at the value pointed at" width="912">

- **Behavior** — `selected`: the curves clicked; `nearest`: the value pointed at; `mixed`: both; `all`: every curve's value at that time.
- **Set by** — the screen's width (`tooltip.largeScreen`, `tooltip.smallScreen`), the card's (`tooltip.largeChart`, `tooltip.smallChart`), or *Behavior ▸ Tooltip ▸*.
- **Size** — `tooltip.size`: `full`, `compact`, `slim` or `auto`.

📖 [Tooltip](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#tooltip)

### Managing graphs

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-label.png" alt="A curve's label dragged onto another graph" width="910">

- **Click** — on a curve's name, hides or shows it; on its value, opens the entity's dialog; on the chain icon 🔗 of linked graphs, merges them back.
- **Double-click** — on a label, takes the curve out into its own graph, linked; on the chain icon, unlinks the graphs; on the ⠿ handle, takes the graph out of its group.
- **Drag** — a label reorders the curves, or moves the curve onto another graph; the ⠿ handle reorders the graphs, or links one to another.
- **Cut and paste** — *Cut* in a menu, then 📋 (into a graph) or ↓ / ↑ (a graph below or above) on the ⠿ zones.
- **Delete** — the × at a graph's top right, for a graph added from the card: a first click turns it red, a second one deletes the graph; a curve, *Behavior ▸ Delete* in its menu.
- **Linked graphs** — a block shown as one object, a chain icon 🔗 between its graphs, their plots lined up; in the YAML, `group:` in `graphs:`.

```yaml
combineSameUnits: true   # entities with compatible units (W and kW) added to the same graph
```

📖 [Interactive graph management](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#interactive-graph-management) · [Linked graphs](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#linked-graphs)

### Labels and values

- **Names** — the entity's own name, the device's or both (`nameMode`); a name cut short is shown in full on a hover or a click.
- **Values** — written for a person: 4 significant digits, W or kW by their size, in the user's number format; `rounding` sets the decimals.
- **Legend** — over the graph, in a column on its left (`legendPosition: left`), or none (`legendVisible: false`).

📖 [Legend / entity labels](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#legend--entity-labels)

### Y axis

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/y-lock.png" alt="The Y axis padlock" width="532">

- **Automatic** — the Y axis scales itself (padlock open, green); the padlock locks it (red). `yScaleSteadiness`: at 0, nothing outside the window shown counts; at 100, what is around it is taken into account as much as possible, intelligently.
- **Pan and zoom** — drag its labels to pan it; hold **Shift** to drag and zoom it on the graph.
- **Two axes** — a second group of units goes on the right (`yAxis: auto-unit`, the default); `auto-scale`, a curve ten times higher on its own axis; `auto`, either; *Behavior ▸ Y axis* moves a curve to the other axis. The left axis leads: the right one's graduations and its 0 follow it, so swapping the curves' sides changes how they are drawn.

```yaml
graphs:
  - type: line
    options:
      ymin: ~0       # ~: soft, lower where the values go lower
      ymax: 100
      ylock: true    # no pan nor zoom of the Y axis
```

📖 [Y axis scaling](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#y-axis-scaling)

### Menus

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-curve.png" alt="A curve's menu, Appearance open" width="918">

- **A curve's menu** — a long press (or a right click) on its label: *Display ▸* (its type), *Appearance ▸* (color, points, min/max band, fill, width, line style; an arrow's length), *Interpolation ▸*, *Behavior ▸* (tooltip, Y axis and its lock, separate — linked or not —, merge back, cut, delete), *Info* (its entity's dialog), *Export ▸* (its CSV, its YAML).
- **A graph's menu** — a long press on its ⠿ zone: *Add ▸* (an entity added to that graph), the same for all its curves (*Export ▸* theirs), *Appearance ▸ Alignment ▸* (*Auto*, *None*, *Left*, *Justified*: its plot lined up with the other graphs') and *SI multiples ▸*, *Behavior ▸* also *Cursor ▸* (the cursor line), *Link to* / *Unlink from the graph above*, *Take out of the group*, and *Cut* / *Delete* the graph; *Reset ▸*, for its group.
- **The options menu** — the ▾ button beside the entity selector: the same for every curve of the card, *Export ▸* (CSV, YAML, the import of a YAML), *Reset ▸* (keep my additions, the initial configuration: confirmed, the card's YAML saved to a file first), *Global ▸* (the info panel's switch, the gesture settings), *Tests (beta) ▸* (diagnostics: pen events, performance).

A choice made in a menu applies to every curve it concerns: the last one made wins, whatever its level.

The gesture settings (long-press duration, pointer precision, for a mouse or a pen and for a finger; the reading time of a word of a tooltip or a message) apply to every card, on every device:

```yaml
gestures:
  longPress: 500        # ms, mouse and pen
  longPressTouch: 500   # ms, finger
  precision: 8          # px, mouse and pen
  precisionTouch: 12    # px, finger
  readingTimePerWord: 400   # ms per word of a tooltip or a message
```

📖 [Menus](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#menus) · [Gesture settings](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#gesture-settings)

### CSV export

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-export.png" alt="The options menu, Export open" width="485">

*Export ▸ History* or *Statistics ▸* (the options menu ▾, a graph's or a curve's menu) exports the values of the window shown as a CSV file — of the card's, the graph's or the curve's entities; *Live* every value kept on this device of the [entities not recorded](#entities-not-recorded); *Entities list* their list (device, name, id, integration, classes, unit, state, type), *All entities list* every entity the selector lists. *Statistics* exports all those Home Assistant has, drawn by the card or not:

```yaml
csv:
  separator: ';'
  timeFormat: 'DD/MM/YYYY HH:mm:ss'
  statisticsPeriod: hour
  exportAttributes: true
  numberLocale: 'en-US'
```

📖 [Exporting data as CSV](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#exporting-data-as-csv)

---

## Detailed configuration

### Graph types

#### Lines

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/line-modes.png" alt="The same values in the four line modes" width="1287">

- `lineMode` — `smart` (the default from the UI: a curve, and a flat dashed line over the silences of a sensor, dotted to the value that ends them), `curves` (the default in YAML), `lines`, `stepped`.
- `interpolation` — in `curves` and `smart`: `monotone` (the default, never overshoots), `steffen`, `makima`, `catmullrom` (the smoothest through the values), `bspline` (mini-graph-card's).
- `dashMode` — `solid`, `points`, `shortlines`, `longlines`, `pointline` or a pattern `[10, 4]`; `lineWidth`, the line's width.
- `showMinMax` — a band between the minimum and the maximum around the curve (`all`); `max` or `min`, only its half above or below the curve.
- `circular` — angles (unit `°`) drawn without a jump at 0/360.
- `showUnavailable` — gaps where the entity was unavailable; `showMissingState`, where a text state isn't in its `stateMap`.

📖 [Line appearance](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#line-appearance)

#### Bars

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/bars-interval.png" alt="Rain by the hour and by 10 minutes, each graph with its interval" width="772">

Energy, gas or water that adds up is shown as bars, by *10 min*, *30 min*, *Hour*, *Day*, *Week* or *Month* (the interval selector on the graph), or *Raw*. A bar graph can hold curves too.

```yaml
entityOptions:
  sensor.rain_amount:
    type: bar
    interval: 10m
```

📖 [Bar graphs](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#bar-graphs-for-total-increasing-entities)

#### Timelines

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/timeline.png" alt="A timeline: motion, a lock, a person" width="652">

A state that isn't a number is shown as a timeline, each state named as Home Assistant names it, in its own color ([the table of colors](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#customizing-state-colors)):

```yaml
stateTextMode: auto    # the states' names for their device class (default); raw; hide
stateColors:           # by entity, device class, domain or state
  door.on: blue
  binary_sensor.off: purple
  off: '#ff0000'
```

States too short to be seen are merged into one *multiple* block: zoom in, and they appear.

📖 [Timeline graphs](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#timeline-graphs)

#### Compass arrows

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/compass.png" alt="Wind gusts and the wind direction as compass arrows" width="712">

An angle — a wind's direction — is shown as arrows, their length from another entity's value — the wind's speed:

```yaml
entityOptions:
  sensor.wind_bearing:
    type: arrowline
    arrowLength: sensor.wind_speed   # each arrow as long as the wind is fast (0 to 100: a part of the whole length)
    arrowMax: ~50                    # the whole length: 50 at least (a number alone: fixed)
```

In an arrow's menu, *Appearance ▸ Length ▸ Entity ▸*: an entity or attribute, then *Value* or *Thresholds ▸*, as for the color.

`showMinMax` shows how far the direction turned around each arrow: a light sector on each side.

📖 [Compass arrow graphs](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#compass-arrow-graphs)

### Colors

Without a color set, a curve takes the color of what it measures (its device class, else its unit — [the table of colors](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#colors-of-curves-and-bars)), the next ones of its class in a group of linked graphs each a color clearly told apart; *Color ▸ Automatic* gives it back.

`color` takes a color, thresholds on the value or on another entity's or attribute's value, or an entity holding the color. `fill` takes the same forms, plus `false` (none), `fade`, `light` (`true`) and `solid`:

```yaml
graphs:
  - type: line
    entities:
      - entity: sensor.heat_pump_power
        color:
          entity: sensor.heat_pump_mode   # without it: thresholds on the value (0: blue, 1.5: red…)
          heat: red
          cool: blue
          default: grey
```

In a curve's menu, *Appearance ▸ Color ▸* or *Fill ▸* *▸ Entity ▸*: an entity or one of its attributes, searched as in the entity selector, then *Value* (it holds the color or fill) or *Thresholds ▸* (on its value; the curve's own entity: on the curve's value).

📖 [Colors of curves and bars](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#colors-of-curves-and-bars)

### Values over a graph, look: mini

- `showState` — each curve's current value, over its graph.
- `showStats` — its minimum, average and maximum over the window shown.
- `look: mini` — the look of mini-graph-card at once; the time can still be panned and zoomed, and any option set on the card wins.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/narrow-and-mini-dark.png">
  <img width="776" alt="A card 168 px wide; look: mini, 374 and 168 px wide" src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/narrow-and-mini.png">
</picture>

*Left: a card 168 px wide. Middle and right: `look: mini`, 374 and 168 px wide.*

**Replacing a mini-graph-card** — change its `type` to `custom:history-explorer-card` and add `look: mini`, its other lines kept — its options are read as the card's own.

📖 [Values over a graph](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#values-over-a-graph-a-compact-look) · [mini-graph-card compatibility](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#mini-graph-card-compatibility)

### Time range

The time range shown when the card opens, where its window ends, and what the magnifying glass zooms:

```yaml
defaultTimeRange: 4h     # 24h by default; m, h, d, w, o (months), y — 10 years at most
realTimeStep: 1D         # the end: the current day, until midnight (uppercase: snapped); 1h: an hour after now
defaultMagnifierMode: x  # what the magnifying glass's box zooms: x the time, y the Y axis, xy both (default)
```

📖 [Default view and time ranges](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#default-view-and-time-ranges)

### Data sources

#### Long term statistics

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/long-term-stats.png" alt="Statistics where the history is gone, the history where it is kept" width="1012">

The card loads what the screen can show — the daily, hourly or 5-minute statistics, or the history, by how long a column of pixels lasts —, so a graph reaches beyond the history's retention and panning and zooming stay smooth.

```yaml
statistics:
  enabled: true    # default
  period: hour     # 5minute, hour, day, week, month
```

**Aggregation** — a point an hour, a day or as chosen, instead of one per column of pixels (`groupBy`, `pointsPerHour`): its mean, median, minimum, maximum, sum… (`aggregateFunc`).

📖 [Long term statistics](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#long-term-statistics) · [Aggregation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#aggregation)

#### Entities not recorded

An entity Home Assistant doesn't record has no history, but the card draws it live: once it's on a card, its values are kept on this device, for 10 days, as long as Home Assistant is open in the browser or the app — on any of its pages, a card shown or not. The values missed while it's closed, or the device asleep, leave a hole in the curve.

**What for** — see raw values for a while without touching the recorder nor filling its database: for example, record only what [Lowpass DT](https://github.com/Cook23/lowpass_dt) filtered, and show the raw sensor beside it when needed.

It starts once a dashboard was opened; as soon as Home Assistant opens, with the card loaded [at startup](#load-at-startup).

📖 [Entities not recorded](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#entities-not-recorded)

### UI configuration

The card's look and layout — its header, its colors, its toolbars, its sizes, its cursor line, its time ticks:

```yaml
header: 'My history'   # ' ': none, its room kept; hide: none at all
uimode: dark           # force dark or light mode
cardName: my-card      # required with several cards on the same dashboard
uiColors:
  gridLines: '#ff000040'
uiLayout:
  toolbar: top         # top, bottom, both, hide
cursor:
  mode: all            # the vertical line following the pointer: auto, all, hide
timeTicks:
  density: high        # auto (default), low, medium, high, higher, highest
```

**Three formats** — the graphs are laid out by the room there is: normal, small (a window under 640 px: the Y axes' units above them, the plots wider), very small (a card under 300 px). The margins, small, grow on a card wider than 560 px.

**A narrow card** — under 300 px wide, it stays readable, as mini-graph-card does: the toolbar on several lines, the Y labels inside the plot, smaller text, shortened names, a slim tooltip.

📖 [Configuring the UI](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#configuring-the-ui)

### Persistence

What is changed on the card — its entities, its graphs' order, its time range, an entity's options — is kept or not:
- the entities added from the UI are kept, on every device — and a card without YAML entities keeps its time range and its graphs' order too;
- the YAML entities show what the YAML says, unless these options say otherwise:

```yaml
enablePersistence: entities           # kept on this device
enableMultidevicePersistence: range   # kept and synced across the user's devices
```

Each takes `range`, `entities`, `order`, `all` or `none` (or a list), and can be set on a YAML entity for its own fields. The last one to speak wins: the YAML, when it changes, or the card.

📖 [Persistence](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#persistence)

---

## Options

### Options for all your cards

Each option here is set on one card and applies to **all of them**: every card of every dashboard, and the info panel.

```yaml
type: custom:history-explorer-card
defaultInfoPanel: true        # the info panel, for every entity
infoPanel:                    # its own options
  lineMode: lines
gestures:                     # every card's
  longPressTouch: 700
  precisionTouch: 16
```

**Never different values on two cards** — set them on one card only: there is one value for all, so each card would take over from the other. The card warns of it, with the cards and their values.

| Option | Description |
|---|---|
| **`defaultInfoPanel`** | **Default** not set: the menu's switch<br>`true`: the card replaces the history of Home Assistant's more info popup |
| **`infoPanel`** | **Default** not set<br>The info panel's own options, as the card's |
| **`gestures.longPress` / `gestures.longPressTouch`** | **Default** `500`<br>A long press's duration, in ms (200 to 2000): mouse and pen / finger |
| **`gestures.precision` / `gestures.precisionTouch`** | **Default** `8` / `12`<br>The pointer's precision, in px (4 to 20): mouse and pen / finger |
| **`gestures.readingTimePerWord`** | **Default** `400`<br>How long a tooltip or a message stays per word, in ms (100 to 1000) |

### Options of a card and its content

Each option here is set on one card and applies to **that card or a part of it**: set on the **card**, in **`entityOptions`**, on an **item** of `graphs:` or on an **entity**; beside a **`group:`**, an item's options for its items. The most specific wins: **entity → item → `group:` → `entityOptions` → card**.

```yaml
type: custom:history-explorer-card
lineWidth: 2                  # the card
entityOptions:
  - match: "sensor.*_power"   # entityOptions
    lineMode: lines
graphs:
  - type: line
    options:                  # an item
      showMinMax: statistics
    entities:
      - entity: sensor.*temperature*
        exclude: '*fridge*'   # an entity
```

Each option in **bold**, its aliases — other names it is read under — in *italics* under it; an option is spelled the same at every level.

Under each option, five icons say where it can be set, always in the same order — an empty one: not there. In each table: first the options of the highest levels alone, then by subject, then by name.

| Icons | Set |
|---|---|
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | on the card, for all of it |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O---.svg" alt="· O · · ·" height="16"> | in `entityOptions` |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/--G--.svg" alt="· · G · ·" height="16"> | beside a `group:`, for its items |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | on an item of `graphs:` |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/----E.svg" alt="· · · · E" height="16"> | on an entity |

`auto`, wherever an option has it, is its default and means: do the best — the card chooses for you, as the screen and what it shows say. The easy choice when starting.

### Item and entity options

| Option | Description |
|---|---|
| **`graphs`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set: every entity added from the card<br>The entities shown when the card opens: a list of items, each its `type`, `title`, `entities` and `options`, or a `group` of items |
| **`entityOptions`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set<br>Options given by entity id, device class, domain or pattern — see *2 |
| **`excludeFilterEntities`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** none<br>The entities the selector leaves out of `filterEntities` — see *1 |
| **`filterEntities`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** every entity listed<br>The entities the selector lists (`*` as a wildcard) — see *1 |
| **`recordedEntitiesOnly`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `false`<br>`true`: the selector lists only the entities recorded in the database; the button on the left of its field changes it; a filter of that list only, never of what a curve is drawn from |
| **`exclude`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C-GIE.svg" alt="C · G I E" height="16"> | **Default** not set<br>Entities left out of a wildcard `entity:`; an item's (else the card's) and an entity's combine — see *1 |
| **`nameMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The names shown: `full`, the device's and the entity's; `entity`, the entity's own; `device`, the device's; `auto`, the entity's own, the full one where two entities shown are alike |
| **`combineSameUnits`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: an entity added from the card goes into the last graph, of compatible units |
| **`name`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O--E.svg" alt="· O · · E" height="16"> | **Default** the entity's name<br>The curve's name |
| **`options`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/--GI-.svg" alt="· · G I ·" height="16"> | **Default** not set<br>The item's options — also written on the item itself; a `group:`'s too |
| **`entities`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | **Default** none<br>The item's entities, each an `entity:` with its own options |
| **`group`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | **Default** not set<br>Items of `graphs` linked into one block, their plots lined up: the list of its items, its options beside it |
| **`title`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | **Default** none<br>The item's title, in its graph's header |
| **`attribute`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/----E.svg" alt="· · · · E" height="16"> | **Default** not set: the entity's state<br>One of the entity's attributes instead of its state (`forecast.0.temperature`: a sub-attribute) |
| **`entity`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/----E.svg" alt="· · · · E" height="16"> | **Default** none: required<br>The entity's id — `*` as a wildcard (`sensor.*`) |

*1 — `filterEntities`, `excludeFilterEntities`, `exclude`: a string or a list of strings, `*` as a wildcard; `exclude` also `{entity: '...'}` — see [Adding entities](#adding-entities).

*2 — `entityOptions`: every option whose second icon is lit, given once for the entities it targets, by entity id, device class, domain or pattern.

### Curve and graph options

| Option | Description |
|---|---|
| **`dashMode`**<br>*`line_style`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `solid`<br>The line's style: `solid`, `points`, `shortlines`, `longlines`, `pointline`, or a dash pattern (`[10, 4]`) |
| **`interpolation`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `monotone`<br>The curve's algorithm in `curves` and `smart`: `monotone`, `steffen`, `makima`, `catmullrom`, `bspline` |
| **`lineMode`**<br>*`smoothing`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `curves` in the YAML, `smart` added from the card<br>How values are joined: `curves`, `lines`, `stepped`, `smart` (curves, silences dashed) |
| **`lineWidth`**<br>*`width`, `line_width`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `2`<br>The line's width, in px |
| **`showLine`**<br>*`show_line`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: its points only, no line |
| **`showMinMax`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>A min/max band around the curve: `all`, `max`, `min`, `statistics`, `history`, `false` |
| **`showPoints`**<br>*`showSamples`, `show_points`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hover`<br>Dots on the values: `hover` (the one pointed at), `true` (all), `false` (none), or a radius |
| **`sizePoints`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the line width + 2 px<br>The dots' diameter, in px |
| **`fixedValue`**<br>*`fixed_value`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: its last value drawn flat over the whole window |
| **`hidden`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: hidden at first, its legend label struck through |
| **`showGraph`**<br>*`show_graph`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: not drawn nor in the legend, its value still over the graph |
| **`legendPosition`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `top`<br>`left`: the legend in a column left of the Y axis' labels — see *2 |
| **`legendVisible`**<br>*`show_legend`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no legend label; `auto`: a graph's legend only with several labels |
| **`showCurrentValues`**<br>*`show_legend_state`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no current value in its legend label |
| **`tapAction`**<br>*`tap_action`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `more-info`<br>What a click on its value does: `more-info`, `navigate`, `url`, `perform-action`, `call-service`, `none` |
| **`showMissingState`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: gaps where a text state isn't in its `stateMap` |
| **`showUnavailable`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: gaps where the entity was unavailable |
| **`stateMap`**<br>*`state_map`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>A text state drawn as a curve: each state at its place in the list — see [Text states as a curve](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#text-states-as-a-curve) |
| **`circular`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: an angle is circular<br>Angles drawn without a jump at 0/360: automatic, `false`, a period, or `2pi` — see *1 |
| **`barSpacing`**<br>*`bar_spacing`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: a small gap on both sides of each bar, by its interval<br>The room between two bars, in px — see *2 |
| **`interval`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hourly`<br>The bars' interval: `10m`, `30m`, `hourly`, `daily`, `weekly`, `monthly`, `raw` (drawn as curves) |
| **`netBars`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: bars of a total that can decrease (net metering) |
| **`stacked`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the bars stacked, not side by side — see *2 |
| **`arrowLength`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: every arrow 80 % of its whole length<br>The arrows' length: 0 to 100 %, or an entity giving it, scaled automatically — see [Compass arrows](#compass-arrows) |
| **`arrowMax`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: the largest value in the window and around it<br>The value of `arrowLength`'s entity giving the whole length; `~`: at least that |
| **`arrowWeighting`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `length`<br>The arrows' mean direction: `length`, weighted by how long and by their length; `none`, by how long only |
| **`height`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `lineGraphHeight` (250), `barGraphHeight` (150)<br>The graph's height, in px — see *2 and *3 |
| **`labelsVisible`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no names above a timeline's rows |
| **`showGrid`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no grid lines — see *2 |
| **`showTimeLabels`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no time labels under the graph — see *2 |
| **`type`**<br>*`graph`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O-IE.svg" alt="· O · I E" height="16"> | **Default** automatic, by the entity<br>The graph type: `line`, `bar`, `timeline`, `arrowline` (compass arrows) |

*1 — `circular`: automatic for an angle (unit `°` but an elevation…, state class `measurement_angle`, an attribute named as a direction); `false` off; a number the period; `2pi` 2π. On an arrowline: a full turn of the arrows.

*2 — an option of the graph itself (its Y axis, its legend's place, its stacking, its bars' spacing, its height, its time labels, its grid, its Y labels): set on an entity or in `entityOptions`, it applies to the graph the entity is shown in; beside a `group:`, to its items' graphs; the item's own value wins.

*3 — `height` on the card: the height of every line and bar graph; `lineGraphHeight` / `barGraphHeight` win over it.

### Color options

| Option | Description |
|---|---|
| **`lineColor`**<br>*`line_color`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C-GI-.svg" alt="C · G I ·" height="16"> | **Default** not set: each curve its own color<br>A color, or a list giving each curve without its own `color` the one at its place in the graph |
| **`color`**<br>*`color_thresholds`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: the color of what it measures (device class, else unit), else the palette's<br>The curve's color: a color (`red`, `rouge`…), thresholds on a value, or an entity or attribute holding the color; one that would blend into the card's background is made visible |
| **`colorTransition`**<br>*`color_thresholds_transition`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hard`<br>Between color thresholds: `smooth` blended, `hard` one color per threshold |
| **`fill`**<br>*`show_fill`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `light` — `false` with a color defined; a bar, a timeline: `solid`<br>The area under the curve (a bar, a timeline's blocks: theirs): a color, `false` (none), `fade`, `light` (alias `true`), `solid` — or thresholds on a value |
| **`stateColors`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic colors; a state with a color's name in it (`Rouge`, `light blue`, 🔴) takes it<br>A timeline's colors by entity, device class, domain or state (`door.on: blue`) |
| **`stateColorSeed`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `137`<br>The seed of the timelines' automatic colors |

### Value and header options

| Option | Description |
|---|---|
| **`showStateFor` / `showStatsFor`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C-GI-.svg" alt="C · G I ·" height="16"> | **Default** `all`<br>Which curves the graph's `showState` / `showStats` are for: `all`, or `first` only |
| **`look`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the card's own look<br>`mini`: mini-graph-card's look — a set of defaults — see [Values over a graph](#values-over-a-graph-look-mini) |
| **`show`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>mini-graph-card's block, read as the options it names (`show: { points: true }`) |
| **`alignState`**<br>*`align_state`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `left`<br>Where the values over the graph go: `left`, `center`, `right` |
| **`fontSize`**<br>*`font_size`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `100`<br>The size of the values over the graph, in % |
| **`showIndicator`**<br>*`show_indicator`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a dot in its color before its value over the graph |
| **`showState`**<br>*`show_state`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: its current value written large over the graph |
| **`showStats`**<br>*`show.extrema`, `show.average`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>Its `min`, `average`, `max` over the window, written over the graph (`true`: all three) |
| **`stateAdaptiveColor`**<br>*`state_adaptive_color`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the values over the graph in the text's color, not their curve's |
| **`rounding`**<br>*`decimals`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: 4 significant digits, an SI prefix<br>The number of decimals shown |
| **`stateTextMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The states' names in the timelines: `auto` (by device class), `raw`, `hide` |
| **`alignHeader`**<br>*`align_header`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `center`<br>Where the header's name and icon go: `center`, `default`, `left`, `right` |
| **`alignIcon`**<br>*`align_icon`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `right`<br>Where the icon goes: `right`, `left`, `state` (beside the values) |
| **`fontSizeHeader`**<br>*`font_size_header`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the theme's size<br>The header's text size, in px |
| **`icon`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the entity's own icon<br>The header's icon (`mdi:home`) |
| **`iconImage`**<br>*`icon_image`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>An image shown as the header's icon |
| **`nameAdaptiveColor` / `iconAdaptiveColor`**<br>*`show_name_adaptive_color` / `show_icon_adaptive_color`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the header in the first curve's current color |
| **`showIcon`**<br>*`show_icon`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the header shows an icon |
| **`showName`**<br>*`show_name`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the item's `title`, when it has one<br>`true`: the header shows the graph's name |

### Y axis options

| Option | Description |
|---|---|
| **`yAxis`**<br>*`y_axis`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto-unit`<br>Its Y axis: `left`, `right`, or a second axis by units (`auto-unit`), by scale (`auto-scale`), or both (`auto`) |
| **`axisAddMarginMin` / `axisAddMarginMax`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: room added under / over a line graph's values, for curves going past them |
| **`ymin` / `ymax`**<br>*`lower_bound` / `upper_bound`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: fitted to the values<br>The Y axis' bounds when the card opens; `~` and a value: a soft bound — see *1 |
| **`yminRight` / `ymaxRight`**<br>*`lower_bound_secondary` / `upper_bound_secondary`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `ymin` / `ymax`<br>The right Y axis' bounds when the card opens; `~` and a value: a soft bound — see *1 |
| **`yrange` / `yrangeRight`**<br>*`min_bound_range` / `min_bound_range_secondary`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>The smallest range the Y axis shows — see *1 |
| **`ylock`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the Y axis can't be moved or zoomed by hand — see *1 |
| **`yScaleSteadiness` / `yScaleSteadinessRight`**<br>*`yScaleSteadinessLeft` / —*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `50`<br>The automatic Y axis, 0 to 100: 0: nothing outside the window shown counts; 100: what is around it, as much as possible — see *1 |
| **`logarithmic`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a logarithmic Y axis — see *1 |
| **`ystepSize`**<br>*`ystepsize`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: the tightest round step whose labels fit<br>The step between the Y axis' labels — see *1 |
| **`alignment`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`: `justified` on a card 1000 px wide or more, else `none`<br>The plot lined up with the other graphs': `none`, `left`, `justified` (both sides); beside a `group:`, the group's own, its items `justified` together — see *1 |
| **`labelsLeft`**<br>*`show_labels`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>The left Y axis' labels: `true`, `false`, `hover` (while the pointer is over the graph) — see *1 |
| **`labelsRight`**<br>*`show_labels_secondary`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>The right Y axis' labels: `true`, `false`, `hover` (while the pointer is over the graph) — see *1 |
| **`yLabels`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`: by the card's format<br>The Y labels `outside` the plot, their unit along them; `above`, their unit above them; `inside` the plot — see *1 |

*1 — an option of the graph itself (its Y axes, their labels, its alignment): set on an entity or in `entityOptions`, it applies to the graph the entity is shown in; beside a `group:`, to its items' graphs; the item's own value wins.

### Tooltip options

| Option | Description |
|---|---|
| **`tooltip.behavior`**<br>*`tooltipBehavior`, `tooltip_behavior`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>`tooltip.largeScreen` and `tooltip.smallScreen` set at once; `auto` keeps theirs |
| **`tooltip.largeChart`**<br>*`largeChartTooltip`, `large_chart_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the screen's tooltip<br>The tooltip in a card 600 px wide or more, instead of the screen's: `mixed`, `nearest`, `selected`, `all` |
| **`tooltip.largeScreen`**<br>*`largeScreenTooltip`, `large_screen_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `mixed`<br>The tooltip on a screen 640 px wide or more: `mixed`, `nearest`, `selected`, `all` |
| **`tooltip.mode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>`all`: with `cursor.mode: all`, the graph's tooltip opened at the cursor line's time, the pointer over another graph — see *1 |
| **`tooltip.smallChart`**<br>*`smallChartTooltip`, `small_chart_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the screen's tooltip<br>The tooltip in a card narrower than 600 px, instead of the screen's: `mixed`, `nearest`, `selected`, `all` |
| **`tooltip.smallScreen`**<br>*`smallScreenTooltip`, `small_screen_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `selected`<br>The tooltip on a screen narrower than 640 px: `mixed`, `nearest`, `selected`, `all` |
| **`tooltip.showColorsLine` / `tooltip.showColorsTimeline`**<br>*`showTooltipColorsLine` / `showTooltipColorsTimeline`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no color boxes in the tooltips of line and bar graphs / of timelines |
| **`tooltip.showDuration`**<br>*`tooltipShowDuration`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a timeline's or arrowline's tooltip shows how long the state lasted |
| **`tooltip.showLabel`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no curve name before its value in the tooltip |
| **`tooltip.size`**<br>*`tooltipSize`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>How much a tooltip shows: `full`, `compact`, `slim`, `auto` (by the card's width) |
| **`tooltip.stateTextMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `stateTextMode`'s<br>The states' names in the tooltip: `auto`, `raw` |

*1 — an option of the graph itself (its tooltip opened from another graph): set on an entity or in `entityOptions`, it applies to the graph the entity is shown in; beside a `group:`, to its items' graphs; the item's own value wins.

### Data options

| Option | Description |
|---|---|
| **`refresh.automatic`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `true`<br>`false`: no refresh as new values come in |
| **`refresh.interval`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set<br>A refresh every so many seconds |
| **`decimation`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** —<br>Accepted, no effect |
| **`statistics.mode` / `statistics.retention`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** —<br>Accepted, no effect |
| **`process`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the values as they are<br>The value by a formula, a JavaScript expression of `state` (`state * 1.8 + 32`) — see [Custom data processing functions](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#custom-data-processing-functions) |
| **`scale`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `1`<br>The factor the values are multiplied by; the unit doesn't change — see *1 |
| **`siHarmonizeMultiple`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `graph`<br>The multiple of an SI unit (W, kW) on a Y axis: `graph`, one for the graph and its linked graphs; `none`, each curve its own |
| **`unit`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** Home Assistant's<br>The unit the values are in, replacing Home Assistant's; the number doesn't change — see *1 |
| **`valueFactor`**<br>*`value_factor`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `0`<br>`scale` written as a power of 10 (`-3`: `0.001`) — see *1 |
| **`aggregateFunc`**<br>*`aggregate_func`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `avg`<br>A group's value: `avg`, `median`, `min`, `max`, `first`, `last`, `sum`, `delta`, `diff` |
| **`groupBy`**<br>*`group_by`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `interval`<br>A point per `interval` (see `pointsPerHour`), per `hour`, or per `date` (day) |
| **`pointsPerHour`**<br>*`points_per_hour`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: a point per column of pixels<br>Points per hour (`2`: one per half hour), instead of one per column of pixels |
| **`statistics.enabled`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the curves drawn from the history only, no statistics |
| **`statistics.force`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the statistics only, the history only for the last minutes |
| **`statistics.period`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hour`<br>The long term statistics' period: `5minute`, `hour`, `day`, `week`, `month` |
| **`siConversionFactor`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O--E.svg" alt="· O · · E" height="16"> | **Default** not set: the card chooses<br>The multiple a curve's values are written in: `1`, its unit itself; `0.001`, W in kW; `1000`, kW in W — see *1 |

*1 — Three steps: the value (`scale` multiplies it, `process` gives it by a formula), its unit (`unit` replaces it), how it's written (the card chooses W or kW, `siConversionFactor` imposes it). Converting takes the first two: `scale: 0.2778`, `unit: m/s` for a speed in km/h. 📖 [A value, its unit, how it's written](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#a-value-its-unit-how-its-written)

### Card options

| Option | Description |
|---|---|
| **`cardName`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `default`<br>The card's name, under which its changes are kept — required for several cards on a dashboard |
| **`header`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `History explorer` and the card's version<br>The card's title; `' '`: none, its room kept; `hide`: none at all |
| **`hour24`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** Home Assistant's clock setting<br>`true`: the 24-hour clock; `false`: the 12-hour one |
| **`uimode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** Home Assistant's theme<br>`dark` or `light`: the card's colors forced |
| **`defaultMagnifierMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `xy`<br>What the magnifying glass zooms: `x` the time, `y` the Y axis, `xy` both |
| **`defaultTimeRange`**<br>*`hours_to_show`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `24h`<br>The time range shown when the card opens — see [Time range](#time-range) |
| **`realTimeStep`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set: the end is the present, now<br>The end, and how real time follows it: a step after now (`1h`), uppercase to snap (`1D`: the current day), negative (`-1d`) — also `defaultTimeOffset` |
| **`uiLayout.invertZoom`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `false`<br>`true`: the magnifiers − and + swapped |
| **`uiLayout.selector`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `top`<br>Where the entity selector goes: `top`, `bottom`, `both`, `hide` |
| **`uiLayout.sticky`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `hide`<br>The toolbars kept visible while scrolling: `top`, `bottom`, `both`, `hide` |
| **`uiLayout.toolbar`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `top`<br>Where the toolbar goes: `top`, `bottom`, `both`, `hide` |
| **`uiColors.buttons`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** the theme's primary color, light<br>The buttons' color |
| **`uiColors.selector`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** the card's background<br>The entity selector's background |
| **`enablePersistence` / `enableMultidevicePersistence`**<br>*`enable_persistence` / `enable_multidevice_persistence`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `none`<br>What the card remembers, on this device / on all the user's devices — see [Persistence](#persistence) |
| **`uiLayout.interval`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** shown<br>`hide`: no bar interval selector; `show`: shown again where a higher level hides it |
| **`barGraphHeight`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `150`<br>The bar graphs' height, in px — see *1 |
| **`labelAreaWidth`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`: 49, 35 with their unit above<br>The width of the Y labels' area, in px |
| **`lineGraphHeight`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `250`<br>The line graphs' height, in px — see *1 |
| **`timelineBarHeight`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `24`<br>A timeline row's height, in px |
| **`timelineBarSpacing`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `40`<br>The distance between the tops of two timeline rows, in px; with their names above them, at least `timelineBarHeight` + 20 |
| **`timeTicks.dateFormat`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `normal`<br>`short`: shorter dates under the graphs |
| **`timeTicks.density`**<br>*`timeTicks.densityOverride`, `timeTickDensity`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`: by the card's width<br>How many time labels: `low`, `medium`, `high`, `higher`, `highest`, as many as fit side by side at most, the same on every graph |
| **`uiColors.closeButton`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `#0000001f`<br>The bar interval selector's background |
| **`uiColors.cursorLine`**<br>*`uiColors.cursorline`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the grid lines' color<br>The cursor line's color |
| **`uiColors.gridLines`**<br>*`uiColors.gridlines`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** faint white (dark), faint black (light)<br>The grid lines' color |
| **`uiColors.labels`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `#9b9b9b` (dark), `#333` (light)<br>The labels' color |
| **`cursor.mode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The cursor line: on the graph pointed at (`auto`), on every graph in `all` at once (`all`), none (`hide`) — see *2 |
| **`cursor.types`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `[timeline]`<br>The graph types the cursor line follows the pointer over, `all` for every type — see *2 |

*1 — `height` on the card: the height of every line and bar graph; `lineGraphHeight` / `barGraphHeight` win over it.

*2 — an option of the graph itself (its cursor line): set on an entity or in `entityOptions`, it applies to the graph the entity is shown in; beside a `group:`, to its items' graphs; the item's own value wins.

### CSV export options

| Option | Description |
|---|---|
| **`csv.numberLocale`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set<br>The numbers written in a locale's format (`fr-FR`) |
| **`csv.separator`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `,`<br>The CSV's column separator |
| **`csv.statisticsPeriod`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `hour`<br>The statistics export's period: `5minute`, `hour`, `day`, `week`, `month` |
| **`csv.timeFormat`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `YYYY-MM-DD HH:mm:ss`<br>The CSV's time format |
| **`csv.exportAttributes`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the attributes exported with the values |

📖 [Options](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#options) · [full-reference-config.yaml](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/full-reference-config.yaml) — every option, at every level, with its default
