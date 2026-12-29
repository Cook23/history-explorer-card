// The browser, or the device, put to sleep and back — whatever was going on: the card follows the
// present again by itself, every graph complete. The time asleep goes by at once (Playwright's
// clock.fastForward: a laptop's lid closed, each timer due fired once), then the page is in front again
const { openCard } = require('./lib.cjs');

const card = extra => ({ type: 'custom:history-explorer-card', defaultTimeRange: '6h', statistics: { enabled: true }, graphs: [
    { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.free' }] }, { type: 'bar', interval: 'hourly', entities: [{ entity: 'sensor.rain' }] },
    { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }], ...extra });
const S = { 'sensor.free': { state: 10, unit: 'W', state_class: 'measurement' } };
const H = 3600e3, HISTORY = 'history/history_during_period';

module.exports = async function()
{
    let passed = 0, failed = 0;
    const open = (mock = {}, opts = {}) => openCard(card(), { mock: { series: true, states: S, notRecorded: ['sensor.free'], ...mock }, clock: Date.now(), ...opts });
    const close = async t => { const r = await t.close(); passed += r.passed; failed += r.failed; };
    const sleep = async (t, ms) => { await t.page.clock.fastForward(ms); await t.E(`(()=>{ el.hass = mkHass(); document.dispatchEvent(new Event('visibilitychange')); })()`); };
    // The window at the present, its recorded curve known until then (its last value under 25 min old: one every
    // 10 min), nothing under way
    const seen = t => t.E(`(()=>{ const I = el.instance, now = Date.now(), d = I.graphs[0]?.chart?.data.datasets[0].data ?? [], tr = I.cache?.layers.history.get('sensor.power');
        return { late: Math.round(( now - I.windowTimes()[1] ) / 1000), lacks: I._lacking('history', 'sensor.power', I.windowTimes()[0], now, false).filter(([a, b]) => b - a > 60e3).length, points: d.length,
            drawn: I.graphs.filter(g => g.chart?.chartArea?.right > 0).length, last: Math.round(( now - ( tr?.rows.at(-1)?.last_changed ?? 0 ) ) / 60e3), list: I._listState }; })()`);
    const right = r => Math.abs(r.late) < 120 && !r.lacks && r.points > 10 && r.drawn === 3 && r.last < 25 && r.list === 'ready';
    // … within s seconds
    const back = async (t, s = 6) => { let r; for( let k = 0; k < 2 * s; k++ ) { await t.wait(500); r = await seen(t); if( right(r) ) return true; } return JSON.stringify(r); };

    const asleep = [['a minute', 60e3], ['3 hours', 3 * H], ['4 days', 96 * H]].map(([name, ms]) => async () => {
        const t = await open(); await t.step(`asleep ${name}: the window at the present, its curves complete`, async () => { await back(t); await sleep(t, ms); return back(t); }); await close(t);
    });
    const during = [
        ['while the history is asked, its answer lost with the connection', async t => { await t.E(`(()=>{ MOCK.lost = '${HISTORY}'; el.instance.reloadHistory(); })()`); await t.wait(300); await sleep(t, 3 * H); await t.E('MOCK.lost = null'); }],
        ['while Home Assistant fails', async t => { await t.E(`(()=>{ MOCK.fail = ['${HISTORY}']; el.instance.reloadHistory(); })()`); await t.wait(3000); await sleep(t, 3 * H); await t.wait(1000); await t.E('MOCK.fail = []'); }],
        ['while an export waits: it ends', async t => { await t.E(`(()=>{ MOCK.lost = '${HISTORY}'; el.instance.cache.layers.history.delete('sensor.power'); el.instance.exportFile(['sensor.power']); })()`); await t.wait(300); await sleep(t, 3 * H); await t.E('MOCK.lost = null');
            await t.wait(500); if( await t.E(`[...document.body.children].some(e => e.querySelector(':scope > svg animateTransform'))`) ) throw new Error('the spinner still there'); }],
        ['while its graphs are drawn: refreshed as usual after', async t => { await t.E(`(()=>{ const p = performance.now.bind(performance), I = el.instance, b = I.buildChartData; let off = 0; performance.now = () => { const x = p() + off; off = 0; return x; };
                I.buildChartData = function(...a) { I.buildChartData = b; b.apply(this, a); off = 3 * 3600e3; }; I.updateHistory(); })()`);
            await sleep(t, 3 * H); const n = await t.E('__ws.length'); await t.page.clock.fastForward(26e3); await t.E(`setState('sensor.power', 777)`); await t.wait(1000); await t.page.clock.fastForward(26e3); await t.wait(1500); if( await t.E('__ws.length') === n ) throw new Error('not refreshed'); }],
        ['a finger on a graph, its release never told', async t => { const p = await t.E('graphPtAt(0, 0.5)'); await t.page.mouse.move(p.x, p.y); await t.page.mouse.down(); await t.page.mouse.move(p.x + 5, p.y, { steps: 2 }); await sleep(t, 3 * H);
            await t.E(`window.dispatchEvent(new Event('blur'))`); await t.page.mouse.up(); await t.page.mouse.move(5, 5); }],
    ].map(([name, fn]) => async () => { const t = await open(); await t.step(`asleep 3 hours ${name}`, async () => { await back(t); await fn(t); for( let k = 0; k < 3; k++ ) { const r = await back(t, 3); if( r === true ) return true; await t.page.clock.fastForward(61e3); } return back(t); }); await close(t); });
    const making = async () => {
        const t = await open({ lost: 'frontend/get_user_data' }); await t.step('asleep 3 hours while the card is made, its saved state asked', async () => { await sleep(t, 3 * H); await t.E('MOCK.lost = null'); for( let k = 0; k < 3; k++ ) { await t.wait(800); await t.page.clock.fastForward(12e3); } return back(t); }); await close(t);
    };
    const twice = async () => {
        const t = await open({ fail: ['frontend/get_user_data'] }); await t.step('its saved state still asked, the card let go off the page, then back: made once, never by the one let go too', async () => {
            await t.E('window.__first = el.instance, window.__host = el.parentNode, el.remove()'); await t.page.clock.fastForward(11 * 60e3); await t.E('__host.appendChild(el)'); await t.wait(500); await t.E('MOCK.fail = []');
            for( let k = 0; k < 3; k++ ) { await t.page.clock.fastForward(61e3); await t.wait(500); }
            await sleep(t, 1000); const x = await back(t), r = await t.E(`({ again: el.instance !== __first, first: __first.graphs.length, shown: el.querySelectorAll('#graphlist canvas').length, graphs: el.instance.graphs.length })`);
            return x === true && r.again && !r.first && r.shown === r.graphs ? true : JSON.stringify({ x, ...r }); }); await close(t);
    };
    const frozen = async () => {
        const t = await open(); await t.step('the page frozen by the browser (in the background), then resumed: values heard by nobody meanwhile asked', async () => {
            await back(t); const c = await t.page.context().newCDPSession(t.page); await c.send('Page.setWebLifecycleState', { state: 'frozen' }); await new Promise(r => setTimeout(r, 4000)); await c.send('Page.setWebLifecycleState', { state: 'active' }); await sleep(t, H); return back(t); }); await close(t);
    };
    const past = async () => {
        const t = await open(); await t.step('asleep 3 hours, a past window shown: left as it is', async () => {
            await back(t); await t.E('el.instance.stepDay(-1)'); await t.wait(800);
            const w0 = await t.E('el.instance.windowTimes()[1]'), auto = await t.E('el.instance.state.autoScroll'); await sleep(t, 3 * H); await t.wait(1500); const w1 = await t.E('el.instance.windowTimes()[1]'); return !auto && w0 === w1 ? true : JSON.stringify({ w0, w1, auto }); }); await close(t);
    };
    // Hidden 5 min, Home Assistant takes its dashboard off the page (partial-panel-resolver.ts), puts it back
    // once in front again — the card let go meanwhile (10 min) —, its connection maybe not back yet: no new state
    const offPage = [['a few minutes', 7 * 60e3], ['3 hours: the card let go', 3 * H]].flatMap(([name, ms]) => [false, true].map(lost => async () => {
        const t = await open(); await t.step(`asleep ${name}, taken off the page then put back${lost ? ', the connection lost: its graphs, their axes and legends there without waiting for it' : ' without any new state'}`, async () => {
            await back(t); await t.E('window.__host = el.parentNode, el.remove()'); await t.page.clock.fastForward(ms); if( lost ) await t.E(`MOCK.fail = ['${HISTORY}', 'recorder/statistics_during_period', 'recorder/list_statistic_ids', 'frontend/get_user_data', 'frontend/set_user_data']`);
            await t.E(`(()=>{ __host.appendChild(el); document.dispatchEvent(new Event('visibilitychange')); })()`); if( !lost ) return back(t); await t.wait(1500);
            const r = await t.E(`(()=>{ const I = el.instance, now = Date.now(); return { late: I && Math.round(( now - I.windowTimes()[1] ) / 1000), drawn: I?.graphs.filter(g => g.chart?.chartArea?.right > 0 && g.chart.legend.legendItems?.length).length }; })()`);
            if( !( r.drawn >= 2 && Math.abs(r.late) < 120 ) ) return JSON.stringify(r);
            await t.E('MOCK.fail = []'); for( let k = 0; k < 3; k++ ) { const x = await back(t, 2); if( x === true ) return true; await t.page.clock.fastForward(61e3); } return back(t); }); await close(t);
    }));
    const _left = [...offPage, ...asleep, ...during, making, twice, frozen, past];
    await Promise.all([0, 1, 2, 3].map(async () => { while( _left.length ) await _left.shift()(); }));
    return { passed, failed };
};
