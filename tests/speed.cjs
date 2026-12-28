// The time each action keeps the page busy, on a card like a real one (17 graphs, 36 entities, a week, statistics:
// the long tasks it makes, over 1.5 s): every final choice of the card's options menu, of a graph's and of a curve's
// menu (a fresh card for each menu, its Display section last), each menu opened; the pointer moved over a graph, the
// cursor line on every graph, with their tooltips. Budgets: a choice for a graph or a curve 400 ms, for the card (its
// graphs built again together) 1000 ms, a menu opened 100 ms, the pointer moved with the cursor line 100 ms in all
// (the graphs' tooltips opened as it comes) — a choice must never work everything out again for each graph, a move
// never draw a graph again; the window changed — a zoom, the range, '<' —: each graph drawn twice at most (once
// with its new time and data, once for the answers it brings), resized: four times at most. The loading in the
// background under way (each measure above holds it): the card's own time (a CPU profile, the mocked Home Assistant
// and the tests' cache check left out) — for the loading, 100 ms at most in one task; each menu opened, and 6 of its
// choices, within the same budgets
const { openCard } = require('./lib.cjs');

const ids = Array.from({ length: 33 }, (_, k) => 'sensor.s' + (k + 1));
const graphs = []; let k0 = 0;
for( const n of [4, 4, 3, 3, 1, 1, 1, 1, 3, 4, 1, 1, 5, 1] ) { graphs.push({ type: 'line', entities: ids.slice(k0, k0 + n).map(entity => ({ entity })) }); k0 += n; }
graphs.splice(1, 0, { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] });
graphs.splice(4, 0, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] });
graphs.splice(12, 0, { type: 'timeline', entities: [{ entity: 'binary_sensor.b' }] });
// (not a choice: a value typed or picked, a curve or graph moved or removed, an export, a panel opened, the settings)
const SKIP = /Cut|Delete|Separate|Merge|Pick|Choose|Entity|Add|Info|Export|Tests|Card ▸|Global ▸/;
const BUDGET = { card: 1000, graph: 400, curve: 400, yAxis: 600, open: 100, pointer: 100 };
// (a choice's: its menu's — a curve's Y axis lays the scales out again, every graph drawn again: its own)
const budgetOf = (menu, name) => menu !== 'card' && /Y axis ▸/.test(name) ? BUDGET.yAxis : BUDGET[menu];

// (the cache not checked against its rules, as every other suite does (lib.cjs): some 20 ms an answer, never spent
// outside the tests)
const UNCHECKED = 'window.__HEC_CHECK_CACHE=false;';

module.exports = async function()
{
    let passed = 0, failed = 0, t = null;
    const done = r => { passed += r.passed; failed += r.failed; };
    const fresh = async () => {
        if( t ) done(await t.close());
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: true }, graphs },
            { height: 1400, init: UNCHECKED, mock: { series: true, historyStep: 300, historyDays: 90, clones: 33 }, clock: '2026-11-20T15:07:00+01:00', timezone: 'Europe/Paris' });
        for( let i = 0; i < 240 && await t.E('el.instance.state.loading || el.instance._requests.length > 0'); i++ ) await t.wait(500);
        await t.wait(3000);
        // (the long tasks; a box's visible lines — its own, not a box under it —; a line clicked: a submenu's
        // only when its box isn't open already — a menu reopened soon opens the one it had open)
        await t.E(`(()=>{ window.__lt = []; new PerformanceObserver(l => { for( const e of l.getEntries() ) window.__lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: false });
            window.__busy = t0 => { const lt = window.__lt.filter(([s]) => s >= t0); return Math.round(lt.reduce((s, [, d]) => s + d, 0)); };
            window.__lines = id => { const b = el.querySelector('#' + id); return b ? [...b.querySelectorAll('a')].filter(a => a.offsetParent && a.closest('[id$="_sub"], #eo_0, #et_0') === b) : []; };
            window.__click = (id, k, final) => { const l = window.__lines(id), a = typeof k === 'string' ? l.find(x => x.id === k) : l[k]; if( !a ) return false;
                if( final || !a.id || !el.querySelector('#' + a.id + '_sub')?.offsetParent ) a.click(); return true; }; })()`);
    };
    // (the loading around the window in the background held — its answers drawn would count —, the
    // requests under way answered: the gestures measured alone)
    const quiet = async () => { for( let r = 0; r < 2; r++ ) { for( let i = 0; i < 60 && await t.E('el.instance._requests.length > 0'); i++ ) await t.wait(250);
        await t.E('el.instance._backgroundNext = Number.MAX_SAFE_INTEGER'); } await t.wait(1000); };
    const close = async () => { for( let i = 0; i < 4; i++ ) await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1395); await t.wait(300); };
    // (the loading in the background under way: the card's own time — a CPU profile's samples
    // whose nearest script is the card's, its cache's check for the tests (_checkCache) left out,
    // and the mocked Home Assistant's —; f run while it's taken → { total, task: the most in one
    // task, own: the total less the loading's — what the card does for it: asking, the answers —,
    // background: whether the loading in the background ran })
    const LOADING = new Set(['_background', '_askMissing', '_answered']);
    const cardTime = async f => {
        const cdp = await t.page.context().newCDPSession(t.page);
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
        await f();
        const { profile: p } = await cdp.send('Profiler.stop'); await cdp.detach();
        const byId = new Map(p.nodes.map(n => [n.id, n])), up = new Map(), owner = new Map();
        for( const n of p.nodes ) for( const c of n.children || [] ) up.set(c, n.id);
        const ownerOf = id => {
            if( owner.has(id) ) return owner.get(id);
            let o = 'other', check = false, bg = false, load = false;
            for( let c = id, script = null; c; c = up.get(c) ) {
                const f = byId.get(c).callFrame;
                if( f.functionName === '(idle)' ) { o = 'idle'; break; }
                if( f.functionName === '_checkCache' ) check = true;
                if( f.functionName === '_background' ) bg = true;
                if( LOADING.has(f.functionName) ) load = true;
                if( !script && f.url ) script = f.url;
                if( !up.get(c) ) o = script && script.endsWith('/history-explorer-card.js') && !check ? 'card' : 'other';
            }
            const r = { o, bg, load }; owner.set(id, r); return r;
        };
        let total = 0, loading = 0, task = 0, run = 0, background = false;
        p.samples.forEach((s, i) => {
            const { o, bg, load } = ownerOf(s), d = ( p.timeDeltas[i + 1] ?? 0 ) / 1000;
            if( o === 'idle' ) { task = Math.max(task, run); run = 0; return; }
            if( o === 'card' ) { total += d; run += d; background ||= bg; if( load ) loading += d; }
        });
        return { total: Math.round(total), own: Math.round(total - loading), loading: Math.round(loading), task: Math.round(Math.max(task, run)), background };
    };
    const openers = { card: async () => { await t.E(`el.querySelector('#bo_0').click()`); await t.wait(400); return 'eo_0'; },
                      graph: async () => { await t.longPress(await t.E('moPt(0)')); return 'et_0'; },
                      curve: async () => { await t.longPress(await t.E('legendPt(0,0)')); return 'et_0'; } };

    // (f measured by cardTime while the loading in the background is under way — a card fresh: it
    // loads for a few seconds, until the cache holds AHEAD_MAX_ROWS rows, card-history.js
    // _background —, its cache grown meanwhile; none grown: null)
    const underLoad = async f => {
        const n0 = await t.E('el.instance.cacheRows()'), r = await cardTime(f);
        return await t.E('el.instance.cacheRows()') > n0 ? r : null;
    };
    for( const [menu, open] of Object.entries(openers) ) {
        await fresh();
        // ── The loading in the background under way: a menu opened then; what the card does for the loading ──
        await t.step(`the ${menu}'s menu opened while the loading in the background is under way: the card's own time for it (the loading's left out), ${BUDGET.open} ms at most`, async () => {
            // (a CPU time, as the machine running the tests gives it: the median of 3 openings —
            // each closed after —, those the loading was under way for)
            const rs = [];
            for( let k = 0; k < 3; k++ ) { const r = await underLoad(async () => { await open(); await t.wait(600); }); await close(); if( r ) rs.push(r); }
            const r = rs.sort((a, b) => a.own - b.own)[rs.length >> 1];
            return r && r.own <= BUDGET.open ? true : JSON.stringify(rs.length ? rs : 'no loading under way');
        });
        if( menu === 'card' ) {
            // (a card fresh again: its loading ends some 9 s after it opens, the openings above take most of them)
            await fresh();
            await t.step(`the loading in the background (4 s): the card's own time, ${BUDGET.open} ms at most in one task`, async () => {
                const r = await underLoad(() => t.wait(4000));
                return r && r.background && r.task <= BUDGET.open ? true : JSON.stringify(r ?? 'no loading under way');
            });
        }
        await t.step(`the ${menu}'s menu opened: ${BUDGET.open} ms busy at most`, async () => {
            // (the loading around the window in the background held: the opening measured alone)
            await quiet(); await close(); await t.wait(400);
            const t0 = await t.E('performance.now()'); await open(); await t.wait(600);
            const busy = await t.E(`window.__busy(${t0})`);
            return busy <= BUDGET.open ? true : `${busy} ms`;
        });
        // (its choices: its sections' lines, and their submenus' — Display last: it changes the graphs)
        await close(); let root = await open();
        const secs = ( await t.E(`window.__lines('${root}').map(a => [a.textContent, a.id])`) ).sort((x, y) => /Display/.test(x[0]) - /Display/.test(y[0]));
        const choices = [];
        for( const [label, id] of secs ) {
            if( SKIP.test(label) || !label.endsWith('▸') ) continue;
            await close(); root = await open(); await t.E(`window.__click('${root}', '${id}', false)`); await t.wait(300);
            for( const [k1, [lab1, id1]] of ( await t.E(`window.__lines('${id}_sub').map(a => [a.textContent, a.id])`) ).entries() ) {
                if( SKIP.test(lab1) ) continue;
                if( !lab1.endsWith('▸') ) { choices.push({ name: `${label} ${lab1}`, path: [[root, id], [id + '_sub', k1]] }); continue; }
                await close(); root = await open(); await t.E(`window.__click('${root}', '${id}', false)`); await t.wait(250); await t.E(`window.__click('${id}_sub', ${k1}, false)`); await t.wait(300);
                for( const [k2, [lab2]] of ( await t.E(`window.__lines('${id1}_sub').map(a => [a.textContent, a.id])`) ).entries() )
                    if( !SKIP.test(lab2) && !lab2.endsWith('▸') ) choices.push({ name: `${label} ${lab1} ${lab2}`, path: [[root, id], [id + '_sub', k1], [id1 + '_sub', k2]] });
            }
        }
        await t.step(`every choice of the ${menu}'s menu: ${BUDGET[menu]} ms busy at most (a Y axis' side: ${budgetOf(menu, 'Y axis ▸')})`, async () => {
            const slow = [];
            let n = 0;
            for( const c of choices ) {
                await close(); await open();
                for( const [b, kk] of c.path.slice(0, -1) ) { await t.E(`window.__click('${b}', ${JSON.stringify(kk)}, false)`); await t.wait(250); }
                const [b, kk] = c.path.at(-1);
                const busy = await t.E(`(async()=>{ const t0 = performance.now(); if( !window.__click('${b}', ${JSON.stringify(kk)}, true) ) return null;
                    await new Promise(r => setTimeout(r, 1500)); return window.__busy(t0); })()`);
                // (none: a line gone — the graphs changed by a choice before it)
                if( busy === null ) continue;
                n++;
                if( busy > budgetOf(menu, c.name) ) slow.push(`${c.name}: ${busy} ms`);
            }
            return n >= 20 && !slow.length ? true : JSON.stringify({ measured: n, slow });
        });
        // (6 of its choices, over its sections, each on a card fresh again: the loading in the
        // background under way — it lasts a few seconds)
        const _sample = choices.filter((_, i) => i % Math.ceil(choices.length / 6) === 0), slow = [];
        let _n = 0;
        for( const c of _sample ) {
            await fresh(); await open();
            for( const [b, kk] of c.path.slice(0, -1) ) { await t.E(`window.__click('${b}', ${JSON.stringify(kk)}, false)`); await t.wait(250); }
            const [b, kk] = c.path.at(-1);
            let clicked = false;
            const r = await underLoad(async () => { clicked = await t.E(`window.__click('${b}', ${JSON.stringify(kk)}, true)`); await t.wait(1500); });
            if( !clicked ) continue;
            _n++;
            if( !r ) slow.push(`${c.name}: no loading under way`);
            else if( r.own > budgetOf(menu, c.name) ) slow.push(`${c.name}: ${JSON.stringify(r)}`);
        }
        await t.step(`${_sample.length} choices of the ${menu}'s menu while the loading in the background is under way: the card's own time for each (the loading's left out), ${BUDGET[menu]} ms at most (a Y axis' side: ${budgetOf(menu, 'Y axis ▸')})`, async () =>
            _n === _sample.length && !slow.length ? true : JSON.stringify({ measured: _n, slow }));
    }

    // ── The pointer moved over a graph: its tooltip following it; the cursor line on every graph — with their tooltips ──
    await fresh(); await quiet();
    await t.step(`the pointer moved along a curve (30 moves), its tooltip and its highlighted point following it: ${BUDGET.pointer} ms busy at most in all — the graph never drawn again for it`, async () => {
        await t.E(`(()=>{ const c = graphAt(0).chart; window.__draws = 0; const d = c.draw; c.draw = function() { window.__draws++; return d.apply(this, arguments); }; })()`);
        const pts = await t.E(`(()=>{ const c = graphAt(0).chart, r = c.canvas.getBoundingClientRect(), A = c.chartArea;
            return c.getDatasetMeta(0).data.map(p => p._view).filter(v => !v.skip && v.x > A.left + 20 && v.x < A.right - 20).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 30)) === 0).slice(0, 30)
                .map(v => ({ x: r.left + v.x, y: r.top + v.y })); })()`);
        await t.page.mouse.move(pts[0].x - 20, pts[0].y); await t.wait(500);
        const t0 = await t.E('performance.now()');
        for( const q of pts ) { await t.page.mouse.move(q.x, q.y); await t.wait(16); }
        await t.wait(500);
        const r = await t.E(`({ busy: window.__busy(${t0}), draws: window.__draws, tip: !!graphAt(0).chart.tooltip._hecHoverTooltipEl?.isConnected, active: graphAt(0).chart.active.length })`);
        await t.page.mouse.move(5, 5); await t.wait(500);
        return r.busy <= BUDGET.pointer && r.draws === 0 && r.tip && r.active > 0 ? true : JSON.stringify(r);
    });
    for( const [mode, tooltipMode] of [['the cursor line on every graph', 'auto'], ['the cursor line and the tooltips on every graph', 'all']] ) {
        // (the pointer coming over the graph opens every graph's tooltip at once — a task, once —: 100 ms in all
        // at most; a graph drawn again at each move, every graph's tooltips opened again at each move, past it)
        await t.step(`the pointer moved over a graph (30 moves), ${mode}: ${BUDGET.pointer} ms busy at most in all — no graph drawn again`, async () => {
            await t.E(`el.instance.setGraphsCursor(el.instance.graphs, { cursorMode: 'all', cursorTypes: ['all'], tooltipMode: '${tooltipMode}' })`);
            const p = await t.E('graphPtAt(0, 0.5)');
            await t.page.mouse.move(p.x - 200, p.y); await t.wait(500);
            const t0 = await t.E('performance.now()');
            for( let i = 0; i < 30; i++ ) { await t.page.mouse.move(p.x - 200 + i * 12, p.y); await t.wait(16); }
            await t.wait(500);
            const busy = await t.E(`window.__busy(${t0})`);
            return busy <= BUDGET.pointer ? true : `${busy} ms`;
        });
    }
    // ── The window changed: each graph drawn once with its new time and data, and once more at most for the
    // answers it brings (never first with the data it had) — resized: once at its new size, once with its
    // points worked out for it ──
    await fresh(); await quiet();
    await t.E(`(()=>{ window.__draws = 0; for( const g of el.instance.graphs ) { const c = g.chart, d = c.draw; c.draw = function() { window.__draws++; return d.apply(this, arguments); }; } })()`);
    const _n = await t.E('el.instance.graphs.length');
    const gestures = [
        ['the wheel (a zoom)', 2, async () => { const p = await t.E('graphPtAt(0, 0.5)'); await t.page.mouse.move(p.x, p.y); await t.page.keyboard.down('Control'); await t.page.mouse.wheel(0, -100); await t.page.keyboard.up('Control'); await t.page.mouse.move(5, 5); }],
        ["the toolbar's zoom +", 2, () => t.E(`el.querySelector('#b5_0').click()`)],
        ['the range menu (48 h)', 2, () => t.E(`chooseRange(48)`)],
        ["'<'", 2, () => t.E(`el.querySelector('#b1_0').click()`)],
        ['the card 200 px narrower', 4, () => t.E(`document.getElementById('host').style.width='800px'`)],
    ];
    for( const [name, per, f] of gestures )
        await t.step(`${name}: each graph drawn ${per} times at most`, async () => {
            await t.E('window.__draws = 0'); await f(); await t.wait(2000);
            const n = await t.E('window.__draws');
            return n <= per * _n ? true : `${n} draws for ${_n} graphs`;
        });
    done(await t.close());

    // ── An entity's submenu in the entity selector, its list holding 2 000 entities: opened at
    // once (its list's lines never measured one by one) ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', graphs: [] }, { mock: { series: true, clones: 2000 }, height: 900, init: UNCHECKED });
    await t.step('the entity selector of 2 000 entities: a type\'s submenu (its devices), a device\'s (its entities), then an entity\'s (its attributes), each over the one before, each opened within 200 ms', async () => {
        await t.page.click('#b7_0'); await t.wait(600);
        const ms = await t.E(`(()=>{ const I = el.instance, g = selGroup(0, 'climate.salon'); let t0 = performance.now();
            I.showGroupMenu(0, g); const type = Math.round(performance.now() - t0);
            t0 = performance.now(); selDevice(0, 'climate.salon').click(); const device = Math.round(performance.now() - t0);
            const a = el.querySelector('#es_0_series_more a[data-series="climate.salon"]'); t0 = performance.now(); a.click();
            return { type, device, entity: Math.round(performance.now() - t0), lines: el.querySelectorAll('#es_0_series a').length, attributes: el.querySelector('#es_0_series_more_more')?.style.display !== 'none' }; })()`);
        return ms.type <= 200 && ms.device <= 200 && ms.entity <= 200 && ms.attributes ? true : JSON.stringify(ms);
    });
    done(await t.close());
    return { passed, failed };
};
