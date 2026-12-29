// The card's history data: the cache of what Home Assistant returned (history and
// long-term statistics), filled on demand for the time window shown, and the user's own
// state process function. Part of HistoryCardState (added to it in history-explorer-card.js).

import { optionSeriesIdsOf, optionSeriesOf } from "./card-datasets.js";
import { seriesOf, seriesState, attributeHistories, seriesOfGraphs, msOf, utcText, timeOf, isAttribute, HOUR_MS, DAY_MS, PERIOD_MS } from "./history-series.js";
import { STATE_NOT_LISTED, OPTION_DEFAULTS, YEAR_HOURS, MAX_RANGE_YEARS, STATS_EXPORT_PERIODS, INDIRECT_OPTIONS, configWarning } from "./history-options.js";
import { perf, REDRAW_CAUSES } from "./card-perf.js";
import { haRequests, HA_WORKERS, askHa, EXPORT_ANSWER_MAX_MS, TRY_AGAIN_MS } from "./ha-requests.js";
import { heardStates } from "./live-states.js";
import { appendAll, minOf, maxOf, entryOf, asList } from "./history-arrays.js";
import { isMissingState, numberOf, isNumber } from "./history-units.js";
import { inTurn } from "./history-stats.js";
const moment = window.HXLocal_moment;

// The period of the long-term statistics asked, in ms (statistics.period)
// (a period it doesn't know: the default one's)
const periodMs = p => PERIOD_MS[p] ?? PERIOD_MS[OPTION_DEFAULTS.statistics.period];
// Home Assistant's short-term statistics: every 5 minutes, kept as long as the history
// (recorder purge_keep_days) — what it returns is taken, nothing assumed
const FINE_PERIOD = '5minute';
// Home Assistant's daily, weekly and monthly statistics, from its hourly ones, its calendar's: for a
// column of pixels that long or more (a month counted 30 days), and as a coarse source drawn first
const CALENDAR_PERIODS = ['day', 'week', 'month'];
// The kinds of statistics, from the finest: the 5-minute ones, those of the period, the calendar's —
// LONG_KINDS: the long-term ones (one there, all of them)
const LONG_KINDS = ['stats', ...CALENDAR_PERIODS], STATS_KINDS = ['fine', ...LONG_KINDS];
// A shown entity changed: its recent history refreshed at most once every 2 s, never sooner
// than five times what drawing the graphs again last took (see scheduleAutoRefresh)
const AUTO_REFRESH_MIN_MS = 2000, AUTO_REFRESH_BUILD_FACTOR = 5;
// (that time (ms) at most: the device asleep meanwhile, it would count its sleep)
const BUILD_MAX_MS = 5000;
// A year's days, and the cache's days at most: twice the longest time range, for the window
// to be moved back a whole range
const YEAR_DAYS = YEAR_HOURS / 24, CACHE_MAX_DAYS = 2 * MAX_RANGE_YEARS * YEAR_DAYS;
// The cache's layers, one per kind of request: the history, the 5-minute statistics, the
// statistics of the period, the daily, weekly and monthly ones — from the finest
const LAYERS = ['history', ...STATS_KINDS];
// The revision of a track's rows (tr.rev): one more at each change of any of them, or of the time
// they cover by a column of pixels (_putRows) — a stamp never given twice, whatever the track (see
// rowsRevision)
let _rowsRevision = 0;
// The period of a kind of statistics request (Home Assistant's)
const periodOfKind = (kind, period) => kind === 'fine' ? FINE_PERIOD : CALENDAR_PERIODS.includes(kind) ? kind : period;
// Phase 1's source gives the window COARSE_POINTS values at least (see _planOf)
const COARSE_POINTS = 100;
// (the phase of phase 1's parts wholly outside the window shown: sent after phase 2's)
const PHASE_SIDES = 3;
// How far the background widens the cache on each side of the window, in windows
const HORIZON = 4;
// The blocks a long time is asked in, from the right — their shares of it, each larger than the
// one before —: the first one quick, so that every curve shows something soon, few requests in
// all (each costs Home Assistant a fixed time) — see _growingBlocks
const LOAD_SHARES = [1, 2, 4];
// The most rows (periods of its source) a part of phase 1 asked for every entity in a single
// request may hold — a larger one, in blocks (_growingBlocks)
const GROUP_MAX_ROWS = 200;
// (the plot's width, a fraction of it: a change smaller ignored before drawing the window again
// whole — see _withinAColumn)
const PX_HYSTERESIS = 0.01;
// (the answers drawn: no sooner than this after the last drawing — see _drawSoon)
const DRAW_GAP_MIN_MS = 100;
// The graphs far from the screen drawn after those on it (see _drawStaleSoon): each when the
// page is free, at most STALE_IDLE_WAIT_MS later; a gesture going on, looked at again every
// STALE_GESTURE_WAIT_MS
const STALE_IDLE_WAIT_MS = 500, STALE_GESTURE_WAIT_MS = 200;
// Which statistics are drawn — set by the user (CLAUDE.md, Which source a curve is drawn from;
// BRANCH.md, Phase 0): never changed without the user's agreement on the rule itself.
// Statistics of a period shorter than an entity's own would make up values between its own
// (a value held, drawn as twelve the same, then a step — more rows than its history, less exact): told once a session, at the start, by
// probing its history (_probeFine) — its last PROBE_MS (short: a sensor flooding its history
// costs little): its 5-minute statistics valid where PROBE_COUNT intervals between its values
// there are each under FINE_GAP_MS (how often it speaks when it speaks, whatever its
// silences), its hourly ones too, or where the mean time between its values (that time divided
// by their count; none: infinite) is under HOUR_GAP_SHORT_MS; else — a sparse sensor, never one
// flooding — its last PROBE_LONG_MS: its hourly ones valid where PROBE_COUNT intervals there
// are each under HOUR_GAP_MS — the daily, weekly and monthly ones always. Only the intervals
// between two numbers count (an unavailable state and the value after it, a restart, tell
// nothing of the sensor). Statistics not valid never used nor drawn — exported all the same (see
// _relevant). SENSOR_GAPS: by entity, { fine, hour } — whether they're valid; PROBES: by
// entity, its probe under way (a promise)
const PROBE_MS = HOUR_MS, PROBE_LONG_MS = DAY_MS, PROBE_COUNT = 5, FINE_GAP_MS = 4 * 60e3, HOUR_GAP_SHORT_MS = 15 * 60e3, HOUR_GAP_MS = 50 * 60e3;
const SENSOR_GAPS = new Map(), PROBES = new Map();
// What each probe found (the performance test's report): by entity, { at (when), n, short,
// shortest (its last hour, see _speaks), long (its last day, when asked) } — or { at, kept: true }
// for a verdict read from this device
export const PROBE_INFO = new Map();
// (the verdicts kept on this device read once a page: see card-storage.js keptProbes)
let probesRead = false;
// The caches of the page, by card (pageKey: its name and its YAML — two different cards never
// share one) — { cache, tid }: a card made again on the same page — Home Assistant drawing the
// dashboard again — takes back what its cache held, and asks only what came since (see
// initCache); a card off the page, its cache let go PAGE_CACHE_KEPT_MS later, unless a card
// took it back or it came back (leavePage, backOnPage)
const PAGE_CACHES = new Map(), PAGE_CACHE_KEPT_MS = 10 * 60e3;
// How long a card must have been off the page to be shown again when back (backOnPage) — set by
// the user: what it reads again is there for what may have changed while the user was away (an
// entity modified in Home Assistant's settings) — a real absence; in less than AWAY_MS nothing
// can have been changed. A card made again in place (Home Assistant drawing the dashboard
// again: its configuration changed, its edit mode — placed again within a few frames, its
// masonry waiting for each card's size) never left the screen. A last resort (set by the user:
// telling two cases apart by a delay is to be avoided): nothing else tells them apart, both
// coming back the same way; back from the entity dialog it opened, an event says it — read
// again each time, no delay (card-gestures.js entityInfoClosed)
const AWAY_MS = 2000;
// Every time in the cache is UTC (ms since 1970) — the local time only for the display. Times
// on a grid of UTC (ms): t at the start of its step, or at the end — the next one, unless t is one
const gridDown = (t, step) => Math.floor(t / step) * step, gridUp = (t, step) => Math.ceil(t / step) * step;
// Home Assistant's calendar — its time zone (tz: hass.config.time_zone; none: this device's) —:
// its daily, weekly (from Monday) and monthly statistics are its days, weeks and months
// there → { start(t, unit): the start of the one holding t, add(t, n, unit): n of them after
// the one starting at t } (ms; unit 'day', 'week' or 'month')
const CALENDARS = new Map();
function haCalendar(tz)
{
    if( CALENDARS.has(tz) ) return CALENDARS.get(tz);
    let fmt;
    const _o = { hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' };
    try { fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, ..._o }); }
    catch( e ) { fmt = new Intl.DateTimeFormat('en-US', _o); }
    const _parts = t => { const o = {}; for( const p of fmt.formatToParts(new Date(t)) ) o[p.type] = Number(p.value); return o; };
    // (how far the zone's time is from UTC at t; the time of a date's midnight there)
    const _offset = t => { const p = _parts(t); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
    const _midnight = (y, m, d) => { const u = Date.UTC(y, m, d); return u - _offset(u - _offset(u)); };
    const _day = p => new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
    const cal = {
        start(t, unit) {
            const p = _parts(t);
            if( unit === 'month' ) return _midnight(p.year, p.month - 1, 1);
            return _midnight(p.year, p.month - 1, p.day - ( unit === 'week' ? ( _day(p) + 6 ) % 7 : 0 ));
        },
        add(t, n, unit) {
            const p = _parts(t);
            return unit === 'month' ? _midnight(p.year, p.month - 1 + n, 1) : _midnight(p.year, p.month - 1, p.day + n * ( unit === 'week' ? 7 : 1 ));
        },
    };
    CALENDARS.set(tz, cal);
    return cal;
}
// The state in force a request of the history began at (b: see _mergeLayer) — no change of
// the sensor — left out where the row before it gives the same: never drawn, exported or
// counted as a value (a point at midnight that was never recorded, a silence cut in two); kept
// where it tells what nothing before it does (nothing loaded before it, another state, a
// period of statistics whose values varied — its mean isn't the state then). The row before:
// a state, or statistics of a single value (min = mean = max: the value held — Home Assistant's
// made up for a silence, see heldRuns), the same value
const _sameValue = (a, b) => isNumber(a) && isNumber(b) ? numberOf(a) === numberOf(b) : String(a) === String(b);
const _repeats = (p, x) => _sameValue(p.state, x.state) && ( !p.statistics || p.statistics.min === p.statistics.max );
// (two rows of the same time: the history's to the µs, a state pushed to the ms)
const _sameTime = (x, y) => Math.abs(timeOf(x) - timeOf(y)) < 1;
// (two lists of rows giving the same: their times, their states, their periods and extremes)
const _sameRows = (p, q) => p.length === q.length && p.every((x, k) => {
    const y = q[k], s = x.statistics, t = y.statistics;
    return x === y || _sameTime(x, y) && _sameValue(x.state, y.state) && !s === !t && ( !s || msOf(s.end) === msOf(t.end) && String(s.min) === String(t.min) && String(s.max) === String(t.max) );
});
const withoutRepeats = rows => rows.filter((x, k) => !x.b || !k || !_repeats(rows[k - 1], x));
// Statistics Home Assistant makes up: a period where the sensor sent nothing gets its last
// value — its min, mean and max the same. A run of them, each following the one before, of the
// same period and the same value, is the value held: one row, the first, lasting until the
// run's end (statistics.held; statistics.period: the period of each) — none where it holds
// the value of the row before it. The 5-minute and hourly
// statistics of a measurement only (a total's state is a level, not a value made up)
function heldRuns(rows)
{
    const _flat = st => st?.raw && st.raw.mean !== undefined && st.raw.mean !== null && st.min === st.max && st.max === st.mean;
    const out = [];
    for( const x of rows ) {
        const p = out[out.length - 1], st = x.statistics, ps = p?.statistics;
        if( _flat(st) && _flat(ps) && st.mean === ps.mean ) {
            const P = ( ps.period ?? msOf(ps.end) - timeOf(p) ), Q = msOf(st.end) - timeOf(x);
            if( P === Q && P <= HOUR_MS && timeOf(x) === msOf(ps.end) ) {
                out[out.length - 1] = { ...p, statistics: { ...ps, end: st.end, held: true, period: P } };
                continue;
            }
        }
        out.push(x);
    }
    // (a run held at the value of the row before it — the silence going on, through a time
    // where nothing was made up: the history kept there, its blocks' joins —: no value of its
    // own, the one before lasting over it)
    return out.filter((x, k) => !( x.statistics?.held && k && _sameValue(out[k - 1].state, x.state) ));
}
// (two lists of rows in time order, merged in time order)
function mergeRows(a, b)
{
    const out = [];
    let i = 0, j = 0;
    while( i < a.length || j < b.length )
        out.push(j >= b.length || ( i < a.length && timeOf(a[i]) <= timeOf(b[j]) ) ? a[i++] : b[j++]);
    return out;
}
// (rows in time order: the index of the first one at time t or later — after: later than t)
function rowIndex(rows, t, after = false)
{
    let lo = 0, hi = rows.length;
    while( lo < hi ) {
        const m = ( lo + hi ) >> 1, x = timeOf(rows[m]);
        if( after ? x <= t : x < t ) lo = m + 1; else hi = m;
    }
    return lo;
}
// (a track's spans — in time order, never overlapping, each { a, b, at, stale }, see the
// cache —: [a, b) set to v, the parts of the others there taken out)
function setSpan(spans, a, b, v)
{
    const out = [];
    for( const s of spans ) {
        if( s.b <= a || s.a >= b ) { out.push(s); continue; }
        if( s.a < a ) out.push({ ...s, b: a });
        if( s.b > b ) out.push({ ...s, a: b });
    }
    out.push({ ...v, a, b });
    return out.sort((p, q) => p.a - q.a);
}
// (spans in time order — those keep takes —: their time as ranges [a, b), those touching joined)
function rangesOf(spans, keep = null)
{
    const out = [];
    for( const s of spans ) {
        if( keep && !keep(s) ) continue;
        const l = out[out.length - 1];
        if( l && s.a <= l[1] ) l[1] = Math.max(l[1], s.b); else out.push([s.a, s.b]);
    }
    return out;
}
// (a span known: not to be asked again — see _forgetToday)
const known = s => !s.stale;
// The time a row lasts until, as it says itself (ms): its period's end, a state's own time
const endOf = x => msOf(x.statistics?.end ?? x.last_changed);
// (the time spans know, as ranges — the same list while the spans are: never changed in place)
const KNOWN_RANGES = new WeakMap();
const knownRanges = spans => entryOf(KNOWN_RANGES, spans, () => rangesOf(spans, known));
// (the parts of the time spans answer for good, up to the end of what Home Assistant had then)
const answered = spans => spans.filter(known).map(s => [s.a, Math.min(s.b, s.upto ?? s.at)]);
// An empty cache holding the last days of time: by layer, by series, its track (see the cache)
// (hours: the stamps of its hours around the window, by series — see _noteHours)
const newStore = days => ({ from: gridDown(Date.now(), DAY_MS) - days * DAY_MS, hours: new Map(), layers: Object.fromEntries(LAYERS.map(l => [l, new Map()])) });
// (the parts of [a, b) outside ranges list, in order)
function outside(a, b, list)
{
    const out = [];
    // (all of it in one of them, mostly: none)
    if( list.some(([p, q]) => p <= a && q >= b) ) return out;
    let x = a;
    for( const [p, q] of [...list].sort((u, v) => u[0] - v[0]) ) {
        if( q <= x ) continue;
        if( p >= b ) break;
        if( p > x ) out.push([x, Math.min(p, b)]);
        x = Math.max(x, q);
        if( x >= b ) break;
    }
    if( x < b ) out.push([x, b]);
    return out;
}
// The background never loads Home Assistant: one request at a time, only when nothing else is
// under way nor a gesture going on, AHEAD_GAP_MS after the window last changed, then twice
// what the last one took after it ended (Home Assistant busy for it a third of the time at
// most) — AHEAD_GAP_MS to AHEAD_GAP_MAX_MS (see _background)
const AHEAD_GAP_MS = 1000, AHEAD_GAP_MAX_MS = 30000;
// (an export's requests: see _ask)
const _EXPORT = { max: EXPORT_ANSWER_MAX_MS };
// The cache filled around the window in the background only while it holds fewer rows than
// this, all entities and layers together
const AHEAD_MAX_ROWS = 300000;
// Past CACHE_MAX_ROWS rows in the cache, the least useful purged until it's back under
// CACHE_KEPT_ROWS: the days farthest from the window first, their history first, then their
// 5-minute statistics, the hourly and daily ones last; never the window nor its sides
// (_sideOf). A row, measured in Chrome: some 50 bytes of the history, 190 of the statistics —
// 190 MB at most, a fifth of what Chrome gives a page on a phone with 4 GB (a quarter of the
// device's memory: V8's OldGenerationSizeFromPhysicalMemory)
const CACHE_MAX_ROWS = 1000000, CACHE_KEPT_ROWS = 800000;
// Home Assistant's clock, not this device's (see _haNow): every time Home Assistant gives —
// a state's last update (every state looked at once every HA_CLOCK_SCAN_MS at most), a value
// of its history, the end of a period of its statistics — telling how far its clock is ahead
// of this device's steady one (performance.now: never set) at least: the most it told, kept —
// Home Assistant's now never told earlier than it was before
const HA_CLOCK_SCAN_MS = 5000;
// (this device's steady clock, ms — on the same scale as Date.now when the page opened —: every
// time this device measures — how long since, how long until — never its clock, which may be set)
const steadyNow = () => performance.timeOrigin + performance.now();
// What the page knows of its Home Assistant — one for every card of the page, whatever cache
// each has (a card made again shares its cache, see PAGE_CACHES): how far its clock is ahead of
// this device's steady one at least (ahead — see _noteHaTime), when its states were last looked
// at for it (scanned), and how far it was seen to have compiled its statistics, 5-minute and
// hourly (compiled, by compiledOf — see _answered)
// The process expressions compiled (buildProcessFunction): their function, null for one not valid
const PROCESS_FUNCTIONS = new Map();
const HA_KNOWN = { ahead: undefined, scanned: -Infinity, compiled: new Map() };
// How late Home Assistant may be with a period's statistics: it compiles them once the
// period has ended (within seconds — room left for it being slow)
const STATS_LAG = 10 * 60e3;
// What Home Assistant compiles: its 5-minute and hourly statistics, once their period has
// ended — its daily, weekly and monthly ones made from the hourly ones when asked (the one
// going on given too, so far). A statistics row final once the 5 minutes, or the hour, holding
// its end were compiled (see _answered)
const compiledOf = name => name === FINE_PERIOD ? FINE_PERIOD : 'hour';
// The longest Home Assistant's recorder may take to write a state in the history: well above
// its commit_interval (5 s by default) — an empty history for a time ended earlier than that
// before it was asked tells there is none, never one not written yet
const RECORDER_WRITE_MAX_MS = HOUR_MS;

export class CardHistory
{
    // --------------------------------------------------------------------------------------
    // The cache (this.cache: see newStore), from `from` (cacheSize days ago at first — further
    // back as far as the background fills it, _growCache) on: by layer — the history (hist),
    // the 5-minute statistics (fine), the statistics of the period, hourly by default (stats),
    // the daily, weekly and monthly ones —, by series, a track: its rows in time order —
    // { last_changed, state }, a statistics row also statistics: { end, min, mean, max } —,
    // a row's time its only place, and its spans: the time asked, in order, each { a, b, at:
    // when it was asked, stale: to be asked again }. A span holds every row of its time Home
    // Assistant had when it was asked; the history's first row there, its state at the start,
    // given with each request (a boundary, b: see _mergeLayer). What's lacking is what no known
    // span holds (_lacking); a refresh makes the part of a span asked before its end stale
    // (_forgetToday), its rows kept and drawn until the new ones come; nothing was ever asked
    // where no span is: a gap, never drawn over (see cachedHistory). A state Home Assistant
    // pushes: a row at once (addLiveState). The statistics asked by whole days, the history
    // and the 5-minute ones by whole hours — Home Assistant's periods —, none of it kept by day
    // --------------------------------------------------------------------------------------

    // Is the cache made (initCache)?
    _cacheReady()
    {
        return !!this.cache?.layers;
    }

    // Series id's track in a layer (see the cache) — make: made when there's none; else
    // undefined for none
    _track(layer, id, make = false)
    {
        const m = this.cache.layers[layer];
        let t = m.get(id);
        if( !t && make ) m.set(id, t = { rows: [], spans: [] });
        return t;
    }

    // A time Home Assistant gave (ms): its clock at that time at least (see HA_CLOCK_SCAN_MS)
    _noteHaTime(t)
    {
        if( Number.isFinite(t) ) HA_KNOWN.ahead = Math.max(HA_KNOWN.ahead ?? -Infinity, t - steadyNow());
    }

    // The states Home Assistant gives (hass): their newest last update (see _noteHaTime)
    noteHaClock(hass)
    {
        const _now = steadyNow();
        if( _now - HA_KNOWN.scanned < HA_CLOCK_SCAN_MS ) return;
        HA_KNOWN.scanned = _now;
        let lu = -Infinity;
        for( const st of Object.values(hass?.states ?? {}) ) { const t = Date.parse(st?.last_updated); if( t > lu ) lu = t; }
        this._noteHaTime(lu);
    }

    // Home Assistant's now (ms) — never later than it is: the time an answer is known as of
    // (a span's at), never this device's clock, which may be set otherwise (see _noteHaTime) —
    // this device's, until Home Assistant has given a time
    _haNow()
    {
        return HA_KNOWN.ahead !== undefined ? steadyNow() + HA_KNOWN.ahead : Date.now();
    }

    // How far Home Assistant may have values (ms): the later of this device's now and Home
    // Assistant's (_haNow) — what is asked goes there: asking past what it has costs nothing,
    // knowing it never comes from that (see _haNow)
    askNow()
    {
        return Math.max(Date.now(), this._haNow());
    }

    // What the cache holds against its rules (see the cache), checked after each change
    // while the tests ask for it (window.__HEC_CHECK_CACHE): each broken rule put in
    // window.__HEC_CACHE_ERRORS — where (the change), the layer, the series, what's wrong.
    // In each track: its rows in time order, never two of the same time where one is the
    // card's own (a state pushed, live; a request's start, b) — Home Assistant's alone may
    // share a time, as it gives them —; its spans in order,
    // never overlapping nor empty; every row but a state pushed (live) within a span; the
    // history: no state at a request's start (b) where all the time from the row before it is
    // known — the same, dropped; another, a value recorded there (see _putRows)
    _checkCache(where)
    {
        if( !window.__HEC_CHECK_CACHE || !this._cacheReady() ) return;
        const _err = (l, id, what) => ( window.__HEC_CACHE_ERRORS ??= [] ).push(`${where} ${l} ${id}: ${what}`);
        for( const l of LAYERS ) for( const [id, tr] of this.cache.layers[l] ) {
            const { rows, spans } = tr, _t = k => timeOf(rows[k]);
            for( let k = 1; k < rows.length; k++ ) {
                const d = _t(k) - _t(k - 1), _own = x => x.live || x.b;
                if( !( d >= 0 ) || d < 1 && ( _own(rows[k]) || _own(rows[k - 1]) ) ) { _err(l, id, `rows out of order or of the same time at ${_t(k)}`); break; }
            }
            for( let k = 0; k < spans.length; k++ ) if( !( spans[k].b > spans[k].a ) || k && spans[k].a < spans[k - 1].b ) { _err(l, id, `spans overlapping or empty at ${spans[k].a}`); break; }
            const _all = rangesOf(spans);
            const _out = rows.find(x => !x.live && !_all.some(([a, b]) => a <= timeOf(x) && timeOf(x) < b));
            if( _out ) _err(l, id, `a row outside the spans at ${timeOf(_out)}`);
            if( l === 'history' ) for( let k = 1; k < rows.length; k++ ) {
                const x = rows[k], p = rows[k - 1], t = _t(k);
                if( x.b && !p.live && this._knownSince(tr, p, x) ) { _err(l, id, `a request's start where the time before it is known at ${t}`); break; }
            }
        }
    }

    initCache()
    {
        // (a card made again: the page's cache of this card, what came since it was asked to
        // be asked again)
        const _page = PAGE_CACHES.get(this.pageKey);
        if( _page?.cache?.layers ) {
            this.cache = _page.cache;
            this._keepPageCache();
            this._forgetToday();
            return;
        }
        this.cache = newStore(this.cacheSize);
        this._keepPageCache();
    }

    // This card's cache kept for the page (PAGE_CACHES), nothing letting it go any more
    _keepPageCache()
    {
        clearTimeout(PAGE_CACHES.get(this.pageKey)?.tid);
        PAGE_CACHES.set(this.pageKey, { cache: this.cache });
    }

    // The card off the page: its cache let go PAGE_CACHE_KEPT_MS later — unless a card made
    // again took it back, or this one came back (backOnPage)
    leavePage()
    {
        this._offPage = true;
        this._leftAt = performance.now();
        const _page = PAGE_CACHES.get(this.pageKey);
        if( !_page || _page.cache !== this.cache ) return;
        clearTimeout(_page.tid);
        _page.tid = setTimeout(() => { if( PAGE_CACHES.get(this.pageKey) === _page ) PAGE_CACHES.delete(this.pageKey); }, PAGE_CACHE_KEPT_MS);
    }

    // The card back on the page: its cache kept again
    backOnPage()
    {
        const _page = PAGE_CACHES.get(this.pageKey);
        if( _page?.cache === this.cache ) clearTimeout(_page.tid);
        else if( this._cacheReady() && !_page ) this._keepPageCache();
        // (shown again only after AWAY_MS off the page — README_Full: back on the dashboard)
        if( this._offPage && performance.now() - this._leftAt >= AWAY_MS ) this.shownAgain();
        this._offPage = false;
    }

    // The card shown again — back on the page, the page back in front, or back from the entity
    // dialog it opened (card-gestures.js entityInfoClosed): what it read once
    // from Home Assistant read again, in the background (see _background) — the entities the
    // selectors list, the probes of its statistics
    shownAgain()
    {
        this._readAgain = true;
        // (the window moved to now first, in real time: what came meanwhile is within it)
        if( this._cacheReady() ) this.updateHistoryAutoRefresh();
    }

    // One of them failed: read again as when it's shown again, TRY_AGAIN_MS later
    readAgainLater()
    {
        clearTimeout(this._readAgainTid);
        this._readAgainTid = setTimeout(() => this.shownAgain(), TRY_AGAIN_MS);
    }

    // The time the cache holds widened by days days back (CACHE_MAX_DAYS at most)
    _growCache(days)
    {
        if( this.cacheSize >= CACHE_MAX_DAYS ) return;
        this.cache.from -= days * DAY_MS;
        this.cacheSize += days;
    }

    // The last state of entity id (a series id) in the cache that tells something (not
    // isMissingState) — the latest of every layer's rows —; undefined when the cache has none
    // (nothing asked for it: never asked here)
    lastUsableState(id)
    {
        if( !this._cacheReady() ) return undefined;
        let _best;
        for( const layer of LAYERS ) {
            const r = this._track(layer, id)?.rows.findLast(x => !isMissingState(x.state));
            if( r && ( !_best || timeOf(r) > timeOf(_best) ) ) _best = r;
        }
        return _best?.state;
    }

    // The entities whose history is loaded: those shown, and the series a shown entity's
    // options read (see optionSeriesOf: its color, its fill, its arrows' length) — each once
    historyEntityIds()
    {
        return [...new Set([...seriesOfGraphs(this.graphs), ...this.optionSeriesIds()])];
    }

    // The entities of those series
    shownEntities()
    {
        return [...new Set(this.historyEntityIds().map(id => seriesOf(id).entity))];
    }

    // The series the shown entities' options read (optionSeriesIdsOf)
    optionSeriesIds()
    {
        const ids = new Set();
        for( const g of this.graphs ) for( const e of g.entities ) for( const id of optionSeriesIdsOf(e) ) ids.add(id);
        return ids;
    }

    // The entities whose long-term statistics are asked: those Home Assistant keeps statistics
    // of (a state_class) — shown or read by a curve's options (optionSeriesOf), however they're shown: a curve,
    // bars, a timeline, an arrowline; an angle too (its history asked besides: _angleIds) —,
    // not an attribute (no statistics); none when the statistics are off
    _statisticsIds()
    {
        return this.statistics.enabled ? this.historyEntityIds().filter(id => !isAttribute(id) && this.stateOf(id)?.attributes?.state_class) : [];
    }

    // The entities Home Assistant has statistics of (_statisticIds) — one without a state class
    // any more too, its former ones kept —: asked with what seldom changes (see _background);
    // not known, or the request failed: any may have some
    _askStatisticIds()
    {
        askHa(this._hass, { type: 'recorder/list_statistic_ids' }).then(l => { this._statisticIds = new Set(l.map(x => x.statistic_id)); }, () => this.readAgainLater());
    }

    // May Home Assistant have statistics of series id — never of an attribute —, whether the card
    // draws them or not?
    _mayHaveStatistics(id)
    {
        return !isAttribute(id) && ( this._statisticIds?.has(id) ?? true );
    }

    // The angles among the series with statistics — circular (see circularPeriodOf) wherever
    // one of its uses takes it as such: a curve shown, or an option's entity (a color, a fill,
    // an arrow's length — its own circular, as every option's levels give it), the series being
    // in the cache once —, but those of state class measurement_angle: Home Assistant averages
    // the others as plain numbers — wrong across 0 —, so their history is asked besides
    // wherever they're drawn from statistics (see _askMissing); a measurement_angle's
    // statistics are a circular mean (Home Assistant's sensor/recorder.py), read as any other's
    _angleIds(statIds)
    {
        const _uses = [...this.graphs.flatMap(g => g.entities), ...[...this.optionSeriesIds()].map(id => ({ entity: id, circular: this.resolveOption({ entity: id }, 'circular') }))];
        const _angles = new Set(_uses.filter(e => this.circularPeriodOf(e) && this.getStateClass(e.entity) !== 'measurement_angle').map(e => e.entity));
        return statIds.filter(id => _angles.has(id));
    }

    // The statistics' period of a kind of source — 'stats' the card's own (statistics.period)
    _periodName(kind)
    {
        return periodOfKind(kind, this.statistics.period);
    }

    // What the window reads (ms) — and so what's asked for it (_askMissing): each curve's time
    // (rowsSpan: the window and the whole groups at its edges), by graph, in its order
    // (curves); each series an option reads (series): over the time of the curves it's read
    // for — a color, a fill —, and for an arrow's length the time around the window its scale
    // looks at too (yScaleSides: as an automatic Y axis); all of them together (all: [from, to])
    readSpans()
    {
        const [t0, t1] = this.windowTimes(), Y = this.yScaleSides().flat(), curves = new Map(), series = new Map();
        let A = t0, B = t1;
        const _widen = (id, a, b) => { const x = series.get(id); series.set(id, x ? [Math.min(x[0], a), Math.max(x[1], b)] : [a, b]); };
        for( const g of this.graphs ) curves.set(g, g.entities.map(e => {
            const [a, b] = this.rowsSpan(g, e);
            A = Math.min(A, a); B = Math.max(B, b);
            for( const k of INDIRECT_OPTIONS ) {
                const id = optionSeriesOf(e, k);
                if( id ) _widen(id, k === 'arrowLength' ? minOf([a, ...Y]) : a, k === 'arrowLength' ? maxOf([b, ...Y]) : b);
            }
            return [a, b];
        }));
        return { curves, series, all: [A, B] };
    }

    // An entity's rows from T0 to T1 (ms), with the one before T0 — when nothing between them
    // was never asked: the value in force at T0 (no interpolation issue at the start of a
    // curve, no state disappearing at the start of a timeline) — and the one after T1: the
    // finest it has over the time each source holds — its history, else its 5-minute
    // statistics, its statistics of the period… (layers: those it may be drawn from, the first
    // preferred — see _drawLayers —; else every one, the finest first) —; in a span of a finer
    // one, the coarser ones before its first row and after its last statistics' end (the
    // recorder no longer keeping it there, statistics not compiled yet). What the cache has is
    // drawn at once, however coarse, a finer layer replacing it as it comes. Empty when the
    // cache has none. The times from T0 to T1 (until now) no source it may be drawn from was
    // asked for: their spans [a, b] (notLoaded), gaps never drawn over
    cachedHistory(entity, T0, T1, layers = null)
    {
        const _layers = layers ?? LAYERS;
        // (each layer's rows from the one before T0 to the one after T1, and the time it covers —
        // the time it has a value for —: the history in each of its spans from its first row there
        // to the span's end, from the span's start where the value in force there is known;
        // statistics, their periods — a period Home Assistant compiled none for, not covered)
        const _parts = _layers.map(l => {
            const tr = this._track(l, entity);
            if( !tr ) return null;
            const i0 = Math.max(0, rowIndex(tr.rows, T0) - 1), i1 = Math.min(tr.rows.length, rowIndex(tr.rows, T1, true) + 1);
            const rows = tr.rows.slice(i0, i1), has = [];
            if( rows.length ) {
                const lo = timeOf(rows[0]), hi = endOf(rows[rows.length - 1]);
                for( const s of tr.spans ) {
                    if( s.b <= lo || s.a > hi ) continue;
                    const k0 = rowIndex(tr.rows, s.a), k1 = rowIndex(tr.rows, s.b);
                    // (the history: from the span's start where the value in force there is known —
                    // the row before it, nothing unknown between —, the value lasting; statistics:
                    // their periods there)
                    if( l === 'history' && k0 && this._knownSince(tr, tr.rows[k0 - 1], { last_changed: s.a }) ) has.push([s.a, s.b]);
                    else if( l === 'history' && k1 > k0 ) has.push([timeOf(tr.rows[k0]), s.b]);
                    else {
                        // (its periods around the window — those read —, the span's own ends past them)
                        const ka = Math.max(k0, i0), kb = Math.min(k1, i1), h0 = has.length;
                        for( let k = ka; k < kb; k++ ) {
                            const a = timeOf(tr.rows[k]), b = endOf(tr.rows[k]), last = has[has.length - 1];
                            if( has.length > h0 && last[1] >= a ) last[1] = Math.max(last[1], b); else has.push([a, b]);
                        }
                        if( has.length > h0 ) {
                            if( ka > k0 ) has[h0][0] = timeOf(tr.rows[k0]);
                            if( kb < k1 ) has[has.length - 1][1] = endOf(tr.rows[k1 - 1]);
                        }
                    }
                }
            }
            return { rows, has, spans: tr.spans };
        });
        // (the layers merged from the least wanted: where a layer covers, its rows; elsewhere,
        // the ones below it — a period across an edge of what it covers kept for its part
        // outside; the history's value in force at the end of a time it covers, known up to
        // there, again from that end: carried, a value in force, not one recorded)
        const _hist = this._track('history', entity);
        let r;
        for( let k = _parts.length - 1; k >= 0; k-- ) {
            const p = _parts[k];
            if( !p ) continue;
            if( !r?.length ) { r = p.rows; continue; }
            // (the rows and the times covered both in time order: walked together)
            const H = p.has, _kept = [], _carried = [];
            let j = 0;
            for( const x of r ) {
                const t = timeOf(x);
                while( j < H.length && H[j][1] <= t ) j++;
                if( !x.statistics ) { if( !( j < H.length && t > H[j][0] ) ) _kept.push(x); continue; }
                let a = t;
                const e = endOf(x), _out = [];
                for( let q = j; q < H.length && H[q][0] < e; q++ ) {
                    if( H[q][0] > a ) _out.push([a, H[q][0]]);
                    a = Math.max(a, H[q][1]);
                }
                if( a < e ) _out.push([a, e]);
                for( const [pa, pb] of _out ) _kept.push(pa === t && pb === e ? x : { ...x, last_changed: pa, statistics: { ...x.statistics, end: pb } });
            }
            // (a period's part kept may start after a row that follows it: in time order again)
            if( _kept.some((x, i) => i && timeOf(x) < timeOf(_kept[i - 1])) ) _kept.sort((x, y) => timeOf(x) - timeOf(y));
            for( const [, l] of H ) {
                const x = r[rowIndex(r, l) - 1], i = rowIndex(_kept, l);
                if( x && !x.statistics && _hist && !( i < _kept.length && timeOf(_kept[i]) === l ) && this._knownSince(_hist, x, { last_changed: l }) )
                    _carried.push({ last_changed: l, state: x.state, carried: true });
            }
            const _below = _carried.length ? mergeRows(_kept, _carried) : _kept;
            r = _below.length ? mergeRows(_below, p.rows) : p.rows;
        }
        const all = heldRuns(withoutRepeats(r ?? []));
        // (the time asked of any of the layers)
        const _seen = rangesOf(_parts.flatMap(p => p?.spans ?? []).sort((p, q) => p.a - q.a));
        let i0 = rowIndex(all, T0), i1 = rowIndex(all, T1, true);
        if( i0 > 0 && !outside(timeOf(all[i0 - 1]), T0, _seen).length ) i0--;
        if( i1 < all.length ) i1++;
        const out = all.slice(i0, i1);
        out.notLoaded = outside(T0, Math.min(T1, this.askNow()), _seen);
        return out;
    }

    // The graphs' data for the time window shown, from the cache: each graph's entities' histories,
    // and the color entities' by entity_id.
    // cause: what has them drawn again (REDRAW_CAUSES), told to the performance test.
    // only: the series whose data changed (an answer's) — only the graphs showing one of
    // them, or colored by one, worked out and drawn again; none: every graph. A graph off the
    // screen: drawn after those on it, or when it comes on it (_watchShown). read: what the window
    // reads (readSpans), when it's known
    generateGraphDataFromCache(cause, only = null, offscreenToo = false, read = undefined)
    {
        const _t = performance.now();
        const [t0, t1] = this.windowTimes();
        // (what waited to be drawn again — see _drawSoon —: drawn now)
        if( !only || only === this._dirty ) this._dirty = undefined;
        this._lastDrawAt = performance.now();
        // (the window the graphs are drawn whole for — see _withinAColumn)
        if( !only ) { const { r, px } = this._geometry(); this._drawnWhole = { s: t0, end: this.shownUntil(), r, px, graphs: [...this.graphs] }; }
        let _graphs = only ? this.graphs.filter(g => g.entities.some(e => only.has(e.entity) || optionSeriesIdsOf(e).some(id => only.has(id)))) : null;
        // (a graph off the screen: drawn after those on it — see _drawStaleSoon —, or when it
        // comes on it, see _watchShown)
        const _all = _graphs ?? this.graphs, _near = offscreenToo ? _all : _all.filter(g => !this._offscreen?.has(g));
        // (the rows they're drawn from — see _drawChanged)
        for( const id of _all.flatMap(g => [...seriesOfGraphs([g]), ...g.entities.flatMap(optionSeriesIdsOf)]) ) ( this._drawnRows ??= new Map() ).set(id, this.rowsRevision(id));
        if( _near.length < _all.length ) {
            for( const g of _all ) if( this._offscreen.has(g) ) ( this._staleGraphs ??= new Set() ).add(g);
            _graphs = _near;
            this._drawStaleSoon();
        }
        if( _graphs && !_graphs.length ) return;

        const _histories = new Map(), colorHistory = {};
        // (a window the cache holds some of: after its start)
        if( this._cacheReady() && t1 > this.cache.from ) {
            // (each from the layers its ladder allows: see _drawLayers — over the time its
            // points are worked out from, rowsSpan)
            const _tc = performance.now();
            const _layers = this._drawLayers(this._statisticsIds());
            const R = read ?? this.readSpans();
            for( const g of _graphs ?? this.graphs ) _histories.set(g, g.entities.map((e, j) => this.cachedHistory(e.entity, ...R.curves.get(g)[j], _layers.get(e.entity))));
            for( const [id, span] of R.series ) colorHistory[id] = this.cachedHistory(id, ...span, _layers.get(id));
            // (timed while the performance test records: the rows read from the cache)
            perf.add('from cache', performance.now() - _tc);
        }
        this.buildChartData(_histories, colorHistory, _graphs);
        // (how long the graphs took to be drawn again: the pace of the refreshes, see
        // scheduleAutoRefresh)
        const _took = performance.now() - _t;
        this._lastBuildMs = Math.min(BUILD_MAX_MS, _took);
        perf.add('redraw', _took, { cause });
    }

    // The graphs far from the screen left to draw (_staleGraphs), drawn after those on it: one
    // at a time, each when the page is free (requestIdleCallback) — a gesture or a touch never
    // held up longer than a graph takes —, never while a gesture moves the window (after it)
    _drawStaleSoon()
    {
        if( this._staleTid || !this._staleGraphs?.size ) return;
        const _next = () => {
            this._staleTid = 0;
            if( !this._staleGraphs?.size ) return;
            // (a gesture going on: after it)
            if( this.state.drag ) return void ( this._staleTid = setTimeout(_next, STALE_GESTURE_WAIT_MS) );
            const g = this._staleGraphs.values().next().value;
            this._staleGraphs.delete(g);
            if( this.graphs.includes(g) ) this.generateGraphDataFromCache(REDRAW_CAUSES.later, new Set(seriesOfGraphs([g])), true);
            this._drawStaleSoon();
        };
        this._staleTid = typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(_next, { timeout: STALE_IDLE_WAIT_MS }) : setTimeout(_next, 16);
    }

    // The graphs drawn again from the cache as soon as the page is free — once for all the
    // answers that came meanwhile (each answer is a task of its own: those that came while
    // the graphs were drawn are put in the cache before the next drawing)
    _drawSoon(ids = null)
    {
        // (what is to be drawn again — this._dirty: the series changed since the last drawing,
        // null: every graph, undefined: nothing)
        if( !ids || this._dirty === null ) this._dirty = null;
        else { this._dirty ??= new Set(); for( const id of ids ) this._dirty.add(id); }
        if( this._drawTid ) return;
        // (the answers coming close together drawn once: no sooner than DRAW_GAP_MIN_MS — or
        // twice what drawing took — after the last drawing, the page left free in between)
        const _gap = Math.max(DRAW_GAP_MIN_MS, 2 * this._lastBuildMs);
        this._drawTid = setTimeout(() => {
            this._drawTid = 0;
            // (drawn whole meanwhile: nothing left)
            if( this._dirty === undefined ) return;
            this.generateGraphDataFromCache(REDRAW_CAUSES.answers, this._dirty);
            this._axesOnceLoaded();
        }, Math.max(0, ( this._lastDrawAt ?? -Infinity ) + _gap - performance.now()));
    }

    // The window loaded, and drawn: the Y axes' sides of the graphs decided (decideYAxes) — a graph
    // the last answers changed nothing of isn't drawn again for them
    _axesOnceLoaded()
    {
        if( !this.state.loading && !this._drawTid ) this.decideYAxes();
    }

    // An answer of the series ids came for the window shown: drawn again, the graphs of those it
    // changed — by a value given live meanwhile too — since they were drawn; every graph, once the
    // window or the present moved by a column of pixels (_withinAColumn)
    _drawChanged(ids)
    {
        if( !this._withinAColumn() ) return this._drawSoon();
        const _changed = Array.from(ids).filter(id => this._drawnRows?.get(id) !== this.rowsRevision(id));
        if( _changed.length ) this._drawSoon(_changed);
    }

    // --------------------------------------------------------------------------------------
    // Loading the window: what the cache lacks asked to Home Assistant, in phases (BRANCH.md)
    // --------------------------------------------------------------------------------------

    // What the window shown needs from Home Assistant, asked (see _askMissing); the graphs
    // drawn at once from what the cache has — the window asked is the window shown, whatever
    // is loading —, each answer drawing them again. moved: only the window moved — not drawn
    // again while it moved less than a column of pixels since the graphs were drawn whole
    // (_withinAColumn): nothing shown would change by a pixel
    updateHistory(moved = false)
    {
        this.showDate();
        const _read = this._askMissing();
        if( moved && this._withinAColumn() ) return;
        this.generateGraphDataFromCache(moved ? REDRAW_CAUSES.moved : REDRAW_CAUSES.window, null, false, _read);
    }

    // As updateHistory, for graphs gs only (built again: the others as they are): what the
    // window lacks asked, what gs show — every graph showing one of their series — worked out
    // and drawn again; then the others whose room changed, lined up with them (applyTimeAxes)
    updateHistoryOf(gs)
    {
        this.showDate();
        const _read = this._askMissing();
        this.generateGraphDataFromCache(REDRAW_CAUSES.window, new Set(seriesOfGraphs(gs)), false, _read);
        this.applyTimeAxes();
    }

    // The graphs resized: their curves worked out again when the plot's width changed by
    // PX_HYSTERESIS or more since they were drawn whole — a point a column of pixels (see
    // card-datasets.js _lineSamples): narrower, more values in a column; wider, fewer
    plotWidthChanged()
    {
        if( this._drawnWhole && !this._withinAColumn() ) this.generateGraphDataFromCache(REDRAW_CAUSES.resized);
    }

    // Whether the window is still, to a column of pixels, the one the graphs were last drawn
    // whole for (_drawnWhole): the same length, the same graphs as wide, its start moved less
    // than a column since, nor the present within it — its answers drawing their own graphs meanwhile
    _withinAColumn()
    {
        const d = this._drawnWhole;
        if( !d ) return false;
        const { r, px, column } = this._geometry(), [s] = this.windowTimes();
        // (the plot's width: a change of less than PX_HYSTERESIS of it ignored — its labels' a few
        // pixels: nothing drawn moves by a pixel)
        return Math.abs(px - d.px) < PX_HYSTERESIS * d.px && Math.abs(r - d.r) < 1 && Math.abs(s - d.s) < column && Math.abs(this.shownUntil() - d.end) < column && d.graphs.length === this.graphs.length && d.graphs.every((g, k) => g === this.graphs[k]);
    }

    // The sources of a curve with statistics, from the finest: the history, the 5-minute
    // statistics, those of the period (hourly by default), the daily, weekly and monthly ones — each its kind of
    // request and the time a value covers (ms) — the same list while the period is the same
    _sources()
    {
        if( this._sourcesFor?.period !== this.statistics.period ) this._sourcesFor = { period: this.statistics.period, list: this._sourcesOf() };
        return this._sourcesFor.list;
    }

    _sourcesOf()
    {
        const _ms = kind => periodMs(this._periodName(kind)), _own = _ms('stats');
        const _finer = _ms('fine') < _own ? ['fine'] : [], _longer = CALENDAR_PERIODS.filter(kind => _ms(kind) > _own);
        return [{ kind: 'history', ms: 0 }, ...[..._finer, 'stats', ..._longer].map(kind => ({ kind, ms: _ms(kind) }))];
    }

    // The window's length r (ms), its plot's width px (the widest graph's) and a column of
    // pixels' time (ms)
    _geometry()
    {
        const [t0, t1] = this.windowTimes(), r = t1 - t0, px = Math.max(0, maxOf(this.graphs.map(g => g.chart.hecPlotWidth()))) || 1000;
        return { r, px, column: r / px };
    }

    // How an entity's window is loaded (BRANCH.md) — hasStats: it has statistics —: { fam:
    // its statistics of the hourly family (the hourly ones, the daily, weekly and monthly),
    // from the finest — the hourly ones even when not valid for it (_relevant): drawn only
    // where its history isn't kept then (see _drawLayers), better than daily ones coarser than
    // a column —; p1: phase 1's source — the coarsest of fam a column of pixels holds whole
    // (never finer than a column shows), else fam's finest —, when it gives the window
    // COARSE_POINTS values (a column's count at most); p2: phase 2's — the 5-minute statistics
    // where a column holds them whole and they're valid (forced: statistics.force, the
    // statistics wherever valid), else the history —, when a column lasts less than the finest
    // of fam valid for it (an hour; the hourly ones not valid, a day; without statistics:
    // always) } — null: none
    _planOf(id, hasStats, { r, px, column })
    {
        const fam = hasStats ? this._sources().filter(x => x.ms >= HOUR_MS) : [], valid = fam.filter(x => this._relevant(id, x.ms));
        let p1 = null, p2 = null;
        if( fam.length ) {
            const k = Math.max(0, fam.findLastIndex(x => x.ms <= column));
            if( r / fam[k].ms >= Math.min(COARSE_POINTS, px) ) p1 = fam[k];
        }
        if( column < ( valid[0]?.ms ?? Infinity ) ) {
            const fine = hasStats ? this._sources().find(x => x.ms === PERIOD_MS[FINE_PERIOD] && this._relevant(id, x.ms)) : null;
            p2 = fine && ( this.statistics.force || column >= fine.ms ) ? fine : this.statistics.force && valid[0] ? valid[0] : { kind: 'history', ms: 0 };
        }
        return { fam, p1, p2 };
    }

    // The background's blocks for a window r ms long (BRANCH.md), n times as large (its coarse
    // ones: 10): up to a day, the width in whole hours (an hour at least); up to 10
    // days, a day; beyond, a tenth of the width in whole days, a calendar month at most —
    // { hours }, { days } or { months }
    _blockOf(r, n = 1)
    {
        if( r <= DAY_MS ) return { hours: n * Math.max(1, Math.ceil(r / HOUR_MS)) };
        const d = r <= 10 * DAY_MS ? 1 : Math.max(1, Math.round(r / 10 / DAY_MS));
        return d >= 30 ? { months: n } : { days: n * d };
    }

    // Blocks of a size (_blockOf) over A to B (ms) widened to whole hours (whole UTC days for
    // blocks of days, of 30 days for blocks of months) → [[a, b]], from B — fromLeft: from A
    _blocks(A, B, size, fromLeft = false)
    {
        const _unit = size.hours ? HOUR_MS : size.days ? DAY_MS : PERIOD_MS.month, _step = ( size.hours ?? size.days ?? size.months ) * _unit;
        const A0 = gridDown(A, _unit), B0 = gridUp(B, _unit), out = [];
        // (blocks of the width — up to a day —: the width rounded out to whole hours, one block)
        if( size.hours && B0 - A0 <= ( size.hours + 1 ) * HOUR_MS ) return B0 > A0 ? [[A0, B0]] : out;
        // (a bound for safety: 10 years of a window's blocks)
        if( fromLeft ) for( let a = A0; a < B0 && out.length < 5000; a += _step ) out.push([a, Math.min(a + _step, B0)]);
        else for( let b = B0; b > A0 && out.length < 5000; b -= _step ) out.push([Math.max(b - _step, A0), b]);
        return out;
    }

    // A side of a window r long (ms): the time phase 1 asks before and after it, and the purge
    // never touches — a width, a month at most, or the automatic Y axes' zone (yScaleZone), wider
    _sideOf(r)
    {
        return Math.max(Math.min(r, PERIOD_MS.month), this.yScaleZone(r));
    }

    // The spans ([from, to], ms) the requests under way will bring of entity id's layer
    _asked(layer, id)
    {
        return this._requests.filter(q => q.kind === layer && q.ids.has(id)).map(q => [q.b0, q.b1]);
    }

    // The parts of A to B (ms; until now) entity id's layer lacks — no known span holds, nor
    // asked (flying: false, asked or not); never before the cache's start, the history never
    // before where Home Assistant was seen to keep none (_histFrom)
    _lacking(layer, id, A, B, flying = true)
    {
        if( !this._cacheReady() ) return [];
        A = Math.max(A, this.cache.from, layer === 'history' ? this._histFrom?.get(id) ?? -Infinity : -Infinity); B = Math.min(B, this.askNow());
        if( B <= A ) return [];
        const _known = knownRanges(this._track(layer, id)?.spans ?? []), _asked = flying ? this._asked(layer, id) : [];
        return outside(A, B, [..._known, ..._asked]);
    }

    // Did entity id's source x (a kind of _sources) come back from a to b empty, or starting
    // well after a (a period of it, a minute for the history) — the recorder no longer keeps
    // it there? Not once all of it has come: no
    _emptyIn(x, id, a, b)
    {
        const t = this._firstIn(x, id, a, b);
        return t !== null && t > a + Math.max(x.ms, 60e3);
    }

    // When entity id's source x (a kind of _sources) begins from a to b (ms): the time of its
    // first row there, b for none (until now); null while some of it hasn't come
    _firstIn(x, id, a, b)
    {
        const layer = x.kind;
        if( this._lacking(layer, id, a, b, false).length ) return null;
        // (the history known just before a, without a break: it doesn't begin at a — its
        // state at a, the one in force, not kept, see _mergeLayer)
        const rows = this._track(layer, id)?.rows ?? [];
        if( layer === 'history' ) {
            const r = knownRanges(this._track(layer, id)?.spans ?? []).find(([p, q]) => p < a && a <= q), k = r ? rowIndex(rows, r[0]) : rows.length;
            if( k < rows.length && timeOf(rows[k]) < a ) return a;
        }
        b = Math.min(b, this.askNow());
        const k = rowIndex(rows, a);
        return k < rows.length && timeOf(rows[k]) < b ? timeOf(rows[k]) : b;
    }

    // (a request of a kind: statistics whole periods of theirs — Home Assistant gives a period
    // by its start, a day, a week, a month asked in part made of that part —, the history from
    // where it lacks — a refresh asks only what came since —, until the end of the hour when it
    // reaches now: what comes later asked by a refresh, see _forgetToday — never the last
    // seconds again at each answer)
    _span(kind, a, b)
    {
        if( kind !== 'history' ) return this._periodsOver(this._periodName(kind), a, b);
        return [a, b >= this.askNow() - 1000 ? gridUp(b, HOUR_MS) : b];
    }

    // The blocks a to b (ms, whole periods of a name — see _periodsOver) is asked in, by
    // LOAD_SHARES: [[a, b]], from the right, whole periods of it each
    _growingBlocks(name, a, b)
    {
        const _all = LOAD_SHARES.reduce((x, y) => x + y, 0);
        let e = b, _done = 0;
        return LOAD_SHARES.map(n => {
            const [q, _t] = [e, b - ( b - a ) * ( _done += n ) / _all];
            return [e = this._periodsOver(name, _t, _t)[0], q];
        });
    }

    // The whole periods of statistics of a period ('5minute', 'hour', 'day', 'week', 'month')
    // over a to b (ms) — 5 minutes and hours on UTC's grid, days, weeks and months on Home
    // Assistant's calendar (haCalendar) —: [start of the first, end of the last]
    _periodsOver(name, a, b)
    {
        if( !CALENDAR_PERIODS.includes(name) ) { const P = periodMs(name); return [gridDown(a, P), gridUp(b, P)]; }
        const cal = haCalendar(this._hass?.config?.time_zone), e = cal.start(b, name);
        return [cal.start(a, name), e < b ? cal.add(e, 1, name) : e];
    }

    // Entity id's source kind (an entity's attributes: together, see _histUnits) asked from A
    // to B (ms) where it lacks it (_lacking), for an export: a request for each part lacking (see _span)
    // → a promise of the first error, null for none
    _askSpan(kind, id, A, B)
    {
        const ids = asList(id);
        return Promise.all(this._lacking(kind, ids[0], A, B).map(([a, b]) => this._ask(kind, ...this._span(kind, a, b), ids, _EXPORT))).then(e => e.find(Boolean) ?? null);
    }

    // Series ids' source kind asked from A to B (ms) together, in a single request — those
    // lacking some of it (_lacking), from the first part lacking to the last (see _span); o:
    // see _ask → a promise of its error, null for none
    _askGroup(kind, ids, A, B, o = {})
    {
        let a = Infinity, b = -Infinity;
        const _need = ids.filter(id => {
            const p = this._lacking(kind, id, A, B);
            if( p.length ) { a = Math.min(a, p[0][0]); b = Math.max(b, p[p.length - 1][1]); }
            return p.length > 0;
        });
        if( !_need.length ) return Promise.resolve(null);
        return this._ask(kind, ...this._span(kind, a, b), _need, o);
    }

    // Units (see _histUnits — of series ids, or of plans, see _planOf) in groups, in their order, a
    // request each: those of the graphs on the screen (shownSeries) first, in at most HA_WORKERS
    // groups of their own — Home Assistant's workers all busy, never held up by the others —,
    // then the others', in at most offscreen groups
    _requestGroups(units, offscreen)
    {
        const _s = this.shownSeries(), _on = u => u.some(x => _s.has(typeof x === 'string' ? x : x.u[0]));
        const _groups = (l, count) => { const n = Math.ceil(l.length / count), out = []; for( let k = 0; k < l.length; k += n ) out.push(l.slice(k, k + n).flat()); return out; };
        return [..._groups(units.filter(_on), HA_WORKERS), ..._groups(units.filter(u => !_on(u)), offscreen)];
    }

    // Whether statistics of a period ms long are valid for entity id (see SENSOR_GAPS): not
    // probed yet, or the daily, weekly and monthly ones: valid
    _relevant(id, ms)
    {
        const g = SENSOR_GAPS.get(id);
        if( !g || ms >= PERIOD_MS.day ) return true;
        return ms <= PERIOD_MS[FINE_PERIOD] ? g.fine : g.hour;
    }

    // An entity's history as Home Assistant answered the probe (rows: its compressed rows, see
    // historyCall) from t to now — its state at t, given with it, left out —: { n: how many
    // numbers, short: how many intervals between two numbers following each other are under
    // gap — counted up to PROBE_COUNT, no further —, shortest: the shortest of them (ms, null
    // for none) }. From the answer itself, never from the cache: what the cache holds then
    // isn't the probe's to know (a load started again meanwhile empties it, another request
    // may bring the same hours later)
    _speaks(rows, t, gap)
    {
        const _now = this.askNow();
        let n = 0, short = 0, shortest = null, prev = null;
        for( const x of rows ?? [] ) {
            const v = x.lu * 1000;
            if( !( v > t ) || v > _now ) continue;
            if( !isNumber(x.s) ) { prev = null; continue; }
            n++;
            if( prev !== null ) {
                const d = v - prev;
                if( shortest === null || d < shortest ) shortest = d;
                if( short < PROBE_COUNT && d < gap ) short++;
            }
            prev = v;
        }
        return { n, short, shortest };
    }

    // Phase 0: whether the statistics of entities ids are valid (SENSOR_GAPS), before any is
    // used — once a session, for the page (PROBES: an entity's under way) —, all of them in one
    // request: their history's last PROBE_MS, their 5-minute ones and their hourly ones told by
    // it; the others (their hourly ones not valid there) then their last PROBE_LONG_MS (the hour
    // already there not asked again), in one request, their hourly ones told by it — see
    // SENSOR_GAPS.
    // No answer: the verdicts there were — probed again, the card shown again —, none: valid. The
    // window's loading taken up again once they've come
    _probeFine(ids)
    {
        const _fresh = ids.filter(id => !PROBES.has(id));
        if( _fresh.length ) {
            const _now = this.askNow();
            const _was = new Map(_fresh.map(id => [id, SENSOR_GAPS.get(id) ?? { fine: true, hour: true }]));
            // (kept on this device only when told by the history — Home Assistant failing: every
            // statistics valid for this page only)
            let _told = false;
            // (asked as any request — put in the cache too —, judged from its own answer, see _speaks)
            const _ask = (ids, from) => this._ask('history', ...this._span('history', from, _now), ids, { phase: 0, raw: true }).then(x => { if( x.error ) throw x.error; return x.result; });
            const p = _ask(_fresh, _now - PROBE_MS).then(r => {
                _told = true;
                const _sparse = [];
                for( const id of _fresh ) {
                    const s = this._speaks(r?.[id], _now - PROBE_MS, FINE_GAP_MS), fine = s.short >= PROBE_COUNT;
                    // (the 5-minute statistics valid: the hourly ones too)
                    SENSOR_GAPS.set(id, { fine, hour: fine || ( s.n > 0 && PROBE_MS / s.n < HOUR_GAP_SHORT_MS ) });
                    PROBE_INFO.set(id, { at: _now, n: s.n, short: s.short, shortest: s.shortest, hours: 1 });
                    if( !SENSOR_GAPS.get(id).hour ) _sparse.push(id);
                }
                if( _sparse.length ) return _ask(_sparse, _now - PROBE_LONG_MS).then(r2 => {
                    for( const id of _sparse ) {
                        const s = this._speaks(r2?.[id], _now - PROBE_LONG_MS, HOUR_GAP_MS);
                        SENSOR_GAPS.get(id).hour = s.short >= PROBE_COUNT;
                        PROBE_INFO.set(id, { ...PROBE_INFO.get(id), long: { n: s.n, short: s.short, shortest: s.shortest } });
                    }
                }, () => { _told = false; for( const id of _sparse ) SENSOR_GAPS.get(id).hour = _was.get(id).hour; this.readAgainLater(); });
            }).catch(() => { _told = false; for( const [id, v] of _was ) SENSOR_GAPS.set(id, v); this.readAgainLater(); }).finally(() => {
                _fresh.forEach(id => PROBES.delete(id));
                if( _told ) this.keepProbes(_fresh.map(id => [id, SENSOR_GAPS.get(id)]));
            });
            for( const id of _fresh ) PROBES.set(id, p);
        }
        // (each probe this card waits for, once — the graphs of the entities whose verdict it
        // changed drawn again: their sources are others)
        this._probeWaits ??= new Set();
        for( const p of new Set(ids.map(id => PROBES.get(id))) ) if( p && !this._probeWaits.has(p) ) {
            this._probeWaits.add(p);
            const _verdict = id => [PERIOD_MS[FINE_PERIOD], HOUR_MS].map(ms => this._relevant(id, ms)).join();
            const _was = new Map(ids.filter(id => PROBES.get(id) === p).map(id => [id, _verdict(id)]));
            p.finally(() => {
                this._probeWaits.delete(p);
                this._askMissing();
                const _changed = [..._was.keys()].filter(id => _verdict(id) !== _was.get(id));
                if( _changed.length ) this._drawSoon(_changed);
                this._axesOnceLoaded();
            });
        }
    }

    // The layers of the cache an entity's curve is drawn from, the window shown (see
    // _planOf), in their order: first the coarsest whose period a column of pixels holds —
    // what the screen can show, with the fewest values to work out a column from —, then the
    // finer ones where it lacks (the last minutes, not compiled yet), from the coarsest, then
    // the coarser ones (where the recorder keeps no finer one). Among the history, phase 2's
    // source, fam from its finest to phase 1's source (no phase 1: fam's finest, where phase
    // 2's comes back empty) — never statistics not valid for it, nor coarser ones loaded for
    // another window. An angle (_angleIds: not a measurement_angle): the finest first — its history asked to correct the
    // statistics (Home Assistant averages them as plain numbers, see _angleIds, _background); hourly
    // statistics not valid for it too: its history first, the hourly ones where it isn't kept
    // (past the recorder's retention) — their periods made up held (heldRuns). An entity
    // without statistics: every one (its history only)
    _drawLayers(statIds)
    {
        const G = this._geometry(), out = new Map(), _angles = new Set(this._angleIds(statIds));
        for( const id of statIds ) {
            const { fam, p1, p2 } = this._planOf(id, true, G);
            const V = [{ kind: 'history', ms: 0 }, ...( p2 && p2.kind !== 'history' ? [p2] : [] ), ...fam.slice(0, p1 ? fam.indexOf(p1) + 1 : 1)]
                .filter((x, k, a) => a.findIndex(y => y.kind === x.kind) === k).sort((x, y) => x.ms - y.ms);
            // (an angle, or hourly statistics not valid for it: its history first, where it's kept)
            out.set(id, this._layersBy(V, _angles.has(id) || !this._relevant(id, HOUR_MS) ? 0 : G.column));
        }
        return out;
    }

    // The layers of sources V (from the finest), the coarsest whose period ms holds first, then the
    // finer ones, from the coarsest, then the coarser ones
    _layersBy(V, ms)
    {
        const k = V.findLastIndex(x => x.ms <= ms);
        return [...V.slice(0, k + 1).reverse(), ...V.slice(k + 1)].map(x => x.kind);
    }

    // The layers what series id does each hour is read from: its hourly statistics first — the
    // hour's mean, min and max, a row each —, the finer ones where they aren't compiled; not valid
    // for it: its history first
    hourlyLayers(id)
    {
        return this._layersBy(this._sources(), this._relevant(id, HOUR_MS) ? HOUR_MS : 0);
    }

    // An answer in a layer, from a to b (ms), gave some of what the automatic Y axes look at around
    // the window (yScaleSides) of the series ids — not where a layer read before it (hourlyLayers)
    // has it all —: noted (hoursStamp) → those series
    _noteHours(ids, layer, a, b)
    {
        const _parts = this.yScaleSides().map(([A, B]) => [Math.max(A, a), Math.min(B, b)]).filter(([p, q]) => p < q);
        const _given = _parts.length ? Array.from(ids).filter(id => {
            const _layers = this.hourlyLayers(id), _before = _layers.slice(0, _layers.indexOf(layer));
            return _parts.some(([p, q]) => _before.every(l => this._lacking(l, id, p, q).length));
        }) : [];
        for( const id of _given ) this.cache.hours.set(id, ++_rowsRevision);
        return _given;
    }

    // A stamp of the answers that gave series id's hours around the window (_noteHours): the same,
    // what was read of them is up to date
    hoursStamp(id)
    {
        return this.cache?.hours.get(id) ?? 0;
    }

    // The series ids by request: each on its own, an entity's attributes together — one
    // request for their entity's history with its attributes (see historyCall)
    _histUnits(ids)
    {
        const out = new Map();
        for( const id of ids ) {
            const _k = isAttribute(id) ? 'attributes of ' + seriesOf(id).entity : id;
            entryOf(out, _k).push(id);
        }
        return [...out.values()];
    }

    // An answer's rows put in entity id's track of a layer, from a to b (ms), asked at `at`,
    // final until upto, as of what Home Assistant had compiled then (proof — see _answered;
    // none: at):
    // at each time, what's known as of the latest time stays — the answer put only where no
    // span is known as of a later time (answers coming in any order), there in place of the
    // rows (and of those of the same time), the span known as of `at`. The history's: with the
    // states the card was given there (live) the answer doesn't have yet — not written yet:
    // kept (see addLiveState) —; its first row, the state at a given with it, a boundary (b),
    // dropped where the time before it is known and the row before it gives the same (see
    // withoutRepeats) — so is the first row after a part put when it's such a boundary —, and
    // a state given the same as the row before it (no change: an attribute's time is its
    // entity's last update, whatever changed)
    _mergeLayer(layer, id, rows, a, b, at, upto = at, proof = upto)
    {
        const tr = this._track(layer, id, true), _hist = layer === 'history';
        if( _hist ) rows = rows.map((x, k) => !k && timeOf(x) <= a ? { ...x, b: true } : x);
        for( const [p, q] of outside(a, b, tr.spans.filter(s => s.at > at).map(s => [s.a, s.b])) )
            this._putRows(tr, _hist, rows.filter(x => { const t = timeOf(x); return t >= p && t < q || x.b && p === a; }), p, q, at, upto, proof);
    }

    // (an answer's rows from a to b — where it's the newest — put in track tr: see _mergeLayer)
    _putRows(tr, _hist, rows, a, b, at, upto, proof)
    {
        const old = tr.rows, i0 = rowIndex(old, a), i1 = rowIndex(old, b), _new = new Set(rows.map(timeOf));
        const _given = _hist ? old.slice(i0, i1).filter(x => x.live && !rows.some(y => _sameTime(y, x))) : [];
        const _add = _hist ? mergeRows(rows, _given) : rows;
        const out = mergeRows(old.filter((x, k) => ( k < i0 || k >= i1 ) && !_new.has(timeOf(x))), _add);
        // (a refresh mostly gives again what is known, up to a few seconds later: nothing to draw)
        const _more = outside(a, b, rangesOf(tr.spans)).some(([p, q]) => q - p >= this._geometry().column);
        const _put = l => { if( _more || !_sameRows(old, l) ) tr.rev = ++_rowsRevision; tr.rows = l; };
        tr.spans = setSpan(tr.spans, a, b, { at, upto, proof });
        if( !_hist ) return _put(out);
        // (from the part's first row — a, or its boundary before — to the first row after b: a
        // state given the same as the row before it, no change; a request's start where all the
        // time from the row before it is known — see _knownSince —: the same, nothing; another,
        // a change there — nothing could hide between them —, a value recorded)
        const j0 = rowIndex(out, Math.min(a, _add.length ? timeOf(_add[0]) : a)), j1 = Math.min(out.length, rowIndex(out, b, true) + 1), _kept = [];
        out.forEach((x, k) => {
            if( k < j0 || k >= j1 ) return void _kept.push(x);
            const p = k ? out[k - 1] : null;
            if( x.live ) { if( !p || !_sameValue(p.state, x.state) ) _kept.push(x); return; }
            if( !x.b || !p || p.live || !this._knownSince(tr, p, x) ) return void _kept.push(x);
            if( !_repeats(p, x) ) { const { b: _b, ...y } = x; _kept.push(y); }
        });
        _put(_kept);
    }

    // (track tr known — every change — from row p to row x: their time within a known span, up
    // to where it's sure — see the cache)
    _knownSince(tr, p, x)
    {
        const t0 = timeOf(p), t1 = timeOf(x);
        return !outside(t0, t1 + 1, rangesOf(tr.spans.filter(known).map(s => ({ a: s.a, b: Math.min(s.b, Math.max(s.upto ?? s.at, s.a)) })).filter(s => s.b > s.a))).length;
    }

    // A state of series id Home Assistant gave the card — pushed, or the one it had when the
    // card looked —, at its time (last_changed): a row of its history (live), known before its
    // recorder writes it (every commit_interval) — an answer of the history without it tells
    // only that it isn't written yet: kept, until one has it (_mergeLayer). None where the
    // history has a row of that time, or the row before it gives the same (no change)
    addLiveState(id, lastChanged, state)
    {
        if( !this._cacheReady() ) this.initCache();
        const tr = this._track('history', id, true), row = { last_changed: msOf(lastChanged), state, live: true }, k = rowIndex(tr.rows, row.last_changed);
        if( k < tr.rows.length && _sameTime(tr.rows[k], row) || k > 0 && _sameTime(tr.rows[k - 1], row) ) return;
        if( k > 0 && _sameValue(tr.rows[k - 1].state, row.state) ) return;
        tr.rows.splice(k, 0, row);
        tr.rev = ++_rowsRevision;
        this._checkCache('live');
    }

    // The states the page heard of the entities Home Assistant doesn't record (live-states.js),
    // since this cache last took them: rows of their history, as those the card is given
    // (addLiveState) — the graphs drawn already, those changed drawn again
    _takeLiveStates()
    {
        const _took = [];
        for( const id of this.historyEntityIds() ) {
            const { entity } = seriesOf(id), tr = this._track('history', id, true), l = heardStates(entity, tr.heard);
            if( !l.length ) continue;
            for( const st of l ) {
                const s = seriesState({ ...this._hass, states: { [entity]: st } }, id);
                if( s ) this.addLiveState(id, s.last_changed, s.state);
            }
            tr.heard = msOf(l[l.length - 1].last_updated);
            _took.push(id);
        }
        if( _took.length && this._drawnWhole ) this._drawChanged(_took);
    }

    // The revision of the rows the cache holds of series id, every layer: the same, nothing of it
    // changed — by an answer, a value given live, the purge
    rowsRevision(id)
    {
        return this._cacheReady() ? LAYERS.map(l => this._track(l, id)?.rev ?? '').join('|') : '';
    }

    // The least and the most of series id's values the cache knows — all of it, whatever the
    // window: its states, its statistics' min and max, every layer — → { lo, hi }, none known:
    // null. What the curve usually takes, written for a person (card-values.js humanText) and
    // shared between the Y axes (card-charts.js _decideYAxes) by — worked out again once the
    // rows the cache holds of id changed (rowsRevision), never for another series' answer
    knownRange(id)
    {
        const _tracks = this._cacheReady() ? LAYERS.map(l => this._track(l, id)) : [], _what = this.rowsRevision(id);
        const _memo = this._knownRanges ??= new Map(), _kept = _memo.get(id);
        if( _kept?.what === _what ) return _kept.range;
        let lo = Infinity, hi = -Infinity;
        const _add = v => { const n = numberOf(v); if( Number.isFinite(n) ) { if( n < lo ) lo = n; if( n > hi ) hi = n; } };
        for( const tr of _tracks ) for( const x of tr?.rows ?? [] ) {
            if( x.statistics ) { _add(x.statistics.min); _add(x.statistics.max); } else _add(x.state);
        }
        const range = lo <= hi ? { lo, hi } : null;
        _memo.set(id, { what: _what, range });
        return range;
    }

    // As knownRange, in internal values: each through toInternal (internalValue of its curve) —
    // null: none known, or none a number
    internalRange(id, toInternal)
    {
        const r = this.knownRange(id), _v = r ? [r.lo, r.hi].map(x => numberOf(toInternal(x))).filter(x => Number.isFinite(x)) : [];
        return _v.length ? { lo: minOf(_v), hi: maxOf(_v) } : null;
    }

    // The values of series id's history the cache knows, in order — every one recorded, or
    // given by Home Assistant (live); not the state in force repeated at a request's start
    // (b) —: { t, state, afterGap: the time since the one before not all known — not loaded
    // between them (a time after the last answer, pushed by Home Assistant since: known, see
    // addLiveState) }
    knownHistory(id)
    {
        const tr = this._cacheReady() ? this._track('history', id) : null;
        if( !tr ) return [];
        const cov = knownRanges(tr.spans), _known = cov.length ? cov[cov.length - 1][1] : -Infinity;
        const out = [];
        let c = 0, prev = null;
        for( const x of tr.rows ) {
            if( x.b ) continue;
            const t = timeOf(x);
            if( prev !== null ) while( c < cov.length && cov[c][1] < prev ) c++;
            const _r = prev !== null && c < cov.length && cov[c][0] <= prev ? cov[c] : null;
            out.push({ t, state: x.state, afterGap: prev !== null && !( _r && _r[1] >= Math.min(t, _known) ) });
            prev = t;
        }
        return out;
    }

    // Entity id's rows of a layer over the window shown, in time order: the one in force at its
    // start first (_rowBefore), a state said again by a request's start left out
    _windowRows(layer, id)
    {
        const _all = this._track(layer, id)?.rows ?? [], [t0, t1] = this.windowTimes(), _prev = this._rowBefore(layer, id, t0);
        return withoutRepeats([...( _prev ? [_prev] : [] ), ..._all.slice(rowIndex(_all, t0), rowIndex(_all, t1))]);
    }

    // Entity id's last row of a layer before time t (ms), when everything from it to t was
    // asked — the value in force at t —; null for none
    _rowBefore(layer, id, t)
    {
        const tr = this._track(layer, id), k = tr ? rowIndex(tr.rows, t) : 0;
        if( !k ) return null;
        const x = tr.rows[k - 1];
        return outside(timeOf(x), t, rangesOf(tr.spans)).length ? null : x;
    }

    // Where entity id's statistics of a layer stop, over the last two days: the end of their
    // last row since then — where they were asked since then, without any; null: not asked then
    _statsEnd(layer, id)
    {
        const tr = this._track(layer, id), Z = this.askNow() - 2 * DAY_MS;
        if( !tr ) return null;
        if( rowIndex(tr.rows, Z) < tr.rows.length ) return msOf(tr.rows[tr.rows.length - 1].statistics.end);
        const s = tr.spans.find(x => x.b > Z);
        return s ? Math.max(Z, s.a) : null;
    }

    // What the window lacks asked (BRANCH.md), each entity by its plan (_planOf), sent by
    // phase, then in the graphs' order (see ha-requests.js), each drawn as soon as it comes:
    // - phase 0, once a session: each entity with statistics probed (_probeFine) — nothing
    //   else asked meanwhile (one short request);
    // - phase 1: its coarse source over the window and its sides (_sideOf;
    //   until now), in one request — where it isn't compiled yet (its period and STATS_LAG
    //   ago), the finer ones of its family, down to the finest;
    // - phase 2: its fine source over the window, in blocks (_growingBlocks) from the
    //   right — without phase 1, where it comes back empty or starting late (past the
    //   recorder's retention), its family's finest there;
    // - the history after the finest statistics drawn (what Home Assistant hasn't compiled
    //   yet, or where they stop early: Home Assistant late with them), in one request;
    // - once the window has come — phases 1 and 2 —: the background (_background).
    // Nothing is asked twice: what the cache has, or a request under way will bring. → what the
    // window reads (readSpans), for the drawing that follows; undefined: not worked out
    _askMissing()
    {
        // (the cache made on the first call)
        if( !this._cacheReady() ) this.initCache();
        this._takeLiveStates();

        // (how far Home Assistant may have values: see askNow)
        const [t0, t1] = this.windowTimes(), _now = this.askNow(), G = this._geometry(), r = G.r;
        // (a new window, or new curves: the background no sooner than AHEAD_GAP_MS after it — a gesture going on)
        const _key = [this.startTime, this.endTime, ...this.historyEntityIds()].join();
        if( _key !== this._aheadKey ) { this._aheadKey = _key; this._backgroundNext = Math.max(this._backgroundNext ?? 0, steadyNow() + AHEAD_GAP_MS); }

        // (the cache grown, a year at a time, as far as the background fills it: HORIZON
        // windows before the window — 10 years at most, see _growCache)
        while( t0 - Math.max(HORIZON * r, this._sideOf(r)) < this.cache.from && this.cacheSize < CACHE_MAX_DAYS ) this._growCache(YEAR_DAYS);

        const _ids = this.historyEntityIds();
        if( r <= 0 ) return;
        const _statIds = this._statisticsIds(), _hasStats = new Set(_statIds);

        // Phase 0: the entities with statistics not probed yet — needed when statistics shorter
        // than a day are among the sources (the 5-minute ones, the hourly ones: see _relevant),
        // whatever their period (statistics.period) — nothing else asked meanwhile: the phases
        // in their order, the probe one short request
        if( !probesRead ) { probesRead = true; for( const [id, v] of this.keptProbes() ) if( !SENSOR_GAPS.has(id) ) { SENSOR_GAPS.set(id, { fine: v.fine, hour: v.hour }); PROBE_INFO.set(id, { at: v.at, kept: true }); } }
        const _probing = new Set(this._sources().some(x => x.kind !== 'history' && x.ms < PERIOD_MS.day) ? _statIds.filter(id => !SENSOR_GAPS.has(id)) : []);
        this._probeFine([..._probing]);
        if( _probing.size ) { this.state.loading = this._loading(); return; }

        // (each request unit's plan — an entity, its attributes together)
        const plans = new Map();
        for( const u of this._histUnits(_ids) ) plans.set(u[0], { u, ...this._planOf(u[0], _hasStats.has(u[0]), G) });
        const _side = this._sideOf(r);

        // Phase 1: the coarse source over the window and its sides (_sideOf) — where it isn't
        // compiled yet, the finer ones of its family. A part it lacks wholly outside the window
        // (a side, the window moved): after phase 2 (PHASE_SIDES) — the window shown first
        // A part the same for several entities: a short one (GROUP_MAX_ROWS rows at most: a day,
        // a side, the hours since the last compiling), a single request for them all; a large
        // one, block by block from the right (_growingBlocks), the entities in HA_WORKERS groups —
        // every worker busy, a request each (_requestGroups)
        const _parts = new Map(), _part = (kind, A, B, id, phase) => {
            const [a, b] = this._span(kind, A, B);
            entryOf(_parts, [kind, a, b, phase].join(' '), () => ({ kind, a, b, phase, ids: [] })).ids.push(id);
        };
        // (a window too short for phase 1: its sides alone, as far as the automatic Y axes
        // look (yScaleZone; 0: none) — to whole days, the window moved within them; from the whole
        // hours phase 2 asks)
        const _zone = this.yScaleZone(r);
        const _sides = _zone ? [[gridDown(t0 - _zone, DAY_MS), gridDown(t0, HOUR_MS)], [gridUp(t1, HOUR_MS), gridUp(t1 + _zone, DAY_MS)]] : [];
        for( const { u, fam, p1 } of plans.values() ) {
            if( !p1 ) {
                // (from its finest statistics, compiled ones only; none: nothing)
                const { kind, ms } = fam[0] ?? { ms: Infinity }, _compiled = gridDown(_now - ms - STATS_LAG, HOUR_MS);
                for( const [A, B] of _sides ) if( _compiled > A )
                    for( const [a, b] of this._lacking(kind, u[0], A, Math.min(B, _compiled)) ) _part(kind, a, b, u[0], 1);
                continue;
            }
            const _lack = this._lacking(p1.kind, u[0], t0 - _side, t1 + _side);
            for( const [a, b] of _lack )
                _part(p1.kind, a, b, u[0], this._inWindow(a, b) ? 1 : PHASE_SIDES);
            for( let k = fam.indexOf(p1); k > 0; k-- ) {
                const _from = _now - fam[k].ms - STATS_LAG;
                if( _from >= t1 + _side ) break;
                for( const [a, b] of this._lacking(fam[k - 1].kind, u[0], Math.max(_from, t0 - _side), t1 + _side) )
                    _part(fam[k - 1].kind, a, b, u[0], 1);
            }
        }
        for( const x of _parts.values() ) {
            const _name = this._periodName(x.kind), _blocks = ( x.b - x.a ) / periodMs(_name) <= GROUP_MAX_ROWS ? [[x.a, x.b]] : this._growingBlocks(_name, x.a, x.b);
            const _groups = _blocks.length > 1 ? this._requestGroups(x.ids.map(id => [id]), HA_WORKERS) : [x.ids];
            _blocks.forEach(([a, b], k) => { for( const ids of _groups ) this._ask(x.kind, a, b, ids, { phase: x.phase, rank: k }); });
        }

        // Phase 2: the fine source over the window — up to a day, in one block; longer, block by
        // block from the right (_growingBlocks) —, the entities of a source in groups
        // (_requestGroups), a request each — the history, light, of those off the screen in one:
        // each request costs Home Assistant a fixed time. Where it comes back empty or
        // starting late — the 5-minute statistics, or the history (past the recorder's
        // retention) —: without phase 1, the family's finest there; where the 5-minute ones and
        // those come back empty too (deleted, or begun later, after a change of unit), the
        // history there — the same way
        // (over what the window reads, to whole hours: its curves' groups at its edges — see
        // readSpans)
        const _read = this.readSpans(), [R0, R1] = _read.all, _from = gridDown(R0, HOUR_MS), _to = gridUp(Math.min(R1, _now), HOUR_MS);
        const _blocks = _from >= _to ? [] : r <= DAY_MS ? [[_from, _to]] : this._growingBlocks('hour', _from, _to);
        // (its groups, by source: { kind, g: their plans, ids: those of their series lacking some
        // of the blocks — once all is asked, none })
        const _bySource = new Map();
        for( const p of plans.values() ) if( p.p2 && _blocks.length ) entryOf(_bySource, p.p2.kind).push(p);
        const _lacks = (kind, id) => this._lacking(kind, id, _blocks[_blocks.length - 1][0], _blocks[0][1]).length > 0;
        const _groups = [..._bySource].flatMap(([kind, l]) => this._requestGroups(l.map(p => [p]), kind === 'history' ? 1 : HA_WORKERS).map(g => ({ kind, g, ids: g.flatMap(p => kind === 'history' ? p.u : [p.u[0]]).filter(id => _lacks(kind, id)) })));
        _blocks.forEach(([a, b], k) => {
            for( const { kind, g, ids } of _groups ) {
                this._askGroup(kind, ids, a, b, { phase: 2, rank: k });
                const _empty = new Map(), _add = (f, ids) => appendAll(entryOf(_empty, f), ids);
                for( const p of g ) {
                    if( !this._emptyIn(p.p2, p.u[0], a, b) ) continue;
                    const c = p.p1 ?? p.fam[0];
                    if( !p.p1 && c ) _add(c.kind, [p.u[0]]);
                    if( p.p2.kind !== 'history' && ( !c || this._emptyIn(c, p.u[0], a, b) ) ) _add('history', p.u);
                }
                for( const [f, l] of _empty ) this._askGroup(f, l, a, b, { phase: 2, rank: k });
            }
        });

        // Without phase 2: where phase 1's statistics begin late within the window (begun
        // after its start — a state class given later, a change of unit), the history before
        // them, in one request
        for( const p of plans.values() ) {
            if( p.p2 || !p.p1 ) continue;
            const _first = this._firstIn(p.p1, p.u[0], t0, t1);
            if( _first !== null && _first > t0 + p.p1.ms ) this._askGroup('history', p.u, t0, _first, { phase: 2 });
        }

        // The history after the finest statistics drawn — phase 2's, else the family's finest —,
        // the entities from the same time together, in one request
        const _after = new Map();
        for( const { u, fam, p1, p2 } of plans.values() ) {
            const f = p2 ? ( p2.kind === 'history' ? null : p2 ) : p1 ? fam[0] : null;
            if( !f ) continue;
            const _from = gridDown(Math.max(t0, Math.min(_now - f.ms - STATS_LAG, this._statsEnd(f.kind, u[0]) ?? Infinity)), HOUR_MS);
            if( _from >= t1 ) continue;
            const phase = p2 ? 2 : 1;
            appendAll(entryOf(_after, _from + ' ' + phase, () => ({ from: _from, phase, ids: [] })).ids, u);
        }
        for( const x of _after.values() ) this._askGroup('history', x.ids, x.from, t1, { phase: x.phase });

        // (the window come — phases 1 and 2 —: the background)
        if( !this._requests.some(q => !q.background && q.key === _key && q.phase !== undefined) )
            this._background(plans, t0, t1, G, _side);
        this.state.loading = this._loading();
        return _read;
    }

    // Once the window has come, in the background — one request at a time, Home Assistant
    // free (_backgroundFree), the entities of a source together —: first, the history of the
    // angles drawn from statistics (_angleIds: Home Assistant may average them as plain numbers — wrong
    // across 0) over the window, a block at a time from the right; then each side widened,
    // the block nearest the window first: phase 2's source a window on each side, in
    // blocks (_blockOf); phase 1's beyond what phase 1 asked, up to HORIZON windows, in blocks 10 times
    // as large — while the cache holds fewer than AHEAD_MAX_ROWS rows. What the exports can't
    // tell yet (_probeExports) before the sides
    _background(plans, t0, t1, G, side)
    {
        if( !this._backgroundFree() ) return;
        // (what seldom changes, read once the window has come — the one place for it, with what a
        // new version of the card runs once, card-storage.js versionIsNew —: the card opened, or
        // shown again — Home Assistant's configuration may have changed —, the entities with
        // statistics; shown again, the entities listed, the curves' names and its statistics
        // probed again too — a verdict changed, its graphs drawn again, see _probeFine)
        const _opened = this._readAgain === undefined, _again = this._readAgain;
        this._readAgain = false;
        if( _opened || _again ) this._askStatisticIds();
        if( _again ) {
            this.refreshEntityList();
            this.refreshCurveNames();
            const _ids = this._statisticsIds().filter(id => SENSOR_GAPS.has(id));
            if( _ids.length ) return void this._probeFine(_ids);
        }
        const _now = this.askNow(), r = G.r, size = this._blockOf(r);
        // (the first block some of ids lack: { a, b }, null for none)
        const _first = (kind, ids, blocks) => { for( const [a, b] of blocks ) if( ids.some(id => this._lacking(kind, id, a, b).length) ) return { a, b }; return null; };
        // (the series statistics are asked of)
        const _counted = [...plans.values()].filter(p => p.fam.length).map(p => p.u[0]);
        const _angles = new Set(this._angleIds(_counted));
        const A = [...plans.values()].filter(p => _angles.has(p.u[0]) && p.p2?.kind !== 'history').flatMap(p => p.u);
        const f = A.length ? _first('history', A, this._blocks(t0, Math.min(t1, _now), size)) : null;
        if( f ) return void this._askGroup('history', A, f.a, f.b, { background: true });
        // (what the exports can't tell yet: a request at most, the menu right at once)
        if( this._probeExports(_counted) ) return;
        if( this.cacheRows() < AHEAD_MAX_ROWS ) {
            // (the entities by source: phase 2's, fine; phase 1's, coarse)
            const S = new Map(), _add = (x, coarse, ids) => appendAll(entryOf(S, x.kind + ' ' + coarse, () => ({ kind: x.kind, coarse, ids: [] })).ids, ids);
            for( const { u, p1, p2 } of plans.values() ) { if( p2 ) _add(p2, false, p2.kind === 'history' ? u : [u[0]]); if( p1 ) _add(p1, true, [u[0]]); }
            let best = null;
            const _consider = (s, blocks, dist) => { const f = _first(s.kind, s.ids, blocks); if( f && ( !best || dist(f) < best.d ) ) best = { s, f, d: dist(f) }; };
            const _left = f => t0 - f.b, _right = f => f.a - t1, _big = this._blockOf(r, 10);
            for( const s of S.values() ) {
                if( !s.coarse ) { _consider(s, this._blocks(t0 - r, t0, size), _left); _consider(s, this._blocks(t1, Math.min(t1 + r, _now), size, true), _right); }
                else { _consider(s, this._blocks(t0 - HORIZON * r, t0 - side, _big), _left); _consider(s, this._blocks(t1 + side, Math.min(t1 + HORIZON * r, _now), _big, true), _right); }
            }
            if( best ) this._askGroup(best.s.kind, best.s.ids, best.f.a, best.f.b, { background: true });
        }
    }

    // The cache kept under CACHE_MAX_ROWS rows: past it, the least useful purged until it's
    // back under CACHE_KEPT_ROWS (see CACHE_MAX_ROWS) — the rows farthest from the window first,
    // layer by layer from the finest (the biggest), their spans cut where they are: asked again
    // when they're needed, drawn meanwhile from the coarser statistics kept —, never in the
    // window nor its sides (_sideOf): a long window may keep it past CACHE_MAX_ROWS
    _purge()
    {
        let n = this.cacheRows();
        if( n <= CACHE_MAX_ROWS ) return;
        const [t0, t1] = this.windowTimes(), side = this._sideOf(t1 - t0), Z0 = t0 - side, Z1 = t1 + side;
        const _far = t => t < Z0 ? Z0 - t : t > Z1 ? t - Z1 : 0;
        for( const l of LAYERS ) {
            // (how far the rows outside the zone are: the farthest kept no farther than D — those
            // needed gone, a few more of the same distance)
            const _d = [];
            for( const tr of this.cache.layers[l].values() ) for( const x of tr.rows ) { const d = _far(timeOf(x)); if( d > 0 ) _d.push(d); }
            if( !_d.length ) continue;
            _d.sort((x, y) => y - x);
            // (kept: from A to B — the rows there, every span cut there; a row's time may hold a
            // fraction of a ms, the history's —, a row more for each series of the history: the
            // state in force where it's cut, kept)
            const D = _d[Math.min(n - CACHE_KEPT_ROWS + ( l === 'history' ? this.cache.layers[l].size : 0 ), _d.length) - 1], A = Z0 - D + 1, B = Z1 + D;
            for( const tr of this.cache.layers[l].values() ) {
                const k0 = rowIndex(tr.rows, A), k1 = rowIndex(tr.rows, B);
                if( k0 === 0 && k1 === tr.rows.length ) continue;
                const rows = tr.rows.slice(k0, k1), _prev = k0 ? tr.rows[k0 - 1] : null;
                // (the history: its state at the start of what's kept, as a request's start gives it,
                // where it was known from that row on)
                // (a request's start there giving the same: moved to it)
                if( l === 'history' && _prev && !outside(timeOf(_prev), A, rangesOf(tr.spans)).length && !( rows.length && timeOf(rows[0]) === A ) ) {
                    if( rows[0]?.b && _repeats(_prev, rows[0]) ) rows[0] = { ...rows[0], last_changed: A };
                    else rows.unshift({ last_changed: A, state: _prev.state, b: true });
                }
                n -= tr.rows.length - rows.length;
                tr.rows = rows;
                tr.rev = ++_rowsRevision;
                tr.spans = tr.spans.map(s => ({ ...s, a: Math.max(s.a, A), b: Math.min(s.b, B) })).filter(s => s.b > s.a);
            }
            this._cacheVersion = this.cacheVersion() + 1;
            if( n <= CACHE_KEPT_ROWS ) return;
        }
    }

    // May a request be made in the background now — nothing under way, no gesture going on,
    // the pause after the last one over? If not, the cache is looked at again once it is
    _backgroundFree()
    {
        const _wait = ( this._backgroundNext ?? 0 ) - steadyNow();
        if( !this._requests.length && !haRequests.busy() && !this.state.drag && _wait <= 0 ) return true;
        clearTimeout(this._backgroundTid);
        this._backgroundTid = setTimeout(() => { this._backgroundTid = 0; if( !this._requests.length ) this._askMissing(); }, Math.min(AHEAD_GAP_MAX_MS, Math.max(_wait, AHEAD_GAP_MS)));
        return false;
    }

    // --------------------------------------------------------------------------------------
    // The CSV export: from the cache first, what it lacks asked to Home Assistant
    // --------------------------------------------------------------------------------------

    // The cache's layer of an export's source — 'history', or a statistics period
    // (STATS_EXPORT_PERIODS) —, none when the cache doesn't keep it (the hourly statistics,
    // statistics.period being a day)
    _exportLayer(source)
    {
        return source === 'history' ? source : STATS_KINDS.find(k => this._periodName(k) === source) ?? null;
    }

    // The rows of a source over the window shown (see _exportLayer), by entity, as Home
    // Assistant gives them — the history { lu, s(, a) }, the statistics { start, end, state,
    // mean, min, max, sum }, each period holding some of the window, the one it begins in too (a
    // day over a few hours) —: what the cache has, the days it lacks asked to Home Assistant
    // (and kept there); with the attributes, or a source the cache doesn't keep, all asked;
    // the history loaded again meanwhile, asked again once (retried) → a promise of { id: rows }
    exportRows(source, ids, withAttributes = false, retried = false)
    {
        // (an attribute: no statistics, Home Assistant keeps none)
        if( source !== 'history' ) ids = ids.filter(id => !isAttribute(id));
        const [t0, t1] = this.windowTimes(), _layer = this._exportLayer(source);
        if( !ids.length ) return Promise.resolve({});
        // (in the order asked: the graphs')
        const _ordered = r => Object.fromEntries(ids.filter(id => r[id]).map(id => [id, r[id]]));
        // (with the attributes: an entity's state asked with all of them; an attribute shown, its
        // own values — as its curve draws them)
        if( source === 'history' && withAttributes ) {
            const _states = ids.filter(id => !isAttribute(id)), _attrs = ids.filter(isAttribute);
            return Promise.all([_states.length ? this._askHA(this.historyRequest(_states, moment(t0), moment(t1), true), _EXPORT) : {}, this.exportRows('history', _attrs)])
                          .then(([a, b]) => _ordered({ ...a, ...b }));
        }
        if( !this._cacheReady() || !_layer )
            return ( source === 'history' ? this.historyCall(ids, moment(t0), moment(t1), _EXPORT) : this._askHA(this.statisticsRequest(ids, ...this._periodsOver(source, t0, t1).map(x => moment(x)), source), _EXPORT) ).then(_ordered);
        const _gen = this._loadGen;
        // (what each entity lacks over the window asked — see _askSpan —, what's under way waited for)
        const _waits = ( _layer === 'history' ? this._histUnits(ids) : ids.map(id => [id]) ).map(u => this._askSpan(_layer, _layer === 'history' ? u : u[0], t0, t1));
        const _underWay = () => this._requests.filter(q => q.kind === _layer && ids.some(id => q.ids.has(id)) && this._inWindow(q.b0, q.b1)), _waited = _underWay();
        const _wait = () => new Promise(r => { const _k = () => _underWay().length ? setTimeout(_k, 50) : r(); _k(); });
        // (a request of it, or one it waited for, failing: the export fails — no file of what came)
        return Promise.all(_waits).then(_wait).then(() => {
            const e = _waited.find(q => q.error)?.error;
            if( e ) throw e;
            // (the history loaded again meanwhile — the cache emptied, the answers waited for
            // dropped: asked again, from the cache as it now is; once)
            if( this._loadGen !== _gen ) {
                if( retried ) throw new Error('the history was loaded again during the export');
                return this.exportRows(source, ids, withAttributes, true);
            }
            const out = {};
            for( const id of ids ) {
                const rows = this._windowRows(_layer, id);
                if( source === 'history' ) {
                    // (as Home Assistant gives it: the state in force at the start, at the start's time
                    // — a series without a value within the window: nothing exported, see _availability)
                    const _in = rows.filter(x => timeOf(x) >= t0).map(x => ({ lu: timeOf(x) / 1000, s: x.state }));
                    if( !_in.length ) continue;
                    const _before = rows.filter(x => timeOf(x) < t0).pop();
                    if( _before && _in[0].lu * 1000 !== t0 ) _in.unshift({ lu: t0 / 1000, s: _before.state });
                    out[id] = _in;
                } else {
                    const _in = rows.filter(x => endOf(x) > t0)
                                    .map(x => ({ start: timeOf(x), end: endOf(x), ...( x.statistics.raw ?? { mean: x.statistics.mean, min: x.statistics.min, max: x.statistics.max } ) }));
                    if( _in.length ) out[id] = _in;
                }
            }
            return out;
        });
    }

    // What the window may have, at least in part, for each export (ids: the series exported — an
    // entity's state, an attribute) — nothing only where it's certain (_never):
    // { history: n, periods: { period: n }, statistics: n — the entities with data —, cached:
    // { period: true when the cache holds it over the whole window for every one of them } }.
    // From what the cache knows, and Home Assistant's recorder: its hourly, daily, weekly and
    // monthly statistics come from the same long-term statistics (one known, all known); its
    // 5-minute statistics are kept as long as its history; an entity without statistics (not
    // in Home Assistant's list, an attribute) has none. Whether the card draws them (_relevant,
    // statistics.enabled) changes nothing: what Home Assistant has is exported. A doubt
    // is counted: not known yet — probed in the background (_probeExports; statistics off: never
    // asked but by an export) —, a request failed
    exportAvailability(ids)
    {
        const out = { history: 0, statistics: 0, periods: Object.fromEntries(STATS_EXPORT_PERIODS.map(p => [p.period, 0])), cached: {} };
        if( !this._cacheReady() ) return out;
        for( const id of ids ) {
            const a = this._availability(id, this._mayHaveStatistics(id));
            if( a.history ) out.history++;
            if( a.fine ) out.periods[FINE_PERIOD]++;
            if( a.long ) for( const { period: p } of STATS_EXPORT_PERIODS ) if( p !== FINE_PERIOD ) out.periods[p]++;
            if( a.fine || a.long ) out.statistics++;
        }
        for( const p of STATS_EXPORT_PERIODS.map(x => x.period) ) {
            const _layer = this._exportLayer(p), _with = ids.filter(id => this._mayHaveStatistics(id));
            out.cached[p] = !!_layer && out.periods[p] > 0 && _with.every(id => !this._lacking(_layer, id, ...this.windowTimes(), false).length);
        }
        return out;
    }

    // Is it certain that entity id has nothing in a layer over the window, nor ever will? All of
    // that time answered for good (a span's upto: an answer coming, a period not compiled yet, a
    // request failed — Home Assistant busy, restarting, the connection lost —: no), nothing in
    // it, and Home Assistant having given something of that layer at another time — else its
    // empty answer may be a trouble of its own
    _never(layer, id)
    {
        const tr = this._track(layer, id), [t0, t1] = this.windowTimes();
        if( !tr?.rows.some(x => !x.live) || outside(t0, t1, answered(tr.spans)).length ) return false;
        return !this._windowRows(layer, id).some(x => x.statistics ? endOf(x) > t0 : timeOf(x) >= t0);
    }

    // May entity id's window have its history, its 5-minute statistics (stats: it has
    // statistics), its long-term ones, at least in part (_never)? { history, fine, long,
    // shortKnown, longKnown } — known: a layer of it asked there tells (the history without a
    // value: nothing of the 5-minute statistics, Home Assistant compiles a silence's too)
    _availability(id, stats)
    {
        // (a layer loaded and empty tells only when its period can end within the window: a
        // month's, empty over a day, tells nothing)
        const [t0, t1] = this.windowTimes(), r = t1 - t0, _ms = l => LONG_KINDS.includes(l) ? periodMs(this._periodName(l)) : 0;
        // (a layer asked within the window, with a row lasting into it — or its period short enough)
        const _asked = l => { const tr = this._track(l, id);
            if( !tr?.spans.some(s => this._inWindow(s.a, s.b)) ) return false;
            const k = rowIndex(tr.rows, t1), p = k ? tr.rows[k - 1] : null;
            return !!p && endOf(p) >= t0 || _ms(l) <= r; };
        const _of = layers => { let known = false, has = false;
            for( const l of layers ) {
                if( this._windowRows(l, id).some(x => timeOf(x) >= t0) ) { has = known = true; continue; }
                if( _asked(l) ) known = true;
            }
            return { known, has }; };
        const _none = { known: true, has: false }, _hist = _of(['history']), _fine = stats ? _of(['fine']) : _none, _long = stats ? _of(LONG_KINDS) : _none;
        return { history: !this._never('history', id), fine: stats && !this._never('fine', id), long: stats && !LONG_KINDS.some(l => this._never(l, id)),
                 shortKnown: _hist.has || ( stats ? _fine : _hist ).known, longKnown: _long.known };
    }

    // What the exports can't tell yet (see exportAvailability), probed in the background, for
    // the entities shown (statIds: those with statistics): their long-term statistics over the
    // window, of the coarsest period the window holds twice (an hour, a day, a week, a month:
    // few rows, one ended at least), their 5-minute statistics — or, without statistics, their
    // history — on its last day; a request at a time (the background's) → whether one was asked
    _probeExports(statIds)
    {
        if( !this._cacheReady() ) return false;
        const _stats = new Set(statIds), _long = [], _fine = [], _hist = [];
        for( const id of this.historyEntityIds() ) {
            const a = this._availability(id, _stats.has(id));
            if( !a.longKnown ) _long.push(id);
            if( !a.shortKnown ) ( _stats.has(id) ? _fine : _hist ).push(id);
        }
        // (a period the window holds twice: one of them whole within it, whatever its alignment)
        const [t0, t1] = this.windowTimes(), r = t1 - t0, _longKind = this._sources().filter(x => LONG_KINDS.includes(x.kind) && 2 * x.ms <= r).pop()?.kind ?? 'stats';
        // (each kind once: what came, or is coming, not asked again)
        const _lacks = (kind, a, b) => id => this._lacking(kind, id, a, b).length > 0;
        // (over the window's periods; the 5-minute ones over its last day — until now)
        const _e = this.shownUntil(), [a0, b0] = this._span(_longKind, t0, _e), [a1, b1] = this._span('fine', _e - DAY_MS, _e);
        const L = _long.filter(_lacks(_longKind, a0, b0)), F = _fine.filter(_lacks('fine', a1, b1));
        if( L.length ) this._ask(_longKind, a0, b0, L, { background: true });
        else if( F.length ) this._ask('fine', a1, b1, F, { background: true });
        else if( _hist.some(id => this._lacking('history', id, t1 - HOUR_MS, t1).length) )
            this._askGroup('history', _hist, t1 - HOUR_MS, t1, { background: true });
        else return false;
        return true;
    }

    // How many rows the cache holds, every entity and layer together
    cacheRows()
    {
        let n = 0;
        if( this._cacheReady() ) for( const l of LAYERS ) for( const tr of this.cache.layers[l].values() ) n += tr.rows.length;
        return n;
    }

    // Is the window loading — a request under way for it (not one for the values around it)?
    _loading()
    {
        return this._requests.some(q => this._serves(q));
    }

    // Does a to b (ms) meet the window shown — the window shown now, whenever it's asked?
    _inWindow(a, b)
    {
        const [t0, t1] = this.windowTimes();
        return a < t1 && b > t0;
    }

    // Does request q bring some of the window shown now — not in the background, for the cache
    // as it is (not one since cleared), its time in the window shown —, whatever window it was
    // asked for: the window shown is loading while one does; one that doesn't is sent after
    // those that do (see ha-requests.js stale)
    _serves(q)
    {
        return !q.background && q.gen === this._loadGen && this._inWindow(q.b0, q.b1);
    }

    // The time around the window the automatic Y axes look at (yScaleZone): before it, after it, from
    // the cache's start, until now — to whole hours, on a grid of the window's length, a day at most:
    // the same while the window moves within it (what's read from it kept, see _curveHours) —
    // [[from, to]] (ms), none at 0
    yScaleSides()
    {
        const [t0, t1] = this.windowTimes(), r = Math.max(1, t1 - t0), _zone = this.yScaleZone(r);
        if( !_zone || !this._cacheReady() ) return [];
        const _grid = Math.max(HOUR_MS, gridDown(Math.min(r, DAY_MS), HOUR_MS));
        return [[Math.max(gridDown(t0 - _zone, _grid), this.cache.from), gridUp(t0, _grid)],
                [gridDown(t1, HOUR_MS), Math.min(gridUp(t1 + _zone, _grid), gridUp(this.askNow(), HOUR_MS))]]
            .filter(([a, b], k) => a < b && ( !k || t1 < this.askNow() ));
    }

    // How many answers the cache has taken: what was read from it is still up to date while
    // this doesn't change
    cacheVersion()
    {
        return this._cacheVersion ?? 0;
    }

    // A request to Home Assistant for entities ids from a to b (ms) — kind 'history', 'fine'
    // (5-minute statistics), 'stats' (those of the period), 'day', 'week' or 'month' —, kept
    // under way until it's answered, or fails (even before it's sent); o: { phase (0 to 2:
    // see _askMissing; none: an export's), rank (phase 2's block, from the right), background,
    // raw (the promise gives { error, result }: the answer itself — the probe's) }.
    // Sent the window of the graphs on the screen first, then that of the others, then the sides
    // — each by phase, then by rank, then in the graphs' order —, a window no longer shown's
    // after (see ha-requests.js). The answer put in the
    // cache, what's still lacking asked, the graphs drawn again → a promise of its error,
    // null for none (an export waits for it). Its time whole seconds — as Home Assistant is
    // asked (historyRequest, statisticsRequest): its start the second it's in, its end the
    // next one — the span its answer holds, exactly
    _ask(kind, a, b, ids, o = {})
    {
        a = Math.floor(a / 1000) * 1000; b = Math.ceil(b / 1000) * 1000;
        // (at: Home Assistant's now when it's sent, at least — see _haNow; compiled: how far it
        // was seen to have compiled the statistics it's made of, then — see _answered)
        const _compiledNow = () => kind === 'history' ? null : HA_KNOWN.compiled.get(compiledOf(this._periodName(kind))) ?? null;
        const q = { kind, ids: new Set(ids), b0: a, b1: b, gen: this._loadGen, at: this._haNow(), sent: steadyNow(), background: !!o.background, phase: o.phase, key: this._aheadKey, compiled: _compiledNow() };
        this._requests.push(q);
        let _p;
        try {
            // (the window of the graphs on the screen first — see shownSeries —, then that of the
            // others, then the sides (PHASE_SIDES); each by phase, then block, then on the screen
            // first, then in the graphs' order)
            const _at = minOf(ids.map(id => { const k = this.historyEntityIds().indexOf(id); return k < 0 ? 499 : Math.min(k, 499); }));
            const _s = this.shownSeries(), _off = ids.some(id => _s.has(id)) ? 0 : 500;
            const _tier = o.phase === PHASE_SIDES ? 2 : _off ? 1 : 0;
            const _o = { max: o.max, order: q.background ? Infinity : _tier * 1e9 + ( o.phase ?? 9 ) * 1e6 + ( o.rank ?? 0 ) * 1000 + _off + _at, stale: () => !this._serves(q),
                         info: { phase: o.phase ?? null, background: q.background },
                         // (sent: what it's known as of, and what was seen compiled, then)
                         sent: () => { q.at = this._haNow(); q.sent = steadyNow(); q.compiled = _compiledNow(); } };
            _p = kind === 'history' ? this.historyCall(ids, moment(a), moment(b), _o)
                                    : this._askHA(this.statisticsRequest(ids, moment(a), moment(b), this._periodName(kind)), _o);
        } catch( e ) {
            _p = Promise.reject(e);
        }
        // (o.raw: { error, result } — Home Assistant's answer itself, whatever the cache made of it)
        if( o.raw ) return _p.then(r => { this._answered(q, r); return { error: null, result: r }; }, e => { this._answered(q, null, e); return { error: e ?? new Error('request failed'), result: null }; });
        return _p.then(r => { this._answered(q, r); return null; }, e => { this._answered(q, null, e); return e ?? new Error('request failed'); });
    }

    // Request q answered (result), or failed (error). Whatever happens in between, the
    // request is no longer under way, the loading state says so, and the graphs are drawn
    // again: never a request left waiting for good, nor a loading state that never ends
    _answered(q, result, error)
    {
        this._requests = this._requests.filter(x => x !== q);
        q.error = error;
        // (a request in the background: the next one no sooner than twice what it took)
        if( q.background ) this._backgroundNext = steadyNow() + Math.min(AHEAD_GAP_MAX_MS, Math.max(AHEAD_GAP_MS, 2 * ( steadyNow() - q.sent )));
        // (the series whose hours around the window it gave: _noteHours)
        let _hours = [];
        try {
            // (an answer for a cache since cleared — reloadHistory —: ignored)
            if( q.gen !== this._loadGen || !this._cacheReady() ) return;
            if( error ) { console.error('history-explorer-card: history request failed', error); this.readAgainLater(); }
            const _t = performance.now();
            if( this.databaseCallback ) this.databaseCallback(!error);
            // (what each entity asked got, over the time asked: an entity absent
            // from the answer has nothing there — kept as such, not asked again; a failure:
            // nothing kept, asked again at the next update, readAgainLater at the latest)
            const _rows = new Map();
            if( !error ) for( const id of q.ids ) {
                const a = result?.[id] ?? [];
                // (an entity's history — its state at the start included, see historyRequest —
                // beginning well after the start, or empty: Home Assistant keeps none before —
                // the recorder's retention, the entity created later —, never asked there again.
                // Empty, only for a time ended RECORDER_WRITE_MAX_MS before it was asked: near
                // then, its first rows may not be written yet — the recorder writes them every
                // commit_interval)
                // (an attribute: where its entity's history begins — historyCall's entityFirst)
                const _attr = isAttribute(id), _lu = _attr ? result?.entityFirst?.[id] : a[0]?.lu;
                if( q.kind === 'history' && ( !_attr || result?.entityFirst && id in result.entityFirst ) ) {
                    const _from = _lu != null ? _lu * 1000 : q.b1 <= q.at - RECORDER_WRITE_MAX_MS ? q.b1 : null;
                    if( _from !== null && _from > q.b0 + 60e3 && _from > ( this._histFrom?.get(id) ?? -Infinity ) ) ( this._histFrom ??= new Map() ).set(id, _from);
                }
                const _period = periodMs(this._periodName(q.kind));
                _rows.set(id, q.kind === 'history' ? a.map(x => ({ last_changed: x.lu * 1000, state: x.s })) : a.map(x => this._statisticsRow(x, _period)));
            }
            if( !error ) {
                // (how far it's known: the history as of when it was asked; statistics as of what Home
                // Assistant had compiled — the latest end of its 5-minute or hourly ones it gave, or was
                // seen to have given before it was asked, or ended RECORDER_WRITE_MAX_MS before —, final
                // until the period holding that — the day, week, month going on: so far)
                const _name = q.kind === 'history' ? null : this._periodName(q.kind), _c = _name ? compiledOf(_name) : null;
                let _seen = -Infinity;
                for( const rows of _rows.values() ) {
                    const _l = rows[rows.length - 1];
                    // (the last time Home Assistant dated — a value recorded, never the state in force
                    // at the request's start, dated by the card; the end of a period it compiled —: its
                    // clock there at least, see _noteHaTime)
                    if( _l && ( _name ? _name === _c : timeOf(_l) > q.b0 ) ) _seen = Math.max(_seen, endOf(_l));
                }
                this._noteHaTime(_seen);
                let upto = q.at, proof = q.at;
                if( _name ) {
                    if( _name === _c && _seen > ( HA_KNOWN.compiled.get(_c) ?? -Infinity ) ) HA_KNOWN.compiled.set(_c, _seen);
                    proof = Math.max(q.compiled ?? -Infinity, _name === _c ? _seen : -Infinity, q.at - RECORDER_WRITE_MAX_MS);
                    upto = Math.max(q.b0, Math.min(q.b1, this._periodsOver(_name, proof, proof)[0]));
                }
                for( const [id, rows] of _rows ) this._mergeLayer(q.kind, id, rows, q.b0, q.b1, q.at, upto, proof);
            }
            perf.add('part', performance.now() - _t);
            this._checkCache('answer');
            this._cacheVersion = this.cacheVersion() + 1;
            _hours = this._noteHours(_rows.keys(), q.kind, q.b0, q.b1);
            // (each timed while the performance test records)
            if( !error ) { const _tp = performance.now(); this._purge(); perf.add('purge', performance.now() - _tp); this._checkCache('purge'); }
            // (what's still lacking asked at once, before this answer is drawn: Home Assistant
            // works on it meanwhile)
            if( !error ) { const _ta = performance.now(); this._askMissing(); perf.add('ask', performance.now() - _ta); }
        } finally {
            this.state.loading = this._loading();
            // (an answer for the time outside the window shown changes nothing shown: not drawn
            // again, a hover, a tooltip left as they are; the next drawing takes it — but the peaks
            // around the window, where they change an automatic Y axis (rescaleGraphs), and the
            // history of a curve in smart mode: its silences are worked out on all the cache
            // knows of it, see card-datasets.js knownHistory — drawn again, those curves' graphs)
            if( q.gen === this._loadGen ) {
                if( this._inWindow(q.b0, q.b1) ) this._drawChanged(q.ids);
                else {
                    if( _hours.length ) this.rescaleGraphs(new Set(_hours));
                    const _smart = q.kind === 'history' ? Array.from(q.ids).filter(id => this.drawnFromKnownHistory(id)) : [];
                    if( _smart.length ) this._drawSoon(_smart);
                }
                this._axesOnceLoaded();
            }
        }
    }

    // The performance test's recorder for the page — { add(kind, ms, info) }, null: none —,
    // every card's steps reported to it (see card-perf.js)
    setPerfRecorder(recorder)
    {
        perf.set(recorder);
    }

    // A request of the history or the statistics to Home Assistant, through the page's
    // regulator (o: see ha-requests.js) — request: the request, or a function making it when
    // it's sent (null: nothing left to ask, answered empty without Home Assistant) —, timed,
    // with how many values it gave, while a performance test records (perf)
    _askHA(request, o = {})
    {
        // (made when it's sent: the states of the entities it asks noted then — noteAskedStates)
        // (o.sent: told when it's sent; o.max: how long its answer is awaited, see ha-requests.js)
        const _make = () => { const r = typeof request === 'function' ? request() : request; if( r ) { this.noteAskedStates(r); o.sent?.(); } return r; };
        if( !perf.on ) return haRequests.request(() => { const r = _make(); return r ? askHa(this._hass, r, o.max) : {}; }, o);
        // (timed while the performance test records: how long it waited in the queue, how long
        // Home Assistant took, what it asked and gave, whether it brought some of the window
        // shown when sent — o.info: its phase, whether it's the background's)
        const _t = performance.now();
        let _sent = _t, _shown = null, _onScreen;
        // (whether it brought some of the window shown when it was sent: see _serves)
        // (and how many of its entities are in a graph on the screen when it's sent —
        // see shownSeries)
        return haRequests.request(() => {
            _sent = performance.now(); _shown = o.stale ? !o.stale() : null; request = _make();
            if( request ) { const _s = this.shownSeries(); _onScreen = ( request.entity_ids ?? request.statistic_ids ?? [] ).filter(id => _s.has(id)).length; }
            return request ? askHa(this._hass, request, o.max) : {};
        }, o).then(r => {
            if( !request ) return r;
            const _values = Object.values(r ?? {}).reduce((n, a) => n + ( Array.isArray(a) ? a.length : 0 ), 0);
            perf.add('request', performance.now() - _sent, { type: request.type, period: request.period ?? null, start: request.start_time, end: request.end_time ?? null,
                entities: ( request.entity_ids ?? request.statistic_ids ?? [] ).length, onScreen: _onScreen, values: _values, waited: _sent - _t, shown: _shown, ...( o.info ?? {} ) });
            return r;
        });
    }

    // A row of the cache from an hour of Home Assistant's statistics: its mean — or, for a
    // total, its state —, with its end, min, mean and max (statistics)
    _statisticsRow(x, period)
    {
        const _v = x.mean ?? x.state ?? x.sum;
        // (raw: what Home Assistant gave — its state, mean, min, max, sum —, a CSV export's columns)
        return { last_changed: x.start, state: _v,
                 statistics: { end: x.end ?? msOf(x.start) + period, min: x.min ?? _v, mean: _v, max: x.max ?? _v,
                               raw: { state: x.state, mean: x.mean, min: x.min, max: x.max, sum: x.sum } } };
    }

    // --------------------------------------------------------------------------------------
    // User defined state process function
    // --------------------------------------------------------------------------------------

    // How Home Assistant's states of entity e become its internal values — the one way, for all that
    // reads them (the curves, the bars, the rows, the scale, the statistics, the legend, the
    // tooltip, the thresholds), set by the user —: its process function, then its scale (scaleOf);
    // map — its curve's or its bars' points —: then its stateMap (mini-graph-card's state_map), a
    // state listed, its place in the list (0, 1, 2…); any other, STATE_NOT_LISTED (no value: see
    // showMissingState). null: as they are
    valueFunctionOf(e, map = false)
    {
        const _p = this.buildProcessFunction(e?.process), _k = this.scaleOf(e), _map = map ? this.resolveOption(e, 'stateMap') : null;
        if( !_p && _k === 1 && !_map?.length ) return null;
        return v => {
            let x = _p ? _p(v) : v;
            // (12 digits: 23.1 × 1.8 is 41.58, never 41.580000000000005)
            if( _k !== 1 && isNumber(x) ) x = Number(( x * _k ).toPrecision(12));
            if( !_map?.length ) return x;
            const i = _map.findIndex(m => m.value === String(x));
            return i >= 0 ? i : STATE_NOT_LISTED;
        };
    }

    // The internal value of entity e for a state of Home Assistant's (raw; none: unavailable) — f: its
    // valueFunctionOf; P: its period (circularPeriodOf, none for its places in a stateMap) — an angle's
    // value is in [0, P), everywhere: its curve places it in another turn (370 for 10: card-datasets.js
    // _placeCircular), a place on the graph, never a value
    internalValue(e, raw, f = this.valueFunctionOf(e), P = this.circularPeriodOf(e))
    {
        const v = raw === '' || raw === null || raw === undefined ? 'unavailable' : raw, x = f ? f(isNumber(v) ? numberOf(v) : v) : v;
        return P ? inTurn(x, P) : x;
    }

    // The internal value of entity e's state now — a text (a stateMap's state, listed or not) as a text
    valueNow(e)
    {
        const v = this.internalValue(e, this.stateOf(e.entity)?.state);
        return this.resolveOption(e, 'stateMap')?.length ? String(v) : v;
    }

    // The period of entity e's internal values: a circular one's (circularPeriodOf); map — its curve's
    // points —: none for places in a stateMap
    valuePeriodOf(e, map = false)
    {
        return map && this.resolveOption(e, 'stateMap')?.length ? null : this.circularPeriodOf(e);
    }

    // Rows of the history (cachedHistory) in entity e's internal values: each one's state, its
    // statistics' min and max — in order again, a negative scale turning them over — (map: see
    // valueFunctionOf). The rows themselves when they are already
    internalRows(e, rows, map = false)
    {
        const f = this.valueFunctionOf(e, map), P = this.valuePeriodOf(e, map);
        if( !f && !P ) return rows;
        const _of = v => this.internalValue(e, v, f, null);
        const out = rows.map(r => {
            const v = _of(r.state), state = P ? inTurn(v, P) : v;
            if( !r.statistics ) return { ...r, state };
            // (an angle's: moved with it, in its turn)
            const a = numberOf(_of(r.statistics.min)), b = numberOf(_of(r.statistics.max)), _turn = P ? numberOf(state) - numberOf(v) : 0;
            return { ...r, state, statistics: { ...r.statistics, min: Math.min(a, b) + _turn, max: Math.max(a, b) + _turn } };
        });
        // (the times not loaded yet: the rows' own)
        if( rows.notLoaded ) out.notLoaded = rows.notLoaded;
        return out;
    }

    // (each expression compiled once)
    buildProcessFunction(p)
    {
        if( !p ) return null;
        return entryOf(PROCESS_FUNCTIONS, p, () => this._compileProcess(p));
    }

    _compileProcess(p)
    {
        try {
            const f = new Function('state', `"use strict";return (${p});`);
            f('undefined');
            return f;
        } catch( e ) {
            configWarning('process', p, `not a valid expression (${e.message}) — ignored`);
            return null;
        }
    }

    // A shown entity changed: refresh its recent history — at most once every 2 s, however
    // often the entities change (the next refresh is never postponed by a further change,
    // and the recent history is only reloaded then, not at each change), and never sooner
    // than five times what drawing the graphs again last took: the page is never kept busy
    // by the refreshes more than a fifth of the time, however many curves and values it shows
    scheduleAutoRefresh()
    {
        if( this._autoRefreshTid ) return;
        this._autoRefreshTid = setTimeout(() => {
            this._autoRefreshTid = 0;
            this.refresh();
        }, Math.max(AUTO_REFRESH_MIN_MS, AUTO_REFRESH_BUILD_FACTOR * ( this._lastBuildMs ?? 0 )));
    }

    updateHistoryAutoRefresh()
    {
        const now = moment(this.askNow());
        const last = moment(this.endTime);

        // If auto scroll is allowed (scrolled at or past the previous last event) then adjust the x position
        // if the new event is past the visible graph area.
        // (the window moved to now: drawn again whole, its time axis moved; else nothing shown
        // changes until an answer comes: only asked — each answer draws its own graphs again,
        // see _answered)
        // (the time shown after the end — realTimeGap — kept: the window moved once the end
        // (realTimeEnd) reached, not the window's end)
        if( this.state.autoScroll && last.subtract(this.state.realTimeGap, 'ms') < now ) {
            this.today(this.state.realTimeGap, true);
        } else {
            this._askMissing();
        }
    }

    // The history loaded again from nothing, now, whatever is loading: a load in progress is
    // superseded — its answer, when it comes, ignored (_loadGen)
    reloadHistory()
    {
        this._loadGen = ( this._loadGen ?? 0 ) + 1;
        this._requests = [];
        this._histFrom = new Map();
        this.state.loading = false;
        // (from nothing: a new cache, the page's cache of this card — never one another card of
        // the same name and YAML put there, see initCache)
        this.cache = newStore(this.cacheSize);
        if( this.pageKey ) this._keepPageCache();
        this.updateHistory();
    }

    // What may have come since it was asked, to be asked again (the refresh): each known span's
    // part from where it's final to its end made stale (see the cache) — the history's from
    // when it was asked, at once; the 5-minute and hourly statistics' from upto, past the
    // periods the entity's history shows without a number (Home Assistant compiles none there:
    // final too, see _withoutNumber), once Home Assistant may have compiled the next one (its
    // end, and STATS_LAG); the daily, weekly and monthly ones' — the one going on so far — from
    // upto, once it may have compiled an hour more since (proof). Asked again at each refresh
    // until it has. Its rows kept meanwhile, and drawn: replaced as each entity's answer comes,
    // never something coarser in between
    _forgetToday()
    {
        if( !this._cacheReady() ) return;
        const _now = this.askNow();
        for( const l of LAYERS ) {
            const _name = l === 'history' ? null : this._periodName(l), _P = _name ? periodMs(_name) : 0;
            for( const [id, tr] of this.cache.layers[l] ) {
                let spans = tr.spans;
                for( const s of tr.spans ) {
                    if( s.stale ) continue;
                    let from = Math.max(s.a, s.upto ?? s.at), due = from;
                    if( _name && !CALENDAR_PERIODS.includes(_name) ) {
                        while( from < s.b && this._withoutNumber(id, from, from + _P) ) from += _P;
                        due = from + _P + STATS_LAG;
                    } else if( _name ) due = ( s.proof ?? from ) + HOUR_MS + STATS_LAG;
                    if( from < s.b && _now >= due ) spans = setSpan(spans, from, s.b, { ...s, stale: true });
                }
                tr.spans = spans;
            }
        }
        this._checkCache('refresh');
    }

    // Does entity id's history show no number from a to b (ms) — known to the end of it (asked
    // after b: see the cache), every state in force there unavailable, unknown…? Home Assistant
    // compiles no statistics there
    _withoutNumber(id, a, b)
    {
        const tr = this._track('history', id);
        if( !tr || outside(a, b, answered(tr.spans)).length ) return false;
        const k = rowIndex(tr.rows, a, true);
        return [k ? tr.rows[k - 1] : null, ...tr.rows.slice(k, rowIndex(tr.rows, b))].every(x => !x || !isNumber(x.state));
    }

    // --------------------------------------------------------------------------------------
    // Home Assistant's recorder
    // --------------------------------------------------------------------------------------

    // The request for the history of entities ids from t0 to t1 (none: until now) — their
    // states only, unless withAttributes
    historyRequest(ids, t0, t1 = null, withAttributes = false)
    {
        return {
            type: "history/history_during_period",
            start_time: utcText(t0),
            ...( t1 !== null ? { end_time: utcText(t1) } : {} ),
            minimal_response: !withAttributes,
            no_attributes: !withAttributes,
            entity_ids: ids
        };
    }

    // The history of series ids (entities' states, or attributes — see history-series.js)
    // from t0 to t1 (none: until now), as Home Assistant gives the states' (by id, its
    // compressed rows): the states asked as usual; the attributes from their entities'
    // history with its attributes, every change included (an attribute changing alone is
    // no significant change for Home Assistant)
    historyCall(ids, t0, t1 = null, o = {})
    {
        const _states = ids.filter(id => !isAttribute(id));
        const _attrs = ids.filter(isAttribute);
        const _entities = [...new Set(_attrs.map(id => seriesOf(id).entity))];
        // (each request made when it's sent: from where Home Assistant keeps the history of
        // its series by then — _histFrom, learned from the answers before it —, none when it
        // keeps none of t0 to t1: a request planned before it was known asks no more than that)
        const _ask = (l, series, attributes) => l.length
            ? this._askHA(() => {
                const _from = Math.max(msOf(t0), minOf(series.map(id => this._histFrom?.get(id) ?? -Infinity)));
                if( t1 !== null && _from >= msOf(t1) ) return null;
                return { ...this.historyRequest(l, moment(_from), t1, attributes), ...( attributes ? { significant_changes_only: false } : {} ) };
            }, o)
            : Promise.resolve({});
        // (an attribute's own rows say nothing of where its entity's history begins — an
        // attribute may be missing where the entity's state is there —: that told for each
        // attribute by its entity's first row, its time (s), null for none — see _answered)
        return Promise.all([_ask(_states, _states, false), _ask(_entities, _attrs, true)])
            .then(([r, ra]) => Object.defineProperty({ ...r, ...attributeHistories(_attrs, ra) }, 'entityFirst',
                { value: Object.fromEntries(_attrs.map(id => [id, ra?.[seriesOf(id).entity]?.[0]?.lu ?? null])) }));
    }

    // The request for the long-term statistics of ids from t0 to t1, by period
    statisticsRequest(ids, t0, t1, period)
    {
        return {
            type: "recorder/statistics_during_period",
            start_time: utcText(t0),
            end_time: utcText(t1),
            period,
            statistic_ids: ids
        };
    }

    // The automatic refresh: the newest part of the cache asked again, the window moved to
    // the present in real time
    refresh()
    {
        this._forgetToday();
        this.updateHistoryAutoRefresh();
    }
}
