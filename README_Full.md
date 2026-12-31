[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-orange.svg?style=for-the-badge)](https://www.home-assistant.io/integrations/marketplace/)
[![GitHub release](https://img.shields.io/github/v/release/Cook23/history-explorer-card?style=for-the-badge)](https://github.com/Cook23/history-explorer-card/releases)
[![GitHub stars](https://img.shields.io/github/stars/Cook23/history-explorer-card?style=for-the-badge)](https://github.com/Cook23/history-explorer-card/stargazers)

<a href="https://buymeacoffee.com/thierry_couquillou" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="50"></a>

# History explorer card

> **A custom history card for Home Assistant — fork of [SpangleLabs/history-explorer-card](https://github.com/SpangleLabs/history-explorer-card)** (itself a fork of the original [alexarch21/history-explorer-card](https://github.com/alexarch21/history-explorer-card), archived March 2024), based on its version 1.0.54.
> 📖 [README.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README.md) — the short version · [Version highlights](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README.md#-version-highlights) · What this fork adds: [FORK_DESCRIPTION.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/FORK_DESCRIPTION.md) 🇬🇧 / [FORK_DESCRIPTION_FR.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/FORK_DESCRIPTION_FR.md) 🇫🇷

---

## Overview

A highly interactive way to view the history of the entities in Home Assistant: it loads only what the screen can show — the daily, hourly or 5-minute statistics, or the history — so that panning and zooming stay smooth.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/hero.png" alt="The card: two temperatures, the pressure and a timeline over one day" width="924">

---

## Table of contents

- [Install](#install)
  - [Marketplace (recommended)](#marketplace-recommended)
  - [Manual install](#manual-install)
  - [Load at startup](#load-at-startup)
- [Quick configuration](#quick-configuration)
  - [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs)
    - [Attributes](#attributes)
  - [Exporting the configuration as YAML](#exporting-the-configuration-as-yaml)
  - [Multiple cards](#multiple-cards)
  - [Info panel — replacing the HA more info popup](#info-panel--replacing-the-ha-more-info-popup)
    - [Enabling the info panel](#enabling-the-info-panel)
    - [What the info panel supports](#what-the-info-panel-supports)
    - [Info panel limitations](#info-panel-limitations)
  - [Running as a panel in the sidebar](#running-as-a-panel-in-the-sidebar)
- [Usage](#usage)
  - [Adding entities](#adding-entities)
  - [Choosing an entity's display type](#choosing-an-entitys-display-type)
  - [Interactive navigation](#interactive-navigation)
  - [Tooltip](#tooltip)
  - [Interactive graph management](#interactive-graph-management)
    - [Grouping multiple entities into a single graph](#grouping-multiple-entities-into-a-single-graph)
    - [Ungrouping a curve](#ungrouping-a-curve)
    - [Linked graphs](#linked-graphs)
    - [Moving curves between graphs](#moving-curves-between-graphs)
    - [Reordering curves within a graph](#reordering-curves-within-a-graph)
    - [Reordering graphs](#reordering-graphs)
    - [The graph menu, cut and paste](#the-graph-menu-cut-and-paste)
    - [Timeline and arrowline entity management](#timeline-and-arrowline-entity-management)
  - [Legend / entity labels](#legend--entity-labels)
    - [Showing current sensor values](#showing-current-sensor-values)
  - [Y axis scaling](#y-axis-scaling)
    - [The automatic scale](#the-automatic-scale)
      - [What counts around the window](#what-counts-around-the-window)
    - [Bounds](#bounds)
    - [Two Y axes](#two-y-axes)
  - [Menus](#menus)
    - [The options menu](#the-options-menu)
  - [Exporting data as CSV](#exporting-data-as-csv)
- [Detailed configuration](#detailed-configuration)
  - [Graph types](#graph-types)
    - [Bar graphs for total increasing entities](#bar-graphs-for-total-increasing-entities)
      - [Bars and curves on the same graph](#bars-and-curves-on-the-same-graph)
      - [Net metering](#net-metering)
    - [Timeline graphs](#timeline-graphs)
      - [Customizing state colors](#customizing-state-colors)
    - [Compass arrow graphs](#compass-arrow-graphs)
  - [Line appearance](#line-appearance)
    - [Line modes](#line-modes)
    - [Curve interpolation](#curve-interpolation)
    - [Smart mode: silences shown as flat dashed plateaus](#smart-mode-silences-shown-as-flat-dashed-plateaus)
    - [Circular values (angles)](#circular-values-angles)
    - [Line stroke style](#line-stroke-style)
    - [Displaying individual samples](#displaying-individual-samples)
    - [Showing the min/max statistical range](#showing-the-minmax-statistical-range)
    - [Text states as a curve](#text-states-as-a-curve)
    - [Line graphs and unavailable data](#line-graphs-and-unavailable-data)
  - [Colors of curves and bars](#colors-of-curves-and-bars)
  - [Values over a graph, a compact look](#values-over-a-graph-a-compact-look)
  - [mini-graph-card compatibility](#mini-graph-card-compatibility)
    - [Replacing mini-graph-card](#replacing-mini-graph-card)
  - [Default view and time ranges](#default-view-and-time-ranges)
  - [Data sources](#data-sources)
    - [Long term statistics](#long-term-statistics)
    - [Entities not recorded](#entities-not-recorded)
  - [Data decimation and aggregation](#data-decimation-and-aggregation)
    - [Data decimation](#data-decimation)
    - [Aggregation](#aggregation)
  - [A value, its unit, how it's written](#a-value-its-unit-how-its-written)
    - [1. The value: scale, process](#1-the-value-scale-process)
    - [2. Its unit: unit](#2-its-unit-unit)
    - [3. How it's written](#3-how-its-written)
  - [Custom data processing functions](#custom-data-processing-functions)
  - [Auto refresh](#auto-refresh)
  - [Configuring the UI](#configuring-the-ui)
    - [Gesture settings](#gesture-settings)
    - [Header text](#header-text)
    - [Dark mode](#dark-mode)
    - [Customizing the color of UI elements](#customizing-the-color-of-ui-elements)
    - [The cursor line](#the-cursor-line)
    - [Changing the UI layout](#changing-the-ui-layout)
    - [Graph sizes](#graph-sizes)
    - [The card's formats](#the-cards-formats)
    - [A narrow card](#a-narrow-card)
    - [The clock](#the-clock)
    - [Changing the horizontal time tick density](#changing-the-horizontal-time-tick-density)
  - [Persistence](#persistence)
    - [What is kept, and where](#what-is-kept-and-where)
    - [Enabling persistence (`enablePersistence` / `enableMultidevicePersistence`)](#enabling-persistence-enablepersistence--enablemultidevicepersistence)
    - [Persistence for specific entities](#persistence-for-specific-entities)
- [Options](#options)
  - [Entity options](#entity-options)
    - [Pattern-based entity options](#pattern-based-entity-options)
      - [Priority rules](#priority-rules)
  - [The same options at every level](#the-same-options-at-every-level)
  - [Complete list of options](#complete-list-of-options)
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
  - [Full configuration reference](#full-configuration-reference)

---

## Install

### Marketplace (recommended)

1. *Settings › Marketplace*; the first time, accept its warning
2. **Add from link** (top right): `https://github.com/Cook23/history-explorer-card`. The first time, Home Assistant asks to connect GitHub
3. Select *history-explorer-card* in the list, then **Install**
4. Reload the page in the browser; in the Home Assistant app: *Settings › Companion app ›* *Troubleshooting › Reset frontend cache* (Android) or *Debugging › Clear web view cache* (iOS)
5. Edit a dashboard, **+ Add card**, search *History Explorer Card*

The card's dashboard resource is added by itself (resources managed in YAML: the install dialog shows the one to add), and its new versions are shown as updates.

Before Home Assistant 2026.11, the Marketplace is HACS: *HACS › ⋮ › Custom repositories*, the same link, type *Dashboard*.

### Manual install

1. Copy `history-explorer-card.js` (from the [releases](https://github.com/Cook23/history-explorer-card/releases)) into the `config/www` folder
2. *Settings › Dashboards › ⋮ › Resources › Add resource*: **URL** `/local/history-explorer-card.js`, **Resource type** *JavaScript module*, then **Create** (see Home Assistant's [Registering resources](https://developers.home-assistant.io/docs/frontend/custom-ui/registering-resources))
3. Reload the page in the browser; in the Home Assistant app: *Settings › Companion app ›* *Troubleshooting › Reset frontend cache* (Android) or *Debugging › Clear web view cache* (iOS)
4. Edit a dashboard, **+ Add card**, search *History Explorer Card*

### Load at startup

The card's file is a dashboard resource: Home Assistant only loads it once a dashboard is opened. To load it as soon as Home Assistant opens, whatever the page:

```yaml
# configuration.yaml
frontend:
  extra_module_url:
    - /local/community/history-explorer-card/history-explorer-card.js
```

What it brings:

- the [info panel](#info-panel--replacing-the-ha-more-info-popup) on every page: without this line, a page opened directly in a new tab — *Settings › Entities*, *History*, *Logbook*… — shows Home Assistant's own history in an entity's popup until a dashboard is opened;
- the [entities not recorded](#entities-not-recorded) listened to at once.

Restart Home Assistant, then reload the page. The card installed by hand: its own URL, `/local/history-explorer-card.js`.

**At each update of the card** — nothing to change: each time Home Assistant is opened, the card checks its file; a new version is there the next time it's opened.

**No dashboard resource needed** — this line loads the card on the dashboards too, and the Marketplace adds none. If the card was installed before the line, its resource may still be there (*Settings › Dashboards › ⋮ › Resources*): harmless, it can be deleted.

Before Home Assistant 2026.11 (HACS): `/hacsfiles/history-explorer-card/history-explorer-card.js`, a path that still works with the Marketplace.

---

## Quick configuration

### YAML configuration for preconfigured graphs

**How the YAML is organized** — `type: custom:history-explorer-card` alone is enough: every entity is then added from the card (see [Adding entities](#adding-entities)). The rest of the YAML sets the card's options and, under `graphs:`, the entities shown each time the dashboard opens:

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
  - group:                               # a group: items linked into one block
      - type: line
        entities:
          - entity: sensor.heating_power
      - type: arrowline
        entities:
          - entity: sensor.sun_azimuth
    height: 120                          # the group's options, for its items
```

- **The card** — its options apply to everything in it. `entityOptions` gives options to the entities it matches — by id, device class, domain or pattern —, whether added from the card or listed in `graphs:`: their `type` (how they're drawn), their color, their line…
- **`graphs:`** — a list; each element is an item or a `group:`:
  - **an item** — entities drawn together: its `type:` (`line`, `bar`, `timeline`, `arrowline`), its `title:`, its options (beside them, or under `options:`) and `entities:`, each an `entity:` with its own options;
  - **a `group:`** — items linked into one block ([linked graphs](#linked-graphs)), their plots lined up: under `group:`, its items; beside it, its options, for its items.
- **An option** — the most precise level wins: the entity, its item, its `group:`, `entityOptions`, the card (see [The same options at every level](#the-same-options-at-every-level)).
- **What is drawn** — an item is one graph, or several linked ones when its entities' types can't share one (a timeline or an arrowline apart from lines and bars). The entities added from the card come after those of the YAML.

A simple example, items only:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.outside_temperature
        color: '#3e95cd'
        fill: rgba(151,187,205,0.15)
      - entity: sensor.annexe_temperature
        color: '#ee3452'
        fill: rgba(0,0,0,0)
  - type: line
    entities:
      - entity: sensor.outside_pressure
        color: '#3ecd95'
        fill: rgba(151,205,187,0.15)
  - type: timeline
    title: Non-numerical sensors
    entities:
      - entity: binary_sensor.pir_yard
        name: Yard PIR
      - entity: binary_sensor.door_barn
        name: Barn door
      - entity: input_select.qubino2_3
        name: Heater
      - entity: person.alex

```

The same entity (or attribute) written several times in the YAML is a curve each time — in several items, or in one (mini-graph-card's way of showing a sensor's highest, lowest and mean values, each with its `aggregateFunc`) —, each with its own options, saved on its own. From the card, a second curve of an entity already shown is created after a choice (see [Adding entities](#adding-entities)); a curve dropped or pasted onto a graph already showing it is refused, saying so.

**Wildcards** — an `entity:` with a wildcard adds every matching entity, in natural alphabetical order (`sensor.power_2` before `sensor.power_10`). Home Assistant's wildcards, case ignored: `*` any characters, `?` one, `[abc]` one of them, `[!abc]` none of them. Here, every sensor with `temperature` in its name, except those with `fridge` in theirs and `sensor.cpu_temperature`:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.*temperature*
        exclude:
          - entity: '*fridge*'
          - entity: sensor.cpu_temperature
        fill: rgba(0,0,0,0)
```

`exclude` also accepts plain strings, a single string, or a mix of both forms — these are all equivalent to the list above:

```yaml
        exclude: '*fridge*'          # single string
        exclude:                     # list of plain strings
          - '*fridge*'
          - sensor.cpu_temperature
        exclude:                     # mixed forms
          - '*fridge*'
          - entity: sensor.cpu_temperature
```

The same string/list/object forms are accepted by `filterEntities` and `excludeFilterEntities` (see [Adding entities](#adding-entities)). `exclude` can also be set once under an item's `options:` to apply to every wildcard entity in that item — see [Complete list of options](#complete-list-of-options).

A more complete example — the card's own options, `entityOptions` and several items:

```yaml
type: custom:history-explorer-card
cardName: advanced-history
uimode: dark
stateColors:
  person.home: blue
  person.not_home: yellow
header: 'My sample history'
entityOptions:
  - match: "sensor.*_power"
    lineMode: lines
    dashMode: [10, 4]
    lineWidth: 2
    showPoints: true
  - match: "sensor.temperature*"
    lineMode: curves
    color: '#3e95cd'
    showMinMax: statistics
graphs:
  - type: line
    options:
      ymin: -10
      ymax: 30
      showTimeLabels: true   # false: no time labels on this graph
    entities:
      - entity: sensor.outside_temperature
        color: '#3e95cd'
        fill: rgba(151,187,205,0.15)
        lineWidth: 4
        lineMode: stepped
      - entity: sensor.annexe_temperature
        color: '#ee3452'
        fill: rgba(0,0,0,0)
        lineMode: lines
        hidden: true         # hidden when the card opens
  - type: line
    entities:
      - entity: sensor.outside_pressure
        color: --my-special-green
        fill: rgba(151,205,187,0.15)
  - type: timeline
    title: Non-numerical sensors
    entities:
      - entity: binary_sensor.pir_yard
        name: Yard PIR
      - entity: binary_sensor.door_barn
        name: Barn door
      - entity: input_select.qubino2_3
        name: Heater
  - type: arrowline
    title: Wind bearing
    entities:
      - entity: sensor.wind_bearing
        color: black
        fill: rgba(0,0,0,0.2)
```

#### Attributes

`attribute:` shows one of an entity's attributes instead of its state — the same entity can be shown several times, its state and some of its attributes. Writing the attribute after the entity id is the same: `entity: climate.salon.current_temperature`.

- **Drawing** — a number is shown as a curve, anything else as a timeline; a number followed by a text that isn't one (`45.2 %`, `21.5 °C`, `3 days` — not a time, a date or a range) is that number, in that unit.
- **Name** — the entity, a colon and the attribute: `salon : Current temperature`, the colon telling an attribute from an entity (`name:` to change it).
- **Unit** — `unit:` always wins; otherwise the unit the value holds (`45.2 %`), else the one Home Assistant shows it in (the table below), else an attribute `X_unit`, as some integrations give them: the unit of every attribute with `X` in its name (`speed_unit: km/h` for `speed` and `max_speed`; the longest `X` when several match);
- **History** — Home Assistant gives an attribute no long-term statistics: an attribute's curve only covers what the history keeps. Its history is asked with every change of the entity's attributes (Home Assistant otherwise leaves out the changes of an attribute alone), only for the entities that have an attribute shown.
- **Sub-attributes** — in a dictionary or a list, written by their path, as mini-graph-card writes it: `attribute: forecast.0.temperature` (the attribute, then each level's key or index); named after each level (`Villeveyrac : Forecast › 0 › Temperature`), in the unit of its last name (`temperature`).
- **Entity selector** — an attribute holding sub-attributes is marked ▸: a click opens them in a submenu over the attributes, and so on at each level (← or Escape closes it). A list of plain values (`hvac_modes`) is not offered: a set of choices, nothing to follow.

**The units Home Assistant shows** (the tables of its frontend):

| Entity | Attributes | Unit |
|---|---|---|
| A weather entity | `temperature`, `apparent_temperature`, `dew_point`, `templow` | Its `temperature_unit` |
| A weather entity | `wind_speed`, `wind_gust_speed` | Its `wind_speed_unit` |
| A weather entity | `pressure`, `visibility`, `precipitation` | Its `pressure_unit`, `visibility_unit`, `precipitation_unit` |
| A weather entity | `humidity`, `cloud_coverage`, `precipitation_probability` | % |
| A weather entity | `wind_bearing` | ° (Home Assistant gives none) |
| Any other entity | `temperature`, `current_temperature`, `target_temperature`, `target_temp_high`, `target_temp_low`, `target_temp_step`, `min_temp`, `max_temp` | The system's temperature unit |
| A climate, a humidifier | `humidity`, `current_humidity`, `min_humidity`… | % |
| A cover, a valve | `current_position` (a cover's `current_tilt_position` too) | % |
| A fan | `percentage` | % |
| A sensor | `battery_level` | % |
| A light | `brightness` | %, converted from 0–255 |
| A media player | `volume_level` | %, converted from 0–1 |
| A light | `color_temp_kelvin`, its min and max | K |
| A light | `color_temp`, `min_mireds`, `max_mireds` | mired |
| The sun | `azimuth`, `elevation` | ° |

A value converted into % is in % everywhere: the curve, the entity selector, the tooltip.

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    title: Salon
    entities:
      - entity: climate.salon
        attribute: current_temperature
        unit: °C
      - entity: climate.salon
        attribute: temperature          # the setpoint
        unit: °C
  - type: timeline
    entities:
      - entity: climate.salon           # its state: heat, off…
      - entity: climate.salon
        attribute: hvac_action          # heating, idle…
```

### Exporting the configuration as YAML

*Export ▸ YAML ▸* saves to a file and copies to the clipboard the YAML of what its menu acts on — what the YAML says and what was chosen in the menus: the whole card from the options menu, a graph (an item of `graphs:`) from a graph's menu, a curve (an item of `entities:`) from a curve's menu. Pasted into another card's YAML, it shows the same graph or curve there. The file is named by its kind and the time (`History explorer - Simplified - 2026-12-16 10-30.yaml`); a message says whether the clipboard took it.

It's written in the card's own syntax: each option under its own name, never a synonym (`lineWidth`, not `width` or `line_width`), a bar interval by its name (`daily`, `raw`). What is kept on each device is left out: a curve hidden, its points, the tooltip's behaviors, the Y axes locked (see [What is kept, and where](#what-is-kept-and-where)). Each level — the card, a graph, a curve — writes what it holds that the level above it gives otherwise; the first level copied, what differs from the option's default:
- **Simplified** — what is necessary: those only. The card's `look:` and `entityOptions` are written as its YAML says them: the options they give are left to them. A curve's color is written when it was set (in the YAML, `entityOptions` or the menu), not when it's automatic.
- **Complete** — what is useful to change it, the options at their default value included: those, plus, at each level, the options the look sets, and the ones any of its neighbours writes — the others of its level in the export: the card exported, every graph and every curve of the card; a graph, its curves; a curve alone, none —, each with its own value. No `entityOptions`: each curve writes what they give it. Each curve writes its `name`.

An item of `graphs:` drawn as several graphs — an entity of a type its graph can't show (see [Linked graphs](#linked-graphs)) — is written as a `group:` of items: each with its graph's type and entities, the title on the first, the item's options beside `group:`.

**Import YAML** — the last line of the options menu's *Export ▸*: a YAML file chosen in the browser's file picker adds its graphs after the card's, as graphs added from the card. Each curve keeps its options and those its graph and `entityOptions` give it; the graphs' titles, their links and the card's options of the file are not kept. An entity already shown becomes a second curve. The card's complete YAML is saved to a file first; then nothing is saved until *Keep this configuration?* is confirmed, as after a reset (see [The options menu](#the-options-menu)). A file the card can't read — a text on several lines (`|`, `>`), an anchor (`&`, `*`), a tag (`!`) — is refused, with its line.

**In Home Assistant's card editor** — it helps write a card's YAML: set the card up in the editor's preview with its menus (the entities added, their display, their look), export it from the options menu (▾), and paste it in place of the YAML there — it holds `type:` and `cardName:` too. In the editor's window, the card keeps room under itself for its menus to open; on the dashboard being edited, none.

```yaml
# Export ▸ YAML ▸ Simplified, from a curve's menu: its style chosen in Appearance ▸
entity: sensor.power
dashMode: points
lineWidth: 3
```

### Multiple cards

Several history explorer cards can be on the same view, or on several views and dashboards, each with its own configuration. To keep their configurations apart, each card needs a name of its own (`cardName`): a card added from the UI gets a random one, which can be changed; a card written in YAML needs one written for it.

With a single history explorer card, the name is optional.

The name is the key of what the card keeps, on the device and in the user's Home Assistant account (see [Persistence](#persistence)): two cards of the same name share it; a card renamed starts again from its YAML.

```yaml
type: custom:history-explorer-card
cardName: history-card-5
```

### Info panel — replacing the HA more info popup

The card can replace the history graph in Home Assistant's more info popup — the one a click on an entity opens anywhere on a dashboard. Turned on, that popup shows the history explorer card instead of Home Assistant's history graph, with the same interactive experience (zoom, pan, Y axis control) inside the popup.

#### Enabling the info panel

The info panel is turned on or off with the switch *Global ▸ Enhanced native history* of the options menu (see [The options menu](#the-options-menu)), or from the YAML with `defaultInfoPanel` — the last one to speak wins: the YAML takes over only when its value changes (removed, the panel off). `infoPanel:` holds the panel's own options — the card's options, applied to its graphs:

```yaml
type: custom:history-explorer-card
defaultInfoPanel: true   # the info panel on
infoPanel:               # its own options
  lineMode: lines
```

Once on, a click on any entity anywhere on a dashboard opens the more info popup with the history explorer graph instead of Home Assistant's history chart.

Switching the info panel on or off applies the next time an entity's popup shows its history, without reloading the page. The choice is saved for the Home Assistant user: a browser or a device where no card was shown yet uses it too.

The panel works once a dashboard was opened; from any page, with the card loaded [at startup](#load-at-startup).

#### What the info panel supports

The info panel shows one interactive line, bar, timeline or arrowline graph of the entity, drawn as the card draws it, with the card's interactions:

- **Pan** — a drag moves the graph through time;
- **Zoom** — the range selector, Ctrl + the wheel, or, with a mouse, a drag mostly up or down: the elastic box, the time and the Y axis zoomed to it;
- **Y axis** — its padlock, and a drag on the left label area to pan it (the pointer turns to `↕`);
- **Touch screen** — two fingers: a vertical pinch zooms the Y axis, a horizontal one the time, both moving together pan;
- **Tooltip** — on a click or a tap, then following the pointer;
- **Curve menu** — its *Display*, *Appearance*, *Interpolation* (for smooth curves), *Behavior* and *Export* submenus, through the cog between the dates and the range (when the entity's state is a number); what is chosen there isn't saved;
- **Its own defaults** — straight lines (`lineMode: lines`), 1 px wide, a state's duration in the tooltip, no cursor line: changed under `infoPanel:`;
- **Long term statistics** — the graph goes on past the history's retention;
- **Entity source** — before Home Assistant's icon: a database, the entity is recorded; a curve on its axes, it isn't — see [Adding entities](#adding-entities). In the toolbar for an entity shown without that icon (a light, a cover…).

Opened from a curve of a card — a click on its value, or *Info* in its menu —, the panel shows that curve as it looks on the card: its display type, its interpolation, its color, its fill, its line's width and style, its points and its extremes. Opened from anywhere else, the graph type and display options for the entity are taken from the card's `entityOptions` configuration, so an entity configured as `arrowline` in the YAML appears as an arrowline in the info panel too.

#### Info panel limitations

- **One entity** — the panel shows one entity's graph: no ungrouping, no curve dragged, no graph reordered;
- **Time range** — the card's `defaultTimeRange`.

### Running as a panel in the sidebar

The history explorer can be run as a sidebar panel: the card on a page of its own, in Home Assistant's sidebar.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/sidebar-panel.png" alt="The card as a panel in the sidebar" width="652">

- **Dashboard** — *Settings › Dashboards › Add dashboard › New dashboard from scratch*: a title and an icon, **Add to sidebar** on, then **Create**.
- **View** — open it, **Edit dashboard**, then edit its view (✏ beside its name): **Layout**: *Panel (single card)*, then **Save**. A view already holding sections keeps its layout: add a view (**+**) with that one instead.
- **Card** — **+ Add card**: *History Explorer Card*; it takes the whole page.

---

## Usage

### Adding entities

The card's entities are written in the YAML, or added and removed from the card itself — both together: the YAML's first, shown each time the dashboard opens, then the ones added from the card. Those are kept in the Home Assistant user's account and restored on every device (the browser's storage as a fallback).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/adding-entities.png" alt="Adding an entity: its type, its device, the entity" width="924">

To manage every entity from the UI, the YAML has no `graphs:` — it can still hold the card's other settings.

The entities offered, the curves' names and the statistics they're drawn from are read again from Home Assistant, in the background, each time the card is shown again: back on the dashboard or the app back in front after 2 s away at least, an entity's dialog closed.

```yaml
type: custom:history-explorer-card
graphs:
```

By default the entity list offers every entity Home Assistant knows. One that isn't recorded has no history: its curve is made of the states heard while Home Assistant is open — see [Entities not recorded](#entities-not-recorded).

**Entity source** — the button on the left of the field shows which entities it lists: a database, the recorded ones only; a curve on its axes, all of them. A click changes it, kept as the time range is. It filters that list only: a curve is drawn from the best source there is for it (see [Long term statistics](#long-term-statistics)). Its default, in the YAML:

```yaml
type: custom:history-explorer-card
recordedEntitiesOnly: true
```

**While the list loads** — the card asks the database which entities are recorded: a few seconds on a large installation, the card usable meanwhile. Without an answer, the field says *Entities unavailable*, or *list out of date*: a click in it asks again, and the card by itself 30 s later.

**Which entities are recorded** — Home Assistant decides it: every one by default, else those kept by its [`recorder:`](https://www.home-assistant.io/integrations/recorder/#configure-filter) option (`configuration.yaml`, restarted after a change):

```yaml
recorder:
  include:             # only these are recorded
    domains:
      - binary_sensor
    entity_globs:
      - sensor.outside_*
    entities:
      - climate.living_room
```

- **Recorded** — a history, its attributes' too, as far back as `purge_keep_days`; statistics for an entity with a state class;
- **Not recorded** — neither history nor statistics (see [Entities not recorded](#entities-not-recorded)): with this example, every other entity;
- **Taken out of the recorder** — shown as recorded as long as the database holds some of its history.

The entity selector lists the types of data — by what an entity is, never by its state — in titled sections: *Types used* (the card's curves'), *Other measures* (a number's device class, else its unit's; *Number* without a unit), *Other binaries* (an on / off entity's device class, else its domain), *Miscellaneous* (another entity's domain, then *Other (%)*…: a unit of no device class, or of several). Home Assistant names them, in its language; two named alike are one, unless one holds binary sensors only: *(Binary sensor)* after its name. Each type opens its devices ▸, each device its entities ▸, each entity its attributes ▸. The entities without a device are grouped by integration (*Other* when unknown); automations, scripts, zones, cameras, notifications, timers and updates are never offered. The filter searches names and ids (case, accents, ligatures and exponents ignored); a device shows only the entities found. The id is shown in a tooltip, at the pointer, framed blue (added as a new curve), orange (already shown) or red (refused, with why). With the keyboard:

- **ArrowUp / ArrowDown** — moves through the list;
- **Enter** — opens the highlighted line's submenu, and the next ones of one line, down to the display types, where it adds the type highlighted (a `*` pattern: the display types of every match);
- **ArrowRight / ArrowLeft** — one level forward, one back;
- **Escape** — closes the list and clears the field.

Clicking a line opens its submenu, a display type adds the entity.

An entity's value now, after its name, is written with its `scale`, `process`, `unit`, `siConversionFactor` and `rounding`, as `entityOptions` and the card set them — its multiple never chosen automatically, there is no axis to choose it by.

An entity can also be shown through one of its attributes (a thermostat's measured temperature, its setpoint, what it's doing…):
- **The submenu** — an entity with attributes that can be shown opens a submenu first, over the list, level with the entity (in bold, framed, while it's open): *Value* (its own state) first, pre-selected — Enter opens its display types —, then each attribute with its current value;
- **Keys** — the arrows move through it, Enter or a click chooses, ← or Escape goes back to the list;
- **Without attributes** — the entity's own line opens its display types; a wildcard pattern adds the entities' states only.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/attributes.png" alt="An entity with attributes: the submenu of its value and its attributes" width="912">

The attributes offered hold a number, a text or a yes/no — or a dictionary, or a list of dictionaries (a forecast), holding some: marked ▸, a click opens them in a submenu over the attributes (← or Escape closes it). Not offered, though any of them can still be written in the YAML (`attribute:`):
- a list of plain values (`hvac_modes`: a set of choices);
- Home Assistant's own (name, unit, icon, classes…);
- a unit: an attribute `X_unit` (`temperature_unit`, `pressure_unit`…) — the attributes are shown in it (see [Attributes](#attributes));
- a reference to something else: an entity (`source: sensor.x`) or a web address (`release_url: https://…`);
- a version or an update (`installed_version`, `latest_version`, `auto_update`);
- a setting, a limit or a description of the entity (`display_precision`, `min_temp` / `max_temp`, `min` / `max` / `step`, `manufacturer`, `model`, `serial_number`, `code_format`…);
- the entity's own state again (`raw_state`, LocalTuya's);
- a date, with or without its time (`last_triggered`, `next_rising`, `last_seen`…);
- an icon's name (`mdi:water`) or a free text of 40 characters or more (a description, a message).

Each entity shows its source before its name: a database when Home Assistant records it, a curve on its axes when it doesn't. The line selected gives the cascade its title — the entity's id in a band over the first submenu, framed in its icon's color.

An entity without attributes (the color of its source), or an entity's *Value* and each of its attributes (a symbol), show before their name how they would be added, and open (▸) the display types they can take, the most fitting one in bold; nothing is added before a type is chosen:
- **Blue, ⊕** — a new curve;
- **Orange, ⊜** — a second curve of one already shown; the graphs showing it framed in orange;
- **Struck out in red** — refused (a graph's *Add ▸*: the graph shows it already, or can't show it), greyed, not offered;
- **Always opened** — even for an entity whose state isn't a number (on/off, text…): it then only offers *Timeline*, to check before adding.

The full behavior — the type in bold, the wildcard's *Default* — in [Choosing an entity's display type](#choosing-an-entitys-display-type) below.

The entity selector accepts the `*` wildcard, to add every matching entity at once: the types holding matches are shown in bold in the list, Enter opens the display types for the whole batch (see below):

```
person.*      — every entity of the person domain
*door*        — every entity with 'door' in its name, whatever its domain
sensor.*door* — every sensor with 'door' in its name
*             — every entity of the list
```

`filterEntities` narrows the list, with the same wildcards:

```yaml
type: custom:history-explorer-card
filterEntities: 'binary_sensor.*'   # only the binary sensors in the list
filterEntities:                     # or several patterns: an entity matching any of them is listed
  - '*power*'
  - 'sensor.*energy*'
```
`excludeFilterEntities` leaves out again some of `filterEntities`' matches, with the same syntax — one or two entities a broad pattern picks up:

```yaml
filterEntities: '*power*'
excludeFilterEntities:
  - 'sensor.power_supply_test'
```

The entities added from the card are removed one by one with the `×` button at the top right of their graph — a first click turns it red for one second, a second click then removes the graph — or all together with *Reset ▸ Initial configuration* in the [options menu](#the-options-menu).

### Choosing an entity's display type

An entity whose current state can be read as a number — never a list of choices (`select`, `input_select`), whatever its option — can be shown as a line (*Smart*, *Curve*, *Straight* or *Stepped*), as bars (*Bar*), as direction arrows (*Direction*, the `arrowline` type) or as a timeline (*Timeline*); any other entity only as a timeline.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/add-type.png" alt="An entity being added: its display types, the type that fits it in bold" width="912">

The curve menu's items each open their submenu over the menu, level with it — its right edge on the menu's right edge; the item whose submenu is open is in bold, framed as the submenu:
- **Display ▸** — open as soon as the menu opens: *Smart*, *Curve*, *Straight*, *Stepped*, *Bar*, *Direction*, *Timeline*;
- **Appearance ▸** — how an entity shown looks, for a curve or a bar; for an arrowline's row, *Color*, *Extremes*, *Fill* and *Length* only; for a timeline's row, *Fill* only:
  - *Color ▸* — *Automatic*: the color it's given when it's added (its configuration's, else the one of what it measures — see [Colors of curves and bars](#colors-of-curves-and-bars)), in bold when it has it; *Choose…*: the browser's own color picker, the curve's color preselected, opened in the middle of the screen (Firefox on Windows opens the system's own, where Windows places it); the color chosen is the curve's own (`color`), a fill of its color following it — for a bar too. *Entity ▸*: the color from an entity (see below);
  - *Points ▸* — the curve's samples' dots (`showPoints`), a list: *None* (`false`), *Hovered* (`hover`), *All* (`true`) — see [Displaying individual samples](#displaying-individual-samples);
  - *Extremes ▸* — its min/max band (`showMinMax`) — an arrowline's: its sectors —, a list: *None*, *All*, *Maximum*, *Minimum*, *Statistics*, *History* (see [Showing the min/max statistical range](#showing-the-minmax-statistical-range), [Compass arrow graphs](#compass-arrow-graphs));
  - *Fill ▸* — *None* (`fill: false`), *Fade* (`fill: fade`), *Light* (its color, light: `fill: light`), *Solid* (its color: `fill: solid`), *Entity ▸* (see below);
  - *Width ▸* — 1 to 5 px (`lineWidth`);
  - *Line style ▸* — *Solid*, *Dots*, *Short dashes*, *Long dashes*, *Dash-dot* (`dashMode`);
  - *Length ▸* — an arrowline's arrows' length (`arrowLength`): *Entity ▸* (see below);

  - *Entity ▸* (under *Color*, *Fill* and *Length*) — the option read from an entity or one of its attributes, in three steps:
    1. the entity — its field searches as the entity selector does: the same list, filtered as it's typed, `filterEntities` and `excludeFilterEntities` applied; an entity with attributes opens them (▸);
    2. its value or an attribute;
    3. *Value* — the option is what it holds (a color, a fill, a length) — or *Thresholds ▸* — the option given by thresholds on its value (the curve's own entity: on the curve's value, saved without `entity`):
       - each threshold — `≥ 20` for a number, `= heat` for a state —, its submenu: its value, and what it gives (a color: *Choose…*; a fill: its list; a length: 0 to 100);
       - *Default ▸* — what applies when no threshold does;
       - *+ Add ▸* — a value typed (a number: a threshold; a text: a state), or one of the entity's known states;
       - *Blend* — a switch, for a color's number thresholds on the curve's own value (`colorTransition: smooth`);
       - a long press on a threshold deletes it;

    *Entity ▸* is in bold when the option is read from an entity, the entity's *Value* or *Thresholds ▸* too;

  each list in a submenu over *Appearance* (← or Escape closes it), the value in use in bold — none when the curve has one the list doesn't hold (a fill of another color, a width of 1.5 px, dashes of its own). A choice is applied at once and saved with the entity as the matching option, as the interpolation is — a YAML entity's, when its options are saved (see [Enabling persistence](#enabling-persistence-enablepersistence--enablemultidevicepersistence)); the last one to speak, the menu or the YAML, wins;
- **Interpolation ▸** — for a curve shown in *Smart* or *Curve*: how the curve is drawn between its values (see [Curve interpolation](#curve-interpolation)), the algorithm in use in bold; the choice is saved with the entity;
- **Behavior ▸**:
  - *Tooltip ▸* — *Selected*, *Nearest*, *Mixed*, *All* (see [Interactive navigation](#interactive-navigation));
  - *Y axis ▸* — *Left*, *Right* (see [Two Y axes](#two-y-axes)); *Locked*, a switch: its graph's padlock;
  - opened by a long-press on a label, also *Separate (linked)* (the entity taken out into its own graph, linked, as a double-click on its label), *Separate* (the same, the new graph in a group of its own), *Merge back* (a linked graph put back into the one above, as a click on the chain icon), *Cut* (the entity moved to another graph, as a drag — see [The graph menu, cut and paste](#the-graph-menu-cut-and-paste)), *Delete* (the entity removed from the card);
- **Info** — opened by a long-press on a label: Home Assistant's dialog of the entity (see [Legend / entity labels](#legend--entity-labels));
- **Export ▸** — *History*, *Statistics ▸* (by the period chosen), *Live* and *Entities list*, as the [options menu's](#exporting-data-as-csv), for this entity alone, and *YAML ▸* (*Simplified*, *Complete*): its curve's entry (see [Exporting the configuration as YAML](#exporting-the-configuration-as-yaml)) — in the info panel's curve menu too.

When an entity is added, its display types show in bold the most fitting one — Enter right away adds it, the arrow keys first highlight it and then move through the other choices:
- a state that isn't a number (on/off, text…) — timeline, the only possible display (nothing else is offered);
- the entity's own `entityOptions` `type` / `lineMode`, when set;
- an angle (`circular`: unit exactly `°` and a name not saying otherwise, or state class `measurement_angle`) — direction arrows;
- a quantity that only adds up (energy, gas, water, volume: state class `total_increasing`, or `total` with such a device class or unit) — bar;
- no state class, no unit and a state that isn't a number — timeline (a state telling nothing now, `unavailable` or `unknown`: the last state of the entity the card has already loaded that tells something takes its place — a number, not a timeline; none loaded, no state class and no unit are enough) — the same rule for a YAML entity without a `type`. A `unit_of_measurement` of `unknown`, in any case, is no unit: none is named so;
- any other measurement — line, in smart mode (or in the card's own `lineMode` when it's set: `lineMode: curves` at the card level puts *Curve* in bold).

The curve menu opens on a long-press (or a right click) of a legend label on a line/bar graph, or of an entity label on a timeline/arrowline graph — to change the type, the look or the layout of an entity that's already added.

For a **wildcard match** (multiple new entities added at once), the entities already shown are left out (a message names them, their graphs outlined), and the display types get an extra **"Default"** entry at the top, in bold:
- **Default** — each matched entity created with its own type, detected as if it had been added on its own;
- **Any other type** — applied to every entity of the batch, except an entity whose state isn't a number, always a timeline. When no entity of the batch has a number as its state, the menu only offers *Timeline*.

**Keyboard** — in a submenu, ArrowUp / ArrowDown move the highlight from the option in bold; Enter confirms it. An entity typed whole: Enter goes through each list of one line (its type, its device, the entity) to its display types, where Enter adds it: two Enters at least.

The type chosen is kept as everything added from the card: in the Home Assistant user's account, on every device.

In the [info panel](#info-panel--replacing-the-ha-more-info-popup), the cog between the date and the range selectors opens the same menu when the entity's state is a number.

### Interactive navigation

https://github.com/user-attachments/assets/ccc401af-be63-4838-b540-0079e92ca915

The card opens on the last 24 hours (see [Default view and time ranges](#default-view-and-time-ranges)).

- **Pan** — drag a graph left or right; with a finger or a pen, a swipe left or right, or a tap then a press and a drag, which never scrolls the page (the gesture to use where the browser takes the swipe); for twice the long-press duration after it (a second by default), a drag pans without the tap. The card loads what comes into view (see [Long term statistics](#long-term-statistics)): on a slow database, parts of the window may stay empty for a moment. Released, the Y axes readjust, and every graph shows the same time.
- **Zoom** — the time range selector (top right, up to 10 years; a click opens or closes its menu, a double click brings `defaultTimeRange` back, in real time), the magnifiers − and + beside it (each a step: 1, 2, 6 or 12 hours, 1 to 6 days, 1 to 3 weeks, 1, 3 or 6 months, 1 to 10 years), or the mouse wheel with Ctrl. Under the pointer — a mouse, a pen above the screen, a pressing finger —, a magnifier is shown twice as large.
- **Elastic box** — with a mouse, a drag mostly up or down on a graph draws a box (a drag mostly sideways pans; a finger's or a pen's vertical move scrolls the page); the magnifying glass turns green while it's drawn, Escape cancels it:
  - released, the time zooms to it — the round duration that covers it, centred on it — and every Y axis of the graph to its values, the padlock closed;
  - a box narrower or lower than the pointer's precision, or covering 90 % or more of the curves' area that way, leaves that axis as it is — a box the whole height zooms the time only.
- **The magnifying glass**:
  - *a click* — turns it on: any drag on a graph's curves then draws the same box, with a finger too (the page doesn't scroll from a graph meanwhile); it goes off at the end of the next gesture on a graph, a press outside the graphs, Escape, or a click on it again;
  - *a long press* (or a right click, a pen's button) — opens the menu of what the box zooms, another closes it: the time (↔ — a band the curves' whole height), the Y axis (↕ — a band their whole width) or both (⤢); the glass shows its symbol, kept as the time range is; its default: `defaultMagnifierMode` (see [Default view and time ranges](#default-view-and-time-ranges)).
- **Date** — the `<` `>` buttons move the window back or forward by 80 % to 90 % of its length — some of what was on one edge still on the other —, its start on the roundest time that allows: a month's first, a Monday, midnight, an hour, ten minutes, a minute. `>` stops with the end — the present, or the end `realTimeStep` gives — on the right edge, also when it would leave it less than 20 % of the window ahead; the next one goes a graduation past it; from there, `<` comes back to the end on the right edge. The date shown is the window's first day: a click opens the browser's calendar, the day chosen starts the window, the range kept (a day whose window reaches the present: real time). A double click brings the window back to the present, the zoom kept.

**Real time** — the window shows where the new values come: the curves grow and slide as they come, and a three-quarter circle turns under the date's `>`. The window goes at most one graduation of the time axis past the end — dragged towards the future, zoomed, the day after —: there is nothing after, the `>` is greyed. That graduation is shown empty, the latest values clear of the right edge, and kept as new values come. Dragged back until the place of the new values leaves the screen, the window stays where it is while new values keep coming — the history. The end is the present, now, or the time `realTimeStep` gives (see [Default view and time ranges](#default-view-and-time-ranges)).

Where a zoom keeps the window:
- **In real time** — every change of the range keeps the end where it is (on the right, or before the time shown after it): the selector, the magnifiers − and +, the default range. The wheel does too when the pointer is in the right 10 % of the plot area, and a pinch when a finger is in its right 20 % at its start or its end; elsewhere they zoom around the pointer or the fingers, and the window stops following the end (the date brings it back).
- **Looking at the history** — the selector and the magnifiers − and + keep the middle of the window; the wheel and a pinch zoom around the pointer or the fingers.

The last one to speak wins, whatever is loading: a range chosen, a zoom, a drag, a day before or after, a curve added while the card is still loading is taken at once — drawn with what's already there, the rest asked; what was asked before keeps coming and is kept. A page left open past midnight goes on with the new day.

**With a pen** — the tip works as a finger (a swipe scrolls the page, tap then press again to drag, double tap, long-press). Its button isn't passed on to web pages by every browser: in Chrome and the Home Assistant app (Android), a tap with it held on a label opens its curve menu, as a right click does; elsewhere, a long-press does the same. *Tests (beta) ▸ Pen events* shows what a browser reports of a pen or a finger.

### Tooltip

A click or a tap near a curve puts it in the tooltip, at the value pointed at — near a value, in time and in height; on an iPhone or an iPad, a tap does so half a second later (see [Interactive navigation](#interactive-navigation)):
- **Real values only** — never a point of the line between two: a click on the line far from its values shows none;
- **Several curves** — a click near another curve adds it; a click beside the curves changes nothing;
- **Near the plot's edge** — under the legend, beside the Y labels, a click goes to what's nearest, a curve or a label: a value on the plot's edge opens its tooltip, a click on a label is the label's; leaving the plot area closes the tooltip;
- **Bars, timelines, arrowlines** — a bar, a state or an arrow is a value: a hover or a click opens the tooltip of the element pointed at (under the pointer or just beside it), a click puts its series (its row) in the tooltip.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tooltip.png" alt="A click on a curve: the tooltip, at the value pointed at" width="912">

Once open, the tooltip:
- **Follows the pointer** — it moves to the value pointed at as the mouse (or a pen held above the screen, in the browsers that report it) moves over the curves; away from every value it stays, and fades out after its reading time;
- **Stands behind the move** — beside its point, on the side the pointer comes from when there is room (reaching a value moving rightward: on its left), decided when it shows a new value and kept while it stays on it; with a finger (no move to follow), on the side it comes from — from the value it showed before (tapping a value further right: on its left) —, for the first one on the side away from the graph's nearest edge; with no room on either side, above or below;
- **Never moved by a drag** — a drag moves the curves, and an open tooltip with them.

**Which values it shows** — each curve's tooltip behavior, set by the screen or by the card's room:
- by the screen: `tooltip.largeScreen` in a window 640 px wide or more, `tooltip.smallScreen` in a narrower one — every card of the window alike, whatever its width;
- by the card's room: `tooltip.largeChart` in a card 600 px wide or more, `tooltip.smallChart` in a narrower one and in the info panel. When set, it wins over the screen's; unset (the default), the screen's applies.

Each is set on the card, an item, an entity or in `entityOptions`, or from a menu: *Behavior ▸ Tooltip ▸* of a curve, of a graph (all its curves) or of the card's options menu (every curve), which sets the one giving each curve's behavior where the card is: the card's room's when it's set (at any level), else the screen's — so, by default, a behavior chosen from a menu follows the window's size. The last one to speak wins, kept on this device only:
- `selected` — the default on a small screen: the curves clicked; a hover alone shows the dot of the value nearest it, never the tooltip;
- `nearest` — the value pointed at, on any curve, at a hover too, without a click;
- `mixed` — the default on a large screen: that value and the curves clicked;
- `all` — that value and, for each other curve of the graph, its value at the same time — or the nearest one, a few pixels away at most (each other row's or series' element, on timelines and bars).

A click opens it whatever the behavior — a finger has no hover. `tooltip.behavior` changes the default of `tooltip.largeScreen` and `tooltip.smallScreen` — `selected`, `nearest`, `mixed` or `all`, on both screens; `auto`, the default, leaves theirs. `tooltip.largeChart` and `tooltip.smallChart` have no default. They can be set at the same levels:

```yaml
tooltip:
  behavior: nearest      # every curve, on both screens, unless a screen's behavior is set
  largeScreen: all       # on a large screen: all
  smallChart: selected   # in a narrow card and in the info panel: selected, whatever the screen
```

**On the other graphs at once** — `tooltip.mode: all`, with `cursor.mode: all`: a graph's tooltip opened at the cursor line's time while the pointer is over another graph — see [The cursor line](#the-cursor-line).

**Its size** — `tooltip.size`: every tooltip has the same layout, in one of three sizes:
- `full`:
  - its title — where its first value comes from, and its time:
    - `Live`: given by Home Assistant as it changed, its recorder not having written it yet (its `commit_interval`: 5 s by default) — always, for an [entity not recorded](#entities-not-recorded); `History`; `Statistics` and their period, `5 min` or `1 h`;
    - a value's own time, or the time a column of values, a bar or a state covers (`27 Oct, 05:10:43 – 19:37:05`, the end's date only when it's another day); `<` before a time: earlier, Home Assistant doesn't say when;
  - then a line per value shown — its color box, its series' name and its value: a curve's or a bar's in its unit (`min / mean / max` for a column of values, its mean alone when the three are the same as shown — see [Data decimation](#data-decimation)), a timeline's state, an arrowline's value;
- `compact` — its title is the time alone; then a line per value: its color box, its series' name at its shortest (as a narrow legend shortens it, see [Legend / entity labels](#legend--entity-labels)) and its value;
- `slim` — no title; one value only, the one pointed at, whatever the behavior, on one line: its color box, its time and its value. The time leaves out its date when the window shown is a single day, or when the time axis shows each day; a span over several days keeps its dates;
- `auto` (the default) — `full` on a card 600 px wide or more, `compact` from 300 px (and in the info panel), `slim` below.

A timeline's graph is at least as high as its tooltip: 130 px in `full`, 115 in `compact`, 90 in `slim`.

```yaml
tooltip:
  size: compact               # full, compact, slim or auto
  showColorsLine: false       # no color boxes in the tooltips of every graph but timelines
  showColorsTimeline: false   # no color boxes in the tooltips of timelines
  showDuration: true          # a timeline's or arrowline's state: how long it lasted, after its time
  showLabel: false            # no series' name
  stateTextMode: raw          # a state's name as in the timelines (stateTextMode) unless set here
```

### Interactive graph management

#### Grouping multiple entities into a single graph

An entity of a line graph added from the UI gets a graph of its own by default. To group the entities of compatible units of measure in a single graph:

```yaml
type: custom:history-explorer-card
combineSameUnits: true
```

With `combineSameUnits`, entities of compatible SI units (W and kW, m and km) go into the same graph, on one Y axis in one unit.

An item of `graphs:` whose entities have compatible but different units (W and kW) is shown the same way. The axis' unit is written for a person, as the values are (see [3. How it's written](#3-how-its-written)).

Timelines are always grouped when they can be; the items of `graphs:` never are — their YAML sets their grouping.

An item of `graphs:` always shows all its entities together, whatever their units (or lack of one) — the YAML author's explicit choice:
- **Units** — two groups of units get a Y axis each, more are shared between the two by the size of their values (see [Two Y axes](#two-y-axes));
- **Lines and bars** — share one graph too, the curves drawn over the bars (see [Bar graphs](#bar-graphs-for-total-increasing-entities));
- **Timelines and arrowlines** — the only ones that can't share a graph with anything else: shown as separate *linked* graphs (see below).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/auto-grouping.png" alt="Three graphs of the same unit, then one with combineSameUnits" width="724">

#### Ungrouping a curve

A double-click on a curve's label takes it out of its graph, into a graph of its own right below, *linked* to it (see *Linked graphs* below), so it can be put back at any time, whatever its unit; another double-click takes out another curve. *Separate* in its menu does the same, the new graph in a group of its own. This is kept in the Home Assistant user's storage (the browser's as a fallback) and survives a reload — on a graph defined in the YAML, as the card's persistence options for YAML entities say (`enablePersistence` / `enableMultidevicePersistence`, the `groupId` field): by default the YAML layout is restored on reload.

A long-press (or a right click) on a legend label instead opens the [curve menu](#choosing-an-entitys-display-type) for that entity.

#### Linked graphs

Graphs sharing the same group are shown as a solid block with a chain icon 🔗 between them, on the left: they behave as one object, each graph keeping its own options, their plots lined up on both sides (see *Graphs aligned* in [Two Y axes](#two-y-axes)). A group is made:
- **In the YAML** — `group:`, an element of `graphs:` holding a list of its items; its options beside `group:`, as an item's beside `entities:`, for its items (see [YAML configuration](#yaml-configuration-for-preconfigured-graphs));
- **By a double-click on a label** — the curve taken out into its own graph, linked (see above);
- **By a type change** — an entity's display type its graph can't show (a timeline or arrowline can't share a chart with lines or bars; lines and bars can) moves it to a new graph linked to its original one; its type back to a compatible one returns it to that original graph;
- **By a drop** — a graph dropped into a group (see [Reordering graphs](#reordering-graphs)), or *Link to the graph above* in the [graph menu](#the-graph-menu-cut-and-paste).

```yaml
graphs:
  - group:
      - type: line
        title: Heating
        entities:
          - entity: sensor.heating_power
      - type: arrowline
        title: Sun
        entities:
          - entity: sensor.sun_azimuth
  - type: line
    entities:
      - entity: sensor.outdoor_temperature
```

The chain icon:
- **Click** — merges the graph below it into the one above, as long as their display types match (a curve's or a timeline entity's label dragged onto another graph of the group does the same);
- **Double-click** — breaks the link: the graphs above it and the graphs below it, two blocks (*Unlink from the graph above* in the graph menu).

A double-click on a graph's ⠿ zone takes that graph out of its block, right below it, the others staying linked (*Take out of the group* in the graph menu).

#### Moving curves between graphs

A curve's legend label dragged onto another graph moves the curve there (on a touch screen: tap the label, then press it again right away and drag):
- **Any line or bar graph** — accepts it, whatever its unit: lines and bars mixed, a YAML graph included, in or out of a group of linked graphs; a second group of units gets the right Y axis, more groups share one axis (see [Two Y axes](#two-y-axes)). Units only matter when an entity is added: `combineSameUnits` only joins compatible ones on its own;
- **Another display type** — an entity whose state is a number takes the graph's: a curve dropped onto a timeline becomes one of its rows; an arrowline's entity dropped onto a line graph becomes a curve — its own default display when it fits that graph (*Smart* or its line mode, *Bar* for a quantity that adds up), else the graph's;
- **A state that isn't a number** (on/off, text) — only a timeline: dropped onto any other graph, it's refused with a brief tooltip (*Incompatible*);
- **Its color** — kept; an automatic color the target graph already uses: the next free one of its class, else of the palette.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-label.png" alt="A curve's label dragged onto another graph" width="910">

A drop is saved only when the placement of both graphs is (the `entities` persistence of their entities, see [Enabling persistence](#enabling-persistence-enablepersistence--enablemultidevicepersistence)). A graph defined in YAML saves nothing by default: a curve dropped onto it, or taken out of it, is saved where it was before the drop, so a reload brings both graphs back as they were — nothing duplicated, nothing lost. Dropped back into its own graph, the curve is saved there again.

#### Reordering curves within a graph

A curve's label dragged left or right reorders the curves of its graph; the order is kept in the Home Assistant user's account.

#### Reordering graphs

A graph is moved by dragging its ⠿ symbol, at its top left (its box, with the padlock): dropped onto another graph, where it goes depends on where along that graph's height, as the line shown says (green with a chain icon: into that graph's group):
- **A graph alone** — by quarters: above it, outside a group; above it, linked to it; below it, linked to it; below it, outside a group;
- **The first or the last graph of a block** — by thirds: outside the block on its free side; above it, in the block; below it, in the block;
- **A graph inside a block** — by halves: above it, in the block; below it, in the block.

On a touch screen, tap the ⠿ symbol, then press it again right away and drag. The order is kept in the Home Assistant user's account.
- **A click** — on the same zone, toggles the Y axis lock (once no second click follows: a double-click takes the graph out of its block, see [Linked graphs](#linked-graphs));
- **Its room** — the handle, the padlock and the chain icon of linked graphs keep only the room they need beside the legend's first line; on a narrow card none: each is drawn in a small box of the card's background over the legend's labels (or a timeline's rows) — on the box, a gesture is theirs; beside it, on a label, the label's.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-graph.png" alt="A graph dragged by its ⠿ zone: the line shows where it goes" width="910">

Linked graphs (same group, chain icon) always form one solid block: a graph dropped between two of them joins it, and moving one of them onto another graph moves the whole block along, keeping its internal order. Moving a graph within its own block just reorders it there; dropped outside it, it leaves it.

Dragged near the top or bottom edge of the screen, a graph or a curve scrolls the page, to reach the graphs out of sight.

#### The graph menu, cut and paste

A long-press (or a right click) on the ⠿ zone of a graph opens its menu, titled with the graph's `title` — or, without one, with the first two words of each curve's name (a word: two letters or digits at least — the `:` of an attribute's curve, `salon : Current…`, is kept but not counted), each start once. It is one zone: a click there toggles the Y axis lock, a double-click takes the graph out of its block, a drag moves the graph, a long-press opens the menu — so that what a gesture does there is also in a menu:
- **Add ▸** — an entity added to this graph: the same field as the card's *Add an entity* (its attributes ▸, a `*` pattern and Enter for every entity it shows), then the display types this graph can show it as. The graph takes it as a curve dragged onto it: one the graph already shows, or a state that isn't a number on a graph other than a timeline, is refused (⊜ struck out, greyed, its tooltip saying why); one shown in another graph is added as a second curve (⊜), as from the card's field; the menu widened while it's open;
- **Display ▸** — open with the menu (*Behavior* when *Display* isn't shown): the display types that fit every entity of the graph, the one they all share in bold: chosen, every entity of the graph is shown that way, saved with each, and the graph stays one graph, in its place (three curves made a timeline: one timeline of three rows). Not shown when one of them can only be a timeline;
- **Appearance ▸** — as in the curve menu (its color aside, but for a graph of arrows), for all the graph's curves at once: a switch on, or a value in bold, when all of them have it; and *Alignment ▸* (*Auto*, *None*, *Left*, *Justified*: see [Two Y axes](#two-y-axes)), for any graph, *SI multiples ▸* (*Common (graph)*, *Per curve*: `siHarmonizeMultiple`, see [3. How it's written](#3-how-its-written));
- **Interpolation ▸** — the algorithm for all the graph's curves in *Curve* or *Smart* mode (the only ones it applies to), in bold when they all share it; shown when the graph has such a curve;
- **Behavior ▸** — *Tooltip ▸*, *Cursor ▸* (see [The cursor line](#the-cursor-line)) and *Y axis ▸* for all its curves — in it, *Locked* (a switch, as a click on the padlock — not on a timeline or arrowline graph, which have no lock) —, *Merge back* (a linked graph put back into the one above, as a click on the chain icon), *Link to the graph above* (its block joins the group above), *Unlink from the graph above* (as a double-click on the chain icon), *Take out of the group* (as a double-click on its ⠿ zone), *Cut* (the graph moved elsewhere, as a drag of its ⠿ zone), *Delete* (a graph added from the card, as two clicks on its × button);
- **Export ▸** — *History*, *Statistics ▸* (by the period chosen), *Live* and *Entities list*, as the [options menu's](#exporting-data-as-csv), for the graph's own entities, and *YAML ▸* (*Simplified*, *Complete*): the graph's YAML (see [Exporting the configuration as YAML](#exporting-the-configuration-as-yaml));
- **Reset ▸** — *Keep my additions ▸*, *Initial configuration ▸*, as the [options menu's](#the-options-menu), for the graph's group only (the graphs it's shown in).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-graph.png" alt="A graph's menu, Behavior open" width="918">

*Cut* is also in the *Behavior* submenu of the curve menu (a curve's, a timeline entity's). Once something is cut, the ⠿ zone of every graph shows where it can go, instead of the ⠿ symbol and the padlock:
- a curve or an entity: 📋 — click it to paste it into that graph, at the end of its legend, exactly as a drop there (same rules: any graph for an entity whose state is a number — shown the way that graph shows its entities —, a timeline only for one whose state isn't; saved only when both graphs are);
- a graph: ↓ 📋 ↑ — ↓ inserts it below that graph, ↑ above it, as a drop at its bottom or top edge; a swipe down or up on them does the same (on a touch screen, that swipe doesn't scroll the page); a block of linked graphs moves as a whole.

A choice that isn't possible is greyed and struck through in red; clicked, it says why, and the cut goes on. ✂ marks the graph it was cut from — clicked, the cut is cancelled. As for the labels, a click just beside a button counts as on it, and one about halfway between two does nothing (the cut goes on). A click clearly away from them, anywhere else on the card or the page, or Escape, cancels it too.

#### Timeline and arrowline entity management

The entities of timeline and arrowline graphs are handled the same way:
- **Double-click** — on an entity's label, takes it out into its own graph, right below;
- **Long-press** (or right click) — on its label, opens the [curve menu](#choosing-an-entitys-display-type);
- **Drag** — its label onto another graph moves it there, of another type too for an entity whose state is a number (see [Moving curves between graphs](#moving-curves-between-graphs)); up or down, reorders it in its graph (on a touch screen, tap it, then press it again right away and drag);
- **Click** — on a label cut short, shows its full name in a tooltip.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-timeline.png" alt="A timeline row's menu" width="918">

A drag shows a ghost of what is moved and a line where it goes; every change is kept in the Home Assistant user's account.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-row.png" alt="A timeline row dragged onto another graph" width="910">

### Legend / entity labels

- **A click on the name** — hides the entity, its name struck through (once no second click follows: a double-click takes the curve out); another click shows it again. Kept on this device only, as the card's persistence options say — never synced across devices, as its points shown (`showPoints`);
- **A click on the value** — `(400 W)` at the end of its label, or its value over the graph (`showState`): opens Home Assistant's dialog of the entity, with the [info panel](#info-panel--replacing-the-ha-more-info-popup) when it's on; so does *Info* in its menu — *Info ▸* for an attribute or a [lowpass_dt](https://github.com/Cook23/lowpass_dt) entity, offering the entities involved;
- **Hidden when the card opens** — `hidden: true`, on the entity, its item, in `entityOptions` or on the card (see the complete example of [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs)).

A text shortened or hidden — a legend's label shortened, a timeline's row name cut, a timeline's state too long for its bar — is shown in full where it is while hovered; a click or a tap on a row name or on a legend label shows it too, for a while.

- **Double-click** — on a label, takes its curve out into its own graph (see [Ungrouping a curve](#ungrouping-a-curve));
- **Drag** — a label left or right reorders the curves of the graph; onto another graph, moves its curve there (see [Moving curves between graphs](#moving-curves-between-graphs)).

`legendVisible: false` removes the labels:

```yaml
type: custom:history-explorer-card
legendVisible: false
```

`legendVisible: auto` (on the card; `look: mini`'s default) shows a graph's legend only when it has several labels in it, as mini-graph-card does: a graph of one curve has none — its name is in the graph's header (see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look)).

On an entity, `legendVisible: false` leaves only that entity out of the legend: its curve is drawn, the other labels take its room.

`legendPosition: left` (on the card or an item; default `top`) puts the labels in a column left of the left Y axis' labels, in the room they leave (widened by `labelAreaWidth`), the plot keeping its width, starting below the handle and the padlock: one label a row, with its color's mark, on two lines when too wide, cut with '…' when still too wide; too many rows for the graph's height, one line each, shortened; still too many, the last row '…', the labels it hides shown on a hover or a click. The labels are centred in the column's height; with room to spare, their rows spread — their spacing at most doubled — toward two thirds of it. The left axis' unit stands right of the labels, half a line from its graduations. A label is dragged up or down to reorder the curves:

```yaml
type: custom:history-explorer-card
legendPosition: left
labelAreaWidth: 160
```

**Names** — Home Assistant names an entity of a device with the device's name and the entity's (`Channel 2 Électrolyseur Piscine`, the device `Channel 2`); a device may hold entities of other functions than its name says. The entity's own name is the one Home Assistant gives it without the device's; a device's main entity keeps the full name. `nameMode` (the card, `entityOptions`, a graph, an entity) chooses the name a curve is shown with:
- **`auto`** — the default: the entity's own name (`Électrolyseur Piscine`); the full name where two different entities of the card would have the same (letters and digits compared, case and accents ignored), unless they are of the same device;
- **`entity`** — the entity's own name, always;
- **`device`** — the device's name (`Channel 2`), always; an entity without a device keeps its own;
- **`full`** — Home Assistant's name, the device's and the entity's.

The entity selectors (*Add an entity*, a graph's *Add ▸*) list by type, then device, whatever `nameMode`: a device's name, then its entities' own names.

The names are read again from Home Assistant each time the card is shown (see [Adding entities](#adding-entities)): an entity renamed since shows its new name — in the legend, a timeline's rows and the graph's header —; a `name:` set in the YAML stays.

```yaml
type: custom:history-explorer-card
nameMode: entity            # the curves: the entities' own names
entityOptions:
  - match: sensor.plug_*
    nameMode: full          # these: the device's name and the entity's
```

#### Showing current sensor values

In line and bar graphs, each label shows the entity's current value; `showCurrentValues: false` leaves it out:

```yaml
type: custom:history-explorer-card
showCurrentValues: false
```

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/current-values.png" alt="The current value beside the label" width="412">

### Y axis scaling

The Y axis fits the values shown: its padlock open, in green; locked, closed, in red (the theme's green and red).

A click on the padlock — or the *Behavior ▸ Y axis ▸ Locked* switch in the [graph menu](#the-graph-menu-cut-and-paste) — locks the Y axis on its current range; a drag or a zoom of a Y axis locks it too, on the range it's moved to. The lock and its range are kept on this device, as the card's persistence options say — as a hidden curve (see [What is kept, and where](#what-is-kept-and-where)). A second click brings back the graph's default scale:

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/y-lock.png" alt="The Y axis padlock" width="532">

**With Shift** — a drag on a graph moves it both ways, the time and the Y axis together; the wheel zooms the Y axis. Moving the Y axis locks it; a click on the padlock brings back its default scale.

**On the labels** — with a mouse, a drag on the Y axis' label area, beside the plot, pans the axis; the pointer turns to `↕` over it.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-yaxis.png" alt="The Y axis dragged: the curves move up" width="910">

**Labels inside the plot** — with a card narrower than 300 px, `yLabels: inside` or `look: mini`, the Y axis zone is a column along the labels, as wide as their boxes and the pointer's precision more. There, as on the ⠿ zone, the gesture decides: a drag moves the axis (with a mouse at once; with a finger or a pen, after a tap then a second press right away), a click, a long press or a hover is for the curves (tooltip, points, the point hovered).

**Showing the labels** — `labelsLeft` for the left axis, `labelsRight` for the right one, on the card, in `entityOptions`, on an item or on an entity (for its graph); `look: mini` gives `hover` to both:
- `true` — the default;
- `false` — no labels nor unit, the plot taking their room, no drag there to move the axis;
- `hover` — shown while the pointer is over the graph, fading in and out; on a touch screen, a tap on the graph shows them for 3 s; hidden, they keep their place, and a drag there still moves the axis.

**On a touch screen** — the same Y axis zone is a touch target: tap it, then press it again right away (within the long-press duration) and drag (a swipe on it scrolls the page). Two fingers on a graph zoom and pan: spread or pinch them vertically to zoom the Y axis around them — what is under the fingers stays there —, horizontally to zoom the time (by the same steps as the zoom buttons), and move them together to pan the time and the Y axis.

By default, the Y axis of a line graph fits its curves (see [The automatic scale](#the-automatic-scale)). A margin can be added below and above them, to give some headroom: where a curve comes within half a step of the axis' end, the axis takes one step more (bar graphs never get it):

```yaml
type: custom:history-explorer-card
axisAddMarginMin: true   # margin below the curves (default false)
axisAddMarginMax: true   # margin above the curves (default false)
```

`ymin`, `ymax` and `ystepSize` set the Y axis' range and its step, each on its own (the step alone, the range left automatic) — on an item, for the entities added from the card, or by device class:

```yaml
graphs:
  - type: line
    options:
      ymin: 0       # the Y axis' bottom when the card opens, and when the padlock is unlocked
      ymax: 40      # its top, the same way
      ystepSize: 5  # a label every 5
      ylock: true   # no pan nor zoom of the Y axis by hand
```

Every bound, step and range — `ymin`, `ymax`, `yrange`, `ystepSize`, their right axis' ones — is in **the unit of the curve's values**: Home Assistant's, or its `unit` option's (see [A value, its unit, how it's written](#a-value-its-unit-how-its-written)). Never the multiple the axis is written in: for a sensor in W, `ymax: 15000` is 15 000 W, its axis graduated up to 15 kW. On an axis of several curves in W and kW, the unit of the first one.

`ystepSize` sets the step between the Y axis' labels — unless, at the graph's height, they would overlap: the axis then takes its automatic step, and a warning in the browser's console says so (`ystepSize: 5 — ignored on graph '…'`). Without `ystepSize`, the axis takes the tightest round step (1, 2, 5, 10, 20…) its labels have room for, 0.01 at least and with 4 significant digits at most.

`ymin` and `ymax` set the Y axis' range when the card opens, and the range the padlock brings back; the axis can still be moved by hand — unless `ylock: true`.

`ylock: true` stops every change of the graph's Y axis by hand — a drag of its labels, a pinch, Shift + drag — with any pointer; the padlock is unchanged. For a graph whose Y range means something, not to be moved by mistake.

More examples: [Entity options](#entity-options), and the complete example of [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs).

#### The automatic scale

The automatic Y axis of a line or bar graph works like an automatic gain in audio:
- **What is drawn** — it always shows all that is drawn in the window — the curve, its min/max band only when it's shown (`showMinMax`) —, and the nearest one on each side where a curve crosses the window's edges;
- **Bars from 0** — an axis with bars always shows 0: their heights compare. `ymin` cuts them;
- **Around the window** — it takes into account what is on each side of the window, the more as it is near (see [What counts around the window](#what-counts-around-the-window)): a pan towards a spike makes the axis grow before the spike shows, and the noise of a quiet hour doesn't fill the graph;
- **Growing, narrowing** — it grows at once whenever it must, so that a curve never goes out of it; it narrows only when what it holds fills less than half its height (by default) — during a drag or a pinch, one step at a time, at most one each quarter of a window the time moved (a small pan to and fro keeps it); once the gesture ends, at once as far as it has to;
- **Round values** — its ends and labels fall on the tightest step of 1, 2, 5 × 10ⁿ whose labels fit the graph's height, with 4 significant digits at most: the axis moves from one tick to the next, never between — a scale that slid with the curve would hide which of the two moves. A logarithmic axis does the same, in decades.

`yScaleSteadiness` sets the balance between seeing what is shown well and a steady scale, in %, from 0 to 100 — on the card, in `entityOptions`, on an item or on an entity (for its graph); `yScaleSteadinessRight`, the right axis' own (else `yScaleSteadiness`):
- **0** — nothing outside the window shown counts: the axis follows exactly what is shown, at every move, during a drag too;
- **50** — the default;
- **100** — what is around the window counts the most, and the axis only grows.

What the axis holds fills at least 100 − `yScaleSteadiness` % of its height.

```yaml
type: custom:history-explorer-card
yScaleSteadiness: 25        # every graph: what is shown first
graphs:
  - type: line
    options:
      yScaleSteadiness: 75  # this graph: a steadier scale
    entities:
      - entity: sensor.outside_temperature
```

##### What counts around the window

With `c` = `yScaleSteadiness` / 100, everything is continuous, without any threshold:
- **How far** — on each side, `D = c × 2 × (window + 3 days)`, a month at most. The 3 days: a house has its own cycles (heating, day and night, weekdays), whatever the window shown;
- **By the hour** — each hour there has its mean and its real minimum and maximum, as Home Assistant's hourly statistics: from the history where it's loaded, else from the statistics;
- **As it is drawn** — where the window's points are values as recorded (a short window, a sensor that seldom speaks), an hour's real minimum and maximum count whole; where they are means of several values (a long window), only as far as such a mean goes, unless the min/max band is drawn (`showMinMax`: on the sides it shows). Between the two, by the part of the points that are means;
- **Its excess** — how far it goes beyond the values shown, upwards and downwards apart: `a`, its mean's; `b`, its real maximum's (minimum's, downwards); 0 where it doesn't;
- **Its weight** — `w = 1 − distance / D`: 1 at the window's edge, 0 at `D`;
- **The share of the real peaks** — `s = c + (1 − c) × w`: at the window's edge, the real minimum and maximum alone, so that nothing jumps when a peak comes into the window; the further, the more the hour's mean — a peak of a few seconds counts little there, one that lasts counts much; at 100, the real minimum and maximum everywhere;
- **What is kept** — `w × ((1 − s) × a + s × b)`, the largest of all the hours, on each side of the axis: added to the values shown.

A heater at 36 W in the window shown (1 hour), a peak of 8 kW lasting 10 seconds (its hour's mean: some 60 W) — what the axis goes up to:

| `yScaleSteadiness` | Looks at, on each side | The peak just before the window | A day before | 2 days before | 5 days before |
|---|---|---|---|---|---|
| `0` | nothing | 36 W | 36 W | 36 W | 36 W |
| `25` | 1.5 days | 8 kW | 1.4 kW | 36 W | 36 W |
| `50` | 3 days | 8 kW | 4.5 kW | 1.9 kW | 36 W |
| `100` | 6 days | 8 kW | 6.7 kW | 5.4 kW | 1.5 kW |

The same with a peak lasting the whole hour, at `50`: 8 kW, 5.4 kW, 2.8 kW, 36 W.

The only limits:
- **a month** on each side — what is loaded around the window; further, the axis would change as the data comes;
- **0.01** — the smallest range shown, in the unit written on the axis: nothing smaller means anything in a house; `yrange` sets another one;
- **4 significant digits** — the graduations' (`9 999`, `12.34`), as the values shown;
- **A pixel** — a curve going past a graduation by less than a pixel doesn't bring one more: -5 W on an axis of 20 kW leaves it at 0.

The hourly statistics over `D` are asked as the card opens (72 rows by sensor and side for an hour shown, at 50). Without statistics (no `state_class`, or turned off), only what is loaded counts: the window alone at first, its sides once they're loaded (see [Long term statistics](#long-term-statistics)). Bars, stacked curves and angles: only what is shown.

A side fixed (`ymin`, `ymax`), set by hand (the padlock, a drag, a pinch) or locked (`ylock`) stays as it is; soft bounds and `yrange` are reached as usual (see [Bounds](#bounds)). A `stateMap`'s axis keeps its states' places.

#### Bounds

A bound written with a `~` is soft: the axis reaches it, and goes past it where the values do — `ymin: ~0` shows 0 at least, and a negative value below it. `yrange` is the smallest range the axis shows: a nearly constant sensor isn't drawn as if it varied a lot; the range is widened on the sides that aren't fixed (on both, evenly, when neither is), never across 0 when the values don't cross it — a sensor at 0 shown from 0. A side set by hand — the padlock, a drag, a pinch — is kept as it is.

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    options:
      ymin: ~0          # 0 at least, lower when the values go lower
      yrange: 5         # at least 5 units from the bottom to the top
      logarithmic: true # a logarithmic axis
    entities:
      - entity: sensor.outside_temperature
```

`logarithmic: true` draws a line graph's Y axis on a logarithmic scale (values above 0); a drag, a pinch or Shift + wheel move and zoom it evenly, as it's seen.

#### Two Y axes

Line and bar graphs have up to two Y axes. `yAxis` decides when a second one is used — the only difference between its three automatic modes:
- **`auto-unit`** (the default) — when the graph holds several groups of units (a power in W and kW is one group, a temperature another);
- **`auto-scale`** — when a curve would be shown at least ten times higher on an axis of its own than on the one it shares with the curve of the largest amplitude, as the axes would be graduated: a flat curve, or one its own axis wouldn't enlarge, stays; the curves come back on one axis once that gain falls under three;
- **`auto`** — either;
- **Two multiples of one unit** (`mW` and `kW` given by `siConversionFactor`) — never on one axis, whatever the mode.

Once a second axis is used, the curves are shared the same way, whatever the mode:
- **One group of units** — the curve of the largest amplitude on the left; each other one on the right when it would be shown ten times higher there (back on the left under three);
- **Two groups** — the first on the left, the second on the right, each with its own scale; in the legend, each curve's color mark is a triangle pointing to its axis, ◀ or ▶ (a dot with one axis);
- **More groups** — shared between the two axes by their usual amplitude: the small ones on one axis, the large ones on the other (split where two neighbouring groups' amplitudes differ the most), the axis with more curves on the left — as many: the first curve's. Decided once their values are shown (on the left meanwhile), then kept. Each axis' title lists its units, separated by " / " (`% / °C`);
- **When** — decided again at the end of each change of the time window, its values loaded: never during a gesture, nor while the window follows the present, nor while the padlock is closed (sides and units as they are);
- **Chosen by hand** — *Behavior ▸ Y axis ▸* in a curve's menu (or a graph's: all its curves) puts it on the left or the right axis, saved with it;
- **`yAxis`** — `left` or `right` on an entity (or in `entityOptions`) puts it on that side whatever its unit; on an item, a `group:` or the card, every curve that doesn't set its own — `yAxis: left` on the card keeps every graph on one axis, `yAxis: auto-unit` on an entity brings back the automatic choice;
- **Graduations** — the left axis leads: it is graduated for its own curves, and the right one adapts to it. The left one takes one graduation more, at most, where the right curves gain more height than the left ones lose. The right graduations are spaced like the left ones, and several fall level with them. When the left axis shows its 0, the right one's 0 is level with it, unless that would flatten the right curves to less than half their height. So swapping the curves' sides changes how they are drawn: put on the left the curves whose scale and 0 matter most. A bound, a step or the padlock comes first;
- **Shared settings** — `ymin`, `ymax` and `ystepSize` apply to both axes.
- **Graphs aligned** — `alignment` (on the card, in `entityOptions`, on an item, a `group:` or an entity, for its graph — or *Appearance ▸ Alignment* in a graph's menu or the card's) lines up the plots of the graphs that need it, and of those only — the card uses its room in this order: what you set first; then, by default, the curves' plot as large as possible, for the curves to be readable; then curves lined up to be compared by eye, those meant to be compared — a group's; then lined up to look good. A graph keeps on a side the room of the Y axes of the others it lines up with there, never more. It lines up the elements of one level: the graphs of a block of [linked graphs](#linked-graphs) with each other — `justified`, set on a graph of a YAML `group:` only —, and the blocks, each as one graph, and the graphs alone with the others that line up there too — `auto`, the default: `justified` on a card 1000 px wide or more, else `none` (the curves' room first); `none`: neither side; `left`: the left side; `justified`: both, the only one where the same time is always in line from a graph to the next, a graph without a right axis keeping the room of one when another has one, a timeline's or arrowline's too. The time axis' labels keep no room: a label at the plot's very edge that doesn't fit isn't shown.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/two-y-axes.png" alt="A power on the left axis, a temperature on the right one" width="912">

The right axis takes `yminRight`, `ymaxRight` and `yrangeRight` when they're set, else `ymin`, `ymax` and `yrange` like the left one; `labelsRight` shows its labels, as `labelsLeft` the left one's (see [Y axis scaling](#y-axis-scaling)).

Dragging the label area of one axis — left or right — pans that axis only. Shift + drag, Shift + wheel and the two-finger pinch move and zoom both axes together — Shift + wheel each around its own middle, the pinch around the fingers —, so the curves keep their positions relative to each other; the padlock locks and releases both.

### Menus

A long-press — or a right click — opens a menu: on a curve's or a row's label (its [curve menu](#choosing-an-entitys-display-type)), on a graph's ⠿ zone ([the graph menu](#the-graph-menu-cut-and-paste)); the ▾ button beside the entity selector opens the options menu. Every action of a gesture is also in a menu.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-curve.png" alt="A curve's menu, Appearance open" width="918">

- **Choosing** — click an item, or Enter on it; → opens a line's submenu, ← or Escape goes back. Enter goes on through the submenus of one line, never taking an action: only Enter on it, or a click, does. A click on a line closes the submenu another line opened (a line with a submenu then opens its own).
- **Highlight** — the line under the pointer, the keyboard's, under a light veil of the text's color; a menu unfolds as it opens.
- **Applied at once** — a choice that changes what the menu shows (a display type, an interpolation, a look, a switch) is applied, and the menu stays open half a second showing it, then closes; another choice meanwhile is applied too, and the half second starts again. An action whose result is elsewhere — *Separate*, *Merge back*, *Cut*, *Delete*, *Info*, a test, *Color* (the picker takes over), a type for an entity being added — closes the menu at once.
- **Switches** — a line with its name and Home Assistant's switch on its right: green and on the right when on, red and on the left when off; toggled by a click on the switch, or Enter on its line — not by a click on its name.
- **Reopened** — less than 10 s after it was closed, a menu opens the submenu it had open (a new entity's always opens on *Display*).
- **Scrolling**:
  - a menu follows what it was opened from (a curve's label, a graph's ⠿ zone, the entity field, the ▾ button), its submenus with it, when the page, the dialog or the panel scrolls, even under a sticky toolbar; a submenu follows its line when its menu scrolls;
  - each shows in its zone — a menu, the screen minus what covers it (a sticky toolbar, the page's header); a submenu, its menu at the top and that zone at the bottom: what goes past is masked;
  - the menu closes once its first line is wholly out (a submenu opened from a first or last line isn't closed by the least scroll).
- **Widths** — a menu is wider than each of its submenus, so its lines stay readable beside the one open, the last line's too; on a card or a screen too narrow, the menu opens without any submenu. Each submenu takes its own width; when the last one lacks room, it's taken from the ones over it — down to two or three characters of their lines, the menu's first —; only then are its own lines cut ('…'). Spare room is shared equally between the menu and its open submenus. Every menu does so, the entity selector's too.
- **Heights** — a menu opens down from what opened it (a submenu, level with its line), or up when there's more room above; no taller than its room nor half the window, its lines scrolling past that. Menus are over everything of the card, a curve's tooltip aside.
- **A new display** — the screen turned, the window resized: every menu open is placed again, its width, side and height as the new display allows.
- **Closing** — a menu closes once the focus leaves it and its submenus (the keyboard's Tab), or a click or a touch out of them — even when the focus wasn't given back to the page (back in the app after leaving it with a menu open).

#### The options menu

The ▾ button beside the entity selector opens the options menu, in submenus:
- **Display ▸**, **Appearance ▸** (its color aside), **Interpolation ▸**, **Behavior ▸** (*Tooltip ▸*, *Cursor ▸*, *Y axis ▸*) — as in a graph's menu, for every curve of the card at once: the value all of them share in bold, a switch on when all of them show it; a choice in the card's menu, a graph's or a curve's applies to every curve it concerns, the last one made winning;
- **Export ▸**:
  - *History* — the history of the entities shown, over the time window shown, as a CSV file (a floppy disk icon before it);
  - *Statistics ▸* — their statistics, for the period chosen in its submenu: *5 min*, *Hour*, *Day*, *Week*, *Month* (see [Exporting data as CSV](#exporting-data-as-csv)), as a CSV file (a floppy disk icon before each);
  - *Live* — every value kept on this device of the entities [not recorded](#entities-not-recorded), as a CSV file (a floppy disk icon before it);
  - *Entities list*, *All entities list* — the entities shown, or every entity the selector lists, as a CSV file (a floppy disk icon before each — see [Exporting data as CSV](#exporting-data-as-csv));
  - *YAML ▸* — *Simplified*, *Complete*: the card's YAML, saved to a file and copied to the clipboard (a floppy disk and a clipboard icon before it — see [Exporting the configuration as YAML](#exporting-the-configuration-as-yaml));
  - *Import YAML* — a YAML file's graphs added to the card (a floppy disk icon before it — see [Exporting the configuration as YAML](#exporting-the-configuration-as-yaml));
- **Reset ▸** — on the whole card (a graph's menu: on its group only):
  - *Keep my additions ▸* — the YAML's curves back as the YAML declares them, what was made from the card kept: a YAML curve in its YAML group, or deleted, back at its YAML place; a curve added from the card, or a YAML curve moved to another group, kept where it is, with what the card can set; the groups added from the card, the time range and the magnifier unchanged;
  - *Initial configuration ▸* — back to the YAML: the curves added from the card removed, every change made from the card forgotten (their order, display, interpolation, colors, splits, hidden curves, points), a YAML curve moved to another group back in its own; on the whole card, the YAML's time range and magnifier too;
  - each confirmed in a submenu (*Confirm* / *Cancel*, Cancel marked: Enter changes nothing; ← or Escape close it); confirmed, the card's complete YAML is saved to a file (see [Exporting the configuration as YAML](#exporting-the-configuration-as-yaml)), then the result shown, saved nowhere until a window, *Keep this configuration?*, says so: *Confirm* saves it as any change; *Cancel*, selected, shows the card again as it is saved. Unanswered, nothing is saved, nor any change made meanwhile;
- **Global ▸** — what applies to every card of every dashboard, on every device: *Enhanced native history*, a switch turning the info panel on (green) or off (red) — see `defaultInfoPanel` —, and the [gesture settings](#gesture-settings), entered right in the submenu.
- **Tests (beta) ▸** — diagnostics run where the card is shown (browser, Home Assistant app), to report what that system gives the card; a report can be copied or sent as a GitHub issue, with the device, the system and the browser or app used:
  - *Pen events* — what the browser reports of a pen (hover, its button, a long press), on three test zones;
  - *Performance* — what the card costs on this device, with its entities and its Home Assistant:
    - what they run on — Home Assistant's version, installation, hardware, memory, disk and database (an administrator's account tells it); this device's model, system, processor, memory, graphics and screen; the browser or the Home Assistant app;
    - each statistics probe's verdict, with what it found — when, the values of the entity's last hour, its intervals under 4 minutes, the shortest;
    - the card as it is — its graphs (those on the screen told), its points, which statistics are valid;
    - its graphs drawn again — the card's work (the rows read from the cache, the points worked out) and Chart.js's, graph by graph;
    - the window loaded again from nothing — each request: its phase, its source, the time it asks, its entities (how many on the screen) and values, how long it waited and Home Assistant took;
    - the window moved — *<* and *>* three times each, a drag;
    - choices and gestures — a curve's look changed, every curve's (as the card's menu does), the cursor line and the tooltips on every graph, the pointer along a curve, with and without them, a zoom: each until the page is free again, its longest frame, its frames late, the graphs drawn (nothing saved meanwhile, the curves set back as they were);
    - the real time — each time the graphs are drawn again, what had them drawn (answers from Home Assistant, the window moved, the window or its settings changed, a graph come on the screen, a graph off the screen drawn after those on it); when the page froze;
    - on its own button, a return to the page after another app — what the card and Home Assistant's connection did until the graphs were drawn again: the card taken back, its graphs moved and shown, resized, each drawing and its cause.

Arrows move through it, Enter or → opens a submenu, ← or Escape goes back.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-options.png" alt="The options menu, Export open" width="919">

### Exporting data as CSV

*Export ▸ History* — or *Export ▸ Statistics ▸* and a period — of the options menu (▾ beside the entity selector) exports the values of the entities shown, over the window shown, as a CSV file; a graph's own entities from the same *Export ▸* in its menu (a long-press on its ⠿ zone), a curve's own entity from its menu (a long-press on its label) or the info panel's.

*Export ▸ Live* exports every value kept on this device of the entities Home Assistant doesn't record (see [Entities not recorded](#entities-not-recorded)), whatever the window shown, each at the time it was heard; greyed without any.

*Export ▸ Entities list* exports those entities, *All entities list* (the options menu's) every entity the selector lists: one line each — its device, its friendly name, its entity id, its integration, its device class, its state class, its unit, its state — and the type the selector lists it under. The file is named `Entities` and the time (`Entities - 2026-12-15 14-55.csv`).

Home Assistant's recorder keeps two kinds of statistics, for the entities with a state class: every 5 minutes (short-term, kept as long as the history — the recorder's `purge_keep_days`) and every hour (long-term, kept for ever).
- **The periods** — *5 min* exports the first, *Hour* the second; *Day*, *Week* and *Month* are computed by Home Assistant from the hourly ones;
- **In italic** — the period chosen last, kept on this device whatever the persistence options (see [What is kept, and where](#what-is-kept-and-where)), else `csv.statisticsPeriod`; a change of `csv.statisticsPeriod` in the YAML wins (the last one to speak wins);
- **In bold** — a period already loaded by the card over the whole window: exported at once.

**The counts in brackets** — each line says how many of the entities exported may have values within the window, at least in part (*History (3)*, *Statistics (2) ▸*, *Hour (2)*), a line greyed when it's certain that none has:
- **What tells it** — what the card has loaded, and Home Assistant's recorder: its hourly, daily, weekly and monthly statistics come from the same long-term statistics; its 5-minute ones are kept as long as the history; it lists the entities it has statistics of — one without a state class any more too, its former ones kept —; attributes have none. What can't be told yet is asked quietly once the window is loaded;
- **Every statistics Home Assistant has** — exported, even those the card doesn't draw (see [Only valid statistics](#long-term-statistics)), or with `statistics.enabled: false`. An entity with history has its 5-minute statistics too, and the other way round;
- **In doubt, never greyed** — not asked yet, still to come, Home Assistant busy or restarting. An export with nothing says *No data for this period*, a failed one *Export failed, try again*, without a file;
- **What is exported** — the values the curves show: an attribute's curve exports the attribute's values, not its entity's state; a series without a value within the window is left out; a series' history begins with its state in force at the window's start, its statistics with the period that start is in (over a few hours, *Day* gives that day);
- **What is asked** — the card takes what it has loaded and asks Home Assistant only for the days it lacks — the history with its attributes (`exportAttributes`), all of it.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-export.png" alt="The options menu, Export open" width="485">

The CSV is set with these options, all optional:

```yaml
type: custom:history-explorer-card
csv:
  separator: ';'            # the column separator — default ','
  timeFormat: 'DD/MM/YYYY'  # the time format — default 'YYYY-MM-DD HH:mm:ss'
  statisticsPeriod: hour    # Export ▸ Statistics ▸'s default period: 5minute, hour, day, week or month — default hour
  exportAttributes: true    # the entities' attributes too, in columns of their own — default false
  numberLocale: 'en-US'     # the numbers in this locale's format — default: as the database holds them
```

A value missing leaves its cell empty (a value of 0 is written 0); a cell holding the separator, a quote or a line break is quoted, its quotes doubled.

---

## Detailed configuration

### Graph types

#### Bar graphs for total increasing entities

An entity that is a total (increasing, or net metering) — the energy, the water or the gas consumed, the rainfall, the data used on a network — is shown as bars, each the total of an interval: 10 minutes, 30 minutes, an hour, a day, a week (from Monday) or a month, chosen on each graph at any time.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/bars-interval.png" alt="Rain by the hour and by 10 minutes, each graph with its interval" width="772">

A bar graph is the `bar` type, for the entities added from the card and the YAML's alike. When an entity is added from the card, the display types put *Bar* in bold for energy, gas, water or volume that adds up (state class `total_increasing`, or `total` with such a device class or unit); any other entity can be shown as bars by picking *Bar*, or with `type: bar`.

The interval button, at the top right of the graph, opens the menu of the bars' intervals — on the legend's first line, before the `×`; when the legend's first label doesn't fit beside it, centred between the handle (or the padlock) and the `×`, the legend starting on the next line.
- **Several intervals** — the same entity can be added several times, in separate graphs with different intervals;
- **Raw** — shows the bar entities' raw data as curves; an interval chosen again turns them back into bars;
- **`interval`** — the default interval, `hourly` unless set: `10m`, `30m`, `hourly`, `daily`, `weekly`, `monthly` or `raw` (*Raw*).

`sensor.rain_amount` added from the card, shown as bars of 10 minutes without picking *Bar* in the curve menu:

```yaml
entityOptions:
  sensor.rain_amount:
    type: bar
    color: '#3e95cd'
    interval: 10m     # 10m, 30m, hourly, daily, weekly, monthly or raw
```

An item of type `bar` can hold several entities, their bars side by side:

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/bars-side.png" alt="Two rain gauges, side by side, by day" width="712">

```yaml
graphs:
  - type: bar
    title: Rainfall
    options:
      interval: daily
      stacked: false
    entities:
      - entity: sensor.rain_amount
        scale: 0.5
      - entity: sensor.rain_amount
```

`barSpacing` — on the card, an item, an entity or in `entityOptions` (for its graph) — is the room between two bars, in pixels; without it, each bar leaves a small gap on both sides, in proportion to its interval.

##### Bars and curves on the same graph

A bar graph can also hold line entities: their curves are drawn over the bars, with their own line mode (`curves`, `smart`...). The interval and *Raw* only apply to the bars, and `stacked` only stacks the bars — curves are never stacked. This happens with a YAML graph mixing both (no `type:`), when a curve's display type is changed to bars (it stays in its graph), or when a curve is dropped onto it. An entity added from the UI never joins a graph of the other type on its own.

```yaml
graphs:
  - options:
      interval: hourly
    entities:
      - entity: sensor.energy_consumed      # total_increasing (kWh) → bars
      - entity: sensor.power                # measurement (W) → curve
        lineMode: smart
        siConversionFactor: 0.001           # written in kW, beside the kWh bars
```

Bars and curves follow the same rule: energy bars and a power curve, two groups of units, get an axis each — the bars on the left, the curve on the right. Compatible units (W and kW...) share an axis, converted automatically.

Set the `stacked` option to `true` to display the bars on top of each other rather than side by side (with two Y axes, the bars of each axis are stacked in a column of their own):

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/bars-stacked.png" alt="Two energies stacked, by day" width="652">

##### Net metering

A bar graph follows Home Assistant's `total_increasing` state class: a decrease of the value is a reset of the meter. A net metering sensor's total can decrease as it works. Totals that can decrease (net metering) are drawn with `netBars` (in `entityOptions` and in the YAML's graphs); net metered and total increasing sensors can be mixed in the same graph.

```yaml
graphs:
  - type: bar
    entities:
      - entity: sensor.net_meter
        netBars: true
        color:
          '-1000': red   # the negative bars red
          '0.0': green   # the positive ones green
```

**The `total` state class** — Home Assistant's `total` works much the same way: net metered `total` sensors are drawn with this option too. The card doesn't read `last_reset`: the bar right after a reset of the meter is wrong.

#### Timeline graphs

A timeline shows an entity whose state isn't a number, as a row of colored states. When an entity is added from the card, the display types put *Timeline* in bold for an entity whose state isn't a number (the only choice then), and for one without unit of measure that isn't a measurement.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/timeline.png" alt="A timeline: motion, a lock, a person" width="652">

`showTimeLabels: false` hides a timeline's or an arrowline's time labels, graph by graph — the plot taking their room, below and on its sides:

```yaml
graphs:
  - type: timeline
    options:
      showTimeLabels: false   # hide the time axis labels on this graph
```

By default a timeline shows the states as Home Assistant names them for their device class (`Open`/`Closed` for a door, `Detected`/`Clear` for a motion sensor). A state that is a number is shown in its unit (`19.5 °C`), in its row and in its tooltip. The raw states (`on`/`off`) or no text at all can be chosen instead:

```yaml
type: custom:history-explorer-card
stateTextMode: raw    # the raw states
                      # or: auto — the names of their device class (the default)
                      # or: hide — no state text
```

##### Customizing state colors

**Without `stateColors`** — a light grey for what isn't known, a medium grey at rest, a bright color when active; in a dark theme the same ones, darker. A state takes the color the tables below give its device class, else its domain, else the state alone; a state none of them names takes the first color named among its words, in the card's language or in English (`Jour rouge`, `light blue`), else the main color of its icon (🔴, ☀️), else a color worked out from its name — the same name, the same color, on every timeline (`stateColorSeed` gives other ones).

| State | Color |
|---|---|
| `unknown`, `unavailable` | light grey |
| `off`, `closed`, `idle`, `standby`, `docked`, `not_home`, `away`, `locked`, `disarmed` | medium grey |
| `on`, `open`, `home`, `playing`, `cleaning`, `mowing` | green |
| `opening`, `arriving` | light green |
| `closing`, `paused`, `buffering`, `locking`, `unlocking` | amber |
| `unlocked`, `leaving`, `arming`, `pending` | orange |
| `error`, `jammed`, `triggered` | bright red |

| Device class or domain | Its own colors |
|---|---|
| `battery`, `carbon_monoxide`, `gas`, `heat`, `moisture`, `problem`, `safety`, `smoke`, `tamper` | `on` bright red |
| `update`, `light` | `on` orange |
| `fan` | `on` light blue |
| `cover` | `stopped` yellow |
| `media_player` | `on` light green |
| `vacuum` | `returning` blue |
| `climate` | `heat` orange, `cool` blue, `heat_cool` purple, `auto` teal, `dry` amber, `fan_only` light blue |
| `alarm_control_panel` | `armed_home` green, `armed_away` teal, `armed_night` indigo, `armed_vacation` blue, `armed_custom_bypass` purple |
| `water_heater` | `eco` green, `heat_pump` blue, `electric` orange, `performance` deep orange, `gas` brown-orange, `high_demand` bright red |
| `sun` | `above_horizon` light blue, `below_horizon` dark blue |
| `weather` | `sunny` yellow, `partlycloudy` sky blue, `cloudy` grey-blue, `fog` taupe, `windy` aqua, `rainy` blue, `pouring` dark blue, `snowy` pale blue, `hail` lavender, `lightning` gold |

`stateColors`, in the card's YAML, sets the states' colors on the timelines — by entity, device class, domain or state alone: the *on* and *off* states of motion sensors and of door sensors can differ, though both are binary sensors. Colors are any HTML color, a color's name in the card's language (`rouge`), or a CSS variable as is (`--primary-color`, without `var()`).

**By device class** — the device class, a dot and the state: here, the *on* state of every door sensor blue, of every motion sensor yellow. The other device classes keep their colors, from a rule of the entity, of its device class or domain, or a global one, in that order (see below):

```yaml
type: custom:history-explorer-card
stateColors:
  door.on: blue
  motion.on: yellow
```

**By domain** — here, the *off* state of every binary sensor without a color for its device class purple, and the *home* state of the person domain green:

```yaml
type: custom:history-explorer-card
stateColors:
  binary_sensor.off: purple
  person.home: 'rgb(0,255,0)'
```

**By state alone** — for every device class and domain, as a last fallback: here, the *off* state of every sensor red, unless a rule of its device class or domain says otherwise:

```yaml
type: custom:history-explorer-card
stateColors:
  off: '#ff0000'
```

**Any state** — not only `on` and `off`: any raw state, a template's or an MQTT sensor's:

```yaml
type: custom:history-explorer-card
stateColors:
  sensor.Dry: tan
  sensor.Wet: green
```

**A default color** — of a domain, a device class or an entity, for its states without their own: here, the *bad* state of `input_text.air_quality` red, the *good* one green, and every other one yellow:

```yaml
type: custom:history-explorer-card
stateColors:
  input_text.air_quality.bad: red
  input_text.air_quality.good: green
  input_text.air_quality: yellow        # every other state of the entity
```

**The *multiple* state** — a virtual state of every entity: the states merged on a timeline, each too thin to be seen (see [Data decimation](#data-decimation)). Its color is set as any state's: by entity, device class, domain or globally.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/timeline-multiple.png" alt="States too short to see merged into one multiple block, its tooltip" width="552">

The random colors assigned to states not covered by `stateColors` are generated from a fixed seed. Another seed gives another set of automatic colors:

```yaml
type: custom:history-explorer-card
stateColorSeed: 42   # any integer — default 137
```

#### Compass arrow graphs

An angle — a bearing, a direction, the wind's — is shown as a row of compass arrows:

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/compass.png" alt="Wind gusts and the wind direction as compass arrows" width="712">

A compass arrow graph is the `arrowline` type, for the entities added from the card and the YAML's alike — examples in [Entity options](#entity-options) and in the complete example of [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs).

**Each arrow** shows its zone — the time under it, as wide as the space between two arrows: the mean of the values there, from the most precise data the card has for each column of pixels (the history where it's kept, else the statistics), each weighted by how long it lasts — the values measured there only, else the one still in force:
- a circular entity's direction (see [Circular values (angles)](#circular-values-angles)) has a circular mean, for its own period (350° and 10° give 0°, not 180°), by the same rule as every mean of an angle; an entity that isn't circular (`circular: false`), the mean of a number;
- with a length from an entity (`arrowLength`, below), the direction is also weighted by the length — a strong wind counts more than a weak one —: `arrowWeighting: length`, the default; `arrowWeighting: none`, by how long only. A value without a length there doesn't count in it; none with one: by how long only;
- the length is the mean of the length's values there.

The tooltip shows a column of pixels, as a curve's: the direction, then the length, each `min / mean / max` of the column (the value alone when, rounded, the three are the same).

**The extremes** — `showMinMax`, as a curve's band (see [Showing the min/max statistical range](#showing-the-minmax-statistical-range)): from the arrow's base, a light sector of a disc on each side, to the lowest and the highest direction of its zone around its own, its radius the longest length there, in the arrow's color; a whole disc about the arrow's middle where the direction turned a whole turn or more in its zone (the sun's azimuth over several days). Where the arrow's length isn't given, its sectors and its whole disc are 80 % of their size, as the arrow. What goes past the arrows' band, an arrow or its extremes, is cut. `max` is the clockwise side, `min` the anticlockwise one; `all` (or `true`) both; `statistics` / `history` both, only where the arrow comes from them.

**The arrows' length** — `arrowLength`, on the card, in `entityOptions`, on an item or on an entity:
- not set: every arrow 80 % of its whole length;
- a number from 0 to 100: every arrow that part of its whole length, in % (0: a point); out of 0 to 100, it's kept within, with a warning in the browser's console;
- thresholds on an entity's or attribute's value, as for `color` (see [Colors of curves and bars](#colors-of-curves-and-bars)), each giving a length from 0 to 100;
- an entity, or one of its attributes (`weather.home.wind_speed`): each arrow the mean of its values in the arrow's zone — the wind's speed with its direction:
  - its scale is chosen as the [automatic Y axis](#the-automatic-scale) chooses its top, with `yScaleSteadiness` at 50, from the entity's means over the time of an arrow's zone: the longest arrow in the window, those around it counted as an axis counts its peaks, at its whole length — about 80 % of the row's height —, 0 a point; a negative value is drawn by its absolute value;
  - where the entity has no value, the arrow is drawn 80 % of its whole length, its shaft dashed;
  - the tooltip shows its values, signed, in its unit, after the direction.

`arrowMax` sets the value giving the whole length, as `ymax` sets a Y axis' top: a number — fixed, no automatic scale, a larger value drawn its whole length —, or `~` and a number — soft: the whole length at least that value, more where the values go past it. The bottom is always 0.

```yaml
type: custom:history-explorer-card
graphs:
  - type: arrowline
    title: Wind
    arrowMax: ~50                          # the whole length: 50 km/h at least
    showMinMax: true                       # the directions' spread: a light sector each side
    entities:
      - entity: sensor.wind_bearing
        arrowLength: sensor.wind_speed     # each arrow as long as the wind is fast
        arrowWeighting: length             # (the default) the direction weighted by the speed
```

### Line appearance

#### Line modes

Four modes are available for line graphs:
- **`curves`** — cubic splines, smooth and natural-looking, for signals already filtered; by default a monotone cubic interpolation (Fritsch–Carlson), never overshooting — other algorithms with `interpolation` (see [Curve interpolation](#curve-interpolation));
- **`lines`** — straight segments between the values (a zero-tension monotone interpolation): the most faithful drawing of the raw data;
- **`stepped`** — the raw quantized data as a staircase;
- **`smart`** — described below.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/line-modes.png" alt="The same values in the four line modes" width="1287">

`lineMode` — `curves`, `lines`, `stepped` or `smart` — is set in the YAML, on the card:
- **Not set** — the curves of the items of `graphs:` are drawn as `curves`, and an entity added from the card gets `smart` (in bold in its display types);
- **Set** — it applies to both: with `lineMode: curves`, the entities added from the card get *Curve* in bold too;
- **For the items of `graphs:` only** — set it under each item's `options:` (or on each entity) instead.

```yaml
type: custom:history-explorer-card
lineMode: lines
```

The line mode can also be set on a YAML entity, and for the entities added from the card or device classes (see [Entity options](#entity-options)).

`showLine: false` draws a curve's points only, without the line between them (its points shown, unless `showPoints` says otherwise).

`fixedValue: true` (on an entity or wherever an option is set) draws a curve's last value in the window shown — in real time, its value now — flat over the whole window, instead of its history.

#### Curve interpolation

In `curves` and `smart` modes, the curve between two recorded values is rebuilt by an interpolation. Its algorithm is set with `interpolation` — on the card, in `entityOptions`, on an item or on an entity — or from the curve menu (**Interpolation ▸**):

| `interpolation` | How the curve looks |
|---|---|
| `monotone` (default) | Chart.js' own monotone cubic (Fritsch–Carlson). Never overshoots, but the slope is set to zero at every value where the curve changes direction or repeats a value, and doesn't take the spacing of the values into account: small breaks in the slope, especially with rounded or noisy sensors |
| `steffen` | Monotone too (M. Steffen, 1990): never overshoots, flat only at the real peaks and troughs, slopes weighted by the irregular spacing of the values |
| `makima` | Modified Akima: follows the local trend, stays flat over flat stretches, no break at each small peak; hardly any overshoot |
| `catmullrom` | The slope of the chord through both neighbours: the smoothest through the values, but may overshoot a little around sharp changes |
| `bspline` | [mini-graph-card](https://github.com/kalkih/mini-graph-card)'s smoothing (a quadratic B-spline): from the middle of each segment to the middle of the next, each value its control point. Never overshoots, the smoothest of all, but passes through the middles, not through the values — a peak is drawn lower than it was; its dot and its tooltip keep the value measured. `look: mini`'s default |

```yaml
type: custom:history-explorer-card
interpolation: makima
```

#### Smart mode: silences shown as flat dashed plateaus

Many sensors report irregularly: every few seconds while something happens, then nothing for minutes or hours. `curves` and `lines` then bridge each silence with a long spline or diagonal from the last value before it to the first one after it — suggesting a slow, gradual change that never happened. `stepped` avoids that, but loses the smooth shape of the curve while the sensor reports.

`smart` combines both: a curve (as `curves`) while the sensor reports at its usual rhythm, and during a silence a flat dashed line at the last known value, until one usual interval before the next value, then a dotted line to that value, where the curve resumes.
- **After the last value**, until now — drawn the same way at once, and in every line mode: the last value goes on, dashed, until the next one;
- **Statistics** — never a silence: where the curve is drawn from them (a long time range), the history's values next to them (another day, the last minutes they don't cover yet) neither start nor end one; but a run of statistics Home Assistant made up while the sensor was silent (see [Long term statistics](#long-term-statistics)) is one, drawn the same way;
- **No min/max band** (`showMinMax`) on a plateau — nothing varies in a silence.

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.heater_power
        lineMode: smart
```

It's also available in the [curve menu](#choosing-an-entitys-display-type) as *Smart*, and like the other modes in `entityOptions` or as the card-wide `lineMode`.

How a silence is detected — the rules of the [lowpass_dt](https://github.com/Cook23/lowpass_dt) integration, computed in the browser on each curve's recorded values:
- the sensor's usual interval between values is a running average (EMA) of the intervals — of every value of the sensor's history the card knows (all it has loaded, not only the days the window shows: the same limits whatever the window, refined as it loads more), never across a time it hasn't loaded. The card has those values at once, so it starts from the median of their intervals; lowpass_dt, which receives the values one by one, starts from the first interval;
- an interval longer than that average plus 3 standard deviations (and at least 1 second) is a silence;
- the curve resumes one average interval before the value that ends the silence.

The threshold adapts along the curve, so a sensor that reports fast during the day and slowly at night gets plateaus only for what's unusual at each moment. The tooltip only ever shows recorded values.

Limitation: Home Assistant only records a new value when it changes, so the card can't tell a silent sensor from one repeating the same value. Both appear as a plateau — which is right either way, since the last value still holds — but the dashes then mean "no new value recorded" rather than strictly "sensor silent".

#### Circular values (angles)

A wind direction oscillating around the north goes 3, 2, 1, 0, 359, 358…: drawn as is, the curve jumps across the whole graph at each crossing of 0/360. For angles, the card draws a continuous curve instead — 3, 2, 1, 0, -1, -2 — while the tooltip and the Y axis labels keep showing the real values, in [0, 360) (a point at -1 shows 359).

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.wind_direction      # unit °: detected automatically
      - entity: sensor.heading_rad
        circular: 2pi                      # angle in radians
      - entity: sensor.some_angle
        circular: false                    # drawn as is
```

`circular` is set per entity (in `graphs:` or `entityOptions`):
- absent, `null` or `none`: automatic —
  - an entity whose state class is `measurement_angle`, or whose unit is exactly `°` (not `°C`/`°F`) unless its id or name holds `elevation`, `altitude`, `zenith`, `inclin` or `latitude`: circular, with a period of 360 — `sensor.girouette` is, `sensor.sun_solar_elevation` isn't;
  - an attribute in `°` only when its name says it's a direction (`bearing`, `direction`, `azimuth`, `heading`, `yaw`, `wind_dir`): a weather entity's `wind_bearing` or the sun's `azimuth` is, the sun's `elevation` (from -90 to 90) isn't;
- `false`: never circular;
- a number or numeric string (`360`, `"360"`, `6.28`): circular with this period; `2pi` (any case, spaces ignored): 2π. Any other value, or a period ≤ 0, turns it off with a warning in the browser console.

The same values as the `circular` option of the [lowpass_dt](https://github.com/Cook23/lowpass_dt) integration.

How it's drawn:
- each value is first brought into [0, period); a step of more than half a period from the previous value is a crossing of 0, and the curve goes on below 0 (or above the period) instead of jumping;
- the whole curve is then placed around its average direction, so a wind around the north is drawn around 0 whatever the start of the time range;
- should the curve go round more than a whole turn over the time range (very unlikely for a wind):
  - it's drawn within a one-turn band centered on its average direction instead, and the jump where it crosses the band's edge is drawn dashed — the same dashes as the [smart mode](#smart-mode-silences-shown-as-flat-dashed-plateaus);
  - a curve swinging back and forth over that edge doesn't jump each time: it goes on past the edge, up to a twentieth of a turn, and jumps only when it goes further — the Y axis then shows a turn and a tenth at most;
- the average direction, the span and the turn are those of the time window shown, what is loaded around it put in the same turn: zoomed or moved in time, the curve is placed again for what is seen;
- the Y axis moved by hand (a drag of its labels, a pinch, the padlock), the turn shown is the one of its range: the curve, continuous, moved by whole turns to sit around the range's middle — or, going round more than a turn in the window, each value put in the turn around that middle, its jumps dashed; released, back as above;
- the Y axis labels show the real values only when every curve of the graph is circular with the same period;
- `ymin` / `ymax` apply as set: with `ymin: 0` and `ymax: 360`, what goes below 0 is cut off at the edge of the graph. The top label of the Y axis shows a whole turn as 360 rather than 0 (0 … 360, or 300 … 350, 0, 10 … 360); anywhere else it's 0.

On an arrowline, `circular` sets what a full turn of the arrows is: with `circular: 2pi`, a value of 1.5708 points east, as 90 does by default; without a period (no `circular`, or `false`) a full turn is 360. An entity with state class `measurement_angle` and no unit is shown as a line, like a `measurement`.

**Limitations** — Home Assistant's long-term statistics average an angle as a plain number (the mean of 359 and 1 is 180), unless its state class is `measurement_angle` — their mean then circular, without min and max, drawn as any other statistics. The other angles:
- **Within the history's retention** — an angle is loaded as any other curve (see [Long term statistics](#long-term-statistics)); when the window is drawn from the statistics, its history over the window is asked first of what is loaded in the background (one request at a time, with the same pause after each one), from the right, and drawn as it comes — the history's values in a column of pixels giving its mean, min and max;
- **Past it** — the angle is drawn from the statistics.

The mean of an angle — a column of pixels, the average over a graph (`showStats`) — is the same as Home Assistant's statistics of an angle (state class `measurement_angle`) and the [lowpass_dt](https://github.com/Cook23/lowpass_dt) integration's: each value a unit vector at its angle, counting for as long as it lasted, the mean the direction of their sum (the mean of 350° and 10° is 0°); its min and max — a column's, `showStats`' — are the values the furthest from it each way, the shortest way round (from 350° to 10°: min 350°, max 10°).

#### Line stroke style

`dashMode` sets a line's stroke style — on an entity, in `entityOptions`, on an item or the card.

```yaml
entities:
  - entity: sensor.temperature
    dashMode: shortlines     # a named style
  - entity: sensor.humidity
    dashMode: [10, 4, 2, 4]  # a pattern of its own
```

Named modes:

| Value | Description |
|---|---|
| *(absent)*, `solid` | Solid line (default) |
| `points` | Fine dots |
| `shortlines` | Short dashes |
| `longlines` | Long dashes |
| `pointline` | Long dash — dot alternation |

Custom pattern: an array of pixel lengths `[on, off, on, off, ...]` following the Canvas `setLineDash` convention, repeated cyclically. For example `[10, 4]` draws 10 px dashes with 4 px gaps, and `[15, 3, 3, 3]` alternates a long dash and a short dot.

`lineWidth` on the card sets every line's width — 2 px by default:

```yaml
type: custom:history-explorer-card
lineWidth: 2
```

#### Displaying individual samples

- **`Alt`** (`Option` on a Mac) — held while moving over a graph, shows every value of its curves; moving without it, or leaving the graph, hides them again;
- **A long-press** (or a right click) near a curve — shows all its own (`showPoints: true`); when it shows them all, back to the hovered one only (`hover`);
- **The menu** — *Points ▸* in the *Appearance* submenu of its menu, or of its graph's: *None* (`false`), *Hovered*, *All*;
- **Their size** — `sizePoints` across, by default the line width plus 2 px; the one the tooltip shows, 2 px more:

The long-press's choice and the YAML's `showPoints`: the last one to speak wins, kept on this device only, never synced across devices. When a curve's points aren't shown, hovering it (a mouse, or a pen above the screen) — or clicking, tapping it, for a pointer without hover — shows the point of its value nearest the pointer along the curve alone, a discreet guide to where the real values are (not on the tooltip's own point, drawn larger).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/samples.png" alt="A curve and its individual samples" width="632">

To show them permanently, use `showPoints` — on the card, in `entityOptions`, on an item or on an entity: `true` all; `hover`, the default, shows only the one hovered; `false` none, not even that one. A number is accepted too: all shown, that radius (`showPoints: 4` is `showPoints: true` with `sizePoints: 8`).

Their diameter is `sizePoints`, in pixels, at the same levels — every point of the curve: shown, revealed with `Alt`, the hovered one's guide; the one the tooltip shows 2 px more. By default it's the line width + 2 px, following the width. A width chosen in the *Width ▸* menu keeps the points visible: a `sizePoints` the YAML sets becomes the larger of it and the width + 2 px:

```yaml
type: custom:history-explorer-card
entityOptions:
  humidity:
    showPoints: true     # always show sample dots for humidity graphs
    sizePoints: 6        # 6 px across
graphs:
  - type: line
    options:
      showPoints: true   # show samples for this entire manually defined graph
    entities:
      - entity: sensor.outside_temperature
        showPoints: true  # show dots on this entity only
        sizePoints: 6     # 6 px across
```

#### Showing the min/max statistical range

`showMinMax` draws a lighter band, in the curve's color, between the minimum and the maximum of each column of pixels, around the curve of their mean — like the band of Home Assistant's own history panel.
- **Only where there are values** — a point's band covers only the time its values cover: from one point to the next only where their times meet, never across a time without values; a point alone is a bar over its time;
- **Its edges** — drawn as the curve is (straight, in steps, or curves of the same interpolation — see [Line modes](#line-modes), [Curve interpolation](#curve-interpolation)), without a line of their own.

| Value | Band |
|---|---|
| `false` / absent | No band (default) — *None* in the menu |
| `all` / `true` / `both` | Everywhere: on the statistics (each hour's min and max) and on the history (the min and max of the values in each column) — *All* |
| `max` | Everywhere, its half above the curve only: from the curve to the max — *Maximum* |
| `min` | Everywhere, its half below the curve only: from the min to the curve — *Minimum* |
| `statistics` | Only where the curve comes from the long-term statistics — *Statistics* |
| `history` / `states` | Only where the curve comes from the history — *History* |

No extra request is made: the band comes from the data drawn. Where a column of pixels holds a single value of the history, it's drawn as is, without band — zoomed in, every value is there, point by point.

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.outside_temperature
        color: '#3e95cd'
        showMinMax: all          # band everywhere
      - entity: sensor.outside_pressure
        color: '#3ecd95'
        showMinMax: statistics   # band where the curve comes from the statistics only
```

#### Text states as a curve

An entity whose state is a text (a mode, a set of choices) is drawn as a curve with `stateMap`: each state at its place in the list — 0, 1, 2… —, its label in the legend, the tooltip, the values over the graph and on the Y axis; a state that isn't listed has no value: the curve goes over it, or shows a gap there with `showMissingState: true` (see [Line graphs and unavailable data](#line-graphs-and-unavailable-data)). A state is written as it is (`off`), or with a label (`{ value: off, label: Off }`).

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: climate.salon
        stateMap:
          - { value: 'off', label: 'Off' }
          - heat
          - cool
```

#### Line graphs and unavailable data

Where the history holds an unavailable state — a sensor offline for a while —, a line graph goes over the missing data by default, without a gap. To see when and how often a sensor was disconnected or unavailable, `showUnavailable: true`: the curve shows a gap wherever the entity was unavailable or unknown. A timeline always shows the unavailable and unknown states, whatever this option says.

A text state drawn as a curve (`stateMap`, see [Text states as a curve](#text-states-as-a-curve)) has no value when the list doesn't hold it: the curve goes over it the same way by default, and shows a gap there with `showMissingState: true`.

```yaml
type: custom:history-explorer-card
showUnavailable: true    # a gap where the entity was unavailable or unknown (default false: the curve goes over it)
showMissingState: true   # a gap where its state isn't in its stateMap (default false: the curve goes over it)
graphs:
  - type: line
    entities:
      - entity: sensor.outdoor
      - entity: sensor.garden
        showUnavailable: false   # this curve goes over it
```

Both can be set at every level: on the card, in `entityOptions`, on a graph or on an entity — the most precise one wins.

### Colors of curves and bars

**Without a color set** — a curve or bars take the color of what they measure: its device class (`temperature`, `power`, `energy`…), else its unit's class (`°C`, `W`, `kWh`…; an attribute: its unit's), in the table below — an energy is orange, a power amber. In a group of [linked graphs](#linked-graphs), two curves take different colors while some are free: the second one of a class takes its class's next color, and so on; a curve of no class, or once its class's colors are all taken, takes the palette's next free color (9 of them); once these are all taken too, two curves share a color. Graphs not linked don't look at each other: two curves of one class in two of them take the same color — to tell them apart, put the graphs in one `group:`. *Color ▸ Automatic*, in a curve's menu, gives a curve its color back as it's given when it's added: its configuration's (its YAML, `lineColor`, its graph's, `entityOptions`', the card's), else this automatic one.

| Device class | Its units, without a device class | Colors, in order |
|---|---|---|
| `temperature` | `°C` `°F` `K` | red `#e8533b`, blue `#1e88e5`, green `#43a047`, purple `#8e24aa` |
| `humidity`, `moisture` | — | blue `#1e88e5`, orange `#fb8c00`, green `#43a047`, pink `#d81b60` |
| `power`, `apparent_power`, `reactive_power` | `W` `kW` `VA` `var`… | amber `#f9a825`, blue `#1e88e5`, red `#e53935`, green `#43a047` |
| `energy` | `Wh` `kWh` `MWh` | orange `#fb8c00`, indigo `#3949ab`, green `#43a047`, red `#e53935` |
| `battery` | — | green `#43a047`, orange `#fb8c00`, blue `#1e88e5`, purple `#8e24aa` |
| `voltage` | `V` `mV` `kV`… | purple `#8e24aa`, amber `#f9a825`, teal `#00897b`, red `#e53935` |
| `current` | `A` `mA`… | teal `#00897b`, red `#e53935`, indigo `#3949ab`, amber `#f9a825` |
| `pressure`, `atmospheric_pressure` | `hPa` `mbar` `bar` `Pa` `inHg` `psi`… | brown `#795548`, blue `#1e88e5`, red `#e53935`, green `#43a047` |
| `illuminance`, `irradiance` | `lx` `W/m²` | yellow `#fdd835`, violet `#5e35b1`, teal `#00897b`, red `#e53935` |
| `carbon_dioxide` | `ppm` | light green `#7cb342`, purple `#8e24aa`, orange `#fb8c00`, blue `#1e88e5` |
| `carbon_monoxide` | — | red `#e53935`, blue `#1e88e5`, light green `#7cb342`, orange `#fb8c00` |
| `volatile_organic_compounds`, `pm25` | `µg/m³` | brown `#8d6e63`, blue `#1e88e5`, pink `#d81b60`, green `#43a047` |
| `pm10` | — | taupe `#a1887f`, blue `#1e88e5`, pink `#d81b60`, green `#43a047` |
| `wind_speed`, `speed` | `km/h` `m/s` `mph` `kn` | cyan `#00acc1`, red `#e53935`, orange `#fb8c00`, violet `#5e35b1` |
| `precipitation`, `precipitation_intensity` | `mm` `in` `mm/h` | dark blue `#1565c0`, orange `#fb8c00`, green `#43a047`, pink `#d81b60` |
| `water`, `volume`, `volume_storage` | `L` `m³` `gal` | light blue `#039be5`, red `#e53935`, green `#43a047`, orange `#fb8c00` |
| `gas` | — | dark orange `#ef6c00`, blue `#1e88e5`, green `#43a047`, purple `#8e24aa` |
| `signal_strength` | `dBm` | violet `#5e35b1`, orange `#fb8c00`, teal `#00897b`, red `#e53935` |
| `frequency` | `Hz` `kHz` `MHz`… | indigo `#3949ab`, amber `#f9a825`, red `#e53935`, green `#43a047` |
| `distance`, `weight` | `m` `km` `mi` `ft` `kg` `g` `lb`… | brown `#6d4c41`, blue `#1e88e5`, orange `#fb8c00`, green `#43a047` |
| `monetary` | — | dark green `#2e7d32`, red `#e53935`, blue `#1e88e5`, orange `#fb8c00` |
| `sound_pressure` | `dB` `dBA` | pink `#d81b60`, blue `#1e88e5`, green `#43a047`, purple `#8e24aa` |
| `data_rate`, `data_size` | `bit/s` `kB/s` `MB` `GB`… | indigo `#3949ab`, green `#43a047`, orange `#fb8c00`, pink `#d81b60` |
| Any other | any other | the palette: `#3e95cd`, `#95cd3e`, `#cd3e3e`, `#3ecd95`, `#cd953e`, `#953ecd`, `#175ec8`, `#ff7f00`, `#cd3e95`, in turn |


The `color` of a curve or of bars is a value, or an entity holding that value. The same values are accepted everywhere — in a graph's entity, in `entityOptions`, and in the state of an entity:

- **A color** — any CSS color (`red`, `#3e95cd`, `#3e95cd80`, `rgb(62, 149, 205)`, `rgba(...)`, `hsl(...)`), a CSS variable (`--my-special-green`), an RGB triplet: `[62, 149, 205]`, also written `62, 149, 205` or `(62, 149, 205)`, or a text with a color's name among its words, in the card's language or in English (`rouge`, `light blue`), or with an icon (🔴), its main color;
- **Thresholds** — on the value shown: key / color pairs, as many as needed. A number key is a threshold: a value takes the color of the highest threshold at or below it — below every threshold, the lowest one's. Any other key is a state, compared exactly as it is written (case included): `heat: red`. `default` is the color of every value they don't cover. A curve is colored point by point, bars bar by bar (by the value of each bar). The keys can be quoted or not (`0: blue`, `'1.0': green`);
- **Thresholds on another entity's value** — the same, with an `entity` key — they compare that entity's value (a number or a state) instead of the value shown, at each point: for a heat pump's power, its mode (`heat: red`, `cool: blue`). With an `attribute` key too, they compare that attribute of the entity (a thermostat's `hvac_action`);
- **an entity** (its entity_id) — or one of its attributes, written after it (`climate.salon.led_color`): its state (its value) holds one of the above, as text — a color, a triplet, or thresholds written as JSON (`{"0": "blue", "20": "red"}`) or as a Home Assistant template writes a dictionary (`{0: 'blue', 20: 'red'}`).

A color is always seen: where it would blend into the card's background (white on a white card, black on a dark one, a transparent color), a curve or a bar is drawn halfway to the text's color, a timeline's state is outlined, an arrowline's arrows keep their color on a band that is changed.

With an entity — thresholds on its value, or holding the color — the curve takes, at each point, the color that applied at that time: the entity's history is loaded with the card's, and the curve follows when it changes.

```yaml
entityOptions:
  energy:           # apply this color coding to all sensors of the energy device class (also works for domains or individual entities)
    type: bar
    color:
      '0.0': blue   # blue below 1.0 kWh
      '1.0': green  # green from 1.0 to 1.5 kWh
      '1.5': red    # red from 1.5 kWh
graphs:
  - type: line
    entities:
      - entity: sensor.heat_pump_power
        color:                         # the heat pump's mode at each point
          entity: sensor.heat_pump_mode
          heat: red
          cool: blue
          default: grey                # any other mode (off, fan...)
      - entity: sensor.living_room_temperature
        color: sensor.heating_color    # an entity holding the color itself
      - entity: climate.salon          # an attribute: thresholds on it,
        attribute: current_temperature
        color:
          entity: climate.salon
          attribute: hvac_action
          heating: red
          idle: blue
      - entity: sensor.salon_humidity
        color: climate.salon.led_color # or an attribute holding the color itself
```

The color held by an entity can be set by a template sensor, for instance from the heating's mode:

```yaml
template:
  - sensor:
      - name: heating color
        state: "{{ {'heat': 'red', 'off': 'grey'}.get(states('climate.living_room'), 'blue') }}"
```

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/bars-colors.png" alt="Bars colored by thresholds on their value" width="652">

- **At each point** — the color is evaluated at each point (each bar, each arrow of an arrowline — its fill, the band under it): a curve changes color on a point, never between two. Its fill takes the same color, with the transparency of its `fill`.
- **In the legend** — the color now, as the value shown in the label is the value now.
- **No valid color** — when none applies (a value thresholds don't cover and no `default`, the entity holding the color unavailable, its state not a color, or no history of it — an entity holding text has no long-term statistics), the curve takes a color of the automatic palette.
- **The same color** — two curves of one graph whose `color` is set to the same value both keep it; only a color the card chose itself is changed to tell a curve from the others.

**Blended thresholds** — `colorTransition`:
- `smooth` (`look: mini`'s default) — number thresholds blended from one to the next: the line a gradient along the Y axis, each point, bar and arrow its own blended color, the legend the color of the value now; below the lowest threshold and above the highest, their own color. Thresholds with states, or compared on another entity, aren't blended;
- `hard` — each value the color of its threshold.

```yaml
type: custom:history-explorer-card
colorTransition: smooth
graphs:
  - type: line
    entities:
      - entity: sensor.outside_temperature
        color: { '0': blue, '20': green, '30': red }
```

**A color for each entity of a graph** — `lineColor` on an item or on the card: a color, or a list of colors — each entity of a graph without its own `color` takes the one at its place in the graph, the others the palette's. A graph's `lineColor` comes above its `color`; the card's, as every option of the card, below a graph's `color` and `entityOptions`', above the card's `color`.

**The fill** — `fill` takes the same forms as `color`, its values being a fill's — `false` (none), `fade` (the curve's color fading out downwards), `light` or `true` (the curve's color, light), `solid` (the curve's color) or a color: thresholds on the value shown, thresholds on the value of another entity or attribute, or an entity holding a fill. It's evaluated at each point, as the color.

**Its default** — calculated by the type, and by whether the color is defined (by the YAML, `lineColor`, `entityOptions`, or chosen in the menu):

| Type | Color not defined | Color defined |
|---|---|---|
| Curve, arrowline | `light` | `false` |
| Bar, timeline | `solid` | `solid` |

On an arrowline, `solid` is a little darker than `light`, still transparent: the arrows, in the same color, show over it.

**A timeline's blocks** — each in its state's color, outlined in it (in its text's color where it would blend into the card's background: white on white): `solid` filled, `light` light, `fade` fading out downwards, `false` its outline only; the text of a `solid` or `fade` one light or dark, whichever contrasts the most; a color of its own (`fill` a color, or read indirectly) is ignored there. Read indirectly, each block takes the fill of its middle's time.

```yaml
      - entity: sensor.heat_pump_power
        fill:
          entity: climate.salon            # its fill from the thermostat's action
          attribute: hvac_action
          heating: fade
          default: false
```

### Values over a graph, a compact look

A graph can show, over its plot:
- **`showState: true`** — each curve's value now, in large, in its color and unit (the first one on the left, the last one on the right), updated with the entity; the times shown over a graph are written as the time axis writes them (`hour24`, else Home Assistant's own setting);
- **(hover)** — a hover on a curve shows, in place of its value now, the value it's on with its time, as mini-graph-card does; a value or a name cut (a narrow card) is shown in full while hovered, and on a click; a click on a value opens its entity's dialog (with the info panel when it's on);
- **`showStats`** — each curve's statistics over the time window shown: `min`, `average`, `max` (a name or a list; `true`: all three), on a row — the minimum and the maximum with their time (the hour on a window of a day or less, else the date and the hour). For curves (lines) only:
  - **Taken from the values loaded** — the history, or the statistics where the curve is drawn from them (each hour's own minimum and maximum), never from the points drawn, between the start of the window and its end (or now): those measured there only, else the one still in force; the average weighted by time — a gap shown (`showUnavailable`, `showMissingState`) not counted;
  - **Kept up to date** — recomputed as the window moves or zooms, and when new values arrive;
  - **Several curves** — each row named after its curve.

A curve hidden from its legend shows neither. Both are set at every level — card, `entityOptions`, graph, entity (`showStats: false` on one curve of a graph that shows them turns them off for it).

- **`showStateFor`, `showStatsFor`** — on an item or the card: which curves a graph's or the card's `showState` and `showStats` are for:
  - `all` — the default;
  - `first` — its first curve only, as mini-graph-card shows its first entity's; the others show theirs only when it's set on them (on the entity, or in `entityOptions`: mini-graph-card's `show_state` on an entity).
- **`stateAdaptiveColor: false`** — mini-graph-card's `state_adaptive_color`, on the card, an item, an entity or in `entityOptions`: a curve's values written in the text's color instead of its own (the default); its `showIndicator` dot keeps the curve's color.

The values' place along their row: `alignState` — `left` (the default), `center`, `right`; their size: `fontSize`, a percentage (`80`); `showIndicator` on an entity: a dot in its color before its value.

Above them, a graph's **header** — its name and its icon, as mini-graph-card shows them —, set on an item or on the card:
- **the name** — the graph's `title`; `showName: true` without one, its first curve's name; `showName: false`, none;
- **`showIcon: true`** — an icon: `iconImage` (an image's address), else `icon` (`mdi:home`), else the entity's own, else one by its device class (a thermometer for a temperature…);
- **`alignHeader`** — `center` (the default), `default` (the name on the left, the icon on the right), `left`, `right`; **`alignIcon`** — `right` (the default), `left`, or `state`: with the values, at the end of their row;
- **`fontSizeHeader`** — its size in pixels; **`nameAdaptiveColor`**, **`iconAdaptiveColor`** — the name, the icon in the color of the first curve now.

`showCurrentValues: false` — on the card, an item, an entity or in `entityOptions` — leaves a curve's value now out of its legend label.

`showGraph: false` on an entity leaves its curve undrawn and out of the legend; its value is still shown over the graph. On a graph or the card, none of its curves is drawn: no plot, only the header and the values.

Three more options shape the graph itself:
- **`showGrid: false`** — no grid lines;
- **`yLabels: inside`** — the Y labels drawn inside the plot, over the curves, each in a box of the card's background, just above their grid line, at mini-graph-card's size, the plot then taking the whole width (an axis is moved by a drag along its labels, see [Y axis scaling](#y-axis-scaling)). A card narrower than 300 px draws them so by itself, its other text a little smaller; `yLabels: outside` keeps them beside the plot whatever the width;
- **`fill: fade`** — the area under a curve filled with its own color, fading out downwards.

**`look: mini`** — mini-graph-card's look, for the whole card:
- **What it sets**:
  - the card — `header: hide`, `uiLayout: { toolbar: hide, selector: hide, interval: hide }`;
  - the header — `showName: true`, `showIcon: true`, `alignHeader: default`, `fontSizeHeader: 14`;
  - the values over the graph — `showState: true`, `showStateFor: first`, `showStatsFor: first`, `stateAdaptiveColor: false`, `showCurrentValues: false`, `legendVisible: auto`;
  - the graph — `height: 150`, `showTimeLabels: false`, `showGrid: false`, `yLabels: inside`, `labelsLeft: hover`, `labelsRight: hover`, `alignment: none`;
  - the curves — `lineWidth: 5`, `lineMode: curves`, `interpolation: bspline`, `fill: fade`, `colorTransition: smooth`;
- **Only defaults** — every option set at the same level wins over the look's, under any of its names (`look: mini` with `showGrid: true` keeps the grid). Its options in mini-graph-card's syntax: see [Replacing mini-graph-card](#replacing-mini-graph-card);
- **Unlike mini-graph-card** — the time can still be panned and zoomed (a drag, the wheel with Ctrl, a pinch), and the statistics follow the window shown.

```yaml
type: custom:history-explorer-card
look: mini
defaultTimeRange: 24h
graphs:
  - title: Rain
    entities:
      - entity: sensor.rain_rate
        name: Rate
        color: orange
      - entity: sensor.rain_total
        name: Total
        showState: true         # its value now too, beside the first one's
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/narrow-and-mini-dark.png">
  <img width="776" alt="A card 168 px wide; look: mini, 374 and 168 px wide" src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/narrow-and-mini.png">
</picture>

*Left: a card 168 px wide (two cards side by side on a phone). Middle and right: `look: mini`, 374 and 168 px wide.*

> Thanks to [mini-graph-card](https://github.com/kalkih/mini-graph-card) (kalkih) for its good ideas on showing a graph in little room — the labels in boxes inside the plot and their size, the first value large and the others small, names cut rather than wrapped — which this card follows.

### mini-graph-card compatibility

#### Replacing mini-graph-card

A mini-graph-card is replaced in place: `type: custom:history-explorer-card` and `look: mini` — its other lines unchanged.

```yaml
type: custom:history-explorer-card    # was custom:mini-graph-card
look: mini                            # mini-graph-card's look
name: Power
hours_to_show: 12
show:
  fill: false
entities:
  - sensor.power
  - entity: sensor.rain
    y_axis: secondary
```

Its options are aliases of the card's — names and values, each in the [complete list of options](#complete-list-of-options) — mixed freely with the card's own names; `look: mini` only gives defaults: any option set, under either name, wins. Its forms are read as they are:
- **`show:`** — `show: { fill: false }` is `show_fill: false`;
- **The card's `entities`** — one graph, `name` its title, `show: graph: bar` its type; an entity written as its entity_id alone; `unit`, `color` and `fill` on the card: every entity's;
- **`height`** — the graph's, the header's lines not counted;
- **`update_interval`** — the card's automatic refresh (on by default: each change, at most every 2 s);
- **An entity's `attribute:`** — the card's own: an attribute shown instead of the state (see [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs)); `tap_action` is `tapAction`;
- **A hover on a curve** — shows the value it's on over the graph, as mini-graph-card does (`showState`);
- **`smoothing: true`** — curves (`lineMode: curves`), with mini-graph-card's interpolation under `look: mini` (`interpolation: bspline`).

Written differently in the card's syntax:

| mini-graph-card | history-explorer-card |
|---|---|
| `show.extrema`, `show.average` | `showStats: [min, max]`, `showStats: [average]` (both: `[min, average, max]`) — under `look: mini`, the first curve's (`showStatsFor: first`) |

Also read as the card's own:
- **Aggregation** — `points_per_hour`, `aggregate_func`, `group_by`: `pointsPerHour`, `aggregateFunc`, `groupBy` (see [Aggregation](#aggregation)); a sub-attribute (`attribute: forecast.0.temperature`), as mini-graph-card reads it;
- **The Y axis** — soft bounds (`lower_bound: ~0`), `min_bound_range`, the `_secondary` ones, `logarithmic`, `show.labels` and `show.labels_secondary` with their `hover` (see [Y axis scaling](#y-axis-scaling), [Bounds](#bounds), [Two Y axes](#two-y-axes));
- **The curves**:
  - `show.legend` — shown only for several curves under `look: mini` (see [Legend / entity labels](#legend--entity-labels));
  - `value_factor`, `state_map` — see [Text states as a curve](#text-states-as-a-curve);
  - `line_color`, `color_thresholds_transition` — see [Colors of curves and bars](#colors-of-curves-and-bars);
  - an entity's `show_line`, `fixed_value` — see [Line modes](#line-modes) —, `show_legend` — see [Legend / entity labels](#legend--entity-labels);
  - `bar_spacing` — see [Bar graphs for total increasing entities](#bar-graphs-for-total-increasing-entities);
  - `hour24` — see [The clock](#the-clock);
- **The header and the values over the graph** (see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look)):
  - the header — `show.name`, `show.icon`, `icon`, `icon_image`, `align_header`, `align_icon`, `font_size_header`, `show.name_adaptive_color`, `show.icon_adaptive_color`;
  - the values — `align_state`, `font_size`; an entity's `show_state`, `state_adaptive_color`, `show_indicator`, `show_legend_state`, `show_graph`; `show.graph: false`;
- **Accepted, without effect** — `animate`, `cache`, `compress`, `group`, `loading_indicator`: the card draws at once, loads what the screen shows (see [Long term statistics](#long-term-statistics)) and keeps nothing in the browser's cache. `group` there is mini-graph-card's, on the card (`group: true`: no padding nor shadow, for a card nested in another) — not the card's `group:` in `graphs`, a group of linked items (see [Linked graphs](#linked-graphs)); on the card, anything but `true` or `false` is left out, with a warning in the console.

### Default view and time ranges

When the dashboard is opened, the card shows the last 24 hours by default; `defaultTimeRange` sets another one. m, h, d, and w to denote minutes, hours, days and weeks respectively. For longer time scale, o and y denote months and years. The maximum range is ten years. If no postfix is given, hours are assumed. A range that isn't one of the time range selector's is rounded up to the next one (`36h`: 2 days).

When the time range is persisted (see [Persistence](#persistence)), the card reopens at the range last chosen, and a change of `defaultTimeRange` in the YAML takes over — the last one to speak wins. Otherwise it always opens at `defaultTimeRange`.

```yaml
type: custom:history-explorer-card
defaultTimeRange: 4h     # show the last 4 hours when opening the card
                         # or: 15m (15 minutes), 2d (2 days), 3w (3 weeks), 6o (6 months), 1y (1 year), 5y (5 years)
```

The magnifying glass's mode — what its box zooms — has its default the same way, kept or not as the time range is:

```yaml
type: custom:history-explorer-card
defaultMagnifierMode: x   # the time (↔); y: the Y axis (↕); xy: both (⤢, the default)
```

The card opens with the present on the graphs' right. `realTimeStep` (also `defaultTimeOffset`) sets the end — where the window ends when the card opens or the date is double-clicked, and how it follows the new values in real time:
- not set (or 0): the end is the present, now; the window slides with each new value;
- a time after now, in lowercase units (`m`, `h`, `d`, `w`, `o`, `y`) — `1h`: the window ends an hour after now; it stays still while the new values fill that hour, then moves on by a step when they reach its end;
- snapped to the current hour, day, month or year, in uppercase (`H`, `D`, `O`, `Y`) — `1D`: the window ends at midnight tonight; it stays still while the day fills, then moves on to the next one;
- negative — `-1d`: the end is a day before now, followed as new values come: the window slides a day behind, the last day never shown.

Real time lasts as long as the place of the new values is on screen: from now to the end (with a step), now (without), the end (negative). The window goes at most one graduation of the time axis past the end.

```yaml
type: custom:history-explorer-card
realTimeStep: 1h            # an hour of empty space after now, filled, then a step on
                            # or: -1d — the previous day's data, sliding a day behind
                            # or: 1D — the current day from midnight to midnight
                            # or: 1O — the entire current month, starting at the 1st
```

### Data sources

#### Long term statistics

The card loads what the screen can show, and no more. A graph can't draw anything narrower than a column of pixels: what it loads depends on how long a column lasts — the window's duration divided by the width of the plot area, in CSS pixels (the widest graph's). Both sources are combined on the fly: scrolling and zooming go on as usual.

| A column of pixels lasts | The window drawn from |
|---|---|
| a month (30 days) or more | the monthly statistics |
| a week or more | the weekly statistics |
| a day or more | the daily statistics |
| an hour or more | the hourly statistics (`statistics.period`) |
| 5 minutes or more | the 5-minute statistics |
| less than 5 minutes | the history |

For example, on a graph 900 pixels wide: a day is drawn from the history (1.6 min a column), a week or a month from the 5-minute statistics (11 or 48 min), three months from the hourly statistics (2.4 h), five or ten years from the daily statistics (2 or 4 days) — ten years on 500 pixels from the weekly ones. The history is used up to some 29 hours on 350 pixels, 3 days on 900, 5 days on 1500.

- **What the window needs, in phases** — what the card has loaded is drawn at once; what it lacks is asked to Home Assistant in phases, each answer drawn as it comes:
  - **Phase 0** — once a session, each entity's statistics checked (see *Only valid statistics* below);
  - **Phase 1** — the coarse source — the most precise valid statistics among the hourly, daily, weekly and monthly ones giving the window a hundred values at least (never finer than a column of pixels shows), over the window and its sides (a width, a month at most, or what the automatic Y axis looks at, wider; in real time, the left side only); the automatic Y axis is worked out from it:
    - a short part (a day, a side, the hours not compiled yet) the same for several entities, one request for them all; a larger one in 3 blocks from the right, each twice as long as the one before, the entities in 4 groups, a request each: every curve shows something soon, then fills towards the past;
    - a window too short for a hundred hourly values (some 4 days) has no phase 1: only [what the automatic Y axis looks at](#what-counts-around-the-window) around it, from the hourly statistics;
  - **Phase 2** — only when a column of pixels lasts less than an hour: the fine source over the window — the 5-minute statistics where a column lasts 5 minutes or more and they're valid, else the history:
    - up to a day, in one block (whole hours); longer, in 3 blocks from the right as phase 1: every curve shows something soon, then fills towards the past;
    - an entity without statistics always has phase 2, from its history;
    - without phase 1, where the fine source comes back empty or starting late (past the recorder's retention): the hourly statistics there;
    - without phase 2, where the statistics begin after the window's start (a state class given later, a change of unit): the history before them.
- **Only valid statistics** — statistics of a period shorter than an entity's own would make up values between its values: a value held, drawn as twelve the same, then a step.
  - **The probe** — once a session, at the start (kept in the cache), all the entities in one request, judged from Home Assistant's answer itself:
    - their last hour — the 5-minute statistics valid, and the hourly ones, where 5 intervals between values are each under 4 minutes (how often the sensor speaks when it speaks, whatever its silences); the hourly ones where the mean time between values (an hour divided by their count; none: infinite) is under 15 minutes;
    - for the others, their last 24 hours, in one request — the hourly ones valid where 5 intervals are each under 50 minutes.
  - **What counts** — only the intervals between two numbers: an unavailable state and the value after it (a restart) tell nothing of the sensor. A sensor flooding its history costs one hour of it only; a sensor silent at night, or between its changes, is judged on how often it speaks.
  - **Daily, weekly, monthly** — always valid.
  - **Not valid** — 5-minute statistics are never drawn (the history is kept as long). Hourly ones are drawn only where the history isn't kept (past the recorder's retention, their periods made up held — see below), the history first wherever it is: better than daily statistics coarser than a column of pixels. Both are always exported.
- **The coarsest source a column holds, first** — where the card has several sources loaded, it draws the coarsest valid one whose period a column of pixels holds — the hourly statistics for six months, even where the history is loaded too: the same mean, minimum and maximum, from far fewer values —, a finer one only where it lacks (the last minutes, not compiled yet), a coarser one where nothing finer is kept. An angle is drawn from its history wherever it's loaded: its statistics are wrong (see below) — not one of state class `measurement_angle`.
- **Statistics made up, a value held** — Home Assistant compiles statistics for a period even when the sensor sent nothing: its last value, carried — its minimum, mean and maximum the same. A run of 5-minute or hourly statistics like that, at the same value, is drawn as that value held: one value lasting until the run's end — a silence in smart mode, a plateau (see [Smart mode](#smart-mode-silences-shown-as-flat-dashed-plateaus)) —, never a point each period.
- **In the background, while the graphs are looked at** — once the window has come, the card fills its cache around it:
  - **What** — first, the history of the angles drawn from statistics over the window (Home Assistant averages them as plain numbers — not those of state class `measurement_angle`); then what each source can give the entities for the export menu; then each side, the block nearest the window first, every entity alike — the fine source a window on each side, in small blocks (a day, a tenth of the window past 10 days), the coarse one up to four windows on each side, in blocks ten times as large;
  - **How** — one request at a time, the entities of a source together, without showing the window as loading; only when nothing else is under way, a second after the last change of the window, then a pause after each one of twice what it took (a second to 30 seconds: Home Assistant busy for it a third of the time at most); only while the cache stays under some 300 000 values.
- **Requests to Home Assistant** — its database answers a few requests at a time (its recorder's workers: 4 with MariaDB), in the order they come, and reads every hourly row for the daily, weekly and monthly statistics, whatever their period: ten years of an entity are 87 600 rows.
  - **One queue** — the card sends its requests by phase, then phase 2's block, then the graphs' order, at once, 4 in flight at most, never asked again (an answer always comes). Every card on the page shares it.
  - **Grouped** — each request costs Home Assistant a fixed time, so: the probes in one request; phase 1, the heavy one, its short parts the entities together, its larger ones in 3 blocks, the entities in 4 groups; phase 2, block by block, the entities of a source on the screen in 4 groups, a request each, every worker busy, those off the screen too, but their history, light, in one; the background, the entities of a source together.
  - **Priorities** — phase 1's parts wholly outside the window shown (its sides, once the window has moved) go after phase 2; a request bringing nothing to the window shown goes after those that do — one asked for the window before but bringing some of this one keeps its place (the window moved by the arrows, a drag, a zoom). The window shows as loading as long as a request bringing some of it is under way.
  - **Drawing** — an answer draws again only the graphs of the entities it brought something to, and answers coming close together are drawn once; the graphs on the screen (their plot area, at least in part, in what the page shows) first, the others right after, one at a time when the page is free — after a gesture that moves the window, never during it.
  - **A history's start remembered** — where an entity's history comes back beginning well after the time asked, or empty for a time ended an hour before it was asked (past the recorder's retention, or before the entity existed — nearer, its first rows may not be written yet), the card never asks its history (its attributes' too) before that time again.
- **A reasonable cache** — past 1 000 000 values (50 MB of history, 190 MB of statistics), the card drops the least useful ones until it's back under 800 000:
  - first the history of the days farthest from the window, then their 5-minute statistics, the hourly, daily, weekly and monthly ones last;
  - never the window nor its sides, as the coarse source asks them (each side a width, a month at most, or what the automatic Y axis looks at): a window of years may keep the cache past 1 000 000 values;
  - a day dropped is drawn again at once from the statistics kept, and asked again when it's shown.
- **Kept when the card is drawn again** — Home Assistant drawing the dashboard again (coming back to it, the app back from the background) makes the card again:
  - **Taken back** — put on the page, the new card takes back the one it replaces as it was — its graphs, already drawn, shown at once, nothing built or drawn again — and asks only what came since; a card that wasn't drawn yet takes back what its cache held on the page;
  - **Let go** — a card off the page and its cache, 10 minutes later, unless taken back; two cards are never given each other's, whatever their name;
  - **The page loaded again** (the app's page dropped meanwhile) — its cache starts again, but this device keeps the probes' verdicts (see *Only valid statistics*), for a day, and the automatic Y axes (see [Y axis scaling](#y-axis-scaling)): no probe asked again, the axes as they were.
- **The last minutes from the history** — Home Assistant compiles a period's statistics once it has ended:
  - **Not compiled yet** — those periods come from the finer statistics, down to the hourly ones, and the minutes after the finest from the history — from the hour before their period and 10 minutes ago (room for Home Assistant being slow), or from where they stop when they stop earlier (Home Assistant late with them) —, the entities from the same time in one request;
  - **The automatic refresh** — asks again what came since each source was asked: today's statistics, and of the history only the hours since — never the day's history again. The card keeps every source the same way, by the time it covers.
- **The same values from both** — a point an hour or a day ([Aggregation](#aggregation)) computed from the history has the same mean, minimum and maximum as Home Assistant's statistics over the same time. On a curve not aggregated, a point of the history counts the values measured in its time only (see [Data decimation](#data-decimation)); a statistic also counts the last value from before its period, as Home Assistant compiles it.
- **`statistics.period`** (below; a curve's own, at any level) is the hourly threshold of the table — an hour by default; with `period: day`, `week` or `month`, those statistics replace the hourly ones; with `period: 5minute`, the 5-minute ones do — used only where they're valid, as everywhere (see *Only valid statistics* above); with `statistics.force`, the card never goes down to the history (the 5-minute statistics at most), but for the last minutes.
- **How long they're kept** — Home Assistant keeps the 5-minute statistics as long as the history (the recorder's `purge_keep_days`), the hourly ones for ever (the daily, weekly and monthly ones are computed from them): the card takes what it returns, however far back.
- **Entities without statistics** — attributes, entities without a state class — always come from the history: past the history retention limit, their graph is blank. How an entity is shown — a curve, bars, a timeline, an arrowline, or the color of another curve — changes nothing to where its data comes from.
- **Angles** (`circular`) are loaded as the rest, in the same phases; Home Assistant averaging them as plain numbers (not those of state class `measurement_angle`: their mean circular), their history is asked besides wherever the window is drawn from the statistics: over the window, first of the background, from the right (see [Circular values](#circular-values-angles)).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/long-term-stats.png" alt="Statistics where the history is gone, the history where it is kept" width="1012">

In the screenshot above, the blue graph is the outdoor temperature, the red graph is the temperature of a barn. The outdoor temperature has statistics available, the barn temperature does not. So the red line stops where the history database retention period ends (Oct 11th). The outdoor temperature continues way past this point, from its long term statistics.

The long term statistics are on by default, hourly. `statistics` turns them off, or to statistics only — the short term history then left aside:

```yaml
type: custom:history-explorer-card
statistics:
  enabled: true    # true is the default, use false to turn LTS support off (history only)
  period: hour     # reporting period. 5minute, hour, day, week or month. Default is hour.
  force: false     # true: long term statistics only (still the history for the last minutes, and for entities without statistics)
```

`mode` and `retention` are accepted, without effect: a curve is drawn through the mean, the minimum and maximum shown by the band (`showMinMax`) and in the tooltip; the statistics cover the whole window, whatever the history's retention. A `total_increasing` sensor (energy…) is drawn from its state.

#### Entities not recorded

An entity Home Assistant doesn't record (a curve on its axes before its name) can be shown all the same: the card listens to it and keeps its values on this device.

**What for** — seeing real values for a while without changing the recorder nor filling its database. For example, every sensor goes through [Lowpass DT](https://github.com/Cook23/lowpass_dt) and only its filtered values are recorded; when the raw ones are needed, the raw sensor is added beside the filtered one, and removed afterwards:

```yaml
# configuration.yaml: the raw sensor not recorded
recorder:
  exclude:
    entities:
      - sensor.heating_power_raw
```

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.heating_power       # filtered, recorded
      - entity: sensor.heating_power_raw   # raw, not recorded
```

- **Which ones** — the entities not recorded of every card already shown on this device, added from the card or in its YAML; one removed from its cards is no longer listened to;
- **When** — as long as Home Assistant is open in the browser or the app, on any of its pages: *Settings*, another dashboard… Nothing while it's closed, nor while the phone holds the app asleep: the values missed for more than a minute leave a hole in the curve, never a value held nor a mean over it;
- **From which page on** — once a dashboard was shown; as soon as Home Assistant opens, whatever its page, with the card loaded [at startup](#load-at-startup);
- **Kept** — on this device, in the browser's storage, the page loaded again or not: 10 days, 10 000 values by entity at most. Each device has its own;
- **Exported** — all of them, with [*Export ▸ Live*](#exporting-data-as-csv).

### Data decimation and aggregation

#### Data decimation

A long time window holds far more values than the graph has pixels: a week of a sensor reporting every few seconds is hundreds of thousands of values over some 900 pixels. Drawing them all froze the page for nothing — they land on the same pixels. So:

- **Curves — one point per column of pixels** — the graph's width is cut into columns of one pixel each.
  - **Several values in a column** — of the history, or an hour of statistics: drawn as one point, their **mean**, each value weighted by how long it lasted. Only the values measured in the column count, in the mean, the minimum and the maximum, never the one from before it: zoomed in or out, no value appears that wasn't measured there.
  - **Minimum and maximum** — kept with it: `showMinMax` draws them as a lighter band around the curve, and the tooltip shows `min / mean / max` (the mean alone when, rounded, the three are the same), with the interval of time the point covers.
  - **A single value** — of the history, drawn as is: zoomed in, every value is there, point by point — only the values recorded: the state in force that Home Assistant repeats at the start of a request (at midnight, for the requests of a day) is not one.
  - **The source** — whether the values come from the statistics or the history: see [Long term statistics](#long-term-statistics).
- **Aggregated — groups chosen** — see [Aggregation](#aggregation): a point a day, an hour, or `pointsPerHour` points an hour, each the function chosen.
- **Timelines — merged under 2 pixels** — states following each other that are each narrower than 2 pixels (too thin to tell apart, or to point at) are merged into one *multiple* block; zoom in and they appear:
  - a state 2 pixels wide or more is always drawn, and a short state alone, between two longer ones, keeps its own color;
  - a timeline of directions (`arrowline`) keeps a row per column of pixels at most: its values' mean — a direction's, circular —, with their min and max, as a curve's.

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/decimation.png" alt="Five days of a value every minute, one point per column of pixels" width="912">

`decimation` is accepted — on the card, an item, an entity or in `entityOptions` — without effect: the card draws what the screen can show, and only that, for a faithful drawing with the best display performance.

#### Aggregation

Instead of a point per column of pixels, a curve can have a point per group of time chosen, each given by the function chosen. On the card, an item, an entity or in `entityOptions` — the curve's own options: moved to another graph, a curve keeps them:

| Option | Values | |
|---|---|---|
| `pointsPerHour` (`points_per_hour`) | a number > 0 | groups of 1 / `pointsPerHour` hours, on the day's grid (`0.5`: 0:00, 2:00, 4:00…) |
| `groupBy` (`group_by`) | `interval` (default), `hour`, `date` | `hour`: an hour each; `date`: a day each, from midnight to midnight — and a bar graph's interval hourly or daily, unless set |
| `aggregateFunc` (`aggregate_func`) | `avg` (default), `median`, `min`, `max`, `first`, `last`, `sum`, `delta`, `diff` | each group's value: its mean (each value weighted by how long it lasted), median, lowest, highest, first (the one in force when it starts), last, the sum of those recorded in it, its highest less its lowest, its last less its first |

- **The same entity several times** — in the YAML, in one item, each with its own `aggregateFunc` (its highest, its lowest and its mean, as mini-graph-card shows them); the card's gestures never put a curve twice in a graph;
- **Groups** — never narrower than a column of pixels; a group without any value carries the value before (`delta` and `diff`: 0);
- **The min/max band** (`showMinMax`) — each group's lowest and highest, whatever the function;
- **On a bar graph** — `aggregateFunc` gives each bar the function over its interval (`max`: the day's total of a sensor reset every day);
- **From the long-term statistics** (long windows) — an hour of them counts as one value, its mean: `median`, `first`, `last`, `sum` and `diff` are then approximate — exact where the history is loaded.

```yaml
type: custom:history-explorer-card
defaultTimeRange: 1w
groupBy: date                 # a point a day
graphs:
  - type: line
    entities:
      - entity: sensor.outside_temperature
        aggregateFunc: max
      - entity: sensor.inside_temperature
        aggregateFunc: min
```

### A value, its unit, how it's written

A value goes from Home Assistant to the screen in three steps. Each option belongs to one of them, and changes nothing else:

| Step | The question | Options |
|---|---|---|
| **1. The value** | Is Home Assistant's number right? | `scale`: times a factor<br>`process`: by a formula |
| **2. Its unit** | Is Home Assistant's unit right? | `unit`: another in its place |
| **3. How it's written** | Which way is it easiest to read? | nothing to set; else `siConversionFactor`, `siHarmonizeMultiple`, `rounding` |

Steps 1 and 2 give the card its value and its unit: the curve, its scale and its bounds (`ymin`, `ymax`, `yrange`, `ystepSize`) are worked out in them. Step 3 only changes the text shown.

#### 1. The value: scale, process

What they give is the value, everywhere: the curve, the legend, the tooltip, the values over the graph, the thresholds of a color.

**`scale`** multiplies it — a power measured on one phase, for three:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.phase_1_power
        scale: 1.732
```

A negative one turns the curve over: its values are then negative, written so.

**`process`** does the same by a formula, where a factor isn't enough — an offset, from °C to °F:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.outside_temperature
        process: state * 1.8 + 32
        unit: °F
```

Both set, `process` first, then `scale`. More on it: [Custom data processing functions](#custom-data-processing-functions).

`valueFactor` is `scale` written as mini-graph-card does (`value_factor`), as a power of 10: `-3` is `scale: 0.001`. Both set, both multiply.

#### 2. Its unit: unit

`unit` replaces Home Assistant's unit, which then exists nowhere; the number doesn't change — Home Assistant says W, the values are in fact in kW:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.heat_pump_power
        unit: kW
```

**Converting into another unit** takes both steps, the number and its unit — from km/h to m/s:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    entities:
      - entity: sensor.wind_speed
        scale: 0.2778
        unit: m/s
```

From W to kW, nothing to convert: that's step 3.

#### 3. How it's written

Nothing to set: the card writes a value for a person.
- **The multiple** — for an SI unit (W, Wh, V, A, g, m, L, lx…), the one keeping what the curve usually shows at most 9999.99: 8 500 W stays in W, 12 345 W is written 12.35 kW, and 1.2 kW is written 1200 W. 12 000 ppm is written 12 ‰, 12 000 BTU/h 12 kBTU/h. Never mW nor mWh: a unit under the SI one only when it's the value's own (a rain in mm stays in mm). Other units (°C, %, hPa…) have no multiple. A meter (state class `total`, `total_increasing`) stays in its unit.
- **The decimals** — 4 significant digits (`21.35`, `1234`), 3 decimals at most; 7 significant digits for a meter.
- **The number format** — the user's in Home Assistant (`12 345,6` in French).

**On a Y axis**, one multiple for all: its labels, its title, and the values in the legend. It's chosen for its labels too: an axis up to 10 000 W is written in kW. An axis of several units (°C and W) writes each as it is. **In the tooltip** and over the graph, each curve has its own best multiple (or the one `siConversionFactor` imposes).

To choose it yourself:

| Option | What it sets |
|---|---|
| `siHarmonizeMultiple` | `graph`, the default: one multiple for the curves of the graph and its linked graphs (300 W beside 16 640 W: both in kW). `none`: each curve its own, on its own Y axis. Also *Appearance ▸ SI multiples* in a graph's menu or the card's |
| `siConversionFactor` | the multiple imposed on a curve, wherever its values are written — see below |
| `rounding` | exactly that many decimals, in the value's unit: `1` writes `20.0`, `0` none |

```yaml
type: custom:history-explorer-card
siHarmonizeMultiple: none          # each curve in its own multiple
graphs:
  - type: line
    entities:
      - entity: sensor.ev_power
        siConversionFactor: 0.001  # this one always written in kW
      - entity: sensor.fridge_power
        rounding: 0
```

`siConversionFactor` is counted from the value's unit — Home Assistant's, or its `unit` option's:

| `siConversionFactor` | Written in | In W | In kW |
|---|---|---|---|
| not set | the best multiple, chosen by the card | W or kW | W or kW |
| `1` | the unit itself, always | W | kW |
| `0.001` | the multiple 1000 times larger, always | kW | MW |
| `1000` | the one 1000 times smaller, always | mW | W |

It wins over `siHarmonizeMultiple`. Two different multiples of a same unit take an axis each; more than two, the graph is split into linked graphs.

The CSV export keeps its own format.

### Custom data processing functions

`process` gives the value by a JavaScript expression, as `scale` does by a factor (see [1. The value](#1-the-value-scale-process)) — an offset, a filter, a shape of its own, or a state another graph type shows. It receives the value as `state` (a string or a number, by the graph and the source). A complex expression slows the drawing down. 

It works for the entities added from the card, the items of `graphs:` and the info panel's.

A humidity shown as a timeline: below 30 %, `dry`; above 70 %, `wet`; in between, `normal`:

```yaml
type: custom:history-explorer-card
graphs:
  - type: timeline
    entities:
      - entity: sensor.room_humidity
        process: '( state < 30 ) ? "dry" : ( state > 70 ) ? "wet" : "normal"'
```

A spike filter for temperature entities: a positive or negative spike is made invalid, and the graph goes over it:

```yaml
type: custom:history-explorer-card
entityOptions:
  temperature:  
    process: '( Math.abs(state) < 100 ) ? state : "unavailable"'
```

### Auto refresh

The graphs follow the values as they change in two ways, which can be combined.

Automatic refresh watches the entities shown and reloads their recent data — the last minutes of history and today's statistics, today's history where the graph is drawn from the history:
- **How often** — at most once every 2 seconds, however often they change, and never sooner than five times what drawing the graphs again last took: many graphs over a long window are refreshed less often, the page never kept busy;
- **Current values** — next to their names (`showCurrentValues`) and over the graph (`showState`), they follow each change at once;
- **A state given by Home Assistant** — each change it pushes, or the state found when asking the history, is a value of the history at its time, drawn at once: the recorder writes the history only every `commit_interval` (its `recorder:` option), and an answer of the history that doesn't have it yet doesn't take it away;
- **Late statistics** — a period Home Assistant compiles later than expected is asked again at each refresh until it comes.

It's on by default; `automatic: false` turns it off (the card then refreshes only when the page is reloaded, or at the interval below):

```yaml
type: custom:history-explorer-card
refresh:
  automatic: false
```

With many fast changing entities, the automatic refresh can strain the database with its requests: a refresh at a fixed rate, whatever the sensors do, is then better — here, every 30 seconds (the page reloaded after the interval is changed):

```yaml
type: custom:history-explorer-card
refresh:
  interval: 30
```

### Configuring the UI

#### Gesture settings

Every gesture is told apart by two thresholds, one pair for a mouse or a pen, one for a finger:
- **the long-press duration** — a press held this long is a long-press; a second press this soon after a release is a double-click (or a tap-then-drag) — where a double-click means something else, a click acts once this long has passed without one; after a tap on a label, a graph's ⠿ zone or the Y axis, the page doesn't scroll from there for that long, so that a drag can follow;
- **the precision** — a pointer that moved further than this is dragging; a label, a button or a curve within it of the pointer can be picked.

And, for every pointer, **the reading time of a word**: a tooltip or a message stays up 0.5 s, plus this per word it holds.

Raise them for a less steady or slower hand, or a slower reading. In the YAML (any card), or in *Global ▸* of the options menu:

```yaml
type: custom:history-explorer-card
gestures:
  longPress: 500        # ms, mouse and pen (200 to 2000; default 500)
  longPressTouch: 500   # ms, finger
  precision: 8          # px, mouse and pen (4 to 20; default 8)
  precisionTouch: 12    # px, finger (4 to 20; default 12)
  readingTimePerWord: 400   # ms per word of a tooltip or a message (100 to 1000; default 400)
```

A value out of bounds is brought within them. They apply to every card and info panel of the page: whether set in a card's YAML or in the menu, the last one to speak wins (two cards setting one differently: an alert), and they are kept on every device, whatever the card's persistence options — as the info panel's switch.

#### Header text

`header` changes or removes the default header (*History explorer* and the card's version):

```yaml
type: custom:history-explorer-card
header: 'My sample history'
              # or: ' ' — a single space removes the header and leaves some padding space
              # or: hide — removes the header entirely
```

#### Dark mode

The card's colors follow the theme, dark or light, as Home Assistant says it is; its menus, the theme's font and its size. With the default theme, or another modern theme that sets the dark mode flag, the default settings are right. With an older theme that uses the legacy format and doesn't properly set the dark mode flag, the card may end up in the wrong mode. The mode is then forced, dark or light:

```yaml
type: custom:history-explorer-card
uimode: dark
```
Replace dark with light to force light mode instead.

#### Customizing the color of UI elements

`uiColors` sets the colors of the card's elements:

```yaml
type: custom:history-explorer-card
uiColors:
  gridLines: '#ff000040'
  labels: green
  buttons: '#80f00050'
  selector: 'rgba(255,255,255,255)'
  closeButton: '#0000001f'  # the bar interval selector's background
  cursorLine: '#ff000080'   # the cursor line's color (see The cursor line below)
```

#### The cursor line

While the pointer is over a graph's plot area (a mouse, or a pen held above the screen), a thin vertical line follows it: an easy way to read the time of a change, and to compare it across graphs. By default it's drawn on timelines only. `cursor` sets where, and `tooltip.mode` whether the other graphs' tooltips open with it:

```yaml
type: custom:history-explorer-card
cursor:
  mode: auto          # auto (the default): on the graph under the pointer only
                      # all: on every graph in all at once, at the same time — to line events up
                      # hide: never
  types: [timeline]   # the graphs it follows the pointer over, by type: timeline (the default),
                      # line, bar, arrowline — or all
tooltip:
  mode: auto          # auto (the default): the tooltip of the graph under the pointer only
                      # all: with cursor.mode all, this graph's tooltip opened at the line's time too
uiColors:
  cursorLine: '#ff000080'   # its color (the grid lines' color by default)
```

They are options of the graph, as its alignment: set on the card for every graph, on an item, beside a `group:` for its items, on an entity or in `entityOptions` for the graph the entity is in; the graph's own value wins. Each graph:
- `cursor.mode: auto` — the line on it, while the pointer is over it, when its type is listed in `cursor.types`;
- `cursor.mode: all` — the line on it and on every other graph in `all`, at the same time — each at its own place for that time, whatever its plot's width —, as soon as the pointer is over one of them whose type is listed in `cursor.types`; a graph whose type isn't listed shows the line, without the pointer over it starting it;
- `cursor.mode: hide` — no line on it;
- `tooltip.mode: all`, with `cursor.mode: all` — its tooltip opened at the line's time while the pointer is over another graph: each of its series' value at that time (as the tooltip's `all` behavior shows them), closed when the line goes.

*Behavior ▸ Cursor ▸* of a graph's menu (or of the card's options menu, for every graph) sets them, for the graph whatever its type: None; Graph pointed at; All graphs; All with tooltips.

For example, to line up a heating timeline with the temperature curves, their tooltips read at once:

```yaml
type: custom:history-explorer-card
cursor:
  mode: all
  types: [line, timeline]
tooltip:
  mode: all
```

#### Changing the UI layout

`uiLayout` sets where the toolbar and the entity selector go:

```yaml
type: custom:history-explorer-card
uiLayout:
  toolbar: top
  selector: bottom
```
Each takes `top`, `bottom`, `both` or `hide`: `both` shows the element at the top and at the bottom — on a long card, much scrolled —, `hide` not at all. The interval selector of total increasing entities is hidden with `interval: hide`.

**Sticky toolbars** — `top`, `bottom` or `both` kept floating over the graphs, the controls in reach while scrolling through a long list of graphs. On a phone, a sticky bottom toolbar holding the entity selector makes its list hard to reach:

```yaml
type: custom:history-explorer-card
uiLayout:
  sticky: top   # the top toolbar kept on the screen
```

The magnifiers + and − of the time range control work the other way round with:

```yaml
type: custom:history-explorer-card
uiLayout:
  invertZoom: true
```

`labelAreaWidth` sets the width of the Y labels' area beside the graphs (`auto` by default: 49 px, 35 px on a small screen — see [The card's formats](#the-cards-formats)), `labelsVisible: false` hides the timelines' rows' names (the Y axes' labels: `labelsLeft` and `labelsRight`, see [Y axis scaling](#y-axis-scaling)):

```yaml
type: custom:history-explorer-card
labelsVisible: false   # no entity names above the timelines' rows
labelAreaWidth: 90     # the width of the label area in pixels, default is auto
```

#### Graph sizes

The graphs' heights:

```yaml
type: custom:history-explorer-card
lineGraphHeight: 100     # default line graph height is 250
barGraphHeight: 100      # default bar graph height is 150
timelineBarHeight: 18    # timeline bar height (default is 24)
timelineBarSpacing: 30   # spacing from the top of one timeline bar to the next (default is 40)
```

A line or bar graph — added from the card or written in the YAML — can have a height of its own, which wins over the card's:

```yaml
type: custom:history-explorer-card
entityOptions:
  humidity:
    height: 150        # set the height of all humidity graphs to 150
graphs:
  - type: line
    options:
      height: 200      # explicitly set the height of this manually defined graph
    entities:
      - entity: sensor.outside_temperature
```

#### The card's formats

The card lays its graphs out by the room it has, so that the curves take the most of it:

| Format | When | What changes |
|---|---|---|
| **Normal** | the others | the Y axes' units along them |
| **Small** | the browser's window under 640 px wide | the Y axes' units above them, written across, the plots wider — each graph a little higher for it |
| **Very small** | the card under 300 px wide | as mini-graph-card: the Y labels in the plot — see [A narrow card](#a-narrow-card) |

The side margins are 4 px, up to a card 560 px wide; on a wider one they grow with it, up to 16 px at 1400 px — in line with the card's title. A timeline's or arrowline's rows have their name above them in every format. `yLabels` sets where a graph's Y labels are, whatever the format: `outside` (as normal; a timeline's names left of its rows), `above` (as small) or `inside` (as very small):

```yaml
type: custom:history-explorer-card
yLabels: above
```

#### A narrow card

A card narrower than 300 px (two cards side by side on a phone, a grid of small cards) keeps its graphs readable, as mini-graph-card does:
- the toolbar's date, range and search each on a line of their own;
- the Y labels inside the plot (as `yLabels: inside`; `yLabels: outside` keeps them beside it), which keeps its width;
- the text a little smaller; the legend's names shortened, each value kept;
- the values over a graph, the first one large, the others small on its right;
- a menu takes the room there is, a tooltip stays within the screen.

In detail:
- the toolbar: when even the short date and the range don't fit side by side, the date (‹ ›), the range (🔍 − + and its name) and the entity search each on a line, centered;
- the Y labels inside the plot, each in a box of the card's background 80 % opaque (opaque while the pointer is near them), at mini-graph-card's size (10.5 px), a label whose box would touch another one skipped; dragged along them, an axis moves (a finger or a pen: a tap, then a second press right away) — a click, a long press or a hover there are the curves' (see [Y axis scaling](#y-axis-scaling));
- the handle, the padlock, the chain icon and the close button each in a box like the Y labels', over the legend's labels or a timeline's rows, taking no room — on the box a gesture is theirs, beside it the label's;
- the legend, the time labels and a timeline's text in 11 px (12 px, and 13 px for a timeline's states, otherwise); the legend's lines below the first taking the whole width; the time labels' step grown until they fit side by side;
- the legend's names shortened, every curve of the graph at the same step: a qualifier many entities carry as its initials (`(Filtered)` → `(F)`), the start of the name — the device's name, or the words shared with another curve — abbreviated (`M-F V…`), the articles removed, that start removed where two curves don't then read the same, then '…' before the value;
- the values over a graph (`showState`): the first curve's large, the others small in a column on its right, each cut ('…') rather than wrapped; the statistics a little smaller;
- a menu takes the room there is, opening without a submenu (a submenu then leaves the start of its lines); a tooltip wider than the card stays within the screen.

The card follows its width as it changes (a screen turned, a window resized).

#### The clock

The times are shown with Home Assistant's own clock setting (12 or 24 hours). `hour24: true` shows the 24-hour clock, `hour24: false` the 12-hour one, whatever that setting.

```yaml
type: custom:history-explorer-card
hour24: true
```

**Time zone** — the one chosen in your Home Assistant user profile (your name at the bottom of the sidebar, *Time zone*): the device's by default, or the server's — the house's time wherever you look from. The same for all the card shows, the CSV exports too. Home Assistant's daily, weekly and monthly statistics always follow the house's days.

#### Changing the horizontal time tick density

By default, the time ticks' density is automatic, by the card's width. Whatever the density, the time labels always fit side by side: when they wouldn't, the step between two grows (two hours instead of one, a week instead of a day, two months instead of one…) until they do. The graphs of a same density have the same step, the narrowest plot's: a time reads alike from one graph to the next. It's a compromise between looking good (no clipping), being readable on every screen, from a phone to a wall-sized 8k TV, and taste: the default suits most cases; `timeTicks` sets another density, on the card or at any other level.

The year of the window's left end is shown in bold, in the margin left of the plot, on the line of the time labels — on every graph that shows its time labels and has room for it there (none when its Y labels are inside the plot, as on a narrow card). When the axis already shows that year at its left end (a window ticked by month starting on 1 January), the margin shows none.

```yaml
timeTicks:

  # the density: auto (the default), by the card's width, or the one chosen, whatever that width
  density: 'highest'          # auto, low, medium, high, higher, highest

  # shorter dates on the time ticks, more room for a high density
  dateFormat: 'short'         # normal (default) or short
```

Example with no `timeTicks` and everything set to automatic defaults:

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tick-density-auto.png" alt="Time ticks, automatic density" width="632">

Using `density` at `higher`, leaving the date format at normal:

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tick-density-higher.png" alt="Time ticks, density: higher" width="632">

And same as above but setting the dateFormat to short:

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tick-density-short.png" alt="Time ticks, density: higher, dateFormat: short" width="632">

`densityOverride` is another name of `density`.

### Persistence

#### What is kept, and where

The default values of the two options, when the YAML doesn't set them (see [Enabling persistence](#enabling-persistence-enablepersistence--enablemultidevicepersistence)):

| Option | Default on a card with `graphs:` | Default on a card with only entities added from it |
|---|---|---|
| `enablePersistence` | `none` — but `entities` for the entities added from the card | `all` |
| `enableMultidevicePersistence` | `none` — but `entities` for the entities added from the card | `all` |

What each variable obeys, for its persistence on this device and on every device:

| Variable | Kept on this device by | Kept on every device by |
|---|---|---|
| The time range | `range` (either option) | `enableMultidevicePersistence: range` |
| The magnifier's mode | `range` (either option) | `enableMultidevicePersistence: range` |
| The entities the selector lists (`recordedEntitiesOnly`) | `range` (either option) | `enableMultidevicePersistence: range` |
| The graphs' order, the linked graphs' too | `order` (either option) | `enableMultidevicePersistence: order` |
| Every option of a curve — `type`, `color`, `fill`, `lineMode`, `interpolation`, `lineWidth`, `alignment`, `siHarmonizeMultiple`, `siConversionFactor`, `pointsPerHour`… —, its `groupId` (its splits) | `entities` (either option) — a YAML entity: its own option first | `enableMultidevicePersistence: entities` — a YAML entity: its own `enableMultidevicePersistence` first |
| A curve hidden (`hidden`), its points (`showPoints`), its tooltip behaviors, its graph's Y axes locked with their ranges (`yAxisLock`: the padlock, or a gesture on a Y axis) | `enablePersistence: entities` — a YAML entity: its own `enablePersistence` first | Never |
| The info panel's switch, the gesture thresholds | Always | Always |
| On a YAML curve in its YAML group (in one graph of it or several), an option no menu, gesture or control of the card sets — `siConversionFactor`, `unit`, `scale`, `process`, `name`… —, and on a card showing no menu (no entity selector, one graph, no legend), those of the menus too | Never: the YAML's, always | Never |
| The statistics export's period | Always | Never |
| What the card worked out, to spare working it out again: the statistics probes' verdicts (a day), the automatic Y axes, the entity selector's widths and shorter lines | Always, until a new version of the card — let go then: the card's title reads "(new)" after its version, that first time only | Never |

`enableMultidevicePersistence` is the sync across devices: what it syncs is kept on this device too ("either option"). On a YAML curve in its YAML group, only what the card can set is kept; a value kept of another option is let go at the next load. A curve added from the card, or a YAML curve moved to another group (a copy no YAML speaks for), keeps every option; it goes back to its YAML when deleted (it comes back in its YAML group), put back in its group, or by *Reset ▸ Keep my additions*. Not kept: what the YAML says, at each load. Kept: a change of the YAML still wins — the last one to speak wins.

#### Enabling persistence (`enablePersistence` / `enableMultidevicePersistence`)

By default, nothing about this card's state persists across reloads: the time range always reopens at `defaultTimeRange`, graphs always display in their YAML order, and every static (YAML-defined) entity always shows exactly what YAML says, regardless of any zoom, pan, reorder, or edit made through the UI on any device.

There are two exceptions to that default, because they'd otherwise behave in a way nobody wants:

- **The entities added from the card** (not in `graphs:`) — no YAML value to fall back to: if nothing remembered them, they'd vanish at every reload; so they default to full persistence (on this device and across devices, see below).
- **The time range and the graphs' order on a card without YAML entities** — such a card has nothing fixed to anchor either of those to, so they default to full persistence too, for the same reason.

Everything else (the time range and graph order on a card that *does* have static entities, and every field of every static entity) defaults to `none`, i.e. always YAML.

Two options change any of these defaults explicitly, at the card level (`enablePersistence`/`enableMultidevicePersistence` cover `range`, `entities`, and `order`) or per entity (individual fields only — see below):

```yaml
type: custom:history-explorer-card
defaultTimeRange: 24h
enablePersistence: entities              # this device remembers on its own — no cross-device sync
enableMultidevicePersistence: range     # this device's time range syncs across the user's devices via Home Assistant
```

- **`enablePersistence`** — turns on persistence in local browser storage only. This device remembers its own changes; nothing syncs to or from the user's other devices.
- **"Last one to speak wins"** — each source that can speak keeps its own image of what it said last: the YAML (what it said the previous time on this device), the Home Assistant account (what this device last received from it — never what it wrote there itself, which may not have landed yet), and this device's own UI.
  - **On each load** — every source is compared with its own image only; a difference means that source spoke: its image is updated, and its change applies.
  - **Option by option** — the YAML wherever it sets one for the entity (its own line, its item, `entityOptions` or the card): an option a source changed replaces what the others said of that option only (the entity's other options, and the other entities, are untouched); an option both the YAML and another source changed: the YAML's. Reordering graphs in the YAML counts as a change for every entity of the moved graphs.
  - **Options the YAML doesn't set** — one it has never set (no `defaultTimeRange`) never speaks; one it stops setting speaks, on the card as on a curve: its default comes back, what was chosen on the card is lost.
  - **A new device** (or its browser storage cleared) — no image of its own yet: with `enableMultidevicePersistence`, it compares the YAML with the image saved in the Home Assistant account, so it gets what the user's other devices saved — unless the YAML changed since, which then wins there too; with `enablePersistence` alone, it gets the YAML.
- **`enableMultidevicePersistence`** — syncs across devices: turns on persistence in both local storage *and* the Home Assistant user account, so this device's changes sync across the user's other devices too. Where both options cover the same field, `enableMultidevicePersistence` always wins — that field syncs across devices, `enablePersistence` on the same field only matters for what `enableMultidevicePersistence` doesn't already cover.
- **`none`** — explicitly turns persistence off for a scope that would otherwise default to `all` (a card with only entities added from it, not to be remembered), without needing the other option to also be `none`.

Both accept `range`, `entities`, `order` (the display order of the graphs — card-level only, since a position only means something relative to every other graph, not a property of one entity), or `all` at the card level (top-level YAML key, alongside `defaultTimeRange`):

```yaml
type: custom:history-explorer-card
enableMultidevicePersistence: all   # persist everything, synced across devices
```

A card with only entities added from it, to behave like a fixed dashboard (nothing remembered) turns the default persistence off explicitly:

```yaml
type: custom:history-explorer-card
enableMultidevicePersistence: none   # this device never syncs the entities added from the card, the range, or the order
enablePersistence: none               # ...and doesn't remember them locally either
```

Or kept on this device, not synced across devices, on such a card:

```yaml
type: custom:history-explorer-card
enableMultidevicePersistence: none   # no Home Assistant sync
# enablePersistence unset — 'all' on such a card: kept on this device
```

See [Persistence for specific entities](#persistence-for-specific-entities) for the entity-level syntax (a precise list of fields, or `entities`/`all`/`none`, falling back to the card-level default above when unset — `order` isn't available at this level, see above).

#### Persistence for specific entities

Any YAML entity in `graphs:` can set its own (else its item, its `group:`, `entityOptions`) `enablePersistence` and/or `enableMultidevicePersistence` (what each does at the card level: see [Enabling persistence](#enabling-persistence-enablepersistence--enablemultidevicepersistence)):
- **A list of fields** — the ones it covers;
- **`entities` / `all`** — every field;
- **`none`** — nothing, explicitly;
- **Not set** — the card-level default for that option, which for a YAML entity is `none` (always YAML) unless the card says otherwise:

```yaml
graphs:
  - type: line
    entities:
      - entity: sensor.living_room_target_temp
        color: '#3e95cd'
        enableMultidevicePersistence: [color, groupId]   # sync this device's color and grouping choices
                                                             # across the user's other devices too
      - entity: sensor.boiler_state
        enablePersistence: all                             # this device remembers everything about this
                                                             # entity on its own — no cross-device sync
```

Protectable/coverable fields (`order` isn't one of them — it's card-level only, see [Enabling persistence](#enabling-persistence-enablepersistence--enablemultidevicepersistence)):
- **Every option of a curve** — `type`, `interval`, `color`, `fill`, `dashMode`, `lineMode`, `interpolation`, `lineWidth`, `showPoints`, `sizePoints`, `showMinMax`, `hidden`, `yAxis`, `alignment`, `siHarmonizeMultiple`… — under its own name; on a YAML curve in its YAML group, one no action of the card sets (`name`, `unit`, `scale`, `siConversionFactor`…) is accepted with no effect (see [What is kept, and where](#what-is-kept-and-where));
- **Axes and tooltip** — `yAxisLock` (its graph's Y axes locked, with their ranges), `largeScreenTooltip`, `smallScreenTooltip`, `largeChartTooltip`, `smallChartTooltip` (the tooltip behaviors);
- **Layout** — `groupId`.
- **Never synced** — `hidden`, `showPoints`, the tooltip behaviors and `yAxisLock`: only `enablePersistence` keeps them, on this device;
- **`groupId`** — also covers how graphs are linked (a double-click, a drop, the graph menu); their order within their block follows `order`, like the order of everything else.

This entity-level option only applies to static entities defined here in `graphs:`. The entities added from the card have no YAML entry to attach it to — they're governed entirely by the card-level `enablePersistence`/`enableMultidevicePersistence` (which default to `all` for a card without YAML graphs, see above).

---

## Options

### Entity options

A line graph added from the entity list takes the default settings and its automatic color. `entityOptions` overrides them for specific entities, device classes or whole domains: a fixed Y axis range for every humidity sensor, a color or a line mode for the power graphs.

```yaml
type: custom:history-explorer-card
entityOptions:
  humidity:                 # every humidity sensor
    color: blue
    fill: rgba(0,0,255,0.2)
    ymin: 20
    ymax: 100
    lineMode: lines
  sensor.outside_pressure:  # this entity
    color: green
    fill: rgba(0,255,0,0.2)
    lineWidth: 2
  sensor:                   # every other entity of the sensor domain
    color: red
    fill: rgba(0,0,0,0)
```

It also changes the graph type of entities, device classes or domains: a number shown as a timeline instead of a line graph, or the wind direction sensors shown as compass arrows by default:

```yaml
type: custom:history-explorer-card
entityOptions:
  sensor.wind_bearing:      # compass arrows instead of a line graph
    type: arrowline
    color: black            # the arrows' color — without it, the theme's
    fill: rgba(0,0,0,0.2)   # the arrows' background
```

#### Pattern-based entity options

`entityOptions` accepts two forms: the **dict form** (keyed by entity id, device class or domain) and a **list form** that supports glob pattern matching. The list form is the recommended one to style families of sensors alike.

```yaml
type: custom:history-explorer-card
entityOptions:
  - match: "sensor.temperature*"
    lineMode: curves
    showPoints: true
    color: '#3e95cd'

  - match: "sensor.*_power"
    lineMode: lines
    dashMode: [10, 4]
    lineWidth: 2

  - match: "sensor.*_energy*"
    type: bar

  - match: ["sensor.pressure*", "sensor.humidity*"]
    lineMode: lines
    ymin: 0

  - entity: sensor.sun_azimuth
    type: arrowline
    color: red
```

`match` takes a pattern or a list of them, with the [wildcards](#yaml-configuration-for-preconfigured-graphs) of every pattern, tested against the full entity id (`sensor.outside_temperature`); `entity` instead of `match`: an exact entity id.

##### Priority rules

`entityOptions` is either a dict or a list, not both:
- **dict form** — the entry of the entity id if there is one, else the entry of its device class, else the entry of its domain (one entry only, never merged);
- **list form** — every entry whose `match` (or `entity`) matches the entity id applies: the first one wins for each option, the later ones fill in the options it doesn't set. Device classes and domains aren't matched in this form — use a pattern (`sensor.*temperature*`).

Either way, an option set on an item or on the entity itself wins over `entityOptions` (see [The same options at every level](#the-same-options-at-every-level)).

### The same options at every level

The options below can be set at these levels: on the card (for everything in it), in `entityOptions`, on an item of `graphs:` (for its entities) and on an entity — and beside a `group:`, for its items; the most specific one wins: **entity → item → `group:` → `entityOptions` → card**. Those set at fewer levels show it in their boxes (see [Complete list of options](#complete-list-of-options)); among them:
- **`type`, `name` and `siConversionFactor`** — an entity's: on the card, `type` is the card's own and `name` mini-graph-card's title; on an item, `type` is the item's own and its `title` names it;
- **`lineColor`** — a graph's: a color by place in it;
- **`showStateFor`, `showStatsFor`** — a graph's: they choose among its curves;
- **What the whole card shares** — its header, its toolbar, its time range, its refresh, the export file's format.

What a curve keeps:
- **Its own options** — how it's drawn, its values, its states' colors and texts, its tooltip's behavior, its color, its statistics and attributes (`statistics.enabled`, `statistics.force`, `statistics.period`, `csv.exportAttributes` — an entity shown several times: on if one of its curves says so, the finest period of theirs): taken from the levels when it's added, and kept, also when it's moved to another graph (its color changed only when another curve there already has it);
- **The graph's options** — its Y axes (`yAxis`), its values over it (`showState`, `showStats`, `showStateFor`, `showStatsFor`)…: a curve moved takes those of the graph it lands in;
- **The YAML's changes** — a curve of the YAML follows every later change of the YAML, at whatever level, option by option (see "Last one to speak wins" in [Persistence](#persistence)); a curve added from the card isn't the YAML's: a change of the YAML doesn't reach it.

**The graph's own options**, set on an entity or in `entityOptions`, apply to the graph the entity is shown in; beside a `group:`, to its items' graphs; the item's own value wins:
- **Its legend's place** — `legendPosition`;
- **Y axes** — `ymin`, `ymax`, `yminRight`, `ymaxRight`, `yrange`, `yrangeRight`, `yScaleSteadiness`, `yScaleSteadinessRight`, `axisAddMarginMin`, `axisAddMarginMax`, `ystepSize`, `ylock`, `logarithmic`, `labelsLeft`, `labelsRight`, `alignment`, `yLabels`;
- **The graph** — `stacked`, `barSpacing`, `height`, `lineGraphHeight`, `barGraphHeight`, `showTimeLabels`, `timeTicks.density`, `timeTicks.dateFormat`, `showGrid`, `labelsVisible`, `labelAreaWidth`, `timelineBarHeight`, `timelineBarSpacing`, `uiLayout.interval`, `combineSameUnits`;
- **Its header and the look of its values** — `showName`, `showIcon`, `icon`, `iconImage`, `alignHeader`, `alignIcon`, `alignState`, `fontSize`, `fontSizeHeader`, `nameAdaptiveColor`, `iconAdaptiveColor`;
- **Its colors** — `uiColors.gridLines`, `uiColors.cursorLine`, `uiColors.labels`, `uiColors.closeButton`;
- **Its cursor line and its tooltip** — `cursor.mode`, `cursor.types`, `tooltip.mode`, `tooltip.size`, `tooltip.showLabel`, `tooltip.showDuration`, `tooltip.showColorsLine`, `tooltip.showColorsTimeline`;
- **`height`** — `lineGraphHeight` and `barGraphHeight` at once; set at the same level, they win over it.

How options are read:
- **Names** — an option is spelled the same at every level; its aliases (the names and values in the list below, mini-graph-card's among them) are accepted everywhere, mixed freely with the card's own names — an option set under two names: the card's own name wins;
- **Values from a list** (`lineMode`, `interpolation`, `yAxis`, `tooltip.size`, `uiLayout.toolbar`…) — read whatever their case and spaces (`Curves`, `B-Spline`); an unknown one is left out, the option keeping its default, with a warning in the browser's console;
- **A configuration that makes no sense** — kept as written, with a warning in the console (a `sizePoints` smaller than the line's width: its points hidden by it);
- **An item's options** — under its `options:`, or directly on the item, next to `type:` and `entities:` (`options:` wins if both are set):

```yaml
type: custom:history-explorer-card
interpolation: makima          # every curve of the card
ylock: true                    # every graph of the card
graphs:
  - type: line
    lineMode: smart            # same as under options:
    options:
      ylock: false             # this item only
    entities:
      - entity: sensor.outside_temperature
      - entity: sensor.inside_temperature
        interpolation: steffen # this curve only
```

`fill`, `showMinMax`, `showState`, `showStats`, `dashMode`, `lineMode`, `interpolation`, `lineWidth`, `showPoints`, `netBars` and `exclude` set on an item are the default of every entity of that item; an entity's own value always wins.
- **`options.exclude`** (else the card's `exclude`) — the one exception to "most specific wins": it combines with each wildcard entity's own `exclude:`, both applying together;
- **Several wildcard patterns** — sharing one item: the common styling set once instead of on each pattern:

```yaml
type: custom:history-explorer-card
graphs:
  - type: line
    options:
      fill: rgba(0,0,0,0)
      showMinMax: statistics
      exclude: '*fridge*'   # applies to every wildcard entity below
    entities:
      - entity: sensor.*puissance*
      - entity: sensor.*power*
```

On the card, they act as the fallback default when neither the entity, its graph nor `entityOptions` set a value:

```yaml
type: custom:history-explorer-card
lineWidth: 2
dashMode: shortlines
showMinMax: statistics
```

### Complete list of options

#### Options for all your cards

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
| **`defaultInfoPanel`** | **Default** not set: the menu's switch<br>`true`: the card replaces the history graph of Home Assistant's more info popup, for every card of the page; `false`: Home Assistant's own. The switch *Global ▸ Enhanced native history* still changes it — see [Enabling the info panel](#enabling-the-info-panel) |
| **`infoPanel`** | **Default** not set<br>The info panel's own options — the card's options, for the graph shown in the more info popup — see [Info panel — replacing the HA more info popup](#info-panel--replacing-the-ha-more-info-popup) |
| **`gestures.longPress` / `gestures.longPressTouch`** | **Default** `500`<br>How long a press lasts to be a long press, in ms (200 to 2000): `longPress` with a mouse or a pen, `longPressTouch` with a finger. For every card and device; also set from *Global ▸* in the options menu — see [Gesture settings](#gesture-settings) |
| **`gestures.precision` / `gestures.precisionTouch`** | **Default** `gestures.precision`: `8`; `gestures.precisionTouch`: `12`<br>How far the pointer moves before it drags, and how near a label or a curve it picks it, in px (4 to 20): `precision` with a mouse or a pen, `precisionTouch` with a finger. For every card and device — see [Gesture settings](#gesture-settings) |
| **`gestures.readingTimePerWord`** | **Default** `400`<br>How long a tooltip or a message stays up per word, in ms (100 to 1000), after 0.5 s. For every card and device — see [Gesture settings](#gesture-settings) |

#### Options of a card and its content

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

See [The same options at every level](#the-same-options-at-every-level).

Each option in **bold**, its aliases — other names it is read under — in *italics* under it.

Under each option, five icons say where it can be set, always in the same order — an empty one: not there. In each table: first the options of the highest levels alone, then by subject, then by name.

| Icons | Set |
|---|---|
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | on the card, for all of it |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O---.svg" alt="· O · · ·" height="16"> | in `entityOptions` |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/--G--.svg" alt="· · G · ·" height="16"> | beside a `group:`, for its items |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | on an item of `graphs:` |
| <img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/----E.svg" alt="· · · · E" height="16"> | on an entity |

`auto`, wherever an option has it, is its default and means: do the best — the card chooses for you, as the screen and what it shows say (the card's width, the screen's size, the curves shown together…), the easy choice when starting. Its choices put first the curves' plot as large as possible, for the curves to be readable; then the curves meant to be compared lined up — a group's —; then a tidy look.

#### Item and entity options

| Option | Description |
|---|---|
| **`graphs`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set: every entity added from the card<br>The entities shown each time the dashboard opens, before those added from the card: a list of items, each its `type`, an optional `title`, its `entities` and its `options`, or a `group` of items — see [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs) |
| **`entityOptions`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set<br>Options given once for the entities they target — by entity id, device class or domain (as a key), or by pattern (a list of entries with `match:`) —, for the YAML entities and the ones added from the card — see [Pattern-based entity options](#pattern-based-entity-options) |
| **`excludeFilterEntities`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** none<br>The entities left out of `filterEntities`' result: a pattern or a list of them — see [Adding entities](#adding-entities) |
| **`filterEntities`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** every entity listed<br>The entities the entity selector lists: a pattern (`sensor.*energy*`, `*` as a wildcard) or a list of them — see [Adding entities](#adding-entities) |
| **`recordedEntitiesOnly`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `false`<br>`true`: the entity selector lists only the entities recorded in Home Assistant's database — the others have no history, only the states heard on this device (see [Entities not recorded](#entities-not-recorded)). It only filters that list, never what a curve is drawn from. The button on the left of its field changes it — see [Adding entities](#adding-entities) |
| **`exclude`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C-GIE.svg" alt="C · G I E" height="16"> | **Default** not set<br>Entities left out of a wildcard `entity:` (`sensor.*`, but not `*fridge*`): a string, a list, or `{entity: '...'}`. An item's `exclude` (else the card's) and an entity's combine — see [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs) |
| **`nameMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The names shown: `full`, Home Assistant's (the device's and the entity's); `entity`, the entity's own; `device`, the device's; `auto`, the entity's own, the full one where two entities shown would have the same — see [Legend / entity labels](#legend--entity-labels) |
| **`combineSameUnits`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: an entity added from the card goes into the last graph, where set for it, when their units are compatible (W and kW), instead of a new graph — see [Grouping multiple entities into a single graph](#grouping-multiple-entities-into-a-single-graph) |
| **`name`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O--E.svg" alt="· O · · E" height="16"> | **Default** the entity's name<br>The curve's name, in the legend and the tooltip, instead of the entity's friendly name |
| **`options`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/--GI-.svg" alt="· · G I ·" height="16"> | **Default** not set<br>The item's options, for its entities; an entity's own value wins. They can also be written on the item itself, beside `type:` (a `group:`'s too, beside `group:`) — `options:` wins when both are set — see [The same options at every level](#the-same-options-at-every-level) |
| **`entities`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | **Default** none<br>The item's entities, in the order they are drawn. Each is an `entity:` with its own options; a wildcard (`sensor.*_power`) adds every matching entity — see [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs) |
| **`group`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | **Default** not set<br>An element of `graphs` holding a list of its items, linked into one block, their plots lined up with each other. Its options are written beside `group:`, as an item's beside `entities:`, for its items; its `alignment` is the block's own, its items `justified` together unless one sets its own — see [Linked graphs](#linked-graphs) |
| **`title`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/---I-.svg" alt="· · · I ·" height="16"> | **Default** none<br>The item's title, shown in its graph's header. Without it, `showName: true` shows the first curve's name — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`attribute`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/----E.svg" alt="· · · · E" height="16"> | **Default** not set: the entity's state<br>One of the entity's attributes, drawn instead of its state, from the history only (Home Assistant keeps no statistics of attributes). A number is drawn as a curve, anything else as a timeline. `forecast.0.temperature` reads a sub-attribute, level by level — see [Attributes](#attributes) |
| **`entity`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/----E.svg" alt="· · · · E" height="16"> | **Default** none: required<br>The entity's id. `*` is a wildcard (`sensor.*`), `exclude` leaves matches out. An attribute can follow the id: `climate.salon.current_temperature` — see [YAML configuration for preconfigured graphs](#yaml-configuration-for-preconfigured-graphs) |

#### Curve and graph options

| Option | Description |
|---|---|
| **`dashMode`**<br>*`line_style`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `solid`<br>The line's style: `solid`, `points`, `shortlines`, `longlines`, `pointline`, or a pattern of dashes and gaps in px — a list (`[10, 4]`) or a string as CSS writes it (`'10,4'`) — see [Line stroke style](#line-stroke-style) |
| **`interpolation`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `monotone`<br>The algorithm drawing a smooth curve, in the `curves` and `smart` modes: `monotone` (never overshoots), `steffen` (flat only at real peaks), `makima` (follows the local trend), `catmullrom` (the smoothest through the values) or `bspline` (mini-graph-card's). `akima` is `makima` — see [Curve interpolation](#curve-interpolation) |
| **`lineMode`**<br>*`smoothing`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `curves` in the YAML, `smart` added from the card<br>How the line joins the values: `curves`, a smooth curve (see `interpolation`); `lines`, straight segments; `stepped`, a step at each new value; `smart`, a curve, with a flat dashed line over a sensor's silences. `true` is `curves`, `false` is `lines` — see [Line modes](#line-modes) |
| **`lineWidth`**<br>*`width`, `line_width`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `2`<br>The width of the line, in px. Also set from the curve menu, *Appearance ▸ Width* — see [Line appearance](#line-appearance) |
| **`showLine`**<br>*`show_line`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the curve's points only, without the line between them (shown, unless `showPoints: false`) — see [Line modes](#line-modes) |
| **`showMinMax`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>A band between the minimum and the maximum around the curve, where several values fall in one point: `all` (or `true`), everywhere; `max` / `min`, only its half above / below the curve; `statistics` / `history`, only where the curve comes from them; `false`, none — see [Showing the min/max statistical range](#showing-the-minmax-statistical-range). An arrowline's: a light sector of a disc each side of its arrows (`max` clockwise, `min` anticlockwise) — see [Compass arrow graphs](#compass-arrow-graphs) |
| **`showPoints`**<br>*`showSamples`, `show_points`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hover`<br>Dots on the measured values: `hover`, only the one under the pointer; `true`, all of them; `false`, none; a number, all of them with that radius in px. A long press near the curve shows or hides them — see [Displaying individual samples](#displaying-individual-samples) |
| **`sizePoints`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the line width + 2 px<br>The diameter of the dots on the values, in px; without it, the line's width + 2 — see [Displaying individual samples](#displaying-individual-samples) |
| **`fixedValue`**<br>*`fixed_value`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the curve drawn as a flat line over the whole window, at its last value in the window — see [Line modes](#line-modes) |
| **`hidden`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the curve hidden when the card opens; its legend label is struck through, and a click on it shows the curve — see [Legend / entity labels](#legend--entity-labels) |
| **`showGraph`**<br>*`show_graph`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the curve is neither drawn nor in the legend, but its value is still shown over the graph. A graph none of whose curves is drawn shows only its header and its values — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`legendPosition`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `top`<br>`left`: the legend in a column left of the left Y axis' labels, in the room they leave — see [Legend / entity labels](#legend--entity-labels) |
| **`legendVisible`**<br>*`show_legend`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no legend label for the curves it's set for — set on every one, the graph has no legend. `auto`, on an item or the card: a graph's legend only when it has several labels — see [Legend / entity labels](#legend--entity-labels) |
| **`showCurrentValues`**<br>*`show_legend_state`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the legend label shows the curve's name only, without its current value — see [Showing current sensor values](#showing-current-sensor-values) |
| **`tapAction`**<br>*`tap_action`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `more-info`<br>What a click on the curve's value does (in the legend, over the graph), with Home Assistant's actions: `more-info` (its dialog, with the info panel when it's on), `navigate` (`navigation_path`), `url` (`url_path`), `perform-action` (`perform_action`, `data`, `target`), `call-service` (`service`, `service_data`), or `none` |
| **`showMissingState`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: gaps where a text state isn't in its `stateMap` — else the curve goes over them — see [Line graphs and unavailable data](#line-graphs-and-unavailable-data) |
| **`showUnavailable`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: gaps in the curves where the entity was unavailable — else the curve goes over them — see [Line graphs and unavailable data](#line-graphs-and-unavailable-data) |
| **`stateMap`**<br>*`state_map`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>A text state drawn as a curve: a list of states (`off`, or `{ value: off, label: Off }`), each at its place in the list — 0, 1, 2… —, its label shown in the legend, the tooltip and on the Y axis — see [Text states as a curve](#text-states-as-a-curve) |
| **`circular`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: circular for an angle (unit `°`, state class `measurement_angle`), else not<br>Angles drawn without a jump at 0/360. `false`, never; a number, the period (`360`); `2pi`, 2π. On an arrowline: a full turn of the arrows — see [Circular values (angles)](#circular-values-angles) |
| **`barSpacing`**<br>*`bar_spacing`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: a small gap on both sides of each bar, by its interval<br>The room between two bars, in px; without it, a gap in proportion to each bar's interval — see [Bar graphs for total increasing entities](#bar-graphs-for-total-increasing-entities) |
| **`interval`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hourly`<br>The interval a bar graph sums its values over: `10m`, `30m`, `hourly`, `daily`, `weekly` or `monthly`; `raw` draws the bar entities as curves. Also chosen with the interval selector on the graph — see [Bar graphs for total increasing entities](#bar-graphs-for-total-increasing-entities) |
| **`netBars`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a bar entity whose total can go down as well as up (net metering) — a decrease isn't taken as a reset of the counter — see [Net metering](#net-metering) |
| **`stacked`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a bar graph's bars stacked one on another, instead of side by side — see [Bar graphs for total increasing entities](#bar-graphs-for-total-increasing-entities) |
| **`arrowLength`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: every arrow 80 % of its whole length<br>The length of an arrowline's arrows: a number from 0 to 100, that part of their whole length; thresholds on a value giving one; or an entity or attribute whose value gives each arrow its length, scaled automatically on its largest value around the window (see `arrowMax`) — see [Compass arrow graphs](#compass-arrow-graphs) |
| **`arrowMax`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: the largest value in the window and around it<br>The value of `arrowLength`'s entity that gives an arrow its whole length; no automatic scale then. `~` and a value: at least that value, more when the values go past it — see [Compass arrow graphs](#compass-arrow-graphs) |
| **`arrowWeighting`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `length`<br>An arrowline's arrows' direction over their zone: `length`, weighted by how long and by the length `arrowLength`'s entity gives (by how long only without one); `none`, by how long only — see [Compass arrow graphs](#compass-arrow-graphs) |
| **`height`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `lineGraphHeight` (250), `barGraphHeight` (150)<br>The graph's height, in px. It sets both; one of them set at the same level wins over it — see [Graph sizes](#graph-sizes) |
| **`labelsVisible`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no entity names above the timelines' and arrowlines' rows (left of them with `yLabels: outside`) — see [Timeline graphs](#timeline-graphs) |
| **`showGrid`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no grid lines in the graph's plot |
| **`showTimeLabels`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no time labels under the graph — the plot takes their room, below and on its sides |
| **`type`**<br>*`graph`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O-IE.svg" alt="· O · I E" height="16"> | **Default** the one that fits the entity — a timeline for a state that isn't a number, bars for a quantity that adds up, arrows for an angle, else a line<br>The graph type the entity is drawn as: `line` (a curve), `bar` (bars by interval, for a total that adds up), `timeline` (a row of colored states) or `arrowline` (compass arrows, for an angle). Without it, the type that fits the entity's state class and unit — see [Choosing an entity's display type](#choosing-an-entitys-display-type) |

#### Color options

| Option | Description |
|---|---|
| **`lineColor`**<br>*`line_color`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C-GI-.svg" alt="C · G I ·" height="16"> | **Default** not set: each curve its own color<br>A color, or a list of colors given by place: the first curve of a graph takes the first color, and so on. A curve with its own `color` keeps it. A graph's `lineColor` wins over its `color`; the card's is below `entityOptions` — see [Colors of curves and bars](#colors-of-curves-and-bars) |
| **`color`**<br>*`color_thresholds`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: the color of what it measures (its device class, else its unit), else the palette's<br>The color of the curve or the bars. A color; thresholds on the value (`{ 0: blue, 20: red }`, or a list); thresholds on another entity's or attribute's value (with `entity:`, `attribute:`); or an entity or attribute whose state is the color. Without it, a color of the automatic palette — see [Colors of curves and bars](#colors-of-curves-and-bars) |
| **`colorTransition`**<br>*`color_thresholds_transition`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hard`<br>How the color changes between number thresholds: `hard`, each value takes its threshold's color; `smooth`, the color is blended from one threshold to the next — see [Colors of curves and bars](#colors-of-curves-and-bars) |
| **`fill`**<br>*`show_fill`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `light` — `false` when the color is defined; a bar, a timeline: `solid`<br>The area under the curve, a bar's area, a timeline's blocks: a color (not a timeline's); `false`, none; `fade`, the color fading out downwards; `light` (alias `true`), the color, light; `solid`, the color. It also takes thresholds or an entity, as `color` does — see [Colors of curves and bars](#colors-of-curves-and-bars) |
| **`stateColors`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic colors<br>The states' colors in a timeline — the most specific level's list alone —: an entity, a device class or a domain followed by the state (`door.on`, `binary_sensor.off`), or a state alone (`off`) — see [Customizing state colors](#customizing-state-colors) |
| **`stateColorSeed`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `137`<br>The seed of the timelines' automatic colors: another number gives other colors to the states without their own — see [Customizing state colors](#customizing-state-colors) |

#### Value and header options

| Option | Description |
|---|---|
| **`showStateFor` / `showStatsFor`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C-GI-.svg" alt="C · G I ·" height="16"> | **Default** `all`<br>Which curves the graph's or the card's `showState` (`showStateFor`) and `showStats` (`showStatsFor`) are for: `all`, every curve; `first`, its first curve only, as mini-graph-card shows its first entity's. A curve's own setting always wins — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`look`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the card's own look<br>`mini`: mini-graph-card's look at once — no toolbar, the value over the graph, a faded fill, a curve without grid nor time labels. It's a set of defaults: any option set at the same level wins — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`show`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>mini-graph-card's `show:` block, read as the options it names: `show: { points: true }` is `showPoints: true` — see [mini-graph-card compatibility](#mini-graph-card-compatibility) |
| **`alignState`**<br>*`align_state`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `left`<br>Where the values over the graph go: `left`, `center` or `right` — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`fontSize`**<br>*`font_size`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `100`<br>The size of the values over the graph, in % of their usual size (`150`: half as large again) — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`showIndicator`**<br>*`show_indicator`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a dot in the curve's color before its value over the graph, to tell several values apart — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`showState`**<br>*`show_state`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the curve's current value written large over the graph, in its color and unit. `showStateFor` chooses which curves show it — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`showStats`**<br>*`show.extrema`, `show.average`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>The curve's `min`, `average` and `max` over the window shown, written over the graph: one name, a list of names, or `true` for all three. They follow the window as it is panned and zoomed — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`stateAdaptiveColor`**<br>*`state_adaptive_color`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the values over the graph drawn in the text's color instead of their curve's color — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`rounding`**<br>*`decimals`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: written for a person<br>How many decimals the values are written with, exactly (`1`: 20.0); not set, 4 significant digits — see [3. How it's written](#3-how-its-written) |
| **`stateTextMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The states' names in the timelines: `auto`, Home Assistant's for the device class (*Open*, *Detected*); `raw`, the state itself (`on`); `hide`, none — see [Timeline graphs](#timeline-graphs) |
| **`alignHeader`**<br>*`align_header`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `center`<br>Where the header's name and icon go: `center`; `default`, the name left and the icon right; `left`; `right` — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`alignIcon`**<br>*`align_icon`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `right`<br>Where the header's icon goes: `right`, `left`, or `state`, beside the values over the graph — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`fontSizeHeader`**<br>*`font_size_header`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the theme's size<br>The size of the header's name, in px — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`icon`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the entity's own icon<br>The header's icon, a Material Design icon (`mdi:home`), shown with `showIcon: true` — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`iconImage`**<br>*`icon_image`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set<br>An image's address (`/local/logo.png`) shown as the header's icon, instead of `icon` — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`nameAdaptiveColor` / `iconAdaptiveColor`**<br>*`show_name_adaptive_color` / `show_icon_adaptive_color`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`nameAdaptiveColor: true`: the header's name drawn in the first curve's current color. `iconAdaptiveColor: true`: its icon — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`showIcon`**<br>*`show_icon`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the header shows an icon — `iconImage`, else `icon`, else the entity's own icon — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |
| **`showName`**<br>*`show_name`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the item's `title`, when it has one<br>The header shows a name: `true`, the item's `title`, else its first curve's name; `false`, none — see [Values over a graph, a compact look](#values-over-a-graph-a-compact-look) |

#### Y axis options

| Option | Description |
|---|---|
| **`yAxis`**<br>*`y_axis`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto-unit`<br>The Y axis of a line or bar curve: `left`, `right`, or automatic — a second axis for several groups of units (`auto-unit`), for a curve shown ten times higher on its own axis (`auto-scale`), or for either (`auto`). `primary` is `left`, `secondary` is `right`. Also *Behavior ▸ Y axis* in the curve menu (left, right) — see [Two Y axes](#two-y-axes) |
| **`axisAddMarginMin` / `axisAddMarginMax`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`axisAddMarginMin: true`: a margin under a line graph's values; `axisAddMarginMax: true`: over them — room for a smooth curve overshooting the values |
| **`ymin` / `ymax`**<br>*`lower_bound` / `upper_bound`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: fitted to the values<br>The Y axis' minimum and maximum when the card opens, in the unit of the curve's values; it can still be moved by hand, and the padlock brings them back. `~` and a value (`~0`): a soft bound — that value, unless the values go past it — see [Bounds](#bounds) |
| **`yminRight` / `ymaxRight`**<br>*`lower_bound_secondary` / `upper_bound_secondary`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `yminRight`: the same as `ymin`; `ymaxRight`: the same as `ymax`<br>The right Y axis' minimum and maximum when the card opens; `~` and a value: a soft bound. Not set, `ymin` and `ymax` apply to it too — see [Two Y axes](#two-y-axes) |
| **`yrange` / `yrangeRight`**<br>*`min_bound_range` / `min_bound_range_secondary`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `yrange`: not set; `yrangeRight`: the same as `yrange`<br>The smallest range the Y axis shows (`yrangeRight`: the right axis), widened on the sides not fixed — so a nearly constant value isn't drawn as if it varied a lot — see [The automatic scale](#the-automatic-scale) |
| **`ylock`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the Y axis can't be moved or zoomed by hand (drag, pinch, Shift+drag); `ymin` and `ymax` still set its bounds — see [Y axis scaling](#y-axis-scaling) |
| **`yScaleSteadiness` / `yScaleSteadinessRight`**<br>*`yScaleSteadinessLeft` / —*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `yScaleSteadiness`: `50`; `yScaleSteadinessRight`: the same as `yScaleSteadiness`<br>How the automatic Y axis balances, from 0 to 100 (`yScaleSteadinessRight`: the right axis): 0: nothing outside the window shown counts; 100: what is around it counts the most. The values fill at least 100 − this % of the height — see [The automatic scale](#the-automatic-scale) |
| **`logarithmic`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a logarithmic Y axis, on a line graph — for values spread over several orders of magnitude — see [Y axis scaling](#y-axis-scaling) |
| **`ystepSize`**<br>*`ystepsize`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** automatic: the tightest round step whose labels fit<br>The step between the Y axis' labels, in the curves' unit; without it, the tightest round step whose labels fit — see [Y axis scaling](#y-axis-scaling) |
| **`alignment`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto` (`none` with `look: mini`; `justified` between the graphs of a block)<br>`auto`: `justified` on a card 1000 px wide or more, else `none`; `none`: the room its own axes leave it; `left`: its left side lined up with the others of its level that line up; `justified`: both sides — see [Two Y axes](#two-y-axes) |
| **`labelsLeft`**<br>*`show_labels`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>The left Y axis' labels: `true`, shown; `false`, none, the plot taking their room; `hover`, shown while the pointer is over the graph (3 s after a tap on a touch screen) — see [Y axis scaling](#y-axis-scaling) |
| **`labelsRight`**<br>*`show_labels_secondary`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>The right Y axis' labels: `true`, shown; `false`, none; `hover`, shown while the pointer is over the graph — see [Two Y axes](#two-y-axes) |
| **`yLabels`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>`auto`: by the card's format; `outside`: beside the plot, their unit along them; `above`: beside the plot, their unit above them; `inside`: the Y labels drawn inside the plot, which then takes the whole width (no label area) — see [The card's formats](#the-cards-formats) |

#### Tooltip options

| Option | Description |
|---|---|
| **`tooltip.behavior`**<br>*`tooltipBehavior`, `tooltip_behavior`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>Sets `tooltip.largeScreen` and `tooltip.smallScreen` at once: `mixed`, `nearest`, `selected` or `all`. `auto` keeps their own defaults (`mixed` on a large screen, `selected` on a small one) — see [Tooltip](#tooltip) |
| **`tooltip.largeChart`**<br>*`largeChartTooltip`, `large_chart_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the screen's behavior applies (`tooltip.largeScreen`, `tooltip.smallScreen`)<br>The tooltip's behavior in a card 600 px wide or more, whatever the screen: `mixed`, `nearest`, `selected` or `all`. *Behavior ▸ Tooltip ▸* changes it in such a card once it is set — see [Tooltip](#tooltip) |
| **`tooltip.largeScreen`**<br>*`largeScreenTooltip`, `large_screen_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `mixed`<br>The tooltip's behavior on a screen 640 px wide or more: `mixed`, the value pointed at and the curves clicked; `nearest`, the value pointed at only; `selected`, the curves clicked only; `all`, every curve's value at that time. `tooltip.largeChart` or `tooltip.smallChart` wins when set — see [Tooltip](#tooltip) |
| **`tooltip.mode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>`all`: with `cursor.mode: all`, the graph's tooltip opened at the cursor line's time while the pointer is over another graph; `auto`: only on the graph pointed at — see [The cursor line](#the-cursor-line) |
| **`tooltip.smallChart`**<br>*`smallChartTooltip`, `small_chart_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the screen's behavior applies (`tooltip.largeScreen`, `tooltip.smallScreen`)<br>The tooltip's behavior in a card narrower than 600 px, and in the info panel, whatever the screen: `mixed`, `nearest`, `selected` or `all`. *Behavior ▸ Tooltip ▸* changes it in such a card once it is set — see [Tooltip](#tooltip) |
| **`tooltip.smallScreen`**<br>*`smallScreenTooltip`, `small_screen_tooltip`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `selected`<br>The tooltip's behavior on a screen narrower than 640 px: `mixed`, `nearest`, `selected` or `all`. `tooltip.largeChart` or `tooltip.smallChart` wins when set — see [Tooltip](#tooltip) |
| **`tooltip.showColorsLine` / `tooltip.showColorsTimeline`**<br>*`showTooltipColorsLine` / `showTooltipColorsTimeline`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: no color boxes before the names in the tooltips — `showColorsLine` in every graph but the timelines, `showColorsTimeline` in the timelines — see [Tooltip](#tooltip) |
| **`tooltip.showDuration`**<br>*`tooltipShowDuration`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: a timeline's or arrowline's tooltip shows how long the state lasted, after its time span — see [Tooltip](#tooltip) |
| **`tooltip.showLabel`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the tooltip shows the values without the curves' names — see [Tooltip](#tooltip) |
| **`tooltip.size`**<br>*`tooltipSize`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>How much every tooltip shows: `full`, the source and the time, then each name and value; `compact`, the time, then each shortest name and value; `slim`, one line; `auto`, by the card's width — full from 600 px, compact from 300 px and in the info panel, slim below — see [Tooltip](#tooltip) |
| **`tooltip.stateTextMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `stateTextMode`'s<br>The states' names in the tooltip: `auto`, Home Assistant's for the device class; `raw`, the state itself; with `stateTextMode: hide`, Home Assistant's name — see [Tooltip](#tooltip) |

#### Data options

| Option | Description |
|---|---|
| **`refresh.automatic`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `true`<br>`false`: the graphs not refreshed as new values come in (at most every 2 s) — only at a reload, or every `refresh.interval` — see [Auto refresh](#auto-refresh) |
| **`refresh.interval`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set<br>The graphs refreshed every so many seconds, whatever comes in — see [Auto refresh](#auto-refresh) |
| **`decimation`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** — (accepted, no effect)<br>Accepted, without effect: the card draws what the screen can show, one point per column of pixels — see [Data decimation](#data-decimation) |
| **`statistics.mode` / `statistics.retention`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** —<br>Accepted, without effect: the card loads what the screen can show — see [Long term statistics](#long-term-statistics) |
| **`process`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: the values as they are<br>The value given by a formula, a JavaScript expression of `state`: `state * 1.8 + 32` — see [Custom data processing functions](#custom-data-processing-functions) |
| **`scale`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `1`<br>The factor the values are multiplied by, everywhere; the unit doesn't change — see [1. The value](#1-the-value-scale-process) |
| **`siHarmonizeMultiple`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `graph`<br>The multiple the curves of an SI unit are written in: `graph`, one for the graph and its linked graphs; `none`, each curve its own, on its own Y axis — see [3. How it's written](#3-how-its-written) |
| **`unit`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** Home Assistant's<br>The unit the values are in, replacing Home Assistant's; the number doesn't change — see [2. Its unit](#2-its-unit-unit) |
| **`valueFactor`**<br>*`value_factor`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `0`<br>`scale` written as a power of 10 (`-3`: `0.001`) — see [1. The value](#1-the-value-scale-process) |
| **`aggregateFunc`**<br>*`aggregate_func`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `avg`<br>A group's value: `avg` (the mean, weighted by how long each value lasted), `median`, `min`, `max`, `first`, `last`, `sum`, `delta` (highest minus lowest) or `diff` (last minus first) — see [Aggregation](#aggregation) |
| **`groupBy`**<br>*`group_by`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `interval`<br>What a point groups: `interval`, the groups of `pointsPerHour` (else a column of pixels); `hour`, an hour each; `date`, a day each — see [Aggregation](#aggregation) |
| **`pointsPerHour`**<br>*`points_per_hour`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** not set: a point per column of pixels<br>A point per group of 1 / `pointsPerHour` hours (`2`: every half hour, `0.5`: every two hours), instead of one per column of pixels. Each group's value is given by `aggregateFunc` — see [Aggregation](#aggregation) |
| **`statistics.enabled`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `true`<br>`false`: the curves drawn from the history only, without Home Assistant's statistics — a graph then stops where the history's retention ends; they're still exported — see [Long term statistics](#long-term-statistics) |
| **`statistics.force`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the long term statistics only (the 5-minute ones included) — the history only for the last minutes, and for entities without statistics — see [Long term statistics](#long-term-statistics) |
| **`statistics.period`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `hour`<br>The period of the long term statistics loaded for a window too long for the history: `5minute`, `hour`, `day`, `week` or `month` — see [Long term statistics](#long-term-statistics) |
| **`siConversionFactor`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/-O--E.svg" alt="· O · · E" height="16"> | **Default** not set: the card chooses<br>The multiple a curve's values are written in, everywhere (its Y axis, the legend, the tooltip, over the graph), counted from its unit: `1`, the unit itself; `0.001`, W in kW; `1000`, kW in W — see [3. How it's written](#3-how-its-written) |

#### Card options

| Option | Description |
|---|---|
| **`cardName`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `default`<br>The card's name, under which what is changed on it is kept (its entities, its range). Several cards on a dashboard each need their own name — see [Multiple cards](#multiple-cards) |
| **`header`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `History explorer` and the card's version<br>The card's title, over its toolbar. `' '` (a space): no title, its room kept; `hide`: no title nor room — see [Header text](#header-text) |
| **`hour24`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** Home Assistant's clock setting<br>The clock of the times shown: `true`, 24 hours; `false`, 12 hours. Without it, Home Assistant's own setting — see [The clock](#the-clock) |
| **`uimode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** Home Assistant's theme<br>`dark` or `light`: the card's colors forced, whatever Home Assistant's theme — see [Dark mode](#dark-mode) |
| **`defaultMagnifierMode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `xy`<br>What the magnifying glass's box zooms when the card opens: `x`, the time; `y`, the Y axis; `xy`, both. A long press on the glass changes it — see [Default view and time ranges](#default-view-and-time-ranges) |
| **`defaultTimeRange`**<br>*`hours_to_show`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `24h`<br>The time range shown when the card opens: a number and a unit — `m`, `h`, `d`, `w`, `o` (months), `y`; a number alone is in hours. 10 years at most — see [Default view and time ranges](#default-view-and-time-ranges) |
| **`realTimeStep`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set: the end is the present, now, the window sliding with each new value<br>The end — where the window ends when the card opens, and how it follows the new values in real time —: a time after now (`1h`: filled, then a step on); in uppercase, snapped to the unit (`1D`: the current day, from midnight); negative (`-1d`: a day behind, sliding). Also `defaultTimeOffset` — see [Default view and time ranges](#default-view-and-time-ranges) |
| **`uiLayout.invertZoom`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `false`<br>`true`: the magnifiers − and + of the range selector swapped — see [Changing the UI layout](#changing-the-ui-layout) |
| **`uiLayout.selector`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `top`<br>Where the entity selector goes: `top`, `bottom`, `both` or `hide` — see [Changing the UI layout](#changing-the-ui-layout) |
| **`uiLayout.sticky`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `hide`<br>The toolbars kept on the screen while the page scrolls: `top`, `bottom`, `both`, or `hide` (they scroll away) — see [Changing the UI layout](#changing-the-ui-layout) |
| **`uiLayout.toolbar`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `top`<br>Where the toolbar — the dates and the range selector — goes: `top`, `bottom`, `both` or `hide` — see [Changing the UI layout](#changing-the-ui-layout) |
| **`uiColors.buttons`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** the theme's primary color, light<br>The color of the toolbar's buttons — see [Customizing the color of UI elements](#customizing-the-color-of-ui-elements) |
| **`uiColors.selector`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** the card's background<br>The background of the entity selector's field — see [Customizing the color of UI elements](#customizing-the-color-of-ui-elements) |
| **`enablePersistence` / `enableMultidevicePersistence`**<br>*`enable_persistence` / `enable_multidevice_persistence`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `none` — `entities` for the entities added from the card, `all` on a card without YAML graphs<br>What the card keeps of the changes made on it: `range`, `entities`, `order`, `all` or `none`, or a list of them. `enablePersistence` keeps them on this device; `enableMultidevicePersistence` on every device of the user. On an entity, an item, a `group:` or in `entityOptions`: the fields of an entity kept — see [Persistence](#persistence) |
| **`uiLayout.interval`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** shown<br>`hide`: no interval selector on the bar graphs — their interval set by `interval` only; `show`: shown again where a higher level hides it — see [Changing the UI layout](#changing-the-ui-layout) |
| **`barGraphHeight`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `150`<br>The bar graphs' height, in px — see [Graph sizes](#graph-sizes) |
| **`labelAreaWidth`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The width of the area beside the plots, for the Y labels, in px; `auto`: 49, 35 with their unit above; a number too wide goes on several lines, cut between its thousands — see [Graph sizes](#graph-sizes) |
| **`lineGraphHeight`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `250`<br>The line graphs' height, in px — see [Graph sizes](#graph-sizes) |
| **`timelineBarHeight`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `24`<br>The height of a timeline's row, in px — see [Graph sizes](#graph-sizes) |
| **`timelineBarSpacing`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `40`<br>The distance from the top of a timeline's row to the top of the next one, in px; minus `timelineBarHeight`, the gap between the rows — with their names above them, at least 20 — see [Graph sizes](#graph-sizes) |
| **`timeTicks.dateFormat`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `normal`<br>`short`: the dates under the graphs written in short form — see [Changing the horizontal time tick density](#changing-the-horizontal-time-tick-density) |
| **`timeTicks.density`**<br>*`timeTicks.densityOverride`, `timeTickDensity`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The time labels' density: `auto`, by the card's width; `low`, `medium`, `high`, `higher` or `highest`, whatever that width — fewer where the labels don't fit side by side — see [Changing the horizontal time tick density](#changing-the-horizontal-time-tick-density) |
| **`uiColors.closeButton`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `#0000001f`<br>The background of the bar graphs' interval selector — see [Customizing the color of UI elements](#customizing-the-color-of-ui-elements) |
| **`uiColors.cursorLine`**<br>*`uiColors.cursorline`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** the grid lines' color<br>The color of the cursor line, the vertical line following the pointer — see [Customizing the color of UI elements](#customizing-the-color-of-ui-elements) |
| **`uiColors.gridLines`**<br>*`uiColors.gridlines`*<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `rgba(255, 255, 255, 0.1)` (dark), `rgba(0, 0, 0, 0.1)` (light)<br>The color of the grid lines — see [Customizing the color of UI elements](#customizing-the-color-of-ui-elements) |
| **`uiColors.labels`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `#9b9b9b` (dark), `#333` (light)<br>The color of the graphs' labels — see [Customizing the color of UI elements](#customizing-the-color-of-ui-elements) |
| **`cursor.mode`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `auto`<br>The cursor line, the vertical line following the pointer: on the graph pointed at (`auto`), on every graph in `all` at once, at the same time (`all`), or none (`hide`) — see [The cursor line](#the-cursor-line) |
| **`cursor.types`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `[timeline]`<br>The graph types the cursor line follows the pointer over: `line`, `bar`, `timeline`, `arrowline`, or `all` — see [The cursor line](#the-cursor-line) |

#### CSV export options

| Option | Description |
|---|---|
| **`csv.numberLocale`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** not set<br>The numbers of the export written in a locale's format: `fr-FR` writes 3,5 instead of 3.5 — see [Exporting data as CSV](#exporting-data-as-csv) |
| **`csv.separator`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `,`<br>The CSV export's column separator: `;` for a spreadsheet in French — see [Exporting data as CSV](#exporting-data-as-csv) |
| **`csv.statisticsPeriod`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `hour`<br>The period of the statistics export, unless chosen in its menu: `5minute`, `hour`, `day`, `week` or `month` — see [Exporting data as CSV](#exporting-data-as-csv) |
| **`csv.timeFormat`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/C----.svg" alt="C · · · ·" height="16"> | **Default** `YYYY-MM-DD HH:mm:ss`<br>The CSV export's time format (`DD/MM/YYYY HH:mm:ss`) — see [Exporting data as CSV](#exporting-data-as-csv) |
| **`csv.exportAttributes`**<br><img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/COGIE.svg" alt="C O G I E" height="16"> | **Default** `false`<br>`true`: the entities' attributes exported with their values, in the history export — see [Exporting data as CSV](#exporting-data-as-csv) |

### Full configuration reference

To see a list of all possible configuration options, check the [Full reference config](full-reference-config.yaml) file, which provides an example of all config parameters for the card, along with their defaults and a short explanation of their functionality.
