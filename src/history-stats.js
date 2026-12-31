// The one path from a series' rows to what is shown of them, whatever draws it — a curve, bars, arrows,
// the values over a graph —, so that they never differ, from each other or from Home Assistant's
// statistics: the rows (internal values: card-history.js internalRows) → the values, how long each
// lasts (heldValues) → their groups of time (groupValues) → what each group gives (groupOf, meanOf)

import { isNumber, numberOf, STATE_NOT_HEARD } from "./history-units.js";
import { msOf, timeOf } from "./history-series.js";
import { minOf, maxOf } from "./history-arrays.js";

// What a state is as a number, undefined when it isn't one (heldValues' read)
const _number = s => isNumber(s) ? numberOf(s) : undefined;

// The values of a series' rows (in time order, internal values) and how long each lasts — the one
// rule, for all that is worked out from them —: a value lasts until the next one, the last one until
// `until` (ms), a period of statistics until its own end; none past a gap — a row without a value for
// which isGap(its state), one not heard (STATE_NOT_HEARD), or a time not loaded yet (rows.notLoaded);
// over any other, the value before it goes on. read: a state's value, undefined for none — a number by
// default; a timeline's, its state as it is → { values: [{ t, end, y, min, max (statistics': theirs, else y), before (the value
// before it), stat, period (statistics': its length), held (see card-history.js heldRuns), carried
// (see cachedHistory), live (given by Home Assistant as it changed, not read back from its history: see
// card-history.js addLiveState), undated (in force from t on, given earlier: Home Assistant doesn't say
// when — BRANCH.md, Workarounds), open (the last value, still in force) }], gaps: their times, each
// after a value }
export function heldValues(rows, until, isGap = () => false, read = _number)
{
    const values = [], gaps = [];
    for( const r of rows ) {
        const t = timeOf(r), _heard = r.state !== STATE_NOT_HEARD, y = _heard ? read(r.state) : undefined, st = r.statistics, last = values[values.length - 1];
        if( y === undefined ) {
            if( last && !( gaps[gaps.length - 1] > last.t ) && ( !_heard || isGap(r.state) ) ) gaps.push(t);
            continue;
        }
        values.push(st ? { t, end: msOf(st.end), y, min: Math.min(numberOf(st.min), y), max: Math.max(numberOf(st.max), y), before: last?.y, stat: true, period: st.period ?? msOf(st.end) - t, held: !!st.held, carried: false }
                       : { t, end: undefined, y, min: y, max: y, before: last?.y, stat: false, period: 0, held: false, carried: !!r.carried, live: !!r.live, undated: !!( r.b || r.carried ) });
    }
    for( const [a] of rows.notLoaded ?? [] ) if( values.length && values[0].t < a && !gaps.includes(a) ) gaps.push(a);
    gaps.sort((p, q) => p - q);
    let g = 0;
    values.forEach((v, k) => {
        while( g < gaps.length && gaps[g] <= v.t ) g++;
        if( v.end !== undefined ) return;
        v.end = Math.min(k + 1 < values.length ? values[k + 1].t : Math.max(until, v.t), gaps[g] ?? Infinity);
        v.open = k + 1 === values.length && gaps[g] === undefined;
    });
    return { values, gaps };
}

// The group of G holding time t — the one after, when a rounding puts t at the end of its own —: which one
// is asked of G (its start), never of its end alone, a rounding away from the next one's start
function _groupHolding(t, G)
{
    const from = G.start(t), to = G.next(from);
    return to > t ? { from, to } : { from: to, to: G.next(to) };
}

// The values (heldValues') put in groups of time — G: { start(t): the start of the group holding time t
// (start(t) <= t < next(start(t)), always: else a group would never end),
// next(start): the start of the one after } —, as Home Assistant compiles its statistics: a value of the
// history counts in every group it is in force in, until the group's end at most; a period of statistics,
// whole — it belongs to the group where it starts —, a run of them held (see card-history.js heldRuns), its
// first period: the rest is a silence → [{ from, to, parts: [{ v: the value, a, b: its time there, own:
// whether it's recorded there, not only in force, silence }] }], in order, those holding a value only.
// from: no group before it but a value's own; until: none starting from there on but a value's own
export function groupValues(values, G, from, until)
{
    const out = [];
    let g = null;
    for( const v of values ) {
        let a = v.t, first = true;
        do {
            if( !g || a < g.from || a >= g.to || G.start(a) > g.from ) out.push(g = { ..._groupHolding(a, G), parts: [] });
            const b = Math.max(a, Math.min(v.end, first && v.stat ? v.t + v.period : g.to));
            g.parts.push({ v, a, b, own: first && !v.carried, silence: !first && v.stat });
            first = false;
            a = Math.max(b, from);
        } while( a < Math.min(v.end, until) );
    }
    return out;
}

// Where the values of a group come from (parts: groupValues'), as a tooltip says it: statistics as soon as
// some are in it — with their period, the longest —, else live when every value recorded in it is (only one
// in force: that one), else the history (neither) → { statistics, statisticsPeriod, live }
export function sourceOf(parts)
{
    // (a value of the history: no period, 0)
    const statisticsPeriod = Math.max(0, maxOf(parts.map(p => p.v.period))), _own = parts.filter(p => p.own), l = _own.length ? _own : parts;
    return { statistics: statisticsPeriod > 0, statisticsPeriod, live: l.length > 0 && l.every(p => p.v.live) };
}

// Were values measured in a group (its parts: groupValues')? — else only in force there, given before —:
// what a tooltip may show
export const measuredIn = parts => parts.some(p => p.own && !p.v.undated);

// When value v (heldValues') was measured: [from, to] — a statistic, over its period; null: not known.
// A value cut in pieces (card-datasets.js _arrowColumns) keeps its own time, at
export const measuredAt = v => v.undated ? null : [v.at ?? v.t, v.stat ? v.t + v.period : v.at ?? v.t];

// Those of items — parts of values, a row of them — that count in a mean, a minimum or a maximum over
// [from, to]: the ones measured there (when(item): measuredAt's), never one only in force since before;
// none measured there: all, as they are — the one rule of a curve's point, an arrow, the values over a
// graph. An aggregated group (groupOf) counts them all, as Home Assistant's statistics
export function measuredOf(items, when, from, to)
{
    const l = items.filter(x => { const m = when(x); return m && m[1] >= from && m[0] <= to; });
    return l.length ? l : items;
}

// The time from the first of several measuredAt's to the last one, null without any
export function measuredSpan(l)
{
    const _known = l.filter(m => m);
    return _known.length ? [minOf(_known.map(m => m[0])), maxOf(_known.map(m => m[1]))] : null;
}

// Value v (heldValues') as a curve's point, at its own time — drawing only (hecVirtual) when that one
// isn't known
export const pointOf = v => ( { x: v.t, y: v.y, ...sourceOf([{ v, own: true }]), hecVirtual: v.undated } );

// The silences of a source, from its values (in time order: { t, y, afterGap: not known since the one
// before: no interval of the source, neither a silence nor counted }) — the rule of the lowpass_dt
// integration:
// - the source's usual interval between values is an EMA (alpha 0.1) of the intervals, seeded with
//   their median (and σ with their median absolute deviation) so that a first long interval can't
//   skew it;
// - an interval longer than mean + 3σ + 0.1 s (never under 1 s) is a silence, and only counts as that
//   limit in the EMA (lowpass_dt's first-sample-after-silence rule);
// - it ends one usual interval before the value that ends it: a spline only ever joins values the
//   source actually reported at its usual rhythm.
// Home Assistant only records a value when it changes: a "silence" is "no new value recorded" — a
// steady source looks the same, its last value still holds.
// → [{ v: the value before it, end, next: when the value ending it comes }]
export function silencesOf(values)
{
    const _gapOf = k => values[k].afterGap ? 0 : values[k].t - values[k - 1].t;
    const _dts = values.slice(1).map((v, k) => _gapOf(k + 1)).filter(dt => dt > 0).sort((a, b) => a - b), _median = l => l[Math.floor(l.length / 2)];
    if( _dts.length < 2 ) return [];
    let mean = _median(_dts);
    // (σ from the median absolute deviation, ×1.4826: its ratio to σ for normally distributed
    // values — not 0, which would turn the first bit of timing jitter into a silence)
    const _sigma = 1.4826 * _median(_dts.map(d => Math.abs(d - mean)).sort((a, b) => a - b)), out = [];
    let m2 = mean * mean + _sigma * _sigma;
    for( let k = 1; k < values.length; k++ ) {
        const dt = _gapOf(k), limit = Math.max(mean + 3 * Math.sqrt(Math.max(0, m2 - mean * mean)) + 100, 1000);
        if( !( dt > 0 ) ) continue;
        if( dt > limit ) out.push({ v: values[k - 1], end: values[k].t - mean, next: values[k].t });
        const d = Math.min(dt, limit);
        mean = 0.9 * mean + 0.1 * d;
        m2   = 0.9 * m2   + 0.1 * d * d;
    }
    return out;
}

// The stretches of time where a curve has nothing new, its value only going on (held: heldValues'; until:
// the end of what's drawn), each told once, in the order they are drawn: the last value's, until until; in
// smart mode (silences: silencesOf's — null: not in it) each silence, then each run of statistics Home
// Assistant made up (card-history.js heldRuns), a silence the history may not tell; the value's before a
// gap, until it, then nothing until resume — last: nothing else drawn there
// → [{ v, end, next (when the value ending it comes; undefined: none), exact (a silence of the history:
// v's time is its start), run, gap, resume }]
export function stretchesOf({ values, gaps }, until, silences)
{
    const _broken = gaps.map(end => { const k = values.findIndex(v => v.t > end); return { v: k < 0 ? values[values.length - 1] : values[k - 1], end, gap: true, resume: values[k]?.t ?? until }; });
    const _last = values[values.length - 1], _open = _last && !gaps.some(t => t > _last.t && t < until);
    return [
        ...( _open ? [{ v: _last, end: until }] : [] ),
        ...( silences ?? [] ).map(s => ({ ...s, exact: true })),
        ...( silences ? values.filter(v => v.held) : [] ).map(v => ({ v, end: Math.min(v.end, until), next: Math.min(v.end, until), run: true })),
        ..._broken,
    ];
}

// Groups (groupValues'), with the ones holding no value between them and after them, from from (a group's
// start) up to until: their parts empty
export function withEmptyGroups(groups, G, from, until)
{
    const out = [];
    groups.forEach((g, k) => {
        out.push(g);
        const _end = groups[k + 1]?.from ?? until;
        for( let t = Math.max(g.to, from); t < _end; t = G.next(t) ) out.push({ from: t, to: G.next(t), parts: [] });
    });
    return out;
}

// The mean of items — value(item), each weighted by weight(item): how long it lasts, mostly — and
// the lowest and the highest of them (low, high: an item's own, a statistics' min and max) — the one
// rule for every mean the card shows, Home Assistant's —; P: the period of an angle (none: a
// number's) — its mean circular (_circularMean), its lowest and highest the furthest from it by the
// shortest way round, all in the turn of start (else of the first value) → { mean, lo, hi, iLo, iHi:
// the items holding them }; null when there's none
export function meanOf(items, P, value, weight, low = value, high = value, start = undefined)
{
    if( !items.length ) return null;
    const w = items.map(x => Math.max(0, weight(x))), W = w.some(x => x > 0) ? w : w.map(() => 1);
    const mean = P ? _circularMean(items.map(value), W, P, start) : _sum(W.map((x, i) => x * value(items[i]))) / _sum(W);
    const _at = P ? x => mean + wrapDiff(x - mean, P) : x => x;
    const r = { mean, lo: Infinity, hi: -Infinity, iLo: 0, iHi: 0 };
    items.forEach((x, i) => {
        const l = _at(low(x)), h = _at(high(x));
        if( l < r.lo ) { r.lo = l; r.iLo = i; }
        if( h > r.hi ) { r.hi = h; r.iHi = i; }
    });
    return r;
}
const _sum = l => l.reduce((a, b) => a + b, 0);

// What a group gives (parts: groupValues') by func (aggregateFunc; none: avg) → { y, lo, hi: its
// lowest and highest (meanOf) }: avg its mean — an angle's circular, in the turn of its values, its lowest
// and highest around it —; min, max its lowest, highest; median the middle of its
// values; first, last; sum the sum of those recorded in it (not the one in force at its start: the
// group before's already); delta its highest less its lowest; diff its last less its first; rise,
// fall what a meter added in it, going up, or down (its step the other way: a reset, not counted),
// net every step. P: an angle's period. DIFFERENCES: those a group without a value gives 0
export const DIFFERENCES = ['delta', 'diff', 'rise', 'fall', 'net'];
export function groupOf(func, parts, P)
{
    const _y = p => p.v.y, _d = p => p.b - p.a, _low = p => p.v.min, _high = p => p.v.max, _plain = meanOf(parts, 0, _y, _d, _low, _high);
    const { mean, lo, hi } = P && ( !func || func === 'avg' ) ? meanOf(parts, P, _y, _d, _low, _high, _plain.mean) : _plain;
    const _ys = parts.map(p => p.v.y), _last = _ys[_ys.length - 1];
    const _steps = () => parts.filter(p => p.own).map(p => p.v.y - ( p.v.before ?? p.v.y ));
    const _of = {
        min: () => lo, max: () => hi, first: () => _ys[0], last: () => _last, delta: () => hi - lo, diff: () => _last - _ys[0],
        sum: () => { const _own = parts.filter(p => p.own); return _sum(( _own.length ? _own : parts ).map(p => p.v.y)); },
        rise: () => _sum(_steps().filter(d => d > 0)), fall: () => _sum(_steps().filter(d => d < 0)), net: () => _sum(_steps()),
        median: () => { const s = [..._ys].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : ( s[m - 1] + s[m] ) / 2; },
    }[func];
    return { y: _of ? _of() : mean, lo, hi };
}

// A circular value's difference d (an angle's), by the shortest way round, for its period P:
// in [−P/2, P/2)
export function wrapDiff(d, P)
{
    return ( ( d + P / 2 ) % P + P ) % P - P / 2;
}

// A circular value v (an angle) of period P brought into [0, P): 359 for -1; on the turn's edge but
// for a rounding (359.9999999999), 0 — the one rule, the card's and Chart.js' (Chart.hecCircular.wrap)
export function wrap(v, P)
{
    const t = ( v % P + P ) % P;
    return P - t < P * 1e-9 ? 0 : t;
}

// A state x of a circular value of period P as its value (wrap) — as it is when it's in [0, P)
// already, or isn't a number
export function inTurn(x, P)
{
    const v = numberOf(x);
    if( isNaN(v) ) return x;
    const t = wrap(v, P);
    return t === v ? x : t;
}

// The mean of an angle's values ys (period P), weighted by W: Home Assistant's circular mean
// (CLAUDE.md, Shared logic with lowpass_dt 4; Home Assistant's sensor/recorder.py
// _time_weighted_circular_mean, recorder/statistics.py weighted_circular_mean): each value a unit
// vector at its angle, the mean the direction of their sum (atan2), given in the turn of start (else
// of the first value)
function _circularMean(ys, W, P, start)
{
    const _k = 2 * Math.PI / P, _ref = Number.isFinite(start) ? start : ys[0];
    return _ref + wrapDiff(Math.atan2(_sum(ys.map((y, i) => W[i] * Math.sin(y * _k))), _sum(ys.map((y, i) => W[i] * Math.cos(y * _k)))) / _k - _ref, P);
}
