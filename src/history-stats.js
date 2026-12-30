// The one path from a series' rows to what is shown of them, whatever draws it — a curve, bars, arrows,
// the values over a graph —, so that they never differ, from each other or from Home Assistant's
// statistics: the rows (internal values: card-history.js internalRows) → the values, how long each
// lasts (heldValues) → their groups of time (groupValues) → what each group gives (groupOf, meanOf)

import { isNumber, numberOf } from "./history-units.js";
import { msOf, timeOf } from "./history-series.js";
import { maxOf } from "./history-arrays.js";

// What a state is as a number, undefined when it isn't one (heldValues' read)
const _number = s => isNumber(s) ? numberOf(s) : undefined;

// The values of a series' rows (in time order, internal values) and how long each lasts — the one
// rule, for all that is worked out from them —: a value lasts until the next one, the last one until
// `until` (ms), a period of statistics until its own end; none past a gap — a row without a value for
// which isGap(its state), or a time not loaded yet (rows.notLoaded); over any other, the value before
// it goes on. read: a state's value, undefined for none — a number by default; a timeline's, its
// state as it is → { values: [{ t, end, y, min, max (statistics': theirs, else y), before (the value
// before it), stat, period (statistics': its length), held (see card-history.js heldRuns), carried
// (see cachedHistory), live (given by Home Assistant as it changed, not read back from its history: see
// card-history.js addLiveState), undated (in force from t on, given earlier: Home Assistant doesn't say
// when — BRANCH.md, Workarounds), open (the last value, still in force) }], gaps: their times, each
// after a value }
export function heldValues(rows, until, isGap = () => false, read = _number)
{
    const values = [], gaps = [];
    for( const r of rows ) {
        const t = timeOf(r), y = read(r.state), st = r.statistics, last = values[values.length - 1];
        if( y === undefined ) {
            if( last && !( gaps[gaps.length - 1] > last.t ) && isGap(r.state) ) gaps.push(t);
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

// Value v (heldValues') as a curve's point, at its own time — drawing only (hecVirtual) when that one
// isn't known
export const pointOf = v => ( { x: v.t, y: v.y, ...sourceOf([{ v, own: true }]), hecVirtual: v.undated } );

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
