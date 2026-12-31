# Changelog

Changelog for the HA History Explorer Card.
(Using format and definitions from https://keepachangelog.com/en/1.0.0/)


## [v1.3.9] - 2026-12-31

### Added
- *Export ▸ Live*, in every Export menu: the values kept on this device of the entities Home Assistant doesn't record, all of them, as a CSV file

### Changed
- Timelines: a state with a color's name among its words, in the card's language or in English (`Jour rouge`, `light blue`), takes that color, else its icon's main one (🔴), no longer one worked out from its name
- Every color option, and a color read from an entity: such a name or icon too (`color: rouge`, the same as `red`)
- A color that blends into the card's background, wherever it comes from (the YAML, an entity, thresholds): a timeline's state outlined in its text's color, a curve's or a bar's color moved halfway to the text's, the band behind an arrowline's arrows too
- A timeline's blocks, solid or fading out: their text light or dark, the one that contrasts the most with the color behind it (dark on orange or light green, no longer white)
- The automatic Y axis: the hours around the window count as the curve draws them — their real minimum and maximum only where the window shows them, by its min/max band or its values drawn as recorded, not means; worked out again when the band is shown or hidden
- Two Y axes: the left one takes one graduation more where that gives the right curves more height than the left ones lose (a power to 9 333 W, no longer 12 000)
- The code: what was written twice merged
- The code: one place for the card's timers, for the touches taken from the page, for what a press outside closes
- A finger's tap on a graph: the next touch taken on the Y axis too, for the long-press duration, as on the curves and the labels
- The code: where a curve only goes on (its last value, a silence, before a gap) worked out in one place — the curves the same
- Smart mode: the line from a silence's end to the value that ends it dotted, no longer solid
- French: *Exporter ▸ Historiques*, in the plural as its neighbours
- `axisAddMarginMin`, `axisAddMarginMax`: at every level, as the other options of a Y axis
- `showUnavailable`, `showMissingState`: at every level, as the other options of a curve
- At every level too, those of a curve: `stateColors`, `stateColorSeed`, `stateTextMode`, `tooltip.stateTextMode`, `statistics.enabled`, `statistics.force`, `statistics.period` (an entity shown several times: the finest), `csv.exportAttributes`
- At every level too, those of a graph: `labelsVisible`, `labelAreaWidth`, `lineGraphHeight`, `barGraphHeight`, `timelineBarHeight`, `timelineBarSpacing`, `combineSameUnits`, `timeTicks.density`, `timeTicks.dateFormat`, `uiLayout.interval` (`show`: shown again where a higher level hides it), the colors of its labels, grid, cursor line and interval selector (`uiColors`), its tooltip (`tooltip.size`, `showLabel`, `showDuration`, `showColorsLine`, `showColorsTimeline`), its header and the look of its values (`showName`, `showIcon`, `alignState`, `fontSize`…)
- `look`: at every level; `enablePersistence`, `enableMultidevicePersistence`: in `entityOptions`, on a `group:` and on an item too; `exclude`: on the card too
- The alert of two cards setting `defaultInfoPanel` differently: `infoPanel` and `gestures` too

### Fixed
- `legendPosition` set on an entity or in `entityOptions`: applied to its graph
- A timeline: an entity gone from Home Assistant for a while (its integration removed, then added again) shown as `null`, in any color — now unknown, light grey
- The automatic Y axis: the last value read before the window no longer counted as if it lasted until its right edge (an axis too high on a long window)
- The automatic Y axis too high at times once the card is opened, until the time was moved: one worked out while the window loads is no longer kept
- Real time lost now and then after `now`, a zoom or `>`: the time they take no longer counted
- The window at times some minutes before the present, the card back on the screen: a state come late taken for a device whose clock is ahead
- The info panel, from one entity to another in the same dialog: the graph of the one before kept in memory
- The card off the page for good: its background loading and a refresh still running a few seconds
- A curve's point (a column of pixels holding several values): its mean, minimum and maximum of the values measured in it only, no longer of the last one before it too — a zoom out showed a maximum never measured there; aggregated curves and bars unchanged
- A curve at the window's edges: the point just outside worked out as the others, no longer a single value recorded — a peak there made the automatic Y axis too high
- An arrow's direction and length, the minimum, average and maximum over a graph (`showStats`): of the values measured in its zone, in the window, only too
- An entity not recorded: the time nothing listened to it (the page closed, the device asleep), over a minute, a hole in its curve — no longer its last value held until then, counted in the mean of the first point after
- An entity not recorded: the values shown before the card knew it isn't recorded (its first opening, a new version) kept on this device too
- A touch the browser takes over after a tap: the next one no longer kept from scrolling the page

## [v1.3.8] - 2026-12-30

### Added
- The tooltip: *Live*, where a value comes from Home Assistant as it changed, not from its history — an entity not recorded, the others' values its recorder hasn't written yet

### Changed
- The time zone of all the times shown: the one chosen in Home Assistant's user profile, no longer always the device's
- The tooltip of a bar made from statistics: their period too, as a curve's
- A curve after its last value, until now or a gap: dashed in every line mode, at once — as a silence in `smart` mode —, solid again with the next value
- `alignment: auto`: `justified` on a card 1000 px wide or more, else `none`, for every graph (before: `left`, `none` under 300 px)
- A timeline's and an arrowline's names nearer their own row than the one above: rows 4 px further apart
- A timeline's colors: medium grey at rest (`off`, `closed`, `locked`…), light grey for `unknown` and `unavailable`, bright colors when active, red for an alert or an error only; in a dark theme, the same ones a little darker
- A timeline: no color of their own any more for `input_select`'s `Arret`, `Eco`, `Confort` and a sensor's `WCDMA`, `LTE`: automatic ones, or `stateColors`
- The code read through file by file: the same thing written twice merged, what nothing used removed, the comments put right

### Fixed
- The time axis the nights the clocks change: the hour that comes twice ticked twice, none at another hour for the one that isn't there
- An arrowline's arrows no longer move along the line when a new day begins
- False peaks and dips in the last minute: a value given by Home Assistant followed by an older one, its recorder not having written the new one yet (`commit_interval`) — kept until the page was loaded again
- A point and its tooltip where nothing was measured — the right end of a curve, right before a gap, the state in force at the start of what was loaded, `fixedValue`, a group or a bar without a value: drawn as before, shown only where a value is
- The tooltip of a state begun before the window: the window's start instead of the state's
- A device whose clock is ahead: the window went on into the future — the present is Home Assistant's
- The tooltip of a timeline made from statistics: *History* instead of *Statistics*
- The info panel, an entity left out of it (`exclude`): Home Assistant's own graph no longer followed the new states, with an error in a dark theme

## [v1.3.7] - 2026-12-29

### Fixed
- The card, or the info panel, shown before Home Assistant gave its registries of entities and devices: stopped for good, its graphs empty and its entity selector on "Loading…"
- An error while the card is made: made again 10 s later, then less and less often, no longer left empty until the page is loaded again
- An answer of Home Assistant that never came was awaited for good: given up after a minute (an export: failed after 2 min, its message shown), asked again — one request at a time while Home Assistant fails, less and less often, every minute at least
- What failed asked again by itself everywhere: the history, the saved state, the entities not recorded listened to, the recorded entities of a card without the entity selector, the info panel's switch
- An export waiting for a request under way that failed: *nothing to export*, or a file without all the values — it fails, and says it
- Back from sleep, the card off the page for over 10 min: its graphs empty until Home Assistant gave a new state, long with its connection lost
- The device falling asleep while the graphs were drawn: they could stay hours without being refreshed
- The saved state failing to be read on a device keeping nothing: the YAML's was written over it in Home Assistant, the curves added from the card lost on every device

## [v1.3.6] - 2026-12-29

### Added
- The entities Home Assistant doesn't record: their states listened to on every page of Home Assistant, a card shown or not, and kept 10 days on this device; at once when Home Assistant opens, with the card loaded by `frontend: extra_module_url`
- The card's file checked each time Home Assistant is opened: a new version there the next time, the URL of `frontend: extra_module_url` never to change

### Changed
- The entity selector: the title over its submenus shown for an entity with attributes too, framed in its icon's color
- The code cleaned: a curve shown and its saved entry handled as the one object they are, what was written twice merged, what nothing used removed (Chart.js: a tenth of its code)
- *Reset ▸ Initial configuration*: the statistics export's period back to the YAML's too, as the other settings
- *Export ▸ YAML*: a graph's options in another order
- The icon of an entity not recorded (a curve on its axes): its axes thinner, with graduations
- The entity selector: `raw_state` (LocalTuya: the entity's own state again) no longer offered among its attributes

### Fixed
- The entity selector: the title over its submenus stayed the entity's opened before
- The entity selector: typing in its field after Escape didn't open its list again
- `lineColor`: the curves added from the card to one graph all took its first color
- `logarithmic`: the elastic box zoomed the Y axis on false values
- The memory growing, slowly, as long as the page stayed open: every time drawn was kept
- A curve deleted, split off or given another type in linked graphs: its graph went to the bottom of its group
- A graph taken out of the middle of its linked graphs: shown above the last of them until the page was loaded again
- Linked graphs: their time no longer aligned, or room left on the right, once a curve or a graph with a right Y axis was deleted, split off or taken out
- `logarithmic`: the Y axis' side of an angle, or of states, chosen as on a logarithmic axis
- The card opened while Home Assistant starts: every entity shown as not recorded until the page was loaded again
- Back on the card, its window moved to now at once, no longer at the next change
- A curve hidden by the YAML (`hidden`) and shown by a click: hidden again once its graph was built again

## [v1.3.5] - 2026-12-28

### Added
- A button before the entity selector's field: the recorded entities only (a database), or all (a curve on its axes) — `recordedEntitiesOnly`, kept as the time range is
- The tooltips of that button and of the ▾ button
- The entity selector's list: each entity's source before its name, the same icons — blue a new curve, orange a second one, struck out in red refused; an attribute's ⊕ and ⊜ in the same colors
- The info panel: the entity's source, before Home Assistant's icon, else in the toolbar

### Changed
- The info panel: its curve menu opened by a cog, in place of *Curve ▾*
- The menus: the line whose submenu is open framed as it; every line of the same height, sized from the text
- The entity selector's tooltips shorter: *Add*, *Duplicate*, *Already in graph*, *Incompatible*
- The entity selector's list ready once Home Assistant has said which entities it records, all of them listed or not
- Home Assistant before 2022.11: its statistics not read

### Fixed
- A Y axis with one graduation too many for a value past the last one by less than a pixel: -5 kW below 0 for -5 W
- The recorded entities' request without an answer: every entity listed; now the list there kept (*list out of date*), or none (*Entities unavailable*), asked again by a click in the field
- A short freeze each time the card is shown again, with many entities: the entity selector's width measured once, the recorded entities asked again only if the entities changed
- What the card reads when shown again: tried again 30 s after a failure
- A long press on the magnifying glass, or beside a label, on a touch screen: its menu closed at once
- Two entities of one device with the same name: one alone shown with its device's name
- An empty line left under a graph's legend when its values get shorter: gone after 5 minutes, or once the graph leaves the screen or comes back
- An entity with attributes in the selector's list: its tooltip said it would be added; on its value and its attributes only
- A font of the theme changed: the toolbar and the open menus laid out again; the date and the zoom buttons never wrap
- The entity selector's field: room lost on each side
- The info panel switched on or off: the other cards' `defaultInfoPanel` forgotten, a conflict between them not told

## [v1.3.4] - 2026-12-27

### Changed
- The Y labels' column narrower: 49 px, 35 px on a small screen
- The automatic Y axis takes better account of what is around the window — each hour's mean and real minimum and maximum, further away on a short window: the noise of a quiet moment no longer fills the graph (`yScaleSteadiness`)
- The automatic Y axis: a range of 0.01 at least, 4 significant digits at most
- Lux with their multiple, as W and kW: 70 klx rather than 70 000 lx; ppm and BTU/h with theirs: 12 ‰, 12 kBTU/h rather than 12 000
- A refresh draws again only the graphs whose values changed; states coming together update the legends once
- Drags, zooms and loads lighter with many graphs
- Time ranges over a day: every curve shows something soon, then fills towards the past; loaded faster, in fewer requests
- Fewer requests to Home Assistant for the graphs off the screen
- Up to 1 000 000 values kept in memory instead of 500 000: moving over years no longer asks them again
- Back on the page, the graphs drawn again only where something changed

### Fixed
- A Y axis past 9999 W still written in W once loaded: in kW at once
- A Y axis' number too wide, cut anywhere (`120,0` / `00`): now between its thousands only, with fewer graduations
- Back on the page, Home Assistant not answering yet: the statistics of every sensor used, even those too sparse for it

### Removed
- The repair of the graphs' groups saved by a version before 1.1.43

## [v1.3.3] - 2026-12-25

### Changed
- The automatic Y axis of bars always shows 0
- Arrows: their light and fading fills lighter; *Solid*, ignored until now, a little darker than the light one
- On a small screen, the Y axes' units nearer the legend, further from the graduations

### Fixed
- The page frozen by 10 or 30-minute bars when a sensor begins, or comes back, in the middle of an hour
- Smart mode: a silence's dashed line missing on a long time range, by the time of the day
- A color with its transparency (`#ff000080`): no fill beside a color that varies, a black one under a curve in that color
- `fill: fade` on bars: filled light, not fading out

### Tests
- What the card works out, on thousands of cases at random: silences, statistics, bars, timelines, arrows, the nights the clocks change; every kind of graph with every fill and color, on its pixels
- Any test at a chosen time (`at=`)
- The automatic Y axis of bars, above and below 0, with `ymin`, and with a curve beside them
- Bars with `fill: fade`: each one's color at its top and its bottom, on the canvas

## [v1.3.2] - 2026-12-25

### Changed
- The graphs laid out in three formats, by the room there is: normal, small (a window under 640 px), very small (a card under 300 px)
- On a small screen, the Y axes' units above them: with two axes, the plot 39 % wider on a phone 360 px wide; `yLabels: above` asks for it anywhere
- The side margins 4 px instead of 16, growing on a card wider than 560 px, up to 16 px at 1400 px; the handle, the units, the close button and the toolbar in line with each other
- A timeline's and an arrowline's names above their rows, whole, instead of cut left of them (`yLabels: outside`: left of them)
- `labelAreaWidth` is `auto` by default: 55 px, 42 px with the units above, instead of 65
- The time labels' step is the same on every graph of the card, the narrowest plot's
- The SI multiple of a Y axis chosen from its graduations too: an axis up to 10 000 W is in kW
- `scale` and `process` give the value everywhere: the curve, the legend, the tooltip, the values over the graph, the thresholds of a color
- `unit` replaces Home Assistant's unit and nothing else: its values are written in the best multiple, as any other's (`siConversionFactor: 0.001`: always in kW)
- `siConversionFactor` sets how the values are written, everywhere, without multiplying them
- `ymin`, `ymax`, `yrange`, `ystepSize` and the padlock's range: in the unit of the curve's values, always, not in the multiple chosen for the axis
- A timeline's numbers written as a curve's (12345.678 W: 12.35 kW)
- An angle's turn is in the value's unit, `scale` or not: 360 for one in °, in a curve as in an arrowline
- An arrow keeps the last direction known while its sensor is unavailable, as a curve does; `showUnavailable: true`, a gap
- A timeline with `process`: its blocks under 2 px merged, as any other's
- The point a tooltip shows stays highlighted up to the end of the tooltip's fade-out
- The card's file 10 % smaller: the parts of Chart.js no graph uses taken out, what the code wrote several times written once

### Fixed
- A sensor's mean not the same on a curve, in bars, on arrows and over a graph, where it was unavailable
- `aggregateFunc`, `groupBy` with `showUnavailable`: a group's point lost next to a gap
- `scale` negative: the minimum and the maximum of the statistics swapped; a meter's increases taken for resets
- An angle whose curve goes past 0° or 360°: its color's thresholds and `showStats` taken from its place on the graph (*Max 370°*), one made negative by `scale` or `process` written -10° in the legend
- `stateMap` with `scale`: the states' labels lost in the tooltip; with a unit: the unit after the label (`high W`)
- `showState` of a text: a unit after it, and the state as it is instead of its name in Home Assistant
- `fill`: `light`, `solid`, `fade` in the color of the last value all along a curve whose color varies, bars and arrows too
- `colorTransition: smooth` without effect on the arrows and the bars
- `true` read as 1 by an option expecting a number; `unit` left empty: the curve's automatic color not its unit's
- The legend not written in its axis' unit with `siConversionFactor: 1`
- The present taken from this device's clock instead of Home Assistant's
- The night the clocks go back: the window one hour behind for an hour
- On a narrow card, linked graphs with different time labels, some of them missing
- A small empty box in the plot on a very small card, for a right graduation without its label
- The legend's first label under the chain icon of linked graphs
- The entity selector's values: `scale`, `process`, `unit`, `siConversionFactor` and `rounding` ignored, a state as it is (`on`) instead of its name in Home Assistant, one with a digit shown as an hour (`Track 3`: 00:00)
- A long-press on the label of a curve whose state is a text: no curve menu
- The card left empty when what this device kept for it couldn't be read
- This device's storage full: the card's state no longer synced in Home Assistant either
- The info panel opened again on a page without a card, the entity's last value old: its history asked again without end, the page blocked
- The info panel's *Display* link missing for a number without a unit while its sensor is unavailable
- The info panel's toolbar: its date on two lines in a dialog just opened, its last button cut on a very narrow one
- `defaultInfoPanel` set in the YAML: the info panel stayed off on a device that never showed the card

### Tests
- The three formats, the margins growing with the card, a phone and a tablet turned: the units, the columns, the margins, what is in line, the window alone crossing 640 px, a gesture on a row's name
- The time labels of every graph, linked or not, with a right Y axis or not, on cards 290 to 430 px wide, over the last 24 hours and from midnight to midnight: the same ones, all shown, never touching; a curve moved to the left axis and back
- The three formats in the info panel; the info panel opened again; `defaultInfoPanel` on another device
- The point highlighted during the tooltip's fade; a state's name in the selector; the curve menu of a curve of states
- An error the card catches as its content is built now fails the test; every text checked in every language; the color box of an arrow's and of a state's tooltip

## [v1.3.1] - 2026-12-23

### Changed
- Two Y axes: the right one's graduations are tied to the left one's, which don't change: spaced alike, several facing one of the left's, both 0 level when the left axis shows its own

### Fixed
- `lineMode: smart`: a silence's plateau at the mean of the column of pixels it began in, over a long time range — a power back to 0 shown at several kW until the next value; it holds the last value known, whatever the time range
- *Export ▸ Statistics ▸ 5 min* greyed for an entity silent in its last hour, or whose 5-minute statistics the card doesn't draw: what Home Assistant has is exported
- An export's line greyed though there might be something to export: only when it's certain that there's nothing
- The former statistics of an entity without a state class any more, not offered to export
- *Export ▸ Statistics ▸* missing with `statistics.enabled: false`, which only keeps the curves from being drawn from them
- *Export ▸ Statistics ▸ Day*, *Week*, *Month* empty over a window shorter than the period: the one holding it exported
- An export with nothing saved a file without data, one failed said nothing: a message says so

### Tests
- The right Y axis' graduations tied to the left one's, its 0 level with the left one's, for every range and at every height, the grid shown or not, locked and released
- A silence's plateau at the last value, from the statistics and from the history, at every place in a column of pixels; over 3 to 60 days, from the history, the 5-minute and the hourly statistics; a window ending within a silence
- The 5-minute statistics' export of a sensor silent for days, of a day without a value, and of one Home Assistant has none for; the export with `statistics.enabled: false`; an export failed, come empty, certain to be empty, still to come; one of an entity's former statistics; the day, week or month holding a window of a few hours
- A sensor fast when it speaks, silent most of the time: drawn from its history, lighter than its 5-minute statistics

## [v1.3.0] - 2026-12-23

### Changed
- `timeTicks.density` by default `auto`, as many time labels as before; `high`, `higher` and `highest` followed whatever the card's width; `densityOverride` another name of it

### Fixed
- `labelsVisible: false` left the room of the timelines' names empty
- The entity selector's list too short the first time it opens, its sections' titles left out of its height
- An entity's `enablePersistence` or `enableMultidevicePersistence` refusing `lineWidth` in its list of fields
- `aggregateFunc: sum` counting twice the last value of each group
- *Import YAML*: a quote or a bracket left open read as a text cut short, or refused without its line
- The alert of two cards setting `defaultInfoPanel` differently naming another parameter

### Tests
- The entity selector's list at its first opening, and its text erased
- An entity's persistence by its options' names
- The options none tested: `labelsVisible`, `stateColorSeed`, `yrangeRight`, `yScaleSteadinessRight`, `timeTicks`, the CSV's formats, `infoPanel`
- New suites: `yaml` (written and read back), `rare` (a YAML ill-formed in parts, `tapAction`, `aggregateFunc`, an angle's average…)
- *Import YAML*: its file kept until it's read


## [v1.2.105] - 2026-12-21

### Added
- `yAxis: auto-unit` and `auto-scale`: a second Y axis for several units only, or for a curve far smaller only ([#361](https://github.com/Cook23/history-explorer-card/issues/361))
- A bar graph's 30-minute interval, `30m` ([#360](https://github.com/Cook23/history-explorer-card/issues/360))

### Changed
- `yAxis` by default `auto-unit`: curves of one unit on one axis ([#361](https://github.com/Cook23/history-explorer-card/issues/361))
- Automatic colors told apart in a group of linked graphs, not only in a graph ([#361](https://github.com/Cook23/history-explorer-card/issues/361))
- Every menu opens down or up, where there's more room; no taller than its room nor half the window, its lines scrolling past that
- Every menu open placed again when the screen turns or the window is resized

### Fixed
- A flat curve, or one the second axis wouldn't show larger, put on the second Y axis ([#361](https://github.com/Cook23/history-explorer-card/issues/361))
- A menu taller than its room cut by the screen's or a dialog's bottom ([#361](https://github.com/Cook23/history-explorer-card/issues/361))

### Tests
- `yAxis` modes; flat curves on one axis
- Colors in a group of linked graphs
- Every way a menu opens: a sticky toolbar, a point pressed, a submenu, a dialog, a small window, the display changed
- 30-minute bars
- The built card's size against the last release


## [v1.2.104] - 2026-12-17

### Changed
- A bar graph's interval chosen in a menu, as the range
- The menus' look: a light highlight under the pointer and the keyboard, a box unfolding as it opens, rounded corners
- Adding an entity: its display types in a submenu of the cascade, titled by its id in a band; each line marked ⊕ new curve, ⊜ second curve, ⊜ struck out refused
- A second curve added without the *Cancel* / *Second curve* choice; its band and graphs framed in orange
- Keyboard: Enter goes on through the menus of one line, stopping before any action; → opens a submenu, one level; Ctrl+Enter removed
- The entity selector's tooltip at the pointer, or over the line highlighted with the keyboard; framed blue, orange or red as adding goes; faded out once no line is under the pointer
- Messages fade in and out in 1 s
- A refusal for incompatible types says *Incompatible type*: a curve dragged, a graph's *Add ▸*, *Merge back*
- Every menu's ideal width taken from its cascade flattened, the entity selector's too
- A graph's menu widened while *Add ▸* or *Entity ▸* is open
- A card read again when shown again only after 2 s off the page

### Fixed
- The entity list open while read again (back in the app) losing its titles and order
- A graph's menus not opening with the entity selector at the bottom only
- A card made again in place by Home Assistant reading its data again
- The entity list laid out twice as it opens, and again at each key
- A graph's *Add ▸* without the entity selector's tooltips

### Tests
- Every id once in the card; the interval menu
- An entity added through its display submenu; its band and frame
- Enter and → through the selector's menus
- The entity list read again while open
- A graph's menu widened while *Add ▸* is open
- The toolbar's room as the toolbar measures it
- A card made again in place, a card back on the page
- The entity list laid out once; the selector's tooltip faded out off the lines
- The tooltips' frames: the card's field, a graph's *Add ▸*, a look's *Entity ▸* without any


## [v1.2.103] - 2026-12-16

### Added
- `nameMode: device`: a curve named by its device ([#353](https://github.com/Cook23/history-explorer-card/issues/353))
- *Export ▸ Entities list*, and *All entities list* in the options menu: the entities as a CSV file
- *Reset ▸* in the options menu and a graph's: *Keep my additions*, *Initial configuration*; the YAML saved to a file first, the result saved only if *Keep this configuration?* is confirmed
- *Export ▸ Import YAML*: a YAML file's graphs added to the card, the YAML saved to a file first
- `siHarmonizeMultiple` (*Appearance ▸ SI multiples*): one SI multiple per graph, or one per curve

### Changed
- The entity selector by type of data, then device, entity and attributes
- Units without a device class recognized: VA, var, m², min, kg, durations in words
- A `select` or `input_select` never a number
- A cascade of menus shares the spare room equally
- Update entities never offered
- `nameMode` doesn't change the selectors' names
- An icon's name or a long free text never offered as an attribute
- The range is a menu: a click opens it, a double click brings the default range back; the magnifier's menu opened by a long press
- The range and the date keep their width
- Values written for a person without `rounding`: 4 significant digits, one SI prefix per curve, the user's number format
- `yAxis: auto` by amplitude: a small curve goes on the other axis
- One SI multiple per Y axis, never W and kW on the same one; a `siConversionFactor` imposes its multiple
- On a YAML curve in its YAML group, only what the card can set is saved
- Every option of a curve saved by the same rule
- *Export ▸ YAML* to a file and the clipboard
- Keyboard: Enter takes a menu's only choice; Ctrl+Enter goes through every menu of one choice
- A look chosen in a menu applied without rebuilding the graph
- The entity selector shows a value in its last menu only

### Fixed
- A menu not closed by a click outside it when back in the app
- A text measured in the wrong font
- Black taken for no color
- An entity taken for a number by its state alone
- The entity selector slow to open an entity's submenu with many entities (3 s for 2 000)
- Hidden domains (automations, scripts, zones…) offered from the recorder's list
- The page scrolled by a wheel or a finger over a menu
- A submenu's scroll closing its menu
- Text widths wrong in Firefox

### Tests
- `nameMode: device`; the selector by type and device; an entity's preview
- The range menu and its years
- The entity selector with 2 000 entities: each submenu within 200 ms
- Values written for a person; `yAxis: auto` by amplitude
- A device's submenu following its line as the list scrolls
- Every cascade of menus at two widths
- A menu closed by a click outside after losing its focus
- The menus' speed while loading in the background
- The mock's series independent of the clock
- A value the same in its data, its tooltip and on its Y axis
- `siHarmonizeMultiple`; a legend's value in its axis' multiple
- What is kept of a YAML curve, in its group or moved
- *Reset ▸*: the backup, the window, a graph's group only
- *Export ▸ YAML* and *Import YAML*
- The menus' keyboard
- The entities' lists exported
- A card in the dashboard editor's preview cuts nothing

## [v1.2.102] - 2026-12-10

### Fixed
- Inside Home Assistant's card wrapper (`hui-card`), in a grid or a flex, the card followed a wider screen but never a narrower one

### Tests
- The card inside `hui-card`, in a grid and in a flex, widened then narrowed

## [v1.2.101] - 2026-12-09

### Changed
- The info panel's graph 2 px from the dialog's right edge ([#341](https://github.com/Cook23/history-explorer-card/issues/341))

### Fixed
- In a grid or a flex (a layout card's `custom:grid-layout`), the card followed a wider screen but never a narrower one

### Tests
- The card in a grid and in a flex, widened then narrowed, its graphs with it
- The info panel's graph 2 px from the dialog's right edge

## [v1.2.100] - 2026-12-09

### Changed
- `nameMode: auto`: two names whose full names are alike too keep their own
- After a tap then drag panning the time, the next drags pan too without a tap, for twice the long-press duration after each

### Fixed
- A bar highlighted by the tooltip drawn past the plot when it began before the window or went past a locked axis
- An arrowline's tooltip drew a bar across its row

### Tests
- A highlighted element never past the plot, for every kind of graph, the Y axes locked or not
- `nameMode: auto`: two entities alike, their full names too
- Drags after a tap then drag: each pans the time, the page never scrolled; *Pen events*' tap then drag zone the same

## [v1.2.99] - 2026-12-08

### Added
- *Info ▸* in a curve's menu, for an attribute or a lowpass_dt entity: *Entity*, *Source*; for one filtering an attribute, *Filtered entity*, *Filtered attribute*, *Source entity* — the curve's own marked (`infoTargets`)
- Pan by a tap then a drag on the curves, with a finger or a pen: the page never scrolled by it ([#342](https://github.com/Cook23/history-explorer-card/issues/342))
- The card read again from Home Assistant when an entity's dialog it opened is closed (`entityInfoClosed`)
- The complete YAML export: each curve's `name`
- *Tests (beta) ▸ Pen events*: each swipe summed up, a tap then drag zone, WebKit detected ([#342](https://github.com/Cook23/history-explorer-card/issues/342))

### Changed
- `nameMode`: an entity's own name taken from Home Assistant (`formatEntityName`, else the registry), no longer its friendly name less its device's
- Names and searches compared case, accents, ligatures and exponents aside — duplicate names, the shorter forms, the entity selector's filter (`foldText`, `nameKey`)
- Under WebKit (iPhone, iPad), a finger's or a pen's tap on the curves acts at its single click: a tap then drag opens no tooltip ([#342](https://github.com/Cook23/history-explorer-card/issues/342))

### Fixed
- `circular` automatic: an entity in `°` named as an elevation, an altitude, a zenith, an inclination or a latitude no longer circular (the sun's elevation)
- Every entity pattern reads Home Assistant's wildcards (`*`, `?`, `[abc]`, `[!abc]`), the case ignored — one implementation (`matchWildcardPattern`)
- A click on an attribute's value opened its entity's dialog as unavailable: its entity's dialog now
- The info panel's graph 10 px wider than Home Assistant's dialog, its right edge cut ([#341](https://github.com/Cook23/history-explorer-card/issues/341))

### Tests
- `nameMode` with and without `formatEntityName`; names alike but for an accent or the case
- The entity patterns: Home Assistant's wildcards, the case ignored, everywhere
- `foldText`, `nameKey`; the shorter forms and the selector's filter, case and accents aside
- The complete export's names; the card read again after the entity dialog, once
- `circular`: elevation, altitude, a neutral name, `measurement_angle`
- *Info ▸* in each case; a click on an attribute's value
- The background's requests told apart by the window's start, not by the hour
- The info panel within the dialog, a right axis' unit whole
- A tap then drag on the curves, the canvas' `touch-action`; under WebKit, the tap at its single click
- *Tests (beta) ▸ Pen events*: a swipe's summary, the tap then drag zone

## [v1.2.98] - 2026-12-07

### Added
- `nameMode`: `full` (the friendly name), `entity` (without its device's name), `auto` (the default: the entity's own, the full one where two would be alike); the entity selectors' lists `full` by default (`nameOf`)
- The card shown again: the selectors' entities, the curves' names and the statistics' probes read again from Home Assistant, in the background (`shownAgain`)

### Changed
- `legendPosition: left`: the labels centred in the column and spread, the left axis' unit beside them
- The YAML export of an item drawn as several graphs: a `group:` of items, each with its own type and entities

### Tests
- An arrow's circular mean on an alternating pattern
- A year's last 5 months loaded into the cache: the gaps within the window
- `mouse`: a mock history of a year, the time range back to the present after the zoom box

## [v1.2.97] - 2026-12-05

### Fixed
- The seams between the cache's layers: a curve drawn from the statistics ends at the state in force; no hole where the 5-minute statistics start within an hour (`cachedHistory`)
- An item of `graphs:`: `graph:` read as its `type:`; `interval` and `exclude` beside a `group:` for its items
- `group` on the card neither `true` nor `false`: left out, with a console warning
- The YAML export of a group of linked graphs: its options beside `group:`, no longer copied onto each graph and curve
- A double-click or a tap then drag: the second press's place never checked, the target the first press's; a click acts at the press's place, not the release's


## [v1.2.96] - 2026-12-04

### Added
- `group:` in `graphs:`: a group of linked graphs written in the YAML, its options beside `group:` (`graphId`)
- Graphs linked and unlinked from the card: a graph dropped into a group, the drop place shown; *Link to the graph above*, *Unlink from the graph above*, *Take out of the group* in a graph's menu
- *Separate (linked)* in the curve menu
- `singleclick` (Chart.js): a click confirmed single, no second press within the long-press duration
- `yLabels: auto`, the default: beside the plot, inside it on a narrow card
- `alignment: auto`, the default (`left`, `none` on a narrow card); `none`, what `left` was; `left` lines up the left sides

### Changed
- The chain icon between two linked graphs centred on the Y axis' line, clear of the year of the graph above
- A click on the chain icon merges the two graphs; a double-click on a label takes the curve out linked
- A click acts once confirmed single where a double-click means something else (a label, the chain icon, the padlock, the date, the magnifier)
- A graph's ↓ / ↑ of the cut: as a drop at its edge, never refused
- `alignment` lines up the graphs of one level only (a block's, or the blocks and graphs alone), on both sides
- The floating icons of a timeline or an arrowline above its first row's name, never over what's shown above the graph
- A legend on several lines under the floating icons: its lines filled from the last one

### Fixed
- The graphs not lined up on the right when one had time labels short of the edge ([#332](https://github.com/Cook23/history-explorer-card/issues/332)): the time axis keeps no room at its ends
- Home Assistant's user data read after the card was shown: an error when a graph had been removed on another device
- The repair of an old 1.1 group bug no longer taking two graphs linked from the card for it

## [v1.2.95] - 2026-11-30

### Added
- `legendPosition: left` (the card or a graph): the legend in a column left of the Y axis' labels, the plot keeping its width; labels on two lines or shortened, the hidden ones shown on a hover or a click, reordered by a drag

### Changed
- *Behavior ▸ Cursor ▸ All graphs, with tooltips* shortened to *All with tooltips*, in every language
- The floating icons 1.2 times as large, their touch targets with them

### Fixed
- Safari: the entity selector's list sometimes closed before a click on a line — the list now focusable, as every menu's box
- The magnifiers' symbols thinner or thicker from one opening to the next: their stroke given again when the screen's density changes


## [v1.2.94] - 2026-11-27

### Changed
- The test pages show the card's version in their title
- A tooltip shown only while its point is on the screen, without flicker at the edge
- The magnifiers' symbols smaller and thinner, the arrows' tips pointed

### Fixed
- In the companion app, the sticky toolbar half hidden under Home Assistant's header: everything placed against the screen's edges keeps clear of the status and navigation bars, as Home Assistant does (`--safe-area-inset-*`)
- With *All graphs, with tooltips*, the tooltips of the graphs off the screen piled up at its top or bottom
- A graph of several curves built once per curve, at the opening and at every rebuild: now once, with all its curves
- A graph removed or built again kept its chart alive (events, observers): now destroyed
- A card's content made again kept its former refresh timer and resize observer running; a card off the page for good let go after 10 minutes
- A change to one graph (an interval, a curve moved, a type…) drew every graph again: now only the graphs it changes
- A graph built again with its values in the cache drawn twice: now once
- The time axes applied again drew every graph: now only those whose axis changes

### Internal
- Tests: a tooltip shown only while its point is on the screen; a curve's points set as rebuilt; 10 years, the first point at the window's start; the sticky toolbars with a phone's insets; the test pages' title

## [v1.2.93] - 2026-11-27

### Added
- *Tests ▸ Performance*: the time each choice and gesture keeps the page busy, its longest frame, the graphs drawn

### Changed
- The window of the graphs on the screen asked first, then the others', then the sides
- The cursor line, the hover dot and the highlighted points drawn on a layer of their own: a graph never drawn again for the pointer
- The tooltip's `selected`, `nearest`, `mixed` and `all` called its behaviors in the READMEs too

### Fixed
- A choice of the card's options menu froze the page for seconds (over 10 s on a tablet): each graph now built and saved once at most
- A graph added or built again drew every graph of the card again
- A curve's look changed worked out the whole card again: now only its graphs
- A choice already made built the graphs again: now nothing done
- The cursor line drew every graph at each move of the pointer: the page lagging
- The hover dot and the highlighted point drew the graph at each change: the tooltip lagging
- A menu opened drew every graph again
- A zoom drew every graph twice, a resize three times: now once
- An arrowline's values some 30 % faster over a year of history

### Internal
- Tests (`speed`, new): the time each action keeps the page busy on a card of 17 graphs; the menu's choices worked out once; the pointer's layer

## [v1.2.92] - 2026-11-26

### Added
- The cursor line and the tooltips across graphs set by graph: `cursor.mode` and `cursor.types` at every level, `tooltip.mode: all`; *Behavior ▸ Cursor ▸* in a graph's menu and the card's

### Changed
- The tooltip's `selected`, `nearest`, `mixed` and `all` called its behaviors in the docs
- The cache kept by source and series in time order, no longer by day: read with a binary search, purged value by value from the farthest, the window's edges read by whole groups; every time UTC

### Fixed
- A page left open past midnight: a line going back and forth across the graph ([#323](https://github.com/Cook23/history-explorer-card/issues/323))
- A curve's values at the window's edges worked out from whole groups, no longer cut at midnight
- A gap in a curve wherever nothing was asked yet
- A value recorded exactly at a request's start taken for a silence in smart mode
- The device's clock ahead of or behind Home Assistant's, or set while the page is open: values missed, shown late, or loading put off
- An angle read by an option, drawn from statistics: wrong across 0
- Answers out of order: an older one could replace newer values
- Statistics asked from within a period, or on the device's calendar instead of Home Assistant's: a period missing or cut in two
- The day, week or month going on refreshed only once ended
- An hour of statistics counted twice with its day
- A value recorded at the second a request ended could be lost
- A locked Y axis panned: a label near its edge disappearing and coming back — one rule for the graduations now
- `cursor.mode: all`: the line at the same pixel, not the same time, on graphs of different widths

### Internal
- Tests: the cursor line across graphs; a locked axis' edges; midnight and daylight saving time; `cache` (new), the cache's logic in odd cases

## [v1.2.91] - 2026-11-23

### Added
- A graph's menu: *Add ▸* first, an entity added to that graph as a curve dragged onto it
- `alignment` (`left`, the default, or `justified`) and *Appearance ▸ Alignment ▸*: with `justified`, a graph keeps a right axis' room when another has one, the times lined up

### Changed
- The tooltip's side without a pointer to follow: by the way from the point shown before

### Fixed
- A locked Y axis: the labels near its ends left out while they had room
- An arrowline's extremes drawn over the graph above or below: cut at their band

### Internal
- Tests: the arrows clipped to their band; *Add ▸*; the tooltip's side; `alignment`; a locked axis' labels near its ends
- `shownIn`: how a series is shown in a graph, for a curve dragged or added


## [v1.2.90] - 2026-11-19

### Changed
- An arrowline's arrows without a length drawn at 80 % of their whole length
- A `measurement_angle` drawn from its statistics as any other curve, Home Assistant's mean being circular
- The mean of an angle Home Assistant's circular mean, weighted by time (before: lowpass_dt's shortest-way mean)

### Fixed
- An arrowline's arrows drawn over the card's edge: cut at the graph's area
- On an iPhone, a dashboard far larger than the screen after an update ([#312](https://github.com/Cook23/history-explorer-card/issues/312)): text measured in a box of no size, the likely cause, unconfirmed
- The toolbar's `>` at the end, in real time, moved the window back to the end instead of past it

### Internal
- Tests: the arrows without a length, clipped; `>` at the end; text measured without the page growing; a `measurement_angle`'s statistics


## [v1.2.89] - 2026-11-19

### Changed
- An arrowline's extremes (`showMinMax`): a light sector each side of the arrow, a whole disc after a whole turn (before: triangles)
- An arrowline's arrows 1.7 times as long, about 80 % of the row's height
- An arrowline's length from an entity: its automatic scale on the means the arrows show
- The toolbar's `<` `>`: the window moved by 80 % to 90 % of it, its start on a round time, the end a stop (before: a day, from midnight)

### Internal
- `arrowSpacing` given by the card; a row's `turn` (`deps/timeline.js.md`)
- The window's end in real time named so in the code (`realTimeEnd()`…, were `presentTime()`…)
- Tests: `<` and `>`; the arrowline's sectors, disc and length scale


## [v1.2.88] - 2026-11-19

### Fixed
- Home Assistant's theme switched from dark to light (the device's automatic theme too): the graphs' labels and grid kept the dark theme's colors — the card's background, fading (ha-card: 0.3 s), still dark the frame after the switch. Read again once the fade is over
- Zoomed out in real time with time shown after the present: the window limited with the graduation before the zoom — the present moved on screen. The new range's graduation, the present kept where it is

### Added
- An arrowline's extremes (`showMinMax`, *Appearance ▸ Extremes*, the curves' values): from each arrow's base, a light triangle on each side, to the lowest and highest direction of its zone, as long as its longest length there, in its color at the min/max band's opacity — `max` the clockwise side, `min` the anticlockwise one
- `arrowWeighting`: an arrowline's arrows' direction weighted by how long and by the length `arrowLength`'s entity gives (`length`, the default), or by how long only (`none`)
- Real time's mark: a three-quarter circle turning under the date's `>` while the window shows where the new values come
- `realTimeStep`: `defaultTimeOffset`'s new name (still accepted) — what it does: the present, and how real time follows the new values (in steps, snapped, or a time before now)

### Changed
- Real time: the window can go a graduation of the time axis past the present — that graduation shown empty, the latest values clear of the right edge, kept as new values come; then nothing after, the `>` greyed (before: the window stopped at the present, the latest values on the edge)
- Real time while the place of the new values is on screen — from now to the present with `realTimeStep`, now without, the present when it's negative (before: only while the window ended at the present); the `>` greyed only when there's nothing after (before: in real time)
- An arrowline's arrows: each the mean of its zone — the time under it, as wide as the space between two arrows —, from the most precise data for each column of pixels: the direction's mean — circular for a circular entity, for its own period, Chart.js told the period (`circularPeriod`), never guessing 360 —, the length's mean, each value weighted by how long it lasts (before: the one value in force at the arrow's middle, the length read at the middle of that value's time)
- An arrowline's tooltip: a column of pixels, as a curve's — the direction, then the length, each `min / mean / max` of the column (before: the one value in force there); its title the statistics where its values come from them (before: always the history)

### Internal
- `deps/timeline.js` imports `src/history-stats.js` (the one rule of means), documented in `deps/Chart Custom.js.md` (the contract) and `deps/timeline.js.md`; `tests/architecture.cjs`: Chart.js imports nothing of the card but it (`chart-imports`)
- Tests (`features`): the theme switched to light, the card's background fading from dark; real time — a graduation past the present, the `>` greyed only with nothing after; zoomed out then in with time after the present; a legend test's values fixed (a series' next step changed them)
- Tests (`documented`): `realTimeStep` in the browser — `1h`, not set, `-1d`, `defaultTimeOffset`: loaded, dragged a graduation past the present and back, a new value, the date double-clicked; real time, its mark, the `>` greyed only with nothing after
- Tests (`arrowline`): a row a column, a value alone over several columns; each arrow the mean of its zone, weighted by its length or not; the extremes' triangles, their sides; *Appearance ▸ Extremes* on an arrowline


## [v1.2.87] - 2026-11-18

### Fixed
- `fill: fade` on an arrowline drawn as `light`: the band behind the arrows now fades out downwards, given directly or read indirectly (each block's)
- *Fill ▸ Entity ▸* and *Length ▸ Entity ▸* after *Color ▸ Entity ▸* in the same menu: the list placed at the top of the screen, what was typed filtering nothing — each *Entity ▸* made its own field, the selector reading the first one, *Color*'s, hidden. One field a menu: another *Entity ▸*'s emptied when one opens

### Changed
- *Entity ▸*'s list in a menu: a submenu of the cascade, as wide as its field's box, both right-aligned — so left-aligned too —, hiding what's behind it (before: as wide as its names, the lines behind it showing on its left); the field's box as wide as the list needs, its names whole, the room it lacks taken from the menus over it
- The entity selector's field — the card's and *Entity ▸*'s —: its text where its list's lines' text starts (before: a few pixels left of them); *Entity ▸*'s field its line's whole width
- `fill: solid` ignored on an arrowline — the band behind the arrows hid them —: its default instead (`light`; `false` with its color defined), given directly or read indirectly
- A timeline's blocks outlined in their state's color whatever their fill (before: with `fill: false` only) — `light` and `fade` blocks told apart; `solid` looks the same

### Internal
- Tests (`indirect`): *Color ▸ Entity ▸* then *Fill ▸ Entity ▸* — one field, the list under Fill's box, filtered
- Tests (`arrowline`): `fill: solid` ignored on an arrowline; `fill: fade` fading out
- Tests (`indirect`): the menus end to end, as a user does it, in a page scrolled down — on a curve, an arrowline and a timeline, each *Entity ▸* after the others in the same menu: the field typed into key by key, one field, the list under its box, on screen, filtered, an entity clicked, *Value*: the option is that entity


## [v1.2.86] - 2026-11-18

### Fixed
- *Entity ▸* in a menu: each key typed froze the card a moment — the menus' fit measured every line of the entity list (by the hundred, each forcing the page's layout) and fitted their names three times; now the list's width is its lines' whole one, measured once, its first line alone giving its strip, its names fitted again only when its width changes — as quick as the card's selector
- *Entity ▸*'s list placed under its field's box (before: under the field, its box covering its first line)
- A menu's field as wide as its line (before: 10em)

### Internal
- Tests (`indirect`): *Entity ▸*'s field as wide as its line, its list under its box, its names fitted once while typing


## [v1.2.85] - 2026-11-18

### Added
- A timeline's fill: its blocks, each in its state's color, `solid` (its default — drawn as before), `light`, `fade` (fading out downwards) or `false` (their outline only), set as every fill — in the YAML, *Appearance ▸ Fill* on a timeline's row and on a graph of timelines (the same lines as elsewhere), read indirectly (thresholds, an entity: each block the fill of its middle's time); a color of its own ignored there

### Changed
- The menus' widths: a menu under a submenu shows the start of its lines as wide as two wide characters ('MM') — two characters at least, two and a half or three most often (before: three, measured on the widest — up to four shown); a field's line too. The last submenu's field shrinks rather than going out of the menu
- The menus' lines: their text's left and right margins halved (5 px; the titles too)
- `fill: light` the value, `true` its alias (before: `true`, `light` its synonym) — kept, exported and shown in the menus as `light`; its default: `light` with the color not defined (the palette's light fill before), `false` with it defined; a bar's and a timeline's: `solid`

### Internal
- Tests (`indirect`): a deep cascade (Color ▸ Entity ▸ Thresholds ▸ + Add ▸): each box leaving no more than the start of the lines under it, the last one's field within the menu


## [v1.2.84] - 2026-11-18

### Added
- An automatic color by what a curve measures: its entity's device class (`temperature`, `humidity`, `power`, `energy`, `battery`, `voltage`, `current`, `pressure`, `illuminance`, `carbon_dioxide`, `pm25`, `wind_speed`, `precipitation`, `water`, `gas`… — the same in every language), else its unit's (`°C`, `W`, `kWh`, `hPa`…; an attribute: its unit's): its class's usual color; the next curves of its class in a graph, each the next color of its class, clearly told apart; the palette only for a curve of no class, or once its class's colors are all taken in the graph
- *Appearance ▸ Color ▸ Automatic*: the curve's color as it's given when it's added — its configuration's (its YAML, `lineColor`, its graph's, `entityOptions`', the card's), else the automatic one —, in bold when it has it

### Changed
- A curve with no color set: the color of its class instead of the palette's next (the card's existing curves of a class change color); a curve dropped where its automatic color is taken: the next one of its class, else the palette's
- The menus' widths, every menu alike (curve, graph, options, the entity selector's lists): the menu stays where it opened; each submenu takes its own width, and when the last one opened lacks room, it's taken from the submenus over it — the menu's lines shown beside them reduced first to their first three characters, then the first submenu's, and so on down —; only once all of them show no more than that are its own lines cut ('…'). A submenu closed, they take back their width. Before: a submenu as wide as its menu less a strip of 48 px, its lines cut
- *Entity ▸*'s list in a menu: right-aligned on the menu, as wide as the entities' names (before: as the field), then fitted as a submenu

### Fixed
- `look: mini`, `showTimeLabels: false` ([#307](https://github.com/Cook23/history-explorer-card/issues/307)): the time labels hidden were only painted transparent — still laid out, the plot short of the card's sides (~17 px each) and bottom (~26 px); now out of the layout, the plot taking their room. A graph without time labels may then reach further right than one with them

### Internal
- `fitCascade`: the cascade of menus fitted when a box opens or closes; a field's line counts its first three characters as a line's
- `CLASS_COLORS`, `UNIT_CLASSES` (history-default-colors.js); one rule for a curve's color when it's added and *Automatic* (`configuredColor`, `autoColor`); an automatic color's light fill not exported
- Tests (`indirect`, `minigraph`, `colors`, `values`): the cascade fitted and restored; `look: mini`'s plot filling the card; the automatic color by class, *Automatic*


## [v1.2.83] - 2026-11-18

### Added
- A curve's color, fill and an arrowline's arrows' length from an entity or one of its attributes, chosen in the menus: *Appearance ▸ Color ▸*, *Fill ▸* and *Length ▸* (an arrowline's), *Entity ▸* — the entity searched as in the entity selector (the same list, filtered as it's typed, `filterEntities` and `excludeFilterEntities` applied; an entity's attributes ▸), then *Value* (the option is what it holds) or *Thresholds ▸* (on its value; the curve's own entity: on the curve's value, saved without `entity`): each threshold (`≥` a number, `=` a state) and what it gives, *Default*, *+ Add* (a value typed, or one of the entity's known states), *Blend* for a color's number thresholds on the curve's own value (`colorTransition: smooth`); a long press on a threshold deletes it
- `fill: solid` — the curve's color, full; `fill: light`, the other name of `fill: true`. In the menus, *Fill ▸*: *None*, *Fade*, *Light*, *Solid*
- `arrowLength` given by thresholds on a value, as `color`
- An arrowline's row: *Appearance ▸* with *Color* and *Fill* (and *Length*); a graph of arrows: *Color* in its *Appearance ▸*

### Changed
- A bar drawn with its fill — `solid` by default, as before —; *Fill ▸* in a bar's *Appearance ▸*
- An arrowline's tooltip: its color box the arrow's color (before: black)
- *Appearance ▸ Color ▸*: a submenu, *Choose…* (the color picker) and *Entity ▸*

### Fixed
- Home Assistant's card editor ([#301](https://github.com/Cook23/history-explorer-card/issues/301)): the room kept under the card for its menus (1.2.82) was kept on the dashboard too while it's edited — a large gap under every card; Home Assistant tells a card it's previewed in both places (`preview`): the room now kept only in the card editor's window
- A curve's fill lost on a change of its display type (a curve made an arrowline, a bar, then a curve again): kept — a timeline's row keeps it without showing it

### Internal
- The entity selector factored (`bindEntitySelector`, `menuSelector`, `sortEntities`, `entityMatcher`): the toolbars' and the menus' one (`MENU_SELECTOR`)
- *Export ▸ YAML*: an option read indirectly written in YAML form (`indirectYaml`); the YAML writer takes a `Map` (its keys' order kept) and writes a number key unquoted
- `arrowLength` and `colorTransition` saved with the entity, on every device (`ENTITY_FIELD_SCOPE`)
- Tests (`indirect`, new): *Entity ▸* under *Color*, *Fill* and *Length* — the field and its list, *Value*, *Thresholds ▸* on the curve's own value with *Blend*, an attribute, a state, a length, `filterEntities`
- Tests (`options`, `appearance`, `menus`, `features`): `fill: light` and `solid`, `arrowLength` thresholds; the new *Color ▸* and *Fill ▸*; the room in the card editor's window and none on the dashboard being edited


## [v1.2.82] - 2026-11-17

### Added
- An arrowline's arrows' length, `arrowLength`: a part of their whole length (0 to 100 %; out of it, kept within with a warning), or an entity or attribute whose value gives it — the wind's speed with its direction —, its scale chosen as the automatic Y axis chooses its top (steadiness 50 %), 0 a point, a negative value by its absolute value, no value there: the whole length, its shaft dashed; the tooltip shows the value, signed, in its unit. `arrowMax`, as `ymax`: the value giving the whole length (no automatic scale), `~`: at least that value
- `fill` read indirectly, as `color`: thresholds on the value or on another entity's or attribute's, or an entity holding a fill — its values `true`, `false`, `fade` or a color —, evaluated at each point

### Fixed
- Home Assistant's card editor, a card with a short YAML and no graph yet ([#301](https://github.com/Cook23/history-explorer-card/issues/301)): an entity chosen in the selector wasn't added — the editor's preview, a box that scrolls, is no higher than the card there: the entity's menu, opening under the field out of it, closed at once, the entity selector's list cut. The card keeps room under itself in the editor's preview (`preview`: Home Assistant's), always, as high as the selector's lists open (`SELECTOR_LIST_MAX_HEIGHT`)
- *Export ▸ YAML*: a soft bound (`ymin`, `ymax`, `yminRight`, `ymaxRight`, `arrowMax`) was written in its internal form (`soft: 700`); now as the YAML writes it, `~700`
- An arrowline's `color` read indirectly (thresholds, another entity's value, an entity holding it) was evaluated once, for its value now, every arrow drawn in it: each arrow now takes the color of the time it shows, as a curve's point and a bar do; its `fill` too, the band under each arrow its own

### Changed
- Every option of an entity set at the four levels — the card, `entityOptions`, a graph, the entity —, by the one chain: `color`, `unit`, `hidden`, `scale`, `process`, `circular`, `legendVisible`, `fixedValue` on a graph too, and on the card for those it didn't take; but `type` and `name` (an entity's only: on the card the card's type and mini-graph-card's title, on a graph the graph's own type and its `title`). `legendVisible` the same at every level: `false`, no label for its curves; `auto`, on a graph or the card, a graph's legend only for several labels (before: on the card, no legend at all, whatever an entity said)
- `lineColor`: a color by place in a graph for the entities added from the card too (before: the YAML's only); a graph's above its `color`, the card's below a graph's `color` and `entityOptions`' (above before), above the card's `color`
- An arrowline's arrows drawn as a path instead of an image (drawn at once, scaled to their length)

### Internal
- The levels an option takes derived from one list of exceptions (`ENTITY_ONLY_KEYS`); `lineColor` resolved with the other options when a curve is added (`_applyEntityDefaults`) — no longer written onto the YAML's entities while its graphs are read; the card's legend read as every option (`hideLegend`, `legendAuto` gone)
- One function for an option read directly or indirectly (`color`, `fill`, `arrowLength`: `INDIRECT_OPTIONS`, `optionSeriesOf`, `_optionFunction`); the series they read loaded with the entities' history
- Tests (`features`): the card in the editor's preview, its menu opening; a soft bound exported with its `~`
- Tests (`options`, `colors`, `arrowline`): `arrowLength` and `arrowMax` (parsing, lengths, scale, dashed, points, negative values, tooltip), `fill` read indirectly, `color` and `unit` on a graph, `lineColor`'s place among the levels


## [v1.2.81] - 2026-11-17

### Fixed — adding an entity in Home Assistant's card editor ([#301](https://github.com/Cook23/history-explorer-card/issues/301))
- An entity chosen in the selector's list is added: its click, on a link (`#s_0`), is no longer taken by Home Assistant for a navigation — which closes its open dialogs first, so its card editor asked to be closed, the entity not added
- A click on the date the same (a link, `#`)

### Internal
- Tests (`attributes`): a click on an entity of the list, or on the date, leaves the page's address as it is


## [v1.2.80] - 2026-11-16

### Changed
- A graph with two Y axes: in its legend, each curve's color mark is a triangle pointing to its axis' side — on the left for the left axis, on the right for the right one — instead of a dot, drawn as the dot (its curve's color, its fill), as high as the text (before: a small ▸ after the label of the right axis' curves). A graph with one axis keeps its dots
- *Behavior ▸ Y axis ▸ Locked*: the Y axis lock is in the *Y axis* submenu, after *Left* and *Right* (before: *Behavior ▸ Y axis locked*) — the graph's padlock, the same for every curve of the graph
- `uiLayout.interval` and `statistics.mode` read as every value of a list: their case and spaces ignored, an unknown value left out with a warning in the console

### Internal
- The line modes and their labels written once (`LINE_MODE_LABELS`, in the order the *Display* submenu shows them): the menu reads them; its lines numbered in their display order
- Tests (`yaxes`, `options`, `cards`, `graphmenu`, `menus`, `appearance`, `persistence`, `curvemenu`): the legend's triangles with two axes and the dots with one, the lock in *Y axis*, `uiLayout.interval` and `statistics.mode` in any case


## [v1.2.79] - 2026-11-16

### Added — more than two groups of units: two Y axes, by the size of their values
- A graph with more than two groups of incompatible units no longer falls back on one Y axis without a unit: the groups are shared between the two axes by the size of the values they show — the small ones on one, the large ones on the other, split where two groups next in size differ the most —, the axis with more curves on the left (as many: the first curve's). Decided once the graph's values are drawn, then kept: a zoom, a move of the time or the cache filling never change it
- Each Y axis' title lists its units, separated by " / " (`% / °C`), in every case — a `yAxis: left` graph of several units too
- *Behavior ▸ Y axis ▸ Left / Right*, in a curve's menu or a graph's: the curve put on that axis, the side it's on in bold; saved with the curve (`yAxis`), synced as its other choices
- Tests (`yaxes`): %, °C and W — % and °C on the left, W on the right, the titles; a zoom and a move — the same; the menu — on the right, saved; three groups — two axes, each group whole

### Changed
- *Appearance ▸ Extremes*: `all`'s line named *All* (*Tous*, *Alle*, *Todos*…) — *Both sides* before
- A value chosen from a list — every such option, in a block too (`tooltip.size`, `cursor.mode`, `uiLayout.*`, `timeTicks.*`, `statistics.period`, `csv.statisticsPeriod`), `look` and the persistence options — is read whatever its case and spaces (`Curves`, `B-Spline`); an unknown one is left out, the option keeping its default, with a warning in the browser's console (before: ignored silently, or kept for some)
- Every warning about the configuration in one form — `history-explorer-card: option: value — problem` —, each said once
- A YAML option removed speaks, on the card as on a curve: `defaultTimeRange`, `defaultMagnifierMode`, `csv.statisticsPeriod`, `defaultInfoPanel` and the `gestures` removed bring their defaults back, what was chosen on the card lost (before: removing one said nothing)
- The aggregation (`pointsPerHour`, `aggregateFunc`, `groupBy`) is the curve's: copied onto it when it's added, kept when it's moved to another graph (before: resolved from the graph it's in)
- Export ▸ YAML ▸ Complete: the neighbours whose options each curve or graph writes too are what's exported — the card, all its graphs and curves; a graph, its curves only (before: also the card's other graphs); a curve alone, none (before: its graph's curves)
- An entity whose state is `unavailable` or `unknown` now: the type it's shown as decided by its last state in what the card has loaded that tells something (a number: not a timeline); nothing loaded, as before
- The Y labels shown after a touch stay their reading time (by their words) — before: 3 s
- A curve takes the defaults of `dashMode`, `showPoints` and `netBars` when it's added, as it took those of its other options: on a YAML curve whose options are saved, a dash style, points or net bars chosen from a menu come back to their default once, at the first load of this version

### Fixed — the YAML export read back
- A curve's own `yAxis`, `showState`, `showStats`, `showStateFor`, `showStatsFor`, `pointsPerHour`, `aggregateFunc`, `groupBy` were left out of the export: read back, the curve took its graph's. The options a curve exports are now those the card gives it, never a list written apart
- Tests (`features`): the export, simplified and complete, read back by a new card — the same graphs, curves and options (options at every level, `look: mini`, choices made in the menus)

### Fixed
- `showPoints: 4` on a curve no longer outweighs a `sizePoints` set on its graph: the points' diameter is worked out once the levels are resolved — `sizePoints`, else twice the YAML's `showPoints` number, else the line width + 2 px
- The automatic Y axis counted the statistics' extremes around the window wherever the band is drawn, `showMinMax: history` too (no band on the statistics): only where it's drawn on them
- An hour of statistics compiled between the requests of two entities: the entity asked before is asked again at the next refresh (it waited an hour)
- `showIcon` lights up only for `true`, as every option off by default
- The entity selector's preview reads the pointer as every hover of the card does: a pen still for a while ends it
- *Tests ▸ Performance*: a page hidden during a measure counted as away, not as freezes
- Tests (`points`, `yscale`, `features`, `pen`): `showPoints: 4` under a graph's `sizePoints: 10`; `showMinMax: history` and `all` — the statistics' extremes around the window; an hour compiled between two entities' requests (fails without the fix); a pen still over the selector's list

### Added — a warning for an absurd configuration
- A warning in the console for a YAML `sizePoints` under its curve's line width (its points hidden by its line) — the configuration kept as written
- Tests (`options`, `points`, `features`, `minigraph`, `persistence`): values of a list in any case, an unknown one warned once; the `sizePoints` warning; the type of an unavailable entity from the cache; the complete export of a graph and of a curve; a curve moved keeping its aggregation; `defaultTimeRange` and `defaultMagnifierMode` removed — their defaults back; the Y labels after a tap, their reading time

### Internal
- The `languages/` folder removed (unused: the translations are in `src/languages.js`)
- The last one to speak at the card's level in one function (`lastToSpeak`): the time range, the magnifier, the export's period, the info panel, the gestures, the graphs' order
- An option's levels read through one chain (`resolveOption`), the card's values in one place (`cardOptions`), the options copied onto a curve a list (`CURVE_LEVEL_KEYS`); `architecture`: `levels-once`, `config-warnings`
- The graph outline's durations and the selector's confirmation of an add named (`FLAG_SEEN_MS`, `FLAG_LATEST_MS`, `ADDED_CONFIRM_MS`); `unavailable` / `unknown` written once (`isMissingState`); the time ticks' densities and the toolbar's places written once
- The line mode resolved in one place (`lineModeOf`); whether a series is drawn from all its known history decided by the part drawing the curves (`card-datasets.js`)
- The *Fill* and *Width* menus' values, the type/color/fill keys, `lineWidth` ↔ `width`, the default line mode, the empty fill: each written once, read where used
- `architecture`: a list of option names written with a spread in it caught too (`option-lists`); a hover's signs never listened to by the card itself (`hover-one-way`)
- Tests waiting for the state they check, not a fixed time (`yscale`, `features`)
- Tests (`smart`): their rows each in its day's slot — they failed just after midnight

## [v1.2.78] - 2026-11-15

### Added — half a min/max band: `showMinMax: max`, `min`
- `showMinMax: max` draws only the half of the band above the curve — from the curve to each column's max —, `min` only the half below it, everywhere, as `all` does both. `all` is the value's own name (`true` and `both` its other names, `history` still `states`'s): the YAML export writes it so
- *Appearance ▸ Extremes* is a list (*None*, *Both sides*, *Maximum*, *Minimum*, *Statistics*, *History*) instead of a switch: the switch knew only on and off — a curve in `statistics` or `history`, switched off then on, became `true`
- Tests (`appearance`, `features`): the list, the value in bold, saved; Maximum, Minimum, Both sides — the band's sides drawn; `true` and `both` read and exported as `all`, `states` as `history`

### Added — `sizePoints`, the points' diameter; *Points* a list
- `sizePoints`: a curve's dots' diameter, in px, at every level — the points shown, Alt's, the hovered one's guide; the tooltip's 2 px more. By default the line width + 2 px, as before. `showPoints` only says which points are shown: `hover`, `true`, `false` (a number, its former radius, is accepted: `true` with `sizePoints` twice it)
- A width chosen in *Width ▸*: a `sizePoints` the YAML sets becomes the larger of it and the width + 2 px — never a dot hidden by its line; back to the YAML's for a thinner one; synced across devices as the width is
- *Appearance ▸ Points* is a list (*None*, *Hovered*, *All*) instead of a switch: the switch wrote `true` or `hover` only — a YAML `showPoints: false` or a radius was lost after off and on. The long-press shows all the points, back to the hovered one when all are shown; *None* only from the list. The list and the long-press set them the same way, on the graph as it is — never built again: the curves in the tooltip mode, the tooltip open kept
- Tests (`points`, `appearance`, `menus`): the list, the one chosen in bold; `sizePoints` — the dots, the tooltip's, Alt's; `showPoints: 4`; Width 5 px then 1 px over a YAML `sizePoints: 4`; the long-press

### Fixed — a unit named "unknown"; the default type
- A `unit_of_measurement` of `unknown`, in any case (an integration giving no unit so — #293), is no unit: none shown, none on the Y axis, none compared with others'
- An entity shown as a timeline when nothing sets its type only with no state class, no unit and a state that isn't a number (a state telling nothing — `unavailable`, `unknown` —: no state class and no unit enough). A number without unit nor state class (a count) is a curve. The same rule for an entity added from the card and a YAML entity without a `type`
- Tests (`features`): `Unknown` — no unit; the types of a number, a text, an unavailable state with or without a unit or a state class

### Changed
- The armed close button's circle as wide as the handle's six dots' diagonal (12.5 px, 8 before: ×1.57), its cross with it
- The file exports' icon (*History*, *Statistics*): a floppy disk
- Tests (`features`): the armed circle as wide as the handle's diagonal

## [v1.2.77] - 2026-11-15

### Added — Export ▸ YAML
- *Export ▸ YAML ▸ Simplified / Complete*, in every export menu: the options menu's (the card), a graph's (that graph), a curve's — the info panel's too — (that curve), its settings copied to the clipboard as YAML: what the YAML says and what was chosen in the menus — to define it statically in another card. In the card's own syntax (an option's own name, never a synonym), what is kept on each device left out (a curve hidden, its points, the tooltip's modes, the Y axes locked). Each level writes what the level above it gives otherwise, the first one copied what differs from the defaults; *Simplified*: those only, the card's `look:` and `entityOptions` as its YAML says them; *Complete*: also, at each level, the options the look sets and those another graph of the card, or another curve of the graph, writes — each with its own —, no `entityOptions`: each curve says what they give it. A message says it's copied, or that the clipboard refused it
- `interval: raw`: a bar graph's *Raw* in the YAML — the bar entities drawn as curves (exported so)
- In the Export submenus, a file icon before *History* and *Statistics*, a clipboard icon before *YAML*
- Tests (`features`): each menu's YAML — the card's simplified and complete, a graph's, a curve's —, a dash chosen in the menu exported, the points not; the clipboard refused; `look: mini` simplified and complete; the icons

### Changed — a graph's close button, in two clicks
- A first click on a graph's × turns it into a red cross in a red circle for one second; a second click during that second removes the graph (a single click removed it: too easy by mistake)
- Tests (`features`): one click — the graph kept, the button armed, disarmed a second later; two clicks — removed

### Fixed — the state in force at a day's start, repeated
- The two days asked apart, the state in force at the second one's start (Home Assistant's answer, at midnight) repeating the last row of the day before stayed in the cache when the day before came after it: it's left out in both orders
- Tests (`features`): a day's last row at 23:56, the next day asked apart — no row at 00:00

### Fixed — Home Assistant's theme switched with the card shown
- The theme was read once, when the card was made: switched from dark to light, the grid stayed white at 10 % — invisible —, the labels and the cursor line in the dark theme's colors, until the page was loaded again. A switch (dark ↔ light) is now followed, by the card and the info panel: the labels, the grid, the cursor line and the states' colors of the new theme, every graph built again in them, in its place — its curves as they were
- Tests (`features`, `panel`): switched to the other theme, then back — the labels and the grid in each theme's colors; in the panel, the bars chosen and the color kept

### Internal
- Tests (`settings`): the precision step on a curve of a constant value — a curve passing near the label made the result depend on the hour

## [v1.2.76] - 2026-11-14

### Fixed — a value drawn as its column's mean, held until the next point (#293)
- A curve with more values than columns of pixels is drawn one point a column: the mean of its values. A column holding a value and the one after it (30 for 2 minutes, then 0), the next ones without a value of their own, the curve went from that mean straight to the next point drawn — held at 21.96 for over an hour where the sensor was at 0. The next column, without a value of its own, now has the value in force: the curve at 0 until the next value, as an aggregated group's
- The card made narrower or wider kept the columns of its former width until the next move or refresh: a change of the plot's width of 1 % or more now works the curves out again
- Tests (`features`): the issue's values, a plot of 514 px over a day — in lines and stepped mode, the column's mean then 0; the card made narrower — the columns worked out again

### Fixed — the smart line mode's silences, the same whatever the window
- The silences were worked out on the values of the days the window touched: a window across midnight brought the day before into the sensor's usual interval, one starting at midnight didn't — the same values drawn with or without a plateau over the same time (#293). They're now worked out on every value of the history the card knows of the entity, never across a time it hasn't loaded: the same limits whatever the window, refined only as the card loads more. The state in force repeated at a request's start (at midnight, for a day) is no value of the sensor: never counted
- Tests (`smart`): the same values, a window of 12 hours from midnight and one across it — the same plateaus

### Fixed — requests that couldn't bring anything
- A window entirely older than the history Home Assistant keeps asked its history again at each move (since 1.2.75: an empty answer no longer told where the history begins). An empty answer tells it again for a time ended an hour before it was asked — nearer, an entity's first rows may not be written yet by the recorder
- The last period of statistics compiled, missing, was asked again at each refresh until it came — for ever for an entity without a valid number in it (offline: Home Assistant compiles no row for it). It's no longer asked once Home Assistant was seen to compile that period for another entity, or once the entity's own history shows no number there
- Tests (`features`): a block of history empty 5 days back — nothing before it lacking any more; an entity made 10 minutes ago — its first value there; an entity offline for 2 hours, another with its statistics — its last hour not asked again; an entity unavailable for 3 hours, alone — the same

### Fixed — an entity giving a curve its color
- Its state Home Assistant hadn't written yet wasn't drawn (1.2.75 did it for the curves only): it's now looked at as the curves' entities — a row of its history at its time, the curve's color changing at once
- Tests (`features`): the color's entity changed, written 6 s late — the curve colored by its new state at once

### Fixed — an entity missing from the states at loading
- An entity outside Home Assistant's registry, its integration not loaded yet when the card loads, has no state: what `entityOptions` gives it by its device class couldn't be worked out, which counted as the YAML speaking — a choice made on the card for that option was lost. Its YAML image as saved is kept: only what could be worked out is compared
- Tests (`persistence`): `entityOptions` by device class, a line mode chosen on the card, the entity missing at a reload, then back — the choice kept

### Internal
- `alignHeader`'s default in `OPTION_DEFAULTS`, with the other options'
- An array never spread into a call — `push`, `unshift`, `splice`, `Math.min`, `Math.max` —: one way, through `history-arrays.js` (`insertAll` added), checked by the `architecture` test
- `showCurveSubmenu`, `_CURVE_SUBMENUS`: the curve menu's last names

## [v1.2.75] - 2026-11-14

### Fixed — a change Home Assistant hadn't written yet
- A state that changed (a remote from `unavailable` to `off`) stayed drawn with its previous state until the page was reloaded. Home Assistant's recorder writes the history only every `commit_interval`: the history asked right after the change didn't have it yet, and the next request, starting after it, got it only as the state in force at its start — a row the card dropped as a repeat of what it held. A state Home Assistant gives the card — each change it pushes, and the state an entity has when the card asks its history — is now a row of the history at its time (`last_changed`), drawn at once; an answer of the history that doesn't have it yet doesn't take it away, and Home Assistant's own row replaces it when an answer brings it. A state the same as the row before it is no row (an attribute's time is its entity's last update, whatever changed)
- The state in force at a request's start is dropped only where it repeats the row before it: it was dropped wherever the time before it was loaded
- A change between the request of an entity's history and the card's first look at the states wasn't seen as a change: the states are now looked at when the request is sent
- An empty answer of the history (an entity's first rows not written yet) was taken for where its history begins, never asked before it again: only a first row tells it now

### Fixed — statistics compiled late
- An hour's statistics Home Assistant compiled more than 10 minutes after its end were asked again only once the next hour was compiled. The last period compiled, missing, is now asked again at each refresh until it comes
- Tests (`features`): a change written 6 s late — a timeline, a line, an attribute — drawn at once at its time, kept by the next answer, replaced by Home Assistant's row when its time is asked again; two changes before either is written; a state set before the page opened; an entity the recorder doesn't keep; nothing changing, no request more; a change before the card's first look at the states; an empty history; an hour's statistics compiled 15 minutes late. The tests' mock now follows Home Assistant: an entity's state in its history from its `last_changed` — a series through the entity's state when the page opens —, its recorder writing late (`commitInterval`); the tests that copied its formulas (`colors`, `pen`) read it from the mock, and `points` looks for a tooltip standing beside its point

## [v1.2.74] - 2026-11-13

### Fixed — a graph on the screen
- A graph counted as on the screen — its requests and its drawings first, "on the screen" in the performance test's report — when it was within a screen's height above or below it: on a tablet, twice as many graphs as those shown went first. A graph is now on the screen when its plot area, the curves', is at least in part in what the page shows — its legend alone isn't (Chart.js `hecPlotRect`)
- Tests (`features`): a graph at the bottom of the screen — its legend alone shown: not on the screen; 4 px of its plot area: on it

### Fixed — a silence in smart mode, at some hours
- The end of a silence in a column of pixels whose point is drawn before it — the column holding the silence's last part, its point at the middle of the time its values cover — was taken for a silence within a column: no plateau, a straight line over the silence. As the columns are on a grid fixed from 1970, it depended on the hour. The plateau now ends where that column begins; only a silence within a column has none
- Tests (`smart`): a silence of a day ending in a column whose point is drawn before its end — a plateau, ending where the column begins; a silence within a column — none

## [v1.2.73] - 2026-11-13

### Fixed — a dense curve stopped the drawing
- A curve with more than some 120 000 values in the cache around the window (a value every 2 s, 3 days): its values were passed to a single call as its arguments, which a browser limits — "Maximum call stack size exceeded", the graphs no longer drawn. No list is spread into a call any more (`history-arrays.js`); a rule of the `architecture` test forbids it
- Tests (`yscale`): a value every 2 s over 3 days, the background filling around it — drawn, the Y axis worked out

### Fixed — the elastic box's time range
- The time range a box zoomed to came from a list written by hand, with holes: a box of 10 days gave a week, shorter than the box; 300 days gave 6 months. It's now the first of the time ranges covering the box (10 days: 2 weeks; 300 days: a year), under an hour its minutes
- Tests (`mouse`): boxes of 40 min to 6 years — each covered, the range one of the time ranges

### Fixed — the last one to speak, at every level of the YAML
- With persistence, a parameter changed on the card, a graph or in `entityOptions` (`lineWidth`, a line mode…) was ignored for the curves already saved: only a change on the curve's own line counted as the YAML speaking. A change at any level now does, as it reaches each curve; a choice made on the card since still wins, until the YAML speaks again
- Every source compared option by option — the YAML and Home Assistant's user data (another device's changes) as this device's own choices were: an option one of them changed replaced every option of the curve with its own, those it hadn't changed too. Only the options a source changed now replace what the others said
- A curve's options all taken from the levels when it's added, and kept as its own: some were (its width, its line mode, its color…), others were read again at each drawing (its interpolation, its tooltip's modes, `tapAction`, `rounding`, `valueFactor`, `stateMap`…) — a curve moved to another graph took that graph's, a curve added from the card followed a later change of the card's in the YAML. Every one is now the curve's own: moved, it keeps them, as its color
- Updating to this version, with persistence: what the card keeps of the YAML to compare it with now holds every option of the YAML's curves; at the first load, the options it didn't hold count once as the YAML speaking — a choice made on the card for one of them on a curve of the YAML (its width, its line mode, its interpolation…) is lost once
- Tests (`persistence`): `lineWidth` on the card, then on its graph, a line mode in `entityOptions`, a line mode chosen on the card, then `entityOptions` again; a choice made on the card kept when the YAML or another device changes another option

### Fixed — `statistics.period: 5minute`
- With the 5-minute statistics as the card's period, the probe of the statistics wasn't made: 5-minute statistics not valid for a sensor were asked and drawn. The probe is made whenever statistics shorter than a day can be used, whatever the period
- `5minute` and `week` documented as values of `statistics.period`
- Tests (`yscale`): `period: 5minute`, a value every hour — never asked nor drawn; every minute — asked and drawn

### Fixed — one mean for an angle
- The turn an angle's curve is shown in was chosen from a mean of its own in Chart.js (a vector mean, each value counting the same), beside lowpass_dt's rule used for every other mean of an angle. The card now gives Chart.js the circular mean by that rule, each value weighted by how long it's in force; Chart.js works out none
- Tests (`yscale`): 350° for 23 h, then 20° for an hour — the curve around 350° (20° drawn as 380°), no longer -10° and 20°

### Fixed — parameters' defaults in their tables
- The defaults of `uiColors`' close button, labels and grid lines, of `tapAction` and of `yAxis` were written where they're read: they're in the tables of their families (`UI_COLOR_DEFAULTS`, `OPTION_DEFAULTS`); a rule of the `architecture` test (`defaults-in-family`) finds any written elsewhere
- One resolution of `entityOptions` for the card and the info panel; variables never read removed, and found by the `lint` test from now on
- Lists of names written once: the line styles (`DASH_MODES`), the interpolations, the tooltip's modes, the header's alignments; the `lists-once` rule sees a list written as an object's keys or as a menu's values too
- One search of the cache's day for a time

### Fixed — the cache's bound on a long window
- The purge never touches the window and a side as wide as the window: on 5 years, 15 years were kept — the cache past its bound for good. Its sides are now the ones the coarse source asks (a width, a month at most); the documentation says that a window of years may keep the cache past 500 000 values
- Tests (`yscale`): a window of 60 days — 45 days before it purged, 20 days kept

### Fixed — the plot's width moved with the time labels
- Chart.js kept at each end of the time axis the room of the label there, by its text: as the window moved (the real time, a pan), a label "Dec" becoming "2025" changed the plot's width by a few pixels — and the card, its columns of pixels changed, drew every graph again. The room kept is now the widest label's, worked out once per labels' format (their time unit, their step) and kept while the window moves; a label at an end that doesn't fit centred is aligned on the edge — moved inwards half its font's size at most —, else not drawn
- A change of the plot's width of less than 1 % ignored before drawing the window again whole
- Tests (`features`): a year panned a week at a time — the plot's width the same at every step, every label within the chart; (`realtime`): a refresh on a year draws only its answers' graphs

### Added — a curve's export
- *Export ▸* in a curve's menu (a long-press on its label) and in the info panel's: its own entity's history and statistics, as a graph's and the options menu's — the exports take the series they export, whatever menu asks
- Tests (`features`, `panel`): a curve's history exported from its menu — its own entity only; the info panel's
- The type menu named for what it is, the curve menu: its display, its appearance, its interpolation, its behavior, its export — in the info panel, its link *Curve ▾* (it read *Type*); the `typemenu` test suite `curvemenu`

### Changed — the performance test
- What follows each answer — the cache's size kept, what's still lacking asked — timed, for the load, the moves and the real time
- The graphs off the screen, drawn after those on it, told as such (they were told as come near the screen)
- Back on the page: the time the app was left told as away from the app, never as a freeze
- Tests (`cards`): what follows the answers timed; the time away told as such

## [v1.2.72] - 2026-11-12

### Fixed — a silence in smart mode, statistics on
- A sensor silent for weeks, drawn from its statistics: its dashed plateau was cut where the history's blocks join (the state in force repeated at each request's start) and where a run of statistics Home Assistant made up for the silence started again at the same value — the plateau broken into short curves. A row repeating the value held is no longer a value of its own: one plateau over the whole silence, its end where the sensor speaks again
- Tests (`yscale`): 6 months, a sensor silent from 120 to 60 days ago — one dashed plateau, no point in it

### Fixed — a time nothing is loaded of yet
- The cache emptied in part (the window moved far back, then back to the present) and asked again: until the answers came, the curve joined the two loaded zones by a straight line over the months not loaded. Where nothing is loaded yet — no source the curve may be drawn from —, the curve now stops; whatever is loaded, however coarse (the daily, the hourly statistics), is still drawn at once; a zone loaded and empty stays a dashed plateau in smart mode
- Tests (`yscale`): a year, the cache purged of its last 6 months, Home Assistant slow to answer — no line over the months asked again; drawn once they come

### Changed — the graphs on the screen first
- Within each phase of a load, the requests of the graphs on the screen or near it are sent first, in groups of their own — never mixed with the other graphs' nor held up by them
- Tests (`yscale`): 8 graphs, scrolled to the last ones, the window moved back 3 months — their requests sent first, in their own groups

### Added — the performance test
- Each graph told on the screen or not; each request, how many of its entities are on the screen
- Each drawing of the graphs again, what had it drawn: answers from Home Assistant, the window moved, the window or its settings changed, a graph come near the screen — counted by cause for the load, the moves and the real time, told for each one back on the page
- Its drag drew every graph again at each move, where a finger's drag only moves the window (drawn whole at the end): it now does as a finger's drag
- Tests (`cards`): the graphs on the screen, the entities on the screen of each request, the drawings counted by cause

## [v1.2.71] - 2026-11-11

### Fixed — the automatic Y axis (-20 to 60 instead of -10 to 50)
- The card chose the axis' round bounds itself, for the height Chart.js gives an axis on the first pass of its layout — half its own: too few ticks allowed, too wide a step (a year of temperatures from -3 to 42.4: -20 to 60). Chart.js then drew those bounds with a step of its own, worked out again for the real height. The graduation — the round bounds, the step, whether the labels fit — is now Chart.js' alone, made once for the length the axis is drawn over: the tightest step of 1, 2, 5 × 10ⁿ whose labels have room. The card gives it only the values to hold
- `ystepSize` is kept unless its labels would overlap at the graph's height: then the automatic step, and a warning in the browser's console (`ystepSize 5 ignored on graph '…'`)
- The soft bounds (`ymin: ~0`), `yrange` and `axisAddMarginMin` / `Max` worked out by Chart.js from the values the card gives: a soft bound reached as it is, the axis rounded past it where the values go; `axisAddMargin` a step more where a curve comes within half a step of the axis' end (it only did when a value fell exactly on a tick)
- The time labels' step chosen by Chart.js from the labels it measures, no longer by the card from an estimate of their width
- The tightest axis: a curve whose highest or lowest value is a round one touches the plot's top or bottom — its value reached by a hover from within the plot; a tooltip with no room beside it, near the top or the bottom of the graph, shown below or above it
- Tests (`points`): the values reached from within the plot; the tooltip's side checked with room above the values (`ymax: ~1000`)
- Tests (`yscale`): the rule over 300 000 sets of values, bounds, soft bounds, smallest ranges, margins and steps, 2 to 11 ticks; Chart.js charts 40 to 500 px high given them; a time axis' step at 4 widths and 4 ranges; the Y lock's range; `ystepSize` at 7 heights — kept, or the automatic step and one warning

### Changed — the boundary between the card and Chart.js
- The card gives Chart.js parameters only (`deps/Chart Custom.js.md` §0, §1): a Y axis' values (`ticks.dataMin` / `dataMax`), bounds, smallest range, margins, step and width, worked out before each drawing it asks (`redrawChart`) — it no longer writes in Chart.js' scales (their `min`, `max`, `width`) nor steps into its layout
- The padlock's and the Y gestures' range is Chart.js' own state: its parameters are never changed by it, the axis back to them once released
- During the magnifier's box, Chart.js hides its own tooltip
- Tests (`architecture`): the card never writes what a chart or a scale holds, never uses a layout callback, has a chart drawn only through `redrawChart`, writes only the contract's answers during a gesture; Chart.js never writes its parameters

### Fixed — requests and drawings for nothing
- A window loaded again: its blocks of history, planned at once and waiting their turn (Home Assistant answers 4 at a time), were sent as planned even once an answer had told where the history begins — on a year with 90 days kept, some fifty requests answered empty. Each request is now made when it's sent, from what the card knows then
- The automatic refresh drew every graph again at once, before any answer — on a year, the page frozen some 350 ms every few seconds. A refresh now only asks; each answer draws its own graphs again
- The window moved less than a column of pixels since the graphs were drawn whole (the real time on a long window): nothing drawn again — nothing would change by a pixel
- The statistics probe over: only the graphs of the entities it probed drawn again
- Tests (`yscale`): a year loaded again, 30 days of history kept — the blocks before them never sent once known; (`realtime`): a refresh — on a window in the past nothing drawn again, on a year at the present only its answers' graphs, on an hour past a column every graph


## [v1.2.70] - 2026-11-11

### Fixed — the statistics probe
- The probe judged the entities from the cache, once its request was answered, as if its answer were there. Home Assistant's settings of the card changed on another device (another range, other entities) and coming while it was under way, the card was shown again and its history loaded again: the cache emptied, the probe's answer dropped. Every entity then had no value in its last hour: the 5-minute statistics not valid for all — kept a day on the device, the history drawn instead (on 30 days: 265 000 values instead of 50 000, the page frozen twice as long). The probe now judges from Home Assistant's answer itself
- The CSV export, the history loaded again while it waited for what it lacked, read the cache emptied: it now asks again, from the cache as it then is
- Tests (`persistence`): the range changed on another device, Home Assistant's settings coming during the probe — its verdict the same

### Fixed — the automatic Y axis too wide
- The axis was rounded again from bounds already rounded, each time with a larger step: temperatures from -3 to 40.4 (a side's value) made -20 to 60 instead of -10 to 50, a power from 0 to 3 200 -1 000 to 4 000. The axis is now the tightest round one holding the values (its step 1, 2 or 5 × 10ⁿ, within the ticks the graph's height allows), given to Chart.js with its step — drawn as is
- Tests (`yscale`): -10 to 40 grown for 40.4 — -10 to 50; a year from -3 to 37.6, 42.4 in the zone on its right — -10 to 50; small values without float leftovers

### Changed — the window, the screen
- When an answer comes, the window moves or the real time goes on, the graphs on the screen (and a screen's height around) are drawn first, the others right after, one at a time when the page is free — after a gesture that moves the window, never during it: a drag no longer draws the 24 graphs at each move
- An attribute's history past the recorder's retention is no longer asked: where it begins is told by its entity's history
- Back on the page, the card taken back and the states changed meanwhile: one refresh instead of two
- Tests (`features`): 8 graphs on a 500 px screen — those near it drawn first, the last one right after without a scroll, never during a gesture; an attribute, history kept 2 days — nothing asked before; back on the page with a state changed — one refresh

### Changed — Tests (beta) ▸ Performance
- The browser in the report's first lines: the Home Assistant app (its version, the web view it runs in), Firefox, Edge, Opera, Samsung Internet, Chrome or Safari, and its version
- Each statistics probe's verdict told with what it found: when, its last hour's values, its intervals under 4 minutes, the shortest (and its last 24 hours, when asked) — or kept on this device since when
- The disk's sizes with Home Assistant's own unit (no "GB GB"); the memory waited for longer (Home Assistant sends it every few seconds)
- Tests (`cards`): the browser's line, the probe's findings
- Tests (`pen`): "an entry with no move" failing now and then in the full suite (never alone, before this version too): a record of the moves the graph processed shown when it fails


## [v1.2.69] - 2026-11-11

### Fixed — the card made again by Home Assistant
- Home Assistant makes the new card and gives it its states before it takes the one it replaces off the page. The card decided then, the one it replaces still shown: it took back none — a second card built beside it, its own cache — or one taken off the page earlier, older. It now decides once it's put on the page, the one it replaces off it by then: it takes that one back, and there's never a second card
- Loaded again from nothing (the performance test's load), the card took back the cache another card of the same name and YAML had left on the page: its window wasn't asked again. It now starts from nothing
- Tests (`features`): Home Assistant's order — the one replaced taken back, one card only; another card of the same YAML on the page, then this one loaded again — its window asked again

### Changed — the window moved, in fewer requests
- A part of phase 1 the same for several entities, larger than 200 periods (a month of hourly statistics…), once the window has moved: in 4 groups of entities — Home Assistant's workers all busy, a request each — instead of a request for each entity (dragged back a year: 20 requests instead of 140). A first load stays a request per entity
- Tests (`features`): 30 days, 8 entities — a request each at the first load, the month the window moved back in 4 requests of 2

### Changed — a click next to the plot area
- Under the legend and beside the Y axis' labels, a click, a tap or a hover goes to what's nearest by the one picking rule, a curve or a label — on the same pixel, the smaller target. A value drawn on the plot area's top edge (the axis' top) opened nothing: the legend took the click. The floating icons (the handle, the padlock, the chain, ×) are over everything, as before; a drag keeps its zones (a drop on a Y axis stays one)
- Tests (`pen`): at 06:20 the value tapped on the top edge — its tooltip, also 3 px above it; 4 px left of the plot area by the curve, the curve; far in the labels' column, the Y axis

### Changed — Tests (beta) ▸ Performance
- The report begins with what Home Assistant runs on (its version, its installation, its board, memory, disk, and its database: MariaDB, MySQL, SQLite or PostgreSQL, its version and size — MariaDB told from MySQL by its version, Home Assistant naming both alike —; its system health and hardware integration, an administrator's account) and this device (its model, system, processor, memory, graphics, screen)
- The graphs drawn again: the card's part split — the rows read from the cache, the points worked out, the rest
- Back on the page: the card taken back timed — its graphs moved, the first frame after it —, and every resize of the card; the measurement armed at once (the report's first lines written meanwhile)
- Tests (`cards`): the report's first lines and the card's part split (`mock-ha.js`: `system`, Home Assistant telling what it runs on); a return — the card taken back, its first frame
- Tests (`architecture`): a WebGL context of the card's own, to read the device's graphics, allowed — never a chart's


## [v1.2.68] - 2026-11-11

### Changed — a load lighter for the page and for Home Assistant
- Each answer drew every graph of the card again (up to half a second each on a year, the page frozen in a row of them). An answer now draws again only the graphs of the entities it brought something to, and answers coming close together (within twice what a drawing takes, 100 ms at least) are drawn once
- Phase 1 asked each entity on its own, even a short part: moving the window or a refresh sent as many small requests as entities. A short part (200 periods at most: a day, a side, the hours not compiled yet) the same for several entities is now asked in one request for them all; the large ones stay one per entity
- An entity's history was asked again and again before the recorder's retention (empty answers, ahead of the sides in the queue). Where it comes back empty or beginning well after the time asked, the card remembers it and never asks the history there again
- An arrowline drew every state of its history (33 000 on a year): it now keeps a state per column of pixels at most — the one in force at the column's middle, the one its arrow shows
- A card made again by Home Assistant (the app back from the background, the dashboard drawn again) built and drew all its graphs again, after waiting for its width. It now takes back the card it replaces as it was — its graphs already drawn, shown at once — and asks only what came since
- Tests (`features`): an answer for some entities draws only their graphs, two close together once; '<' — the side's hourly statistics in one request for the three entities; history kept 2 days — nothing asked before it; the card made again takes back the one it replaces, never one still on the page; (`cards`) the performance test's return to the page — the card taken back. (`arrowline`): a week of a value a minute, a block per column at most, each column's middle the value in force there

### Fixed
- Each refresh asked again today's statistics of every entity, though no new period had been compiled since (a row of 28 requests every few seconds in real time, looping during a load). They are now asked again only once a new period of theirs has been compiled
- A 24-hour window dragged: the history of a part asked next to one already loaded was taken for one starting late (its state at the start, the one in force before, not kept), and the hourly statistics were asked there for nothing
- A timeline: a short state followed by one lasting past midnight, less than 2 pixels of it before midnight, was merged into a *multiple* block up to midnight — the state in force, repeated at the start of each day in the cache, cut the state there while short ones were being merged. A state is now judged by its whole length, midnight or not
- The CSV export counted, and exported, a series without a value within the window when it had one earlier the same day (the days the window touches were looked at, not its time): an attribute that never changes, its section in the file without values, depending on the hour. Only the series with values within the window's time are now counted and exported
- A curve over more than a day: a point at each midnight that was never recorded — the state in force, repeated by Home Assistant at the start of each day's request, drawn as a value: in the tooltip, with the points shown, the line held flat until midnight then sloping. In smart mode, it cut a silence across midnight in two, and counted in the source's usual interval — not the rule shared with lowpass_dt (the intervals between the source's values). The CSV export of the history had a row there too. That state is now left out wherever the row before it gives the same: never drawn, exported or counted as a value
- The CSV export of the history began with the state in force at the window's start only when it had been recorded the same day: it is now looked for in the days before too, as far as they're loaded
- The export's count of a period of statistics: a period beginning within the window, as its file holds (one overlapping the window from before was counted, its file without it)
- Tests (`features`): the timeline of a week at 23:47; 3 days and 24 hours at 00:30 and 12:00, a value every 3 hours — no point nor exported row at midnight, the export beginning with the state at the window's start. (`attributes`): the export of attributes at 00:55 and 12:30 — the same series. (`smart`): a silence from 22:00 to 02:00 — one plateau, no point at midnight
- Unused code removed (`_windowRows`)
- Tests (`features`): a refresh with no new hour compiled — no hourly statistics asked; a part asked next to one already there — not starting late. The test page's card can be replaced by a card made again (`page.html`)


## [v1.2.67] - 2026-11-10

### Fixed — a curve not drawn where Home Assistant has its statistics
- A sensor whose 5-minute statistics aren't valid (a value every 20 minutes…), on a window of less than about 4 days past the recorder's retention: its history came back empty and nothing else was asked — a blank graph, or the part of the window before the retention's edge blank. Where the history comes back empty or starting late without phase 1, the hourly statistics are now asked there, as for the 5-minute statistics
- A window drawn from the statistics only (a column of an hour or more), the statistics beginning after its start (a state class given later, a change of unit): the history before them was never asked — blank there. It is now asked and drawn
- Tests (`yscale`): 5-minute statistics not valid, a 2-day window 20 days back and across the retention's edge — the hourly statistics drawn; 60 days, statistics for the last 20 only — the history before them drawn

### Fixed — the window moved while its requests were on their way
- A request asked for the window before (its side) but bringing some of the window shown was sent after every request of the new one: clicking '<' in a row on 3 months, the oldest month shown came after the month before it, off screen. A request is now put after the others only when it brings nothing to the window shown; one bringing some of it keeps its place — the arrows, a drag, a zoom, either way
- Phase 1's parts wholly outside the window shown (its sides, once the window has moved) are sent after phase 2: what is shown first
- The window showed as loaded while a request bringing some of it was still on its way (asked for the window before, for its side): it now shows as loading as long as one is
- Tests (`yscale`): 3 months, '<' clicked 3 times in a row; 6 months, the window dragged back — what brings some of the window shown sent first, never shown as loaded before it's whole

### Changed — Tests (beta) ▸ Performance: a real performance test; the Tests submenu in the card's menu
- The performance test measured three totals. It now reports, with this device's entities and its Home Assistant: the card as it is (its graphs and points, which statistics the probe found valid); its graphs drawn again, graph by graph (the card's work and Chart.js's apart); the window loaded again from nothing, each request on its line (its phase or the background, its source, the time it asks from the window's start, its entities and values, how long it waited in the queue and Home Assistant took) until the window is whole; the window moved ('<' and '>' three times each, a drag back), each until whole with the requests sent; the real time; the page's freezes for each. A button measures a return to the page after another app: Home Assistant's connection lost and back, each card taken off the page and made again, each of its steps (its width, its toolbar, its saved state, its graphs built, drawn) and the freezes, timed from the moment the page came back. Every card of the page reports to it, a card made again by Home Assistant too (`card-perf.js`)
- *Tests (beta) ▸* moved from a curve's menu to the card's options menu (▾), last, set apart
- Tests (`cards`): the performance test's report; a return to the page, the card made again meanwhile; the tests opened from the options menu

### Changed — tests
- `touch`: the curves tapped have values within the window whatever the time the tests run at (their constant state gave two points only, outside it, at some hours)

### Fixed — the mean of an angle: lowpass_dt's
- A column of pixels of an angle averaged its values unwrapped one after the other (wrong across a turn, at a jump of a curve going round more than a turn), and the average over a graph (`showStats`) the same. Every mean of an angle is now lowpass_dt's: each value counts, for as long as it lasted, by its difference to the mean the shortest way round; a column's min and max are the mean plus the largest differences each way
- Tests (`yscale`): a column holding 0°, 170°, 340° and 350° — its point 305°

### Changed — the CSV files' type
- The exported files are declared `text/csv` (`text/plain` before): HA Companion, which names a downloaded file by its type, gives them `.csv` instead of `.txt` (their name stays its own: the app doesn't take the card's)
- Tests (`attributes`): the file's type

## [v1.2.66] - 2026-11-10

### Changed — the automatic Y axis, an automatic gain
- The axis tightened in one jump as soon as what is shown filled less than half its height: a peak leaving the screen took the scale from 0.10 to 0.01 at once. It now works like an automatic gain with a look ahead: the values on each side of the window count too, the more as they are near its edge (a window on each side by default); it grows at once — a curve never goes out of it —, and grows in steps as a spike comes near, before it shows; while a drag or a pinch moves the time, it narrows one step at a time, a step at most each quarter of a window moved — a small pan to and fro keeps it —, at once to the tightest once the gesture ends. Its scale changes by steps, on round values: a jump that shows, never a slide
- `yScaleSteadiness`: what the axis holds fills at least 100 − `yScaleSteadiness` % of it, looking `yScaleSteadiness` / 50 windows on each side (0: what is shown, at every frame; 100: it only grows)
- An angle: only its points in the window count (with the nearest on each side) — outside it, unwrapped from the window, they are in other turns than a pan would show them in
- The axis no longer chosen by trying the gestures foreseen (a pan of a window, a zoom by 2): that code removed
- Tests (`yscale`, `yaxes`): a pan towards a spike — the axis grows in round steps before it shows, what is shown always in it —; away from it — a step down at most at once —; to and fro — the same axis

### Fixed — the min/max band stretched between points far apart
- The band went from one point to the next whatever their distance: a column with a min and a max far apart next to a long run of made-up statistics drew triangles and humps over weeks, changing with a small pan (a rain). The band of a point now covers only the time its values cover: it goes from one point to the next only where their times meet; a point alone is a bar over its time. A generic Chart.js option: a point's span, `xMin` / `xMax`
- A plateau of smart mode no longer has a band (the value held, before): nothing varies in a silence
- Tests (`features`, `yscale`): a band per run of points whose spans meet, a point alone a bar; a plateau without band, nothing stretched over it

### Fixed — the export of an attribute
- A curve of an attribute (a weather's wind bearing) counted its entity in the Export menu — not in the cache: "History (0)", greyed, though its curve was drawn —, and its file held its entity's state. The export now holds the values the curves show: an attribute's own values; with `exportAttributes`, an entity shown by its state with all its attributes, an attribute shown still its own values. An attribute has no statistics: never in their export
- Tests (`attributes`): a graph of attributes — its history counted, its file their values, with the attributes asked too

## [v1.2.65] - 2026-11-10

### Changed — the probe's last 24 hours
- The hourly statistics valid once 5 intervals there are each under 50 minutes (48 before) — a reading every hour still not: its hourly statistics are drawn anyway where its history isn't kept, and exported (see below)
- Tests (`yscale`): a value every 3 hours, its hourly statistics not valid

### Changed — hourly statistics not valid: the history first, the hourly ones where it isn't kept
- Hourly statistics not valid for an entity (the probe) were never used: past the history's retention, the curve came from the daily statistics, coarser than a column of pixels. They're now drawn where the history isn't kept — their periods made up held —, the history first wherever it is (as for an angle); the automatic Y axis follows. 5-minute statistics not valid are still never used: the history is kept as long
- Hourly statistics always exported, valid or not: Home Assistant has them; only the 5-minute ones not valid left out of the export
- Tests (`yscale`): a value every 3 hours, 30 days of history, 6 months: its history where kept, its hourly statistics before — no daily ones; its hourly statistics counted and exported

### Fixed — the min/max band along a plateau, without a block
- A plateau kept the min and max of the column before it: a peak just before a silence drew a block as high as it all along the silence (a car charging, then nothing). A plateau's band is now the value held — nothing varies in a silence —: the band never broken by a plateau, never widened along it
- Tests (`yscale`): a plateau's band the value held, the band still there around it

### Added — a new version: what the card worked out let go, "(new)" in the title
- What the card keeps on this device to spare working it out again — never a user's choice: the statistics probes' verdicts, the automatic Y axes, the entity selector's widths and shorter lines — is let go when the card's version changes (a rule, a font, a text may have changed what it would work out). The card keeps its version on this device; the first time a new one runs, its title reads "(new)" after its version (in the user's language)
- The user's choices kept on this device (the card's state, the gesture thresholds, the info panel) never let go
- Tests (`architecture`): every key kept on this device a constant in one of the two lists — the user's choices (`KEPT_KEYS`), what the card worked out (`DERIVED_KEYS`)

## [v1.2.64] - 2026-11-10

### Fixed — the statistics probe: how often a sensor speaks when it speaks
- A sensor silent when the page opened — the sun's irradiance at night, a pump stopped, a sensor publishing only its changes — had its hourly statistics refused for the session (a mean over its last 8 hours): the history drawn where it's kept, the daily statistics before — a seam. The probe now looks at the intervals between its values, never at its silences: its last hour — the 5-minute statistics valid, and the hourly ones, once 5 intervals there are each under 4 minutes; the hourly ones where the mean there is under 15 minutes —; else its last 24 hours — the hourly ones valid once 5 intervals there are each under 48 minutes. No sort, no list: counting stops at 5. Only the intervals between two numbers count (a restart's unavailable state tells nothing of the sensor)

### Changed — the source drawn: the coarsest a column holds
- Where several sources are loaded, the card draws the coarsest valid one whose period a column of pixels holds — the hourly statistics for six months, even where the history is loaded too: the same values, without working them out again from thousands —, a finer one only where it lacks (the last minutes, not compiled yet), a coarser one where nothing finer is kept. It drew the finest (the history first, however sparse). An angle is still drawn from its history first: its statistics are wrong

### Added — statistics made up, a value held
- Home Assistant compiles statistics for a period even when the sensor sent nothing: its last value carried, min = mean = max. A run of 5-minute or hourly statistics like that, at the same value, is now drawn as one value held until the run's end — a silence in smart mode, a plateau —, never a point each period

### Fixed — the min/max band along a plateau
- In smart mode, a plateau broke the min/max band (`showMinMax`): its points had no min and max — on a long window, a curve drawn from the history, silent now and then, had no band at all. A plateau keeps the band of the point it carries on

### Added — what the card worked out kept
- A card made again on the same page — Home Assistant drawing the dashboard again, coming back to it, the app back from the background — takes back what its cache held, asking only what came since (today's): the curves drawn at once, no probe. It started again from nothing: every request, every probe. A cache found by the card's name and its YAML — two cards never share one —, let go 10 minutes after its card left the page, unless taken back
- The page loaded again (the app's page dropped meanwhile): the probes' verdicts kept on this device for a day — no probe asked again —, and the automatic Y axes, by graph — its curves as they're drawn (scale, valueFactor, SI conversion, process, stateMap): a curve drawn otherwise gets its own —, the axes as they were (`card-storage.js` `keptProbes`, `keptYAxes`)
- Tests (`features`): the card made again on the same page, nothing of the window asked but today's; another card of the same name, other curves, a cache of its own; the card off the page more than 10 minutes, its window asked again; the page loaded again, no probe, the Y axis as it was — its own for a curve drawn 100 times larger

### Tests
- `architecture`: `option-defaults` reports every local fallback and points to the exact rule (CLAUDE.md, ARCHITECTURE.md rule 9): a business default moved to its place, a module's fallback the rule allows listed as an exception
- `yscale`: a real month of a Home Assistant's history (`dataset.cjs`, the mock's `states` — the data set private, never in the repository: on the machine running the tests only, the test skipped without it): each sensor's statistics told by the probe; statistics made up held, a plateau in smart mode; the band along a plateau; the hourly statistics drawn for six months where the history is loaded too; the probe's 24 hours

## [v1.2.63] - 2026-11-10

### Changed — the window loaded in phases
- What the window lacks is asked in phases, each answer drawn as it comes:
  0. once a session, the entities' statistics checked (see *Fixed* below);
  1. the coarse source, one request per entity: the most precise valid hourly, daily, weekly or monthly statistics giving the window 100 values at least — never finer than a column of pixels shows —, over the window and a window on each side (a month at most; in real time, the left side only). The automatic Y axis is worked out from it. No phase 1 for a window too short for 100 hourly values (some 4 days);
  2. only when a column of pixels lasts less than an hour: the fine source — the 5-minute statistics where a column lasts 5 minutes or more and they're valid, else the history — over the window, in blocks from the right, all the same size for a width: up to a day, the window in whole hours; up to 10 days, a day; beyond, a tenth of the window in whole days, a month at most. An entity without statistics always has phase 2, from its history; without phase 1, where the fine source comes back empty (past the recorder's retention), the hourly statistics there
- Fewer requests, every worker of Home Assistant busy: the probes in one request; phase 1 an entity a request (the heavy one: Home Assistant reads every hourly row for the daily, weekly and monthly statistics); phase 2 block by block, the entities of a source in 4 groups, a request each; the history after the statistics, the entities from the same time in one request; the background, the entities of a source together
- The requests in one queue — by phase, then phase 2's block, then the graphs' order —, sent at once, without delay, 4 in flight at most (Home Assistant's database workers): a fixed count, nothing measured; never a request sent again (no time-out, no retry: an answer always comes). The requests of a window no longer shown go after those of the window shown
- The background, once the window has come, one request at a time with its pause: first the history over the window of the angles drawn from statistics; then each side, the block nearest the window first, every entity alike — the fine source a window on each side, in its blocks, the coarse one up to four windows, in blocks ten times as large —, while the cache stays under 300 000 values
- Every source kept the same way, by the time it covers — the hourly statistics and coarser by whole days, the history and the 5-minute statistics by whole hours, a refresh asking only what came since —: what's lacking is what isn't covered, a refresh cutting each one's cover at the time it was asked; 10 minutes shown no longer ask the whole day. A curve drawn from the finest source over the time it covers, the coarser ones around it
- The history after the statistics (the last minutes) from where the finest statistics drawn stop when Home Assistant is late with them — no longer the whole day
- An entity's attributes shown as several curves asked together, one request for their entity's history with its attributes
- An answer for the time outside the window draws nothing again — a hover, a tooltip left as they are
- Measured on a mock of Home Assistant (4 workers, each request a fixed time plus its rows, every hourly row read for the daily, weekly and monthly statistics), 27 sensors, 10 days of history, a value a minute — the window complete: a day 1.2 s (1.2.59: 2.2 s), a week 3.1 s (6.0 s), 30 days 4.1 s (7.5 s), a year 7.6 s (21.5 s), 10 years 42 s (146 s); the first curve shown after 0.7 to 1.6 s up to a year (1.0 to 21.5 s), 6.3 s for 10 years (146 s)
- Removed: the very coarse statistics around the window, the third pass, the pace of 10 ms between requests, the regulator's measure of Home Assistant's answers, the share of an entity without statistics, the requests sent again
- Tests (`features`, `yscale`): the phases, their sources and their blocks; an entity without statistics block by block with the others; 4 requests in flight at most, without delay; the background after the window, its sides in blocks, never past 300 000 rows; the history after the statistics from where they stop; a refresh asking only what came since; the statistics deleted (a unit changed) giving the history there. The mock reads every hourly row for the daily, weekly and monthly statistics (`cost.read`), clones sensors (`clones`) and works out the statistics at once (`fastStats`); it no longer loses requests (`lose`)

### Fixed — only real data drawn
- Statistics of a period shorter than an entity's own made up values between its values — a value held, drawn as twelve the same, then a step. The entities' statistics are now checked at the start, once a session, by probing their history (kept), all of them in one request: their last hour — the 5-minute statistics valid where the mean time between values there (an hour divided by their count; none: infinite) is under 4 minutes, the hourly ones where it is under 15 minutes —; for the others (sparse, never a sensor flooding its history), their last 8 hours, in one request — the hourly ones valid where that mean is under 48 minutes. The daily, weekly and monthly statistics always valid. Statistics not valid never used: neither drawn nor exported, not counted in *Export ▸ Statistics ▸*
- Coarser statistics loaded for another window are no longer drawn: a curve is drawn from its own sources only
- Tests (`yscale`): the probe asked first, the 5-minute statistics used with a value a minute, never with a value every 10 minutes, those in the cache not drawn; a value every 2 hours: its last 8 hours probed, neither its 5-minute nor its hourly statistics drawn, counted or exported, the daily ones still

### Added
- `yScaleSteadinessLeft`: a synonym of `yScaleSteadiness`
- Tests (`yscale`): `yScaleSteadinessLeft` on the card

## [v1.2.61] - 2026-11-09

### Changed — what the cache lacks, in three passes
- What the cache lacks, in three passes, each once the one before has come: 1. over the window, the coarsest statistics coarser than its own source still giving it 100 values (the 5-minute ones for a day, the hourly ones for a week or a month, the daily ones for six months or a year, the monthly ones for ten years), else the next coarser one if it gives 10 (the 5-minute ones for a few hours), else none; and a window on each side, the coarsest giving it 3 values, for the automatic Y axis only — the fewest rows, the quickest to come; 2. over the window, its own source, for every entity — the history of an entity without statistics too, which no longer comes with the first pass, holding it back; 3. a window on each side, the coarse statistics. Without statistics, the automatic Y axis looks at the window alone at first, at its sides once the cache has them, filled in the background. Whatever there is, drawn: a day of the window that comes back empty, or whose values start well after its beginning (past the recorder's retention), gets the next coarser statistics; a day whose statistics all come back empty or starting late (deleted, or begun that day, after a change of unit) gets its history
- Ahead, while the graphs are looked at: the history of the entities without statistics a window on each side with the rest, in the background — it was asked at once after the window
- Measured on the same mock of Home Assistant (a Raspberry Pi 5 with MariaDB, answering 4 requests at a time): the window shown (80 % of its width) after 0.65 s for 6 months (1.2.60: 0.32 s, 1.2.59: 10.5 s), 0.89 s for a year (0.39 s, 20.5 s), 2.05 s for 30 days (0.37 s, 2.03 s), 1.35 s for a day (0.45 s, 1.95 s) — the first pass's hundred values an entity, more detailed, longer to come; the window complete 3 to 10 % later than 1.2.59, 3.0 s instead of 1.95 for a day (the history asked once the first pass has come); a pan back after looking at the graphs complete in 0.03 to 0.09 s
- Tests (`yscale`, `features`): the three passes for 3 hours, a day and a week, an entity without statistics in the second, the daily statistics first for six months or a year, the hourly ones for 30 days, the 5-minute ones in bold in *Export ▸ Statistics ▸* for a day; the window's sides in the background without statistics

### Changed — the requests to Home Assistant regulated
- One regulator for the page (`ha-requests.js`), every card's requests through it: the very coarse statistics all sent at once; the others in the order they're needed, one every 10 ms, up to 10 in flight at first, then as many as Home Assistant's answers show it takes without a flood (TCP Vegas, as Netflix's concurrency-limits does it: each answer's time against the quickest for its rows, one to three requests kept waiting at its database); the window's history no longer two parts at a time; the background only when nothing else is in flight
- A request lost — no answer in its time (what it should take, waiting included, twice; 15 s at least) or the connection lost — asked again once the connection is back, twice at most; the next pass and the background no longer wait for it for ever
- Tests (`yscale`, `features`): 6 months of history with Home Assistant answering 4 at a time (the parts from the right, paced, more than 4 in flight, never a flood), a request lost; a long window's parts all asked at once, from the right, paced, the curve growing back in time as Home Assistant answers them one at a time; the mock answers `workers` requests at a time and loses some when asked (`MOCK.lose`)

### Fixed — the min/max band's edges follow the curve
- The edges of the min/max band (`showMinMax`) were straight lines from one point to the next: they're drawn as the curve is — straight, in steps, or curves of the same interpolation (monotone, makima, Catmull-Rom, Steffen, B-spline) —, without a line of their own (`hecMinMaxBand`)
- Tests (`features`): the band's edges in each line mode and interpolation

## [v1.2.60] - 2026-11-09

### Added — the automatic Y axis: what is shown first, a steady scale second ([#274](https://github.com/Cook23/history-explorer-card/issues/274))
- The automatic Y axis of a line or bar graph shows the values in the time window, with the nearest one on each side — never those outside it: a spike earlier in the day no longer stretches the axis while it isn't shown
- It's kept while the values shown fit in it and fill enough of its height; when it has to change, the new one is chosen among the axes on round ticks to last through the moves most likely to come (a pan of one window either way, a zoom in or out by 2), the tightest of the best; while a drag or a pinch moves the time it only grows, tightened once the gesture ends
- `yScaleSteadiness` (`yScaleSteadinessRight` for the right axis), 0 to 100, 50 by default, on the card, in `entityOptions`, on a graph or on an entity: the values shown fill at least 100 − it % of the axis' height — 0: the axis follows exactly what is shown, at every move; 100: it only grows. A logarithmic axis counts it in decades; a `state_map`'s axis keeps its states' places
- A widening of the axis (`yrange`, a single value) never takes it across 0 when the values don't cross it: a sensor at 0 shown from 0, not from -1
- The values around the window it looks at come from the cache (`card-yscale.js`, `card-charts.js` `_autoYAxis`)
- Tests (`yscale`): the case of the issue, a small pan keeping the axis, a drag then its end, a sensor at 0, the option at the card's and a graph's level

### Changed — drawn at once, then refined; the cache filled ahead
- The window drawn from the coarsest source a column of pixels lasts at least: the history, the 5-minute, hourly, daily — and the weekly and monthly statistics too (a column of a week: ten years on 500 pixels)
- What the cache has is drawn at once, however coarse — the monthly, weekly, daily, hourly, 5-minute statistics —, a finer source replacing it as it comes, the history too: a day whose history hadn't come showed nothing. Where a day's history is loaded, it's drawn, however sparse next to the statistics
- Where the cache has nothing, two passes: first the coarsest statistics, a step coarser than the window's own source at least, that still give the window ten values or more (the hourly ones for a day drawn from the history, the 5-minute ones for a few hours, the weekly ones for six months, the monthly ones for a year or more) — the fewest rows, the quickest to come —, over the window and a window on each side; then the window's own source, for the window. Where no coarser source gives the window ten values (less than 50 minutes drawn from the history), or for a curve without statistics, the window's own source for the window first, then for a window on each side, both at once, as soon as the window has come. Whatever there is, drawn: a day of the window that comes back empty, or whose values start well after its beginning (past the recorder's retention), gets the next coarser statistics; a day whose statistics all come back empty or starting late (deleted, or begun that day, after a change of unit) gets its history
- While the graphs are looked at (a second after the last change or answer), the cache is filled further around the window, a step at a time: the window's own source a window on each side, then the coarse one two, then four windows on each side — one request at a time, only when nothing else is under way, a pause after each one of a second at least, twice what it took, 30 s at most; only while the cache holds fewer than 300 000 values, each source on its own: a chatty sensor's history isn't filled ahead, its statistics still are; an answer for days outside the window doesn't draw the graphs again (a hover, a tooltip left as they are)
- Past 500 000 values in the cache, the least useful are dropped until it's back under 300 000: the history of the days farthest from the window first, then their 5-minute statistics, the hourly and daily ones last — never the window nor a window on each side
- Measured against 1.2.59, on a mock of Home Assistant set from a real one (a Raspberry Pi 5 with MariaDB: 0.085 ms a row of statistics, 0.04 a row of history — a year of hourly statistics in 20 s), answering 4 requests at a time as its recorder does: the window shown (80 % of its width) after 0.37 s instead of 2 s for 30 days, 0.32 s instead of 10.4 for 6 months, 0.39 s instead of 20.5 for a year, 0.45 s instead of 1.9 for a day — as soon for a week —, the window complete as soon (within 3 %); a pan back after looking at the graphs complete in 0.02 to 0.08 s instead of 0.7 to 20 s. Answering one request at a time, the same but for a week: shown after 1.1 s instead of 0.7
- Tests (`yscale`, `features`): the monthly statistics first for a year, the weekly ones for ten years on a narrow card, a unit changed 3 days ago, the history drawn however sparse; the coarse statistics asked first, the cache filled ahead one request at a time, a chatty sensor, the purge; the tests of the requests asked count the window's own; the mock answers one request at a time when asked to (`MOCK.cost`), gives weekly and monthly statistics, and statistics for an entity's last days only (`MOCK.statsFrom`); `smart`'s silence test on the last 24 hours, whatever the time of day (it failed in the first hours of a day); `documented`'s `statistics.period: day` with the 5-minute statistics kept 10 days; `minigraph`'s `group_by` on the window's groups

### Fixed — the display no longer decides where the data comes from
- An entity with statistics shown as a timeline or an arrowline was always loaded from the history, as if it had none (since 1.2.25): it's loaded as any other, its statistics drawn first and the cache filled the same way; its CSV export counts its statistics too. The display is only the display
- An entity giving a curve its color was loaded from the history only: it's loaded as any other, from its statistics when it has some
- An angle (`circular`) was always drawn from its history, never from the statistics (blank past the history retention limit): it's loaded as any other curve, in two passes; Home Assistant averaging angles as plain numbers, its history is asked besides wherever the window is drawn from the statistics — over the window first of the background (one request at a time, the same pause after each one), from the right, drawn as it comes; then a window on each side, with the rest of the background
- Tests (`yscale`): a timeline, an arrowline, a color entity and an angle loaded from their statistics; the angle's history over the window, then beside it

### Changed — the CSV export from the cache
- An export takes what the card has already loaded over the window and asks Home Assistant only for the days it lacks (kept in the cache then); the history with its attributes, all of it. The cache keeps the statistics as Home Assistant gives them (state, mean, min, max, sum): the file the same either way
- *Export ▸ History*, *Statistics ▸* and each period say how many of the entities exported have data over the window, at least in part — from what the card has loaded and Home Assistant's recorder (the hourly, daily, weekly and monthly statistics from the same long-term ones; the 5-minute ones kept as long as the history); what isn't known yet asked quietly in the background —, a line greyed when none has
- In *Export ▸ Statistics ▸*, a period the cache holds over the whole window in bold, the one chosen last in italic (it was in bold)
- Tests (`features`, `settings`): an export from the cache asking nothing, one completing it, the counts and the greyed lines, bold and italic; *Export ▸ History* with its count

## [v1.2.59] - 2026-11-05

### Added — time ranges up to 10 years, from the daily statistics
- The range selector lists 2, 5 and 10 years; the magnifiers − and + step a year at a time up to 10 years (as they step a day at a time from 1 to 6 days); `defaultTimeRange` takes days, weeks, months and years up to 10 years — the shortest range at least that long (`24o`, `400d`: 2 years). The cache reaches back to the window's start, however long
- Where a column of pixels lasts a day or more, the card asks Home Assistant for its daily statistics (the hourly ones for the days not compiled yet) — the same rule as the hourly and 5-minute ones; the tooltip names them `Statistics 1 d`
- One list of the time ranges (`TIME_RANGES`) for the selector and the magnifiers

### Added — the statistics export's period, and the export of a graph
- *Export ▸ Statistics ▸* opens the periods: 5 min (the short-term statistics), hour, day, week, month (the long-term ones); the one chosen in bold next time, kept on this device whatever the persistence options; `csv.statisticsPeriod` its default (5minute, hour, day, week or month), a change of it in the YAML winning
- A graph's menu has *Export ▸* too — *History* and *Statistics ▸* — for its own entities

### Changed — the time labels always fit
- Whatever the range and the card's width, the time labels fit side by side along the axis: a step whose labels wouldn't gives way to the next longer one (`_fitTickStep`) — one rule for every range, instead of a step of 2 months for a year on a narrow card alone

### Fixed — smart line mode where statistics and history meet
- Two values of the history with statistics between them (a day of history next to days of statistics, the last minutes after the statistics) were taken for a silence: a plateau end holding the old value was put among the statistics — a vertical line, its lower point not shown. Statistics are never a silence now
- A curve ending with statistics was given an ongoing silence from a value of the history, sometimes days old
- A silence shorter than a column of pixels could draw a point back in time, or a sloping plateau

### Fixed — the Y axes' padlock kept
- The padlock closed — from it, its menu, or a gesture on a Y axis —, with its ranges, is kept on this device as a hidden curve is (`yAxisLock`, as the persistence options say), and when the graph is built again (it was lost then too)

### Fixed — menus
- A submenu opened from a menu's last line hid that line even with room beside it (*Export ▸ Statistics ▸*, *Global ▸*): the last line now stays readable beside its submenu, as the others; only without room is its submenu as wide as the menu
- A click on a line closes the submenu another line of its menu opened (a line with a submenu then opens its own)
- A switch is toggled by a click on the switch itself (or Enter on its line), not by one on its name

### Fixed — CSV export
- A value of 0 was written as an empty cell; a missing attribute as `undefined`; a cell holding the separator, a quote or a line break is quoted, its quotes doubled; the file name holds no `:`

### Fixed — `defaultTimeRange` in hours
- A number of hours took the range after the one that holds it (`36h`: 3 days); now the shortest range at least that long (`36h`: 2 days)

### Tests
- New suite `smart`: the smart line mode where the curve is drawn from statistics
- `menus`: every submenu of every menu at 1000 and 400 px, hiding no line's name with room; a click on a line closing another's submenu; a switch toggled by its switch only
- `persistence`: the padlock, kept with its ranges, after a reload and a rebuild, not without `enablePersistence`
- `features`: the time ranges up to 10 years, the daily statistics, `defaultTimeRange` in every unit; the time labels fitting along the axis at 360 and 1000 px; *Export ▸ Statistics ▸* and its period; a graph's export; a 0 and a quoted cell in the files

## [v1.2.58] - 2026-11-05

### Fixed — barSpacing set on a graph or on an entity had no effect
- `barSpacing` (mini-graph-card's `bar_spacing`) worked set on the card only: set on a graph (directly or under its `options:`) or on an entity, it was read but not kept with the graph's options nor with the entity's. It is now, at all three places
- Test (`documented`): the room between two bars, 10 px, set on the graph, under its `options:`, on an entity

### Changed — the browser's console
- The "Cache grown…" message, a debug trace, is no longer written
- A failed history request, a list of the recorded entities that couldn't be read (every entity offered instead), a failed CSV export: written as errors, named `history-explorer-card:`

### Changed — code cleanliness (nothing changes for the user)
- The options a YAML graph and a YAML entity keep are taken from the one list of the graph's options (`GRAPH_STORED_KEYS`), never copied one by one; every list of names is written once, named — a list of options in `history-options.js` (`ENTITY_OPTION_KEYS`, `CURVE_OPTION_KEYS`, `CARD_ENTITY_KEYS`, `PERSISTENCE_CATEGORIES`)
- Every business default written once, in `OPTION_DEFAULTS` (the card's sizes, tooltip, cursor, CSV, statistics, time ticks, automatic refresh, toolbar and selector places, an arrowline's full turn)
- The graphs' display order taken from one place (`graphsInDisplayOrder`) everywhere
- Long functions split where their parts read better on their own: the toolbar's date form (`_fitDateForm`), a chart's time axis (`_chartTimeAxis`), a new graph placed in the page (`_placeGraphElement`)
- Architecture test: two more rules — the same list written twice (`lists-once`), a list of options written outside `history-options.js` (`option-lists`)

### Tests
- New suite `documented`: options documented in README_Full and not tested until now — `legendVisible` on an entity, `showCurrentValues`, `lineColor` as a list, `stateTextMode`, `stateColors` and their order, `entityOptions` as a dictionary and as a list (patterns), `axisAddMarginMin` / `Max`, `labelAreaWidth`, the graphs' heights, `uimode: dark`, `uiLayout.invertZoom`, `filterEntities` / `excludeFilterEntities`, `defaultTimeOffset`, an angle without a unit, the tooltip's options, an arrowline's tooltip, `barSpacing` at its three places, the time range's units, `tooltip.size`, `defaultInfoPanel` (YAML and switch, the last one to speak, another device), `statistics.period: day`
- `mouse`: a pan released — every graph shows the same time, each Y axis fitted to the values now shown
- `panel`: the type chosen in the info panel isn't saved

## [v1.2.57] - 2026-11-05

### Added — showMissingState
- `showMissingState: true` (card): a curve of text states (`stateMap`) shows a gap where its state isn't in the list; `false` by default, the curve going over it — as `showUnavailable` for an unavailable or unknown state
- Test (`features`): both options false by default, the curve over the state without a value; true, a gap there, the value before held until it — each option for its own states

### Fixed — showUnavailable had no effect on a curve
- `showUnavailable: true` let an unavailable or unknown state through, but as a number it was none, and the curve went over it as without the option. It now shows a gap there: the value before held until it, nothing until the next value (`_withGaps`); a state a `stateMap` doesn't list has no value either (`STATE_NOT_LISTED`), a gap with `showMissingState`

### Fixed — an entity saved again in another order taken for a change
- A device loading the card took an entity of Home Assistant's (or of the YAML) for changed when its fields were only written in another order — the last one to speak heard where nobody spoke. Entries are compared by what they say: their fields in any order, an undefined one as absent, from another device without the fields kept on each device (`sameEntry`)

### Tests
- New suite `devices`: every change of what's shown — a curve split, grouped again by a drop or the chain, a type changed, a graph moved, a curve dropped onto a graph of another type, rows and curves reordered, an interpolation, a curve added or deleted, a graph removed, the time range, the magnifier's mode —, on a card of entities added from it and on a YAML card with `enableMultidevicePersistence`: the same after a reload, on a new device and on a device that last saw the card before the change; a device that only loads the card writes nothing new to Home Assistant
- `features`: `process`, `stateMap`, `valueFactor`, `netBars` — features documented and not tested until now
- `mouse`: a graph dragged by its ⠿ handle (above or below the target by its half), a linked block (nothing dropped inside it, moved as a whole), the drag's ghost and insertion marker, the page scrolled at the screen's edge during a drag, a YAML graph never joined by an entity added from the card

## [v1.2.56] - 2026-11-04

### Fixed — graphs grouped again on one device, split again by another one
- Entities added from the card, split then grouped again on one device (a drop onto their graph): another device, which last saw them split, loaded them split again, and wrote that back to Home Assistant — every device then showed them split. Loading, it took each entity's group from Home Assistant, but its place among the group's graphs (`graphIndex`) from its own storage: the entities of one graph looked like several graphs, that the load rebuilt apart, and that the repair of the 1.1.43 bug took for that bug's leftovers. An entity's place among the graphs of its group now follows its group, whichever source it comes from (`_resolveEntity`); the repair of the 1.1.43 bug runs on each saved list as it was read — this device's, Home Assistant's, this device's image of it —, never on their merge (`repairedGroupIds`)
- Test (`persistence`): 3 timelines split, grouped again by drags on one device; the other device, which saw them split, shows them grouped, Home Assistant too, and so does the first after a reload

### Fixed — a device that only loads the card no longer writes to Home Assistant
- A curve split, a curve whose type took it to a graph of its own, a graph moved: the new graph's place was saved halfway between its neighbours' (1.5); a device loading the card numbered the graphs again (1, 2, 3) and wrote them to Home Assistant, as if it had changed them. The graphs' places are now saved as a load numbers them (`renumberGraphs`)
- Test (`persistence`): a curve split, a curve made a timeline, a graph moved on one device; another device loading the card leaves Home Assistant as it was

## [v1.2.55] - 2026-11-04

### Added — a curve dropped onto a graph of another type
- An entity whose state is a number, dropped or pasted onto a graph of another display type, takes that graph's instead of being refused: a curve dropped onto a timeline becomes one of its rows, an arrowline's entity dropped onto a line graph becomes a curve — its own default display (`detectDefaultType`) when it fits that graph, else the graph's (a curve in its own default line mode). An entity whose state isn't a number still only goes onto a timeline (`typeInto`, used by `curveMoveRefusal` and `moveCurve`)
- Tests (`cards`): a row of states that aren't numbers refused on a graph of curves; a curve dropped onto a timeline, a row of it, saved as a timeline; an angle dropped from its arrowline onto a graph of curves, a curve in its own default line mode. Test (`graphmenu`): a cut curve's 📋 on a timeline too

### Added — a numeric timeline's states in their unit
- A timeline state that is a number is shown in its unit (`19.5 °C`), in its row and in its tooltip (`_stateText`)
- Test (`features`): a timeline of numbers, each state in its unit, in its row and its tooltip; a state that isn't a number as it is

### Fixed — the system's selection on a long press (Apple)
- On an Apple device, a long press on a graph (to show a curve's points) also selected the whole graph as an image — in the info panel at least. The canvas and its touch zones now refuse the system's selection and its menu (`user-select`, `-webkit-touch-callout`)
- Test (`touch`): the canvas and its touch zones

### Fixed — a timeline's first row under the icons
- The rows of a timeline or an arrowline filling the graph (3 rows and more by default) started right under the handle, the padlock and the close button, which covered the first row's label. They are now moved down by 5 px, the graph 5 px higher (`rowsTopRoom`); with fewer rows, there was room already and nothing changes
- Test (`features`): 3 rows, a timeline and an arrowline, moved down by 5 px; a single row, as it was

### Tests
- The mock of Home Assistant gives an empty string for a translation it doesn't have, as Home Assistant does — it gave the key itself, shown in the timelines' rows

## [v1.2.54] - 2026-11-02

### Changed — the reading time of a word: 400 ms by default
- `gestures: readingTimePerWord`: 400 ms by default (was 300): a tooltip or a message stays up 0.5 s plus 400 ms per word it holds
- Tests (`settings`, `mouse`): the default of 400 ms; a value entered in the menu, 500 ms
- Code: a gesture setting's default written once in Chart.js (`Chart.defaults.global.gestures`), no more again where it's read (`hecUi.readingTime`, `Chart.hecGestures`); `ARCHITECTURE.md` rule 9 — a business default in one place

### Fixed — a tooltip shown again, for good, back on the view
- A tooltip of curves chosen by a click, Home Assistant switched to another view then back to the card's: the next refresh of the data showed the tooltip again, and it never went away. Whatever ends the tooltip — its reading time over, the graph gone from the page, a menu opened — now ends the hover with it (`Chart.hecUi.endFloating`, the one end of a floating element); only a gesture opens a tooltip, a refresh only updates one shown. The check of 1.2.53 in `_hecShowTooltip` is gone, taken into `attachFloating`
- Test (`points`): the card taken out of the page, then a refresh: no tooltip; back in the page, then a refresh: none either, the hover ended; a click opens it again

### Fixed — a circular curve jumping back and forth over the edge of its turn
- A circular curve going round more than a turn in the window, put in a one-turn band, jumped a turn each time it crossed the band's edge — back and forth, dashed, for a wind swinging around that direction. It now goes on past the edge, up to a twentieth of a turn on either side, and comes back with no jump; it jumps only when it goes further: a turn and a tenth at most on the Y axis (`Chart.hecCircular.place`, `HYSTERESIS`). A Y range set by hand keeps each value within its turn, as before
- Test (`yaxes`): a wind swinging over the edge, then going further: one jump, a turn and a tenth at most

### Fixed — a hover started by the page scrolling
- A magnifier shrunk after the pen went away grew again when the page scrolled: the browser sends an entry (`pointerover` / `pointerenter`, typed `mouse`) when the page moves under a pointer still or gone, with no move. A hover now starts only on a sign that a pointer is there — a move, or a contact for a finger —, never on an entry alone (`Chart.hecUi.hover`); it still ends on a leaving, a cancel, or a pen still for 0.5 s
- The values over a graph: a text cut shown in full on a pointer's move (`pointermove`, a mouse's or a pen's), no longer on the mouse events' copies
- The entity selector: an entry previewed on a move over it or a contact — once per entry —, every pointer alike; no longer on an entry the list's scrolling brings under a pointer
- Tests (`pen`): an entry with no move — the magnifier stays small, a move makes it large; a graph — no hover dot, no hover; a finger on a magnifier — large while it presses, small once lifted; the entity selector — no preview on an entry alone, one on a move; a finger's contact previews its entry, its moves within it nothing more, another entry its own, the list left then the first again: previewed again
- Test (`values`): a name cut — an entry with no move, a mousemove alone, a finger's move: not shown; a pen's move: shown; the pen then still: closed

## [v1.2.53] - 2026-10-30

### Changed — a column's min / mean / max in the tooltip, when they differ
- A value of a column of pixels (statistics, or a history aggregated) showed its min / mean / max even when, rounded as shown, all three were the same (`1.33 / 1.33 / 1.33 kW`): only its mean then (`_tooltipValue`)
- Test (`features`): three values differing as shown, the same as shown, a single value

### Fixed — a tooltip left over another view
- A tooltip of curves chosen by a click stayed up over another view of Home Assistant until it faded: leaving the view closed it, but the next refresh of the data drew it again, hung on the page's body, the graph being no longer in the page. A graph no longer in the page shows no tooltip (`_hecShowTooltip`)
- Test (`points`): the card taken out of the page, then a refresh: no tooltip

### Added — the reading time of a word
- `gestures: readingTimePerWord` (ms, 100 to 1000, default 300), in *Global ▸* of the options menu as the other gesture settings, super-global as them: a tooltip or a message stays up 0.5 s plus this per word it holds (was 1 s plus 0.5 s per word) — Chart.js `Chart.defaults.global.gestures.readingWordMs`, `Chart.hecUi.readingTime`
- Tests (`settings`): the setting in the menu, its default, bounds and saving as the others; the reading time of a text
- Test (`mouse`): a tooltip left still stays 0.5 s plus 300 ms a word
- Tests (`pen`): a tap on a curve label aims at its name (`legendNamePt`): the label's middle could fall on its value, which opens the entity's dialog instead of hiding the curve — as it did with longer values

### Fixed — a pen's hover over a magnifier, back in range or moving again
- A magnifier grew only when a pointer entered it. A pen gone out of range (or held still) shrank it back after 1 s, but coming back over it sends moves and no new entry: it stayed small until the pen left and came back. Every hover over an element now goes through one rule, `Chart.hecUi.hover(el, start, end)`: started by its entry or any move over it, ended by its leaving, a cancel, or a pen still for 0.5 s (was 1 s) — a hovering pen is never still. Used by the magnifiers and the values over a graph; a graph's hover (`penHover`) already started again with the next move
- Tests (`pen`): Chrome 158's hover (moves as "pen", entering and leaving as "mouse", a mousemove after each move) — a magnifier and the tooltip; Firefox's (all as "mouse"); a magnifier and a graph's hover dot gone with the pen still, back when it moves again
- *Tests (beta) ▸ Pen events*: the time between two hover moves for each kind of event apart — `pointermove`, `pointerrawupdate`, `mousemove`; when they fall in two regimes (the pen moving, the pen nearly still — two gaussians standing apart: Ashman's D above 4), each one's count, share of the gaps, mean and standard deviation
- *Tests (beta) ▸ Pen events*: *Copy the stats* (the hover stats alone) and *Clear all, start again* (everything cleared, the log's clock back to 0) by the stats
- Tests (`cards`): the gaps of each kind of event; two regimes found and measured, a single one not split; the stats copied alone, everything cleared and the clock back to 0

### Added — the year in the margin
- On every graph showing its time labels, the year of the window's left end in the margin left of the plot, on the line of the time labels, in bold as the days; right-aligned against the plot, clear of the first time label; none where it doesn't fit (the Y labels inside the plot, a narrow card), nor when the axis' first label is that year already (a month axis starting on 1 January: the year twice side by side). Chart.js `ticks.hecLeftLabel` (plugin `hecLeftLabel`, `deps/Chart Custom.js.md`), the card giving the year
- Tests (`features`): the year (2025 for a window from December 2025 to January 2026) on a curves' graph and a timeline, bold, in the margin, on the time labels' line; a narrow card: none on the curves' graph, the timeline's kept; `showTimeLabels: false`: none; a month axis from 25 December 2025: 2026 on the axis, 2025 in the margin; from 1 January 2026: 2026 on the axis only

### Changed — the magnifiers centred
- Every magnifier's drawing 2 px lower and 1 px to the right in its box (the drawing in the top left of its 24 units): centred in the toolbar

### Changed — the tooltip menu sets the option that acts
- *Behavior ▸ Tooltip ▸* (a curve's, a graph's, the card's menu) sets, for each curve, only the option giving its mode where the card is: its room's (`largeChartTooltip` / `smallChartTooltip`) when set at any level — the curve's own then —, else its screen's (`largeScreenTooltip` / `smallScreenTooltip`); no longer both (`tooltipFieldOf`)
- Tests (`options`): no room's mode set: the screen's alone; a room's set on the graph: the curve's own room's, its screen's untouched; a tooltip mode chosen from the menu kept after a reload
- The info panel's comment on its tooltip: small by its room (`smallChartTooltip`)

## [v1.2.52] - 2026-10-29

### Added — the tooltip by the card's room
- Two more tooltip modes per curve, by the card's room: `largeChartTooltip` (a card 600 px wide or more) and `smallChartTooltip` (narrower, and the info panel), `large_chart_tooltip` / `small_chart_tooltip`, in a `tooltip:` block `largeChart` / `smallChart`. Set, the card's room's wins over the screen's — the more precise; no default: unset, the screen's applies. On the card, a graph, an entity or in `entityOptions`; kept on this device only (`tooltipFields`, `resolveTooltipOption`)
- *Behavior ▸ Tooltip ▸* (a curve's, a graph's, the card's menu) still one line: it sets both the mode of the card's room and the mode of the screen where the card is
- Tests (`options`): the room's winning over the screen's, on an entity and on a graph; the spellings; a narrow card on a large screen, with and without the room's set; the menu setting both

### Changed — the tooltip by the screen: the window's width
- `largeScreenTooltip` / `smallScreenTooltip` follow the window's width (small under 640 px: about a 600 px card alone across the screen, with Home Assistant's margins), no longer the card's: every card of a window alike, whatever its width. The info panel is small by its room (`smallChartTooltip`), its screen's as any card's. `tooltipBehavior` still sets the screen's defaults only
- The tooltip's size (`tooltip.size: auto`) still follows the card's width
- Tests (`values`, `yaxes`): a hover in a narrow card in a large window — its tooltip set `selected` (`smallChartTooltip`), as the test means

### Changed — the magnifiers' look
- The glass larger (its ring's outer radius 8.5, inner 6.5, of a 20-unit icon), its handle shorter; the symbol (↔ ↕ ⤢ − +) a little larger, just over the ring; the arrowheads smaller

### Changed — the documentation's images
- `tools/docs-images/`: the scripts rendering them (the built card against the tests' mocked Home Assistant, realistic entities and histories): `node tools/docs-images/render.cjs [scene…]`

### Added — *Tests (beta) ▸ Pen events*: what may tell a pen reported as a mouse
- Each pointer event's id, tilt (`tiltX`, `tiltY`, `altitudeAngle`) and contact size (`width × height`); a pointer leaving: the element it went to (`null`: it left the screen), and a check for that
- The device: what the browser says of its pointers (`pointer`, `any-pointer`, `hover`, `any-hover`), `maxTouchPoints`, `devicePixelRatio`, the user agent
- The time between two hover moves counted whatever type they're reported as (a pen's hover reported as a mouse by some browsers)
- Every pointer, mouse and touch event listened to (`pointerrawupdate`, the pointer capture, `mousemove`, `mouseover`, `mouseout`, `touchstart`…), each with the source it gives: `mozInputSource` (Firefox: 2 a pen), `sourceCapabilities.firesTouchEvents` (Chromium), a touch's `touchType` and force; checks for a hover sent as `mousemove`, a Firefox pen, a hover from a device that fires touch events

## [v1.2.51] - 2026-10-28

### Fixed — a pen gone out of hover range
- A pen moved away from the screen while above something its hover showed sends nothing (no `pointerleave`) on some tablets: what the hover showed stayed (a magnifier twice as large, the hover dot, the tooltip and its mode, the Y labels shown on a hover, a text shown in full). A pen hovers only while it sends moves: `Chart.hecUi.penHover` ends its hover 1 s after its last move — one rule, used by the gesture engine on a graph (`_hecHoverLeft`, the same end as a genuine `mouseout`), the values over a graph and the magnifiers
- *Tests (beta) ▸ Pen events*: the time between two moves of a pen hovering — mean, min, max, standard deviation, and how many reached 1 s
- Test (`pen`): the pen gone out of range without leaving: the tooltip, the hover dot and the tooltip mode end 1 s after its last move; (`features`) the magnifier back to its size

### Fixed — the range selector's name cut
- A range name filling the selector (« 4 Jours ») had its first character cut: its text was shifted 7 px to the left of where the browser centres it (`text-indent: -7px`). Removed: the name centred in the selector, as the browser sizes it

### Changed — the magnifiers
- Every magnifier (the toolbar's, the info panel's, its modes' menu) drawn in the theme's grey (`--secondary-text-color`), its symbol (↔ ↕ ⤢ − +) in the text's color, about half as large again, over the glass's ring, outlined in the toolbar's background (opaque: its color over the card's); all green while the zoom box is on, as before
- The symbol's stroke and its outline's a whole number of the screen's pixels (from `devicePixelRatio`): sharp
- Test (`mouse`): the magnifier grey while off

## [v1.2.50] - 2026-10-28

### Fixed — the magnifiers' zoom under a pen
- A magnifier under a pen above the screen wasn't shown twice as large on a tablet: the CSS hover rule (`@media (hover:hover)`) follows the device's primary pointer, a finger there. Now set by the pointer itself (`pointerenter` / `pointerleave`, the class `hec-big` — `wireToolbar`), for every pointer: a mouse, a pen above the screen, a finger while it presses
- Test (`features`): a pen above a magnifier, a finger pressing it: twice as large, back to its size once left

## [v1.2.49] - 2026-10-28

### Added — `defaultMagnifierMode`
- The magnifying glass's mode (what its box zooms: `x` the time, `y` the Y axis, `xy` both — the default) has its YAML default, handled as `defaultTimeRange`: applied where the options are read (`card-config`), kept or not as the time range is, the last one to speak winning (its YAML image `yaml_defaultMagnifierMode`, `_resolveZoomBox`); the info panel opens in it, *Default display* goes back to it. `ZOOM_BOX_MODES` moved to `history-options.js`
- Test (`persistence`): a change of `defaultMagnifierMode` in the YAML wins, then the next choice made on the card; nothing persisted, the YAML's at each opening

### Changed — the options' base names
- An option grouped in a block — `tooltip:`, `timeTicks:`, `uiColors:`… — has its block as its base name, every other spelling a synonym, converted where the options are read (`normalizeOptions`), the base name winning when both are written: `tooltip.size` (`tooltipSize`), `tooltip.showDuration` (`tooltipShowDuration`), `tooltip.showColorsLine` / `showColorsTimeline` (`showTooltipColorsLine` / `Timeline`), `timeTicks.density` (`timeTickDensity`); in camelCase, `uiColors.gridLines` / `cursorLine` (`gridlines` / `cursorline`). A curve's tooltip options join the `tooltip:` block, at every level (card, graph, entity, `entityOptions`): `tooltip.largeScreen`, `tooltip.smallScreen`, `tooltip.behavior` (`largeScreenTooltip`, `smallScreenTooltip`, `tooltipBehavior`, and their snake_case spellings). `enablePersistence` and `enableMultidevicePersistence` in camelCase (`enable_persistence`, `enable_multidevice_persistence`). Nothing to change in a configuration: every former spelling keeps working; nothing saved changes (the persistence keeps values, never these names)
- The theme's colors (`uimode`, `uiColors`) read with the other options (`applyTheme` reads them there)
- Test (`options`): each former spelling gives the same values as the base name, the base name winning when both are written; `tooltip.behavior`, `tooltip.largeScreen` on a graph, an entity, in `entityOptions`

### Changed — the toolbar's spacing
- The time buttons (`<`, the date, `>`) and the zoom controls (the magnifiers, the range selector) about as far apart as each other, as they're seen: the time buttons side by side, the date's padding narrower (12 and 13 px apart; 17 and 18 before); the magnifiers apart by margins, the range's text 2 px further left (9 to 10 px apart; 5 to 9 before) — the two blocks' total width unchanged within a pixel (`timeButtonsHtml`, `rangeControlsHtml`)
- `<` and `>` in bold
- The three magnifiers (the box's, − and +) 20 px wide (18 before), their symbols (↔ ↕ ⤢, − +) larger and bolder; under a mouse or a pen above the screen, a magnifier shown twice as large, over its neighbours, the toolbar unchanged — to see what is clicked (`rangeControlsHtml`, `magnifierSvg`)
- Test (`features`): each magnifier 20 px, 40 px under the mouse, the toolbar unchanged

## [v1.2.48] - 2026-10-28

### Changed — one tooltip layout, a curve's
- Bars, timelines and arrowlines show their tooltip as a curve's: its title where its first value comes from — the history, or the statistics and their period — and its time — a value's own, or the time a column of values, a bar or a state covers (its end's date only when it's another day), a state's duration after it with `tooltip.showDuration` —; then a line per value, its color box, its series' name (`tooltip.showLabel`) and its value — a curve's or a bar's in its unit, a timeline's state, an arrowline's value. Before, a timeline's tooltip had its row's name as its title and its state, its start and its end each on a line ("(for …)" untranslated), a bar's its time alone (`_chartTooltips`, `_tooltipTitle`, `_tooltipValue`: one for every type; a bar's samples carry the time they cover)
- `tooltip.size` for every tooltip (see below); `tooltip.showColorsLine` for every graph but timelines (arrowlines' and bar graphs' tooltips: color boxes as curves')
- Tests (`points`): a timeline's tooltip — the source and the time its state covers, then its name and its state; a bar's — the source and the time it covers

### Added — the tooltip's sizes
- `tooltip.size` acts on every tooltip — a curve's, a bar's, a timeline's, an arrowline's: `full` (the source and the time, then a line per value: its color box, its series' name, its value); `compact` (the time alone as its title; each series' name at its shortest — the legend's last shortened form, its shared prefix removed —, whether the legend is shortened or not); `slim` (no title, one value only — the one pointed at, whatever the tooltip mode —, on one line: its color box, its time and its value; the time without its date when the window is a single day or the time axis shows each day, a span over several days keeping its dates); `auto`, the default — by the card's width: `full` from 600 px, `compact` from 300 px and in the info panel, `slim` below, chosen again when the card's width crosses them (`tooltipSize`, `_chartTooltips`, `_tooltipTime`, `_tooltipDated`; Chart.js option `tooltips.hecFirstOnly`)
- A timeline's graph at least as high as its tooltip's size: 130 px in `full`, 115 in `compact`, 90 in `slim`
- Tests (`features`): `auto` at 1000, 450 and 280 px — full, compact (the time, the shortest name), slim (no title, the time without its date, one value only with `all`); a size set, the same at every width

### Added — tooltipBehavior
- `tooltipBehavior` (`tooltip_behavior`): changes the default of `largeScreenTooltip` and `smallScreenTooltip` — `selected`, `nearest`, `mixed` or `all`, on both screens; `auto`, the default, leaves theirs (`mixed`, `selected`). At every level, as they are (card, graph, entity, `entityOptions`): read with the options (`normalizeOptions`), the rest of the card knowing only `largeScreenTooltip` and `smallScreenTooltip`
- Test (`options`): absent and `auto` — `mixed` on a large screen; a mode on the card (synonym, any case); on a graph, an entity, in `entityOptions`; with `largeScreenTooltip` set

### Changed — the options' defaults in one place
- Every option's fixed default is in one table (`history-options.js` `OPTION_DEFAULTS`), applied by `card-config.js` alone where the options are read and resolved (`applyConfig`, `cardGraphDefaults`, `resolveOption`, `graphOption`), after the persistence's merge — no longer repeated where each option is used: the tooltip modes (`mixed`, `selected`), `showPoints` (`hover`), `dashMode`, `netBars`, `showLine`, `showGraph`, `fixedValue`, `stateAdaptiveColor`, `showIndicator`, `valueFactor`, a graph's `showGrid`, `showTimeLabels`, `stacked`, `logarithmic`, `ylock`, `labelsLeft`, `labelsRight`, `showIcon`, a bar graph's `interval`; the CSV export's (`csv.separator`, `timeFormat`, `statisticsPeriod`) read with the other options; the info panel's line width through its own defaults. An option whose absence the card handles by its own rules (`lineMode`, `circular`, `hour24`, a curve's color, `showName`) has none. The card's constructor no longer sets defaults of its own over them (47 of them, some different: `showUnavailable`, `showCurrentValues`, `refresh.automatic`…)
- ARCHITECTURE.md: rule 8 — an option's default applied where it's read
- Tests (`architecture`): `option-defaults` — outside card-config.js and history-options.js, no option of OPTION_DEFAULTS given a fixed value (`?? 'hover'`, `?? 1`…) nor compared with the boolean its default stands for (`!== false`), no value resolved by `resolveOption` / `graphOption` completed or compared so, no `pconfig` option given a fixed value; `option-defaults-once` — the card's constructor sets no option `applyConfig` sets (both fail on the code before this change)

### Fixed — the time axis over a change of daylight saving time
- A window over a day of 25 hours (the end of summer time) or 23 hours (its start), ticked every few hours, lost every midnight — the ticks an hour off the clock from that day on (11:00, 23:00 instead of 00:00, 12:00): no day shown on the time axis. The hours are now stepped by the clock, day by day — every midnight ticked, its day labelled (Chart.js time scale `generate`)
- Tests (`features`): 3 days over the change of time in October and in March (Paris) — every midnight a tick with its day, every tick on the clock's hours

### Changed — the zoom buttons
- The `-` and `+` buttons on each side of the time range selector are the magnifiers − and +; the three magnifiers of the same size, a little smaller than before (18 px, `magnifierSvg(mode, color, size)`), side by side; the range selector's text as far from the magnifier − as from its arrow (5 px further left: 15 px before, 10 px after it — now 12 and 12 for "3 Days")
- The three magnifiers as high as the toolbar's other buttons (30 px), aligned at their top
- Test (`features`): the toolbar narrowed down to 260 px — with the room the magnifiers leave, the date shortened only below 280 px

## [v1.2.47] - 2026-10-28

### Changed — bars, timelines and arrowlines: the tooltip as a curve's
- Bars, a timeline's and an arrowline's rows follow the tooltip modes as curves do (`largeScreenTooltip`, `smallScreenTooltip`: `selected`, `nearest`, `mixed`, `all`): a hover — or a click — opens the tooltip of the element pointed at (a bar, a segment: the picking rule on its box, the pointer clamped on it), a click puts its series or row in the tooltip mode, and with `all` each other series' or row's element at that time joins it (a timeline: the other rows' states then); away from every element, nothing opened nor moved. No hover dot on them: they're drawn already (Chart.js `_hecPointAt`, `_hecElementAtTime`, `_hecHoverElements`, `_hecTap`; a timeline's or arrowline's datasets get `hecTooltip`)

### Added — the magnifier's modes
- A long press on the magnifying glass — or a right click, a pen's button — opens the menu of its modes, each shown by its symbol: the time (↔), the Y axis (↕), both (⤢, the default — as before). The glass shows the mode's symbol (no longer a +). The elastic box is drawn and acts as the mode says: the time only — a band the plot area's height, the time zoomed, the Y axis left —; the Y axis only — a band its width —; both — the box as drawn. A mouse's drag mostly up or down (the box without the magnifier) follows the mode too. Kept as the time range is: on this device, across devices with the range's multi-device persistence (Chart.js option `zoomBoxAxes`; the card's `setZoomBoxMode`, the menu `ez_N`, `magnifierSvg`)
- The menus opened by one function (`_openMenuAt`: its close cancelled, filled, placed relative to its positioned parent, kept on its anchor, given the keyboard) — the type menu, the options menu, the magnifier's; a line can show an icon (`fillMenuItems`: `icon`, its name as its hover text)
- Tests (`mouse`): a long press on the magnifier — its menu, both marked, the box's mode left off; a right click, the time chosen — ↔ on it, a band drawn up to the plot area's top, the time zoomed, the Y axis as it was; the Y axis chosen — the Y axis zoomed, the time as it was. (`persistence`): the mode kept after a reload and on another device
- Tests (`points`): a timeline — `nearest`: a hover on a segment, its tooltip; `all`: the other row's state joins it; `selected`: a hover shows nothing, a click puts its row in the tooltip; bars — `nearest`: a hover on a bar, its tooltip (all fail with 1.2.46)

## [v1.2.46] - 2026-10-27

### Changed — the hover dot: the value nearest on the curve
- The hover dot, on the curve picked as before, goes on its value nearest the pointer on the curve: from the place of its line nearest the pointer, following the line as drawn (straight, in steps, a B-spline's arcs), the value at the least length either way — the first one met on either side —, no longer the value nearest as the crow flies (in X and Y): it stays on the stretch of line pointed at — on a stepped curve's plateau, the plateau's value, even where the next one is nearer in X and Y beyond the step (Chart.js `_hecNearestOnCurve`; the line's pieces as drawn shared with `_hecCurveAt`: `_hecDrawnPiece`). The tooltip's first point unchanged: the point pointed at, in X and Y
- Test (`points`): a stepped curve, on a plateau where the next value is nearer as the crow flies but further along the line — the dot on the plateau's value (fails with the value nearest in X and Y)

## [v1.2.45] - 2026-10-27

### Changed — the tooltip's side
- Beside its point, a tooltip opened by a hover stands behind the pointer's move: reaching a value moving rightward, on its left, and the other way round — decided when it shows a new point, kept while it stays on it; there when it fits, else on the other side, else above or below (as before, when neither side fits). Without a direction — a finger, no hover —, the rule of the plot's halves as before (Chart.js `_hecTooltipXAlign`, read by the tooltip's `determineAlignment`)
- The gesture engine gives the pointer's horizontal direction as a hover goes (`_hecPointerDirX`): the way it went between its last two hover positions — no hysteresis, which, wider than the gap between two points, would keep a stale direction there (one is kept inactive in the code); forgotten when the pointer leaves the graph, and for a finger

### Fixed — two thick curves close together
- Since 1.2.44, the picking rule took a line's half width (a point's radius) off its distance to the pointer — a distance its tie-break uses too: two thick curves a few pixels apart (5 px wide, 4 px apart) were seen halfway, none picked, even with the pointer exactly on one — no hover dot there. The size now only widens the margin the nearest must be within (the pointer's precision, plus a line's half width, a point's radius); the distances, and the tie-break, as before 1.2.44 (Chart.js `_hecPickNearest`: a candidate's `size`)
- Tests (`points`): a value reached moving rightward — the tooltip on its left, a move back while on it changing nothing; the next one reached moving leftward — on its right; a finger's tap — the rule of the plot's halves

## [v1.2.44] - 2026-10-27

### Fixed — a tooltip shows points, never a curve's path
- The tooltip's first value was the value of the curve nearest the pointer along its line, nearest the pointer however far: on the line between two values far apart, a tooltip opened on a value hundreds of pixels away. A tooltip shows points — real values, never the line between them: its first point is the point pointed at, by the picking rule on the points themselves (in X and Y, within the picking margin, none about halfway between two curves' points — Chart.js `_hecPointAt`), among the points of the curves that can show it; none: nothing opened nor moved, an open tooltip fading out after its reading time. The other curves' points: nearest that one's time, within the picking margin along the time axis (`_hecHoverElements`)
- What concerns a curve picks the curve (`_hecCurveAt`, unchanged): the click putting it in the tooltip mode, the long-press showing its points, the hover dot (then its point nearest the pointer, however far)
- The hover dot, a discreet guide to where the real values are: shown in the tooltip mode too — never on the tooltip's own point, drawn larger —, and by a click or a tap as by a hover (for a pointer without hover): a click on a curve's line far from its values shows the dot of its value nearest (Chart.js `_hecUpdateHoverDot`, `_hecTap`)
- The picking rule measures the distance to the object itself everywhere: a curve's line, its half width less; a point, its radius drawn less (as a label's or a bar's box)
- Tests (`points`): a click on a curve's line far from its values — the curve selected, no tooltip, the dot of its value nearest; a finger's tap there — the dot, no tooltip, then a tap on that value — its tooltip; a hover there — nothing; a tooltip on a value, then the pointer far from every value — kept there, then faded out; `all` — the other curve's value at the same time joins it, one a few minutes away doesn't. The tests clicking near a curve now click near one of its values

## [v1.2.43] - 2026-10-27

### Fixed — the tooltip shows what is pointed at
- The tooltip's value on the curve pointed at (*Nearest*, *Mixed*, *All*, and a click) was that curve's value nearest the pointer in time only: on a stepped curve, or a steep one, pointing at a value's plateau could show the next value. It is now the value nearest the pointer in X and Y, the curve itself still picked among the curves that can show the tooltip (Chart.js `_hecNearestPointOf`, `_hecCurveAt`'s `only`). The other curves of the tooltip keep their value nearest in time — nearest that value's time, and only where the curve is drawn within the picking margin along the time axis (`_hecCurveDrawnNearX`). The hover dot shows the value pointed at the same way
- Test (`points`): a stepped curve, a hover then a click on a value's plateau nearer the next value's time — the dot, then the tooltip, on the value pointed at

### Fixed — a circular value on the edge of its turn
- A circular curve (an angle) put in a turn of its Y axis (a range set by hand, the window spanning more than a turn): a value exactly on the turn's edge (140 for the turn 500–860) could be drawn at its end (860) instead of its start (500), when the axis' middle came out of a rounding a hair too high (`Chart.hecCircular.place`)
- Test (`yaxes`): that value at the turn's start, the middle exact or rounded off by its last digit either way

## [v1.2.42] - 2026-10-27

### Changed — the architecture: one rule, one place
- Values that wrap around (angles): one rule for the card and for Chart.js, `Chart.hecCircular` (Chart Custom.js.md §1) — `wrap` (a value in [0, period): the tooltip, the values over the graph, the Y axis' labels), `place` (continuous, around the window shown's mean, or in one turn; what is loaded around the window in the same turn), `jumps` (a jump across a turn's edge). The card places a circular entity's samples with it before grouping them by column; the plugin `hecCircularView` places them again around a Y range set by hand. Before, the rule was written twice (the card's `_unwrapCircular`, the plugin) and the wrap four times
- The values over the graph: a circular curve's hovered value given by Chart.js in [0, period) to the card's `format` — the card's values (a data-only part) know nothing of Chart.js
- The gesture payload no longer carries `yAxisLocked`: the card reads the lock with `hecYAxisLocked()` only
- The hover asks the gesture engine whether a contact is in progress (`_hecContactInProgress`) instead of reading its state
- The card's width read in one place (`cardWidth`): narrow, small screen, the toolbar's forms, the time labels, a menu's room
- The menus: a menu's curves by graph and one by one from one function (`_curvesByGraph`, `_menuCurves`); the Y axis locks of what a menu acts on, one function (`_yLocks`)
- The toolbar's markup written once, for the card and the info panel (`timeButtonsHtml`, `rangeControlsHtml`), its ranges and their labels from one table (`RANGES`) — the info panel's range selector centred as the card's
- The time window set in one place (`_setWindow`); the toolbar's '<' and '>' one function (`stepDay`); a range in hours or in minutes applied by one function (`_applyRange`)
- A curve's and a graph's menu opened by one function (`_openTypeMenu`); the floating icons' boxes placed by one function (Chart.js `_hecPlaceControlBox`)

### Removed — code left unused
- The menus' former entry points (`entityInterpolationClicked`, `entityLayoutClicked`, `entityTypeMenuClicked`), `todayReset`, the alias `buildEntityExclusionList`; exports used by no other file
- Comments naming functions that no longer exist or telling what the code used to do

## [v1.2.40] - 2026-10-26

### Added — the tooltip as the screen suits
- Each curve has a tooltip mode, for a large screen (`largeScreenTooltip`: a card 600 px wide or more) and for a small one (`smallScreenTooltip`: narrower, and the info panel): `selected` — the curves clicked, as before (the small screen's default); `nearest` — the value nearest the pointer on any curve, at a hover too, without a click; `mixed` — that value and the curves clicked (the large screen's default); `all` — that value and each other curve's nearest in time. On the card, a graph, an entity or in `entityOptions` (`large_screen_tooltip`, `small_screen_tooltip`), or from *Behavior ▸ Tooltip ▸* of a curve's, a graph's or the card's menu, the last one to speak winning; kept on this device only (`tooltipField`, `tooltipModeOf`, `applyTooltipModes`, `setCurvesTooltip`; Chart.js dataset option `hecTooltip`, `_hecTooltipCurvesAt`)
- Tests (`points`): the four modes, at a hover and at a click, and a drag that doesn't act on the tooltip; (`graphmenu`) the tooltip and the width set from the card's menu, a curve's and a graph's in turn — the last one to speak wins for each curve

### Added — the card's menu acts on every curve
- The options menu (▾) opens with *Display ▸*, *Appearance ▸* (its color aside), *Interpolation ▸* and *Behavior ▸* — the same submenus as a graph's menu, for every curve of the card at once — then *Export ▸*, *Card ▸*, *Global ▸*. The sections are one code for the three menus, for the curves each acts on (`_scopeOf`, `_sectionLines`, `_sectionItems`)

### Changed — *Layout* becomes *Behavior*
- A curve's and a graph's *Layout ▸* submenu is now *Behavior ▸*: *Tooltip ▸* and *Y axis locked* (a curve's: its graph's padlock; also in the info panel's menu), then *Separate*, *Merge back*, *Cut*, *Delete* as before (Chart.js `hecYAxisLocked()`)
- Every submenu of a cascade is filled from the start, at any depth: a submenu opening its own (*Behavior* and its *Tooltip*, *Card* and its confirmations) is as wide as it needs at once, its menu's lines readable beside it; a line of a menu closed meanwhile opens nothing

### Fixed — a drag showed the tooltip
- A drag (the time moved, the elastic box) updated the tooltip as a hover would. A contact in progress — a press the gesture engine hasn't yet resolved into a click, a drag, a pinch — no longer acts on the tooltip, whatever the mode; an open tooltip follows its curve as the curves move

### Fixed — a circular curve zoomed or its Y axis moved
- Zoomed in time, a circular curve (an angle) was placed by what was loaded around the window too: the Y axis spread over other turns, the curve seen squeezed at an edge. Its turn is now chosen on the window shown, from the value in force at its start to the first one after its end, and what is loaded around it put in that same turn (`_unwrapCircular`)
- The Y axis moved by hand (a drag of its labels, a pinch, the padlock), the curve stayed in its turn and jumped across the graph. The turn shown is now that of the range: the curve moved by whole turns to sit around its middle — or, going round more than a turn in the window, each value put in the turn around it, its jumps dashed (Chart.js dataset option `circularPeriod`, plugin `hecCircularView`)
- Tests (`yaxes`): a wind going round more than a turn, zoomed where it crosses 0, its Y axis moved a turn up, released

### Fixed — the min/max band of a hidden curve
- A curve hidden from its legend label left its min/max band (`showMinMax`) drawn. It's hidden with its curve (plugin `hecMinMaxBand`)
- Test (`features`)

## [v1.2.39] - 2026-10-22

### Fixed — a submenu left behind when its menu scrolls
- A menu scrolled (the entity selector's list, a long list of attributes), its submenu stayed where it opened, away from its line. It follows its line now, the ones over it in turn, at any depth of the cascade: its part past its menu's top is masked, and it closes — with the ones over it — once its own first line is wholly out of its menu, by the top or by the bottom (a submenu opened from a menu's first or last line isn't closed by the least scroll)
- Test (`menus`): the selector's list scrolled, an attribute submenu open follows its entity's line, then closes once its first line is wholly out of the list

### Fixed — a menu left behind when the page scrolls
- A menu opened from a curve's label or a graph's ⠿ zone stayed where it opened when the page scrolled under a sticky toolbar (the menus are the toolbar's), and went on over the page's header otherwise. Every menu now follows what it was opened from — a label, a field, a button —, its submenus with it, whatever scrolls (the page, a dialog, in any shadow tree: watched each frame while the menu is open). What goes past the part of the page that shows — the screen, minus a sticky toolbar or the page's header — is masked, at the top and at the bottom; the menu closes once its own first line is wholly past it. Same code for every menu and submenu (`followAnchor`, `_zoneOf`, `_firstLineOut`)
- Tests (`menus`): the page scrolled, with and without a sticky toolbar: a curve's menu follows its label; its first line partly under the screen's top or the toolbar: masked there, still open; wholly: closed; past the screen's bottom: masked, still open

## [v1.2.38] - 2026-10-21

### Changed — the color picker in the middle of the screen
- *Color* in *Appearance ▸* marked ▸, as every line opening something — here, the browser's picker
- The browser's picker opened under its field (Chrome, Edge, Safari) opens in the middle of the screen: its invisible field placed there, half a picker up and left. It opened under the *Color* line; Firefox on Windows opens the system's own, placed by Windows (`_pickCurveColor`, `PICKER_SIZE`)

### Fixed — a switch moving late
- A choice made in a menu was shown once made: *Points* (its dots changed in place) moved its switch at once, *Extremes* (its graph built again) only after the graph — a delay. Every choice is now shown at once — its switch moved, or its line in bold —, then made once that's on screen; the half second before the menu closes counts from when it's made (`_choiceMade`)

### Fixed — the menu closing at once after a switch of Appearance
- A click on a line of *Appearance ▸* (*Points*, *Extremes*, a list's value) put the focus on it; the submenu, rebuilt to show the new state, took that line away with the focus, and the menu, seeing the focus gone, closed some 0.15 s later — not the half second. The focus is kept in the submenu (`fillMenuItems`)
- Tests (`menus`, new): every choice of every menu — a curve's, a graph's, the options menu, the info panel's — clicked with the mouse: one that changes what its menu shows leaves it open 0.4 s later, closed 1.3 s later; *Color* and *Separate* close it at once

### Changed — the menus: one model, a cascade at any depth
- Every menu and submenu — the type menu of an entity or a graph, the info panel's, the options menu, the selector's attributes — is a list of lines written by one function from what is true now (`fillMenuItems`): when it opens, when a submenu opens, after a choice. They were written once in the page, each submenu updated by a function of its own (the display types' bold, the interpolation's, the padlock's switch) — except the appearance submenu and the selector's, rebuilt: two ways, two behaviours (above). One function opens a submenu, closes them, refreshes a menu after a choice and listens to the keyboard and the focus, for every menu (`_menuOf`, `_fillMenu`, `_openSubmenu`, `_menuChosen`, `_listenMenu`, `whenFocusLeaves`)
- Submenus open in a cascade, at any depth, by one function (`openInCascade`, `closeCascade`, `cascadeBox`): each over the one it comes from, right-aligned, level with its line — narrower, so the start of the lines under it still shows and another can be picked, unless opened from the last line —, ← or Escape closing it. A box is fitted to its submenus when it opens at every depth: they're filled one level ahead (`_fillBox`)
- *Appearance ▸*'s *Fill ▸*, *Width ▸* and *Line style ▸*: each list in a submenu over *Appearance* (they replaced its lines)
- The selector's sub-attributes: an attribute holding others (`Forecast ▸`) opens them in a submenu over the attributes, at any depth (they replaced the attributes, the level before back with ← or Escape)
- *Card ▸*'s *Default graphs ▸*, *Default display ▸*: marked ▸ — they open their confirmation, in a submenu over *Card ▸*, as before
- The CSV exports' lines named `eo_N_csv`, `eo_N_stats` — `eh_N` was also the toolbar's date

### Fixed — the color picker at the page's top left the first time
- The picker's field, created on the first use, was asked to open its picker before it had a place on the page: Chrome opened it at the page's top left. It's opened once laid out, at the next frame — the calendar's too (`openNativePicker`)

### Fixed — the range's name shortened with room for it
- The toolbar shortened the date and the range's name together as soon as the long date and the whole range didn't fit side by side — the range cut (`1 Jou`) though the short date left it room. They're shortened one after the other: the date first, the range's name only once the short date and the whole range still don't fit (back to a longer form only once it clearly fits, as before) (`resizeSelector`)
- Test (`features`): a French card narrowed from 700 to 300 px — the short date with the whole range in between, the range shortened last

## [v1.2.37] - 2026-10-21

### New — the Appearance submenu
- The type menu's *Appearance ▸*, after *Display ▸*: *Color* (the browser's own color picker, the curve's color preselected — a bar's too), *Points* and *Extremes* (switches: `showPoints`, `showMinMax` everywhere or none), *Fill ▸* (*None*, *Solid*, *Fade*), *Width ▸* (1 to 5 px), *Line style ▸* (*Solid*, *Dots*, *Short dashes*, *Long dashes*, *Dash-dot*) — each list opened in the submenu itself, as an attribute's sub-attributes in the selector (← or Escape: back), the value in use in bold. A choice is applied at once — the graph built again in its place — and saved with the entity as its option (`color`, `fill`, `width`, `dashMode`, `showMinMax`), as the interpolation; the graph's menu has it too, its color aside, for all its curves. Not for a timeline's or an arrowline's row (`_fillAppearance`, `setCurvesLook`, `openNativePicker`)
- *Show the points* / *Hide the points* left *Layout ▸* for the *Points* switch
- `dashMode: solid`: a solid line, as no `dashMode`
- The info panel opened from a curve of the card — a click on its value, *Info* in its menu — shows it as it looks there: its type, its line mode, its interpolation, its color, its fill, its line's width and style, its points and its extremes (`keepInfoLook`, `takeInfoLook`); opened from anywhere else, as before. Its *Type* menu has *Appearance ▸* too

### Changed — switches, and the menus showing a choice before they close
- A choice on or off is a switch, in Home Assistant's shape — a thin track, a larger knob over it —, green and on the right when on, red and on the left when off: *Points*, *Extremes*, *Y axis locked* (it was *Lock the Y axis* / *Unlock the Y axis*), and in the options menu's *Global ▸* the info panel's, named *Enhanced native history* (it was *Enable* / *Disable history info panel*), without the confirmation it asked for — a second click undoes it (`switchLineHtml`, `setSwitch`)
- A choice that changes what its menu shows — a display type, an interpolation, a look, a switch — is applied at once, the menu updated (the new type in bold, the switch moved) and kept open 0.5 s, then closed; another choice meanwhile is applied too, and the delay starts again (`_typeMenuChosen`, `_closeMenuSoon`, `MENU_CLOSE_DELAY_MS`). An action whose result is elsewhere — *Separate*, *Merge back*, *Cut*, *Delete*, *Info*, a test, *Color*, a type for an entity being added — closes it at once, as before

### Fixed — the type menu's title in a red dashed box in the info panel
- The type menu told where it was opened from by whether it was given a position: the info panel's, opened under its *Type* link without one, was taken for an entity added again from the selector — its title in a red dashed box. The caller now says it (`showEntityTypeMenu`'s `from`: `add`, `duplicate`, `label`, `panel`)

### Changed — code
- The calendar's input and the color picker's: one function (`openNativePicker`); the selector's submenus and the appearance submenu filled by one (`fillMenuItems`); a graph built again in its place by one (`_rebuildInPlace`)

## [v1.2.35] - 2026-10-21

### Changed — the elastic box leaves a way it would hardly zoom
- A box covering 90 % or more of the curves' area one way leaves that axis as it is — a pinch's dead band (`pinchDeadBand`, 10 %), at the other end: a pinch too small does nothing, a box nearly the curves' size neither, it would hardly zoom. A box the curves' whole height zooms the time only, the padlock left open (it zoomed the Y axis a few hundredths and closed the padlock); the curves' whole width, the Y axis only (`_hecEndDrag`, `zoomBox`)
- Test (`mouse`): a box the plot area's whole height: the time zoomed, the Y axis as it was, the padlock open

## [v1.2.33] - 2026-10-21

### New — the elastic box
- With a mouse, a drag on a graph's plot area mostly vertical as it starts (past the pointer's precision) draws an elastic box, growing with the pointer; mostly horizontal, it pans the time as ever. Released, the time zooms to the box — the round duration covering it, centred on its middle (`zoomToSelection`) — and every value Y axis of the graph to its values, the padlock closed (`_hecZoomYTo`), as a pinch's Y zoom. A box within the precision one way leaves that axis as it is (a tall, narrow box: the Y axis only); Escape during it, or a box within the precision both ways, applies nothing (`zoomBox`, Chart.js; `zoombox`, `dragend`'s `zoomBox`)
- The magnifier is the elastic box's mode: on by a click on it, or by a mouse's drag mostly vertical (a finger's or a pen's vertical move stays the page's scroll); green while on, in the text's color while off (it was shown in inverse video). On, any drag on a graph's plot area draws the box — a finger's too: the canvas then takes every finger's move (`touch-action: none`), and a touch there reaches nothing around the card (Home Assistant's bottom sheet on a phone: the entity dialog) — as the padlock's zone, by the same function (`hecKeepTouches`). Off by a click on it again, at the end of a gesture on a graph (the box's, a pinch, or any other — which then goes on as usual), by a press outside the graphs, or Escape — as the cut mode, by the same function (`startZoomMode`, `endZoomMode`, `listenOutsideGraphs`). It drew a band the plot's height, the time only; a selection turned the magnifier on when it was off (`toggleZoom` in `zoomToSelection`)
- Tests (`mouse`, `touch`, `panel`): the magnifier on, a drag on the curves in the entity dialog never reaching its bottom sheet; the magnifier green while on, off by a click on it again, a press outside the graphs, Escape; on, a click on a legend label ends it and shows/hides its curve; the box drawn, the magnifier lit up meanwhile, the time and the Y axis zoomed, the magnifier off; a drag mostly horizontal pans, no box; a tall, narrow box: the Y axis only; Escape: nothing; a pen's drag mostly vertical: no box; the magnifier with a finger

### Fixed — a drag on a floating icon over the Y labels inside the plot
- On a card where the Y labels are inside the plot (narrow, `look: mini`), a drag on the handle over them moved the Y axis instead of the graph: the floating icons — drawn over everything — now take a drag first, as they take a click (`handleSwipe`, `lockAndHandle` before `yAxisPan` in `HEC_DRAG_HANDLERS`); the elastic box only from the plot itself, never from an object
- Test (`mouse`): a narrow card, a legend hidden, a vertical drag on the handle over the plot moves its graph — no box, the Y axis as it was

### Fixed — the Y axis locked: its first and last labels gone
- The padlock closed, the Y axis' first and last labels were always removed — meant for a range moved by hand, whose ends fall anywhere (`12.37`). They are now removed only when off the grid: the range shown when the padlock closes keeps them (`removeEdgeTicks`, `deps/Chart.js`)
- Test (`mouse`): the Y axis locked at the range shown, its first and last labels kept

## [v1.2.32] - 2026-10-21

### Changed — the padlock open in green or closed in red, the handle not greyed, a smaller ×
- The padlock: closed and red (`--error-color`) while the Y axis is locked, open and green (`--success-color`) while its range follows the curves — Home Assistant's theme colors (Material Design's lock and lock-open, the same body: the same bounds, the same place). It was the closed padlock, faded to 30 % while unlocked: it looked like a control that was off (`_hecUpdateYAxisState`, `LOCK_PATHS`)
- The handle's six dots in the text's color — they were faded, in the secondary text's color
- The close button's ×: 8×8 px instead of 10×11, stroke 1.5 — the same weight as the other symbols; its box unchanged (16×17 px, as the others')

### Changed — the legend's dots ringed, filled as their curve
- A legend label's dot: 0.9 × the label's font size across, as tall as its capitals, centred on their middle (0.7 before, on the font size's middle), ringed 2 px in its curve's color (a curve's default width), filled as the curve is — with `showMinMax`, its band's color (its line's at 30 %); else with `fill`, its fill (15 %: `fill: true`, `fill: fade`); empty otherwise. It was a disc of the curve's color (`getBoxWidth`, `drawLegendBox`, `Chart.hecLegendFill`)

### Changed — a timeline's and an arrowline's rows from their top
- A timeline or an arrowline kept 24 px above its rows for its handle on a card wider than 300 px. Its rows start at its top; the handle is over the first row's label, in its half see-through box, as the floating icons everywhere (`_controlsRoom` removed)

### Changed — the cut mode's buttons on the controls' line
- The buttons shown over the lock+handle zone in the cut mode (↓ 📋 ↑, `handleButtons`) kept the geometry of the 24 px boxes (28 px high, picked from 4 to 24 px): on the zone's box now, as the icons they replace (`CTRL_TOP`, `CTRL_H`)

### Changed — code review
- `card-history.js`: the statistics, the 5-minute statistics and the history after them asked by one function (`_askRows`, `_askedFor`); a day's start written by one (`dayAfter`)
- `history-csv-exporter.js`: the history and the statistics exports share a base class (the entities, the spinner, the file saved, a failure)
- `card-datasets.js`, `card-values.js`: times in ms by `msOf`, as elsewhere
- A fading fill (`fill: fade`) given its fill color (15 %) by the card, as `fill: true`: the legend's dot takes it — no transparency of its own in `chart-hec.js`
- `chart-hec.js`: comments with the controls' old sizes, the gestures' old thresholds and a person's name rewritten — what the code does and why
- Tests: a timeline's row label clicked near its right end, clear of the handle (`tlPt`)

## [v1.2.31] - 2026-10-20

### Changed — the history only after the 5-minute statistics
- The card took the last two hours from the history whatever the source drawn — Home Assistant compiles an hour's statistics once it has ended —, and so loaded the whole day's history of every curve (today's, and yesterday's until 2:00), again at each automatic refresh. The 5-minute statistics are compiled every 5 minutes: the hour the hourly statistics don't cover yet now comes from them (asked for the day it falls on), and only the minutes after them from the history — one request from 20 minutes ago (`STATS_LAG`: 10 minutes for Home Assistant being slow) to now. A recent day whose 5-minute statistics stop earlier (Home Assistant late, or none for an entity) is still loaded from the history. Where the graph is drawn from the history (a column of pixels shorter than 5 minutes), nothing changes (`_askMissing`, `_lacksStatistics`, `_statisticsStopEarly`, the cache's `tail` layer)
- The refresh asks again what was asked before its day ended in every layer — the history, the tail, the statistics —, each kept and drawn until its answer replaces it (`askedAt`, `stale` by layer): today's statistics follow the day, yesterday's last hour is completed after midnight. A curve's history of a recent day left from a shorter window, once out of date, is dropped instead of asked again
- Tests (`features`): the history only after the 5-minute statistics, the 5-minute ones for the day the hourly ones don't cover yet (6 months, 30 days, statistics forced); a refresh in the statistics asks the last minutes and today's statistics, never the day's history, the curve up to now; Home Assistant 3 hours late: that day's history asked

### Fixed — bars of several entities stacked
- A bar graph's bars, `stacked` not set, were stacked in one column instead of side by side: each bar had its Y axis as its stack, and Chart.js stacks the bars of a stack whenever `stacked` isn't set. Since 1.2.4. They are now side by side unless `stacked: true` (each axis' bars in their own column)
- Test (`minigraph`): two entities' bars side by side; with `stacked: true`, in one column

### Fixed — the times over a graph on the 12-hour clock
- The times of the statistics and of the value hovered over a graph followed moment's own locale: `hour24`, and Home Assistant's own clock setting, did nothing to them. They are now written as the time axis writes them (`styleTimeTicks`)
- Test (`minigraph`): `hour24: true` — 24 hours; `false` — AM/PM

### Fixed — fill: fade with thresholds along the time
- A curve whose thresholds color it along the time (`colorSteps`: thresholds on another entity, on states, or `hard` on its values) with `fill: fade` (`look: mini`'s) wasn't drawn, nor the graph's other curves: its fill's gradient was given a gradient as a color (`hecColorSteps`). With `fill: fade`, its own fading fill is now kept, its line colored as before
- Test (`minigraph`): `color_thresholds` with `hard` under `look: mini`, the curves drawn, no error

### Changed — the legend's dots, the controls' boxes: smaller, the curves keeping the room
- A legend label's dot: a filled disc of its curve's color, 0.7 × the label's font size across (8 px for 12 px) — it was 1.4 × the font size, ringed by a line as thick as the curve's (5 px under `look: mini`): some 22 px. The room around each label 6 px instead of 10: a legend's lines lower, the labels more often on one line (Chart.js `getBoxWidth`, the legend's `drawLegendBox`; the card's `legend.labels.padding`)
- The handle, the padlock and the close button smaller: each symbol drawn as it is seen — the padlock cut to its own bounds (10×12 px, 2 px from its box's top and 3 px from its bottom — its body heavier than its shackle —, its corners within its round box; 12×16 px seen of an 18 px icon before), the handle six dots (6×11 px; the `⠿` character placed by its font before), the × two strokes (10×11 px; a 16 px character before) — each in a box 17 px high, 2 to 3 px larger than it above and below (24 px before, 4 to 8 px around the symbols), round ones 16×17 px, the lock+handle box 27×17 px; the close button's on the same line, from 3 to 20 px; the chain icon's as large (its chain 10×10 px; a 24 px box before), between the two linked graphs, right above the lower one's top edge — laid over what is there, taking no room, as the others (`_hecControlSymbolsAt`, `CTRL_*`). The legend's first line keeps room for the box as it is (`_hecLockAndHandleRect`)
- The floating icons' boxes at the top — the lock+handle zone's, the close button's — half the larger precision (mouse or finger: 6 px by default) from the card's edge, the whole of their targets on the card: 0 and 1 px from it before. The padlock alone in its box (one graph, no handle) there too, as the handle alone — it was 16 px from the edge, where the handle would be: the room beside it left to the Y labels (outside: the top one no longer under it without a legend; inside, under `look: mini`: the top one beside it) and to the legend's first line (10 px more) (`_hecLockAndHandleRect`, `_hecCloseButtonRect`)
- A bar graph's interval selector centred on the controls' line too (it was on the old one, 16 px down: on a card of 230 px, over the legend's second line by 2 px)
- Tests (`features`, `values`): the boxes' sizes and places, the chain icon's; the legend's shortening now from about 280 px (300 px before); a click on a legend label's name, its value now nearer its middle

### New — mini-graph-card's values: the first entity's, their color, extrema and average
- `showStateFor` and `showStatsFor` (a graph or the card): `all` — the default —, or `first`: a graph's or the card's `showState`, `showStats` for its first curve only, the others' set on them (on the entity, in `entityOptions`: mini-graph-card's `show_state`) — as mini-graph-card shows its first entity's value and extrema (`showValues`)
- `stateAdaptiveColor` (`state_adaptive_color`): `false` — the values over a graph in the text's color, instead of their curve's; the `showIndicator` dot keeps the curve's color (`hecSetValues`: a state's `indicator` may be a color)
- `show.extrema`, `show.average`: `showStats` — `[min, max]`, `[average]`, both `[min, average, max]` (`normalizeOptions`)
- `look: mini`: `showStateFor: first`, `showStatsFor: first`, `stateAdaptiveColor: false`, `uiLayout: { interval: hide }` — and no `showStats` any more (mini-graph-card's `show.extrema` is off by default)
- Tests (`minigraph`): `look: mini` — the first entity's value, another's with its `show_state`, in the text's color, `state_adaptive_color` in its curve's; `show.extrema` and `show.average` — the first entity's; without `look: mini`, every curve's; `showStateFor: all` under `look: mini`; no bar interval selector. `values`: the tests of `look: mini` with several curves set `showStateFor: all`, `showStatsFor: all`, `showStats`

## [v1.2.30] - 2026-10-20

### New — mini-graph-card's header
- A graph's header, above its values: its name — its `title`, else with `showName` (`show.name`) its first curve's name — and its icon (`showIcon`, `show.icon`): `iconImage` (`icon_image`), else `icon`, else the entity's own, else one by its device class (mini-graph-card's); on a graph or the card (`graphOption`, `updateGraphHeader` in card-graphs.js)
- `alignHeader` (`align_header`: `center` — the default, a title alone as before —, `default`, `left`, `right`), `alignIcon` (`align_icon`: `right`, `left`, `state` — with the values, at the end of their row), `fontSizeHeader` (`font_size_header`, px), `nameAdaptiveColor`, `iconAdaptiveColor` (`show.name_adaptive_color`, `show.icon_adaptive_color`: the first curve's color now)
- The values over a graph: `alignState` (`align_state`), `fontSize` (`font_size`, a percentage); an entity's `showIndicator` (`show_indicator`): a dot in its color before its value (`hecSetValues`: `align`, `fontSize`, `icon`, a state's `indicator`)
- `showCurrentValues` on a graph, an entity or in `entityOptions` too (`show_legend_state`): its value in its legend label or not (`showsCurrentValue`). The values now are refreshed at each change whatever the card's `showCurrentValues` (the values over a graph waited for the automatic refresh without it)
- `look: mini`: `showName`, `showIcon`, `alignHeader: default`, `fontSizeHeader: 14`, `showCurrentValues: false` — mini-graph-card's header, its legend's names alone
- Tests (`minigraph`): the header with `look: mini`, its options, the icon with the values, an image; the card's own title centered, no header without one; the legend's values

### New — mini-graph-card's Y labels and legend
- `labelsLeft` (`show.labels`, `show_labels`) for the left Y axis' labels, as `labelsRight` (`show.labels_secondary`) for the right one's — on the card, in `entityOptions`, on a graph or an entity: `true`, `false` (no labels nor unit, the plot taking their room — the left axis' too) or `hover`: shown while the pointer is over the graph, faded in and out in 0.25 s; a touch shows them for 3 s (Chart.js `ticks.hecShowOnHover`, `_hecSetPointerOver`). `hover` was read as `true`, and `show_labels` was `labelsVisible`'s alias, which only hides the names left of the timelines' rows: `show.labels: false` hid nothing on a curve
- `legendVisible: auto` on the card: a graph's legend only when it has several labels in it, as mini-graph-card's
- `look: mini`: `labelsLeft: hover`, `labelsRight: hover`, `legendVisible: auto` — mini-graph-card's defaults
- Docs: `labelsVisible` described as it is (the names left of the timelines' rows); mini-graph-card has no `below`, removed from what isn't implemented yet
- Tests (`minigraph`): `look: mini` with one curve — no legend, the labels faded in over the graph and out when the pointer leaves, shown for a while after a tap; `show.labels: false`, `labels_secondary: true`, `legendVisible: auto` with two curves

### New — mini-graph-card's show.graph, show_graph, fixed_value, bar_spacing
- `showGraph: false` (`show_graph`) on an entity: its curve not drawn, nor in the legend — its value still shown over the graph; on a graph or the card (`show.graph: false`), none of its curves drawn: no plot, only the header and the values (card-graphs.js `_showPlot`). `show.graph: bar` / `line` stays the graph's type
- `fixedValue: true` (`fixed_value`): a curve's last value in the window — in real time, its value now — flat over the whole window, instead of its history (`_lineSamples`)
- `barSpacing` (`bar_spacing`): the room between two bars, in px — on the card, a graph, an entity or in `entityOptions` (Chart.js `hecBarSpacing`)
- Docs: mini-graph-card has no `datetime_format`, `baseline`, `zero_position`, `invert`, `graph_order` nor static values — they were listed as not implemented yet; that section removed: every option of mini-graph-card is read
- Tests (`minigraph`): `show.graph: false` — no plot, the header and the value; `show_graph: false` on an entity — not drawn, not in the legend, its value kept; `fixed_value` — one value from the window's start to its end; `bar_spacing: 10` — 10 px between two bars

### Fixed — an entity's show_legend: false back in the legend
- An entity left out of the legend (`show_legend: false`) came back in it at the first change of a value shown: the legend's values were brought up to date from the chart's datasets, which didn't say so (`refreshCurrentValues`). They now do (`legendHidden`)
- Test (`minigraph`): two values changing, `show_legend: false` and `show_graph: false` still out of the legend

### Changed — the min/max band easier to see
- `showMinMax`: the band at opacity 0.3 (0.15 before: the same as a light fill, `fill: true`, so it hardly showed, over a fill above all)

### Fixed — the min/max band of a curve whose color varies
- A curve colored by thresholds on another entity or on states (its color along the time), or by blended thresholds (`colorTransition: smooth`, along the Y axis): its band was drawn in black. It's now drawn with the line's own colors, each part of the band in the color of the line there
- Tests (`features`): the band in the curve's color at opacity 0.3; with blended thresholds, the line's gradient

## [v1.2.29] - 2026-10-20

### New — mini-graph-card's Y axis options
- Soft bounds: `lower_bound: ~0` / `upper_bound: ~100` (`ymin`, `ymax` with a `~`) — the bound, unless the values go past it
- `min_bound_range` (`yrange`): the smallest range the Y axis shows — a nearly constant sensor isn't drawn as if it varied a lot —, widened on the sides that aren't fixed (both, evenly, when neither is). A side set by hand (the padlock, a drag, a pinch) kept as it is
- The right axis' own: `lower_bound_secondary`, `upper_bound_secondary`, `min_bound_range_secondary` (`yminRight`, `ymaxRight`, `yrangeRight`) — else the left one's, as before; `show.labels_secondary: false` (`labelsRight`) hides its labels (`hover`: shown)
- `logarithmic`: a logarithmic Y axis (a line graph). A drag, a pinch or Shift + wheel move and zoom it evenly, as it's seen (`_hecYRanges` / `_hecSetYRanges` work on the logarithm of its range)

### New — values: value_factor, state_map
- `value_factor` (`valueFactor`): the values shown and drawn multiplied by 10 to that power (`-3`: 400 W shows 0.4) — the legend, the tooltip, the values over the graph and the Y axis
- `state_map` (`stateMap`): a text state drawn as a curve — each state (`off`, or `{ value, label }`) at its place in the list, 0, 1, 2…; its label in the legend, the tooltip, the values over the graph and on the Y axis (one label per place, nothing between them); a state not listed is a gap. Curves only: a timeline keeps its states (`processOf`, card-history.js)

### New — colors: line_color, blended thresholds
- `line_color` (`lineColor`) on the card or a graph: a color, or a list of colors — each entity without its own color takes the one at its place in the graph, the others the palette's
- `color_thresholds_transition` (`colorTransition`): `smooth` — number thresholds blended from one to the next, as mini-graph-card draws them: the line a gradient along the Y axis (Chart.js plugin `hecValueGradient`), each point its blended color, the legend the color of the value now; `hard` — each value its threshold's color, as before. `look: mini`: `smooth` by default (mini-graph-card's). Thresholds on states, or compared on another entity, aren't blended

### New — show_line, an entity's show_legend, hour24
- `show_line: false` (`showLine`): a curve's points only, without its line
- `show_legend: false` on an entity (`legendVisible`): no label for it in the legend — it takes no room, the others keep theirs (`hecLegendHidden`; the legend's items keep the datasets' indexes)
- `hour24`: the 24-hour clock (`true`) or the 12-hour one (`false`); not set, Home Assistant's own setting
- `animate`, `cache`, `compress`, `group`, `loading_indicator`: accepted, without effect (documented)

### Changed — one mean
- The mean of values weighted by how long each lasted, written once (`timeWeightedMean`, src/history-stats.js): the points drawn and their groups (card-datasets.js `_aggregate`) and the average over a graph (card-values.js `curveStats`) — they can't differ any more
- Test (`values`): yesterday from midnight to midnight, `groupBy: date` — the day's point and the average shown over the graph are the same mean

### Tests
- `minigraph`: soft bounds; the right axis' own bounds and hidden labels; `min_bound_range`; `logarithmic` and a drag moving it by a factor of 10; `value_factor`; `state_map` (the values drawn, the legend, the Y labels); `line_color`; blended and hard thresholds; `show_line`; an entity's `show_legend`; `hour24: false`

## [v1.2.28] - 2026-10-19

### New — aggregation (mini-graph-card's points_per_hour, aggregate_func, group_by)
- A point per group of time, instead of a point per column of pixels: `pointsPerHour` (`points_per_hour`) — groups of 1 / `pointsPerHour` hours, on the day's grid (0:00, 2:00… for 0.5: the points don't move at each refresh) —, `groupBy` (`group_by`) — `hour`, `date` (a day, midnight to midnight) —, on the card, a graph, an entity or in `entityOptions`
- `aggregateFunc` (`aggregate_func`): each group's value — `avg` (default: the mean, each value weighted by how long it lasted), `median`, `min`, `max`, `first`, `last`, `sum`, `delta` (highest less lowest), `diff` (last less first). A group without values carries the one before (`delta`, `diff`: 0). A group never narrower than a column of pixels. The min/max band: each group's lowest and highest
- A bar graph: each bar the function over its interval (`max`: a daily counter's total); `groupBy` `date` or `hour` sets its interval (daily, hourly) unless set
- Where the long-term statistics are drawn, an hour of them counts as one value, its mean: `median`, `first`, `last`, `sum`, `diff` approximate there, exact where the history is loaded
- `resolveAggregation` (card-config.js), `_groupsOf` and `_aggregate` (card-datasets.js)

### Fixed — the history's points computed as Home Assistant computes its statistics
- A group of the history (a column of pixels, or an aggregation's group) only counted the values that changed in it: the value in force when it started was left out — of its mean (weighted from its first change on), its minimum and its maximum. Home Assistant counts it (sensor/recorder.py: the state at the period's start, weighted from the start; its min and max over those states). Where the history met the statistics, the same hour gave two different means and bands. Now computed the same way: an hour of the history gives exactly the hour's statistics; a group with no change of its own has the value in force (its min and max that value). Bars by `aggregateFunc` the same (the value in force when the interval starts counts in it)
- A single value of the history in a column of pixels is still drawn as recorded
- The mock Home Assistant compiles its statistics as Home Assistant does (from its history, the state at the period's start included), and gives the state in force at a history request's start
- Test (`features`): values every 28 min 20 s, an hour of the history (pointsPerHour 1) — the same mean, min and max as the hour's statistics

### Fixed — a window drawn from the history showed the statistics first
- A column of pixels shorter than 5 minutes (a day on a graph 900 pixels wide): the curves showed the statistics while the history came, then the history — not what the window is drawn from. A day whose history hasn't come yet now shows nothing; the statistics only where the history no longer is (past its retention)
- Test (`features`): a day with Home Assistant slow — no point of the statistics while the history comes, nor after

### Changed — the same entity several times in one graph, in the YAML
- mini-graph-card's way of showing a sensor's highest, lowest and mean values: the same entity written several times in one YAML graph, each with its own `aggregateFunc` (or name, color…). Each is a curve of its own (a copy, saved on its own); it was shown once, with a warning. Only in the YAML: the card's own gestures still never put a curve twice in a graph (a drop there is refused)
- Test (`copies`): the same entity three times in a YAML graph — three curves, each its function and name, max above mean above min

### New — sub-attributes
- `attribute: forecast.0.temperature` (or after the entity id), read as mini-graph-card reads it: the attribute, then each level's key or index in a dictionary or a list. Named after each level (`Villeveyrac : Forecast › 0 › Temperature`), its unit and whether it's a direction from its last name (`temperature`: the weather's temperature unit)
- In the entity selector, an attribute holding some — a dictionary, or a list of dictionaries (a forecast) — marked ▸: a click shows them in the same submenu, over the attributes; ← or Escape: the level before; the entity's line again: its attributes. A list of plain values (`hvac_modes`) is not offered

### Changed — the tooltip's source
- A separator after the source: `History: 18:10`, `Statistics 1 h: 14:00 – 15:00` — in French with the space French puts before a colon: `Historique : 18:10`, `Statistique 5 min : …` (`source_separator`, in every language)

### Tests
- `minigraph`: group_by date — a point a day, max the day's highest value, min its lowest, the mean between; points_per_hour 0.5 — a point every 2 h on whole hours, delta, diff, median; a bar graph grouped by date with max — a bar a day; the card's own names at every level (pointsPerHour on a graph, aggregateFunc in entityOptions)
- `attributes`: a sub-attribute in the YAML, its name, unit and history; the selector's sub-attribute levels, back, the entity's line again
- The mock weather entity has a forecast (a list of dictionaries)

## [v1.2.27] - 2026-10-19

### Fixed — the refresh drawing the statistics for a moment
- In real time, each refresh drew today's curves from the statistics — smoothed, with their band — until today's history came back: 1.2.26 draws the graphs at once, and the refresh had emptied today's history to ask it again. An entity without statistics had nothing for today meanwhile, its last value carried
- The refresh no longer empties anything: today's history (yesterday's too, after midnight) is marked to be asked again (stale), kept and drawn meanwhile, replaced by each entity's answer as it comes
- Test (`features`): a refresh with Home Assistant slow — the curve drawn from the history all along, never from the statistics, as many points

### Fixed — the evening's end missing after midnight
- A page opened before midnight and still open after it: the first refresh after midnight asked again the new day's history only — the history since the last refresh before midnight (since the page was opened, when no value came in between) was never asked, the curve stopping there, then joined to the new day's first value at midnight. Each day's history now remembers when it was asked (askedAt): asked before the day ended, it's asked again at the next refresh — today's, and yesterday's after midnight, however long ago it was asked
- The refresh, whatever starts it, moves the window to the present in real time (`refresh`)
- Tests (`features`), in Paris time (the browser's time zone set: the tests ran in UTC, where the card's days and Home Assistant's timestamps start at the same time): a change at 23:10 drawn at 23:10, the day after joined at midnight, in time order, before and after a refresh; the page opened at 23:40, still open at 0:10 — the evening's end asked again with the new day, no gap
- The mock Home Assistant gives no history after now; `openCard` takes a time zone

### Changed — real time: the present always on the right, never past it
- Real time is the window showing the present, on its right: the curves grow and slide as values come. Every window set — a drag, a zoom (buttons, wheel, pinch, the zoom selection), the range, the day before or after, the calendar, the default range — goes no further than the present: past it, it's moved back to end there, and is in real time again (`_settleWindow`); ending before it, it's the history: the window stays where it is while new values come
- A zoom in real time keeps the present itself on the right (it kept the window's end, a few seconds old at times — the window could then leave real time)
- The date selector's `>` greyed and inactive in real time (`showRealTime`)
- With `defaultTimeOffset`, the present is the time it gives (an hour after now with `1h`, the end of the day with `1D`): it was already where the window ended in real time
- Tests (`features`): dragged towards the future, the day after — still at the present, `>` greyed; zoomed out and in — the present on the right; dragged back — the history, `>` active, the window kept as values come; dragged forward past the present — real time again; the day before then the day after twice — back at the present

### Changed — the statistics' period in the tooltip
- A point of the statistics says which: *Statistics 5 min*, *Statistics 1 h*
- Test (`features`): a point of the 5-minute statistics, of the hourly ones

## [v1.2.26] - 2026-10-19

### Fixed — an action while the card was loading, lost for good
- A range chosen while the history was loading — the browser busy, Home Assistant slow — was ignored: the range selector showed the new value, the window stayed as it was, until the range was changed again. The same for the zoom (buttons, wheel, pinch), the day before or after, the calendar, the default range, a curve added; a drag only moved the axes, the days it then showed never asked; adding, removing a curve or changing its type, or a new entity in the info panel, didn't draw the graphs again. Every user action began with "nothing while loading" (`state.loading`), left from the former loader, which couldn't follow two windows at once
- The last one to speak wins, whatever is loading: each action is taken at once — what it shows and what it does always together —, the window drawn with what the cache has, what it lacks asked. The loader follows the window shown: what was asked for another one keeps coming and is kept, and doesn't hold the new one back (two history parts at once for the window shown). Nothing clears the cache any more for a curve added or changed (`updateHistoryWithClearCache` removed): the cache is by entity, what's new is simply missing
- A request that failed, or threw before being sent, could leave the loading state on for good — every action then ignored: the request is now always taken off what's under way, the loading state and the graphs updated, whatever happens in between
- A page left open past midnight: the cache, made for the days until the day it was opened, had no slot for the new day — its history was never asked, the curves stopped at midnight. Slots are added for the days begun since; the refresh asks again the history of every day since the last one (today's, and yesterday's after midnight)

### New — the 5-minute statistics
- Between the hourly statistics and the history, Home Assistant's 5-minute statistics: asked in one request when a column of pixels lasts between 5 minutes and an hour (a window of some three days to five weeks on 900 pixels) — as exact to the pixel as the history, far lighter for a sensor reporting every few seconds. Home Assistant keeps them as long as the history (`purge_keep_days`): what it returns is taken, however far back, the hourly statistics before that; nothing assumed about the retention
- With `statistics.force`, the 5-minute statistics too (no history but for the last two hours)
- In each day of the cache, the finest data it has: the history, else the 5-minute statistics, else the hourly ones — and before the first value of a finer one, the coarser ones

### Tests
- `features`: the range chosen while Home Assistant is slow — the selector, the range, the window and its data the new ones; the window dragged back while loading — its days asked and drawn; a curve added while loading; a request failing — the loading ends, asked again at the next update; a page left open past midnight — a day added, its history asked; 30 days with 10 of history — hourly then 5-minute statistics, the history only for the recent days, the hourly statistics past 10 days; 6 months — no 5-minute statistics; `force` — hourly and 5-minute statistics
- The mock Home Assistant gives 5-minute statistics, kept as long as its history

## [v1.2.25] - 2026-10-19

### Changed — the statistics first, the history only where it shows more
- What a window costs Home Assistant grows with the number of values it sends: six months of history were millions of values, for some 900 columns of pixels. The hourly long-term statistics of the whole window are now asked first, in one request, and drawn at once
- The history is asked only where it shows more than them: when a column of pixels lasts less than the statistics' period (an hour by default) — a window of fewer hours than the graph has pixels, some five weeks on 900 pixels. It is then loaded a few days at a time, the most recent first, two parts at once, and replaces the statistics as it comes; past the history's retention, the statistics stay
- The days the last two hours fall on are always asked from the history (Home Assistant writes an hour's statistics once it's over), with the statistics — just after midnight, the day before too; asked on their own, never with weeks of another entity's history
- Entities without statistics — timelines, attributes, angles (`circular`), entities without a state class — always come from the history
- `statistics.mode` and `statistics.retention` are ignored (still accepted); `period`, `force` and `enabled` keep their meaning (`force`: the history still for the last two hours)

### Changed — one point per column of pixels, a min/max band
- A curve has at most one point per column of pixels (M4 is gone): the mean of the values in it, each weighted by how long it lasted (an hour of statistics, its mean, whole), with their minimum and maximum; a single value of the history is drawn as is — zoomed in, every value is there
- `showMinMax` draws a lighter band between each column's minimum and maximum, around the curve: `true` everywhere (it meant `statistics` before), `statistics` only where the curve comes from the statistics, `history` (or `states`) only where it comes from the history; default: no band. No extra request any more
- The tooltip's first line tells where a point comes from — *History* or *Statistics* — and the time it covers, `from – to` (the end's date only when it's another day); its second line, for a column of values, `min / mean / max` with the unit

### Changed — the bar interval selector in the legend's first line
- A bar graph's interval selector is drawn by its chart in the top row (`hecTopControl`): on the right, before the `×`; when the legend's first label doesn't fit beside it, centred between the handle (or the padlock) and the `×`, the legend starting on the next line

### Tests
- `features`: one point per column (the mean between the column's min and max, the window's extremes kept) whatever `decimation`; the band with `showMinMax: true`, `history` and `statistics`; 30 days with 10 of history: the statistics first in one request, then the history, past it the statistics; 6 months: one statistics request, the curve's history only for its recent day, a timeline's from the history over the whole window; the tooltip's source, interval and min / mean / max; two history parts asked at once; `statistics.force`: the history only for the last two hours; the interval selector right-aligned at 1000 px, centred above the legend at 340 px
- The mock Home Assistant gives real hourly statistics (mean, min, max; state and sum for totals) of what its history holds

## [v1.2.24] - 2026-10-19

### Changed — a long window loaded sooner
- Measured on a real setup with 1.2.23 (23 graphs, 37 entities, 6 months): the freezes were down to under a second, but the window took some 16 s to load: its parts were asked one after the other, each only once the one before was drawn — about 11 s waiting for Home Assistant, plus 5 s drawing, end to end
- Each part is now asked as soon as the one before is answered, before it's drawn: Home Assistant works on it while the page draws. The parts that come while the graphs are drawn are drawn together, once (`_drawSoon`)
- The long-term statistics are asked in one request for all they cover, instead of up to 8: light (a value an hour), while each request cost Home Assistant about a second whatever its length (5 requests, 7 s on that setup)
- Tests (`features`): the next part asked before the one answered is drawn, the last drawing after the last answer; a window across the history and the statistics: the statistics in one request
- Tests (beta) ▸ Performance: the load's report gives the parts put in the cache and the graphs' drawings apart

### Fixed — the floating icons over the page's header
- Scrolled up, a graph's handle, padlock and close button stayed shown over the card's sticky toolbar and over Home Assistant's header, the graph itself hidden under them: their z-index ordered them on the whole page. The chart's container is now a stacking context of its own (`isolation: isolate`, `_hecAttachToCanvasParent`): they're ordered within the chart only, and hidden with it
- Test (`features`): the close button scrolled under the sticky toolbar, hidden by it (over it before)

### Fixed — a legend's first line still left empty
- When no shorter form of the first label fitted beside the handle and the close button, the label still went to the second line, the first left empty (the room for the icons kept whatever). The icons now keep room only when the first label fits beside them; else they float over the labels, in opaque boxes as on a narrow card (`_hecIconsOverLegend`), and the label takes the whole first line — shortened, else cut, if it's wider than that
- Test (`features`): a long first label at 350 px, on the first line, the icons over it in opaque boxes; at 1000 px, beside it

## [v1.2.23] - 2026-10-19

### Fixed — the page frozen by a long window, many graphs, the real time
- Measured on a real setup (23 graphs, 37 entities, 6 months, `decimation: false`, Firefox): Home Assistant's answers were small (at most 6 MB) and the page free while it answered them. But each time the graphs were drawn again, the page froze for about 4 s — half of it the card working the values out, half Chart.js drawing every value — and that happened 25 times in 4 minutes: after each part of the window loaded, after each automatic refresh, and after each change of a shown entity. A click on the time range waited its turn for up to a minute
- A change of a shown entity drew all the graphs again from their whole history, just to show its value next to its name (`showCurrentValues`, on by default). Its value, next to its name and over the graph (`showState`), is now updated alone, at once (`refreshCurrentValues`); the curves follow at the refresh
- The automatic refresh is no sooner than 2 s after a change, as before, and now no sooner than five times what drawing the graphs again last took: the page is never kept busy by it more than a fifth of the time, however many graphs and values
- The values' times are worked on as numbers — a date object was made for each value: the curves of a month of a value every 30 s worked out 4 times faster (0.6 s instead of 2.5 s)
- A curve keeps at most four values for each column of pixels of its graph: the first, the lowest, the highest and the last (M4) — every value the screen can show: the curve drawn exactly as with all of them, to the pixel, every peak kept (`fast` kept one value now and then), on a grid of time that stays the same from one refresh, or one part of a long window, to the next. Whatever `decimation` says: with `false`, Chart.js drew hundreds of thousands of values onto the same pixels, 120 ms each time the graph was drawn for a month of two entities; 4 ms now, and that month shown in 1.4 s instead of 6.8 s.
- A timeline merged into one *multiple* block every run of states shorter than a fixed length, set by the window: 1 h over a week, 4 h over a month — some 5 pixels, a state of 40 minutes over a week hidden though plainly visible; nothing below 2 days. It now merges only states following each other that are each narrower than 2 pixels — too thin to tell apart or to point at —, over any window; wider ones are always drawn, a short state alone keeps its color
- `decimation` is now ignored (still accepted, on the card, a graph, an entity or in `entityOptions`): the card draws what the screen can show, and only that — no option needed, nothing to choose
- Chart.js: `hecPlotWidth()` — the plot area's width, the card's columns of pixels
- Tests (`features`): at most four values per column of pixels, the lowest and the highest of the window kept, in time order, with `decimation` `fast` and `false` alike; a timeline over a week — a state of 40 minutes drawn, states of 30 s in a row merged, one alone kept, the same with `decimation: false`; the parts of a long window joined (no gap longer than two columns); a change, its value in the legend at once, the curves not drawn again until the refresh; the refresh after 2 s, and after five times the last drawing's time when that's longer

### New — Tests (beta) ▸ Performance
- In the type menu's *Tests (beta)*: what the card costs on this device, with its entities and its window as they are — the graphs drawn again (3 times: the card's part and Chart.js', each chart's update), the window loaded again from Home Assistant (each request: its entities, the values it gave, how long it took to answer; each part put in the graphs), then 30 s of real time (the refreshes, what they cost); and the page's freezes all along (a pulse every 50 ms late by more than 250 ms). A report to copy, or to send as a GitHub issue. The card times its own steps only while the test runs (`setPerfRecorder`)
- Test (`cards`): the test run from the menu, each part of its report

### Fixed — the abbreviations of the legend
- A name was shortened by removing the entity's device name, abbreviated only where two curves would then read the same — and only when the name started with it: a filtered sensor (lowpass_dt), with no device, kept `Météo-France Villeveyrac` whole, while its source, whose device is `Météo-France`, lost it. The start of a name is now abbreviated first, then removed: the device's name, or the first words it shares with another curve of the graph, whichever is longer — `Météo-France Villeveyrac Temperature (F)` and `Météo-France Villeveyrac Temperature` read `M-F V… Temperature (F)` and `M-F V… Temperature`, then `Temperature (F)` and `Temperature`. Four steps now: the frequent qualifiers' initials (`(F)`), the start abbreviated (its articles left out: `Salle de bain` → `S B…`), the articles removed, the start removed where two curves don't then read the same. The entity selector's lines are shortened the same way
- Tests (`legend`): the screenshots' graph; a start never the whole name, a qualifier aside; thousands of names in linear time

### Fixed — a legend's first line left empty
- The first label was fitted to the room beside the controls without its value: `Ecowitt Pression absolue (Filtered)` fitted, `… (1015 hPa)` did not, and the label went to the second line, the first left empty. Its value is now counted: a shorter form that fits there is taken
- Test (`features`): at every width from 260 to 520 px, every graph's first label on the first line

### Changed — the close button, a floating icon
- A graph's × was a button of the card, keeping 45 px on the right of the legend's first line. It is now drawn by Chart.js as the handle and the padlock are, mirrored at the top right: a round box of 24 px, taking the room it needs beside the legend's first line (29 px), none on a narrow card (over the labels); a gesture within its picking margin is its own (`closeButtonVisible`, `closeButtonTitle`, zone `closeButton`). `uiColors.closeButton` now only colors the bar interval selector
- Test (`features`): on a graph added from the card only, where it's drawn, its room, a click removes the graph

### Changed — the calendar starts the window; real time kept on every range change
- The calendar now preselects the window's first day, as the date reads, and the day chosen starts the window, the range kept; a day whose window reaches the present brings real time back
- Every change of the range without a point of its own keeps the window where one rule says (`applyTimeRange`, `_rangeAnchor`): in real time its end — the present on the right —, else its middle. The duration menu and the ± buttons did; the default range (a double-click on the magnifier) centred the window, leaving real time
- Tests (`features`): the calendar's day starting the window; a day reaching the present, real time; the magnifier, the duration, the ± buttons in real time, the present kept; in the history, the middle kept

### Fixed — a pinch zoomed the Y axis around its middle ([#142](https://github.com/Cook23/history-explorer-card/issues/142))
- A vertical pinch zoomed each Y axis around its own middle: a point above it, under the fingers, went up and off the graph. It now zooms around the fingers' centre: what is under them stays there
- Test (`touch`): a pinch near the top, the value under the fingers kept

## [v1.2.21] - 2026-10-15

### Fixed — the last one to speak: a change made on another device could be ignored, and overwritten
- Since 1.2.19 the card is shown at once from what this device saved, Home Assistant's user data read meanwhile. When another device had changed the time range, the change was seen — its image updated — but not applied: the range was set through the toolbar's way, which does nothing while the history loads, and Home Assistant answered while it did. The image then said "done", and this device's own range was written back over the other device's
- The rule, as it was meant: each source (the YAML, Home Assistant's user data, this device) is compared with its own image; a change is applied and its image updated together, always. The merge is now synchronous and can't be refused: the time range set whatever is loading (`applyTimeRange`), the history then loaded again, superseding a load in progress (`reloadHistory`). When Home Assistant answers, the same merge runs again with the images as they now are — only its own change can show there — and what's shown is rebuilt only when that changed something (`showSaved`). The card is still shown at once, before Home Assistant answers
- Home Assistant's image is what it holds: updated once this device's write to it succeeded (the card, the gesture settings, the info panel's switch), left as it was when the write failed. This device's own write no longer comes back as a change from another device, which could undo a newer change made here meanwhile
- Tests (`persistence`), Home Assistant answering as a real one does — the mocked history and user data now take their time (`historyDelay`, `userDataDelay`): another device's range taken while the history loads, Home Assistant not overwritten (failed in 1.2.20); nothing changed elsewhere: the graphs shown before it answers, and not rebuilt; a change made on the card before it answers kept, and saved there

### Changed — a long window shown as it loads
- The history of the window shown was asked all at once: over a long window, nothing was drawn until Home Assistant had answered for all of it. It's now asked a few days at a time — at most 8 requests for the window —, the most recent first, each part drawn as it comes: the curves grow back in time. A window changed meanwhile supersedes what was left to load. The statistics beyond the history's retention follow the same way, as do the min/max bands (`showMinMax`), each part added to what's there
- Tests (`features`, Home Assistant taking its time): over 7 days and over 6 months, at most 8 requests, each part asked once, the most recent first, the curve growing back in time, the whole window at the end
- Tests (`features`), a counter rising with time, each older part lower: little history (2 days of 7, no statistics) — the days held shown, nothing asked twice, it ends; across the history (10 days) and the statistics (30-day window) — the history first, then the statistics, the most recent first, the whole window; a lot of history (6 months). Each time the parts joined (in time order, no point twice, no gap longer than usual) and the Y scale holding the values loaded at each step, widening as the older, lower parts come; locked after the first part, kept as it was. `attributes`: an entity's history asked once in each part of the window

### New — the calendar, real time, the default range
- A click on the date opens the browser's calendar (`openCalendar`): the day chosen ends the window shown, the range kept (`showDay`); the last day shown preselected, no later than today. It opens once a double-click can't follow any more (the gesture settings' long press)
- A double-click on the date: back to real time, the range kept — what a click on it did. A double-click on the magnifier: back to the default range (`defaultTimeRange`, `defaultRange`) — what a double-click on the date did; its click still toggles the zoom selection mode (a double-click toggles it twice: as it was)
- Tests (`features`): the calendar opened by a click only once the double-click's delay has passed, the day chosen ending the window, the range kept; a double-click on the date back to real time, no calendar; a double-click on the magnifier, the default range back, the zoom mode as it was

## [v1.2.20] - 2026-10-14

### Fixed — the attributes offered: no setting, no limit, no date
- The entity selector's attribute submenu no longer offers what is no value to follow: an entity's settings, limits and descriptions, from Home Assistant's domains — `display_precision`, ids (`unique_id`, `device_id`, `area_id`…), the device (`manufacturer`, `model`, `serial_number`, `hw_version`…), an update's texts (`title`, `release_summary`, `release_notes`, `in_progress`), the limits and settings of `input_*`, `number`, `counter`, `timer` (`min`, `max`, `step`, `mode`, `pattern`, `initial`…), of a thermostat, a humidifier, a light (`min_temp`, `max_temp`, `target_temp_step`, `min_mireds`…), of cameras and media players (`frontend_stream_type`, `media_content_id`…), of alarms, locks and zones (`code_format`, `passive`, `radius`) — `NOT_SERIES_ATTRIBUTES`; nor an attribute holding a date, with or without its time (`last_triggered`, `next_rising`, `last_seen`…), different each time. The modes and what varies stay offered (`hvac_mode`, `preset_mode`, `effect`, `media_title`, `latitude`…). Any of them can still be shown, written in the YAML
- Test: such attributes on an entity, not in its submenu

### Fixed — a tap then drag down on the Y axis closed the entity dialog (phone)
- On a phone, Home Assistant's entity dialog is a bottom sheet that follows every touch reaching it and closes when pulled down — in JavaScript, which `touch-action` can't stop. A tap then drag down on the Y axis in the info panel moved the sheet down instead of the axis (up, nothing happened: nothing to scroll). A touch zone of the chart that takes the gesture (`touch-action: none`: the Y axis armed or locked, a label or the handle being dragged, `handleButtons`) now keeps its `touchstart` and `touchmove` to itself (`stopPropagation`): no element around the card gets them. A drag on the curves goes on as before
- Test: a sheet listening as Home Assistant's does: a tap then drag down on the Y axis moves the axis, the sheet gets the tap only; a drag on the curves still reaches it

### Changed — the time range centred in its field, the controls' boxes
- The toolbar's time range (`1 H`, `1 D`…) is centred in its field, between the − and + buttons
- The box behind the handle and the padlock 2 px wider (from the graph's edge to 4 px past the padlock)
- The handle alone (no padlock beside it) centred in its round box — it sat in its left part

### Tests — the same curves whatever the time
- The mocked history follows the time of day, and the `points` suite measures what is drawn (the hover dot's pixels, the tooltip's place): two of its tests passed or failed depending on when they ran. The harness can now open a page at a given time, which then flows as usual (`openCard`'s `clock`, Playwright's `page.clock`); the `points` suite always starts at the same one

## [v1.2.19] - 2026-10-14

### New — mini-graph-card's interpolation
- `interpolation: bspline` (`b-spline`): mini-graph-card's smoothing, a quadratic B-spline — each segment drawn from the middle of the one before to its own middle, its first value the control point. Never overshoots, the smoothest; it passes through the middles, not through the values (a peak drawn lower), and the dots and the tooltip keep the values measured. In the Interpolation submenu, on the card, a graph, an entity or in `entityOptions`, as the others
- `look: mini` gives it by default (`smoothing: true` with `look: mini` draws as mini-graph-card)
- Chart.js: `hecInterpolation: 'bspline'` — drawn by `helpers.canvas.lineTo` (line and fill), a run of it closed at its last point (`helpers.canvas.hecLineEnd`); the curve picking follows its arcs
- Tests: a peak drawn lower than its value with `bspline`, through it with the others; the curve picked on its arc; `look: mini`'s default; the submenu

### Changed — the card shown sooner
- What this device saved is restored and shown at once; Home Assistant's user data — the card's, the info panel's switch, the gesture settings — is read meanwhile, its three keys together (one after the other before, the card waiting for them). When it changed since this device last saw it (another device spoke), what's shown is taken again from it (`reloadSaved`); else (nearly always) nothing changes. Nothing is written to it before it's read. A device where the card was never shown still waits for it. The info panel's registry (`defaultInfoPanel`) is updated meanwhile too
- The entity selector's list built once the card is drawn, no longer before: until then its field reads "Loading…", sized as its list needed the last time on this device (the widths for 90 % and for all of its lines, kept on this device). The lines' shortened forms (`shortNameForms`) are kept on this device too, used as soon as the list is built, then computed again out of the way and kept: ready before the menu opens (it took a second to open with 3 000 entities, 50 ms now), no longer computed at each layout
- The shorter forms of names (`shortNames`, `legend-names.js`, for the legend and the selector) computed in linear time: each name was compared with every other one to find two the same — 2 s for 3 000 names, 14 ms now, the same forms
- Tests: the widths and the forms kept on this device, the field sized from them reading "Loading…" before the list is built, the forms ready before the menu opens; a change made on another device taken after the card is shown; the menu's lines fitted when it opens

### Fixed — the attributes offered
- The entity selector's attribute submenu offered references that aren't values — an attribute naming an entity (`source: sensor.x`, as lowpass_dt gives its sensors) or a web address (an update entity's `release_url`) — and attributes about a version or an update, their name saying so (`installed_version`, `latest_version`, `auto_update`). They are no longer offered (`seriesAttributes`)
- Test: such attributes on an entity, not in its submenu

### Fixed — the padlock out of reach without a legend
- In the info panel (and in any graph without a legend), a click on the padlock did nothing: drawn over the Y axis' labels, it was below the plot area's top, where the controls took no gesture except in their narrow card's box. The handle and the padlock, and the chain icon, are now floating icons: drawn wherever they fit, over what is under them, each takes a gesture on its box or within half the largest picking margin around it (half a finger's or a mouse's `slop`, the larger, whatever the pointer: 36 px targets by default) — whatever is under; not drawn, it takes nothing, and the gesture goes to what is under. The chain icon stays right of the handle and the padlock's box, the largest picking margin apart, so that their sensitive zones never meet (`_hecTopTargetAt`, `_hecLockAndHandleRect`, `_hecLinkMarkerRect`)
- The handle and the padlock in a half see-through box like the chain icon's, on every card (only on a narrow one before, then as opaque as the Y labels' boxes, as it stays there): the chain icon and the padlock alone in round boxes of the same size (24 px), the handle and the padlock in an oblong one — half circles at both ends
- The precision settings (`gestures: precision`, `precisionTouch`) within 4 to 20 px — 2 to 40 before: the floating icons' sensitive zones and the chain icon's distance grow with them, and 2 px made any tremor a drag
- Tests: a click on the padlock in the info panel, and on a graph without a legend; the corner without a handle or a padlock; the boxes; the chain icon's distance


## [v1.2.18] - 2026-10-14

### New — mini-graph-card's YAML read by the card, as its own
- A mini-graph-card is replaced in place: `type: custom:history-explorer-card` and `look: mini` — its options keep working. No separate mode, no translation: each of its names is an alias of one of the card's options, valid with or without `look: mini`, at every level (card, `entityOptions`, graph, entity); each of its values one the option accepts, with the same meaning
- Names: `line_width` (`lineWidth`), `show_points` (`showPoints`), `show_state` (`showState`), `show_legend` (`legendVisible`), `show_labels` (`labelsVisible`), `hours_to_show` (`defaultTimeRange`), `decimals` (`rounding`), `smoothing` (`lineMode`), `line_style` (`dashMode`), `y_axis` (`yAxis`), `lower_bound` / `upper_bound` (`ymin` / `ymax`), `show_fill` (`fill`), `color_thresholds` (`color`), an entity's `graph` (`type`), `tap_action` (`tapAction`). An option written under both names: the card's wins
- Its forms: `show:` (`show: { points: true }` is `show_points: true`); the card's own `entities` — one graph, `name` its title, `show: graph: bar` its type; an entity written as its entity_id alone (`- sensor.x`, in any graph); `unit`, `color` and `fill` on the card — every entity's
- Values the options now accept: `lineMode: true / false` (curves / lines); `yAxis: primary / secondary` (left / right); `fill: true` (a fill in the curve's color) / `false` (none); `showPoints: hover`; `dashMode` as CSS writes dashes (`'10,10'`); `color` thresholds as a list — `[{ value: 0, color: blue }, green, { value: 20, color: red }]`, a stop without a value spaced between its neighbours
- `look: mini` gives mini-graph-card's thick smooth lines too (`lineWidth: 5`, `lineMode: curves`); it only gives defaults — any option set, under either name, wins

### New — tapAction: a click on a value
- What a click on a curve's value does (in the legend, over the graph): `more-info` — its dialog, with the info panel when it's on — as before and by default; or Home Assistant's `navigate`, `url`, `perform-action` / `call-service`, `none`. On the card, a graph, `entityOptions` or an entity

### Changed — a value's decimals, and its points
- `rounding` (`decimals`) set: exactly that many decimals (`20.0`); not set: at most 2, as before. `rounding: 0` gave 2 decimals — now none. It can be set on an entity, a graph or in `entityOptions` too
- `showPoints: false`: no dot at all, not even the hovered one; `hover` (the default): only the hovered dot. Points hidden from a curve's menu: back to `hover`

### Changed — every option in its one form where it's read
- Every spelling the user may write — a synonym, mini-graph-card's names and values, `show:`, a bar interval's name, `showStats` as a name, an interpolation's case, a color (an RGB triplet, a theme's variable, thresholds as text or as a list), `defaultTimeRange` without its unit (`24` is `24h`), `showMinMax: true` / `states` (`statistics` / `history`), `circular: none` / `2pi` / a period as text — is resolved once, where the card, `entityOptions`, a graph and an entity are read (`history-options.js` `normalizeOptions`, called by `card-config.js`); the rest of the card only tests that form, and that form is what is saved — an alias written instead of its value is no longer a change. Before, each part read some of them again (`lineMode` in five places, the bar interval in four, the time range in five, a color at each point drawn, `entityOptions` on each read). A color an entity holds (`color: sensor.x`) is put in its one form by the same function, when it's read from the entity
- ARCHITECTURE.md rule 7; `architecture` test: a new rule, `options-read`

### Changed — a pinch zooms and pans only the ways it's made in
- A pinch is never exactly horizontal, vertical or centred, and every pinch changed everything at once — the time's zoom, the Y axis' zoom (locking it), the time's and the Y axis' pan. Now, of these four changes counted since the pinch started, the one it's mostly made in — the largest once one goes beyond the finger's precision (the gesture settings' `slop`) — is the pinch's way, the only one at first; another joins it only beyond a dead band of 10 % of the plot area's smaller side, in pixels. Each counts only beyond its threshold (no jump), and back within it is brought back. A pinch rather horizontal zooms the time only, rather vertical the Y axis only, a centred one doesn't pan
- The pinch applied once per frame, both fingers' positions known — each finger's event comes on its own, and one finger moved alone looked like a change of spread
- Tests: a pinch rather horizontal (the Y axis untouched, not locked), rather vertical (the time span unchanged), nearly centred (zoomed as a centred one, not panned) and off centre (panned too), two fingers moving diagonally (both panned)

### Fixed — the entity selector's search (#141)
- Typing in the entity selector filtered nothing — the list stayed whole — as soon as one entity listed had an entity_id with a part starting with a digit (`binary_sensor.4341…`, Zigbee's `sensor.0x00158d…`): each line had its entity_id as its id, and the menu's layout looked a line's submenu up by it, an invalid CSS selector then. A line's entity is now in its `dataset` only; `architecture` test: a new rule, `element-ids` — an element's id is the card's own name, never a piece of data
- Test: the search with such an entity listed

### Changed — the entity selector sized from its list
- The field goes between the date and the range when 90 % of the menu's lines fit there; else on a line of its own (three lines on a narrow card). It then takes the room there, up to what its longest line needs — no fixed 150 / 400 / 500 px any more. Measured once, on the whole list
- Its menu as wide as the field: a line too long shortened as the legend does (a frequent qualifier as its initials, the device's name removed or abbreviated, the articles), only the lines that need it, never two the same; the search still on the full names. Still too long: on two lines
- The field shown once its list is ready — with `recordedEntitiesOnly`, no *Loading…* any more (the text removed)
- The shorter forms of names shared by the legend and the selector (`card-config.js` `shortNameForms`); ARCHITECTURE.md rule 6: an element is shown only once its data is ready
- Tests: two lists (short names, a realistic installation), five card widths — the layout, the field's width, the menu as wide, every line fitted, none twice, nothing out of the card; a shortened line found by its full name

### Changed — shorter texts
- The entity selector's placeholder: *Add an entity* (was *Type to search for an entity to add*), in every language
- *Loading…*, *Entities unavailable*, *Second curve*, *Linked graphs: inseparable*, a graph's menu *Delete*, and in French *Affichage* (was *Représentation*) — every language

### Tests
- A new suite, `minigraph`: a mini-graph-card's YAML in place (its graph, its time range, its lines, axes, bounds, legend, fill, decimals); the same values in the card's syntax (points, dashes, thresholds as a list, rounding, `yAxis: primary`); `tap_action` on the card and on entities; every option in its one form from its reading

## [v1.2.17] - 2026-10-13

### New — a hover over a graph, as mini-graph-card: the value it's on, the Y labels it's near
- The values over a graph (`showState`, `look: mini`): a hover on a curve shows, in place of its value now, the value it's on with its time; leaving it, the value now again
- The Y labels drawn inside the plot (a narrow card, `yLabels: inside`, `look: mini`): their boxes opaque while the pointer is near them — in the column a drag of that axis starts in — rather than 80 %; elsewhere, as before (Chart.js `ticks.hecBackdrop`)
- A value over the graph or a statistics' name cut ('…', a narrow card): shown in full in place while hovered, and on a click (on a name: a click on a value opens its entity's dialog)
- The hand cursor on what a click opens: a legend label's value, a value over the graph
- Tests: the value hovered in place, and back; a name cut shown in full; the boxes opaque near the labels, not away; the cursor on a value and on a name

### Changed — the card in parts with contracts: inputs, operations, outputs
- Every change of what's shown is now an operation of `card-operations.js` — a curve or a row moved, split off, merged back; a graph moved, merged, removed; curves added, deleted, their type, line mode, interpolation, points, a curve hidden; a bar graph's interval; the default graphs and display. The gestures, the menus, the selector and the toolbar ask for them and show their refusal; they no longer change the entity list or the graphs themselves (they did, each in its own way: a type changed from an entity's menu and from a graph's menu were two implementations, now one)
- `card-graphs.js` split in two: the graphs on the page (`card-graphs.js`) and one graph for Chart.js — options, axes, legend, datasets (`card-charts.js`)
- Each part's contract is its public methods: a method starting with `_` is no longer called from another file (122 such calls before); each field of the card's state has one owner (seven were written by several parts: the time window moved by the gestures, real time by the gestures and the time range, the toolbar's date written by the history, the list of graphs and the default colors reset by the card itself, the selector's field by the menus, the history's cache by the card's refresh)
- Small rules moved where they belong: the line modes and which types share a graph in `history-options.js`, a curve's sub-graph key in the store, a curve's line mode and interpolation in `card-config.js`
- `deps/chart-hec.js`: the methods added to every chart grouped by subject under subtitles — what is under a point, a gesture resolved, the Y axes, the controls, the legend's fonts and texts shown in full, the values over the graph, hover and the tooltip mode, a drag, the elements over the canvas — in the same file (not split: a gesture is followed from its detection to the card in one place); not a line of code changed
- Dead code removed in the entity selector (names of entities added that never were, a save and a fetch for nothing)
- ARCHITECTURE.md: the parts by layer (inputs, business, data, outputs, the conductor, the toolbox); `architecture` test: three new rules — a part calls another part's public methods only, one owner per field of the state, the inputs never change what's shown themselves

### Changed — the architecture checked by a test, every part to its own job
- A new test suite, `architecture`, checks the rules of ARCHITECTURE.md on the sources, before any review: the card uses only Chart.js's stock API and what `deps/Chart Custom.js.md` documents; Chart.js knows nothing of entities or Home Assistant; the data-only parts have no DOM; persistence is `card-storage.js`'s alone; the entity list changes through the store; a graph's datasets are `card-graphs.js`'s; no listener on a graph; a menu's elements are `card-menus.js`'s; no rendering in the card. Each exception is written in the test with its reason, and fails once no longer needed. New rule 5: each part talks to another directly, through that one's contract — never by doing its job by the shortest path
- What it found, set right: the card read what Chart.js keeps for itself — a dataset's meta, to know whether it's a curve or hidden (now its own data: `dataset.hidden`, its type), and set the hidden state there; the time axis was set in three parts (the history, the persistence, the time range: now `card-timerange.js` alone, `_applyTimeAxis`); the persistence set the options menu's line, the toolbar saved the info panel's switch, the info panel read and wrote its own keys, the gesture settings saved themselves (now all in `card-storage.js`: `localGestures`, `infoPanelEnabled`, `infoPanelData`, `fetchInfoPanelData`; the menu's lines in `card-menus.js`); the arrowline's arrows took their color from the card (now Chart.js's, from the theme); `legend.labels.hecShortNames` was given the chart (now its datasets); the info panel set the entity list directly (now through the store: `reset`); fields Chart.js reads were missing from its contract (`hecNoStack`, `hecPlateauEnd`, `hecVirtual`, the `hecMixed` mode); the card's own fields and its menus' marks used Chart.js's `hec` prefix (renamed); the toolbar buttons' color computed twice (`buttonsColor`); the menus, the gestures and the card itself changed a graph's datasets — a line mode's look written in two places — now `card-graphs.js`'s alone (`_setLineMode`, `_setInterpolation`, `_toggleCurveHidden`, `_refreshLegendParts`)
- `lint` checks every source (a few were left out)

### Changed — the values over a graph drawn by Chart.js, as everything shown on and around a graph
- The card computes them (the values now, the statistics, their colors, the layout, how a value at a point reads) and gives them to the chart (`chart.hecSetValues`); Chart.js draws them, above the graph as before, and reports a click on a value (`customEvent`, zone `'value'`). The card no longer builds their HTML nor listens to them (ARCHITECTURE.md, rule 1)
- The boxes drawn over a graph (the Y labels inside the plot, the controls over the legend on a narrow card, a text shown in full) take their color from Chart.js, one rule for all (`Chart.hecUi.background`: the graph's background, 80 % opaque) — the card only says whether there are boxes (`ticks.hecBackdrop`, `hecControlsBackdrop`: `true`), no longer their color
- A bar graph's legend kept clear of its interval selector from where the card puts it (its own style: its distance from the edge, its width), no longer by measuring the graph on screen

### New — a click on a value opens its entity's dialog
- A legend label is now two parts: its name — a click shows or hides the curve, the other gestures as before — and its value at its end (`(400 W)`): a click there opens Home Assistant's dialog of the entity, with the card's info panel in it when it's on, the curve left as it is. The other gestures (a drag, a long-press, a double-click) act on the whole label, as before
- The same from a value shown over the graph (`showState`, `look: mini`), and from *Info* in a curve's menu (not the info panel's own menu: it is that dialog)
- A curve hidden: its name struck through, no longer its value
- A legend label is made of distinct parts the card gives Chart.js — its name (`dataset.label`), its value (`dataset.hecLegendValue`, `(400 W)`), the right axis' mark (`dataset.hecLegendMark`, `▸`) — rather than one text: Chart.js lays them out (`Chart.hecLegendTail`), shortens the name only, strikes through the name only, and says which part a gesture is on (`legendPart`: 'name', 'value')
- Tests: a click on a label's value (the dialog, the curve shown) and on its name (hidden); the strike over the name only; a value over the graph and the menu's Info

### Fixed — the point hovered: on the curve hovered, not only on one of its values
- Outside the tooltip mode, a hover showed a curve's point only when it was almost on one of its values: between two values far apart, nothing. The curve is now picked as everywhere else — the one the pointer is on, along its drawn line, or just beside it — and the dot shown is its value nearest along the time, as in the tooltip mode (Chart.js `_hecNearestValueOf`, shared by both)
- Tests: a hover on a curve a third of the way between two values far apart shows the dot of the nearest

### New — a text shortened or hidden shown in full, in place
- A legend's label shortened, a timeline's or arrowline's row name cut to fit its column, a timeline's state its bar is too narrow for: a hover (a mouse, a pen above the screen) shows it in full while it stays there; a click or a tap does too, for its reading time, where the click isn't taken (a row name; a legend label — its curve hidden or shown as before)
- Shown where the text is, from the same edge, in its own font, in a box of the card's background as opaque as the Y labels' — rather than a tooltip beside the pointer; over a row name's lines, all of them (Chart.hecUi `reveal`)
- A row name wrapped on two lines counts as cut only when one of its lines still is: the wrap is one rule, used to draw it and to tell (`Chart.hecWrapLabel`)
- Tests: a hover on a shortened legend label, a cut row name (one shown whole: nothing), a timeline state too narrow; a tap on a legend label and on a row name

## [v1.2.16] - 2026-10-13

### Fixed — a narrow card (a grid, a horizontal stack) readable
- The toolbar: when even the short date and the range don't fit side by side, the date (‹ ›), the range (🔍 − + and its full name) and the entity search each on a line of their own, centered — they wrapped over up to 7 lines, the range's name cut, the search and ▾ out of the card. The search field is never wider than the card
- The Y labels inside the plot on a card narrower than 300 px (as `yLabels: inside`), so that the plot keeps its width — it was down to 85 px, 38 with two axes, on a 168 px card; `yLabels: outside` keeps them beside it. Inside, each label is drawn just above its grid line, clear of the time labels
- The text of a card narrower than 300 px a little smaller, as mini-graph-card's: the legend, the time labels and a timeline's text in 11 px (12, 13 for a timeline's states, otherwise); the Y labels inside the plot (a narrow card, `yLabels: inside`, `look: mini`) at mini-graph-card's size, 10.5 px (its `calc(.15em + 8.5px)` of 14 px)
- The values over a graph (`showState`, `showStats`, `look: mini`) on a card narrower than 300 px, as mini-graph-card keeps them: the first curve's value large, the others small in a column on its right, each cut ('…') rather than wrapped; the statistics' text a little smaller — the values wrapped, each as large as the first, and pushed the plot down
- A card crossing 300 px once shown (a screen turned, a window resized) placed its Y labels by half: Chart.js draws from copies of the ticks' options (`ticks.minor`, `ticks.major`) made once, left as they were — they now follow `ticks` on each update (Chart.js `mergeTicksOptions`, also called by `updateConfig`), what they set themselves kept — the card only changes `ticks` (`_fitToCardWidth`)
- The Y labels inside the plot (a narrow card, `yLabels: inside`, `look: mini`) each in a rounded box of the card's background, 80 % opaque like the tooltip, drawn over the curves (Chart.js `ticks.hecBackdrop`, plugin `hecTickBackdrops`) — as mini-graph-card's; kept within the plot, a label whose box would touch another one skipped
- The Y labels inside the plot: near them, what a gesture is for depends on the gesture, as on the ⠿ zone — a drag is the axis' (a mouse's at once; a finger's or a pen's after a tap, then a second press right away), a click, a long press or a hover the curves' (their tooltip, their points, the point hovered). Near them: in a column along the plot's edge as wide as the labels' boxes, and the pointer's precision more (`Chart.hecGestures(pointerType).slop`), one per axis. Inside, the labels left no room for the axis' own gestures: a drag there moved the time
- The handle, the padlock and the chain icon no longer cost the legend room it doesn't need. On a card narrower than 300 px they take none: each in a box like the Y labels', over the legend's labels or a timeline's rows — the legend's first line was left empty when its labels didn't fit beside them (on a 168 px card, 73 px of a 150 px `look: mini` graph went to its legend), a timeline kept 24 px above its rows. On a wider card they keep the room they need beside the legend's first line only — their width and 4 px, rather than 50 px — and nothing beside a YAML graph's (no button at its top right: 4 px rather than 25); the lines below take the whole width — the names taken at a shorter form fitting the first line's room when the first one wouldn't fit there, rather than leaving that line empty (never cut for it); the Y axes' labels and units keep their column, a timeline its room for the handle. On the box a gesture is the control's — a click locks, a drag moves the graph, a long-press opens its menu — beside it, on a label, the label's (Chart.js `hecControlsBackdrop`)
- The padlock 2 px lower: its bottom on the handle's (⠿)
- The chain icon, right above the handle and the padlock, touched them: it is now just right of them. It still takes no room — laid over the graphs, nothing moves when it shows
- A legend kept the lines it had once its card wider (a screen turned, a window resized): an empty line at its bottom, the plot that much shorter. Its count of lines, kept while the values in its labels change, now starts over when the room for its lines changes
- The time labels that would overlap skipped (Chart.js `autoSkip`): a narrow plot drew them over each other; at full width they are all drawn, as before
- A legend too narrow for its labels shortens the names, every curve of the graph at the same step — the first at which they all fit — each value kept (`src/legend-names.js`, Chart.js `legend.labels.hecShortNames`): a qualifier in parentheses that many entities carry as its initials (`(Filtered)` → `(F)`); the entity's device name removed (Home Assistant's device registry), abbreviated instead where two curves would then read the same (`Météo-France Villeveyrac` → `M-F V…`); the articles of the language removed; then '…' before the value, and before a final qualifier kept when there's room. The labels were cut by the card's edges, on both sides
- A bar graph's legend kept clear of its interval selector from where the selector actually is: its margin assumed the selector against the graph's right edge, 40 px short — hidden until now, a long label going to the next line anyway; a shortened one stayed under the selector
- The legend's margins (kept clear for the padlock, the handle and the buttons at the graph's top, no taller than its first line) only on its first line: the lines below take the whole width — on a 168 px card, the margins took more room than the labels
- Tests: the Y labels inside the plot — near them a drag (mouse), a tap then a drag (finger, pen) moves that axis and its curves, left and right, the other one's not; a swipe, a pen's drag don't; a click, a tap, a long press and a hover on a value there are the curve's; the chain icon taking no room, clear of the padlock; a narrow card's controls in boxes over the legend and the rows, a wide card's beside the legend's first line, the units kept, a click and a long-press on the box the controls', on the label beside it the label's; a narrow card's values (the first large, the next small, the statistics smaller; back as before); a 168 px card — the toolbar's lines, nothing out of the card, the Y labels inside (`outside` kept), the time labels apart; the legend at 1000, 300 and 168 px; suite `legend` (the shorter forms)

### Fixed — the tooltip: closed when a menu opens, its arrow on its point
- A curve's tooltip still shown (its reading time) stayed over a menu opened then — the options menu, the entity selector's list. Opening any menu of the card now closes it at once and ends its mode (Chart.js `hecEndTooltip`), as an entity's menu already did
- A tooltip wider than its card (a narrow card) was kept within the card, so pushed out of the screen on its other side; it is now kept within the screen, at most as wide as it (its lines wrapped then)
- A tooltip moved to stay within the card or the screen kept its arrow where it was in it, beside the point (20 px on a phone); the arrow now stays on the point (never in the tooltip's rounded corners)
- Tests: the options menu and the selector opened over a tooltip; the arrow on the point, the tooltip moved to the right edge and to the bottom

### Fixed — the entity selector in the theme's colors
- The search field was the browser's own, white on a dark theme; it now takes the card's colors (`uiColors.selector` still wins)
- Tests: the selector's background on a dark theme

### Fixed — a menu stays readable under its submenus
- The options menu was narrower than its submenus: *Export ▸* covered every line of the menu, so another submenu couldn't be picked. A menu is now wider than each of its submenus by its widest line, so its lines show beside the submenu open — the last line's submenu aside, which hides no line below it: as wide as the menu at most. One rule for every menu with submenus (`_fitMenuToSubmenus`, when the menu opens); a submenu's lines never wrap
- On a card or a screen too narrow for that, the menu takes the room there is (its border included) and opens without any submenu, with the keyboard — Escape, or a click beside it, closes it (the default one, or the one it had open 10 s ago): its lines are read first, a click more opens one. A submenu opened then leaves at least 48 px and the first three characters of the menu's lines, so another one can still be picked; its own lines are cut ('…') if they don't fit
- Tests: each submenu of the options menu and of an entity's menu open, the menu's lines clear of it; a narrow card: the menu alone, then a submenu leaving the start of its lines

### Changed — the options menu: Card ▸ Default graphs, Default display, each confirmed; Global ▸
- *Remove all added graphs* is now *Default graphs*: the graphs added from the card removed, the YAML's kept as they were changed
- New *Default display*: back to the YAML — the graphs added from the card removed, every change made from the card to the YAML's forgotten (their order, display, interpolation, colors, splits, hidden curves, points), and the YAML's time range. Saved as any change: the last one to speak, it reaches the other devices for what they share — a hidden curve and its points stay each device's own
- *This card ▸* is now *Card ▸*, *All cards ▸* now *Global ▸*
- Each is confirmed in a submenu over *Card ▸*, right-aligned on it: *Confirm* / *Cancel* — Cancel marked, so that Enter or Escape changes nothing — rather than the browser's dialog; the info panel switched on or off in *Global ▸* too
- The graphs are built from the entity list by one function, at first display and on going back to the YAML (`_buildGraphsFromStore`)
- Tests: Cancel, Enter, then Confirm; the graphs added gone, the YAML's changes kept (Default graphs) or forgotten with the time range (Default display), here, after a reload and on another device

### Fixed — every gesture in every layout
- A card without any entity selector (`uiLayout: { selector: hide }`, `look: mini`) had no menu of an entity nor of a graph: they were built with the selector. A long-press on a label, on the ⠿ zone, now opens them there too (`#hm_0`, their own place)
- On a narrow card, a timeline's handle, in its box over the rows, was no longer picked: the controls were only looked for above the plot area. On their box, they are now, wherever it is drawn
- Tests: suite `modes` — every gesture (the padlock, the menus of a graph, of a curve, of a timeline's row, the Y axis, a value's tooltip and points, the hover, the time, the split and the merge by the chain icon, a curve and a graph moved) with a mouse and a finger, on a card at full width and on a narrow one; and on `look: mini`

### New — a bar graph's bars by week; its intervals named shortly
- *Week* in a bar graph's interval selector (`interval: weekly` in the YAML), a week from Monday, as Home Assistant's statistics count it — between *Day* and *Month*
- The intervals named as what they are, in every language: *10 min*, *Hour*, *Day*, *Week*, *Month*, *Raw* (*Heure*, *Jour*, *Semaine*, *Mois*, *Brut*), rather than *Hourly*, *Daily*, *Monthly*, *Raw line* (*Par heure*, *Par jour*, *Par mois*, *Courbe brute*)
- The intervals in one table (`BAR_INTERVALS`: the code saved, the YAML name, the label, the length and start of a bar); a code saved before keeps its meaning (*Week* is saved as 5)
- Tests: `interval: weekly` — a bar each week, from Monday; *Day* picked: a bar each day, saved

### Changed — the options menu as wide in every language as in French
- Its new and shortened lines translated as short: *Export* (de, nl, sv, sk), *Eksport* (pl, da), *Historie* (nl), *Карта* / *Общие* (ru), *Ogólne* (pl), *Všetky* (sk), *Gráficos* / *Vista por defecto* (es), *Predvolený pohľad* (sk), *Исходные графики* / *Исходный вид* (ru); the confirmation's *Yes* / *No* in the languages where *Confirm* / *Cancel* were wider (de, es, nl, pl, sv, da, ru)
- Tests: each menu's widest line, in every language, no wider than in French

### Changed — the export submenu says what it exports
- *Export ▸ History* (the history of the entities shown, over the time window shown) and *Export ▸ Statistics* (their long-term statistics), rather than *Export as CSV* and *Export statistics as CSV*: the format is in the documentation

### Fixed — the point hovered as large as a point shown
- Hovering a value of a curve whose points aren't shown drew its point smaller than a point shown: filled only, without the border a point has. It is now drawn as a point shown — its style, its border — so there are two sizes only: the points, and the one the tooltip shows
- Tests: the point hovered covers as many pixels as the same point shown

### Fixed — the tooltip as far from its point on the left as on the right
- On the left of its point, the tooltip stood too near (its arrow on the point) or too far, depending on the font: it was placed by the width Chart.js measured for its own drawing, not by its real one. It is now placed by its real size, as far from the point on either side
- Tests: the gap between the point and the tooltip, on its right and on its left

## [v1.2.15] - 2026-10-12

### New — the point hovered
- Outside the tooltip, hovering a curve's value — with a mouse, or a pen above the screen — shows its point alone (a diameter of the line width + 2 px), when the curve's points aren't shown; picked as everything else (the nearest, unless about halfway between two). No tooltip opens
- Chart.js: `hover.dotOnHover` (plugin `hecHoverDot`)
- Tests: a hover on a value shows its point, beside it none; none in the tooltip mode, nor on a curve showing its points

### Changed — a graph's menu opens on Display; a menu reopened soon opens where it was
- A graph's menu opens with its *Display* submenu open, as an entity's does (it opened on *Layout*)
- A menu reopened less than 10 s after it was closed opens the submenu it had open, rather than its default one — an entity's type menu, a graph's, the options menu. A new entity's type menu always opens on its display types
- Handy to try the interpolations one after the other: a long-press on a curve's label, an algorithm picked, a long-press again — *Interpolation* is open
- Tests: a graph's menu opened on Display; reopened at once, on the submenu it had open; 10 s later, on Display; an interpolation picked, the menu reopened on Interpolation

### Fixed — points shown: the point clicked small again after the tooltip, Alt's points gone with the pointer
- With the points shown — by `showPoints`, a long-press or Alt — the point the tooltip showed vanished once the tooltip's reading time was over; it now goes back to the size of the other points
- With Alt held, leaving a graph from its legend, its Y axis or its ⠿ zone straight onto another graph left its points shown: those zones didn't tell the graph the pointer had left. They do now — and going from the graph into one of them isn't leaving it
- Tests: the point clicked small again once the reading time is over (the YAML, a long-press, Alt); Alt's points over the Y axis and the legend, gone once the pointer leaves the graph, from its legend straight onto another one too

### Changed — a curve hidden, and its points shown, kept on this device only
- A curve hidden from its legend (`hidden`) and a curve's points shown or not (`showPoints`, set by the YAML or a long-press) are kept on this device only, as its persistence options say — never taken from another device, even with `enable_multidevice_persistence`: what you hide or show to read a graph belongs to the screen you read it on. The YAML or the device, the last one to speak still wins; everything else (types, colours, the time range…) stays synced
- `src/card-storage.js`: one table, `ENTITY_FIELD_SCOPE`, says for each field whether it follows the devices or stays local
- Tests: a long-press's points and a hidden curve kept after a reload, not on another device

### Fixed — no more hundreds of labels on the time axis at first display
- When the card was displayed, for a moment the time axis of every graph spanned a whole day, ticked for the window shown — every few minutes for a window under an hour: hundreds of labels over each other, until the window was set. The graphs were built before the time window was known; it is now known before, and their time axis has it from the first drawing
- Tests: from the first drawing, the time axis shows the window (30 min), with a few dozen labels at most


### New — the tooltip of the curve clicked; its points shown by a long-press
- A click or a tap near a curve — not necessarily on one of its values — puts that curve in the tooltip mode: its value nearest the pointer is shown, and follows the pointer. A click near another curve adds it: several curves show their values together. Leaving the curves, or a click outside them, ends it; a click beside the curves changes nothing. On bars and timelines, the bar or the state clicked (or just beside it)
- A long-press (or a right click) near a curve shows all its points, or hides them — saved with the curve, as its `showPoints`. Also *Show the points* / *Hide the points* in the *Layout* submenu of a curve's menu, and of a graph's (all its curves)
- *Lock the Y axis* moved into the *Layout* submenu of a graph's menu: no option of its own in the menu itself
- The points: as wide as the line plus 2 px (Alt's, and `showPoints: true`); the one the tooltip shows, 2 px wider than the points shown (a number in `showPoints` is still their radius)
- Chart.js: the payload's `curveIndex` / `curveBetween` (contact gestures on the plot area); `_hecCurveAt`, `_hecElementAt`; the tooltip mode a list of curves
- Tests: suite `points` — a long-press and a right click on a curve, of two curves the one under the pointer, the dead zone between two, two curves on top of each other, the Layout submenus, Alt's points, a finger; the tooltip of one curve then of two, beside the curves, leaving them

### New — one picking rule, for every small target
- A label, a button, a curve, a bar, a state: picked when touched just beside it (within the pointer's precision, a gesture setting below), never in the middle third between two (the dead zone grows with the gap between them — it was 4 px whatever the gap). From above or below two close curves, the one on that side is picked; two on the same pixel are one place, the one drawn on top
- The chain icon, the ⠿ / padlock zone and the legend's labels are picked together, as one set of small targets; the toolbar's small buttons (`<`, `>`, −, +, the magnifying glass) too — a click just beside one is on it
- Tests: a click beside a toolbar button

### New — gesture settings, for every card
- How long a long-press lasts, and how precise a pointer is — for a mouse or a pen, and for a finger: `gestures:` (`longPress`, `longPressTouch` in ms, 200 to 2000, default 500; `precision`, `precisionTouch` in px, 2 to 40, default 8 and 12), or *All cards ▸* in the options menu, entered right there and kept within bounds. For a less steady or slower hand
- One duration and one distance used everywhere: the long-press (it was 600 ms), the delay between a release and a second press for a double-click or a tap-then-drag (it was 400 ms between the two presses), the time the page doesn't scroll after a tap on a draggable zone (it was 500 ms); the precision for every drag, every "same place" (it was 10 px) and every target picked (it was 12 px)
- Like the info panel's switch: for every card and info panel of the page, the last one to speak — a card's YAML, the menu on any device — winning, always kept on every device whatever the card's persistence options (the info panel's switch already was: now tested)
- Chart.js: `Chart.defaults.global.gestures` (`{ mouse, touch }`, each `{ longPressMs, slop }`)
- Tests: suite `settings` — the menu, the bounds, a long-press and a drag by the values set, kept after a reload and on a new device, the YAML then the menu speaking, another device changing them, the info panel's switch on a new device

### Changed — the options menu in submenus
- *Export ▸* (CSV, statistics), *This card ▸* (remove the added graphs), *All cards ▸* (the info panel, the gesture settings); arrows, Enter or → to open, ← or Escape to go back

### Changed — the entity selector marks the entities with attributes
- An entity whose attributes can be shown — a click opens their submenu — is marked ▸, as every menu line opening a submenu
- Tests: ▸ on an entity with attributes, not on one without

### Fixed — only a click or a tap opens the tooltip
- The tooltip opened as soon as a finger or the mouse button went down on a curve: the start of a swipe moving the time or scrolling the page, of a drag with the mouse opened it (1.2.14 only closed it once a pinch's second finger was down), and the tooltip mode stayed on after. It now opens on a click or a tap only — released without a drag, a pinch or a long press; 1.2.14's closing at the second finger is gone
- Chart.js: the tooltip mode is set by the click the gesture detector resolves (`_hecTap`), no longer at the press — and by a pen's tap the browser takes over (cancelled within the tap distance, alone, without a long press), as some apps do
- Tests: a press on the curves opening nothing until released, a drag from them none (mouse); a pinch and a horizontal or vertical swipe started on a curve, no tooltip during or after them, a tap after a pinch opening one

## [v1.2.14] - 2026-10-11

### Fixed — a pinch doesn't open the tooltip
- The first finger of a pinch, landing on a curve, opened the tooltip as a tap would, and the tooltip mode stayed on after the pinch. Once the second finger is down, it's a pinch: the tooltip goes and the tooltip mode ends; a tap on the curves opens it again
- Tests: a pinch started on a curve, no tooltip during or after it, a tap after it opening one

### Changed — zooming in real time keeps the present on the right
- In real time (the present shown, the window following it), the time range selector and the + / − buttons now keep the present on the right: the window zooms from its end, and keeps following the present. Looking at the history, they keep the middle of the window, whatever the duration — before, up to 24 h they kept the middle even in real time (the present went out on the right), and beyond 24 h they kept the end even looking at the history
- The mouse wheel (Ctrl) keeps the present on the right in real time when the pointer is in the right 10 % of the plot area; a pinch, when a finger is in its right 20 % at its start or at its end. Elsewhere they zoom around the pointer or the fingers, and the window stops following the present
- A zoom that takes the present out of the window now stops following it (it went on following it after a wheel zoom)
- Chart.js: `zoomX` and `panX` say where the gesture comes from (`source`: wheel, drag or pinch) and where its pointer or fingers are, at its start and now (`pointerFactors`, `startFactors`)
- Tests: the buttons and the selector in real time and in the history (48 h as 3 h), the wheel and a pinch on the right and elsewhere

## [v1.2.13] - 2026-10-11

### Fixed — the padlock keeps the Y axis where it is
- A click on the padlock lit it, but didn't lock anything: the Y axis kept following the data, so panning or zooming the time rescaled it. Locked, each Y axis now keeps the range it shows; released, it gets its own back. (A Y axis moved or zoomed by hand was already kept)
- `ylock: true` in the YAML no longer stopped the Y axis from being moved or zoomed by hand (a drag on the Y labels, a two-finger pinch, Shift + drag or wheel): it is applied again. The padlock still works
- Tests: the padlock clicked, the Y range kept when the data changes, followed again once released; `ylock` refusing a drag on the Y axis
- All the card's, graphs' and entities' options checked: each one read is used — `ylock` was the only one lost on the way

### Fixed — angles among the attributes: the wind direction is one, the sun's elevation isn't
- A weather entity's `wind_bearing` had no unit (Home Assistant gives none), so it wasn't seen as an angle: a wind around the north was drawn through 180°. It is now in `°`, circular, and offered as direction arrows
- An attribute in `°` was always taken as an angle that goes round, the sun's `elevation` (from -90 to 90) included: around the horizon, -5° was drawn as 355°, and it was offered as arrows. An attribute in `°` is now circular only when its name says it's a direction (`bearing`, `direction`, `azimuth`, `heading`, `yaw`, `wind_dir`), as lowpass_dt does for its attribute sources; `measurement_angle` still suffices. An entity's own state is unchanged
- Tests: `wind_bearing` and the sun's `azimuth` circular and offered as arrows, the sun's `elevation` a curve

## [v1.2.12] - 2026-10-08

### Fixed — Alt held: the tooltip shows the point under the pointer, not the whole curve ([#113](https://github.com/Cook23/history-explorer-card/issues/113))
- With Alt held over a curve, the tooltip listed every value of the curve at once, as many rows as samples. Holding Alt also switched the graph's hover to the whole curve — what the original card used to show the samples; they are now drawn on their own, and the hover and its tooltip stay on the point under the pointer
- Tests: Alt held with the tooltip open, the samples are shown and the tooltip shows one point

## [v1.2.11] - 2026-10-06

### Fixed — a curve's tooltip: its reading time, and its point fading out with it
- The tooltip of the curves closed after about 1 s, whatever its text: its words were counted once it was shown, when there was nothing left to count. It now stays 1 s plus 0.5 s per word of its rows, as the other messages
- The point it showed stayed highlighted once the tooltip had gone, until a click elsewhere. It now fades out with the tooltip — when the tooltip's time is up, and when the pointer leaves the curves
- Tests: left still, the tooltip stays its reading time, then fades out with its point

## [v1.2.10] - 2026-10-06

### New — an attribute's unit, as Home Assistant shows it
- An attribute is now in the unit Home Assistant shows it in, from its frontend's tables:
  - on a weather entity: `temperature_unit` for `temperature`, `apparent_temperature`, `dew_point` and `templow`; `wind_speed_unit` for `wind_speed` and `wind_gust_speed`; `pressure_unit`, `visibility_unit` and `precipitation_unit` for their own; `%` for `humidity`, `cloud_coverage` and `precipitation_probability`
  - on any other entity, the temperatures (`temperature`, `current_temperature`, `target_temp_high`, `target_temp_low`, `min_temp`, `max_temp`…) in the temperature unit of Home Assistant — a thermostat's had none
  - by domain: a climate's or a humidifier's humidities, a cover's or a valve's position, a fan's `percentage`, a sensor's `battery_level` in %; a light's color temperature in K or mired; the sun's `azimuth` and `elevation` in °
- A light's `brightness` (0–255) and a media player's `volume_level` (0–1) are converted into %, as Home Assistant shows them: the curve, the selector and the tooltip
- Otherwise, as some integrations give them, an attribute `X_unit` is the unit of every attribute with `X` in its name, the longest `X` when several match
- The value's own unit (`45 %`) and `unit:` still win; the entity selector's submenu shows the unit after the value (`Wind gust speed (0 km/h)`)
- An attribute `X_unit` is a unit: never offered in the submenu, even when no attribute goes with it (`visibility_unit`, `precipitation_unit`); nor are `access_token` and `token`
- Tests: a weather entity and a light as Home Assistant gives them; a thermostat without a temperature unit

## [v1.2.9] - 2026-10-06

### New — values over a graph, a compact look: replacing mini-graph-card
- `showState`: each curve's value now, in large, in its color, over the graph; `showStats`: its `min`, `average` and `max` over the window shown, the min and max with their time — from its history, the average weighted by time, recomputed as the window moves. At every level (card, entityOptions, graph, entity)
- `showGrid: false` (no grid lines), `yLabels: inside` (the Y labels inside the plot, which takes the whole width), `fill: fade` (the curve's color fading out downwards — `deps/chart-hec.js`: dataset option `hecFillFade`)
- `look: mini`: the look of mini-graph-card at once — the card's own options still win; the time can still be panned and zoomed. README_Full: how each mini-graph-card option translates

### Fixed — a default fill on a curve with its own color
- A curve given its own `color` ignored the `fill` set on the card, its graph or in entityOptions (it was always left transparent); it takes it now, unless it sets its own


### New — the same curve in several graphs
- In the YAML, the same entity (or attribute) in several graphs is a curve in each, each with its own options, saved on its own; twice in one graph, shown once (a warning in the console) — before, it was dropped silently, and a graph left empty disappeared
- From the entity selector, an entity already shown is still said and its graphs outlined, then a choice: *Cancel* (pre-selected) or *Create a second curve*, through the type menu, in a graph of its own
- A curve dropped or pasted onto a graph already showing it is refused, saying so
- Each curve has a key (`keyOf`: its series, then `#2`… for a second one) — the entity store, the persistence and the menus go by it; saved cards read as before

### New — attributes: units and colors
- An attribute holding a number followed by a text that isn't one (`45.2 %`) is that number, in that unit
- `color` can read an attribute: thresholds with `entity` and `attribute`, or an attribute holding the color (`color: climate.salon.led_color`)


### New — an entity's attributes as curves
- `attribute:` on a YAML entity shows that attribute instead of the entity's state (also written `entity: climate.salon.current_temperature`); the same entity can be shown several times. A number is a curve, anything else a timeline, named `entity : attribute` (the colon tells an attribute from an entity); `unit:` gives it a unit (Home Assistant gives none)
- The entity selector: an entity with attributes that can be shown opens a submenu first, as the type menu's submenus — *Value* (its state) pre-selected, then each attribute with its current value
- The history of an attribute is asked with every change of its entity's attributes, only for the entities with an attribute shown; an attribute has no long-term statistics (its curve covers what the history keeps)

### New — Display and Interpolation in the graph menu
- The graph menu offers *Display ▸* and *Interpolation ▸*, as the type menu does, for all the graph's curves at once — the same actions at every level, as for the YAML options. *Display* lists the types that fit every entity of the graph, the one they all share in bold; chosen, each entity is shown that way and saved with it, and the graph stays one graph in its place. *Interpolation* applies to the curves in *Curve* or *Smart* mode

### Changed — a short title for the graph menu
- The graph menu's title is the graph's `title`; without one, the first two words of each curve's name (a word: two letters or digits at least, as for a message's reading time; '...' when the name goes on), each start once — instead of every curve's full name, which could make it very long

### Changed — the cut and paste buttons picked as the labels are
- A click just beside one of a graph's buttons during a cut (📋, ↓, ↑) counts as on it; about halfway between two, nothing happens and the cut goes on — it was taken as a click elsewhere, which cancelled it. A click clearly away from them still cancels. The same picking rule as the labels, shared by both

## [v1.2.6] - 2026-10-06

### New — a graph's menu, cut and paste
- A long-press or a right click on a graph's lock+handle zone opens its menu — the same zone where a click toggles the lock and a drag moves the graph: *Lock the Y axis* / *Unlock the Y axis*, and *Layout ▸* with *Merge back*, *Cut* and *Delete the graph* (a graph added from the card)
- *Cut* in the *Layout* submenu of a curve's or an entity's type menu, and of a graph's menu: every graph's zone then shows where it can go instead of the handle and the padlock — 📋 for a curve (pasted at the end of the legend), ↓ 📋 ↑ for a graph (inserted below or above — by a click, or a swipe down or up on them); a place refused is struck through in red and says why; ✂ where it was cut from; a click elsewhere, Escape or ✂ cancels. Pasting does exactly what a drop there does
- `deps/chart-hec.js`: the option `handleButtons` (buttons drawn in the lock+handle zone, a click reaching `customEvent` with `handleButton`), the payload's `yAxisLocked`, the public `hecSetYAxisLocked()`, a swipe on the buttons reported in `dragend` (`swipe`) (`deps/Chart Custom.js.md` §0, §1, §2, §5, §8)
- Tests: new suite `graphmenu`

### Changed — the type menu shows which submenu is open
- The item whose submenu is open (*Display*, *Interpolation*, *Layout*, *Tests*) is in bold, and only it; back to the menu, none is
- Tests: the open submenu's item in bold, another one opened, back to the menu

### Fixed — a curve dropped onto the first graph of a linked block
- The graph it joined was rebuilt after the whole block instead of in its place: the block's graphs swapped. The graph left by the curve had the same problem
- Tests: a curve pasted into the first graph of a block (`graphmenu`)

### Fixed — the min/max band shown as soon as its values arrive
- The min and max of `showMinMax: history` / `states`, asked in parallel with the history, drew nothing when they arrived after it: the band only appeared at the next refresh

### Code — the cursor line and the min/max band in Chart.js
- The two Chart.js plugins left in the card (`src/history-chart-vline.js`) moved to `deps/chart-hec.js` as `hecCursorLine` and `hecMinMaxBand`, with the other drawing plugins. The cursor line no longer reads the card's configuration nor walks its graphs (`chart.callerInstance`, now gone): the card gives it `show`, `shared` and `color`, and Chart.js finds the charts of the same card by their `dragScope`, as a drag does (`deps/Chart Custom.js.md` §1)
- The info panel's guard renamed `_hecInfoPanelHooked` (a flag on Home Assistant's element, not a Chart.js private)
- Tests: the cursor line (`auto`, `all`, `hide`) and the min/max band, which had none

## [v1.2.5] - 2026-10-06

### Changed — a curve dropped onto any line or bar graph
- A curve's label dropped onto another line or bar graph is moved there whatever its unit: lines and bars mixed, a graph defined in YAML included, in or out of a group of linked graphs. Only the display type refuses a drop (a curve onto a timeline or arrowline graph, a timeline entity onto a line or bar graph). Adding an entity is unchanged: `combineSameUnits` only joins compatible units
- A drop is saved only when the placement of both graphs is (`entities` persistence): a curve dropped onto a graph defined in YAML, or taken out of one, is saved where it was before, so a reload brings both graphs back as they were, without a duplicate or a lost curve; dropped back into its own graph, it's saved there again
- `EntityStore.placementOf` and `savedList` (the list saved, each curve dropped without saving at its placement before the drop); `_persistedFieldSets` shared by the reading of the saved state and the drop
- Removed: the unused translation `ui.menu.type_static`
- Tests: a curve dropped onto a YAML graph of another unit, then back; dropped onto a graph below then merged with one above; reloads after a drop from a dynamic graph onto a YAML one, from a YAML graph onto a dynamic one (no duplicate), between two dynamic graphs (saved)

### New — `yAxis` on a graph and on the card
- `yAxis` (`left`, `right`, or `auto`: by unit, the default) can be set on the card, on a graph (directly or under `options:`), in `entityOptions` and on an entity — the most specific winning. `yAxis: left` on a graph keeps all its curves on one Y axis, whatever their units; on the card, every graph; an entity's `yAxis: auto` brings back the choice by unit
- Resolved when the graph is drawn, never copied onto the entity (`_resolveYAxis`): a curve dropped onto another graph takes that graph's setting
- Tests: `yAxis` on a graph, under its options, on the card, an entity's own winning, `auto`, a curve dropped out of a graph set to `left`

### Fixed — Alt and Shift + drag, as in 1.1
- Alt (Option on Mac) held while moving over a graph shows every sample of its curves again; moving without it, or leaving the graph, hides them. Lost in the 1.2 rewrite
- Shift + drag moves the graph both ways again — the time and the Y axis together; it only moved the Y axis
- `deps/chart-hec.js`: the samples shown by the plugin `hecShowSamples` (`_hecSetShowSamples`); the Shift drag also goes to `panX` (`deps/Chart Custom.js.md` §3)
- Tests: Alt shows and hides the samples, Shift + drag moves the time and the Y axis

### Fixed — `recordedEntitiesOnly` in any time zone
- The entity selector limited to recorded entities asked Home Assistant for the last hour without its time zone, read as UTC: ahead of UTC, it asked for an hour still to come

### Code — the card's state split by role
- `src/history-explorer-card.js` keeps the card, its life cycle and content; the state's methods move, unchanged, to modules of their own: `card-config.js` (options applied, entity queries, graphs from the YAML), `card-timerange.js` (the time window and the time axis), `card-graphs.js` (charts created, axes, display order, linked graphs), `card-toolbar.js` (the toolbars' HTML and layout), `card-selector.js` (the entity selector, taken out of `card-menus.js`); the history update goes to `card-history.js`, the persistence scopes to `card-storage.js`. `ARCHITECTURE.md` updated
- `addGraph` takes its options by name (`{ color, before, groupId, entry, ... }`) instead of nine positional arguments; `newGraph` builds the chart from `_chartData` (`_curveDataset`), `_chartYAxis` and `_chartTooltips`
- A curve dropped without saving is saved back at its exact place, even when the curve before it has been removed since (right after the nearest one before it still in its group); the fields the card keeps on an entry (`colorSet`, `paletteColor`, `unsavedFrom`) are described in `history-entity-store.js`
- Tests: the new modules are linted; the place a curve dropped without saving is saved at (store)

### Code — long functions split
- `addGraph`: the entity's options in its graph (`_optionsInGraph`), its display defaults (`_applyEntityDefaults`), the graph it joins (`_combineTarget`), a free color there (`_freeColorIn`), a new graph's place (`_newGraphIndex`) and element (`_graphElement`)
- `readLocalState`: the saved sources read (`_readSavedSources`), then the last one to speak resolved for the entities (`_resolveEntities`, `_resolveEntity`), the time range (`_resolveTimeRange`), the info panel's switch (`_resolveInfoPanel`, `_registerInfoPanelDefault`); the card-level persistence of a category in one place (`_cardPersists`)
- `buildChartData`: a curve's points (`_lineSamples`, its min/max band in one place: `_withMinMax`), a bar entity's bars (`_barSamples`), a timeline's rows (`_timelineRows`); how an entity is drawn and its circular values moved from `card-gestures.js` to `card-datasets.js`
- One rule for the type an entity is shown as when nothing sets it (`baseTypePure`: a YAML entity, the info panel), written three times; the requests to Home Assistant's recorder built in one place (`historyRequest`, `statisticsRequest`), written five times in three files
- One way to rebuild a graph from its entities (`_rebuildGraph`, moved to `card-graphs.js`): used by the merge of linked graphs, the bars ↔ raw curves switch and the type change, which each had a copy; the entity selector's messages placed in one place (`_selectorTooltip`, five copies); the theme (dark or light, labels, grid, cursor line) applied in one place for the card and the info panel (`applyTheme`)
- `deps/chart-hec.js`: a long-press under way called off in one place (`cancelLongPress`, six copies); the info panel's injection code reindented
- Comments naming functions or parameters that no longer exist brought up to date; the contract (`deps/Chart Custom.js.md`) speaks of the card's modules, no longer of one file; `tests/README.md` lists the `colors` and `yaxes` suites; the feature overviews (`FORK_DESCRIPTION*.md`) brought up to 1.2: the drop rules, the two Y axes, colors held by entities, the info panel on every page, touch, pen and tooltip, the type menu's submenus and right click, Alt and Shift
- Tests: a curve dropped where its color is taken — a free color when the card picked it, kept when it is set; `recordedEntitiesOnly` asks for the last hour with its time zone and lists what it finds (the mock answers a request without an end, until now, as Home Assistant)

## [v1.2.4] - 2026-10-05

### New — two Y axes on a graph
- A line or bar graph has up to two Y axes, one per group of compatible units: the first group on the left, the second on the right, each with its own scale, title, SI conversion (W and kW: one unit) and circular labels. With more than two groups, one shared axis without a title, as before
- A graph that mixes exactly two groups of units — energy bars and a power curve, a power and a temperature — now shows them on two axes (it used to be one axis without a unit)
- An entity's `yAxis` (`left`, `right`; on the entity or in `entityOptions`) puts it on that side whatever its unit
- The curves of the right axis are marked with a small arrow ▸ in the legend; `ymin` / `ymax` / `ystepSize` apply to both axes
- Linked graphs keep the same room on the right when one of them has a right axis: their time stays aligned
- The min/max band (`showMinMax`) is drawn on its curve's own axis; circular labels are per axis (a wind direction on the right axis wraps around, a power on the left doesn't); stacked bars: those of each axis stacked in a column of their own
- Gestures: dragging the label column of an axis — left or right, mouse or tap-then-drag — moves that axis only; Shift + drag, Shift + wheel and the two-finger pinch move and zoom both axes together, each around its own middle; the padlock locks and releases both
- `deps/chart-hec.js`: every Y gesture and the lock go through `_hecValueYAxes`, `_hecYAxisSideAt`, `_hecYRanges`, `_hecSetYRanges`, `_hecReleaseYAxes`; the zone `yAxis` includes the right axis' column, which has its own touch zone (`deps/Chart Custom.js.md` §2, §5)
- Tests: new suite `yaxes` (two groups, three, `yAxis`, linked graphs aligned, a right-axis curve on its own scale, `entityOptions`, circular labels and stacked bars per axis; dragging each axis, Shift + drag, Shift + wheel, the padlock, tap-then-drag on the right axis, the pinch)

### New — the info panel on every page of Home Assistant
- Loaded through `frontend: extra_module_url` (documented: the exact URL of the dashboard resource), the card's file hooks the entity dialog's history on any page — Settings, History, a page opened directly — not only once a dashboard is shown
- The hook is always installed; whether the panel replaces Home Assistant's own history is decided at each render. Switching it on or off no longer reloads the page
- A browser where the card never ran takes the panel's state and configuration from Home Assistant's user data (once per page), and saves them
- The file can run twice (two URLs): the card is defined once, listed once in the card picker, and the dialog hooked once
- Tests: the panel off then on then off without reload, on from Home Assistant's user data, off there too, the file loaded twice

### New — thresholds on the value of another entity, states and `default` in thresholds
- Thresholds with an `entity` key compare that entity's value instead of the value shown, at each point along its history: a heat pump's power colored by its mode (`{ entity: sensor.heat_pump_mode, heat: red, cool: blue }`)
- In thresholds, everywhere: a number key is a threshold, any other key a state compared exactly as written (case included), `default` the color of every value they don't cover
- Tests: thresholds on an entity's states (with `default`, and a state not listed without one: the palette)

### New — a color held by an entity, thresholds on curves, RGB triplets
- `color` is a value or an entity holding that value — the same values everywhere: a color (any CSS color, a CSS variable, an RGB triplet `[r, g, b]`, also as text `r, g, b` or `(r, g, b)`), or thresholds on the value shown (`{ 0: blue, 20: red }`, also as text: JSON, or a dictionary as a Home Assistant template writes it). Named by its entity_id, an entity's state holds the color: the curve takes, at each point, the color that entity had then — its history is loaded with the card's, and a change of its state refreshes the graph
- Thresholds now color curves too (each point by its value), not only bars
- The color is evaluated at each point (each bar): a curve changes color on a point, its fill with it (with the transparency of its `fill`). The legend shows the color now; where no valid color applies, a color of the automatic palette
- Two curves of one graph set to the same `color` both keep it: only a color the card chose itself is changed to tell the curves apart
- `deps/chart-hec.js`: new dataset option `colorSteps` (a line whose color changes along the X axis); `deps/Chart.js`: a legend swatch takes the last of colors given per element (`deps/Chart Custom.js.md` §1, §8). `src/history-default-colors.js`: one reader for every form of a color value (`parseColorValue`, `colorForValue`); `src/card-history.js`: one read of an entity's cached history (`cachedHistory`) for the shown entities and those holding a color
- Tests: new suite `colors` (a color from an entity along its history, the legend now, thresholds on a curve, thresholds held by an entity, a triplet, no valid color, bars, the entity changing, two curves set to the same color)

### Fixed — pen: a tap with its button no longer undoes the tap before it
- In Chrome and the Home Assistant app (Android), a tap with the pen's button held reports no contact at all, only a context menu (measured with *Tests (beta) ▸ Pen events*). 1.2.3 took a context menu coming soon after a tap at the same place as that tap's second half and undid it: a tap on a label (curve hidden), then a tap with the button on it within a couple of seconds, showed the curve again. A context menu now only opens the type menu; it's ignored only right after the release of a contact whose own long press already opened it (a browser reporting it at the release)
- `deps/chart-hec.js`: `undoesClick` removed from the `longpress` payload (`deps/Chart Custom.js.md` §2)
- Tests: a tap with the pen's button (a context menu only), a tap then a tap with the button on the same label (the curve stays hidden), a long press then the context menu at its release (one long press)

### Changed — Tests (beta) ▸ Pen events: tap or swipe, and what the browser took over
- Each contact's release gives how far the tip went (from its start to its end, and the farthest) and how long it lasted; a contact the browser takes over (pointercancel) then says whether anything really scrolled, and a new check flags a contact cancelled within the tap distance with nothing scrolled (a tap the browser took over); a context menu gives the time since, and the distance from, the last contact on its zone
- One "Mark" button per trial: taps, short swipes, long press, taps with the pen's button, the button alone, hovering
- Test: the dialog's contact line (distance, duration)

## [v1.2.3] - 2026-10-05

### Changed — the browser's context menu on a label opens its type menu
- A right click on a curve label or a timeline label opens its type menu, as a long-press does; the browser's own menu never opens on a graph. A mouse's other buttons start no gesture (a right click no longer shows/hides a curve or starts a drag)
- With a pen in Chrome, a tap with the button held is reported as a plain tap, then a context menu: it opens the type menu, and what the tap did (show/hide a curve, the Y axis lock) is undone
- A long press the browser reports as a context menu before the card's own long-press delay opens the type menu once
- `deps/chart-hec.js`: the browser's `contextmenu` is a gesture source (`hecContextMenu`): during a contact, that contact's `longpress`; right after a `click` at the same place, a `longpress` with `undoesClick`; right after a `longpress`, nothing (`deps/Chart Custom.js.md` §2)
- Tests: right click on a curve label (type menu, curve not hidden, no browser menu), a pen tap with its button in Chrome

### New — the type menu's Tests (beta) ▸ submenu: what the browser or app gives the card
- Last item of the card's type menu, set apart: diagnostics run right where the card is shown — a browser, the Home Assistant app — so that users can report what each system gives the card. First one: *Pen events* (what the browser reports of a pen on a zone that scrolls like a graph and on one that doesn't: its type, hover, its button, a long press, the browser taking a gesture over), in a dialog over the page in the Home Assistant theme; its report (card version, browser, checklist, event log) is copied, or sent as a prefilled GitHub issue
- `src/card-tests.js`: the tests' registry (the submenu is built from it), the dialog they share, the pen events test; `src/version.js`: the card's version, for the reports
- Test: Tests ▸ Pen events (its dialog, a pen contact reported, closed by Escape); the type menu tests list the new item

### Fixed — pen: the tooltip closed right after the tap that opened it
- When the browser took over the tap that opened the tooltip (a slight move of the tip: the page may scroll), it reported the pen as leaving the graph, which closed the tooltip, so hovering then moved nothing. Only a pointer moving out while hovering now closes it
- `deps/chart-hec.js`: a gesture the browser takes over ends on the move of that same pointer, no longer on the tooltip's own state
- Test: a tap the browser takes over, then a hover reported as a mouse (Firefox): the tooltip stays open and follows

## [v1.2.2] - 2026-10-04

### Changed — a label is picked when touched just beside it
- A click or a touch just beside a curve's legend label or a timeline label takes that label, as if it had landed on it — unless it's clearly beside every label, about halfway between two of them, on the curves, or on a control (the ⠿ handle, the padlock, the chain icon): then it takes none. One rule for every label (`_hecPick` in `deps/chart-hec.js`), replacing the exact hit-test
- Test: the picking rule (on a label, beside it, halfway between two, far, on the curves)

### Changed — the type menu in three submenus: Display, Interpolation, Layout
- The type menu now has three items, each opening its submenu over the menu, right-aligned, level with it: **Display ▸** (the types: *Smart, Curve, Straight, Stepped, Bar, Direction, Timeline*, and *Default* for a wildcard add), open as soon as the menu opens; **Interpolation ▸** (for a curve in *Smart* or *Curve*); **Layout ▸**, from a long-press on a label: *Separate* (as a double-click on the label), *Merge back* (as a double-click on the chain icon), *Delete*. Every action of a gesture is now also in a menu
- The menu has a minimum width, so the open submenu never hides its items' names
- One markup for the card's menu and the info panel's (`typeMenuHtml`), one mechanism for every submenu (`showTypeSubmenu` / `hideTypeSubmenus`, replacing the Interpolation-only functions)
- Tests: the Layout submenu (separate, merge back, delete), the menu's width beside an open submenu; the type menu tests follow the new structure

### Changed — the tooltip opens on a click or a tap, then follows the pointer
- Hovering over a graph no longer opens the tooltip by itself. A click or a tap on the curves opens it; moving the mouse — or a pen held above the screen — then moves it, until the pointer leaves the curves or the pen moves away from the screen
- `deps/Chart.js`: new option `hover.activateOnContact` (`deps/Chart Custom.js.md` §1)

### New — pen: the barrel button as shortcuts
- Barrel button held, drag: moves a label, a graph or the Y axis right away (no tap first), or pans the time; barrel button held, tap on a label: its type menu; tip held on a label and barrel button pressed twice: as a double tap. The browser's own context menu stays off the graphs. The tip alone works as a finger, as before
- Tests: new suite `pen` (barrel drag, barrel tap, barrel double press, tip tap, the tooltip opened by a tap and moved by hovering); the mouse tooltip tests follow the new behavior

### Fixed — touch: tap then drag moved a label out of its graph instead of moving it
- Tapping a curve or timeline label, then pressing it again to drag it, took it out into a graph of its own (as a double-tap does) instead of moving it, and hid the curve: the second press was taken as a double-click as soon as it touched the screen. A double-click is now only recognized when the second press is released without a drag, as the browser itself does; and the second press undoes what the first tap did (show/hide a curve, as it already did for the Y axis lock)
- `deps/chart-hec.js`: the second press fires `dblclickdown` at once (it arms what a drag needs: the touch-action block, the Y axis pan), and `dblclick` only at its release, if it didn't become a drag (`deps/Chart Custom.js.md` §2, §5)
- Tests: tap-then-drag of a curve label and of a timeline label of a YAML graph (moved, never split, nothing hidden), double-tap of a curve label (split, every curve still shown)

## [v1.2.1] - 2026-10-04

### Merged — v1.1.48 and v1.1.49
- `scale` without `unit` only changes how a curve is drawn: the legend and tooltip show the entity's real value — see v1.1.48 below
- Curve interpolation: the `interpolation` option (monotone, steffen, makima, catmullrom) and the Interpolation submenu of the type menu; the same options at every level, every spelling accepted everywhere, the info panel's configuration included; automatic refresh on by default, at most once every 2 s — see v1.1.49 below

### Merged — v1.1.50 and v1.1.51
- The type menu's submenu named *Interpolation*, its entries named in one short word; every translation reviewed; persistence fixed for a new device and for the display type of a YAML entity — see v1.1.50 below
- A new test suite, `persistence`: every option that can be changed from the card, with and without persistence, on this device and on a new one, and the last one to speak (the YAML, another device) winning
- The Interpolation submenu drawn over the type menu, right edges aligned; *interpolation* everywhere in the documentation — see v1.1.51 below

### Changed — under the hood
- The curve interpolation algorithms are in `deps/chart-hec.js` (`helpers.hecSplineCurve`), called from the line controller through the new dataset option `hecInterpolation` (`deps/Chart Custom.js.md` §1, §8)
- The option names, their synonyms and the levels they're accepted at are in a new module, `src/history-options.js`
- The card and the info panel share one configuration reader (`applyConfig`), one reaction to new states (`onStatesChanged`) and one automatic refresh (`scheduleAutoRefresh`); submenus are placed by one method (`_openSubmenu`)
- New test suites `scale` and `options` (the options at every level, the Interpolation submenu with the keyboard, the mouse and on touch, at the screen edges and inside a shadow root, the load of the automatic refresh, the info panel)


## [v1.2.0] - 2026-10-02 — beta

> Published as a pre-release, alongside the 1.1 line: the features of v1.1.47, a new way of dragging on touch screens, and a reorganized code base. Compared with v1.1.47:

### Changed — on touch, a drag starts with a tap
- A swipe on a graph now always scrolls the page, wherever it starts. Until now, a swipe starting on a curve label or a timeline label didn't scroll the page, and one starting on the ⠿ handle moved the graph
- To drag a curve or timeline label (reorder, move to another graph), the ⠿ handle (reorder graphs) or the Y axis labels (pan the axis), tap it first, then press it again and drag without lifting your finger
- A long-press still opens the type menu
- With a mouse or a pen, nothing changes: drag directly

### New — pinch also zooms the time
- Spreading or pinching two fingers horizontally zooms the time in or out around the point between them, by the same steps as the zoom buttons; vertically, it zooms the Y axis, as before
- Moving the two fingers together still pans the time and the Y axis

### Changed — under the hood
- Every interaction with a graph (gestures, zones, touch, drag feedback, the Y axis lock) is handled in one place, `deps/chart-hec.js`, through a documented contract with the card (`deps/Chart Custom.js.md`); the card only decides what each gesture means
- The entities (which one is shown, in which group of linked graphs, in which order) are kept by one module, `src/history-entity-store.js`; the card's code is split by role (`src/card-*.js`) — described in `ARCHITECTURE.md`
- Automated tests (`yarn test`, see `tests/README.md`): every gesture with a mouse and with fingers, history, statistics, CSV export, refresh, the entity selector, the info panel, the type menu, arrowline

### Merged — everything from v1.1.42 to v1.1.47
- Smart line mode, YAML graphs whatever the units, linked graphs (split, merge, chain icon), bars and curves on the same graph, angles without jumps at 0/360 (`circular`), the multi-device sync fixes, the type menu with the most fitting type pre-selected, arrowline arrows turning by the `circular` period — see their own entries below

## [v1.1.51] - 2026-10-04

### Changed — the Interpolation submenu drawn over the type menu
- The submenu of the interpolation algorithms opens over the type menu, level with *Interpolation ▸*, its right edge on the menu's right edge: it no longer takes room beside the menu (it opened on the right of the menu, or on its left at the right edge of the screen)

## [v1.1.50] - 2026-10-03

### Changed — the type menu's submenu is named *Interpolation*
- The submenu of the interpolation algorithms, at the top of the type menu, is now named **Interpolation ▸** (it was *Reconstruction ▸*), like the `interpolation` option it sets

### Changed — the type menu's entries named in one short word
- In every language, the type menu's entries are now one short word: *Smart, Curve, Straight, Stepped, Bar, Direction, Timeline* in English (*Line smart, Line curves, Line straight, Line stepped, Bar, Arrowline, Timeline* before) — in French *Intelligent, Courbe, Droite, Escalier, Histogramme, Direction, Chronologie*

### Changed — clearer translations
- Every language reviewed so that each text says what it does where it's shown:
  - dropping a curve on a graph defined in YAML is refused with *Graph defined in YAML* (it said *Static*), and moving a graph between linked graphs with *Linked graphs can't be separated* (it said *Linked graphs*)
  - the interval selector of bar graphs: the raw curves entry is *Raw line*, as in the documentation, in every language; the intervals read *Per hour / Per day / Per month* where they read *Hour*, *Schedule* (Spanish) or *Monthly*
  - *Remove all added graphs* and its confirmation say that only the graphs added from the card are removed
  - spelling, punctuation and wording fixes (French *Désactiver*, Spanish *¿…?*, Dutch, Polish, Danish, Slovak and Russian wording), and the last English placeholders translated (Polish, Swedish and Danish *As line*)

### Fixed — persistence: a new device gets what's saved; the display type of a YAML entity kept
- With `enable_multidevice_persistence`, a device opening the card for the first time (or after its browser storage was cleared) got the YAML instead of what was saved from the other devices — the display options of the entities and the time range alike: with nothing stored locally yet, the YAML was taken as just changed, and won. It now compares the YAML with the image the other devices saved in Home Assistant, so the YAML only wins when it really changed
- The display type of a YAML entity changed from the type menu (a curve turned into bars, for instance) wasn't kept with `enable_persistence` / `enable_multidevice_persistence` — its line mode was, not its type. `type` is now one of the persisted fields, like the others

## [v1.1.49] - 2026-10-03

### New — curve interpolation: a choice of interpolation algorithms
- In `curves` and `smart` modes, the curve between two values can now be rebuilt by four algorithms, chosen with the new `interpolation` option:
  - `monotone` (default, unchanged): Chart.js' monotone cubic (Fritsch–Carlson). Never overshoots, but flat at every value where the curve changes direction or repeats a value, hence small breaks in the slope
  - `steffen`: monotone too, flat only at the real peaks and troughs, slopes weighted by the irregular spacing of the values
  - `makima`: modified Akima — follows the local trend, flat over flat stretches, no break at each small peak, hardly any overshoot
  - `catmullrom`: the smoothest, may overshoot a little around sharp changes
- `interpolation` can be set on the card, in `entityOptions`, on a graph or on an entity
- The type menu of a curve in *Line smart* or *Line curves* starts with **Reconstruction ▸**: a submenu of the four algorithms, the one in use in bold and pre-selected, navigated like the type menu (arrows, Enter; → opens it, ← or Escape goes back). The choice is saved with the entity. Same menu in the info panel, whose configuration also takes `interpolation`

### Changed — the same options at every level
- Every display option is now accepted at every level where it makes sense — on the card, in `entityOptions`, on a graph and on an entity — the most specific one winning: entity → graph → `entityOptions` → card. New:
  - on the card: `fill`, `ymin`, `ymax`, `ystepSize`, `ylock`, `stacked`, `showTimeLabels` and `height` (the height of every line and bar graph; `lineGraphHeight` / `barGraphHeight` still win over it), for every graph
  - on an entity and in `entityOptions`: `ylock`, `stacked`, `height`, `showTimeLabels`, applied to the graph the entity is shown in, like `ymin` / `ymax` / `ystepSize` already were (the graph's own value wins)
  - on a graph: its options can also be set directly on the graph, next to `type:` and `entities:` (`options:` wins if both are set)
- Every spelling an option ever had is now accepted at every level: `width` for `lineWidth`, `showSamples` for `showPoints`, `ystepsize` for `ystepSize`. Nothing changes for existing configurations
- The info panel's configuration is read like the card's: the same options with the same spellings (e.g. `lineMode: curve`, `lineWidth`, `showPoints`, `height`, and the graph options such as `ylock` at its root)

### Changed — automatic refresh on by default
- `refresh.automatic` is now `true` by default: the graphs follow the values of their entities as they change. Set `automatic: false` to turn it off

### Fixed — automatic refresh: at most one request every 2 s, never held back
- With an entity changing more often than every 2 s, the automatic refresh either never came (without `showCurrentValues`: each change postponed it) or reloaded the recent history at almost every change (with `showCurrentValues`, the default). It now reloads it at most once every 2 s, 2 s after the first change, however often the entities change

## [v1.1.48] - 2026-10-02

### Changed — `scale` without `unit`: the legend and tooltip show the entity's real value
- `scale` is used for two things: making a curve visible next to larger values, or flipping it (a negative factor), on a graph mixing units; and converting a value into another unit, together with `unit` (e.g. `scale: 0.001` and `unit: kW` for a power in W)
- Without `unit`, the tooltip showed the scaled value with the entity's own unit — a value that isn't the entity's, in a unit that doesn't match it. It now shows the entity's real value; the curve is still drawn scaled
- With `unit`, the tooltip still shows the converted value, and the current value in the legend now does too (it showed the unconverted value with the new unit)
- Angles (`circular`) with a `scale` follow the same rule

## [v1.1.47] - 2026-10-02

### Changed — the type menu: smart first, and the most fitting type pre-selected for a new entity
- The menu now lists smart, curves, straight, stepped, then bar, arrowline and timeline
- Adding an entity pre-selects (in bold) the most fitting way to show it — Enter right away adds it that way, the arrow keys first highlight it and then move through the others:
  - a state that isn't a number (on/off, text…): timeline, the only possible display — the menu offers nothing else
  - its own `entityOptions` `type` / `lineMode`, when set
  - an angle (unit `°`, or state class `measurement_angle`): arrowline
  - energy, gas, water or volume that only adds up (state class `total_increasing`, or `total` with such a device class or unit): bar
  - no unit and not a measurement: timeline
  - any other measurement: a line in smart mode, instead of curves (or the card's own `lineMode`)
- "Default", for a wildcard batch, follows the same rules for each entity

### Fixed — dropping a curve on a graph below could move that graph up
- With three curves on a graph and one of them split off below it, dropping one of the two others on the split graph moved that graph above its source. The dropped curve now joins the end of the target's group in the saved list, as a dropped timeline row already did, and the graphs stay in place

### Fixed — Ctrl+wheel could zoom the page as well as the time range
- On a fast wheel movement, the card zooms once per 150 ms and ignores the ticks in between — and those ignored ticks zoomed the browser's page. Every Ctrl+wheel tick over the card is now kept from zooming the page

### Fixed — arrowline: an angle in radians or grads pointed the wrong way
- The arrows always turned by the value in degrees, whatever the entity's `circular` period: 1.5708 rad pointed almost north instead of east. They now turn by value / period of a full turn — the entity's `circular` period (set, or detected: 360 for `°` and `measurement_angle`), 360 when it has none


## [v1.1.46] - 2026-10-01

### New — angles drawn without jumps at 0/360 (`circular`)
- A wind direction oscillating around the north (3, 2, 1, 0, 359, 358…) jumped across the whole graph at each crossing of 0/360. Angles are now drawn as a continuous curve (3, 2, 1, 0, -1, -2), placed around their circular mean; the tooltip and the Y axis labels show the real values in [0, period)
- New per-entity option `circular` (in `graphs:` and `entityOptions`, persisted like the other entity fields), same values as lowpass_dt's: absent / `null` / `none` auto-detects (unit exactly `°`, or state class `measurement_angle`: period 360), `false` never, a number or numeric string sets the period, `2pi` sets 2π; anything else, or a period ≤ 0, turns it off with a console warning
- A curve going round more than a whole turn over the time range is drawn within a one-turn band centered on its circular mean, its jumps at the band's edge drawn dashed like the smart mode's plateaus
- Line and bar graphs only (not arrowline). The Y axis labels are only wrapped when every curve of the graph is circular with the same period. `ymin` / `ymax` apply as set (what goes beyond is cut off)
- Bars of an angle no longer take a crossing of 0/360 for a counter reset
- State class `measurement_angle` is treated as `measurement` when choosing the graph type (a line, not a timeline, even without a unit)
- Limitations: long-term statistics average angles as plain numbers; the hourly min/max band of `showMinMax: history` isn't unwrapped


## [v1.1.45] - 2026-10-01

### New — bars and curves on the same graph
- A bar graph can now hold line entities too: their curves are drawn over the bars, keep their own line mode (`smart`...), aren't affected by the interval and never stack
- Happens with a YAML graph mixing both (no `type:`), when a curve's display type is changed to bars (it now stays in its graph instead of moving to a linked graph), with a drag or a chain double-click within a group of linked graphs. An entity added from the UI never joins a graph of the other type on its own
- *Raw line* in the interval selector only turns the bars into raw curves, which turn back into bars when picking an interval again (it no longer changes the entities' type)
- A mixed graph is sized like a line graph

### Fixed — hovering a bar of a mixed graph showed a curve's value
- The nearest curve point always won, even with the pointer right on a bar. Now a curve point close to the pointer wins (curves are drawn over the bars), else the bar under the pointer

### Fixed — options set on an entity inside `graphs:` were ignored
- `type`, `lineWidth` (only its `width` alias was read), `interval`, `ymin` / `ymax` and `ystepSize` set directly on an entity of a YAML graph had no effect — they worked only through `entityOptions` or the graph's `options:`
- The Y axis bounds of a graph are now taken from any of its entities (its own `options:` first), not only from the last one added — this also applied to `entityOptions`
- `full-reference-config.yaml` spelled `ystepsize`, which the card doesn't read: fixed to `ystepSize`, and `ystepsize` is accepted too

### Fixed — the interval selector could show the wrong interval
- It always showed *10 min* unless the interval came from a saved state, even when the graph was hourly (YAML `interval:` or the default)


## [v1.1.44] - 2026-09-30

### Fixed — the curves of a graph could come back in a shuffled order after syncing
- v1.1.43 saved the position of each linked graph within its block per entity: after a change synced from another device, some entities took their position from there and others kept this device's own, and the curves of a graph came back shuffled
- The order within a block of linked graphs is now carried by the entities' order, resolved as a whole like any other order

### Fixed — a change made on this device could randomly revert on reload (e.g. a display type picked from the menu)
- v1.1.43 updated this device's image of the Home Assistant user data with what it had just written there. That write is asynchronous and may land late or not at all (connection lost, page reloaded first): Home Assistant then still returned the old value, which differed from the image and was taken as a change from another device — reverting this device's own change
- The image of the Home Assistant user data is again only ever updated from what Home Assistant returns; this device's own write comes back later as an unchanged value

### Fixed — "last one to speak wins": each source compared with its own image only
- v1.1.43 made a device's first load compare YAML against what the other devices had synced through HA — mixing two sources' images. Reverted: YAML is compared with the YAML image only, so on a device's first load (no image yet) YAML has spoken there, applies, and reaches the other devices through HA like any YAML change
- A card whose YAML doesn't set `defaultTimeRange` was still treated as YAML speaking about the time range (the built-in 24 h default was compared, not what the YAML says) — an option the YAML doesn't set now never speaks

### Fixed — clearing a value (e.g. showing a hidden curve again) was never synced nor remembered
- A cleared field disappears from the saved entry, and taking a source's change over only copied the fields present: showing a hidden curve again on one device never reached the others (and could even bring the curve back hidden), and showing again a curve hidden in YAML was lost on reload
- A field missing from the saved entry is now taken over as cleared


## [v1.1.43] - 2026-09-30

### Fixed — graph-level `ymin` / `ymax` / `ystepSize` had no effect ([#34](https://github.com/Cook23/history-explorer-card/issues/34))
- Set under a YAML graph's `options:`, they were never passed on to the graph — they now set its Y axis as documented
- `ymin: 0` / `ymax: 0` now also count as a fixed scale for the padlock icon

### Fixed — `fill` set on a YAML graph entity was ignored ([#34](https://github.com/Cook23/history-explorer-card/issues/34))
- A `fill` given directly on a graph entity (typically a wildcard `entity: sensor.*...`) without its own `color` was replaced by the automatic color's fill — an entity's own `fill` now always wins
- Graph-level options left unset no longer wipe the matching `entityOptions` value for entities of that graph

### Fixed — errors logged when a data reload shrinks a graph under an open tooltip ([#30](https://github.com/Cook23/history-explorer-card/issues/30))
- Typically when opening the card from a tile card's trend graph: `...data[t.index]._view` then `e.title.length` errors
- The tooltip now re-checks its point against the reloaded data, and closes if that point no longer exists

### Changed — a YAML graph shows all its entities together again, whatever their units ([#31](https://github.com/Cook23/history-explorer-card/issues/31))
- Regression since v1.1.34: YAML graphs were split into one graph per unit family again, as before v1.1.28
- Entities of a YAML graph now always share one graph; the Y axis title is left empty when units differ, the legend and tooltip keep each entity's own unit
- Only different display types (line, bar, timeline, arrowline) can't share a graph — they are shown as linked graphs (chain icon)

### New — linked graphs can be split and merged back
- Double-click a curve (or timeline entity) label on a YAML graph: it moves to its own graph right below, still linked to its YAML graph (same group, chain icon) — whatever its unit
- Drag a label onto another graph of the same group, or double-click the chain icon, to show them together again — whatever the units, as long as the display types match
- Dynamic entities keep their behavior: a double-click takes the curve out of its group
- The chain icon now sits on the left, straddling the two graphs, so it no longer covers the lower graph's legend
- Moving a graph that belongs to a block of linked graphs elsewhere now moves the whole block, instead of breaking it apart until the next reload
- A split YAML graph (and the order of its linked graphs) is remembered following the `groupId` persistence rules

### Fixed — dynamic graphs never really got a group
- Adding an entity from the UI stored a second, hidden copy of it carrying its group, while the displayed one had none — so changing a curve to an incompatible type didn't link the new graph (no chain), and changing it back didn't return it to its graph
- It only seemed to work after a reload, because an old storage migration then put every dynamic entity into one single group, chaining unrelated graphs together
- Existing saved layouts are repaired automatically on first load

### Fixed — a device opening the card for the first time wiped the other devices' synced customizations
- With no local history yet, every YAML value looked like a fresh YAML edit: YAML won over what the other devices had synced through Home Assistant, and was then written back, overwriting it for everyone
- A device's first load now takes the synced values (where multi-device persistence is enabled), and YAML only where nothing was synced

### New — `smart` line mode: silences shown as flat dashed plateaus
- A curve while the sensor reports at its usual rhythm; during a silence, a flat dashed line at the last known value instead of a spline or diagonal bridging the gap, the curve resuming one usual interval before the next value
- Silences detected like the lowpass_dt integration: running average of the intervals (started from their median), silence beyond average + 3σ (at least 1 s)
- An ongoing silence (last value to now) is drawn the same way; the tooltip only shows recorded values
- Set with `lineMode: smart` (card, graph entity, `entityOptions`), or *Line smart* in the display type menu

### Fixed — multi-device sync of dynamically added entities
- With `enable_multidevice_persistence: none` (local memory only), entities added on another device still appeared on this one — they no longer do
- An entity removed on one device came back on the others at their next reload — a removal is now synced too (an entity this device had seen in HA and that's gone from it was removed elsewhere)

## [v1.1.42] - 2026-07-30

### Fixed — menus could appear squeezed off-screen on a new card
- A card that had never been shown before started out empty, with no graphs at all — so the card was much shorter than usual at that moment, and a menu clamped to fit within it could get pushed almost entirely off-screen
- Menus are now also clamped to the browser window itself, so they always have enough room to show properly even on a card that's still empty


## [v1.1.41] - 2026-07-29

### Fixed — tooltip sometimes not appearing on touch even though the point highlighted correctly
- The point highlight and the tooltip content used to be decided by two separate calculations, each with its own criteria for "is a point close enough here" — on a touch device, a contact that was close enough to light up the point could still be judged too far off to open the tooltip
- Both are now decided by a single calculation instead, so they always agree — this also removed a fair amount of duplicated code

### Changed — closing the tooltip now also clears the point highlight, without a fade
- The tooltip already fades out on its own after a delay; the point highlight left behind after that fade used to keep waiting on its own separate logic instead of turning off at the same time
- The point highlight now turns off the moment the tooltip actually disappears, instantly rather than fading, matching how it already behaves everywhere else

### Changed — tooltip now follows along while dragging or pinch-zooming a graph, instead of disappearing
- Dragging a graph sideways to scroll through time used to hide the tooltip for the whole gesture; it now keeps showing whichever point it was already on, updating as you drag
- Pinch-zooming vertically with two fingers already kept the tooltip visible — no change needed there, just confirmed working the same way

### Fixed — tooltip and menus could pop up outside the card, over Home Assistant's own side menu or header
- These floating elements were only ever kept inside the browser window as a whole, not the card itself
- They now stay within the card's own boundaries instead, falling back to the full window only if the card's own position can't be determined

### Fixed — the point highlight and tooltip could end up on two different graphs
- Clicking around on several graphs one after another could leave a point lit up on one graph while the tooltip showed on another — they shared the same underlying floating element and timer instead of each graph having its own
- Each graph now has its own independent tooltip element and timer, so this can no longer happen


## [v1.1.40] - 2026-07-29
- Wrong release. Pulled.

## [v1.1.39] - 2026-07-29

### Fixed — tooltip and point highlight disappearing every time new data arrived
- Both used to be re-evaluated on every chart redraw — including one triggered by fresh data coming in, with no pointer movement at all — because that redraw was never checked against whether the pointer had actually moved
- Both now only ever change on a real gesture: a contact, or a move past a small threshold. A graph redrawing because new data just arrived leaves them untouched
- Was previously making the tooltip and point highlight unreliable or effectively unusable on touch devices, and on any setup where data refreshes often

### Fixed — tooltip and point highlight vanishing immediately on touch
- Releasing a finger fires a background `pointerout` event even without any movement — a behaviour specific to devices that don't support hover — which the code was treating the same as actually leaving the graph. This closed the tooltip and cleared the point highlight the instant a finger lifted, even right after a plain tap
- That signal is now only trusted when the reported position is actually outside the graph

### Improved — the safety net that removes a tooltip left open after switching Home Assistant tabs
- Home Assistant keeps a previously-shown view cached rather than tearing it down when switching tabs, which could leave a tooltip floating on top of every other tab afterwards
- The mechanism that catches this case is now more reliable


## [v1.1.38] - 2026-07-28

### Added — shared style defaults at the graph level
- Setting `fill`, `showMinMax`, `dashMode`, `lineMode`, `lineWidth`, `showPoints`, `decimation` and `netBars` on every wildcard `entity:` pattern combined onto the same graph used to mean repeating the same options on each one
- These can now be set once under a graph's `options:`, acting as the default for every entity in that graph — an entity's own value still wins over it

### Added — `exclude` at the graph level, and wider input formats for `exclude`/`filterEntities`/`excludeFilterEntities`
- `exclude` (per-entity) and `filterEntities`/`excludeFilterEntities` now accept a plain string or a list of plain strings, in addition to the existing `{entity: ...}` object form — all forms are mixable in the same list
- `exclude` can now also be set once under a graph's `options:`, applying to every wildcard entity in that graph — it combines with (rather than overriding) each entity's own `exclude:`, the one exception to "most specific wins" in this release

### Added — the same style defaults, once for the whole card
- `dashMode`, `netBars`, `interval`, `showMinMax` and `showPoints` can now also be set once at the card's root level, the same way `lineMode`, `lineWidth` and `decimation` already could
- `width` remains accepted everywhere as an alias for `lineWidth`, for backward compatibility

### Changed — wildcard entities are now added in alphabetical order
- `entity:` wildcard patterns used to add matching entities in whatever order Home Assistant's own entity state object iterated them in — its entity creation order, which carries no logic a user could rely on
- Matches are now added in natural alphabetical order instead (e.g. `sensor.power_2` before `sensor.power_10`), matching how a user actually names their entities with intent

### Fixed — malformed YAML in `graphs:` could blank the whole card instead of just the broken part
- A per-entity `exclude:` given as a plain string list (rather than the `{entity: ...}` form) reached a function expecting the object shape, threw, and took down the entire card's graph construction with it — with no error shown anywhere
- `graphs:`, each graph's `entities:`, and each entity's `entity:` are now validated on the way in; a malformed value is logged to the console and that one entry is skipped, leaving every other graph and entity on the card working normally


## [v1.1.37] - 2026-07-27

### Added — a blue/dashed-red border on the entity type menu's title
- The menu already showed which entity it applies to; it now also borders that line the same way drag targets are already marked elsewhere — solid blue when it's about to add a new entity, dashed red when the entity is a duplicate, no border when opened by long-pressing a label

### Added — a preview of the add/duplicate tooltip while browsing the entity dropdown, before committing to a selection
- Resolving an ambiguous or duplicate friendly name used to mean picking it and finding out afterward
- Hovering an entry with a mouse or pen, or moving the keyboard highlight onto it, now shows the same "add"/"already exists" tooltip that used to only appear after the pick. Touch shows it as the finger moves, while the tap itself still makes the actual selection

### Fixed — two long-standing bugs the changes above ended up triggering
- A floating tooltip could pile up several copies of itself instead of replacing the previous one — every tooltip lives inside the card's shadow DOM, but the lookup was starting from the page's own document, which never found it and created a new one each time. This bug was already present before this release; it just needed frequent enough tooltips to show up, which the preview feature above provided
- The entity dropdown, type menu, and export menu could anchor themselves against the wrong reference point and end up positioned off-screen or clipped — also already present before this release, previously masked by conditions that happened not to trigger it. The info panel's own type menu was brought in line with the same fix so it isn't left out


## [v1.1.36] - 2026-07-26

### Fixed — entity selector, its dropdown, and the type/export menus breaking after any hover tooltip appeared
- A fix in v1.1.35 anchored the hover tooltip by forcing `position:relative` onto whatever element happened to be its target's parent — for the entity selector's input, that parent is the same wrapper that also holds the entity dropdown, the type menu, and the export menu's toggle. Forcing that style onto it silently changed what all of those had been positioning themselves against, so the very first tooltip shown left the selector field invisible and the menus stuck behind the graphs or in the wrong spot from then on
- The tooltip now anchors against `offsetParent` — the real positioned ancestor the browser already resolves — the same approach the dropdown and menus were already using safely; nothing else's style is ever touched

### Added — a "Delete" option in the entity type menu, reachable by long-pressing a legend or timeline label
- Removing a single entity from a combined graph used to require splitting it into its own graph first, then deleting that graph separately
- Long-pressing an entity's label now opens the type menu with a "Delete" option at the bottom — removes just that entity, rebuilding the graph with whatever else remains (or removing it outright if it was the only one)

### Changed — the entity type menu is now shown for every entity, including non-numeric ones
- A non-numeric entity (its only valid representation is a timeline) used to skip the type menu entirely and get added or have its type changed directly, with no way to back out of that
- It now goes through the same menu as everything else, just reduced to the timeline option (and Delete, when opened via long-press) — clicking outside or pressing Escape cancels it the same way it does for every other entity
- The menu's first line now shows the entity ID it applies to (a `*` for a wildcard match with several entities)

### Changed — keyboard navigation in the entity dropdown, type menu, and export menu now behaves identically
- Each of the three menus had its own slightly different Escape/Enter/arrow-key handling — the export menu had none at all, and pressing an arrow key for the first time in the type menu could jump straight past the already-selected option instead of landing on it
- All three now share one navigation behavior: arrow keys move a highlight that starts on whatever's already selected, Enter activates the highlighted item, Escape closes and cancels


## [v1.1.35] - 2026-07-26

### Fixed — hover tooltip staying on screen forever, visible on any HA view
- The tooltip was a floating DOM element attached to `document.body` (or the info panel's own dialog), positioned once per hover with fixed viewport coordinates — nothing ever cleared it beyond a fresh hover redrawing it, so switching HA views while one was showing left it stuck on screen indefinitely, visible over whatever view was opened next
- It's now anchored as a child of the graph's own canvas wrapper instead, using `position:absolute` rather than `position:fixed` — it's torn down along with the graph itself when HA discards the view, and it now scrolls, pans, and follows live data updates together with its graph natively, with no scroll listener needed
- An `IntersectionObserver` on that same anchor is the remaining safety net: if the graph scrolls out of view without being removed from the DOM, the tooltip is destroyed outright rather than drifting off-screen and silently reappearing, stale, if the user scrolls back

### Changed — hover tooltip and label tooltip now share one consistent fade behavior
- Both floating tooltips (chart hover tooltip, and the short label tooltip used for add/duplicate/type-mismatch notices) now go through the same fade-in/fade-out lifecycle instead of two different ad-hoc treatments — appearing and disappearing with the same 1.5s opacity transition, timed to how much text is actually shown, everywhere either of them is used
- The hover tooltip in particular used to vanish abruptly the instant the pointer left a graph; it now fades out the same way as everything else

### Fixed — touch/pen leaves the hover tooltip stuck open with no equivalent of a mouse leaving the graph
- Chart.js's own event list doesn't include `touchend`, so lifting a finger or stylus off the graph never cleared the active hover state the way moving a mouse away does — the tooltip had no trigger to ever start fading
- The card's own `pointerup` handler on the canvas now starts the same fade countdown in that case

### Added — `excludeFilterEntities`
- `filterEntities` had no way to drop one specific entity that a broader wildcard pattern would otherwise still pick up
- `excludeFilterEntities` takes the same string/list/wildcard syntax as `filterEntities` and is applied after it — entities matching `filterEntities` and *not* matching `excludeFilterEntities` are the ones shown

## [v1.1.34] - 2026-07-23

### Changed — `pconfig.entities` as the single source of entity data, no more duplicate copy in `this.graphs`
- `this.graphs[i].entities[j]` used to be a separate object rebuilt from scratch by `addGraph`, holding its own copy of every persisted field (`color`, `fill`, `lineMode`, `type`, etc.) alongside the real entry in `pconfig.entities` — two objects that could silently drift apart whenever one was updated without the other
- `addGraph` now resolves or creates the `pconfig.entities` entry directly and uses that same object as `g.entities[j]` — one object, one place to update, no synchronization to get wrong
- `this.graphs` remains a session-only working structure (canvas, chart instance, per-graph state), but it never again holds a second copy of anything that's actually persisted

### Changed — refresh and live interaction rebuild graphs through the exact same path
- A refresh (full rebuild from `pconfig.entities`) and a live action (split, combine, drag, type change) used to diverge in how they built and positioned graphs, sometimes producing a different result for the same underlying data
- Both now go through `addGraph` the same way, deriving insertion point, combine candidate, and `graphIndex` with the same helper functions — a refresh and a live rebuild of the same state produce the identical result

### Added — `graphIndex`, real-number display order within a solid block
- A group of several linked graphs sharing one `groupId` (e.g. after a type change makes one entity incompatible with the rest) has its internal display order tracked explicitly by this new field. `pconfig.entities`' own array order can't carry it: that array must stay stable for re-combine to keep working when a type becomes compatible again, so a separate field was needed
- Real number rather than an integer, so inserting between two existing graphs is always just the average of their two values — no renumbering needed
- Combining into an existing graph adopts that graph's value (same rule as `groupId`); a genuinely new graph is placed relative to `targetGraph` and gets the average of its two true on-screen neighbors, found by matching the *last* graph built for a given `groupId` (the right compatibility candidate in a group built in sequence) rather than the first one found

### Added — `_nextGroup`/`_previousGroup`/`_allGraphsInDisplayOrder`/`_firstGraph`/`_lastGraph`/`_isFirstGraph`/`_isLastGraph`/`_previousGraph`/`_nextGraph`
- Consistent naming for order lookups: `Group`-suffixed functions reason on `groupId` alone (a solid block is one unit, nothing inserts inside it); `Graph`-suffixed functions reason on the full `groupId`+`graphIndex` order
- `_regroupPcEntities()` added alongside — physically reorders `pconfig.entities` by `groupId` (first-occurrence order) whenever an entity's `groupId` is mutated in place without moving it, so the array itself never goes back to being interleaved

### Added — chain-link marker between graphs of a linked group
- A group of several linked graphs sharing one `groupId` (e.g. after a type change splits one entity off the rest) now shows a small chain-link icon between each consecutive pair — visible at all times, not just during a drag
- Drawn on a semi-opaque white circle so it stays legible over whatever curve happens to pass underneath it, and fully transparent to clicks and any user interaction

### Added — visible feedback when a drag would break apart a linked group
- Inserting a foreign graph between two members of an already-linked group was already silently rejected by the persistence layer — the drag looked like it worked, but the group snapped back together on the next rebuild, without ever telling the user their drop hadn't actually stuck
- The same rule is now enforced directly during the drag itself, with immediate visual feedback (red marker, "not allowed" cursor, and a tooltip) instead of a delayed, unexplained reset. Reordering a graph within its own group is still allowed — only an outsider landing between two existing members is blocked

### Fixed — split graph landing in the wrong position, before/after a solid block
- `addGraph` accepted a `targetGraph` parameter but never actually read its value — only tested it for nullity, as a flag combined with `isStatic` to force a static combine, never used for dynamic entities at all. Callers computed and passed a real graph reference anyway wherever they thought the insertion point mattered, with no effect
- `addGraph` genuinely uses `targetGraph` as its insertion point; every rebuild and split/uncombine/drag call site derives it via `_nextGroup(g)` ("what graph follows this whole group") or `_previousGraph`/`_nextGraph` (the true on-screen neighbor within a solid block)

### Fixed — rebuild never persisting its own recomputed state
- A refresh recalculates default colors, `graphIndex`, and everything else `addGraph` resolves, but nothing wrote that result back to storage afterward — it stayed correct only in memory until some unrelated later action happened to call `writeLocalState()`. Same gap found in `_uncombineEntity` (double-click split) and the cross-graph legend drag: both persisted before finishing their reconstruction, saving a stale snapshot instead of the final one
- All three save once, after the work is done

### Fixed — double-click to uncombine silently doing nothing on a lone entity within a solid block
- Checked the clicked graph's own entity count, not the group's — a group of 4 entities split across several graphs by an incompatible type could leave one graph with just that single entity, which the check then read as "nothing to ungroup" and refused to act on
- Counts entities sharing the same `groupId` across `pconfig.entities`, regardless of how many separate graphs they're currently split into

### Fixed — vertical spacing between graphs, and around top/bottom toolbars
- Between two graphs: a `margin-top` on the graph's own container, sized by comparing its `graphIndex` against the true first graph on the page — never a `<br>` sibling, which a graph being inserted before it could displace
- The toolbar is always wrapped in its own div (sticky or not — previously only the sticky case had one), with the spacing as a `margin` on that wrapper: structurally inseparable from the toolbar, since nothing is ever inserted inside it
- `addUIHtml`'s `timeline` parameter — actually meaning "is a toolbar shown", nothing to do with the `timeline` graph type — renamed to `tools`

### Fixed — hover tooltip re-enabled too early during a vertical page scroll
- On mobile, scrolling the page vertically over a graph is handled natively by the browser (`touch-action:pan-y`), which cancels the pointer with a `pointercancel` event while the scroll continues — but the card was treating that exact event as "the pan gesture ended", re-enabling the hover tooltip mid-scroll and letting it flash on screen
- `pointercancel`'s `state.drag` branch no longer re-enables the tooltip; that only happens on the real end of contact (`pointerup`) now. The unrelated `state.selecting` branch (zoom-by-selection) is untouched


## [v1.1.33] - 2026-07-17

### Added — `order` persistence category
- New `order` category for `enable_persistence`/`enable_multidevice_persistence`, alongside `range` and `entities` — controls whether the display order of graphs persists and syncs. Card-level only, never per entity: a position only means something relative to every other graph, not a property of one entity on its own
- Same defaults as `range`: `none` (always YAML order) on a card with at least one static entity, `all` on a card with none — nothing prevents reordering a static graph, so its order is now covered by the same persistence rules as everything else
- Resolved through the same three-step "last one to speak wins" priority as any other value: YAML wins unconditionally on change, then HA (if multidevice is enabled and its order changed), then local

### Fixed — info panel enable/disable sync and conflict detection
- The `defaultInfoPanel` YAML front had stopped comparing against its stored mirror at some point after v1.1.27's storage-format simplification — an unrelated side effect of that refactor, which never targeted or re-tested the info panel — making the option always reassert instead of only reacting to a genuine change
- Restored the mirror comparison validated in v1.1.19: a YAML or HA change is only applied when it actually differs from what was last seen, exactly like every other persisted value. The separate cross-card conflict-detection registry (alerts when multiple cards declare a different `defaultInfoPanel`) is unaffected — it always re-registers unconditionally on every load, regardless of this comparison

### Fixed — options menu (export CSV, remove all graphs, info panel toggle)
- The menu never closed on an outside click, unlike every other popup in the card — it had never been given the same focus-based auto-close wiring the others use
- The menu opened directly on top of its own toggle button instead of below it (only its horizontal position was ever calculated) — the button became invisible underneath the open menu, making it impossible to click again to close it
- Both fixed with the pattern already used elsewhere in the card

### Fixed — CSV/statistics export crashing with "moment is not defined"
- The export code used `moment` and `saveAs` as if they were globally available, without importing them itself — relying entirely on another file having already done so, a fragile assumption that could silently break depending on load order
- Now imports its own dependencies directly, the same way the rest of the card does

### Fixed — "Remove all graphs" deleting static graphs
- Assumed graphs were always ordered "statics first, then dynamics" — a leftover from before today's static/dynamic flag existed. Once graphs can be reordered (drag & drop, or the new `order` persistence above), that assumption breaks: the button could delete static graphs caught after the first dynamic one in the list, while leaving dynamic graphs positioned earlier untouched
- Now checks each graph's own static/dynamic status directly, regardless of where it sits in the list

### Fixed — entity ID not shown when adding or already present
- Selecting a new entity in the dropdown, or one that's already on the card, used to show its ID (or an "already in graph" message) in a tooltip before the type menu appeared — lost at some point after the separate "+" confirmation step was removed
- Restored and made fully symmetric: adding shows "Add: [entity ID]" (or the full list for a wildcard match), an existing entity shows "Already in graph: [entity ID]" — same wording pattern, same position, for both single and wildcard selections
- Tooltip display time now scales with how much text it holds (roughly one second plus half a second per word) instead of a fixed duration, so longer messages don't disappear before they can be read

### Fixed — graph hover tooltip flickering with `cursor: mode: all`
- With multiple graphs and the cursor line synced across all of them, every graph processes each mouse movement, including graphs the pointer isn't actually over. Since all graphs share one tooltip element, a non-hovered graph's own "nothing to show" state could immediately hide the tooltip a different, actually-hovered graph had just shown — visible as a flash on, then off
- The tooltip element now tracks which graph currently owns it, and only that graph is allowed to hide it


## [v1.1.32] - 2026-07-15

### Changed — persistence options renamed and inverted to opt-in
- `disable_multidevice_persistence`/`disable_persistence` renamed to `enable_multidevice_persistence`/`enable_persistence`, and their logic inverted: instead of persisting by default and blocking selectively, nothing persists by default and you turn it on selectively
- `enable_persistence` turns on persistence in local browser storage only (no cross-device sync); `enable_multidevice_persistence` turns on persistence in local storage *and* your Home Assistant user account, syncing across your other devices — where both cover the same field, `enable_multidevice_persistence` always wins
- New `none` value explicitly turns persistence off for a scope that would otherwise default on
- Two exceptions default to `all` instead of `none`, since they have no YAML value to fall back to: entities added dynamically through the UI (not defined in `graphs:`), and the time range on a card with no static entities at all. Everything else — every field of a static entity, and the time range on a card that has at least one — defaults to `none` (always YAML)
- Same card-level (`range`/`entities`/`all`/`none`) and entity-level (a specific field list, or `entities`/`all`/`none`) scope as before

### Fixed — tooltip invisible inside the info panel
- Since Home Assistant's more-info dialog started using the native `<dialog>` element (`.showModal()`, tag varies by version: `ha-dialog`, `wa-dialog`, `ha-adaptive-dialog`...), its content renders in the browser's top layer — above everything else, regardless of z-index. The tooltip, appended to `document.body`, sat in the normal stacking context and rendered behind it whenever the hovered graph was inside the info panel
- New `_findAncestorDialog(el)` helper walks up the DOM (crossing Shadow DOM boundaries via `getRootNode().host`) looking for any ancestor tag ending in `DIALOG`, not just the native one — covers every HA dialog implementation encountered. The tooltip now attaches inside that dialog when found, `document.body` otherwise
- Fixed two further bugs surfaced along the way: a `position:fixed` containing block distorted by an ancestor's CSS transform, worked around by measuring the actual rendered position once and correcting the gap instead of assuming the viewport is always the reference; and a growing trail of stacked, never-cleared tooltips — caused by `document.getElementById` also never crossing Shadow DOM boundaries, so a new tooltip element was created on every hover instead of the existing one being found and reused. Fixed by holding a direct JS reference instead of a DOM lookup
- Also fixed a ~400ms delay before the tooltip appeared on hover — Chart.js's default `hover.animationDuration` was never overridden; set to 0, made redundant by the dead zone already handling flicker

### Fixed — YAML mirror contaminated by HA/local values
- `writeLocalState` built the `yaml_entities` mirror (used to detect a genuine YAML edit) from `pconfig.entities` *after* the HA/local merge, instead of the freshly-parsed YAML source — once a field such as `fill` got overridden by HA or local storage even once, the mirror stopped reflecting true YAML, breaking change detection for that field, potentially permanently
- Fixed: a pure, pre-merge snapshot of the YAML entities is now saved and used for the mirror instead


## [v1.1.31] - 2026-07-14

### Fixed — popups and menus clipped by the viewport
- Four floating UI elements (label tooltip, entity type menu, entity selector dropdown, combine/options menu) had no guard against overflowing the browser viewport — truncated content, or menu options rendered off-screen and unclickable near an edge
- New shared `_clampToViewport(el)` helper: reads the element's actual rendered position via `getBoundingClientRect()` and nudges it back on screen if any edge overflows — works uniformly for `position:fixed`/`absolute`, elements anchored via `top` or `bottom`, and elements using a CSS transform (e.g. `translateX` for center/right-aligned tooltips)
- Applied to all four sites; replaces the previous ad-hoc horizontal-only clamp in the combine/options menu (which only checked against the card's own width, not the viewport)

### Changed — Chart.js hover tooltip converted from canvas to DOM
- The built-in Chart.js tooltip (shown on mouse/touch/stylus hover over a graph) was drawn directly on each graph's own `<canvas>`, hard-clipped to that canvas's bounds — truncated whenever a graph was shorter than the tooltip content, with no way to fix that from within canvas drawing, regardless of viewport position
- Chart.js: restored the `tooltips.custom` hook in `Tooltip.prototype.draw` — the option already existed in the default config but was never actually consulted by this vendored copy
- Card: new `_renderCustomTooltip()` method renders the tooltip as a floating `<div>` instead, positioned via `_clampToViewport` — no longer clipped by its own graph's canvas, and consistent with the other four popups
- Content (title, body lines, per-line color swatches) and the caret/pointer triangle are rebuilt to match the original canvas rendering, using DOM APIs (`createElement`/`textContent`) rather than `innerHTML`
- Colors (background, border, title, body, per-line labels) are read directly from Chart.js's own resolved tooltip model rather than a card theme variable, keeping the original dark-box/light-text appearance
- Caret geometry matches Chart.js's own `getCaretPosition` (corner-relative offset for top/bottom alignment, vertically centered for left/right), adjusted for the tooltip element's own padding and border width, which the raw canvas-derived offsets don't account for

### Fixed — tooltip hover reliability
- With `intersect:true` (used for bar/timeline/arrowline graphs), the tooltip could flicker or disappear on the smallest pointer jitter (mouse, touch, or stylus) landing a pixel outside the hovered element
- Chart.js tracks hover state independently in two places — the chart controller (drives hover styling) and the tooltip itself (drives tooltip content) — both needed the same fix: a small dead zone (4px radius) that ignores a transition to "nothing active" if the pointer landed close to the last position that actually hit something; a genuine move to a different element still updates immediately

### Fixed — viewport-aware tooltip alignment
- Chart.js's own `determineAlignment` only kept the tooltip within its graph's canvas bounds, never the browser viewport — extended to also flip the tooltip's side (top/bottom/left/right) when the canvas-based choice would still overflow the viewport, using the canvas's actual on-screen position (`canvas.getBoundingClientRect()`). This gives the DOM tooltip a better starting position before `_clampToViewport` applies any final correction


## [v1.1.30] - 2026-07-12

### Added — persistence control options
- New `disable_multidevice_persistence` YAML option blocks the HA per-user storage restore front (cross-device sync via `frontend/set_user_data`) — a device stops adopting graph or time-range changes made on another device under the same HA account. YAML changes and this device's own local (browser storage) changes keep working exactly as before
- New `disable_persistence` YAML option does everything `disable_multidevice_persistence` does, plus blocks this device's own local restore for the same scope — when both the cross-device and local fronts are blocked, the card always falls back to the YAML value. Useful for dashboard views meant to always reopen at their YAML default (e.g. several fixed-range views — 24h/30-day/1-year — where a temporary zoom should never "stick"), regardless of device
- Both options accept `range`, `entities`, or `all` (both) at the card level (top-level YAML key, alongside `defaultTimeRange`)
- Both options can also be set per entity, inside a `graphs:` entity item — either as `entities`/`all` (protect the whole entity) or as a precise list of fields to protect (`color`, `fill`, `hidden`, `interval`, `name`, `scale`, `siConversionFactor`, `dashMode`, `lineMode`, `width`, `showPoints`, `showMinMax`, `unit`, `process`, `netBars`, `decimation`, `groupId`); an entity without its own setting falls back to the corresponding card-level option
- Neither option affects entities added dynamically through the UI (rather than defined in `graphs:`) for the local-restore part of `disable_persistence` — there is no YAML value to fall back to for them

### Changed — entity persistence resolution
- `readLocalState`'s "last one to speak wins" entity merge changed from a single whole-array decision (YAML wins entirely / HA wins entirely / UI wins entirely) to a per-entity, per-field resolution: each field of each entity independently resolves through YAML (always wins when changed) → HA (unless blocked by either option) → local (unless blocked by `disable_persistence`) → YAML as final fallback
- Shared helpers added: `normalizeDisablePersistence()`, `_entityPersistenceFields()`, `resolveEntityPersistenceFields()` — reused identically by both options at both scopes

### Fixed
- `uiLayout.toolbar: bottom` rendered the toolbar above the graphs instead of below — root cause: since the v1.1.27 unified pipeline, `#graphlist` holds both toolbars and graphs (unlike the pre-1.1.27 layout where toolbars lived outside it), while graph creation always appended new graph divs to the very end of `#graphlist`, landing them after the bottom toolbar/refresh-footer block (`#tb_1`/`#rf_1`). Fixed via a shared `_footerAnchor()` helper — used at graph creation, drag-and-drop reorder fallback, and `_moveNewGraphsToPosition` (combine/split rebuild) — that inserts graphs before the bottom toolbar block instead of unconditionally appending


## [v1.1.29] - 2026-07-12

### Changed — display parameter handling made homogeneous (bug fixes)
- All entity-level display parameters (`name`, `scale`, `siConversionFactor`, `dashMode`, `lineMode`, `width`, `showPoints`, `showMinMax`, `unit`, `process`) are now correctly stored and applied for static YAML graph entities — previously only `color`, `fill`, `hidden` and `interval` were honored, the rest were silently ignored regardless of YAML configuration
- `netBars` and `decimation` were missing from static graph entity storage entirely (unlike the ten parameters above) — added to `_makeStaticEntityEntry`; `decimation`'s resolution in `addGraph` was also missing the `overrideEntityProps` fallback every other parameter has, reading only from card-level `entityOptions` — fixed to match the standard pattern
- Color/fill resolution block extended to cover the `timeline` type as well as `line`/`bar`/`arrowline` — entity color was previously left at its meaningless default (`#000000`) for timeline entities, causing incorrect colors to surface after a type change back to `line`/`bar`
- `fill` is no longer treated as a persistable, type-independent value: it is derived fresh from color and target type on every type change (transparent for `line`/`arrowline`/`timeline`, solid for `bar`) instead of being carried over from whatever type the entity previously had — fixes solid ("bar") fill incorrectly appearing after switching to `line`
- Color-conflict avoidance on combine (preventing two entities in the same graph from sharing a color) moved to run *after* the real combine target is resolved, instead of depending on a `targetGraph` parameter the caller may not have known in advance — fixes duplicate colors appearing when a freshly-created entity auto-combines with an existing graph
- `groupId` adoption on combine fixed: `entityOptions.groupId` was frozen before the combine logic resolved the adopted `groupId`, so the newly created graph object kept the stale (`null`) value even after a successful combine; now resynced immediately after resolution
- `groupId` assignment on entity add no longer guessed from `pconfig.entities` array position (a fragile heuristic that could pick the wrong value once array order and graph order diverge) — read directly from the resulting graph object instead
- Reordering entities within a single graph (legend drag and timeline drag) could silently delete entities belonging to a *different* graph that happened to share the same `groupId` (possible since a type change intentionally keeps an entity's original `groupId` to allow automatic re-combining later) — fixed by filtering on actual graph membership in addition to `groupId`
- Double-click uncombine and cross-graph drag-and-drop (6 locations across the legend and timeline/arrowline rebuild paths) passed the runtime entity object — which never carries `type`/`lineMode` — as the source for the rebuilt entity instead of its actual persisted entry, stripping `type`, `lineMode` and every other persisted field and reverting the entity to its auto-detected default type; all 6 locations now look up and use the correct persisted entry
- Uncombine via double-click also carried over the *stale* `hidden` state left by the first click of the double-click sequence (processed as an ordinary single click before the second click is recognized as a double-click) — the extracted entity could reappear hidden; now forced visible on extraction, since showing the curve is always the intent of an uncombine
- The bar-graph interval selector's "as line" toggle (`selectBarInterval`) changed the graph's type live but never persisted it to `pconfig.entities` — the choice was silently lost on refresh; now persisted alongside `interval` in the same pass
- Fixed a `ReferenceError` in the timeline/arrowline drag-drop rebuild (`_finalizeTimelineDrop`): a `groupId` variable was declared inside one conditional block and referenced from a second, separate block of the same condition later in the function, where it was out of scope — this crashed mid-rebuild after both the source and target graphs had already been detached from the DOM but before their replacements were created, making both entities disappear from the live view; since the crash happened before persistence, a refresh reverted to the pre-drop state. Fixed by hoisting the variable to function scope, computed once

### Added — entity type menu
- New menu (line straight / line curves / line stepped / bar / arrowline / timeline) lets the user change an entity's display type, accessible via: selecting an entity from the dropdown, a 700ms long-press on a legend label (line/bar), a 700ms long-press on a timeline/arrowline label, or re-selecting an already-added entity
- Menu visibility is all-or-nothing: shown in full only when the entity's current state is numeric-convertible; not shown at all otherwise (no partial or greyed-out state) — a non-numeric entity can only ever be a timeline
- "Default" option added at the top of the menu for wildcard-matched batches: applies each matched entity's own auto-detected type individually, as opposed to picking one type for the whole batch
- Entity creation is now deferred until a type is chosen: nothing is added to `pconfig.entities` or `this.graphs` for a brand-new entity until the menu selection is made (click or keyboard) — the choice both defines the type and performs the creation in one action
- Info panel: "Type" text link added between the date and range selectors (shown only when the entity's state is numeric), opening the same menu as the main card
- New `tl-N` overlay built for timeline/arrowline graphs, mirroring the existing `lg-N` legend overlay, to support long-press detection — previously this drag/click handling was inline in the general `pointerDown`/`pointerMove`/`pointerUp` handlers with no dedicated overlay, an inconsistency inherited from the pre-1.1.27 codebase
- `_TYPE_MENU_DEFS` exported from `history-explorer-card.js` and reused by `history-info-panel.js` instead of being duplicated

### Changed — architecture
- `addDynamicGraph` renamed to `addGraph` — the static/dynamic split no longer exists structurally, the old name was a vestige of the pre-1.1.27 architecture
- Combine logic rewritten to search the whole `this.graphs` array for a graph sharing the target `groupId`, instead of only ever considering the last graph created — fixes combine failing when re-joining an existing, non-last group after a type change or uncombine
- Merged graphs are now reinserted at the removed target's original DOM position instead of always being appended at the end of `#graphlist`
- New architecture rule: entities of different types are allowed to share the same `groupId` following a type change (the original `groupId` is deliberately kept so the entity can automatically re-combine once compatible again) — this is intentional and symmetric between live session and refresh
- The "+" button removed from the entity selector: clicking a dropdown entry now adds the entity directly; keyboard flow unchanged (first `Enter` still previews the selection, second `Enter` confirms — internally calling the add function directly instead of simulating a click on the now-removed button)

### Changed — factoring / cleanup
- Shared helpers added: `entityIdOf(e)`, `_graphDiv(g)`, `_resetEntityInput(fi)`, `_pcEntryIndex(entityId)`, `_pcGroupIdOf(entityId)`, `_graphByOverlay(prefix, target)`, `_uncombineEntity(g, idx)` (single implementation now shared by line/bar legend and timeline/arrowline label double-click uncombine, previously duplicated), `_isNumericEntity(entity_id)`, `_detectDefaultType(entity_id)`, `_createAndPersistEntity(eid, type, lineMode)`
- Further factoring pass: `_pcEntryInGroup(entityId, groupId)` replaces 7 duplicated lookups of an entity's persisted entry scoped to a groupId; `_detachGraph(g)` combines DOM insertion-point capture, div removal and `this.graphs` splice into one call, replacing 8 near-identical occurrences across uncombine, type-change and drag-drop code (several were missing the "skip stale DOM node" safety check present in others — now uniform); `_moveNewGraphsToPosition(graphsBefore, gl, nextSibling)` replaces 8 occurrences of the "reinsert rebuilt graphs at the original position" loop, same consistency fix; `_navigateMenuArrowKey(visible, key, clearFontWeight)` unifies the ArrowUp/ArrowDown highlight logic previously implemented separately for the entity type menu and the entity selector dropdown
- Dead code removed: `adjustSelectorPosition` (empty method, never called), `panstate.pendingDragDataset` (never assigned a value other than `null`), stale menu-preselection comment and duplicated color/fill resolution branches
- Menu spacing bug fixed: "Exporter le CSV des statistiques" entry was missing the padding applied to its siblings

### Changed — history-info-panel.js
- Migrated to the same `addGraph` rename and unaffected by any of the renamed/relocated internal properties (`tlPending`, `dragEntity`, etc.) since the panel never referenced them directly
- "Type" link and menu wiring added (see above)


## [v1.1.28] - 2026-07-04

### Fixed
- Static YAML graphs with mixed entity types or incompatible units were split into separate graphs instead of being combined — root cause was the auto-combine logic applying type/unit compatibility checks to static groups; fixed by forcing combine when `isStatic && targetGraph !== null`
- `graph.type` YAML option was ignored for static graphs — root cause was `_graphProps` being merged into `entityOptions` after type detection; fixed by moving the merge before type detection so YAML `graph.type` correctly overrides automatic state-class-based detection; `type` added to `pconfig.graphs`
- Legend click (toggle entity visibility) had no effect on static YAML graphs — root cause was the legend drag overlay (`lg-N`) capturing pointer events and blocking click forwarding to Chart.js; fixed by not generating `lg-N` for static graphs, letting Chart.js receive clicks directly
- Dragging an entity from a dynamic graph onto a static YAML graph was incorrectly allowed — static graphs now reject incoming drops with a "Static" tooltip and red highlight, consistent with other incompatibility feedback
- Static YAML graph `groupId` values (sequential from 0) could collide with dynamic graph `groupId` values from a previous session, causing entities from different graphs to be incorrectly merged — fixed by migrating existing dynamic `groupId` values below 1000 to `groupId + 1000` on first load, and initialising `_nextGroupId` to `Math.max(1000, maxGroupId + 1)` so all newly created dynamic graphs always use `groupId >= 1000`


## [v1.1.27] - 2026-06-19

### Changed
- **Architecture refactoring: unified static/dynamic graph pipeline.** Static YAML graphs are now treated as dynamic graphs with YAML-initialized parameters and restricted UI interaction — a single code path handles both, eliminating all special-case branching between static and dynamic graphs
- `pconfig.graphConfig` replaced by `pconfig.graphs` — a dictionary indexed by `groupId` storing graph-level properties (`title`, `showTimeLabels`, `height`, `stacked`, `ylock`) derived from YAML; never persisted, rebuilt at each startup from YAML only
- `pconfig.entities` is now the single source of truth for all graphs (static and dynamic); static entities are injected by `buildGraphListFromConfig` with `isStatic: true` and a stable `groupId`
- `addDynamicGraph` now handles static graphs via `isStatic`, `overrideInterval` and `groupId` parameters; `addFixedGraph` removed entirely
- Canvas elements for static graphs are no longer pre-generated in `insertUIHtmlText` — all canvases (static and dynamic) are created dynamically by `addGraphToCanvas`; static graph HTML pipeline (`graphConfig` loop in `insertUIHtmlText`) removed
- Graph `interval` is now a property of the entity (`pconfig.entities[i].interval`) rather than a separate per-graph state object; persisted atomically with entities
- `isFixed` flag on graph objects replaces all `id >= firstDynamicId` comparisons; `firstDynamicId` removed
- `removeAllEntities` preserves static entities (`filter(e => e.isStatic)`) instead of clearing `pconfig.entities` entirely
- `removeGraph` guards against removing static entities from `pconfig.entities`
- Double-click uncombine and drag-out blocked on `isFixed` graphs; close button not generated for static graphs (`isStatic: true`)
- Graph title (`title:` YAML option) now rendered for all graph types via unified pipeline
- `_updateMoVisibility()` added — hides the reorder handle (`mo-N`) and moves the scale lock button (`ca-N`) to `left:0` when only one graph is present; restores default layout when multiple graphs are present; called after every `addDynamicGraph` and `removeGraph`
- Legend dot now displayed for bar graphs regardless of dataset count (`usePointStyle` condition simplified)
- Legend overlay (`lg-N`) left and right margins set dynamically after graph creation via `_updateLegendMargins()`

### Changed — persistence
- Storage format simplified: `graphState`, `yaml_graphIntervals`, `version`, `yaml_defaultInfoPanel` removed from persisted payload
- `pconfig.entities` persistence uses "last one to speak wins" logic with three sources: YAML (mirror `yaml_entities`), HA user (mirror `ha_entities`), UI (localStorage active value); each source compared only to its own mirror
- `ha_entities`, `ha_timeRangeHours`, `ha_timeRangeMinutes` replace `_lastHaUserInfoPanel`/`_lastHaUserTimeRangeHours`/`_lastHaUserTimeRangeMinutes` as HA user mirrors
- Code path after `return` in `readLocalState` (defaultInfoPanel registry, menu label update, `applyInfoPanelState`) moved before the return statement — was unreachable dead code
- `_pendingGraphState` removed

### Changed — history-info-panel.js
- Panel migrated to unified pipeline: `graphConfig` + `addFixedGraph` replaced by `pconfig.entities` + `pconfig.graphs` + `addDynamicGraph` with `isStatic: true`
- Pre-generated canvas, `bd-0`, `ca-0` removed from `_hec_render` static HTML — created dynamically by `addDynamicGraph`
- Manual creation of `ya-0` overlay and its touch handlers removed from `_injectHistoryExplorer` — handled by unified pipeline
- Reorder handle (`mo-0`) hidden and scale lock button repositioned to `left:0` via `_updateMoVisibility()` — single-graph layout with no wasted space

### Fixed
- Bar graph interval selector had no effect on dynamic graphs — root cause was interval stored separately from entities and not restored through the unified rebuild path; fixed by storing interval in `pconfig.entities` and passing it via `overrideInterval` through `addDynamicGraph`


## [v1.1.26] - 2026-06-10
### Added
- Touch long-press gate on Y axis pan (`ya-N` overlay): on touch screens, pan Y activates only after holding the finger still for 500ms (≤ `TOUCH_SLOP` movement), preventing accidental Y axis interaction during page scroll; padlock activates automatically on long-press confirmation; subsequent touches with active padlock bypass the gate entirely
- `ylock` YAML graph option (`options.ylock: true`): disables all interactive Y axis modifications (pan Y via `ya-N`, pinch zoom Y) on all platforms (desktop, mobile, tablet, stylus); `ymin`/`ymax` remain usable as initial bounds alongside `ylock`
- `TOUCH_SLOP` constant (10px) centralises all pointer immobility thresholds — replaces hardcoded 5px values in `legendDragMove`, `graphMoveMove`, timeline drag activation (`pointerMove`), and the new long-press gate
- `event.buttons === 0` guard in `yAxisPointerMove` — blocks pan Y move events triggered by stylus hover (no physical contact)
- `pointercancel` event connected to `yAxisPointerUp` on `ya-N` for both fixed and dynamic graphs — ensures `panstate.yaxis` is cleaned up if the browser cancels the pointer

### Fixed
- Y axis unit label (`scaleLabel`) was hidden whenever `labelsVisible` was `false` — which is always the case in the info-panel; unit is now displayed independently of `labelsVisible`
- `touch-action:none` on `ya-N` statically blocked page scroll even when no pan Y interaction was intended; replaced by `pan-y` as default, set to `none` dynamically only after long-press confirmation
- `yAxisPointerUp` now resets `touch-action` to `''` (restores HTML default `pan-y`) when pan Y ends without active padlock
- Padlock unlock (`scaleLockClicked`) now restores `touch-action` to `pan-y` on the corresponding `ya-N` element

### Changed
- `ya-N` overlay: static `touch-action:none` → `touch-action:pan-y` on both dynamic and fixed graphs
- `yAxisPointerDown`: refactored — `setPointerCapture` + `preventDefault` + `stopPropagation` are now immediate for mouse/stylus/active padlock; long-press timer path used for touch without active padlock
- `g.ylock` stored on graph object at creation time from `config?.ylock ?? false`
- Pinch zoom Y start blocked in `pointerDown` when `g.ylock` is set
- `yAxisPointerUp`: longpress cleanup added; conditional `touch-action` restoration


## [v1.1.25] - 2026-06-02
### Added
- Bar graph interval (10min/hourly/daily/monthly) is now persisted across reloads using localStorage and HA user storage
- "Last one to speak wins" logic for interval persistence: independent mirrors per source (YAML, HA user storage, user selection) — same approach as range persistence
- Entity selector dropdown now shows the current state value of each entity (formatted with rounding and unit of measurement)
- Entity selector dropdown supports date/time state values (displayed as HH:MM)
- Toolbar date format (long/short) now switches based on empirical measurement of actual element widths, with hysteresis — replaces the previous fixed `tbw < 300px` threshold

### Fixed
- X-axis graduations were incorrectly recalculated when changing bar interval after a simple page reload — root cause: `updateHistoryWithClearCache()` was called before `startTime`/`endTime` were initialized by `today()`, causing Chart.js to extend the X axis from stale bar data timestamps
- Interval selector dropdown was positioned incorrectly depending on graph context (fixed vs dynamic graph)

### Changed
- Entity selector dropdown labels truncated to 2 lines for long entity names
- Interval selector i18n labels refreshed on reload
- Internal: `_pendingGraphState` mechanism replaced by `readLocalState` last-one-to-speak-wins logic
- Internal: fixed potential closure bug on dynamic graph close button listener (`_dynGid` captured before `g_id` increment)


## [v1.1.24] - 2026-05-21
### Added
- Compact date format (`MMM D`) when toolbar width < 300px
- Compact range selector display (`max-width: 50px`) when toolbar width < 300px
- X-axis tick step increased to 2 months for 1-year range on narrow cards (toolbar width < 300px) to prevent label overlap
- Entity selector dropdown now positions below the input field (selector top) or above (selector bottom), aligned to the input, with height capped to `min(50vh, available viewport space)`
- `+` button now does nothing if no entity has been selected in the dropdown
- Input field cleared after entity add (success or error) via timer
- ESC key clears the input field and resets the selection state

### Changed
- Toolbar layout replaced from CSS floats (`float:left/right`) to CSS Grid (`grid-template-areas: 'dl sl dr'`) — resolves wrapping issues on Safari; applied to both `history-explorer-card` and `history-info-panel`
- Three adaptive layouts: A (all on one line), B (`sl` on second line), C (no `sl`) — info-panel always uses layout C
- Column ratio for `dl`/`dr` calculated dynamically (`dlw/(dlw+drw)`) in layouts B and C, measured after applying the correct date format
- `dl` and `dr` padding reduced to 5px, margins removed
- Entity selector dropdown `max-height` changed from 150px fixed to `min(50vh, available viewport space above or below the input field)`
- Minimum entity input width reduced from 220px to 150px
- `isMobile` removed from all source files — `history-chart-vline` cursor check simplified, wheel listener unconditional

### Fixed
- Date display flickered on graph refresh — removed unnecessary padding from the date anchor (`eh_`) that caused size changes between writes
- Entity selector dropdown was centered instead of aligned to the input field
- Entity selector dropdown appeared above the input instead of below
- `history-info-panel` toolbar had no vertical spacing below it — added `margin-bottom: 10px` to match main card appearance


## [v1.1.23] - 2026-05-19
### Added
- Entity selector dropdown unified across desktop and mobile — desktop now uses the same custom dropdown as mobile, eliminating the native `<datalist>` with its display limitations
- Friendly name displayed in dropdown and input field instead of entity ID; entity ID shown in a tooltip on selection
- Dropdown filters on friendly name OR entity ID simultaneously
- Keyboard navigation: ArrowUp/ArrowDown to navigate, Enter to select, Escape to close; second Enter triggers entity add
- Wildcard matching in dropdown: entries matching the wildcard pattern are shown in bold; first Enter selects all matching entities, second Enter adds them all
- Duplicate detection extended to wildcard multi-add: tooltip lists duplicate friendly names, all affected graphs highlighted with red dashed outline
- `_highlightMultipleTargets()` — new helper to highlight multiple graphs simultaneously; `_clearDropHighlight()` updated to handle both single and multiple highlights
- Duplicate highlight and type-mismatch tooltip now fade out via `outline-color` CSS transition (1.5s visible + 1.5s fade); timeout extended to 1.5s visible / 15s if off-screen
- Tooltip default display duration extended from 500ms to 1500ms
- Visual feedback on entity add: added entity names displayed in bold in the input field for 500ms
- Dropdown reopens on focus, click, or any keypress when closed; `focusout` replaces the previous `window click` defocus mechanism for reliable cross-platform behavior (desktop, mobile, tablet)

### Fixed
- Entity selector dropdown did not close reliably on focus loss (tab, touch outside, HA navigation) — replaced `window click` listener with `focusout` + 150ms delay
- Wheel scroll listener was guarded by `!isMobile` — removed since mobile devices have no mouse wheel
- Sort order in entity dropdown now uses domain / friendly name / entity ID (three levels) instead of entity ID only
- Wildcard add (`*`) now works correctly through the dropdown instead of bypassing it


## [v1.1.22] - 2026-05-16
### Fixed
- Time range was not persisted when changed by the user via the range selector, zoom buttons, or pinch-to-zoom — `writeLocalState` was not called after these interactions, causing the default or YAML value to be reapplied on every reload


## [v1.1.21] - 2026-05-16
### Fixed
- Time range restore now goes through `setTimeRange`/`setTimeRangeMinutes` in all cases — direct assignment to `activeRange.timeRangeHours/Minutes` was bypassing `dataClusterSize` and `stepSize` recalculation, causing Chart.js to render hundreds of overlapping axis ticks when restoring a persisted or HA user-synced time range


## [v1.1.20] - 2026-05-15
### Changed
- Version bump only — identical to v1.1.19; re-released to work around a HACS issue with versions that are withdrawn immediately and re-published lately


## [v1.1.19] - 2026-05-15
### Added
- `defaultInfoPanel` YAML option (replaces `infoPanelActive`, never published) — "last one to speak wins" logic: YAML change is detected at next load by comparing to its persisted mirror; takes precedence over HA user sync if both change simultaneously
- `defaultTimeRange` YAML option — same "last one to speak wins" logic: YAML change overrides user-adjusted time range only when the YAML value actually changes; user-adjusted time range is otherwise preserved across reloads and devices
- `applyInfoPanelState()` — unified anti-loop handler for info panel activation: compares `infoPanelEnabled` to persisted state, writes config synchronously, then reloads; used by menu toggle, YAML change detection, and HA user sync
- State persistence overhauled: `writeLocalState` now persists 2 YAML mirrors (`yaml_defaultInfoPanel`, `yaml_defaultTimeRange`), 2 HA user mirrors (`ha_infoPanelEnabled`, `ha_timeRangeHours/Minutes`), and active time range (`timeRangeHours/Minutes`); active `infoPanelEnabled` is stored implicitly via the existence/absence of the `history-explorer-info-panel` key — localStorage is the sole source of truth for all change detection
- `readLocalState` now reads localStorage and HA user storage separately; front detection runs independently for each source before any value is applied or persisted; `writeLocalState` is called before any reload to guarantee all mirrors are up to date
- Legacy v1/v2/format branching in `readLocalState` removed — unified single restore path

### Fixed
- `toggleInfoPanel`: `writeInfoPanelConfig` was called without `await`, causing `location.reload()` to fire before localStorage was written; info panel state was therefore not persisted across the reload
- `defaultInfoPanel` change was never detected because `infoPanelActive` was not persisted in `writeLocalState`; the mirror value read at next load was always `undefined`, making every load look like a first run
- Unconditional `setTimeRangeFromString(defaultTimeRange)` call after `readLocalState` was overwriting the user-adjusted time range on every reload; now only applied when `defaultTimeRange` actually changed
- HA user restore could overwrite a YAML-driven `infoPanelEnabled` change because the HA user block ran after the YAML block without checking for priority

### Known limitations
- Info panel hook (`ha-more-info-history` patch) is only active in browser tabs that have loaded a History Explorer card; opening a new tab or refreshing a tab without the card requires navigating back to a page containing the card — to be addressed in a future release via a standalone Lovelace resource script


## [v1.1.18] - 2026-05-12
### Added
- Inter-graph drag & drop on legend label zone (line/bar) now shows vertical insertion marker and inserts at exact position — same UX as intra-graph reorder
- Inter-graph drag & drop on label zone (timeline/arrowline) now shows horizontal insertion marker and inserts at exact position — same UX as intra-graph reorder
- Double-click on timeline/arrowline label now uncombines the entity into its own graph — same behavior as line/bar legend double-click
- Duplicate entity detection now shows a tooltip and a red dashed highlight on the containing graph; highlight persists 10s if the graph is off-screen, fades after 1s once it enters the viewport
- `history-default-colors.js`: comprehensive state color palette — cover, climate, alarm_control_panel, lock, media_player, vacuum, lawn_mower, water_heater, sun, fan, light, switch, device_tracker domains; consistent semantic logic (green = good/active, red = stopped/armed/locked, amber = transition, grey = unknown/unavailable only)
- New YAML option `infoPanelActive` — sets the default enabled state of the info panel; admin change is detected at next load and overrides user preference; user preference is otherwise preserved across devices via HA user storage via a dedicated global key `history-explorer-infopanel-enabled`
- Conflict detection for `infoPanelActive`: if the parameter is set with different values across multiple card instances, an alert lists the conflicting cards; the oldest conflicting entry is automatically removed from the registry on dismissal to manage removed instances and will reappear later if still conflicting
- State persistence extended: time range and per-graph bar interval now persisted in HA user storage alongside entities; `infoPanelEnabled` stored in a dedicated global HA user key shared across all instances
- `ui.label.already_exists` and `ui.label.infopanel_conflict` added to `languages.js` in all 10 supported languages
### Fixed
- Toolbar (date selector, duration selector) moved inside `card-content` — eliminates misalignment with graph area and close buttons, improves mobile layout
- Timeline/arrowline label tooltip (truncated labels) restored for YAML graphs — was incorrectly blocked by the `firstDynamicId` guard introduced in v1.1.17
- `datalist` `list=` attribute restored as static on desktop input — Firefox now shows the entity suggestion dropdown; dynamic `list=` management removed (no longer needed since `isMobile` now correctly identifies tablets)
- Ghost activation threshold (5px) applied to timeline/arrowline entity drag — was triggering immediately on pointerdown, inconsistent with legend label and graph drag behavior
- Pending graph move (`pendingMoveGraph`) now correctly forwarded as padlock click when movement is under 5px
- Close button (`#bc-N`) right margin aligned with graph right edge
- Info panel menu label (`#ei_N`) now correctly reflects `infoPanelEnabled` state after async restore from HA user storage


## [v1.1.17] - 2026-05-07
### Fixed
- `timeline.js`: memory leak — `_tl_momentCache` grew without bound; `tl_momentCachePurge()` now caps it at 500 entries
- `Chart.js`: legend labels no longer overlap padlock (`#ca-N`) and close (`#bc-N`) buttons — `me.leftMargin` / `me.rightMargin` constrain the available legend width
- `Chart.js`: legend line count no longer jumps when entity values change label width slightly — ratchet prevents reducing line count unless dataset list changes
### Performance
- `timeline.js`: timestamp parsing results cached in `_tl_datasetsCache` — `parse()` skipped entirely when dataset data reference and length are unchanged, eliminating redundant moment object allocations on every `chart.update()`
- `timeline.js`: bar color computation cached in `_tl_colorCache` — `colorFunction` not called on every redraw, cache invalidated on `colorFunction` change
- `timeline.js`: `determineDataLimits` short-circuits min/max scan when explicit time range is set (`hasExplicitRange`)
- `Chart.js`: `_dataLimitsCached` now only invalidated on canvas resize for `timeline`/`arrowline` scales — eliminates redundant `determineDataLimits` calls on every `chart.update()`
### YAML graph fixes (from v1.1.16 known issues)
- YAML graphs: `move` cursor still appears on legend labels (drag not available for YAML graphs)
- YAML timeline/arrowline graphs: same cursor issue on label area


## [v1.1.16] - 2026-05-06
### Fixed
- `InitWithConfig`: `ReferenceError: type is not defined` on load when graphs are defined in YAML — caused no graphs to be displayed at all
- `InitWithConfig`: removed `#mo-N` and `#lg-N` overlays from YAML graph HTML — these dynamic-only elements were incorrectly generated for YAML graphs, blocking the padlock button
### Known issues
- YAML graphs: `move` cursor still appears on legend labels (drag not available for YAML graphs)
- YAML timeline/arrowline graphs: same cursor issue on label area


## [v1.1.15] - 2026-05-05
### Changed
- Legend overlay (`#lg-N`) now covers the close button (`#bc-N`) zone — clicks forwarded to `#bc-N` when pointer is over it, matching the existing `#mo-N` → `#ca-N` pattern
- Graph move activation deferred to 5px threshold — ghost and drag state only activate after the pointer has moved enough, preventing accidental drags on single clicks (same logic as legend label drag)
- Cursor management on `#mo-N` and `#lg-N` now position-aware: `default` over `#ca-N` and `#bc-N`, `grab` over the domino, `move` over legend labels, `default` elsewhere
### Fixed
- Close button (`#bc-N`) no longer blocked by legend overlay — clicks reach it correctly even when a legend label overlaps it visually
- Clicking the domino/padlock zone no longer triggers accidental graph moves


## [v1.1.14] - 2026-05-05
### Changed
- Legend overlay (`#lg-N`) now receives pointer events directly (`pointer-events:auto`) with `setPointerCapture` on `pointerdown`, matching the graph drag overlay (`#mo-N`) — eliminates page scroll when dragging legend labels outside the legend zone on mobile
- Legend drag logic extracted into dedicated `legendDragStart/Move/End` handlers — no longer piggybacked on the canvas `pointerDown/Move/Up` handlers
- Drag feedback (`_updateDragFeedback`) and drop finalization (`_finalizeLegendDrop`) refactored into shared methods called by both the legend overlay handlers and the canvas handlers — zero code duplication
- `#lg-N` height now synchronized after every `chart.update()` via a Chart.js `afterUpdate` plugin — stays in sync when entities are added or removed
### Fixed
- Page scroll triggered when dragging a legend label beyond the legend zone on mobile (root cause: canvas `touch-action:pan-y` was never overridden once the pointer left `#lg-N`)


## [v1.1.13] - 2026-05-05
### Added
- Visual drag & drop feedback: ghost element following the cursor, insertion markers (vertical for legend labels, horizontal for timelines/graphs), drop target highlighting, `not-allowed` cursor on incompatible targets
- Legend overlay (`#lg-N`) with `touch-action:none` to prevent page scroll when dragging legend labels on mobile
- Drag activation threshold (5px) — ghost and drag state only activate after the pointer has moved enough, preventing accidental drags on single clicks
- `click` event blocked after a real drag to prevent Chart.js toggling label visibility on drop
- Legend label detection unified in `_findLegendLabel(hitBoxes, cx, cy, excludeIdx, target)` — closest-Y then closest-X logic with strict line bounds, used consistently for grab (cursor), drag start and drop
- Chart freeze on legend overlay hover during drag — prevents label position changes while positioning the insertion marker
- Legend label visibility (hidden/shown) now persisted per entity in `pconfig.entities` and restored on reload
### Fixed
- Color deduplication in `addDynamicGraph` now only checks against the actual target graph, never against unrelated graphs — fixes color loss on reload and after intra-graph reorder with 2 curves
- First entity of a rebuilt group no longer triggers a false color conflict (no target graph exists yet at that point)
- Insertion marker correctly hidden when dragging a label over its own position (no-op detection uses same logic as the drop)
- Legend label grab zone and cursor zone now use identical logic (`_findLegendLabel`) — no more asymmetric hit areas on first/last labels


## [v1.1.12] - 2026-04-23
### Added
- Per-user server-side persistence via HA `frontend/set_user_data` — graph configuration is now tied to the HA user account and synchronized across all devices
- Automatic migration from browser local storage on first load
- Local storage kept as fallback if HA storage is unavailable


## [v1.1.11] - 2026-04-22
### Added
- Drag and drop entities between graphs of the same type (timeline→timeline, arrowline→arrowline)
- Reorder entities within the same timeline or arrowline graph by dragging their label
- Drag and drop graph reordering (⠿ symbol) extended to timeline and arrowline graphs
- Long entity labels in timeline/arrowline graphs truncated with click-to-reveal tooltip
- Hover cursor changes to `move` over draggable legend labels and timeline/arrowline entity labels
### Changed
- Incompatible drag & drop (wrong type or incompatible units) now shows an explanatory tooltip instead of failing silently


## [v1.1.10] - 2026-04-20
### Added
- Automatic grouping of entities with compatible SI units (W/kW, m/km, etc.) onto the same graph with transparent unit conversion — applies to both dynamic and YAML-defined graphs
- Double-click a curve label to ungroup it into its own graph
- Drag curve labels between graphs (compatible units only) to move curves
- Drag curve labels left or right to reorder curves within the same graph
- Drag the ⠿ symbol at the top left of any graph to reorder graphs
- Auto-scroll when dragging near the top or bottom of the screen
- All grouping, ordering and color choices persist across page refreshes


## [v1.1.9] - 2026-04-21
### Changed
- Mobile detection switched from `navigator.appVersion`/`userAgent` string matching to `navigator.maxTouchPoints > 0` — more reliable across browsers and devices
- Y axis touch handling on mobile unified with desktop pointer events on the `#ya-N` overlay — dedicated `yAxisTouchStart/Move/End` handlers removed
### Fixed
- Two-finger pinch zoom and Y axis reset on pointer up now correctly excluded for timeline and arrowline graphs
- Mouse wheel zoom debounced (150ms) to prevent excessively fast zoom steps


## [v1.1.8] - 2026-04-08
### Fixed
- Y axis pan (Shift+drag and `#ya-N` overlay) now correctly excluded for timeline and arrowline graphs, which have no numerical Y axis — previously caused a crash when attempting to read `y-axis-0` min/max on these graph types


## [v1.1.7] - 2026-04-08
### Fixed
- Y axis drag overlay (`#ya-N`) repositioned: now starts at `top:28px` instead of `top:0` — the overlay was covering the Y axis lock button (padlock), making it unreachable
### Changed
- Card header now displays the version number: `History explorer vX.X.X`


## [v1.1.6] - 2026-03-30
### Fixed
- Mobile entity selector: suggestion list (`datalist`) now only attached after the first character is typed — prevents the list from appearing before the virtual keyboard, which would push the keyboard below the list and make it unusable
### Changed
- Code cleanup: trailing whitespace removed throughout


## [v1.1.5] - 2026-03-25
### Fixed
- `entityOptions` list form: glob matching only (device class and domain matching removed from list form, handled by dict form). Dict form and list form results are now correctly merged (list form wins per property, dict form fills remaining unset properties)
- `history-info-panel.js`: `__entityId` → `entityId` and `__hass` → `hass` throughout — compatibility fix with recent HA versions that removed double-underscore prefixed properties


## [v1.1.4] - 2026-03-25
### Changed
- `entityOptions` list form and dict form unified in a single `getEntityOptions` lookup — list form now also matches by device class and domain (not just glob patterns). `entityPatterns` config key removed, superseded by `entityOptions` list form.


## [v1.1.3] - 2026-03-25
### Added
- Y axis pan by dragging on the label area now also works on mobile (touch events with `preventDefault` to avoid page scroll interference)


## [v1.1.2] - 2026-03-25
### Added
- Y axis pan by dragging directly on the label area (desktop) — `#ya-N` overlay with pointer events, cursor changes to `ns-resize`


## [v1.1.1] - 2026-03-20
### Added
- `axisAddMarginMin` / `axisAddMarginMax` config options to control Y axis top/bottom margin
- Two-finger vertical pinch zoom on the Y axis (mobile)
### Fixed
- Line interpolation: `lines` and `stepped` now use zero-tension monotone interpolation (no overshoots), `curves` uses tension 0.1
- Line rendering: `borderJoinStyle` and `borderCapStyle` set to `round` — constant stroke width at corners, rounded ends
- Mobile entity selector: autocomplete suggestion list no longer appears before the virtual keyboard


## [v1.1.0] - 2026-03-18
### Added
- `showMinMax` option: shaded min/max statistical band per entity (`statistics` or `history` mode)
- `showPoints` option: permanent dots at measurement points, per entity or via `entityOptions`
- `dashMode` now accepts a custom Canvas `setLineDash` array in addition to named modes
- `entityOptions` list form with glob pattern matching (`match:` key), supporting wildcards, entity ids, device classes and domains
- `lineMode` accepts singular aliases: `line`, `curve`, `step`
- `decimation` and `showPoints` correctly wired through `entityOptions`
### Changed
- First release from Cook23 fork, based on SpangleLabs v1.0.54


## [v1.0.54] - 2024-05-10
### Changed
- Switch from concatenating files, to using normal JS imports and exports


## [v1.0.53] - 2024-05-07
### Added
- Adding full reference config at full-reference-config.yaml


## [v1.0.52] - 2024-05-02
### Changed
- First release from SpangleLabs fork
- Re-implement build system, switching to using yarn and webpack


## [v1.0.51] - 2023-11-24
Final release from original alexarch21 repository

