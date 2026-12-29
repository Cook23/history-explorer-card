// Everything the card waits for missing, late or failing, one at a time: once it's there, every
// graph is drawn and the entity selector's list is ready — never a card stopped for good
const { openCard } = require('./lib.cjs');

const S = { 'sensor.free': { state: 10, unit: 'W', state_class: 'measurement', attributes: { level: 1 } } };
const card = { type: 'custom:history-explorer-card', defaultTimeRange: '1d', statistics: { enabled: true }, graphs: [
    { type: 'line', entities: [{ entity: 'sensor.free' }, { entity: 'sensor.power' }] }, { type: 'bar', interval: 'daily', entities: [{ entity: 'sensor.rain' }] },
    { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }, { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] }] };

// What Home Assistant gives in hass once its answers come, null until then — but its states: it shows
// no page without them —, what the card asks it, and the browser's own storage
const GIVEN = ['entities', 'devices', 'areas', 'floors', 'config', 'services', 'user', 'themes', 'selectedTheme', 'locale', 'language', 'connection', 'formatEntityName'];
const ASKED = ['history/history_during_period', 'recorder/statistics_during_period', 'recorder/list_statistic_ids', 'frontend/get_user_data', 'frontend/set_user_data'];
const STORAGE = { 'localStorage refused': `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('refused', 'SecurityError'); } });`,
    'indexedDB missing': `Object.defineProperty(window, 'indexedDB', { value: undefined });`, 'indexedDB never answering': `Object.defineProperty(window, 'indexedDB', { value: { open: () => ({}) } });` };
const CASES = [
    ...GIVEN.map(k => ({ name: `hass.${k} given after the card is on the page`, mock: { notGiven: [k] } })),
    { name: 'hass.formatEntityName failing until the card is on the page', mock: { unnamed: true } },
    ...ASKED.map(type => ({ name: `${type} answered 4 s late`, mock: { late: { type, ms: 4000 } } })),
    // (no answer, nor an error: given up a minute later, asked again 10 s after, by itself)
    ...ASKED.map(type => ({ name: `${type}: its answers lost for a while`, mock: { lost: type }, clock: Date.now(), after: async t => { await t.page.clock.fastForward(61e3); await t.wait(500); await t.page.clock.fastForward(11e3); } })),
    ...ASKED.map(type => ({ name: `${type} failing, then answered`, mock: { fail: [type] }, clock: Date.now(), after: t => t.page.clock.fastForward(11e3) })),
    ...Object.entries(STORAGE).map(([name, init]) => ({ name, init })),
    // (an error nothing foresaw, once, while the graphs are built: the card made again)
    { name: 'a graph\'s canvas failing once', init: `{ const f = HTMLCanvasElement.prototype.getContext; let n = 0; HTMLCanvasElement.prototype.getContext = function(...a) { if( this.closest('#graphlist') && !n++ ) throw new Error('test'); return f.apply(this, a); }; }` },
];
// (that many cards at a time)
const AT_ONCE = 6;

module.exports = async function()
{
    let passed = 0, failed = 0;
    const one = async ({ name, mock, init, clock, after }) => {
        const t = await openCard(card, { mock: { series: true, states: S, notRecorded: ['sensor.free'], ...mock }, init, clock });
        await t.step(name + ': every graph drawn, the list ready', async () => {
            // (all of it there; what failed, or was lost: its time gone by)
            await t.E(`(()=>{ MOCK.notGiven = MOCK.fail = []; MOCK.unnamed = false; MOCK.lost = null; el.hass = mkHass(); })()`);
            await after?.(t);
            const seen = () => t.E(`(()=>{ const I = el.instance; return { graphs: I.graphs.length, drawn: I.graphs.filter(g => g.chart?.chartArea?.right > 0 && g.chart.data.datasets.at(-1).data.length).length, list: I._listState }; })()`);
            let r; for( let k = 0; k < 30; k++ ) { await t.wait(500); r = await seen(); if( r.drawn === 4 && r.list === 'ready' ) return true; }
            return JSON.stringify(r);
        });
        const r = await t.close(); passed += r.passed; failed += r.failed;
    };
    const _left = [...CASES];
    await Promise.all(Array.from({ length: AT_ONCE }, async () => { while( _left.length ) await one(_left.shift()); }));

    // ── Home Assistant failing for a while: never everything asked at once ──
    {
        const many = { ...card, graphs: [...card.graphs, ...['sensor.power2', 'sensor.power_kw', 'sensor.s1', 'sensor.s2', 'sensor.s3'].map(entity => ({ type: 'line', entities: [{ entity }] }))] };
        const t = await openCard(many, { mock: { series: true, states: S, clones: 3 }, clock: Date.now() });
        await t.step('Home Assistant failing, every curve asked: one request at a time, each after a longer pause; answering again: every graph drawn', async () => {
            await t.E(`(()=>{ MOCK.fail = ${JSON.stringify(ASKED)}; __ws.length = 0; el.instance.reloadHistory(); })()`); await t.wait(20000);
            // (but those sent together before any failed)
            const at = await t.E('__ws.map(x => x.at).filter((x, k, l) => x > l[0] + 1000)'), gaps = at.slice(1).map((x, k) => x - at[k]), r = { n: at.length, least: Math.min(...gaps) };
            await t.E('MOCK.fail = []'); await t.page.clock.fastForward(61e3); await t.wait(500); await t.page.clock.fastForward(61e3); await t.wait(3000);
            r.drawn = await t.E(`el.instance.graphs.filter(g => g.chart.data.datasets[0].data.length > 2).length`); r.graphs = await t.E('el.instance.graphs.length');
            return gaps.length && r.least > 3800 && r.drawn >= r.graphs - 1 ? true : JSON.stringify({ ...r, gaps });
        });
        const r = await t.close(); passed += r.passed; failed += r.failed;
    }

    // ── One type of request failing: the others as usual; the pause ended by who asks again ──
    {
        const t = await openCard(card, { mock: { series: true, states: S } });
        await t.step('the history failing for good: the statistics answered meanwhile, never slowed down', async () => {
            await t.E(`(()=>{ MOCK.fail = ['${ASKED[0]}']; el.instance.reloadHistory(); })()`); await t.wait(9000); await t.E(`__ws.length = 0, el.instance.setTimeRangeFromString('30d', true)`); await t.wait(1000);
            const n = await t.E(`__ws.filter(w => w.type === '${ASKED[1]}').length`); return n > 1 ? true : 'asked: ' + n;
        });
        for( const [name, act] of [['the page in front again', `document.dispatchEvent(new Event('visibilitychange'))`], ['the connection back', `(()=>{ el.hass = { ...mkHass(), connected: false }; el.hass = { ...mkHass(), connected: true }; })()`]] )
            await t.step(`the history failing, its pause long; ${name}: asked at once`, async () => {
                await t.E(`(()=>{ MOCK.fail = ['${ASKED[0]}']; el.instance.reloadHistory(); })()`); await t.wait(16000); await t.E(`(()=>{ MOCK.fail = []; __ws.length = 0; ${act}; })()`); await t.wait(700);
                const n = await t.E(`__ws.filter(w => w.type === '${ASKED[0]}').length`); return n ? true : 'not asked'; });
        const r = await t.close(); passed += r.passed; failed += r.failed;
    }

    // ── An export never answered: the user told, nothing asked again by itself ──
    {
        const t = await openCard(card, { mock: { series: true, states: S }, clock: Date.now() });
        const spinner = () => t.E(`[...document.body.children].some(e => e.querySelector(':scope > svg animateTransform'))`), later = async ms => { await t.page.clock.fastForward(ms); await t.wait(500); };
        const start = `captureSave(); el.instance.showMessage = m => { window.__said = m; }; window.__said = null; el.instance.exportFile(['sensor.power'])`, end = () => t.E(`({ file: !!window.__saved, said: window.__said })`);
        await t.step('an export without an answer: its spinner until 2 min, then it says it failed, no file; exported again: the file', async () => {
            await t.E(`(()=>{ MOCK.lost = 'history/history_during_period'; el.instance.cache.layers.history.delete('sensor.power'); ${start}; })()`); await t.wait(500);
            const r = { at0: await spinner() }; await later(100e3); r.at100 = await spinner(); await later(21e3); r.at121 = await spinner(); Object.assign(r, await end());
            await t.E('MOCK.lost = null'); await later(61e3); await t.E(`(()=>{ ${start}; })()`); await t.wait(3000); r.again = (await end()).file;
            return r.at0 && r.at100 && !r.at121 && !r.file && /failed/i.test(r.said) && r.again ? true : JSON.stringify(r);
        });
        await t.step('an export waiting for a request under way that fails: it says it failed, never nothing to export', async () => {
            await t.E(`(()=>{ MOCK.lost = 'history/history_during_period'; el.instance.reloadHistory(); ${start}; })()`); await later(61e3);
            const r = await end(); await t.E('MOCK.lost = null'); return !r.file && /failed/i.test(r.said) ? true : JSON.stringify(r);
        });
        const r = await t.close(); passed += r.passed; failed += r.failed;
    }

    // ── The entities not recorded, their listening refused, or its answer lost ──
    for( const mock of [{ fail: ['subscribe_entities'] }, { lost: 'subscribe_entities' }] ) {
        const t = await openCard(card, { mock: { series: true, states: S, notRecorded: ['sensor.free'], ...mock }, clock: Date.now() });
        await t.step(`the entities not recorded, ${mock.lost ? 'no answer to their listening' : 'their listening refused'}: listened to later, by itself`, async () => {
            const before = await t.E('window.__entitySubs.length'); await t.E('MOCK.fail = [], MOCK.lost = null');
            await t.page.clock.fastForward(61e3); await t.wait(500); await t.page.clock.fastForward(11e3); await t.wait(1000);
            const r = { before, after: await t.E('window.__entitySubs.map(l => l.join())') }; return !before && r.after.join('|') === 'sensor.free' ? true : JSON.stringify(r);
        });
        const r = await t.close(); passed += r.passed; failed += r.failed;
    }

    // ── What the user saved in Home Assistant, on a device keeping nothing, its reading failing at first ──
    {
        const t = await openCard(card, { mock: { series: true, states: S } });
        await t.step('the saved state failing to be read, nothing kept on this device: read later, shown, never written over', async () => {
            await t.E(`el.instance.addCurves(['sensor.power2'], 'line', 'smart')`); await t.wait(1000);
            await t.page.addInitScript(`localStorage.clear(); window.MOCK.fail = ['frontend/get_user_data'];`);
            await t.page.reload(); await t.wait(2500); await t.E('MOCK.fail = []'); await t.wait(16000);
            const r = { shown: await t.E(`el.instance.graphs.flatMap(g => g.entities.map(e => e.entity)).includes('sensor.power2')`),
                kept: await t.E(`(async () => { for( const k of Object.keys(localStorage).filter(k => k.endsWith(el.instance.id)) ) { const v = await __getUD(k); if( v?.entities ) return v.entities.some(e => e.entity === 'sensor.power2'); } })()`) };
            return r.shown && r.kept ? true : JSON.stringify(r);
        });
        const r = await t.close(); passed += r.passed; failed += r.failed;
    }

    // ── The info panel: Home Assistant's dialog opened before its registries came ──
    const t = await openCard({}, { page: 'panel.html', panel: {}, mock: { series: true, notGiven: ['entities', 'devices'] }, height: 800 });
    await t.step('the info panel opened before the entity and device registries are given: its graph drawn once they are', async () => {
        await t.E(`openPanel('sensor.power')`); await t.wait(500);
        await t.E(`(()=>{ MOCK.notGiven = []; P.hass = mkHass(); })()`); await t.wait(2000);
        const n = await t.E(`inst()?.graphs[0]?.chart?.data.datasets[0].data.length ?? 0`); return n > 2 ? true : 'points: ' + n;
    });
    const r = await t.close(); passed += r.passed; failed += r.failed;
    return { passed, failed };
};
