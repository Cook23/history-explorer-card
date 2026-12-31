// Units and numbers: SI prefixes (m, k, M) — which units can share one Y axis, and the
// prefix a graph's axis is shown in — and a value as the card writes it.

import { minOf, maxOf } from "./history-arrays.js";

// The locales a person's numbers are written in — locale: Home Assistant's (hass.locale: its
// number format, its language) → { locales, grouping }: as Home Assistant's frontend writes
// them (numberFormatToLocale: 12 345,6 in French; none: 12345.6, no grouping)
export function numberLocale(locale)
{
    switch( locale?.number_format ) {
        case 'comma_decimal': return { locales: ['en-US', 'en'], grouping: true };
        case 'decimal_comma': return { locales: ['de', 'es', 'it'], grouping: true };
        case 'space_comma':   return { locales: ['fr', 'sv', 'cs'], grouping: true };
        case 'quote_decimal': return { locales: ['de-CH'], grouping: true };
        case 'system':        return { locales: undefined, grouping: true };
        case 'none':          return { locales: ['en-US'], grouping: false };
        default:              return { locales: locale?.language, grouping: true };
    }
}

// (the number formats made, by locales and decimals: made once each)
const _numberFormats = new Map();

// Number x written as the user reads numbers (nl: numberLocale — none: the browser's), with
// `decimals` decimals at most (fixed: exactly that many)
export function localNumber(x, nl, decimals, fixed = false)
{
    return isFinite(x) ? _numberFormat(nl, decimals, fixed).format(x) : String(x);
}

// What separates the thousands of a number written so ('' : nothing)
export const groupSeparator = nl => _numberFormat(nl, 0, true).formatToParts(1234567).find(p => p.type === 'group')?.value ?? '';

function _numberFormat(nl, decimals, fixed)
{
    const _key = JSON.stringify([nl?.locales, nl?.grouping, decimals, fixed]);
    let f = _numberFormats.get(_key);
    if( !f ) {
        const o = { maximumFractionDigits: decimals, minimumFractionDigits: fixed ? decimals : 0, useGrouping: nl?.grouping !== false };
        try { f = new Intl.NumberFormat(nl?.locales, o); } catch { f = new Intl.NumberFormat(undefined, o); }
        _numberFormats.set(_key, f);
    }
    return f;
}

// A number's text with its unit after it, a space between — none: the text alone
export const withUnit = (text, unit) => unit ? text + ' ' + unit : text;

// A number as the card writes it when nothing is known of the values it usually takes (the
// entity selector), or a curve's rounding is set: with exactly `rounding` decimals (20.0);
// rounding not set, with at most 2 (20) — as the user reads numbers (nl: localNumber)
export function formatNumber(v, rounding, nl)
{
    return rounding !== undefined ? localNumber(Number(v), nl, rounding, true) : localNumber(Number(v), nl, 2);
}

// The state of an entity Home Assistant doesn't record while no page listened to it (card-history.js
// _takeLiveStates): nothing known, its curve broken there whatever its options (history-stats.js heldValues)
export const STATE_NOT_HEARD = '\u0000not heard';

// Whether a state tells nothing of its entity: unavailable, unknown (Home Assistant's), empty, none,
// not heard
export const isMissingState = s => s === STATE_NOT_HEARD || s === undefined || s === null || s === '' || s === 'unavailable' || s === 'unknown';

// A state as a number — the one way to read one: a text that isn't one (unavailable, '' or none), NaN
export const numberOf = s => typeof s === 'number' ? s : typeof s === 'boolean' || typeof s === 'string' && s.trim() !== '' ? Number(s) : NaN;

// Whether a state is one
export const isNumber = s => Number.isFinite(numberOf(s));

// The unit of an entity's state (state: Home Assistant's, or an attribute's made as one):
// its unit_of_measurement — "unknown", in any case, none: no unit is named so (an
// integration's way of giving none)
export function unitOfState(state)
{
    const u = state?.attributes?.unit_of_measurement;
    return typeof u === 'string' && u.trim().toLowerCase() === 'unknown' ? undefined : u;
}

// --------------------------------------------------------------------------------------
// SI prefix helpers
// --------------------------------------------------------------------------------------

const SI_PREFIXES = { 'm': 1e-3, '': 1, 'k': 1e3, 'M': 1e6 };

// --------------------------------------------------------------------------------------
// A value written for a person (humanValues): its unit given the prefix that keeps its number
// at most HUMAN_MAX — set by the user: 9999.99 read at a glance, no digits to count —, its
// number with that many significant digits (MEASURE_DIGITS; a total's, TOTAL_DIGITS: a
// meter's hundredths kept)
// --------------------------------------------------------------------------------------

// The units given a multiple, each with its name by prefix (SI_PREFIXES): the SI ones the card meets,
// the prefix before the unit; those with a few multiples only — 1000 ppm are 1 ‰; never MBTU/h, a
// thousand for some, a million for others. An imperial or unknown unit as it is; a prefix not a step
// of 1000 (hPa) as it is
const UNIT_MULTIPLES = {
    ...Object.fromEntries(['W', 'Wh', 'VA', 'VAh', 'var', 'varh', 'V', 'A', 'Hz', 'J', 'g', 'm', 'L', 'Pa', 'B', 'lx']
        .map(base => [base, Object.fromEntries(Object.keys(SI_PREFIXES).map(p => [p, p + base]))])),
    ppm: { '': 'ppm', 'k': '‰' },
    'BTU/h': { '': 'BTU/h', 'k': 'kBTU/h' },
};
const HUMAN_MAX = 9999.99;
export const MEASURE_DIGITS = 4, TOTAL_DIGITS = 7;
// (the prefixes, the smallest first)
const _PREFIX_ORDER = Object.keys(SI_PREFIXES).sort((a, b) => SI_PREFIXES[a] - SI_PREFIXES[b]);

// Every name of UNIT_MULTIPLES → { base, prefix, factor }
const _UNITS = new Map(Object.entries(UNIT_MULTIPLES).flatMap(([base, names]) => Object.entries(names).map(([prefix, name]) => [name, { base, prefix, factor: SI_PREFIXES[prefix] }])));

// Unit as an SI unit and its prefix → { base, prefix, factor }, null when it isn't one
// (UNIT_MULTIPLES — 'min' isn't m + 'in', nor 'mph' m + 'ph')
export const siUnitOf = unit => _UNITS.get(unit) ?? null;

// The unit unit's values are in once multiplied by factor (a curve's siConversionFactor): its
// base with the prefix it gives (W × 1000: mW) → { unit, factor: from the base to it }; none (not
// an SI unit, or a factor no prefix gives): null
function unitOfFactor(unit, factor)
{
    const si = siUnitOf(unit), _to = si && factor ? si.factor / factor : NaN;
    const p = _PREFIX_ORDER.find(q => Math.abs(SI_PREFIXES[q] / _to - 1) < 1e-9 && UNIT_MULTIPLES[si.base][q]);
    return p === undefined ? null : { unit: UNIT_MULTIPLES[si.base][p], factor: SI_PREFIXES[p] };
}

// The unit a curve's values are in on its Y axis when its siConversionFactor imposes one (factor):
// its unit converted by it (unitOfFactor); a factor no SI prefix gives: its unit and the factor
// ('W ×3.6') — a unit of its own, never shared
export function imposedUnit(unit, factor)
{
    return unitOfFactor(unit, factor)?.unit ?? `${unit ?? ''} ×${factor}`.trim();
}

// The most decimals a value written for a person has (significant): near 0, 0.0004 W is 0 W
const MAX_DECIMALS = 3;
// The prefixes a value is written with, the smallest first — set by the user: the SI unit and
// its multiples (W, kW, MW), a submultiple only when Home Assistant gives the value in it
// (natives: the prefixes of the units it gives — mm, a rain's; never mWh, 0.3 W rather than
// 300 mW)
const _shownPrefixes = (natives, base) => _PREFIX_ORDER.filter(p => ( SI_PREFIXES[p] >= 1 || natives.includes(p) ) && UNIT_MULTIPLES[base][p]);

// The prefix a value usually as large as usual (absolute, in its SI base, base) is written with: the
// smallest shown (_shownPrefixes of natives) keeping it at most HUMAN_MAX, else the largest
const _humanPrefix = (usual, natives, base) => {
    const _ps = _shownPrefixes(natives, base);
    return _ps.find(p => Math.abs(usual) / SI_PREFIXES[p] <= HUMAN_MAX) ?? _ps[_ps.length - 1];
};

// Number x with digits significant digits, as a person reads it (nl: localNumber — 12 345,6
// in French): no exponent, no trailing zeros (20, not 20.00), MAX_DECIMALS decimals at most;
// past digits figures, the whole number
export function significant(x, digits, nl)
{
    if( !isFinite(x) ) return String(x);
    return localNumber(Math.abs(x) >= 10 ** digits ? Math.round(x) : Number(Number(x).toPrecision(digits)), nl, MAX_DECIMALS);
}

// Values vs, in unit, written for a person, in one unit — usual: the largest value (absolute,
// in unit) the curve usually takes (card-history.js knownRange: all the card knows of it; none
// known: undefined) → { texts, unit, prefix }: an SI unit given the smallest prefix
// (_shownPrefixes) keeping usual at most HUMAN_MAX (usually 1.234 kW: 1234 W; 12345 W: 12.35
// kW) — one prefix for all of the curve's values, wherever shown: none jumping from one value
// to the next —; usual unknown, or another unit: as it is (prefix null); each number with
// digits significant digits, as the user reads numbers (nl: localNumber)
export function humanValues(vs, unit, digits, usual, nl)
{
    const si = siUnitOf(unit);
    if( !si || !isFinite(usual) ) return { texts: vs.map(x => significant(x, digits, nl)), unit, prefix: null };
    const p = _humanPrefix(usual * si.factor, [si.prefix], si.base);
    return { texts: vs.map(x => significant(x * si.factor / SI_PREFIXES[p], digits, nl)), unit: UNIT_MULTIPLES[si.base][p], prefix: p };
}

// Whether two curves can share one Y axis — each { unit: the one its values are in, imposed:
// whether its siConversionFactor imposes it (imposedUnit) } — set by the user: never two multiples
// of one SI unit on one axis (mW and kW imposed: two axes); a curve whose unit isn't imposed
// takes the axis' unit (areSICompatible: W and kW, its values converted)
function axisCompatible(a, b)
{
    return a.imposed && b.imposed ? a.unit === b.unit : areSICompatible(a.unit, b.unit);
}

// Whether two units can share one Y axis: the same, or the same SI unit with another prefix
// (siUnitOf: W and kW — not min and in)
export function areSICompatible(unitA, unitB)
{
    if( unitA === unitB ) return true;
    const a = siUnitOf(unitA), b = siUnitOf(unitB);
    return !!a && !!b && a.base === b.base;
}

// The automatic Y axes' rule (yAxis: auto) — set by the user: a curve goes on the second axis
// only when it would be shown there at least AXIS_SPLIT times higher than on the axis it shares
// — measured on the graduations the axes would take, the same mechanism as the scale's
// (card-charts.js _axisGain): a curve that is shown no higher (a flat one, one the second axis
// wouldn't enlarge) never goes —; back on the first once that gain falls under AXIS_JOIN
// (the hysteresis — no curve going from one axis to the other at each window)
const AXIS_SPLIT = 10, AXIS_JOIN = 3;

// The Y axis of each of a graph's curves — curves, in order: { unit, imposed (axisCompatible), lo,
// hi: its least and its most usually (all the card knows of it), in its unit's SI base (none known:
// undefined), side: the one it was on, if any, own: its own (the YAML's, the menu's: kept as it
// is), mode: its automatic one
// (Y_AXIS_AUTO) }; gainOf(i, main): how many times higher curve i would be shown on the second
// axis than on the axis it would share with curve main (none given: the sides decided kept)
// → each one's side, 'left' or 'right' — a curve with its own side on it, the others as if it
// had none. A second axis only when it's decided (set by the user — the one thing the
// automatic modes change): several groups of units, for a curve in auto-unit or auto; a curve
// shown AXIS_SPLIT times higher on its own axis (AXIS_JOIN once the axes are two: the
// hysteresis), for one in auto-scale or auto; two multiples of one SI unit, always (they never
// share an axis); else every curve on the left. Decided, the curves shared by one rule,
// whatever the mode:
// - one group of compatible units (axisCompatible): the curve of the largest amplitude on
//   the left; each other one on the right when gainOf gives AXIS_SPLIT at least — on the
//   right before: AXIS_JOIN at least;
// - two groups: one per axis, the first on the left;
// - more: the groups split in two by their amplitude — at the largest ratio between two
//   groups next in amplitude —, the small ones on one axis, the large ones on the other, the
//   axis with more curves on the left (as many: the first curve's); a group with a side
//   decided keeps it, a new group goes on the side whose amplitudes are nearest its own; two
//   groups of one SI unit (two multiples imposed: axisCompatible) never on one side — set by
//   the user —, the second one on the other side (more than two: never in one graph — see
//   axesFit)
export function yAxisSides(curves, gainOf = null)
{
    const _side = new Map();
    const _amp = idx => { const l = idx.filter(i => isFinite(curves[i].lo) && isFinite(curves[i].hi));
                          return l.length ? maxOf(l.map(i => curves[i].hi)) - minOf(l.map(i => curves[i].lo)) : undefined; };
    const _groups = unitGroups(curves);
    if( !_secondAxis(curves, _groups, gainOf, _amp) ) return curves.map(c => c.own ?? 'left');
    if( _groups.length === 1 ) {
        const _main = _largest(_groups[0], _amp);
        for( const i of _groups[0] ) {
            // (the largest on the left; an amplitude not known yet: the side it was on)
            if( i === _main ) _side.set(i, 'left');
            else if( _main === undefined || _amp([i]) === undefined || !gainOf ) _side.set(i, curves[i].side ?? 'left');
            else _side.set(i, gainOf(i, _main) >= ( curves[i].side === 'right' ? AXIS_JOIN : AXIS_SPLIT ) ? 'right' : 'left');
        }
    } else if( _groups.length === 2 ) {
        _groups.forEach((g, k) => g.forEach(i => _side.set(i, k ? 'right' : 'left')));
    } else if( _groups.length > 2 ) {
        const _g = _groups.map(idx => ({ idx, amplitude: _amp(idx) ?? 0, side: idx.map(i => curves[i].side).find(s => s) }));
        const _size = g => Math.log10(Math.max(g.amplitude, 1e-9));
        // (no amplitude known yet, no side decided: all on the left meanwhile)
        if( !_g.some(g => g.side) && _g.every(g => _amp(g.idx) === undefined) ) _g.forEach(g => { g.side = 'left'; });
        else if( !_g.some(g => g.side) ) {
            const _sorted = [..._g].sort((a, b) => a.amplitude - b.amplitude);
            let _cut = 1;
            for( let k = 2; k < _sorted.length; k++ ) if( _size(_sorted[k]) - _size(_sorted[k - 1]) > _size(_sorted[_cut]) - _size(_sorted[_cut - 1]) ) _cut = k;
            const _small = _sorted.slice(0, _cut), _large = _sorted.slice(_cut), _n = s => s.reduce((a, g) => a + g.idx.length, 0);
            const _left = _n(_small) !== _n(_large) ? ( _n(_small) > _n(_large) ? _small : _large ) : ( _small.some(g => g.idx.includes(0)) ? _small : _large );
            for( const g of _g ) g.side = _left.includes(g) ? 'left' : 'right';
        } else {
            // (a new group: the side whose groups' amplitudes, on average, are nearest its own)
            const _mean = side => { const l = _g.filter(g => g.side === side).map(_size); return l.length ? l.reduce((a, x) => a + x, 0) / l.length : NaN; };
            const _l = _mean('left'), _r = _mean('right');
            for( const g of _g ) if( !g.side ) g.side = isNaN(_r) || Math.abs(_size(g) - _l) <= Math.abs(_size(g) - _r) ? 'left' : 'right';
        }
        // (two multiples of one SI unit never on one side: the second on the other)
        const _base = g => siUnitOf(curves[g.idx[0]].unit)?.base;
        _g.forEach((g, k) => { if( _base(g) && _g.slice(0, k).some(h => _base(h) === _base(g) && h.side === g.side) ) g.side = g.side === 'left' ? 'right' : 'left'; });
        for( const g of _g ) g.idx.forEach(i => _side.set(i, g.side));
    }
    return curves.map((c, i) => c.own ?? _side.get(i));
}

// The one of the curves idx (indices) of the largest amplitude (amp, as yAxisSides'), the first of
// them; undefined when none is known
const _largest = (idx, amp) => idx.filter(i => amp([i]) !== undefined).reduce((m, i) => m === undefined || amp([i]) > amp([m]) ? i : m, undefined);

// Whether curves (yAxisSides) need a second Y axis — groups: their groups of units
// (unitGroups), amp(indices): their amplitude: several groups of units for a curve in auto-unit
// or auto; a curve, in auto-scale or auto, gainOf it AXIS_SPLIT at least against the curve of
// the largest amplitude (AXIS_JOIN when a curve is on the right already) — no gainOf (the
// values not measured yet): as decided last, a curve on the right; two multiples of one SI
// unit, always
function _secondAxis(curves, groups, gainOf, amp)
{
    const _free = curves.map((c, i) => c.own ? -1 : i).filter(i => i >= 0);
    const _bases = groups.map(g => siUnitOf(curves[g[0]].unit)?.base).filter(Boolean);
    if( new Set(_bases).size < _bases.length ) return true;
    if( groups.length > 1 && _free.some(i => curves[i].mode !== 'auto-scale') ) return true;
    const _join = curves.some(c => c.side === 'right');
    if( !gainOf ) return _join;
    const _main = _largest(curves.map((_, i) => i), amp);
    return _main !== undefined && _free.some(i => i !== _main && curves[i].mode !== 'auto-unit' && amp([i]) !== undefined
                                                 && gainOf(i, _main) >= ( _join ? AXIS_JOIN : AXIS_SPLIT ));
}

// Curves ({ unit, imposed }), in order, by group of curves that can share one Y axis
// (axisCompatible: each with every one of its group): each group, the indices of its curves, in
// the order the groups first appear
function unitGroups(curves)
{
    const _groups = [];
    curves.forEach((c, i) => {
        const g = _groups.find(g => g.every(j => axisCompatible(curves[j], c)));
        if( g ) g.push(i); else _groups.push([i]);
    });
    return _groups;
}

// Whether curves ({ unit, imposed }) fit in one graph — set by the user: never two multiples of
// one SI unit on one axis, so at most two in a graph, one an axis (more: the graph split)
export function axesFit(curves)
{
    const _bases = unitGroups(curves).map(g => siUnitOf(curves[g[0]].unit)?.base).filter(Boolean);
    return _bases.every(b => _bases.filter(x => x === b).length <= 2);
}

// The units of a Y axis' curves, as its label shows them: each once, separated by " / " —
// none: ''
export function unitsLabel(units)
{
    return [...new Set(units.filter(u => u !== undefined && u !== null && u !== ''))].join(' / ');
}

// The unit a Y axis shows its curves in — units: theirs, as Home Assistant gives them (one SI
// base: siUnitOf), usual: the largest value (absolute, in their base) they usually take —: as
// their values are written (humanValues: the smallest prefix keeping it at most HUMAN_MAX, a
// submultiple only when one of them is in it) → { unit, prefix, factor: from the base to it }
export function axisUnit(units, usual)
{
    const _si = units.map(siUnitOf), p = _humanPrefix(isFinite(usual) ? usual : 0, _si.map(s => s.prefix), _si[0].base);
    return { unit: UNIT_MULTIPLES[_si[0].base][p], prefix: p, factor: SI_PREFIXES[p] };
}
