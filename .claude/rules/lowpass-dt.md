---
paths:
  - "src/history-series.js"
  - "src/history-stats.js"
  - "src/card-datasets.js"
  - "src/card-config.js"
---

# Shared logic with lowpass_dt

## Shared logic with lowpass_dt

[Cook23/lowpass_dt](https://github.com/Cook23/lowpass_dt) (a Home Assistant integration,
Python) is a different project by the same author. The card applies five of its rules
(below), and the documentation of both projects says they are the same — the card's
README_Full gives the silences as "the rules of the lowpass_dt integration" and `circular`
as "the same values as the `circular` option of lowpass_dt". A rule changed on one side
must be changed on the other, or that documentation becomes wrong. lowpass_dt is worked on in its own Claude session and has a matching `CLAUDE.md`;
tell the user when a change here needs a matching change there.

Rule set by the user: each session manages its own repository's code. A session may write
`.md` files in the other repository only with the user's explicit approval, and never
modifies the other repository's code. A code change needed on the other side is passed to
that session (or to the user), not made from here.

### 1. `circular` option values — must stay identical

| card (1.1: `src/history-explorer-card.js`, 1.3: `src/card-datasets.js`) | lowpass_dt |
|---|---|
| `_circularPeriod` (1.3: parsing in `history-options.js` `OPTION_VALUES.circular`, auto-detection in `card-datasets.js` `circularPeriodOf`) | `config.py` (parsing), `sensor.py` `_resolve_auto_circular` (auto-detection) |

- absent / `null` / `none` (trimmed, any case): automatic — state class `measurement_angle`
  gives a period of 360; a unit of exactly `°` (not `°C`/`°F`) too, unless the entity's name
  says it isn't a direction: its object_id (after the entity_id's dot) or its own name (the
  registry's, else the friendly name) holding, case ignored, anywhere,
  `elevation|altitude|zenith|inclin|latitude` (card: `history-series.js` `isNotDirectionName`;
  lowpass_dt: `attributes.py` `is_not_around_a_circle`) — a name saying neither stays an angle
  (the user names an entity: a direction may go by any name); an attribute keeps rule 3;
- `false`: never circular;
- a number or numeric string: that period; `2pi` (any case, all spaces removed): 2π;
- anything else (including `true`), or a period ≤ 0 or non-finite: off, with a warning.

### 2. Silence detection (`lineMode: smart`) — same rule, with known, deliberate differences

| card (same files as above) | lowpass_dt |
|---|---|
| `_applySilencePlateaus` (1.3: `history-stats.js` `silencesOf`) | `injector.py` `_update_dt_stats`, `_compute_limits`, `set_last_source_time` |

Common rule: the source's usual interval is an EMA (alpha 0.1) of the intervals between
values, with an EMA of their square for σ. An interval longer than `mean + 3σ + 0.1 s`
(never under 1 s) is a silence, and the first sample after a silence counts as that limit
in the EMA, not as its real length.

Differences (keep them in mind before calling the two "identical"):
- **Seed.** The card has the history it has loaded at once — every value it knows of the
  entity, never only the days the window touches (decided by the user: the limits may change
  as the cache fills, never with the window) —, so it starts the EMA from the median of the
  intervals, with σ from their median absolute deviation × 1.4826. lowpass_dt runs online
  and starts from the first interval, with σ = 0. README_Full.md says so ("the rules of the
  lowpass_dt integration", the card starting from the median, lowpass_dt from the first
  interval).
- **Cap.** lowpass_dt also caps the limit at its `tau` (`max(min(raw, tau), 1)`), because it
  drives the injection of synthetic samples. The card has no `tau`.
- lowpass_dt's end-of-silence marker and `silence` option have no equivalent in the card.

Decided by the user about the silence detection:
- After a Home Assistant restart, lowpass_dt already keeps the downtime out of the EMA: on
  restore, `sensor.py` sets `source_just_resumed`, so the first sample counts as the limit
  (same as after a silence). Not an issue, nothing to do.
- The +0.1 s margin is absolute: a very regular source (σ close to 0) can get a false
  silence from a delay of a few tenths of a second. In lowpass_dt that only means an extra
  injected sample, maybe published; in the card, an invisible plateau. Left as is. A
  relative margin (e.g. `max(0.1 s, 5 % of the mean)`) would have to change on both sides.
- `state_reported` is not listened to: a sensor repeating the same value is most likely
  dead, and treating it as silent is right.

### 3. Attribute units and angles (1.3 only: `src/history-series.js`, `src/card-datasets.js`)

| card 1.3 | lowpass_dt |
|---|---|
| `history-series.js`: `attributeValue`, `_seriesValue`, `attributeUnitOf`, `WEATHER_UNITS`, `DOMAIN_UNITS`, `TEMPERATURE_ATTRIBUTES`, `isDirectionAttribute`, `attributeAt`, `_leafName`, `attributeLabel`; `card-datasets.js` `circularPeriodOf` | `attributes.py` |

- An attribute's unit: the one its value holds (`45 %`), else Home Assistant frontend's tables
  (weather units, units by domain, temperatures in the system unit; a light's `brightness`
  and a media player's `volume_level` converted into %), else an `X_unit` attribute for every
  attribute with `X` in its name; `X_unit` attributes are units, never series.
- A weather entity's `wind_bearing` is in `°` (Home Assistant gives no unit).
- Sub-attributes: the attribute is a path, read level by level — the key in a dictionary, the
  index in a list (`forecast.0.temperature`); an attribute whose own name holds a dot is taken
  as is. Its unit, classes and whether it is a direction come from its last name that is not
  an index (`temperature`); its label shows each level, joined by ` › `. (here
  `history-series.js` `attributeAt`, `_leafName`, `attributeLabel`; lowpass_dt `attributes.py`
  `attribute_at`, `_leaf_name`, `attribute_label`.)
- Automatic `circular` for an attribute: `measurement_angle`, or a unit of `°` only when the
  attribute's name is a direction (`bearing|direction|azimuth|heading|(^|_)yaw|wind_?dir`);
  the sun's `elevation` is not circular. An entity's own state keeps rule 1.
- lowpass_dt also derives a device class and a state class for its attribute sources; the
  card doesn't need them.

### 4. The mean of a circular value — Home Assistant is the reference, set by the user

| card 1.3 | Home Assistant | lowpass_dt |
|---|---|---|
| every mean of an angle: a column's point and its min/max (`card-datasets.js`), the average over a graph (`showStats`), an arrowline's arrow (`deps/timeline.js`), the turn an angle's curve is shown in (`card-datasets.js` `_placeCircular`, given to `Chart.hecCircular.place`, which works out none) — the one rule in `history-stats.js` `meanOf` | `sensor/recorder.py` `_time_weighted_circular_mean`, `recorder/statistics.py` `weighted_circular_mean` (its statistics of a `measurement_angle`) | `filter.py` `update_from_source` — the same rule (its weights its EMA's: each value's duration times exp(−age / tau)), checked by its session against Home Assistant's `weighted_circular_mean` |

Home Assistant's circular mean is the one to use (set by the user, 1.2.90: it replaced
lowpass_dt's shortest-way mean, `Σ w · wrap(x − m) = 0` — a mean with several solutions when
the values are spread, not made of partial means, different from Home Assistant's
statistics): each value a unit vector at its angle (`2π x / P`), weighted by how long it was
in force (the value before counts for the interval since it: zero-order hold); the mean the
direction of their sum, `atan2(Σ w sin, Σ w cos)`, given in the turn wanted (the first
value's, or an estimate's). The min and the max: the mean plus the extreme shortest-way
difference `wrap(x − m)`, `wrap(d) = ((d + P/2) mod P) − P/2` (Home Assistant keeps none for
an angle). Home Assistant combines periods by each one's mean weighted by the length of its
sum (`mean_weight`) — exact; the card, given only their means, weights them by how long.

### 5. A lowpass_dt entity, its source and its entity_id — the card reads what lowpass_dt writes

| card 1.3 | lowpass_dt |
|---|---|
| `history-series.js` `slugOf`; `card-config.js` `infoTargets` (a curve's *Info ▸*) | `config.py` `slugify_name`; `sensor.py` (its `entity_id`, its `source` attribute), `publisher.py` |

- A lowpass_dt entity is known by its integration in Home Assistant's registry
  (`hass.entities[id].platform === 'lowpass_dt'`) — never by a `source` attribute alone: other
  integrations have one (a `media_player`'s input).
- Its `source` attribute names what it filters, as written in its configuration: an entity id
  (`sensor.x`), or an attribute as a series id (`climate.salon.current_temperature`, sub-attributes
  dotted too: `weather.home.forecast.0.temperature` — lowpass_dt 1.4.8 on). The card reads it with
  `seriesOf`.
- An entity filtering an attribute is named `sensor.<prefix><source's object_id>_<slug(attribute)>`
  (when no name is given); the entity filtering the source's state, `sensor.<prefix><source's
  object_id>` — the card finds it by taking `_` + slug(attribute) off the entity_id.
- The slug: lowercased, every character neither a letter nor a digit (Python's `isalnum`, the
  card's `\p{L}\p{N}`) a `_`, none doubled nor at an end.
