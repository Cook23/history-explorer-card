// --------------------------------------------------------------------------------------
// The time zones. Every time in the card is UTC (ms), Home Assistant's; it is turned into a
// day or an hour of a time zone in two places only, both here:
//
// - what is shown — the X axis, the tooltips, the calendar, midnight, the bars of a day, an
//   export's times —, by moment.js: the time zone Home Assistant's own pages show their times
//   in (shownTimeZone), given to it once (showTimesIn);
// - Home Assistant's daily, weekly and monthly statistics, by its calendar (haCalendar): its
//   own time zone, whatever is shown.
// Data only: no DOM.
// --------------------------------------------------------------------------------------

import "../deps/moment.js";
import { entryOf } from "./history-arrays.js";
import { DAY_MS } from "./history-series.js";

const moment = window.HXLocal_moment;

// A time zone (tz: its name; none, or one the browser doesn't know: this device's) → { parts(t):
// what its clock and calendar say at t — year, month, day, hour, minute, second —, offset(t): how far
// it is from UTC then (ms; asked many times over — an axis' labels —: worked out once by quarter of
// an hour, where any zone changes), at(u): the time its clock says what UTC's says at u — said
// twice, the clocks going back: the first; never said, going forward: as long after the change } (ms)
const QUARTER_MS = 900e3, KNOWN_MAX = 10000;
const ZONES = new Map();
const _zone = tz => entryOf(ZONES, tz, () => {
    let fmt;
    const _o = { hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' };
    try { fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, ..._o }); }
    catch( e ) { fmt = new Intl.DateTimeFormat('en-US', _o); }
    const parts = t => { const o = {}; for( const p of fmt.formatToParts(new Date(t)) ) o[p.type] = Number(p.value); return o; };
    const _known = new Map();
    const offset = t => {
        const q = Math.floor(t / QUARTER_MS) * QUARTER_MS;
        if( _known.size > KNOWN_MAX ) _known.clear();
        return entryOf(_known, q, () => { const p = parts(q); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - q; });
    };
    const at = u => {
        const before = offset(u - DAY_MS), after = offset(u + DAY_MS);
        return offset(u - before) !== before && offset(u - after) === after ? u - after : u - before;
    };
    return { parts, offset, at };
});

// Home Assistant's calendar — its time zone (tz: hass.config.time_zone; none: this device's) —:
// its daily, weekly (from Monday) and monthly statistics are its days, weeks and months
// there → { start(t, unit): the start of the one holding t, add(t, n, unit): n of them after
// the one starting at t } (ms; unit 'day', 'week' or 'month')
const CALENDARS = new Map();
export const haCalendar = tz => entryOf(CALENDARS, tz, () => {
    const { parts, at } = _zone(tz), _midnight = (y, m, d) => at(Date.UTC(y, m, d));
    const _day = p => new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
    return {
        start(t, unit) {
            const p = parts(t);
            if( unit === 'month' ) return _midnight(p.year, p.month - 1, 1);
            return _midnight(p.year, p.month - 1, p.day - ( unit === 'week' ? ( _day(p) + 6 ) % 7 : 0 ));
        },
        add(t, n, unit) {
            const p = parts(t);
            return unit === 'month' ? _midnight(p.year, p.month - 1 + n, 1) : _midnight(p.year, p.month - 1, p.day + n * ( unit === 'week' ? 7 : 1 ));
        },
    };
});

// The time zone times are shown in, as on every page of Home Assistant (its frontend's
// resolve-time-zone.ts): the user's profile, *Time zone* — its server's, or this device's (by
// default) → its name, null: this device's (the server's too when it's the same)
export function shownTimeZone(hass)
{
    const tz = hass?.locale?.time_zone === 'server' ? hass.config?.time_zone : null;
    return tz && tz !== Intl.DateTimeFormat().resolvedOptions().timeZone ? tz : null;
}

// Every time shown from now on in time zone tz (shownTimeZone) — by moment.js's own hook, called at
// each moment made or changed, as moment-timezone does: its offset the zone's then. A text or a date's
// numbers without a time zone (a day picked in the calendar): read as the zone's
export function showTimesIn(tz)
{
    if( !moment.momentProperties.includes('_zoned') ) moment.momentProperties.push('_zoned', '_a');
    if( !tz ) { moment.updateOffset = () => {}; return; }
    const { offset, at } = _zone(tz);
    moment.updateOffset = (m, keepTime) => {
        if( !m.isValid() || !m._zoned && m._isUTC ) return;
        // (its clock's time kept — a day added, midnight —, or read; else the time itself)
        const _read = !m._zoned && m._a && m._tzm === undefined && !/^x$/i.test(m._f), _was = ( m._offset ?? 0 ) * 60e3;
        const u = _read ? Date.UTC(...m._a) : m._d.getTime(), _same = u - _was;
        const t = _read || m._zoned && keepTime && offset(_same) !== _was ? at(u) : _same, o = offset(t);
        Object.assign(m, { _d: new Date(t + o), _offset: o / 60e3, _isUTC: true, _zoned: true });
    };
}
