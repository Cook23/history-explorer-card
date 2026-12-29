// The entities Home Assistant doesn't record, listened to for the page, a card on it or not
// (src/live-states.js): what was heard while the card was off the page is in its curves once back
const { openCard } = require('./lib.cjs');

const S = { 'sensor.free': { state: 10, unit: 'W', state_class: 'measurement', attributes: { level: 1 } }, 'sensor.other': { state: 5, unit: 'W', state_class: 'measurement' } };
const card = extra => ({ type: 'custom:history-explorer-card', defaultTimeRange: '1h', graphs: [
    { type: 'line', entities: [{ entity: 'sensor.free' }, { entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.free', attribute: 'level' }] }], ...extra });
const opts = { mock: { series: true, states: S, notRecorded: ['sensor.free', 'sensor.other'] } };

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    // The values drawn of curve j of graph i; the values the card's cache holds of id
    const drawn = (t, i, j) => t.E(`el.instance.graphsInDisplayOrder()[${i}].chart.data.datasets[${j}].data.map(p => p.y)`);
    const rows = (t, id) => t.E(`el.instance.cache.layers.history.get('${id}').rows.map(x => Number(x.state))`);
    const subs = t => t.E('window.__entitySubs.map(l => l.join())');
    // The card taken off the page; put back as Home Assistant does: made again (after: that long off
    // the page first, its content and its cache let go)
    const leave = t => t.E(`(()=>{ window.__host = el.parentNode; el.remove(); window.hassTargets = []; })()`);
    const back = t => t.E(`(()=>{ const e = document.createElement('history-explorer-card'); e.setConfig(el.yamlConfig); e.hass = mkHass(); __host.appendChild(e); window.el = e; window.hassTargets = [e]; })()`);
    // The state set k times, 1.2 s apart
    const speak = async (t, values, attributes = v => ({ level: v })) => { for( const v of values ) { await t.E(`setState('sensor.free', ${v}, ${JSON.stringify(attributes(v))})`); await t.wait(1200); } };
    const has = (l, v) => v.every(x => l.includes(x));

    let t = await openCard(card(), opts);
    await t.wait(1500);
    await t.step('the card\'s entities Home Assistant doesn\'t record listened to — those only, once, whatever its curves of it', async () => {
        const s = await subs(t); return s.length === 1 && s[0] === 'sensor.free' ? true : JSON.stringify(s);
    });
    await t.step('off the page: every state heard; back a few seconds later, in the curves — the entity\'s, its attribute\'s —, in order, each once', async () => {
        await speak(t, [11]); await leave(t); await speak(t, [21, 22, 23]); await back(t); await t.wait(2500);
        const r = await rows(t, 'sensor.free'), a = await rows(t, 'sensor.free.level'), d = [await drawn(t, 0, 0), await drawn(t, 1, 0)];
        return r.join() === '10,11,21,22,23' && a.join() === '1,11,21,22,23' && d.every(l => l.at(-1) === 23 || l.some(y => y > 20)) ? true : JSON.stringify({ r, a, d });
    });
    await t.step('off the page longer than its content and its cache are kept: the card made again from nothing has what was heard all the same', async () => {
        await leave(t); await speak(t, [31, 32]); await t.E(`el._letGo()`);
        await t.E(`(()=>{ const e = document.createElement('history-explorer-card'); e.setConfig({ ...el.yamlConfig, header: 'again' }); e.hass = mkHass(); __host.appendChild(e); window.el = e; window.hassTargets = [e]; })()`);
        await t.wait(3500);
        const r = await rows(t, 'sensor.free'); return has(r, [11, 21, 22, 23, 31, 32]) ? true : JSON.stringify(r);
    });
    await t.step('the page loaded again: what was heard before kept, what comes after it', async () => {
        await t.page.reload(); await t.wait(3500); await t.E(`setState('sensor.free', 41, { level: 41 })`); await t.wait(1500);
        const r = await rows(t, 'sensor.free'); return has(r, [11, 21, 22, 23, 31, 32]) && r.at(-1) === 41 ? true : JSON.stringify(r);
    });
    await t.step('a curve of another entity not recorded added from the card: listened to too; deleted: no longer', async () => {
        await t.E(`el.instance.addCurves(['sensor.other'], 'line', 'smart')`); await t.wait(800); const s1 = await subs(t);
        await t.E(`(()=>{ const I = el.instance, g = I.graphs.find(g => g.entities[0].entity === 'sensor.other'); I.deleteCurve(g, 0); })()`); await t.wait(800); const s2 = await subs(t);
        return s1.join('|') === 'sensor.free,sensor.other' && s2.join('|') === 'sensor.free' ? true : JSON.stringify({ s1, s2 });
    });
    done(await t.close());

    // ── What is kept: 10 days, the state in force before them too ──
    t = await openCard(card(), opts);
    await t.wait(1500);
    await t.step('states kept 10 days: the older ones let go, here and on this device, but the one in force then', async () => {
        await t.E(`new Promise((res, rej) => { const q = indexedDB.open('history-explorer'); q.onerror = rej; q.onsuccess = () => { const x = q.result.transaction('states', 'readwrite'), s = x.objectStore('states');
            [30, 12, 5].forEach(d => { const at = new Date(Date.now() - d * 864e5).toISOString(); s.put({ entity_id: 'sensor.free', state: String(100 + d), attributes: {}, last_changed: at, last_updated: at }); }); x.oncomplete = res; }; })`);
        await t.page.reload(); await t.wait(3500);
        const db = await t.E(`new Promise(res => { const q = indexedDB.open('history-explorer'); q.onsuccess = () => { const g = q.result.transaction('states').objectStore('states').getAll(); g.onsuccess = () => res(g.result.map(x => x.state)); }; })`), r = await rows(t, 'sensor.free');
        return !db.includes('130') && has(db, ['112', '105']) && !r.includes(130) && has(r, [112, 105]) ? true : JSON.stringify({ db, r });
    });
    done(await t.close());

    // ── No selector: what is recorded asked for the card's entities ──
    t = await openCard(card({ uiLayout: { selector: 'hide' } }), opts);
    await t.wait(1500);
    await t.step('a card without the entity selector: its entities not recorded listened to all the same', async () => {
        const s = await subs(t); return s.join('|') === 'sensor.free' ? true : JSON.stringify(s);
    });
    done(await t.close());

    // ── The card opened while Home Assistant starts ──
    for( const selector of ['top', 'hide'] ) {
        t = await openCard(card({ uiLayout: { selector } }), { mock: { ...opts.mock, starting: true } });
        await t.wait(1500);
        await t.step(`opened while Home Assistant starts (selector: ${selector}): which entities are recorded asked again once it's started — its recorder had written nothing yet`, async () => {
            const kept = () => t.E(`[...el.instance._recorded].includes('sensor.power')`);
            const r = { before: await kept(), later: await t.E('!!el.instance._readAgainTid') };
            await t.E(`(()=>{ MOCK.starting = false; el.hass = mkHass(); el.instance.shownAgain(); })()`); await t.wait(5000);
            r.after = await kept(); r.sent = await subs(t);
            return !r.before && r.later && r.after && r.sent.join('|') === 'sensor.free' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Another page of Home Assistant opened first (frontend: extra_module_url) ──
    t = await openCard(card(), { ...opts, init: `localStorage.setItem('history-explorer_unrecorded_a', '["sensor.free"]'); localStorage.setItem('history-explorer_unrecorded_b', '["sensor.other","sensor.free"]');
        localStorage.setItem('history-explorer-version', ${JSON.stringify(require('../package.json').version)});
        window.hassConnection = new Promise(r => document.addEventListener('DOMContentLoaded', () => { window.__subsAtLoad = []; r({ conn: { subscribeMessage: (cb, m) => { window.__subsAtLoad.push(m); return Promise.resolve(() => {}); } } }); }));` });
    await t.step('the file loaded, no card shown yet: every card\'s entities not recorded listened to at once, in one subscription', async () => {
        const s = await t.E('window.__subsAtLoad'); return s.length === 1 && s[0].type === 'subscribe_entities' && s[0].entity_ids.join() === 'sensor.free,sensor.other' ? true : JSON.stringify(s);
    });
    done(await t.close());

    return { passed, failed };
};
