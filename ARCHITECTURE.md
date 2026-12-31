# Architecture (v1.3)

How the card's code is organized, what each part is responsible for, and the rules that
keep them apart — checked by the `architecture` test. For the details of the boundary with
Chart.js, see [`deps/Chart Custom.js.md`](deps/Chart%20Custom.js.md).

## The parts

The card is a toolbox and a business program. The toolbox — Chart.js and its fork — draws
and detects every gesture; it knows nothing of the card. The business program gives it data
and decisions, and gets the gestures back already resolved. Inside it, each part has one
job: the inputs say what the user asks, the operations change what is shown, the outputs
show it, and the conductor starts the card and wires the parts together.

```
                Home Assistant (states, history, statistics, user data)
                          │                               ▲
   ┌──────────────────────┼───────────────────────────────┼───────────────────────────┐
   │ inputs               │                               │                           │
   │  card-gestures  card-menus  card-selector  card-toolbar     (what the user asks)  │
   └────────┬──────────────────────────────────────────────────────────────────────────┘
            │ public methods
   ┌────────▼─────────────────────────────────────────────────────────────────────────┐
   │ business                                                                          │
   │  card-operations ── every change of what's shown ──► history-entity-store (model) │
   │  card-timerange (the time window)   card-config (options)   card-storage (saved)  │
   └────────┬──────────────────────────────────────────────────────────────────────────┘
            │
   ┌────────▼───────────────────────────┐   ┌──────────────────────────────────────────┐
   │ data                               │   │ outputs                                   │
   │  card-history (cache, requests)    │──►│  card-graphs (the graphs on the page)     │
   │  card-datasets (data → points)     │   │  card-charts (one graph for Chart.js)     │
   │  card-values (values over a graph) │   │                                           │
   └────────────────────────────────────┘   └───────────────┬──────────────────────────┘
                                                            │ options, datasets ▲ customEvent
                                            ┌───────────────▼───────────────────┴───────┐
                                            │ toolbox: deps/chart-hec.js + Chart.js      │
                                            │ (every interaction, everything drawn)      │
                                            └────────────────────────────────────────────┘
   history-explorer-card.js — the conductor: the card's life cycle, its content, the parts
   added to its state
```

| Part | Role |
|---|---|
| **Conductor** | |
| `src/history-explorer-card.js` | The card itself (`HistoryExplorerCard`) and its state (`HistoryCardState`): its life cycle — a card made again by Home Assistant taking back, once put on the page, the one it replaces, drawn —, its content made, the theme, localization, Home Assistant's updates passed on, its timers (every one it keeps: `later`, `every`…, all stopped once it's let go). The state's methods are spread over the `card-*.js` files below, one part each, added to the class at the end of this file. |
| **Inputs** — what the user asks; they ask the business parts, never change what's shown themselves | |
| `src/card-gestures.js` | What a gesture on a graph means (from Chart.js's `customEvent`, `panX`, `zoomX`): a curve shown or hidden, a drop, a split, a merge, the time moved, the cut mode — and a refusal said where the gesture was (`showMessage`). |
| `src/card-menus.js` | The curve menu (the same for a graph), the options menu: their lines, their keyboard navigation, the choice made asked of the operations. |
| `src/card-selector.js` | The entity selector: the entities listed — by type of data, device, entity, attribute — and filtered, the display types opened for those chosen, a duplicate said and flagged. |
| `src/card-toolbar.js` | The toolbars (their HTML, their layout as the card resizes, the date shown), a bar graph's interval selector. |
| **Business** | |
| `src/card-operations.js` | **Every change of what's shown**: a curve or a row moved, split off, merged back; a graph moved, merged, removed; curves added, deleted, their type, line mode, interpolation, points, a curve hidden; a bar graph's interval; the default graphs and display. Each one changes the store, has the graphs rebuilt, saved and their data asked again; one that can't be done returns why. No DOM, no chart. |
| `src/history-entity-store.js` | **The model**: the saved list of entities (`pconfig.entities`) — which curve is shown (its key, `keyOf`), in which group of linked graphs and sub-graph, in which order, with its own options. Every change to that list goes through it. Pure data. |
| `src/card-timerange.js` | The time window: its range, its moves (days, today, zoom steps, a drag, a zoom selection), real time followed, the time axis of each graph (`applyTimeAxis`, the only place it's set). What the graphs have in common there is given to each as a number, never read from another chart: the room of the Y axes it lines up with (`_axisRoom` → `hecAxisRoom`), and the one its time labels' step is chosen with, the same for all (`_timeStepRoom` → `time.hecStepRoom`); a graph's Y axes changed, `applyTimeAxes` gives them again. |
| `src/card-config.js` | The YAML options applied, what Home Assistant and the entity options say of an entity (domain, device class, unit, default type, line mode, interpolated), the graphs built from the YAML. |
| `src/card-storage.js` | What is kept between sessions and devices, and the "last one to speak wins" merge of local state, HA user data and YAML — the only part reading or writing either. What the whole page shares, read before any card exists, too: the gesture settings (`localGestures`), the info panel's switch and config (`infoPanelEnabled`, `infoPanelData`, `fetchInfoPanelData`). |
| **Data** | |
| `src/card-history.js` | The history data: the cache of what Home Assistant returned (history, 5-minute, hourly, daily, weekly and monthly statistics: one per card, by source then by series — its rows in time order, the spans of time asked and when; see BRANCH.md, *The cache*), filled on demand for the time window shown — drawn at once from what it has —, in phases (BRANCH.md): 0. once a session, the entities with statistics probed in one request (their history's last hour, the sparse ones' last 24 hours): statistics only where valid, never drawn nor exported otherwise; 1. the coarse source — the most precise valid hourly, daily, weekly or monthly statistics giving the window 100 values, never finer than a column of pixels — over the window and a window on each side (a month at most), an entity a request — a short part the same for several, one request for them all; a larger one once the window has moved, in 4 groups — its parts wholly outside the window (its sides, the window moved) after phase 2: phase 3; 2. when a column lasts less than an hour, the fine source — the 5-minute statistics or the history — over the window, in blocks of a size set by the window from the right, the entities of a source in 4 groups, a request each; the history after the statistics, the entities from the same time together; whatever is loading (the window asked is the window shown); an entity's history never asked before where Home Assistant was seen to keep none; an answer drawing again only its entities' graphs, answers close together drawn once. Then the background, one rule: a second after the last change of the window, one request at a time, nothing while a gesture goes on, a pause after each one (twice what it took, a second at least, 30 s at most), the entities of a source together — first the history over the window of an angle drawn from statistics (Home Assistant averages angles as plain numbers), then the exports' probes, then each side widened (the fine source a window, the coarse one up to 4 windows in blocks 10 times as large); kept under a number of rows, the least useful purged — never the window and its sides (phase 1's zone); refreshed; the graphs updated from it. Each entity is in it once and asked once, however it is used — a curve, bars, a timeline, an arrowline, another curve's color —: what is shown decides only the time asked and the source, from the window and the duration of a column of pixels. The CSV export's rows (`exportRows`): from the cache first, what it lacks asked and kept; what each source can give the entities exported (`exportAvailability`), probed in the background when not known yet. |
| `src/card-datasets.js` | From history data to what the graphs draw: one point per column of pixels (mean, min, max) and the min/max band, line modes, bars by interval, circular values, timelines (an arrowline's, a state per column of pixels at most), colors; only the graphs given drawn again. |
| `src/card-values.js` | The values over a graph: each curve's value now (`showState`), its minimum, average and maximum (`showStats`) — computed and formatted, given to the chart to show (`hecSetValues`). |
| **Outputs** | |
| `src/card-graphs.js` | The graphs on the page: built from the store (each entity's defaults, the graph it joins), placed in the display order, rebuilt, removed, their controls (the handle, the chain icon). |
| `src/card-charts.js` | One graph for Chart.js — the card's side of its contract: its chart made (options, axes, legend, tooltip), its datasets made and changed (line mode, interpolation, points, hidden, the legend's value), sized as the card's width says. |
| **Tools of the business program** — pure, no state | |
| `src/history-options.js` | The options: interpolation algorithms, line modes, which types share a graph, bar intervals, the synonyms of option names, which options can be set at which level. |
| `src/history-series.js` | What a curve shows: an entity's state, or one of its attributes — its id, its state, its history. |
| `src/history-stats.js` | How a run of values gives its mean, as Home Assistant compiles its statistics (each value weighted by how long it lasted) — an angle's by Home Assistant's circular mean (each value a unit vector at its angle): the one rule of the points drawn, their groups and the average over a graph; which values count over a time (`measuredOf`: those measured in it only, not the one in force at its start — a curve's point, an arrow, the values over a graph; an aggregated group: all, as Home Assistant); where a curve has nothing new (`stretchesOf`, its silences: `silencesOf`). |
| `src/history-arrays.js` | Arrays of any length: an array appended to another (`appendAll`), the smallest and the largest of a list (`minOf`, `maxOf`) — never spread into a call's arguments, which a browser limits (some 100 000); the entry of a map, made when there is none (`entryOf`). Chart.js uses it too. |
| `src/history-units.js` | SI prefixes: which units share an axis, the prefix an axis is shown in. |
| `src/clipboard.js` | A text copied to the clipboard, wherever the page may write there. |
| `src/card-perf.js` | The performance test's recorder, one for the page: every card's steps reported to it while the test records (a card made again by Home Assistant too). Data only. |
| `src/time-zone.js` | The time zones: every time is UTC, turned into a day or an hour here only — what is shown, in the time zone Home Assistant's own pages show theirs in (its user's profile, *Time zone*), given once to moment.js; Home Assistant's daily, weekly and monthly statistics, by its own calendar. Data only. |
| `src/ha-requests.js` | The requests to Home Assistant, regulated — one regulator for the page: one queue by order (a phase, a block, then the entity's place in the graphs), a request bringing nothing to the window shown after; sent at once, no delay, `HA_WORKERS` (4, Home Assistant's database workers) in flight at most — a fixed count, nothing measured. The one way Home Assistant is asked anything (`askHa`): its answer awaited a time at most, one thing at a time and less and less often while it fails. Data only. |
| `src/live-states.js` | The states of the entities Home Assistant doesn't record, listened to for the page — one subscription for every card's (`subscribe_entities`), a card on the page or not —, kept in memory and on this device (`card-storage.js` `keptStates`), read by each card for its curves (`card-history.js` `_takeLiveStates`). Data only. |
| `src/card-yscale.js` | The automatic Y axis, an automatic gain: what is shown first, a steady scale second (`yScaleSteadiness`) — the envelope of what is shown and of the hours around it (README_Full.md, *What counts around the window*), the axis grown at once, narrowed a step at a time while a gesture moves the time, on Chart.js's round ticks; from the values' ranges it is given. |
| `src/card-yaml.js`, `src/history-yaml.js` | The YAML exported (the card, a graph or a curve as they are now, *Simplified* or *Complete*) and imported; a value written as YAML, and read back. |
| `src/legend-names.js` | The shorter forms of the curves' names, for a legend too narrow for them. |
| `src/gesture-settings.js` | The gesture settings (long-press duration, precision, for a mouse or a pen and for a finger): their bounds, given to Chart.js (`Chart.defaults.global.gestures`). Saved by `card-storage.js`. |
| `src/history-default-colors.js` | The default colors: the palette of the curves, the colors of the timeline states, the toolbar buttons'. |
| `src/history-csv-exporter.js`, `src/languages.js` (`src/translations/`), `src/card-tests.js` | The CSV export (its rows from `card-history.js`'s cache, `exportRows`; the file named from the source, `sourceLabel`, and the window); the card's texts, one file per language (`src/translations/en.json`…), English for one not translated; *Tests (beta)* in the options menu (what a browser reports of a pen; what the card costs on this device — what Home Assistant and the device run on first, each step timed by the card, `card-perf.js`). |
| `src/history-info-panel.js` | The history panel of Home Assistant's own entity dialog, built from the same card state. |
| **Toolbox** | |
| `deps/chart-hec.js` | Everything this fork adds to Chart.js — gesture detection, hit-testing, zones, touch overlays, drag feedback, Y axis lock, floating tooltip, the legend's layout, the values over a graph, texts shown in full, `Chart.hecUi`, `Chart.hecCircular` (the one rule for values that wrap around, the card's and Chart.js's). |
| `deps/Chart.js` | Chart.js 2.7.1, with small changes and the hooks calling into `chart-hec.js`. |

## The rules

1. **Chart.js owns every interaction and everything drawn on and around a graph, the card
   owns every meaning and every piece of data.** The card never listens to a pointer, touch
   or wheel event on a graph, never builds what a graph shows, never reads a chart's
   layout, never calls anything `_hec`. It gives data and decisions through documented
   options and methods, and gets gestures already resolved (zone, label, part of a label,
   position on the time axis, drop target). Chart.js never knows what an entity, a group
   or a time window is. (`deps/Chart Custom.js.md` §0)
2. **The entity list changes only through the store**, and only the operations change what
   is shown: the inputs ask them (`moveCurve`, `splitCurve`, `setCurveType`...), they never
   change the store or the graphs themselves.
3. **One implementation per thing.** A behavior needed in two places is a function both
   call (`moveCurve` for curves and rows, `rebuildGraph`, `Chart.hecUi` for every floating
   element...), never two copies. The same for a list of names: written once, as a named
   constant — a list of options in `history-options.js`, with the others (`GRAPH_OPTION_KEYS`,
   `CURVE_OPTION_KEYS`, `PERSISTENCE_CATEGORIES`...); never a list written by hand where it's
   used, nor the same list written twice.
4. **A new feature extends a contract, it doesn't reach across one.** A new gesture is a
   `gestureType` or a payload field; a new change of what's shown is an operation; a new
   entity rule is a store method.
5. **Each part does its own job, and talks to another one directly — through that one's
   contract.** No single gateway, no shortcut doing another's job:
   - a part's contract is its public methods; a method starting with `_` is its own and is
     never called from another file;
   - each field of the card's state has one owner, the only part writing it (the state's
     constructor gives every field its first value): the time window is
     `card-timerange.js`'s, the graphs `card-graphs.js`'s, a graph's datasets
     `card-charts.js`'s (filled by `card-datasets.js`), what is saved `card-storage.js`'s,
     a menu's lines `card-menus.js`'s, the toolbar's fields `card-toolbar.js`'s;
   - what Chart.js keeps for itself (its layout, a dataset's meta) is never read; a field
     the card and Chart.js exchange is documented in `deps/Chart Custom.js.md`; a name
     starting with `hec` or `_hec` is Chart.js's — the card's own fields don't use it.
6. **An element is shown only once its data is ready**, sized from it once: a menu's list
   is complete before the menu or the field that opens it shows (the entity selector waits
   for its list); nothing moves under the user afterwards, but for the card's own resize.
7. **An option is put in its one form where it's read**, never later. Every spelling the
   user may write — a synonym, mini-graph-card's names and values, `show:`, a case — is
   resolved once by `history-options.js` `normalizeOptions`, called by `card-config.js`
   where the card, `entityOptions`, a graph and an entity are read; the rest of the card
   only ever tests the one form, and that form is what is saved (so an alias written
   instead of its value isn't a change).
8. **An option's default is applied by the code that reads and normalizes it**, never where
   it's used. Where an option has a fixed default, the reading code sets it. The same holds
   when another option only changes that default (`tooltipBehavior` sets the default of
   `largeScreenTooltip` and `smallScreenTooltip`): the reading code applies it, and the
   rest of the card knows only the option itself. When what an option's absence does
   depends on business conditions (`lineMode` taken from the type, `circular` detected,
   `hour24` from the language, a curve's color from the palette), the option has no
   default: its absence has a meaning of its own. It stays undefined, and the code that
   uses it decides. The fixed defaults are one table, `history-options.js`
   `OPTION_DEFAULTS`, applied by `card-config.js`: `applyConfig` (the card's own
   options), `resolveOption` and `graphOption` — a graph's own (`GRAPH_DEFAULTS`, from that
   table) by `card-graphs.js` `_optionsInGraph`, under the card's —, after the persistence's merge (what is saved stays as it was set,
   nothing when it never was). A host's own defaults (the info panel's) go through
   `applyConfig`'s `defaults`.
9. **Every business default is written once, in the one place of its family** — or in two
   when they have to differ before and after the persistence (what is read and saved, what
   is applied): the options' in `history-options.js` `OPTION_DEFAULTS` (rule 8), the
   gesture settings' in `gesture-settings.js` `GESTURE_SETTINGS`, the default colors in
   `history-default-colors.js`. That's the obligation; so, logically, a business default
   isn't found again where the parameter is read or used (no `?? 65`, no
   `!== undefined ? … : 360`): the code reads the one place that holds it. Not concerned:
   - **a value computed from business circumstances** — the line mode taken from the type,
     `circular` detected from the unit, `hour24` from the language, a curve's color from
     the palette: no default, it is worked out where it's used (rule 8);
   - **a module's fallback, in practice never used** — a value a module keeps so as to work
     on its own, though the card always gives it the business one (Chart.js's
     `Chart.defaults.global.gestures`, a parameter a function can take): it may stay in that
     module, written once there, at the top or in its defaults (written again at each use
     is untidy — but never a business default).

## What is done seldom: four moments

Set by the user: nothing scattered without a reason; where two logics conflict, the choice is
justified. What isn't done at each drawing nor each refresh belongs to one of these moments:

| When | Where | What |
|---|---|---|
| **Once after an update of the card** (its version changed on this device; the card's first time too) | `card-storage.js` `versionIsNew`, once a page, before any card is made | What another version worked out let go (`DERIVED_KEYS`), never a choice of the user (`KEPT_KEYS`); the version kept; the title says "(new)" |
| **The card opened**, what its display waits for | each step of its making, in the order they depend on each other | the user's saved data (`card-storage.js` `_readHaSaved`), then the curves' names (as the graphs are built), then the statistics probed (`card-history.js`, phase 0 — unless kept on this device since less than a day), then the entities listed (`card-selector.js` `requestEntityCollection`) |
| **The card opened or shown again**, what nothing waits for — shown again: back on the dashboard after 2 s away, the page back in front, the entity dialog it opened closed (`shownAgain`), Home Assistant's configuration may have changed | `card-history.js` `_background` (`_readAgain`), once the window's curves are drawn | the entities with statistics; shown again, also the entities listed (which ones are recorded asked again only when they changed), the curves' names, the statistics probed |
| **Home Assistant's theme changed**, the card in front or not: dark ↔ light, another font or text size — a font loaded after the first drawing, too | its colors: the card's `hass` setter, the info panel's update (`followTheme`); its text: `card-menus.js` `watchLayout` (the width of a hidden text, the fonts loaded) — the card's own size and the window's watched there too | the colors: the graphs restyled in place; the text: the toolbar and the menus open measured and laid out again (`resize`). Nothing asked of Home Assistant |

**Why the opening isn't one place:** two logics conflict there, by moment or by dependency.
Dependency wins: each of its steps needs the one before (no name without the saved curves, no
request without the probe), and put together after the curves are drawn, they'd delay them.
**Why the theme isn't read again when the card is shown again:** it changes under the user's eyes — dark
at sunset, a font chosen, a font loaded late —, and a layout measured for another text is broken at once.
It is told by the browser and Home Assistant, never looked for: nothing runs while nothing changes.
**Nothing is written twice for that**: shown again, the same methods are called, each in its part.
Something new to read from Home Assistant goes in the last place, unless the display waits for it.

## Where a change goes

| To change... | Look in |
|---|---|
| How a gesture is recognized (timing, zones, touch behavior) | `deps/chart-hec.js` |
| What a gesture means | `src/card-gestures.js` |
| What a menu offers | `src/card-menus.js` |
| What a change of what's shown does (move, split, merge, type, delete...) | `src/card-operations.js`, the rules in `src/history-entity-store.js` |
| How entities are saved | `src/card-storage.js` |
| How the graphs are built and placed | `src/card-graphs.js` |
| What a graph is for Chart.js (options, axes, legend, datasets) | `src/card-charts.js` |
| The automatic Y axis' bounds | `src/card-yscale.js` (the rule), `src/card-charts.js` (`_autoYAxis`: the values it is given, from the points drawn and the cache) |
| What a curve's points are | `src/card-datasets.js` |
| The values over a graph | `src/card-values.js` (what they are), `deps/chart-hec.js` (how they're shown, their gestures) |
| The legend | `src/card-charts.js` (its parts), `src/legend-names.js` (shorter names), `deps/chart-hec.js` + `deps/Chart.js` (its layout) |
| How data is fetched | `src/card-history.js` |
| What is done seldom (after an update, the card opened or shown again, the theme changed) | the four moments above |
| The entity selector | `src/card-selector.js` |
| The time window | `src/card-timerange.js` |
| An option | `src/history-options.js` (names, levels), `src/card-config.js` (applied) |
| An attribute shown as a curve | `src/history-series.js` (ids, state, history), `src/card-history.js` (`historyCall`), `src/card-selector.js` (its submenu) |
| The toolbar, the layout | `src/card-toolbar.js` |

## Tests

`yarn build` then `yarn test` ([`tests/README.md`](tests/README.md)):

- **lint** — every identifier is declared, no import is assigned, no variable or import is declared and never read, in every source;
- **architecture** — the rules above, checked on the sources: the card uses only Chart.js's
  stock API and what its contract documents; Chart.js knows nothing of the card's
  business; the data-only parts have no DOM; persistence is `card-storage.js`'s; the
  entity list changes through the store; a graph's datasets are `card-charts.js`'s; a
  gesture on a graph is Chart.js's; a menu's elements are `card-menus.js`'s; rendering is
  Chart.js's; a part calls another part's public methods only; each field of the state has
  one owner; the inputs never change what's shown themselves; a parameter's default
  written in the table of its family only (`defaults-in-family`); an array never spread into
  `push` (`no-spread-push`); an option's default is
  applied only where the options are read — never given or compared where it's used, never
  set again by the card's constructor. An exception is written in
  the test with its reason, and fails once it's no longer needed;
- **store** — the entity store on its own, no browser;
- the other suites — the built card in Chromium against a mocked Home Assistant: every
  gesture with a mouse and with fingers (real touch: `touch-action` and page scrolling
  apply), and each feature in a suite of its own (the list is in `tests/README.md`);
  after each scenario, the persisted entities must match what is shown.
