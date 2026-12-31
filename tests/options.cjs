// The options at every level (card, entityOptions, graph, entity) with their synonyms, the
// curve interpolation (interpolation) and its Interpolation submenu (keyboard, mouse, touch,
// screen edges, shadow root), automatic refresh (on by default, at most one request every 2 s)
const { openCard } = require('./lib.cjs');

const card = (o) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...o });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    // ── The values of a list (history-options.js oneOf), on their own — no browser ──
    {
        const { normalizeOptions } = await import('../src/history-options.js');
        const step = (name, fn) => {
            let res;
            try { res = fn(); } catch( ex ) { res = 'EXCEPTION ' + ex.message; }
            if( res === true ) passed++; else failed++;
            console.log((res === true ? '  ✓ ' : '  ✗ ') + name + (res === true ? '' : '  -> ' + res));
        };
        // (what the console is told meanwhile)
        const warned = fn => { const w = [], _w = console.warn; console.warn = (...a) => w.push(a.join(' ')); try { fn(); } finally { console.warn = _w; } return w; };
        step('a value of a list: its case and spaces ignored, its synonyms kept — flat, in a block (uiLayout.interval, statistics.mode too), in a list of values, look', () => {
            const o = normalizeOptions({ look: 'Mini', lineMode: 'Curves', interpolation: ' B-Spline ', yAxis: 'Secondary', showMinMax: 'Both', legendVisible: 'AUTO',
                                 labelsLeft: 'Hover', showStats: ['Min', 'AVG'], aggregateFunc: 'MAX', interval: 'Daily',
                                 tooltip: { size: 'SLIM' }, uiLayout: { toolbar: 'Top' }, cursor: { types: ['Line', 'timeline'] } });
            const r = JSON.stringify([o.lineMode, o.interpolation, o.yAxis, o.showMinMax, o.legendVisible, o.labelsLeft, o.showStats, o.aggregateFunc, o.interval,
                                      o.tooltip.size, o.uiLayout.toolbar, o.uiLayout.selector, o.cursor.types, o.showGrid]);
            const n = normalizeOptions({ uiLayout: { interval: ' HIDE' }, statistics: { mode: 'Max' } });
            return r === JSON.stringify(['curves', 'bspline', 'right', 'all', 'auto', 'hover', ['min', 'average'], 'max', 2, 'slim', 'top', 'hide', ['line', 'timeline'], false])
                && n.uiLayout.interval === 'hide' && n.statistics.mode === 'max' ? true : r + ' ' + JSON.stringify(n);
        });
        step('an unknown value: left out (the option\'s default), with a warning in one form — once, however often it\'s read', () => {
            let o;
            const w = warned(() => { for( let i = 0; i < 3; i++ ) o = normalizeOptions({ lineMode: 'wavy', alignHeader: 'middle', showStats: ['min', 'mean'] }); });
            const want = ['history-explorer-card: alignHeader: "middle" — unknown value, ignored — expected default, left, right, center',
                          'history-explorer-card: lineMode: "wavy" — unknown value, ignored — expected smart, curves, lines, stepped',
                          'history-explorer-card: showStats: "mean" — unknown value, ignored — expected min, average, max'];
            return o.lineMode === undefined && o.alignHeader === undefined && JSON.stringify(o.showStats) === '["min"]' && JSON.stringify(w) === JSON.stringify(want)
                ? true : JSON.stringify({ o, w });
        });
        step('a boolean where a number is expected: no number (true was read as 1), the option\'s default', () => {
            let o;
            warned(() => { o = normalizeOptions({ pointsPerHour: true, sizePoints: true, rounding: true, barSpacing: false, valueFactor: true, ymin: true }); });
            const kept = Object.entries(o).filter(([, v]) => typeof v === 'number' || v === true);
            return kept.length === 0 ? true : JSON.stringify(kept);
        });
        step('arrowLength: a number from 0 to 100 — out of it, kept within, with a warning —, or an entity; arrowMax: as ymax (~: soft)', () => {
            let a, b, c, d;
            const w = warned(() => { a = normalizeOptions({ arrowLength: 150, arrowMax: '~20' }); b = normalizeOptions({ arrowLength: 'sensor.wind_speed' });
                                     c = normalizeOptions({ arrowLength: '30', arrowMax: 12 }); d = normalizeOptions({ arrowLength: 'fast' }); });
            const r = JSON.stringify([a.arrowLength, a.arrowMax, b.arrowLength, c.arrowLength, c.arrowMax, d.arrowLength, w.length]);
            return r === JSON.stringify([100, { soft: 20 }, 'sensor.wind_speed', 30, 12, undefined, 2]) ? true : r + ' ' + JSON.stringify(w);
        });
        step('fill: a value (true, false, fade, a color), thresholds giving one, on the value or another entity\'s, or an entity holding one', () => {
            const f = v => JSON.stringify(normalizeOptions({ fill: v }).fill);
            const r = [f('Fade'), f({ 0: false, 20: 'fade', 30: '#ff0000' }), f({ entity: 'climate.salon', heating: true, default: false }), f('sensor.fill_now')];
            const want = ['"fade"', '{"thresholds":[[0,false],[20,"fade"],[30,"#ff0000"]],"states":{}}',
                          '{"thresholds":[],"states":{"heating":"light"},"default":false,"entity":"climate.salon"}', '"sensor.fill_now"'];
            return JSON.stringify(r) === JSON.stringify(want) ? true : JSON.stringify(r);
        });
        step('fill: light (true its alias) and solid, as values and given by thresholds; arrowLength: thresholds giving a length', () => {
            const f = v => JSON.stringify(normalizeOptions({ fill: v }).fill);
            const r = [f('light'), f('Solid'), f(true), f({ 0: 'light', 10: 'solid' }), JSON.stringify(normalizeOptions({ arrowLength: { entity: 'sensor.power', 0: 20, 500: 80 } }).arrowLength)];
            const want = ['"light"', '"solid"', '"light"', '{"thresholds":[[0,"light"],[10,"solid"]],"states":{}}', '{"thresholds":[[0,20],[500,80]],"states":{},"entity":"sensor.power"}'];
            return JSON.stringify(r) === JSON.stringify(want) ? true : JSON.stringify(r);
        });
    }

    // ── An entity's options at every level: on a graph, on the card ──
    {
        const t = await openCard(card({ process: 'state * 2', graphs: [
            { type: 'line', hidden: true, scale: 0.5, fixedValue: true, legendVisible: false, entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2', legendVisible: true }] },
            { type: 'line', circular: false, process: 'state', legendVisible: 'auto', entities: [{ entity: 'sensor.wind' }] },
            { type: 'line', entities: [{ entity: 'sensor.tank' }] } ] }), { mock: { series: true } });
        await t.wait(1200);
        const r = await t.E(`el.instance.graphsInDisplayOrder().map(g=>[g.chart.options.legend.display, g.chart.data.datasets.map(d=>d.legendHidden),
            g.entities.map(e=>[e.hidden, e.scale, e.fixedValue, e.process, e.circular])])`);
        await t.step('hidden, scale, fixedValue, legendVisible on a graph; process on the card, circular on a graph — every curve of it, its own winning', async () => {
            const want = [[true, [true, false], [[true, 0.5, true, 'state * 2', null], [true, 0.5, true, 'state * 2', null]]],
                          [false, [false], [[null, null, false, 'state', false]]],
                          [true, [false], [[null, null, false, 'state * 2', null]]]];
            return JSON.stringify(r) === JSON.stringify(want) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Every level, every spelling ──
    let t = await openCard(card({
        interpolation: 'makima', ylock: true, height: 300, showSamples: 3,
        entityOptions: [{ match: 'sensor.rain', interpolation: 'steffen', width: 5 }],
        graphs: [
            { type: 'line', lineMode: 'curves', interpolation: 'catmull-rom', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2', interpolation: 'monotone', lineWidth: 4 }] },
            { type: 'line', options: { ylock: false, height: 200 }, entities: [{ entity: 'sensor.rain', stacked: true }] },
            { type: 'line', entities: [{ entity: 'sensor.wind', height: 222, ystepsize: 45 }] }] }), { mock: { series: true } });
    const graphs = () => t.E(`el.instance.graphs.map(g=>({ ylock:!!g.graphConfig.ylock, h:g.graphHeight, step:g.chart.options.scales.yAxes[0].ticks.stepSize, stacked:!!g.chart.options.scales.yAxes[0].stacked,
        ds:g.chart.data.datasets.map(d=>[d.entity_id.split('.')[1],d.hecInterpolation,d.borderWidth,d.pointRadius].join(':')).join(',') }))`);
    const g = await graphs();
    await t.step('interpolation: entity → graph (flat on it) → entityOptions → card, synonyms accepted', async () => {
        const v = g.map(x => x.ds).join(' | ');
        return v === 'power:catmullrom:2:3,power2:monotone:4:3 | rain:steffen:5:3 | wind:makima:2:3' ? true : v;
    });
    await t.step('graph options from the card, the graph or an entity: ylock, height, stacked, ystepsize', async () => {
        const v = g.map(x => [x.ylock, x.h, x.stacked, x.step ?? '-'].join(':')).join(' | ');
        return v === 'true:300:false:- | false:200:true:- | true:222:false:45' ? true : v;
    });
    await t.step('automatic refresh is on by default', async () => (await t.E('el.instance.pconfig.refreshEnabled')) === true || 'off');
    await t.step('ylock: a drag on the Y axis changes nothing on a graph with ylock, it pans the one without', async () => {
        const drag = async gi => { const y0 = await t.E(`yRange(${gi})`); const p = await t.E(`yaPt(${gi},0.5)`);
            await t.drag(p, { x: p.x, y: p.y + 60 }); await t.wait(300); return y0.join() === (await t.E(`yRange(${gi})`)).join(); };
        const r = [await drag(0), await drag(1)];
        return r[0] === true && r[1] === false ? true : JSON.stringify({ lockedUnchanged: r[0], freeUnchanged: r[1] });
    });
    done(await t.close());

    // ── The Interpolation submenu ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', lineMode: 'smart' }, { entity: 'sensor.power2', lineMode: 'lines' }] }] }), { height: 900 });
    const menu = `[...el.querySelector('#et_0').querySelectorAll('a')].filter(a=>a.style.display!=='none').map(a=>a.textContent.trim()+(a.style.fontWeight==='bold'?'*':'')).join(' | ')`;
    const sub = `(()=>{const m=el.querySelector('#et_0_interp_sub'); return m.style.display==='none'?'closed':[...m.querySelectorAll('a')].map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | ');})()`;
    const ds = `el.instance.graphs[0].chart.data.datasets.map(d=>d.hecInterpolation).join(',')`;
    await t.step('a smart curve\'s curve menu offers Interpolation, after Display', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        const v = await t.E(menu); return /^Display ▸\* \| Appearance ▸ \| Interpolation ▸/.test(v) ? true : v;
    });
    await t.step('keyboard: ← back to the menu, ↓ ↓ ↓ onto Interpolation, → opens the submenu, the algorithm in use in bold', async () => {
        for( const k of ['ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight'] ) await t.page.keyboard.press(k);
        await t.wait(200);
        const v = await t.E(sub); return v === 'Monotone* | Steffen | Makima | Catmull-Rom | B-spline' ? true : v;
    });
    await t.step('Escape goes back to the curve menu, still open', async () => {
        await t.page.keyboard.press('Escape'); await t.wait(300);
        const v = await t.E(sub); const m = await t.E(`el.querySelector('#et_0').style.display`);
        return v === 'closed' && m === 'block' ? true : v + ' / ' + m;
    });
    await t.step('Enter reopens it; ↓ ↓ Enter picks Steffen, saved with the entity, both menus closed half a second later', async () => {
        await t.page.keyboard.press('Enter'); await t.wait(200);
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('Enter'); await t.wait(900);
        const d = await t.E(ds); const p = await t.E(`el.instance.store.find('sensor.power')?.interpolation`);
        const m = await t.E(`el.querySelector('#et_0').style.display+'/'+el.querySelector('#et_0_interp_sub').style.display`);
        return d.startsWith('steffen') && p === 'steffen' && m === 'none/none' ? true : [d, p, m].join(' ; ');
    });
    await t.step('mouse: click Interpolation, then Makima', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        await t.E(`el.querySelector('#et_0_interp').click()`); await t.wait(200);
        const v = await t.E(sub);
        await t.E(`el.querySelector('#et_0_algo_makima').click()`); await t.wait(300);
        const d = await t.E(ds);
        return v.startsWith('Monotone | Steffen*') && d.startsWith('makima') ? true : v + ' ; ' + d;
    });
    await t.step('no Interpolation for a straight line', async () => {
        await t.longPress(await t.E('legendPt(0,1)'));
        const v = await t.E(menu); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape');
        return !/Interpolation/.test(v) ? true : v;
    });
    done(await t.close());

    // ── Entities added from the UI: the card's default, a menu choice kept after a reload ──
    t = await openCard(card({ cardName: 'p', interpolation: 'steffen', graphs: [] }), { height: 900 });
    const all = `el.instance.graphs.map(g=>g.chart.data.datasets.map(d=>d.entity_id.split('.')[1]+':'+d.hecInterpolation).join(',')).join(' | ')`;
    await t.step('entities added from the UI follow the card\'s interpolation', async () => {
        await t.E(`(()=>{ const I=el.instance; I.addCurves(['sensor.power','sensor.rain'], 'line', 'smart'); })()`);
        await t.wait(1500); const v = await t.E(all); return /power:steffen/.test(v) && /rain:steffen/.test(v) ? true : v;
    });
    await t.step('a Interpolation choice is kept after a reload', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        await t.E(`el.querySelector('#et_0_interp').click()`); await t.wait(200);
        await t.E(`el.querySelector('#et_0_algo_makima').click()`); await t.wait(800);
        const before = await t.E(all);
        await t.page.reload(); await t.wait(3500);
        const after = await t.E(all);
        return /makima/.test(before) && after === before ? true : before + ' => ' + after;
    });
    await t.step('a Tooltip choice is kept after a reload', async () => {
        const modes = `JSON.stringify(el.instance.graphs.flatMap(g=>g.entities.map(e=>[e.largeChartTooltip ?? null, e.largeScreenTooltip, el.instance.tooltipBehaviorOf(e)])))`;
        await t.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.setCurvesTooltip([{ g: g, curves: g.entities }], 'nearest'); })()`); await t.wait(800);
        const before = await t.E(modes);
        await t.page.reload(); await t.wait(3500);
        const after = await t.E(modes);
        return /\[null,"nearest","nearest"\]/.test(before) && after === before ? true : before + ' => ' + after;
    });
    done(await t.close());

    // ── The info panel: same submenu, `interpolation` in its configuration ──
    t = await openCard({}, { page: 'panel.html', panel: { lineMode: 'curves', interpolation: 'steffen' }, mock: { series: true }, height: 800 });
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    await t.step('info panel: the Interpolation submenu, from its configuration\'s interpolation', async () => {
        await t.E(`inst()._this.querySelector('#tf_0').click()`); await t.wait(300);
        await t.E(`inst()._this.querySelector('#et_0_interp').click()`); await t.wait(300);
        const v = await t.E(`[...inst()._this.querySelectorAll('#et_0_interp_sub a')].map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | ')`);
        await t.E(`inst()._this.querySelector('#et_0_algo_catmullrom').click()`); await t.wait(300);
        const d = await t.E(`inst().graphs[0].chart.data.datasets[0].hecInterpolation`);
        return v === 'Monotone | Steffen* | Makima | Catmull-Rom | B-spline' && d === 'catmullrom' ? true : v + ' ; ' + d;
    });
    done(await t.close());

    // ── The submenu at the edges of the screen, inside a shadow root (as in Home
    // Assistant), on a touch screen; the load of the automatic refresh ──
    const LINE = { graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', lineMode: 'smart' }, { entity: 'sensor.power2', lineMode: 'curves' }] }] };
    // Boxes of the curve menu, its Interpolation item and the submenu, and the viewport
    const boxes = (R = 'el') => `(()=>{ const q=s=>${R}.querySelector(s).getBoundingClientRect().toJSON();
        return { m:q('#et_0'), i:q('#et_0_interp'), s:q('#et_0_interp_sub'), vw:innerWidth, vh:innerHeight }; })()`;
    const inView = b => b.left >= 0 && b.top >= 0 && b.right <= b.vw + 0.5 && b.bottom <= b.vh + 0.5;
    const openAt = (x, y) => `(()=>{ const I=el.instance; const g=I.graphs[0]; I.showEntityCurveMenu(0, 'sensor.power', g, { from: 'label', clientX: ${x}, clientY: ${y} }); I._openFirstSubmenu(I._curveMenu(0), 'interp'); })()`;

    // ── Position ──
    t = await openCard(card(LINE), { height: 700 });
    // Over the menu, level with its item, right edges aligned: no room taken beside the menu
    const overMenu = b => Math.abs(b.s.right - b.m.right) < 1 && Math.abs(b.s.top - b.i.top) < 1 && b.s.left >= b.m.left;
    await t.step('in the middle: the submenu over the menu, level with its item, right edges aligned', async () => {
        await t.E(openAt(300, 200)); await t.wait(200);
        const b = await t.E(boxes());
        const ok = overMenu(b) && inView({ ...b.s, vw: b.vw, vh: b.vh });
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape');
        return ok ? true : JSON.stringify(b);
    });
    await t.step('at the right edge: menu and submenu within the viewport, the submenu still over the menu', async () => {
        await t.E(openAt('innerWidth - 20', 200)); await t.wait(200);
        const b = await t.E(boxes());
        const ok = inView({ ...b.m, vw: b.vw, vh: b.vh }) && inView({ ...b.s, vw: b.vw, vh: b.vh }) && overMenu(b);
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape');
        return ok ? true : JSON.stringify(b);
    });
    await t.step('at the bottom edge: menu and submenu within the viewport', async () => {
        await t.E(openAt(300, 'innerHeight - 10')); await t.wait(200);
        const b = await t.E(boxes());
        const ok = inView({ ...b.m, vw: b.vw, vh: b.vh }) && inView({ ...b.s, vw: b.vw, vh: b.vh });
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape');
        return ok ? true : JSON.stringify(b);
    });
    done(await t.close());

    // ── Inside a shadow root, as in Home Assistant ──
    t = await openCard(card(LINE), { height: 700 });
    await t.E(`(()=>{ const host=document.createElement('div'); document.body.prepend(host); const sr=host.attachShadow({mode:'open'}); sr.appendChild(el); })()`);
    await t.wait(2500);
    await t.step('in a shadow root: focus moves to the submenu, both stay open; keyboard choice applied', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        for( const k of ['ArrowLeft', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight'] ) await t.page.keyboard.press(k);
        await t.wait(500);   // (longer than the focusout check)
        const open = await t.E(`el.querySelector('#et_0').style.display + '/' + el.querySelector('#et_0_interp_sub').style.display`);
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('Enter');
        await t.wait(400);
        const d = await t.E(`el.instance.graphs[0].chart.data.datasets[0].hecInterpolation`);
        return open === 'block/block' && d === 'makima' ? true : open + ' ; ' + d;
    });
    await t.step('in a shadow root: mouse, item then algorithm', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        const i = await t.E(`(()=>{ const r=el.querySelector('#et_0_interp').getBoundingClientRect(); return {x:r.left+20,y:r.top+r.height/2}; })()`);
        await t.page.mouse.click(i.x, i.y); await t.wait(500);
        const open = await t.E(`el.querySelector('#et_0').style.display + '/' + el.querySelector('#et_0_interp_sub').style.display`);
        const a = await t.E(`(()=>{ const r=el.querySelector('#et_0_algo_catmullrom').getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}; })()`);
        await t.page.mouse.click(a.x, a.y); await t.wait(400);
        const d = await t.E(`el.instance.graphs[0].chart.data.datasets[0].hecInterpolation`);
        return open === 'block/block' && d === 'catmullrom' ? true : open + ' ; ' + d;
    });
    await t.step('in a shadow root: a click outside closes both menus', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        await t.E(`el.querySelector('#et_0_interp').click()`); await t.wait(200);
        await t.page.mouse.click(5, 690); await t.wait(500);
        const v = await t.E(`el.querySelector('#et_0').style.display + '/' + el.querySelector('#et_0_interp_sub').style.display`);
        return v === 'none/none' ? true : v;
    });
    done(await t.close());

    // ── Touch ──
    t = await openCard(card(LINE), { touch: true, height: 700 });
    await t.step('touch: long-press the label, tap Interpolation, tap Steffen', async () => {
        await t.touchLongPress(await t.E('legendPt(0,0)'));
        const i = await t.E(`(()=>{ const r=el.querySelector('#et_0_interp').getBoundingClientRect(); return {x:r.left+20,y:r.top+r.height/2}; })()`);
        await t.tap(i); await t.wait(500);
        const open = await t.E(`el.querySelector('#et_0_interp_sub').style.display`);
        const a = await t.E(`(()=>{ const r=el.querySelector('#et_0_algo_steffen').getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}; })()`);
        await t.tap(a); await t.wait(500);
        const d = await t.E(`el.instance.graphs[0].chart.data.datasets[0].hecInterpolation`);
        return open === 'block' && d === 'steffen' ? true : open + ' ; ' + d;
    });
    done(await t.close());

    // ── Automatic refresh: at most one history request every 2 s, never starved ──
    for( const showCurrentValues of [true, false] ) {
        t = await openCard(card({ showCurrentValues, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
        await t.wait(1500);
        const n = () => t.E(`__ws.filter(w=>w.type==='history/history_during_period' && Date.parse(w.start) > Date.now() - 2 * 3600e3).length`);
        await t.step(`refresh (showCurrentValues ${showCurrentValues}): a value changing every 0.5 s → one request every 2 s`, async () => {
            const n0 = await n();
            for( let i = 0; i < 20; i++ ) { await t.E(`setState('sensor.power', ${400 + i})`); await t.wait(500); }
            const k = (await n()) - n0;
            return k >= 4 && k <= 6 ? true : `${k} requests in 10 s`;
        });
        await t.step(`refresh (showCurrentValues ${showCurrentValues}): one change → one request, within 2 s, none after`, async () => {
            await t.wait(2500); const n0 = await n();
            await t.E(`setState('sensor.power', 999)`); await t.wait(2600);
            const n1 = await n(); await t.wait(3000); const n2 = await n();
            return n1 - n0 === 1 && n2 === n1 ? true : `${n1 - n0} then ${n2 - n1}`;
        });
        done(await t.close());
    }

    // ── The info panel refreshes the same way (same code as the card) ──
    t = await openCard({}, { page: 'panel.html', panel: {}, mock: { series: true }, height: 800 });
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    {
        const n = () => t.E(`__ws.filter(w=>w.type==='history/history_during_period' && Date.parse(w.start) > Date.now() - 2 * 3600e3).length`);
        await t.step('info panel refresh: a value changing every 0.5 s → one request every 2 s', async () => {
            const n0 = await n();
            for( let i = 0; i < 20; i++ ) { await t.E(`setState('sensor.power', ${400 + i})`); await t.wait(500); }
            const k = (await n()) - n0;
            return k >= 4 && k <= 6 ? true : `${k} requests in 10 s`;
        });
        await t.step('info panel refresh: one change → one request, within 2 s, none after', async () => {
            await t.wait(2500); const n0 = await n();
            await t.E(`setState('sensor.power', 999)`); await t.wait(2600);
            const n1 = await n(); await t.wait(3000); const n2 = await n();
            return n1 - n0 === 1 && n2 === n1 ? true : `${n1 - n0} then ${n2 - n1}`;
        });
    }
    done(await t.close());

    // ── tooltipBehavior: the default of smallScreenTooltip and largeScreenTooltip, at every
    // level; auto, the screen's own (a large one here: mixed) ──
    {
        const modes = async (cfg) => {
            const t = await openCard(card(cfg), { mock: { series: true } });
            const m = await t.E(`el.instance.graphs.map(g => g.chart.data.datasets.map(d => d.hecTooltip).join('+')).join(' | ')`);
            done(await t.close());
            return m;
        };
        const two = { graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] };
        const r = {
            none: await modes(two),
            auto: await modes({ ...two, tooltipBehavior: 'auto' }),
            card: await modes({ ...two, tooltip_behavior: 'Nearest' }),
            levels: await modes({ tooltipBehavior: 'all', entityOptions: { 'sensor.rain': { tooltipBehavior: 'selected' } },
                graphs: [{ type: 'line', options: { tooltipBehavior: 'nearest' }, entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }),
            explicit: await modes({ ...two, tooltipBehavior: 'nearest', largeScreenTooltip: 'all' }),
            entityWins: await modes({ tooltipBehavior: 'nearest', graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', tooltipBehavior: 'all' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }),
        };
        t = await openCard(card({}), { mock: { series: true } });
        await t.step('tooltipBehavior changes the default of largeScreenTooltip / smallScreenTooltip — absent or auto, theirs (mixed on a large screen); at every level and spelling; largeScreenTooltip set', async () =>
            r.none === 'mixed | mixed' && r.auto === 'mixed | mixed' && r.card === 'nearest | nearest' && r.levels === 'nearest | selected'
            && r.explicit === 'all | all' && r.entityWins === 'all | nearest' ? true : JSON.stringify(r));
        done(await t.close());
    }

    // ── small/largeChartTooltip, by the card's room, win over small/largeScreenTooltip, by the
    // window, when set — at any level, under any spelling; the menu sets the one giving the
    // mode where the card is ──
    {
        const modes = async (cfg, width) => {
            const t = await openCard(card(cfg), { mock: { series: true },
                init: width ? `document.addEventListener("DOMContentLoaded",()=>document.getElementById("host").style.width="${width}px");` : '' });
            const m = await t.E(`el.instance.graphs.map(g => g.chart.data.datasets.map(d => d.hecTooltip).join('+')).join(' | ')`);
            done(await t.close());
            return m;
        };
        const two = { graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] };
        const r = {
            chartWins: await modes({ ...two, largeScreenTooltip: 'all', largeChartTooltip: 'nearest' }),
            graphChart: await modes({ largeScreenTooltip: 'all', graphs: [{ type: 'line', options: { largeChartTooltip: 'selected' }, entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }),
            spellings: await modes({ tooltip: { largeChart: 'nearest' }, entityOptions: { 'sensor.rain': { large_chart_tooltip: 'all' } }, ...two }),
            smallCardScreen: await modes({ ...two, largeScreenTooltip: 'all', largeChartTooltip: 'selected' }, 400),
            smallCardChart: await modes({ ...two, largeScreenTooltip: 'all', smallChartTooltip: 'nearest' }, 400),
        };
        t = await openCard(card(two), { mock: { series: true } });
        await t.step('largeChartTooltip / smallChartTooltip (the card\'s room) win over largeScreenTooltip / smallScreenTooltip (the window) when set, at every level and spelling; a card under 600 px in a large window: smallChartTooltip, else largeScreenTooltip', async () =>
            r.chartWins === 'nearest | nearest' && r.graphChart === 'selected | all' && r.spellings === 'nearest | all'
            && r.smallCardScreen === 'all | all' && r.smallCardChart === 'nearest | nearest' ? true : JSON.stringify(r));
        await t.step('the menu sets the option giving the mode where the card is: no largeChartTooltip set, largeScreenTooltip alone', async () => {
            const v = await t.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.setCurvesTooltip([{ g: g, curves: g.entities }], 'all');
                const e=g.entities[0]; return [e.largeChartTooltip, e.largeScreenTooltip, e.smallChartTooltip, e.smallScreenTooltip, g.chart.data.datasets[0].hecTooltip].join(); })()`);
            // (each curve's options copied on it when it's added: its smallScreenTooltip the default, selected)
            return v === ',all,,selected,all' ? true : v;
        });
        done(await t.close());
        t = await openCard(card({ ...two, graphs: [{ ...two.graphs[0], options: { largeChartTooltip: 'selected' } }, two.graphs[1]] }), { mock: { series: true } });
        await t.step('largeChartTooltip set (on its graph): the menu sets the curve\'s own largeChartTooltip, its largeScreenTooltip untouched', async () => {
            const v = await t.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.setCurvesTooltip([{ g: g, curves: g.entities }], 'nearest');
                const e=g.entities[0]; return [e.largeChartTooltip, e.largeScreenTooltip, g.chart.data.datasets[0].hecTooltip].join(); })()`);
            // (its largeScreenTooltip copied when it's added: the default, mixed — untouched)
            return v === 'nearest,mixed,nearest' ? true : v;
        });
        done(await t.close());
    }

    // ── The options' base names (blocks with several options, camelCase) and their
    // synonyms: each old spelling giving the same value; the base name winning over it ──
    {
        const read = async (cfg) => {
            const t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }], ...cfg }), { mock: { series: true } });
            const v = await t.E(`(()=>{ const P=el.instance.pconfig, C=graphAt(0).graphConfig, k=el.instance.graphColors(C), d=graphAt(0).chart.data.datasets[0];
                return { size: C.tooltipSize, dur: C.tooltipShowDuration, colors: [C.showTooltipColorsLine, C.showTooltipColorsTimeline].join(), density: C.timeTickDensity,
                         grid: k.gridLines, cursor: k.cursorLine, local: [...(P.enablePersistence ?? [])].join(), multi: [...(P.enableMultidevicePersistence ?? [])].join(),
                         tip: d.hecTooltip }; })()`);
            done(await t.close());
            return v;
        };
        const base = await read({ tooltip: { size: 'slim', showDuration: true, showColorsLine: false, showColorsTimeline: false, largeScreen: 'all' },
            timeTicks: { density: 'low' }, uiColors: { gridLines: '#ff0000', cursorLine: '#00ff00' }, enablePersistence: ['range'], enableMultidevicePersistence: ['order'] });
        const old = await read({ tooltipSize: 'slim', tooltipShowDuration: true, showTooltipColorsLine: false, showTooltipColorsTimeline: false, largeScreenTooltip: 'all',
            timeTickDensity: 'low', uiColors: { gridlines: '#ff0000', cursorline: '#00ff00' }, enable_persistence: ['range'], enable_multidevice_persistence: ['order'] });
        const both = await read({ tooltip: { size: 'slim', largeScreen: 'all' }, tooltipSize: 'full', largeScreenTooltip: 'nearest', timeTicks: { density: 'low' }, timeTickDensity: 'highest',
            uiColors: { gridLines: '#ff0000', gridlines: '#0000ff' }, enablePersistence: ['range'], enable_persistence: ['order'] });
        const levels = [];
        for( const [where, cfg] of [['graph', { graphs: [{ type: 'line', options: { tooltip: { behavior: 'nearest' } }, entities: [{ entity: 'sensor.power' }] }] }],
                                    ['entity', { graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', tooltip: { largeScreen: 'nearest' } }] }] }],
                                    ['entityOptions', { entityOptions: { 'sensor.power': { tooltip: { behavior: 'nearest' } } } }]] )
            levels.push(where + ':' + (await read(cfg)).tip);
        t = await openCard(card({}), { mock: { series: true } });
        await t.step('an entity\'s persistence: its fields named as its options — lineWidth, a synonym —, never refused', async () => {
            const r = await t.E(`(()=>{ const f=v=>[...el.instance.resolveEntityPersistenceFields(v, 'enablePersistence')].sort().join(); return [f(['lineWidth']), f(['width']), f(['line_width', 'color', 'show_points']), f('entities').length > 100]; })()`);
            return JSON.stringify(r) === JSON.stringify(['width', 'width', 'color,showPoints,width', true]) ? true : JSON.stringify(r);
        });
        await t.step('the base names and their synonyms: tooltipSize, tooltipShowDuration, showTooltipColorsLine/Timeline, largeScreenTooltip — tooltip.size…, tooltip.largeScreen; timeTickDensity — timeTicks.density; uiColors.gridlines, cursorline — gridLines, cursorLine; enable_persistence, enable_multidevice_persistence — enablePersistence…: the same values, the base name winning; tooltip.behavior / largeScreen on a graph, an entity, in entityOptions', async () => {
            const same = JSON.stringify(base) === JSON.stringify(old);
            const wins = both.size === 'slim' && both.tip === 'all' && both.density === 'low' && both.grid === base.grid && both.local === 'range';
            const lv = levels.join() === 'graph:nearest,entity:nearest,entityOptions:nearest';
            return same && wins && lv && base.size === 'slim' && base.dur === true && base.colors === 'false,false' && base.density === 'low' && /255, ?0, ?0|ff0000/i.test(base.grid)
                && /0, ?255, ?0|00ff00/i.test(base.cursor) && base.tip === 'all' && base.local === 'range' && base.multi === 'order' ? true : JSON.stringify({ base, old, both, levels });
        });
        done(await t.close());
    }

    // ── The states' looks, the tooltip, the graph's looks, its header, its data, what's saved: at
    // every level (the two entities' graphs; the third one's, given nothing, as the card gives it) ──
    {
        const O = { stateColors: { on: '#010203' }, stateColorSeed: 7, stateTextMode: 'raw',
                    tooltip: { stateTextMode: 'hide', size: 'slim', showLabel: false, showDuration: true, showColorsLine: false, showColorsTimeline: false },
                    labelsVisible: false, timelineBarHeight: 10, timelineBarSpacing: 70, labelAreaWidth: 90, uiLayout: { interval: 'hide' },
                    height: 123, uiColors: { closeButton: '#445566', gridLines: '#112233', cursorLine: '#223344', labels: '#334455' },
                    showName: true, showIcon: true, icon: 'mdi:abacus', alignHeader: 'left', alignIcon: 'left', alignState: 'right', fontSize: 31, fontSizeHeader: 17,
                    nameAdaptiveColor: true, iconAdaptiveColor: true, showState: true,
                    statistics: { enabled: false, force: true, period: 'day' }, timeTicks: { density: 'highest', dateFormat: 'short' }, csv: { exportAttributes: true }, combineSameUnits: true, enablePersistence: ['color'], enableMultidevicePersistence: ['fill'] };
        const A = [{ entity: 'binary_sensor.a' }, { entity: 'sensor.power' }, { entity: 'sensor.rain' }], T = ['timeline', 'line', 'bar'];
        const _g = (k, own = {}, ent = {}) => ({ type: T[k], ...own, entities: [{ ...A[k], ...ent }] }), plain = { type: 'line', entities: ['sensor.tank'] };
        const LEVELS = {
            card:          { ...O, enablePersistence: undefined, enableMultidevicePersistence: undefined, graphs: [0, 1, 2].map(k => _g(k)) },
            entityOptions: { entityOptions: Object.fromEntries(A.map(e => [e.entity, O])), graphs: [...[0, 1, 2].map(k => _g(k)), plain] },
            group:         { graphs: [{ ...O, group: [0, 1, 2].map(k => _g(k)) }, plain] },
            item:          { graphs: [...[0, 1, 2].map(k => _g(k, O)), plain] },
            entity:        { graphs: [...[0, 1, 2].map(k => _g(k, {}, O)), plain] },
        };
        for( const [level, cfg] of Object.entries(LEVELS) ) {
            t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', ...cfg }, { mock: { series: true }, height: 1500 });
            await t.wait(2000);
            await t.step(`the options at the level: ${level} — each one's effect${level === 'card' ? '' : ', the graph beside untouched'}`, async () => {
                const r = await t.E(`(()=>{ const I = el.instance, [tl, li, ba, no] = I.graphs, d = tl.chart.data.datasets[0], y = tl.chart.options.scales.yAxes[0], of = g => ({
                        colors: g.chart.options.tooltips.displayColors, label: g.chart.options.scales.yAxes[0].ticks.fontColor, grid: g.chart.options.scales.yAxes[0].gridLines.color,
                        cursor: g.chart.options.plugins.hecCursorLine.color, slim: g.chart.options.tooltips.hecFirstOnly, days: g.chart.options.scales.xAxes[0].time.displayFormats.day === 'D', step: g.chart.options.scales.xAxes[0].time.stepSize + g.chart.options.scales.xAxes[0].time.unit,
                        period: I._sources(g.entities[0].entity).map(x => x.kind).join(), head: I.graphDiv(g).querySelector('.hec-graph-header'),
                        stats: I._statisticsIds().includes(g.entities[0].entity), force: I.seriesHas(g.entities[0].entity, 'statisticsForce'), csv: I.seriesHas(g.entities[0].entity, 'exportAttributes'),
                        fits: !!g.graphConfig.combineSameUnits, saved: [...I._persistedFieldSets(g.entities[0], false).local].join(), synced: [...I._persistedFieldSets(g.entities[0], false).multi].join() });
                    const text = g => { const o = of(g), h = o.head; o.head = h.style.display === 'none' ? null : [h.style.justifyContent, h.style.fontSize, h.firstChild.className, h.querySelector('ha-icon')?.getAttribute('icon'),
                                                       !!h.querySelector('.hec-graph-name')?.style.color].join(); return o; };
                    const hash = v => I.getStateColor(d.domain, d.device_class, d.entity_id, v, d);
                    return { on: hash('on'), seed: hash('zorglub') === hash.call(0, 'zorglub') && d.stateColorSeed, block: [d.stateTextMode, d.tooltipStateTextMode].join(),
                             rows: [tl.chart.data.labels[0], y.barThickness, tl.graphHeight >= 34 + 70].join(), heights: [li.graphHeight, ba.graphHeight].join(), dur: / \\(/.test(tl.chart.options.tooltips.callbacks.label({ datasetIndex: 0, index: 0, xLabel: 'X' }, tl.chart.data)),
                             width: li.chart.options.scales.yAxes[0].hecWidth, name: /:/.test(li.chart.options.tooltips.callbacks.title([], li.chart.data)), interval: !!I.byId('bd-' + ba.id),
                             tl: text(tl), li: text(li), ba: text(ba), no: no ? { ...text(no), interval: no.graphConfig.intervalSelector } : null, values: li.chart.hecValues ?? null }; })()`);
                const want = o => o.colors === false && o.label === '#334455' && o.cursor === '#223344' && o.slim === true && o.days && o.step === '30minute' && o.period === 'history,5minute,day,week,month' && o.head === 'flex-start,17px,hec-graph-name,mdi:abacus,true'
                    && o.stats === false && o.force === true && o.csv === true && o.fits === true && ( level === 'card' || o.saved === 'color' && o.synced === 'fill' );
                const none = o => !o || o.colors === true && o.label !== '#334455' && o.grid !== '#112233' && o.cursor !== '#223344' && !o.slim && !o.days && o.step !== '30minute' && o.period === 'history,5minute,hour,day,week,month' && o.head === null && o.stats === true && !o.force && !o.csv && !o.fits && o.saved === '';
                return r.on === '#010203' && r.seed === 7 && r.block === 'raw,hide' && r.rows === ',6,true' && r.dur === true && r.heights === '123,147' && r.width === 90 && r.li.grid === '#112233' && !r.interval
                    && [r.tl, r.li, r.ba].every(want) && none(r.no) && ( level === 'card' ) === !r.no ? true : JSON.stringify(r);
            });
            done(await t.close());
        }
        t = await openCard(card({ exclude: 'sensor.power*', uiLayout: { interval: 'hide' }, stateColors: { on: '#010203' }, enablePersistence: 'none', enableMultidevicePersistence: 'none',
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.p*' }, { entity: 'sensor.tank' }] }, { type: 'bar', uiLayout: { interval: 'show' }, entities: [{ entity: 'sensor.rain' }] },
                     { type: 'timeline', stateColors: { on: '#040506' }, entities: [{ entity: 'binary_sensor.a' }] }] }), { mock: { series: true }, height: 1100 });
        await t.wait(1500);
        await t.step('exclude on the card: every wildcard\'s; a graph\'s own value over the card\'s — its interval selector shown again; a curve moved to another graph keeps its states\' colors', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, d = I.graphs[2]?.chart.data.datasets[0], e = I.graphs[2]?.entities[0];
                return { ids: I.graphs[0].entities.map(e => e.entity).join(), sel: !!I.byId('bd-' + I.graphs[1].id), own: d.stateColors.on, kept: I.resolveOption({ ...e, groupId: null, graphId: undefined }, 'stateColors').on }; })()`);
            return !/power/.test(r.ids) && /sensor\.tank/.test(r.ids) && r.sel && /4,\s*5,\s*6|#040506/.test(r.own) && r.kept === '#040506' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The statistics' period: each curve's own ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '3o', statistics: { period: 'day' }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank', statistics: { period: 'hour' } }] },
        { type: 'line', statistics: { period: 'week' }, entities: [{ entity: 'sensor.power2' }] },
        { type: 'bar', entities: [{ entity: 'sensor.power2', statistics: { period: 'hour' } }] }] }, { mock: { series: true }, height: 1500 });
    await t.wait(3000);
    await t.step('statistics.period, a curve\'s own: each entity\'s statistics of its period asked, never the others\'; an entity shown twice, the finest of both', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, p = id => [...new Set(window.__ws.filter(w => w.type === 'recorder/statistics_during_period' && w.ids.includes(id)).map(w => w.period))].sort().join();
            return { day: p('sensor.power'), hour: p('sensor.tank'), both: p('sensor.power2'), own: I._sources('sensor.power2').map(x => x.kind).join(),
                     drawn: I.graphs.every(g => g.chart.data.datasets[0].data.length > 20) }; })()`);
        return !/hour/.test(r.day) && /day/.test(r.day) && /hour/.test(r.hour) && /hour/.test(r.both) && r.own === 'history,5minute,hour,day,week,month' && r.drawn ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The info panel reads its configuration as the card does (same code) ──
    t = await openCard({}, { page: 'panel.html', panel: { lineMode: 'curve', ylock: true, showSamples: 3 }, mock: { series: true }, height: 800 });
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    await t.step('info panel config: lineMode alias, a graph option and a synonym at its root, as on the card', async () => {
        const v = await t.E(`(()=>{ const g=inst().graphs[0]; const d=g.chart.data.datasets[0]; return [inst().pconfig.cardOptions.lineMode, g.graphConfig.ylock, d.pointRadius].join(':'); })()`);
        return v === 'curves:true:3' ? true : v;
    });
    done(await t.close());

    return { passed, failed };
};
