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
    await t.step('Export ▸ Live: every state kept on this device of the entities not recorded — those only —, before the window shown too, in order, a line each', async () => {
        await t.E(`el.instance.setTimeRangeFromString('10m', true)`); await t.E('captureSave()'); await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300); await t.E(`el.querySelector('#eo_0_export').click()`); await t.wait(300);
        const label = await t.E(`el.querySelector('#eo_0_kept').textContent.trim()`); await t.E(`el.querySelector('#eo_0_kept').click()`); await t.wait(1000);
        const s = await t.E('window.__saved'), db = await t.E(`new Promise(res => { const q = indexedDB.open('history-explorer'); q.onsuccess = () => { const g = q.result.transaction('states').objectStore('states').getAll(); g.onsuccess = () => res(g.result.sort((a, b) => a.last_updated < b.last_updated ? -1 : 1).map(x => x.state)); }; })`);
        const l = ( s?.text ?? '' ).trim().split('\r\n').map(x => x.split(','));
        return /Live \(1\)$/.test(label) && /^Live - .*\.csv$/.test(s?.name) && l[0].join() === 'Time stamp,State' && l[1][0] === 'sensor.free' && db.length > 6 && l.slice(2).map(x => x[1]).join() === db.join() ? true : JSON.stringify({ label, s, db });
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

    // ── The page closed, or the device asleep: the states missed ──
    // (heard until `until` seconds ago, a value a minute, the last one `last`; Home Assistant's state since 600 s: 10)
    for( const [name, until, last, broken] of [['missed for 20 minutes: nothing drawn between the last value heard and the first one after, no mean of them', 1800, 80, true],
                                               ['the same value again after 20 minutes: broken too', 1800, 10, true], ['less than a minute missed: the curve goes on', 630, 80, false],
                                               ['the state heard still in force: the curve goes on', 600, 10, false]] ) {
        t = await openCard({ ...card(), graphs: [{ type: 'line', entities: [{ entity: 'sensor.free', lineMode: 'smart' }] }, { type: 'timeline', entities: [{ entity: 'sensor.free' }] }] },
            { mock: { ...opts.mock, rows: { 'sensor.free': [[600, '10']] } } });
        await t.wait(1000);
        await t.step('an entity not recorded — ' + name, async () => {
            await t.E(`new Promise(res => { const q = indexedDB.open('history-explorer'); q.onsuccess = () => { const x = q.result.transaction('states', 'readwrite'), s = x.objectStore('states'), at0 = Date.parse(STATES['sensor.free'].last_changed) + 600e3; s.clear();
                for( let k = 15; k >= 0; k-- ) { const at = new Date(at0 - ( ${until} + k * 60 ) * 1000).toISOString(); s.put({ entity_id: 'sensor.free', state: String(k ? 80 + k % 2 : ${last}), attributes: {}, last_changed: at, last_updated: at }); } x.oncomplete = res; }; })`);
            await t.page.reload(); await t.wait(3000);
            const r = await t.E(`(()=>{ const [c, l] = el.instance.graphsInDisplayOrder().map(g => g.chart.data.datasets[0].data), ago = x => ( Date.now() - x ) / 1000, k = c.findIndex(p => p.y === null);
                return { broken: k > 0, from: k > 0 ? ago(c[k - 1].x) : null, to: k > 0 ? ago(c[k + 1].x) : null, mixed: c.filter(p => p.y !== null && ago(p.x) < 660 && Math.abs(p.y - 10) > 1 && Math.abs(p.y - ${last}) > 2).length,
                         hole: l.some((b, i) => i && +new Date(b[0]) - +new Date(l[i - 1][1]) > 600e3), text: l.map(b => b[2]).join(), states: el.instance.cache.layers.history.get('sensor.free').rows.length }; })()`);
            const near = (x, y) => Math.abs(x - y) < 15;
            return r.broken === broken && r.hole === broken && !/heard/.test(r.text) && !r.mixed && ( !broken || near(r.from, until) && near(r.to, 600) ) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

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
            const r = { before: await kept(), later: await t.E('el.instance.isWaiting("readAgain")') };
            await t.E(`(()=>{ MOCK.starting = false; el.hass = mkHass(); el.instance.shownAgain(); })()`); await t.wait(5000);
            r.after = await kept(); r.sent = await subs(t);
            return !r.before && r.later && r.after && r.sent.join('|') === 'sensor.free' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Where a value comes from, said by the tooltip: live, until Home Assistant's history has it ──
    const kinds = { ...card(), graphs: [{ type: 'line', entities: [{ entity: 'sensor.free' }] }, { type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.free' }] },
        { type: 'arrowline', entities: [{ entity: 'sensor.angle' }] }, { type: 'bar', interval: '10m', entities: [{ entity: 'sensor.other' }] }] };
    t = await openCard(kinds, { mock: { ...opts.mock, commitInterval: 8, states: { ...S, 'binary_sensor.free': { state: 'off' }, 'sensor.angle': { state: 90, unit: '°', state_class: 'measurement' } }, notRecorded: ['sensor.free', 'sensor.other', 'binary_sensor.free', 'sensor.angle'] } });
    await t.wait(1500);
    // (the source in the title of the last element drawn at time at or before it — at: none, the last one shown)
    const source = (id, first = false) => t.E(`(()=>{ const g = el.instance.graphs.find(g => g.entities[0].entity === '${id}'), c = g.chart, l = c.data.datasets[0].data, k = l.map((p, i) => p.hecVirtual || p.y === null || p.y === 0 ? -1 : i).filter(i => i >= 0);
        return c.options.tooltips.callbacks.title([{ datasetIndex: 0, index: k.at(${first ? 0 : -1}), xLabel: 'X' }], c.data).split(':')[0]; })()`);
    await t.step('the tooltip says Live: every value of an entity not recorded — a curve, a timeline, arrows, bars', async () => {
        for( const v of [20, 30] ) { await t.E(`setState('sensor.free', ${v}); setState('sensor.other', ${v}); setState('binary_sensor.free', '${v > 25 ? 'off' : 'on'}'); setState('sensor.angle', ${v})`); await t.wait(1300); }
        await t.wait(2500); const r = {}; for( const id of ['sensor.free', 'binary_sensor.free', 'sensor.angle', 'sensor.other'] ) r[id] = [await source(id, true), await source(id)].join();
        return Object.values(r).every(x => x === 'Live,Live') ? true : JSON.stringify(r);
    });
    await t.step('a recorded entity: its history said History, the value just given Live, then History once its recorder wrote it', async () => {
        await t.E(`setState('sensor.power', 777)`); await t.wait(3000); const r = { first: await source('sensor.power', true), last: await source('sensor.power') };
        await t.wait(7000); await t.E(`setState('sensor.free', 31)`); await t.wait(3000); r.later = await source('sensor.power');
        return r.first === 'History' && r.last === 'Live' && r.later === 'History' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The recorder writing its history late (commit_interval): what it hasn't written yet never replaced by
    // the last state it wrote, given at the request's start ──
    t = await openCard({ ...card(), graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }, { mock: { series: true, commitInterval: 20 } });
    await t.wait(1500);
    await t.step('states written 20 s late, asked every 2 s: each value given drawn as it is, in order, none put between them; written, all of them from the history', async () => {
        const T = await t.E('Date.now()'), rows = () => t.E(`el.instance.cache.layers.history.get('sensor.power').rows.filter(x => x.last_changed >= ${T}).map(x => x.state + ( x.live ? ' live' : x.b ? ' start' : '' ))`);
        for( let k = 0; k < 7; k++ ) { await t.E(`setState('sensor.power', ${500 + k}); setState('sensor.power2', ${900 + k})`); await t.wait(2200); }
        const r = { first: await rows(), drawn: await t.E(`el.instance.graphs[0].chart.data.datasets[0].data.filter(p => !p.hecVirtual && ( p.columnFrom ?? p.x ) >= ${T}).map(p => Math.round(p.y))`) };
        await t.wait(21000); for( const v of [950, 951] ) { await t.E(`setState('sensor.power2', ${v})`); await t.wait(3000); } r.written = await rows(); r.asked = await t.E(`__ws.filter(w => /history/.test(w.type)).slice(-1).map(w => Math.round(( w.at - Date.parse(w.start) ) / 1000))[0]`);
        const all = [500, 501, 502, 503, 504, 505, 506];
        return r.first.join() === all.map(v => v + ' live').join() && r.drawn.every(y => y >= 500 && y <= 506) && r.written.join() === all.join() && r.asked < 60 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A value's time, its own wherever it's drawn ──
    t = await openCard({ ...card(), graphs: [{ type: 'line', entities: [{ entity: 'sensor.q' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.q' }] }] },
        { mock: { states: { 'sensor.q': { state: 21, unit: 'W', state_class: 'measurement' }, 'binary_sensor.q': { state: 'on' }, 'sensor.now': { state: 1 } }, rows: { 'sensor.now': [[5, '1']], 'sensor.q': [[9000, '20'], [1500, '21']], 'binary_sensor.q': [[5400, 'on']] } }, timezone: 'UTC' });
    await t.wait(1500);
    const title = (i, k) => t.E(`(()=>{ const c = el.instance.graphs[${i}].chart, l = c.data.datasets[0].data, j = ${k} < 0 ? l.length + ${k} : ${k}; return c.options.tooltips.callbacks.title([{ datasetIndex: 0, index: j, xLabel: 'X' }], c.data); })()`);
    // (minutes from the time a title says — its first one — to now)
    const ago = async s => { const m = /(\d+):(\d+):(\d+)\s*([ap]m)?/i.exec(s), h = m[4] ? +m[1] % 12 + ( /p/i.test(m[4]) ? 12 : 0 ) : +m[1], d = new Date(await t.E('Date.now()')); return Math.round(( ( d.getUTCHours() - h ) * 3600 + ( d.getUTCMinutes() - m[2] ) * 60 + d.getUTCSeconds() - m[3] + 86400 ) % 86400 / 60); };
    await t.step('a curve going on until now: its line dashed to the right end, no point there — the last one shown, its last value, at its own time (25 min ago)', async () => {
        const r = await t.E(`(()=>{ const c = el.instance.graphs[0].chart, l = c.data.datasets[0].data, A = c.chartArea, p = c._hecNearestPointOf(0, A.right, A.top), e = c.getDatasetMeta(0).data[l.length - 1]._view; return { dashed: e.hecPlateauEnd, end: Math.round(A.right - e.x), radius: e.radius, y: l[l.length - 1].y, shown: l[p._index].y, ago: Math.round(( Date.now() - l[p._index].x ) / 60e3) }; })()`);
        return r.dashed && r.end <= 1 && r.radius === 0 && r.y === 21 && r.shown === 21 && Math.abs(r.ago - 25) <= 1 ? true : JSON.stringify(r);
    });
    await t.step('a state begun before the window: "<" while its start isn\'t known, then since it began (90 min ago)', async () => {
        const r = [await title(1, 0)]; for( let k = 0; k < 20 && /</.test(r[0]); k++ ) { await t.wait(1000); r[0] = await title(1, 0); } return Math.abs(await ago(r[0]) - 90) <= 1 && !/</.test(r.join('')) ? true : JSON.stringify(r);
    });
    await t.step('its time not told by Home Assistant (the state in force at a request\'s start): said as earlier, "<"', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, p = { x: Date.now(), since: Date.now() - 60e3, undated: true }; return [I._tooltipTime({ x: p.x, statistics: false, undated: true }, 'X', {}), I._tooltipTime([p.since, p.x, 'on', undefined, p], 'X', {})]; })()`);
        return r.every(x => x.startsWith('< ')) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A tooltip shows what was measured, nothing else (minutes from now: 20 150 min ago, 21 25 min ago, unavailable 20 min ago, 22 10 min ago) ──
    const q = { entity: 'sensor.q' };
    t = await openCard({ ...card(), defaultTimeRange: '1h', showUnavailable: true, graphs: [['line'], ['line', { fixedValue: true }], ['line', { pointsPerHour: 4, aggregateFunc: 'avg' }], ['bar', { aggregateFunc: 'avg' }], ['bar', {}], ['line', { pointsPerHour: 30, aggregateFunc: 'avg' }]].map(([type, o]) => ({ type, interval: '10m', entities: [{ ...q, ...o }] })) },
        { height: 1500, mock: { states: { 'sensor.q': { state: 22, unit: 'W' } }, rows: { 'sensor.q': [[9000, '20'], [1500, '21'], [1200, 'unavailable'], [600, '22']] } } });
    await t.wait(1500);
    await t.step('what a tooltip shows, the pointer anywhere: the values measured only — never the end of a line, a fixed value, a group nor a bar without a value; what a meter added in each bar: every one; the line dashed until a gap, and after its last value, grouped too', async () => {
        const r = await t.E(`el.instance.graphs.map(g => { const c = g.chart, A = c.chartArea, l = c.data.datasets[0].data, hit = new Set();
            for( let x = A.left; x <= A.right; x += 4 ) for( let y = A.top; y <= A.bottom; y += 6 ) { const e = c._hecPointAt(x, y); if( e ) hit.add(e._index); }
            const min = p => ( Date.now() - p.x ) / 60e3, own = [...hit].map(k => l[k]);
            return { hit: hit.size, last: l.length - 1 - Math.max(...hit), measured: own.every(p => [25, 10].some(m => p.columnFrom == null ? Math.abs(min(p) - m) < 1 : p.columnFrom <= Date.now() - m * 60e3 + 5e3 && p.columnTo >= Date.now() - m * 60e3 - 5e3)), end: !!l[l.length - 1].hecPlateauEnd, gap: l.some(p => p.hecPlateauEnd && Math.abs(min(p) - 20) < 1) }; })`);
        return r[0].hit === 2 && r[0].gap && r[0].end && !r[1].end && r[2].end === ( r[2].last > 0 ) && r[1].hit === 0 && [0, 2, 3].every(i => r[i].measured && r[i].hit > 0) && r[4].hit >= 6 ? true : JSON.stringify(r);
    });
    await t.step('a curve by groups of 2 minutes: dashed from its last value to the gap (25 to 20 min ago), and after the next one (10 min ago) to now — nowhere else, the gap empty', async () => {
        const r = await t.E(`el.instance.graphs[5].chart.data.datasets[0].data.map(p => [( Date.now() - p.x ) / 60e3, p.y, !!p.hecPlateauEnd])`), dash = r.filter(p => p[2]).map(p => p[0]);
        return dash.every(m => m > 19 && m < 25 || m < 10) && dash.some(m => m > 19) && dash.some(m => m < 8) && r.some(p => p[1] === null && !p[2] && p[0] > 11 && p[0] < 20) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Statistics: their period said, whatever draws them ──
    for( const [range, period] of [['7d', '5 min'], ['60d', '1 h']] ) {
        t = await openCard({ ...card(), defaultTimeRange: range, statistics: { enabled: true }, graphs: [['line'], ['bar', { interval: 'daily' }], ['arrowline'], ['timeline']].map(([type, o]) => ({ type, ...o, entities: [{ entity: type === 'arrowline' ? 'sensor.wind' : 'sensor.power' }] })) }, { mock: { series: true, historyStep: 60 } });
        await t.wait(4000);
        await t.step(`the tooltip over ${range}: Statistics ${period} — a curve, bars, arrows, a timeline`, async () => {
            const r = await t.E(`el.instance.graphs.map(g => { const c = g.chart, l = c.data.datasets[0].data, k = l.findIndex(p => ( p[4] ?? p ).statistics); return k < 0 ? 'none' : c.options.tooltips.callbacks.title([{ datasetIndex: 0, index: k, xLabel: 'X' }], c.data).split(':')[0]; }).join()`);
            return r === Array(4).fill('Statistics ' + period).join() ? true : r;
        });
        done(await t.close());
    }

    // (which entities are recorded told 6 s late: the values given meanwhile)
    t = await openCard(card(), { mock: { ...opts.mock, late: { type: 'history/history_during_period', ms: 6000 } } });
    await t.step('the values given before the card knows the entity isn\'t recorded (its first opening, a new version): kept on this device as the ones after, the page loaded again too', async () => {
        await speak(t, [51]); const early = await subs(t); await speak(t, [52, 53]);
        await t.wait(6000); await speak(t, [54]); const all = [51, 52, 53, 54], before = await rows(t, 'sensor.free');
        await t.page.reload(); await t.wait(8000);   // (told as late again)
        const r = await rows(t, 'sensor.free');
        return !early.length && has(before, all) && has(r, all) && all.every(v => r.filter(x => x === v).length === 1) ? true : JSON.stringify({ early, before, r });
    });
    done(await t.close());

    // ── Another page of Home Assistant opened first (frontend: extra_module_url) ──
    t = await openCard(card(), { ...opts, init: `localStorage.setItem('history-explorer_unrecorded_a', '["sensor.free"]'); localStorage.setItem('history-explorer_unrecorded_b', '["sensor.other","sensor.free"]');
        localStorage.setItem('history-explorer-version', ${JSON.stringify(require('../package.json').version)});
        window.hassConnection = new Promise(r => document.addEventListener('DOMContentLoaded', () => { window.__subsAtLoad = []; r({ conn: { subscribeMessage: (cb, m) => { window.__subsAtLoad.push(m); return Promise.resolve(() => {}); } } }); }));` });
    await t.step('the file loaded, no card shown yet: every card\'s entities not recorded listened to at once, in one subscription', async () => {
        const s = await t.E('window.__subsAtLoad'); return s.length === 1 && s[0].type === 'subscribe_entities' && s[0].entity_ids.join() === 'sensor.free,sensor.other' ? true : JSON.stringify(s);
    });
    done(await t.close());

    // ── The card let go: nothing of it left running ──
    t = await openCard({ entities: ['sensor.power', 'sensor.energy'], defaultTimeRange: '7d' }, { mock: { series: true } });
    await t.step('the card let go, a refresh, a background request and a cut waiting: nothing of it runs any more, what waited to be saved saved', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, log = window.__ran = []; I.startCut(I.graphs[0], null); I.scheduleAutoRefresh(); I._backgroundNext = performance.now() + 500; I._askMissing(); I.keepYAxisLock(I.graphs[0].canvas, [[1, 2]]);
            for( const m of ['_ask', 'refresh', 'generateGraphDataFromCache', 'writeLocalState', 'closeWhenPointedOut'] ) { const f = I[m]; I[m] = function(...a) { log.push(m); return f.apply(this, a); }; }
            el._letGo(); log.push('gone'); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!I._cut; })()`);
        await t.wait(4000); const ran = await t.E('__ran.join()');
        return !r && ran === 'writeLocalState,gone' ? true : JSON.stringify({ r, ran });
    });
    done(await t.close());

    return { passed, failed };
};
