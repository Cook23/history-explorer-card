---
paths:
  - "src/card-storage.js"
  - "src/history-entity-store.js"
  - "src/card-operations.js"
  - "src/gesture-settings.js"
---

# Persistence — what is kept where, and why

## Persistence — what is kept where, and why

Two kinds of values, by what they mean to the user:

- **Comfort of viewing, on this device, at this moment: kept on this device, never synced.**
  A pre-selection for an action done once and right away, or something that depends on the
  device's screen. A curve hidden (`hidden`) is hidden because, on this device at this
  moment, it hides what is behind it — not a configuration to sync: nobody adds a curve to
  hide it. The statistics export's period serves once, for the export done right away; shown
  in italic next time it reminds which one was just made — no use on another device. Same for
  the points shown, the tooltip behaviors, the Y axes' padlock. Losing them on this device
  because the page was refreshed (an internet connection problem) is unpleasant: they are
  kept on this device.
- **The configuration of what's shown** (the graphs, their curves and their organization,
  the display types, the time range…): synced across devices as the persistence options say.

**The exception, by default: YAML graphs.** By default the YAML is the source of truth. The
user is tolerated — barely — rearranging a YAML card's curves to compare things more easily;
at the first refresh the organization the YAML sets is back, unless the YAML allows these
changes to persist (`enablePersistence` / `enableMultidevicePersistence`).

**The two options never mean the same thing:**

- **`enablePersistence`: kept on this device.**
- **`enableMultidevicePersistence`: SYNCED across devices — nothing else.** Syncing a value
  that isn't kept on this device makes no sense: for a value it syncs, it implies
  `enablePersistence`. Reading "multidevice" as "on this device" is the absolute
  misreading: a past session wrote it in README_Full, the next one built a test and a table
  on it.
- **A value never synced** (the comfort of viewing: `hidden`, `showPoints`, the tooltip
  modes, `yAxisLock`) is kept on this device by `enablePersistence` only (the statistics
  export's period: always).

**A synced value is kept on this device too, even without `enablePersistence` for it.**

**Never mention `enableMultidevicePersistence` about a value that isn't synced across devices**
— not in a discussion with the user, a code comment, a doc, a test or its name. For such a
value, only `enablePersistence` exists.

**Words — a group, a graph** (set by the user): a **group** (`groupId`) is a YAML declaration
(a `type:` with its entities) or a group made from the card; a **graph** is what is drawn. A
group may be shown as several graphs, even with no action of the user (entities that can't
share one graph): only a presentation, never another group. Never say "graph" for a group.

**A YAML curve in its YAML group: only what the card can set is kept** (set by the user,
"le YAML a raison", after a `siConversionFactor` saved by an old version stayed for good on
curves): for a curve the YAML declares, as long as it is in the group the YAML declares it in
(`history-entity-store.js` `inYamlGroup` — in one graph of it or several), a parameter no menu,
gesture or control of this card sets is the YAML's (or its default), always — never saved, never
read back from what was saved (`card-storage.js` `settableEntry`, `_persistedFieldSets`): only a
filter on what is saved and read back, nothing else. What was saved of them heals at the next
load. The rest follows "the last one to speak wins" and the persistence options, unchanged.
Any other curve keeps every option, as the persistence options say: one added from the card,
and a YAML curve moved to another group — a copy with all its options, an orphan of its YAML:
no YAML speaks for it there. Such a curve heals by being deleted (it comes back in its YAML
group, as the YAML declares it), put back in its YAML group, or by *Reset ▸*.
The list is worked out per card: the menus' (`card-menus.js` `_MENU_FIELDS`, from their tables —
none when the card shows no menu: `menusReachable`), the gestures' (`card-gestures.js`
`GESTURE_FIELDS`), the controls' (`card-toolbar.js` `controlFields`). A line, a gesture or a
control added that sets a parameter declares it there, or the YAML takes it back at each load.

**What the card works out and keeps on this device so as not to work it out again — never a
user's choice** (the probes' verdicts, the automatic Y axes, the entity selector's widths and
shorter forms): purged when the card's version changes. The card keeps its version on this
device; a new one found, every such value is let go (`card-storage.js` `DERIVED_KEYS`,
`versionIsNew`) and the card's title reads "(new)" after its version, that first time only.
A user's choice is never purged (`KEPT_KEYS`). Every new key kept on this device goes in one of
the two lists (checked: `tests/architecture.cjs` `stored-keys`).

README_Full's *What is kept, and where* tells the user what each value obeys.
