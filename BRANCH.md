# Branch: v1.3-dev

This branch contains version 1.3 — the repository's default branch, the line released now. It goes
on from 1.2 (`v1.2-dev`, ended at 1.2.105), whose code is stable: its phase of constant evolution
is over.

DO NOT assume that code or architecture from v1.1-legacy (the 1.1 line) still applies.
This branch is allowed to contain breaking architectural changes.
How the code is organized, and the rules that keep its parts apart: see
[ARCHITECTURE.md](ARCHITECTURE.md).

## The constraint of 1.3: clean code

1.3 goes on from 1.2, a complete rewrite whose whole purpose is a clean program. Every change, features
and fixes alike, must keep it so:
- each piece of code in its own layer and module, as ARCHITECTURE.md sets them — gestures
  and what Chart.js can decide alone in `deps/chart-hec.js` / `deps/Chart.js`, what they
  mean for the card in the card's modules, rules on entities in the entity store;
- one implementation per behavior, shared by every caller (card, info panel, mouse, touch,
  pen): no copy, no parallel path for one device or one place;
- a generic Chart.js option rather than a card-specific case inside Chart.js; the contract
  (`deps/Chart Custom.js.md`) updated with it;
- dead code removed, comments saying why rather than history, tests for every behavior.
A change that would break this is redesigned, not merged.

## The cache — set by the user

One cache per card (`card-history.js`), shared by a card made again on the page: by source
(the history, the 5-minute, hourly, daily, weekly and monthly statistics), by series, a track —
its rows in time order, a row's time its only place, and its spans, the time asked (each when
it was asked, and whether it's to be asked again). Nothing kept by day: midnight is a time like
any other. The rules, checked after each change while the tests run (`_checkCache`):
- an answer for a to b replaces the rows there, the span a to b known as of the time it was
  asked — at each time, what's known as of the latest time stays: answers coming in any order,
  one put only where it's the newest —; the states pushed meanwhile it doesn't have kept; the
  history's first row there (the state in force at a, given by Home Assistant): where all the
  time from the row before it is known, the same — dropped — or a change at that very time — a
  value recorded —; else the state at a request's start, no value of the sensor;
- a state pushed: a row at once, nothing else;
- a span final until upto, as of what Home Assistant had written or compiled (proof: the latest
  state of its history, the latest end of its 5-minute or hourly statistics it gave, or was seen
  to have given before, or an hour before) — never as of when it was asked: its recorder writes the
  states late, every `commit_interval`, and dates the first one of an answer, the last it has
  written, by the request's start (its `row_to_compressed_state`) —: the history until proof;
  statistics until the period holding it — the day, week or month going on, given so far, until
  its start;
- a refresh: each span's part after upto, to be asked again — the history's at once; the
  5-minute and hourly statistics' past the periods the entity's history shows without a number
  (Home Assistant compiles none there), once it may have compiled the next one (its end, and
  10 minutes); the day, week or month going on once it may have compiled an hour more —; its
  rows kept and drawn until the answer;
- asked: what no known span holds (or a request under way brings); a gap: what no span holds;
- read: a binary search — the finest source where it has a span, the coarser before its first
  row there (the recorder's retention) and after its statistics' end;
- purged: the farthest from the window first, rows and spans cut together, the state in force
  kept at the cut;
- times: all UTC (ms) — a time zone's only for the display, one for all of it, Home Assistant's own rule
  (`time-zone.js`: its user's profile, *Time zone*); Home Assistant's clock, not
  this device's — every time it dates (a state's last update, a value it recorded, the end of a
  period it compiled) its clock there at least, the most it told kept on this device's steady
  clock (never set): never told earlier than before; a span known as of that, asked up to the
  later of the two clocks — now, for the window in real time too —, this device's less what it's
  ahead of Home Assistant's: told by two new states in a row as old as each other by it, never by
  one, which may have come late; what the page knows of Home
  Assistant (its clock, what it compiled) one for all its cards; every duration this device
  measures (the background's pace) on its steady clock. Its limit: Home Assistant's own clock
  set back (its host's) — told later than it is until it's caught up again, the states pushed
  covering the curves shown meanwhile; the requests' times
  UTC, whole seconds; statistics asked by whole periods — 5 minutes and hours on UTC's grid,
  days, weeks and months on Home Assistant's calendar (its time zone).

## Workarounds of Home Assistant

What Home Assistant does that the card has to make up for — each one named `WORKAROUND` where it's
done, to be taken out once Home Assistant changes.

- **The first state of a history answer is given a false time.** Home Assistant puts first the state in
  force at the request's start, but not since when: its time is thrown away (`last_updated_ts` 0:
  recorder `history`, `_stmt_and_join_attributes_for_start_state`), then replaced by the request's start
  (`row_to_compressed_state`), nothing telling it from a real one. Its recorder writing the states late
  (`commit_interval`), that state may even be an old one, a newer one pushed already. Made up for:
  - the row marked (`b`: `card-history.js` `_mergeLayer`), never taken for a value recorded then: dropped
    where the row before tells the same, *< time* in the tooltip (`undated`) where nothing tells since when;
  - the history asked again from the last state Home Assistant is known to have written (`_answered`:
    proof), never from when it was asked last: its first state then never comes after a newer one.
- **Home Assistant gives no clock.** Its time is told by its states' last update (`noteHaClock`): never
  waited for, never asked.

## Loading the window — set by the user

What the window shown needs is asked to Home Assistant in phases (`card-history.js`), through
the page's regulator (`ha-requests.js`). Each answer is drawn as soon as it comes — only the
graphs of the entities it brought something to; answers coming close together (within twice
what a drawing takes, 100 ms at least) drawn once; the graphs on the screen (their plot area, the
curves', at least in part in what the page shows) first, the others right after, one at a time when the page is free — after a gesture,
never during it. What the cache already has is used, unless
phase 0 makes it invalid. The history is never asked before where Home Assistant was seen to
keep none for an entity (an answer beginning well after its start, or empty for a time ended
an hour before it was asked — nearer, its first rows may not be written yet: the recorder's
retention, the entity created later) — an attribute, told by its entity's history.

- **Phase 0 — probes** (the goal and the words: `CLAUDE.md`, *Which source a curve is drawn
  from* — *valid* here means *to be used*, never that the statistics exist), once a session per entity with statistics, all of them in one request,
  nothing else asked meanwhile:
  - their history's last hour asked — the verdict from Home Assistant's answer itself, never from
    the cache (a load started again meanwhile empties it) (short: a sensor flooding its history — 1000 values an
    hour — costs little): the 5-minute statistics valid — the hourly ones too — once 5
    intervals there are each under 4 min (counting stops there: no sort, no list); the
    hourly ones valid when the mean gap (1 h divided by the count; no value: infinite) is
    under 15 min;
  - otherwise (a sparse sensor, never one flooding) its last 24 h asked, in one request for
    them all: the hourly ones valid once 5 intervals there are each under 50 min — how often
    the sensor speaks when it speaks, whatever its silences;
  - only the intervals between two numbers count (an unavailable state and the value after
    it, a restart, tell nothing of the sensor);
  - the daily, weekly and monthly ones always valid;
  - the verdict holds for the session (a day on this device, a new version of the card
    purging it; probed again when the card is shown again, the former one kept without an
    answer); 5-minute statistics it makes invalid are never asked nor drawn;
    hourly ones it makes invalid are drawn only where the history isn't kept (past the
    recorder's retention), the history first wherever it is; both exported wherever Home Assistant has them.
- **Phase 1 — the coarse source,** the heavy one (Home Assistant reads every hourly row,
  whatever the period; may not exist) — loaded one way, whatever the cache has already:
  - a short part (200 periods at most: a day, a side, the hours not compiled yet) the same for
    several entities, one request for them all;
  - a larger one in 3 blocks from the right, each twice as long as the one before (1/7, 2/7,
    4/7 of it), the entities in 4 groups (Home Assistant's workers), a request each: every
    curve on the screen shows something soon, few requests in all (each costs Home Assistant a
    fixed time) — phase 2's the same. Measured on a real Home Assistant, a year of 37 real
    sensors: every curve begun 6 times sooner than a request per entity, the whole 5 % longer;
    in 10 equal blocks, 20 % longer;
  - the most precise valid statistics of the hourly family (hour, day, week, month) giving at
    least 100 points over the width shown — never finer than a column of pixels shows;
  - over the window and its sides — a width, a month at most, or what the automatic Y axes look
    at, wider — in real time, the left side only (nothing carried over to the right);
  - the automatic Y axis is worked out from it.
  - Without it (a window too short), what the automatic Y axes look at alone (`yScaleZone`; none
    at `yScaleSteadiness: 0`) — to whole days —, from the hourly statistics compiled, one
    request for every entity (README_Full.md, *What counts around the window*). An entity
    without statistics: what the cache has, nothing asked for it.
- **Phase 2 — the fine source,** only when a column of pixels lasts less than an hour (may be
  the only phase):
  - the history or the 5-minute statistics, by the column's width; the history when the
    5-minute ones are invalid;
  - without phase 1, where it comes back empty or starting late (past the recorder's
    retention): the hourly statistics there; where they're empty too after the 5-minute ones,
    the history;
  - the Y axis worked out here when there was no phase 1;
  - up to a day, in one block (whole hours); longer, in 3 blocks from the right as phase 1 —
    measured on a real Home Assistant with a month of 42 real sensors: 7 days 40 % shorter
    than in blocks of a day. A sensor flooding its history (30 values a minute), 2 days: every
    curve begun 6 times sooner than in blocks of a day, the whole 20 % shorter; in one block,
    15 % longer;
  - block by block, the entities of a source on the screen in 4 groups (Home Assistant's
    workers), in the graphs' order: a request per group — few requests (each costs Home
    Assistant a fixed time), every worker busy, still drawn as they come —; those off the
    screen too, but their history, light, in one.
- **Without phase 2,** where phase 1's statistics begin after the window's start (a state
  class given later, a change of unit): the history before them, in one request.
- **The history after the statistics** (what Home Assistant hasn't compiled yet): the entities
  from the same time together, in one request.
- **Sending:**
  - one queue: the window of the graphs on the screen first (phases 1 and 2), then that of
    the graphs off the screen, then the sides — each by phase, then phase 2's block, then the
    graphs' order —: what's shown complete as soon as it can be, Home Assistant's time the
    same in all; phase 2 queued right behind phase 1, without waiting for its answers; phase
    1's parts wholly outside the window shown (its sides, the window moved) — phase 3 —
    last; a request bringing nothing to the window
    shown now after — one asked for a window before, bringing some of this one, keeps its
    place (the window moved: arrows, a drag, a zoom);
  - the window shown loading as long as a request bringing some of it is under way;
  - no delay between requests, never the same request sent twice while its answer may come: one
    that doesn't come within a minute (an export's: 2 min) is a failure as another (`inTime`), what
    failed asked again 10 s later (`readAgainLater`; an export never, the user told); a type of
    request failing, one of them at a time after a pause — 2 s, doubled at each failure, a minute at
    most (`askHa`), none once the user asks again, is back, or the connection is —: never all at once;
  - 4 in flight at most (Home Assistant's workers): a fixed count, nothing measured — requests
    of sizes that different tell nothing of its load by their time.
- **Background,** once phase 2 is over, with the anti-flood pacing (one request at a time, only
  when nothing else is under way, 1 s after the last change, then a pause of twice what the
  last one took, 1 s to 30 s):
  - first, the history of the circular axes over the window shown, where they're drawn from
    statistics (Home Assistant averages angles as plain numbers — not those of state class
    `measurement_angle`, their statistics' mean circular);
  - then the exports' probes: what each source can give the entities exported, a request at
    most;
  - then each side widened: phase 2's source in blocks of the window's length up to a day, of
    a day up to 10 days, of a tenth of it beyond (a calendar month at most), phase 1's in
    blocks 10 times as long — every entity alike, the entities of a source in one request;
  - the memory bounds kept (filled ahead up to 300 000 rows, purged past 1 000 000 to 800 000) — never the zone phase
    1 asks: the window and its sides.
- **Drawing** what the cache holds — after an answer, only the graphs it changed something of;
  all of them once the window or the present moved by a column of pixels:
  - the coarsest valid source whose period a column of pixels holds — no min, mean and max
    worked out from many values for nothing —, a finer one only where it lacks (the last
    minutes, not compiled yet), a coarser one where nothing finer is kept; an angle from its
    history first (the statistics' mean is wrong for it);
  - statistics Home Assistant made up (a sensor silent: its last value carried, min = mean
    = max): a run of 5-minute or hourly ones at the same value, one value held to the run's
    end — a silence of smart mode;
  - the min/max band of a point over the time its values cover only — from a point to the next
    where their times meet, a point alone a bar —; a plateau of smart mode without one.

## Planned

1.3-only features, to do when the time comes (each one a reason for a 1.3 release).

None at the moment.

## Planned, once the 1.1 line is dropped

Not before 1.3 is the only line maintained: these changes are too large to port to 1.1.

None at the moment.

## Ideas for a far future, once every browser supports what they need

Not planned: kept here so they aren't lost.

- **Menus following the scroll natively.** Today `followAnchor` (`card-menus.js`) watches each
  frame while a menu is open: it moves the menus with what opened them, masks what goes past
  their zone (`clip-path`) and closes them once their first line is wholly out (the rule in
  `CLAUDE.md`). A native version:
  - each menu placed in the flow of what opened it (the graph, the field), not in the toolbar:
    it scrolls with it with no code, and goes under a sticky toolbar or Home Assistant's header
    by its z-index (to check first: the graphs must not each create a stacking context);
  - each menu and its submenus in a container larger than the menu, from the menu's top to the
    bottom of the display zone, in `overflow: clip`: a submenu can show below its menu (needed
    for one opened from a bottom line), yet nothing ever goes past the container — the mask is
    native;
  - closed by an `IntersectionObserver` on its first line (a submenu: the container as root; a
    menu: the screen, `rootMargin` taking off the sticky toolbar and the header, which an
    observer doesn't see), on events instead of each frame;
  - a submenu following its line as its menu's list scrolls: a `scroll` listener, or natively
    scroll-driven animations (`scroll-timeline`, `timeline-scope`) once Firefox has them;
  - CSS Anchor Positioning (`anchor-name`, `position-visibility`) as another way: in every
    browser only since January 2026 (Firefox 147, Safari 26), anchoring across shadow trees
    still uneven, Home Assistant's app often in an older WebView, the curve labels and the ⠿
    zone drawn in the canvas (an invisible element would have to stand there), and
    `position-visibility` hides a whole menu where the rule masks only what goes past.
