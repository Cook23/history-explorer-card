// --------------------------------------------------------------------------------------
// The requests to Home Assistant, regulated — one regulator for the page, every card's
// requests through it (its database answers the history and the statistics a few at a time:
// its recorder's workers, 4 with MariaDB; it answers them in the order they come, and a
// request sent can't be taken back)
//
// - Sent in the order asked — by their order (o.order: what's on the screen, a phase, a block, then
//   the place of its entity in the graphs), then as asked —, those asked together (in the same
//   task: a window's) all queued before the first is sent, no delay between them, HA_WORKERS in flight at
//   most: each of Home Assistant's workers busy, none waiting there — a new window's
//   requests never behind a long queue there. A fixed count, nothing measured: requests of
//   sizes that different (an hour of a sensor, ten years of several) tell nothing of Home
//   Assistant's load by their time.
// - A request bringing nothing to the window shown now (o.stale(): asked for another window,
//   its time outside this one — or in the background) is sent only once none bringing some of
//   it waits; one asked for another window but bringing some of this one keeps its place.
// - An answer awaited no longer than ANSWER_MAX_MS (inTime): lost, it's a failure as another — its
//   place in flight free again, what failed asked again later (card-history.js readAgainLater).
// Data only: no DOM, no event.
// --------------------------------------------------------------------------------------

import { entryOf } from "./history-arrays.js";

// (Home Assistant's recorder: its database's workers — 4 with MariaDB)
export const HA_WORKERS = 4;

// What failed — a request, a card made, its entities listened to — tried again that long after (ms)
export const TRY_AGAIN_MS = 10000;

// The pause (ms) after n failures one after the other: first after the first one, doubled at each, a
// minute at most — Home Assistant away for days, back within a minute
export const pauseAfter = (n, first) => Math.min(first * 2 ** ( n - 1 ), 60000);

// How long Home Assistant's answer is awaited (ms), at most: under a second as a rule, but a slow one
// must have the time to answer — given up too soon, the same would be asked for good. An export's,
// longer: a lot asked at once, the card saying it works on it
const ANSWER_MAX_MS = 60000;
export const EXPORT_ANSWER_MAX_MS = 2 * 60e3;

// The answer p (a promise), or an error once awaited max ms
export function inTime(p, max = ANSWER_MAX_MS)
{
    return new Promise((resolve, reject) => {
        const _tid = setTimeout(() => reject(new Error('no answer')), max);
        p.then(resolve, reject).finally(() => clearTimeout(_tid));
    });
}

// What fails, by type of request: how many times one after the other (n) — an error, or no answer; those
// asked together, once. While it fails, it's asked one at a time (last: the one before), after a pause
// (pauseAfter, FAILING_PAUSE_MS first; wake: ends it) — never everything that failed at once —, the other
// types as usual: Home Assistant may fail one and answer the others
const FAILING_PAUSE_MS = 2000, FAILING = new Map();

// Home Assistant asked (message m): every request of the card, of every card of the page; max: how
// long its answer is awaited — given for an export: asked at once, the user waiting for it
export function askHa(hass, m, max)
{
    const f = entryOf(FAILING, m.type, () => ({ n: 0, last: Promise.resolve(), wake: null }));
    const _send = () => {
        const _n = f.n;
        return inTime(hass.callWS(m), max).then(r => { f.n = 0; return r; }, e => { f.n = _n + 1; throw e; });
    };
    if( !f.n || max ) return _send();
    const p = f.last.then(() => f.n ? new Promise(r => { f.wake = r; setTimeout(r, pauseAfter(f.n, FAILING_PAUSE_MS)); }) : null).then(_send);
    f.last = p.catch(() => {});
    return p;
}

// No pause any more: what waits asked now — the user asks again, or is back, or Home Assistant's
// connection is
export function askWithoutPause()
{
    for( const f of FAILING.values() ) { f.n = 0; f.wake?.(); }
}

class Regulator
{
    constructor()
    {
        this.inFlight = 0;
        this.queue = [];
    }

    // A request: send() → a promise of Home Assistant's answer; o: { order (lower sent first),
    // stale() (it brings nothing to the window shown now) } → a promise of its answer
    request(send, o = {})
    {
        return new Promise((resolve, reject) => {
            const job = { send, resolve, reject, order: o.order ?? Infinity, stale: o.stale ?? ( () => false ) };
            // (after those of its order or a lower one: as asked within it)
            const k = this.queue.findIndex(x => x.order > job.order);
            this.queue.splice(k < 0 ? this.queue.length : k, 0, job);
            // (sent once what's asked together is queued: the requests a card asks at once —
            // a window's — in their order, never the first asked first)
            if( !this._pumping ) { this._pumping = true; queueMicrotask(() => { this._pumping = false; this._pump(); }); }
        });
    }

    // Anything in flight or waiting to be sent
    busy()
    {
        return this.inFlight > 0 || this.queue.length > 0;
    }

    // The requests waiting sent while fewer than HA_WORKERS are in flight: the first bringing
    // some of the window shown, else the first
    _pump()
    {
        while( this.queue.length && this.inFlight < HA_WORKERS ) {
            const k = Math.max(0, this.queue.findIndex(j => !j.stale()));
            this._send(this.queue.splice(k, 1)[0]);
        }
    }

    _send(job)
    {
        this.inFlight++;
        let _p;
        try { _p = Promise.resolve(job.send()); } catch( e ) { _p = Promise.reject(e); }
        _p.then(r => {
            this.inFlight--; this._pump();
            job.resolve(r);
        }, e => {
            this.inFlight--; this._pump();
            job.reject(e);
        });
    }
}

// (one for the page: every card, the info panel)
export const haRequests = new Regulator();
