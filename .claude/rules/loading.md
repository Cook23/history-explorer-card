---
paths:
  - "src/card-history.js"
  - "src/ha-requests.js"
  - "src/card-datasets.js"
  - "src/card-timerange.js"
  - "src/history-csv-exporter.js"
---

# The source of a curve, the time

## Which source a curve is drawn from

The goal (set by the user): **the best choice between speed and exactness** — in practice, the
optimum of three things together: **the rows exchanged, the exactness, Home Assistant's load**. A
change that improves one is judged on the other two. In this order:

1. **A first pass, quick**: something about right, so that the user never waits in front of an
   empty screen. It may use a coarser source than the final one.
2. **A second pass, exact**: the best data there is, no more precise than what the screen shows.
3. **Then the cache filled ahead, in the background** — predictive: what the user will most likely
   want next, from adjoining periods:
   - the period shown, for the curves outside the viewport (the user scrolls the page);
   - the periods next to it, for the curves shown (the user pans the time);
   - the periods next to it, for the curves outside the viewport (both).

**A compromise, not a blind rule** (set by the user): the code already balances the three. Proven by
measures, and kept: requests grouped are faster (the periods next to the window asked for every
curve together, on the screen or not); Home Assistant's database (MariaDB) works on 4 requests at a
time.
It may be improved — nobody knows it's the best for every sensor, however often it speaks —, when
something abnormal is found: measured first, never on a guess (5-minute statistics imagined
faster than the history). Measured on the user's real month (37 sensors, windows of 7 days, the
rows only): the card's choice 31,652 rows, the lightest possible 29,166; the history alone 43,999,
the 5-minute statistics alone 74,592. The conclusion (set by the user): **a compromise is as good
as another when they differ by a few percent** — left as it is —, above all when not everything can
be simulated in real conditions: that's why the card has a performance test and its report (*Tests
(beta) ▸ Performance*), run by the user on the real Home Assistant.

Everything in the loading was built for it; its detail is in `BRANCH.md`, *Loading the window*.

- **Two words, never mixed.** Statistics **exist** (Home Assistant has them): they're exported,
  whatever the card draws. An entity with history has its 5-minute statistics too, and the other
  way round: the two go together in Home Assistant — but for an attribute: none; and for
  periods without statistics (a unit changed, a state class given later or gone: the former ones
  kept). So an export is never greyed because the curve doesn't use its source —
  only when it's certain that there's nothing, for good; in doubt (Home Assistant busy, restarting,
  the connection lost), never. One with nothing says so, by the card's own short message
  (`showMessage`, as an unread YAML's) — set by the user.
  Statistics are **to be used**: their period suits what is shown and the
  sensor. (The code and `BRANCH.md` say *valid* for *to be used*.)
- **5-minute statistics are to be used only when both are true:**
  - a column of pixels lasts 5 minutes at least — under it, the history is more exact;
  - the sensor speaks more often than every 5 minutes. For a period without a new value, Home
    Assistant copies the last one (min = mean = max): more rows than the history, less exact.
- **Statistics longer than an hour** (day, week, month) are not kept by Home Assistant: it works
  them out from the hourly ones at each request — no gain in its time, only in rows sent.

The mistake not to make again (1.3.1b3, undone): a sensor fast when it speaks but silent most of the
time (a car's charge) judged *to be used* from its fast hours. On the user's data, 7 days of four
sensors: 1,949 rows of history, 8,064 of 5-minute statistics — 7,489 of them copies.

## Time

- **Timestamps are in UTC**, and UTC is kept everywhere, up to as close to the display as
  possible: the local time (and its summer / winter jumps) only where it is shown.
- **Home Assistant is the source of truth for the time**, but its time can jump forward or
  backward (an NTP update, for example). Such a jump is handled as well as possible; holes (its
  time jumping forward) and overwritten data (its time jumping backward) are accepted.
- A hole shown is not a problem. A jump backward must not give an ugly display: the end of the
  data is overwritten — the samples after the new one's time dropped, the new one kept —, with
  an error logged in the console when more than one sample is dropped. A jump backward should
  be a few hundred ms at most: only the last sample should be overwritten by the new one
  received with a timestamp that jumped back.
