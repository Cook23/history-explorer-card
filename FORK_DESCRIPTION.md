# History Explorer Card (Cook23 fork) — feature overview

What the card does, in short. How to use it: [README.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README.md); every detail: [README_Full.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/hero.png" alt="The card: two temperatures, the pressure and a timeline over one day" width="924">

## Adding entities

- **Selector with search** — by type of data, device, then entity, each with its current value
- **Attributes** — a thermostat's setpoint, a weather's wind…, shown like any entity
- **Display type** — line, bars, direction arrows or timeline, the most fitting one pre-selected
- **YAML** — graphs set in advance, with patterns (`sensor.*power*`), and entities added from the card beside them

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/adding-entities.png" alt="Adding an entity: its type, its device, the entity" width="600">

📖 [Adding entities](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#adding-entities)

## Organizing the graphs

- **Bars and curves** on the same graph
- **Two Y axes** — two units on one graph, or a much smaller curve on its own axis
- **Linked graphs** — moved as one block, their plots lined up
- **Labels and graphs dragged** — to reorder them, or to move a curve to another graph
- **Same units together** — entities added with compatible units (W, kW) share a graph (`combineSameUnits`)

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/two-y-axes.png" alt="A graph with two Y axes" width="600">

📖 [Two Y axes](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#two-y-axes)

## Menus and gestures

- **A menu for each curve and each graph** — a long-press or a right click
- **Nothing needs a drag** — every action of a gesture is also in a menu, *Cut* and *Paste* included
- **Mouse, finger and pen** — a swipe up or down still scrolls the page
- **Y axis** — dragged, zoomed, locked by its padlock
- **Tooltips** — for the curves you choose, or for all
- **Precision settings** — for a less steady hand

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-curve.png" alt="A curve’s menu" width="600">

📖 [Menus](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#menus)

## Curves and colors

- **Smart line** — a silent sensor drawn as a flat dashed line, not as a slope that never happened
- **Angles** — a wind direction drawn without jumping at 0/360
- **Five interpolations** — `monotone`, `steffen`, `makima`, `catmullrom`, `bspline`
- **Changing colors** — by thresholds, or from another entity (heat red, cool blue)
- **Min/max band** and a dot at each measurement
- **State colors** — ready-made for most domains, each one adjustable

📖 [Colors of curves and bars](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#colors-of-curves-and-bars)

## Kept and synced

- **Across devices** — what you add and change from the card follows your Home Assistant account
- **On this device only** — what is a comfort of viewing, such as a hidden curve
- **YAML graphs** — back to their YAML at each refresh, unless you allow the changes to be kept

📖 [What is kept, and where](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#what-is-kept-and-where)

## Export, import, reset

- **CSV** — the history, the statistics or the entities' list
- **YAML** — the card exported with your choices, a YAML file imported
- **Reset** — back to the YAML, your additions kept or not

## In place of other cards

- **mini-graph-card** — its YAML works: change its `type`, and add `look: mini` to keep its look
- **Home Assistant's history popup** — replaced by this card, if you turn it on

## Options

- **At every level** — the card, `entityOptions`, a graph or an entity: the most precise one wins
- **An error in the YAML** — said in the console, without breaking the card
