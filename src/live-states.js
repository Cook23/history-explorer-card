// --------------------------------------------------------------------------------------
// The states of the entities Home Assistant doesn't record, listened to for the whole page —
// one listener, whatever page of Home Assistant is shown, a card on it or not: its
// recorder keeps nothing of them, so a card's curves of them have only what was heard here.
//
// - Asked: the cards' entities not recorded (card-storage.js unrecordedEntities), those only —
//   one subscription of Home Assistant's connection, which sends their changes alone and asks
//   it again by itself once the connection is back.
// - Kept on this device too (card-storage.js keptStates), read back when the page is loaded
//   again: STATES_KEPT by entity, STATES_KEPT_MS old at most.
// - Read by each card for its curves (card-history.js _takeLiveStates).
// Data only: no DOM.
// --------------------------------------------------------------------------------------

import { keptStates, keepState, dropStates } from "./card-storage.js";
import { DAY_MS } from "./history-series.js";
import { inTime, TRY_AGAIN_MS } from "./ha-requests.js";
import { entryOf } from "./history-arrays.js";

// The states kept by entity, the oldest let go: how many — a sensor speaking every 10 s, more than
// a day —, and how old — as Home Assistant's recorder by default (purge_keep_days)
const STATES_KEPT = 10000, STATES_KEPT_MS = 10 * DAY_MS;

// By entity: its states, as Home Assistant's states, in the order heard
const STATES = new Map();
// (the entities listened to, and what stops it; those kept on this device read back, once)
let listened = '', stop = null, read = null;

const _iso = s => new Date(s * 1000).toISOString();

// State st of its entity the last of its list, unless it's no later than the one there (said again:
// the connection back, the page loaded again) → whether it is
function _add(st)
{
    const l = entryOf(STATES, st.entity_id);
    if( l.length && l[l.length - 1].last_updated >= st.last_updated ) return false;
    l.push(st);
    return true;
}

// Those of list l too many or too old at time now (Home Assistant's: a state's) let go, here and on
// this device — never the one in force at the start of the time kept
function _letGo(l, now)
{
    const _from = _iso(( Date.parse(now) - STATES_KEPT_MS ) / 1000), n = l.findIndex(x => x.last_updated >= _from);
    const k = Math.max(l.length - STATES_KEPT, ( n < 0 ? l.length : n ) - 1);
    if( k > 0 ) dropStates(l.splice(0, k));
}

// State st heard: kept, here and on this device
function _heard(st)
{
    if( !_add(st) ) return;
    keepState(st);
    _letGo(STATES.get(st.entity_id), st.last_updated);
}

// Home Assistant's message (subscribe_entities, its compressed form): a, the states as they are
// at first; c, what changed of one — s its state, a its attributes, lc, lu when (s): lc alone,
// both —, '-' the attributes gone. The first ones: others may have been missed since the last one heard
// (heardUntil: its time) — the page closed, the device asleep
function _message({ a, c })
{
    for( const [id, x] of Object.entries(a ?? {}) )
        _heard({ entity_id: id, state: x.s, attributes: x.a, last_changed: _iso(x.lc), last_updated: _iso(x.lu ?? x.lc), heardUntil: STATES.get(id)?.at(-1)?.last_updated });
    for( const [id, { '+': x = {}, '-': gone }] of Object.entries(c ?? {}) ) {
        const p = STATES.get(id)?.at(-1);
        if( !p ) continue;
        const _gone = gone?.a ?? [], attributes = Object.fromEntries(Object.entries({ ...p.attributes, ...x.a }).filter(([k]) => !_gone.includes(k)));
        _heard({ ...p, heardUntil: undefined, state: x.s ?? p.state, attributes, last_changed: x.lc ? _iso(x.lc) : p.last_changed, last_updated: x.lc ?? x.lu ? _iso(x.lc ?? x.lu) : p.last_updated });
    }
}

// The entities ids listened to from now on, on Home Assistant's connection — instead of those
// before, whose states heard stay —; seen: { id: its states } a card was given before it knew them not
// recorded, heard first (the first one: others may have been missed before it, as _message's)
export function listenStates(connection, ids, seen = new Map())
{
    const _ids = [...ids].sort(), _key = _ids.join();
    if( _key === listened || !connection?.subscribeMessage ) return;
    stop?.();
    stop = null;
    listened = _key;
    if( !_ids.length ) return;
    // (after those kept on this device: each entity's in order)
    read ??= inTime(keptStates()).catch(() => []).then(l => {
        l.forEach(_add);
        const _now = l.map(st => st.last_updated).sort().at(-1);
        for( const x of STATES.values() ) _letGo(x, _now);
    });
    const _sub = read.then(() => {
        for( const [id, l] of seen ) l.forEach((st, k) => _heard({ ...st, heardUntil: k ? undefined : STATES.get(id)?.at(-1)?.last_updated }));
        return connection.subscribeMessage(_message, { type: 'subscribe_entities', entity_ids: _ids });
    });
    // (failed, or no answer: asked again later, unless others were asked meanwhile)
    inTime(_sub).catch(() => setTimeout(() => { if( listened === _key ) { listened = ''; listenStates(connection, ids); } }, TRY_AGAIN_MS));
    stop = () => _sub.then(end => end?.()).catch(() => {});
}

// The states of entity heard since time t (ms; none: all of them), in order
export function heardStates(entity, t = -Infinity)
{
    const l = STATES.get(entity) ?? [];
    return l.slice(l.findLastIndex(x => Date.parse(x.last_updated) <= t) + 1);
}
