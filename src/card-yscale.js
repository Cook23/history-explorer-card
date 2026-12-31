// --------------------------------------------------------------------------------------
// The automatic Y axis: what is shown first, a steady scale second — an automatic gain, as
// in audio, with a look ahead
//
// 1. Its envelope: the values shown, and what is around the window within a zone on each side
//    (zoneOf): each hour there goes beyond the values shown by its mean and by its real min or
//    max, as the curve draws them (drawnHour) — (1 - share) × the one + share × the other —,
//    the furthest one kept, each way. The
//    nearer the hour, the more it counts (its weight: 1 at the window's edge, 0 at the zone's
//    end) and the more its real min and max do (share: 1 at the edge, steady at the zone's end)
//    — a peak about to show already counts whole, so that nothing jumps as it comes in; far
//    away, a short one counts little, one that lasts much. No threshold (set by the user; why,
//    and the two numbers to tune: README_Full.md, What counts around the window).
// 2. Attack: the axis grows at once to hold the envelope — what is shown never goes out of
//    it, a value coming makes it grow step by step before it shows; at rest (a zoom, another
//    window), narrowed on its other side too where it would be filled too little.
// 3. Release: the bounds are kept while the envelope fills at least 1 - steady of their
//    height; else, while a gesture moves the window, they narrow one step at a time (about
//    half as high: 10 → 5 → 2 → 1), a step at most each RELEASE window the window's edges
//    travelled; at rest, at once to the envelope.
// 4. Only values: the bounds are the lowest and highest values the axis must show — never
//    rounded here. The ticks — round bounds and their step — are Chart.js' alone, made from
//    them for the axis' height (its own rule; ystepSize, a step it is given).
// steady, from 0 to 1: 0, the axis follows what is shown, at every frame, nothing around counted;
// 1, the axis only grows, held by the real min and max of the widest zone.
// Pure: it is given the values shown (shownRange) and the hours around them (hourly).
// --------------------------------------------------------------------------------------

import { HOUR_MS, DAY_MS, PERIOD_MS } from "./history-series.js";
import { groupValues, meanOf } from "./history-stats.js";
import { maxOf } from "./history-arrays.js";

// (the time the zone holds beside the window's own width: a house's usual cycles, its days —;
// how far the window's edges travel, in windows, between two release steps)
const CYCLES_MS = 3 * DAY_MS, RELEASE = 0.5;

// The zone on each side of a window r ms long, at steady: none at 0, twice the window and
// CYCLES_MS at 1, a month at most (what the cache keeps loaded around the window)
export const zoneOf = (r, steady) => Math.min(2 * steady * ( r + CYCLES_MS ), PERIOD_MS.month);

// The values' range as the axis must show it: a single value 2 high (Chart.js: 1 on each side), but
// never across 0 (a rain at 0 shown from 0, not from -1)
function highEnough(r, zero)
{
    // (a span lost in the values' rounding — 0.03 and 0.03000000000000001 —: a single value)
    if( r.hi - r.lo > Math.max(Math.abs(r.lo), Math.abs(r.hi)) * 1e-9 ) return r;
    if( zero && r.lo >= 0 && r.lo < 1 ) return { lo: 0, hi: 2 };
    if( zero && r.hi <= 0 && r.hi > -1 ) return { lo: -2, hi: 0 };
    return { lo: r.lo - 1, hi: r.hi + 1 };
}

// A value as an axis counts it: itself, or on a logarithmic axis (log) its decade — NaN for one
// a logarithmic axis can't show (0 or less)
export function axisValue(y, log)
{
    return log ? ( y > 0 ? Math.log10(y) : NaN ) : y;
}

// Whether the axis holds the range v
function inside(axis, v)
{
    const eps = ( axis.max - axis.min ) * 1e-9;
    return v.lo >= axis.min - eps && v.hi <= axis.max + eps;
}

// The envelope of the window [t0, t1] (see 1): the values shown (view), widened by what the hours
// around (hourly's) go beyond them
function envelope(view, around, t0, t1, steady)
{
    const L = zoneOf(t1 - t0, steady);
    let up = 0, down = 0;
    for( const p of around ) {
        const w = 1 - Math.max(0, t0 - p.to, p.from - t1) / L, share = steady + ( 1 - steady ) * w;
        // (an hour wholly shown: the view's already)
        if( !( w > 0 ) || ( p.from >= t0 && p.to <= t1 ) ) continue;
        const _beyond = (mean, real) => w * ( ( 1 - share ) * Math.max(0, mean) + share * Math.max(0, real) );
        up = Math.max(up, _beyond(p.mean - view.hi, p.hi - view.hi));
        down = Math.max(down, _beyond(view.lo - p.mean, view.lo - p.lo));
    }
    return { lo: view.lo - down, hi: view.hi + up };
}

// (a step down from a height: the round one below it — 10 → 5 → 2 → 1)
function stepDown(h)
{
    const e = Math.floor(Math.log10(h)), f = h / Math.pow(10, e);
    return ( f > 5 + 1e-9 ? 5 : f > 2 + 1e-9 ? 2 : f > 1 + 1e-9 ? 1 : 0.5 ) * Math.pow(10, e);
}

// The bounds for the window [t0, t1] — view: the values shown, { lo, hi }, null for none; around:
// the hours around them (hourly); prev: the ones given last, and the window they were chosen
// for; moving: a gesture going on —, see above: { min, max, t0, t1 }, values. zero:
// bounds never taken across 0 by a widening (false: a logarithmic axis, its values in decades)
export function chooseYAxis(prev, view, around, t0, t1, { steady, moving = false, zero = true })
{
    if( !view ) return prev ?? null;
    const r = t1 - t0, env = highEnough(envelope(view, around, t0, t1, steady), zero);
    const _at = (min, max) => ({ min, max, t0, t1 }), fit = _at(env.lo, env.hi);
    // (steady 0: what is shown, at every frame)
    if( !prev || steady <= 0 ) return fit;
    // (attack: grown at once, on the side it lacks — at rest, to the envelope where what they
    // would hold fills them too little: the other side narrowed too, as a release would)
    if( !inside(prev, env) ) {
        const lo = Math.min(prev.min, env.lo), hi = Math.max(prev.max, env.hi);
        return !moving && env.hi - env.lo < ( 1 - steady ) * ( hi - lo ) * ( 1 - 1e-9 ) ? fit : _at(lo, hi);
    }
    const h = prev.max - prev.min;
    if( env.hi - env.lo >= ( 1 - steady ) * h * ( 1 - 1e-9 ) ) return prev;
    // (release: at rest, at once; while moving, a step each RELEASE window travelled)
    if( !moving ) return fit;
    if( Math.abs(t0 - ( prev.t0 ?? -Infinity )) + Math.abs(t1 - ( prev.t1 ?? -Infinity )) < RELEASE * r ) return prev;
    const H = stepDown(h);
    if( H <= fit.max - fit.min ) return fit;
    // (as high as the step down: on the side it keeps — the other fixed bound, 0 for a rain —,
    // else around the envelope)
    let lo = prev.min === fit.min ? prev.min : prev.max === fit.max ? prev.max - H
           : Math.max(env.hi - H, Math.min(env.lo, ( env.lo + env.hi - H ) / 2));
    if( zero && env.lo >= 0 ) lo = Math.max(0, lo);
    const a = _at(lo, lo + H);
    return inside(a, env) && a.max - a.min < h ? a : fit;
}

// The values shown in the window [t0, t1] — curves: for each, its entries { x, lo, hi } —, with each
// curve's nearest one on each side (the segments crossing the window's edges) → { lo, hi }, null
// for none
export function shownRange(curves, t0, t1)
{
    let lo = Infinity, hi = -Infinity;
    for( const entries of curves ) {
        let from = -Infinity, to = Infinity;
        for( const { x } of entries ) { if( x < t0 && x > from ) from = x; if( x > t1 && x < to ) to = x; }
        for( const e of entries ) if( e.x >= from && e.x <= to ) { lo = Math.min(lo, e.lo); hi = Math.max(hi, e.hi); }
    }
    return lo <= hi ? { lo, hi } : null;
}

// The hours of values (history-stats.js heldValues'), up to until — as Home Assistant's hourly
// statistics: the mean weighted by how long each value lasts, the real min and max; a period of
// statistics longer than an hour, as it is —, what the axis looks at around the window:
// [{ from, to, mean, lo, hi }]
export function hourly(values, until)
{
    const _hour = { start: t => Math.floor(t / HOUR_MS) * HOUR_MS, next: t => t + HOUR_MS };
    const _or = (y, p) => isNaN(y) ? p.v.y : y;
    return groupValues(values, _hour, -Infinity, until).map(g => g.parts.filter(p => !p.silence)).filter(l => l.length).map(parts => {
        const { mean, lo, hi } = meanOf(parts, 0, p => p.v.y, p => p.b - p.a, p => _or(p.v.min, p), p => _or(p.v.max, p));
        return { from: parts[0].a, to: maxOf(parts.map(p => p.b)), mean, lo, hi };
    });
}

// How the points of a curve shown (_lineSamples') draw its values: { means: the part of them that are
// the mean of several — the others, a value as recorded —, width: how long the values of those last,
// sides: the ones its min/max band draws ({ min, max }), as given, null while it draws none }
export function drawnAs(points, sides)
{
    const _own = points.filter(p => !p.hecVirtual && p.y !== null), _means = _own.filter(p => p.columnMin !== undefined);
    return { means: _own.length ? _means.length / _own.length : 0, sides: _means.some(p => p.yMax !== undefined) ? sides : null,
             width: _means.reduce((s, p) => s + p.columnTo - p.columnFrom, 0) / ( _means.length || 1 ) };
}

// An hour (hourly's) as the curve shown would draw it (drawnAs) — set by the user: the axis is worked
// out from what is shown —: its real min and max on the sides its band draws; on the others, as much as
// values are drawn as recorded, else as far as a mean goes — the furthest the hour's mean lets one go,
// the rest of the hour at its other end: the real one for a short mean, the hour's for one as long
export function drawnHour(h, { means, width, sides })
{
    if( !means || !width ) return h;
    const n = Math.max(1, ( h.to - h.from ) / width), _of = (real, mean) => real + means * ( mean - real );
    return { ...h, lo: sides?.min ? h.lo : _of(h.lo, Math.max(h.lo, h.hi - ( h.hi - h.mean ) * n)),
                   hi: sides?.max ? h.hi : _of(h.hi, Math.min(h.hi, h.lo + ( h.mean - h.lo ) * n)) };
}
