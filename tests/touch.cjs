// Interactions with fingers (CDP touch: touch-action and native scrolling apply)
const { openCard, spanHours } = require('./lib.cjs');

const CFG = { type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
    graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }, { entity: 'sensor.rain' }] },
        { type: 'line', entities: [{ entity: 'sensor.watering_cycle' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] },
        { type: 'line', entities: [{ entity: 'sensor.days_to_watering' }] }] };

// A finger's press on selector s held: the card's own long press, then the browser's context
// menu — ms after the release (none: still held)
const heldPress = async (t, s, ms) => {
    const ev = k => `el.querySelector('${s}').dispatchEvent(new PointerEvent('${k}', { bubbles: true, composed: true, cancelable: true, pointerType: 'touch', pointerId: 5, isPrimary: true }));`;
    await t.E(ev('pointerdown')); await t.wait(900);
    await t.E(`(async()=>{ ${ms === undefined ? ev('contextmenu') + ev('pointerup') : `${ev('pointerup')} await new Promise(r => setTimeout(r, ${ms})); ${ev('contextmenu')}`} })()`);
    await t.wait(300);
};

module.exports = async function()
{
    // (the curves: a value every 3 hours over 4 days, around their state — points a tap can land
    // on, whatever the time, the window panned a day back too, whichever graph comes first)
    const _rows = v => Array.from({ length: 32 }, (_, k) => [k * 3 * 3600 + 1800, String(v * ( 0.95 + ( k % 4 ) * 0.03 ))]);
    const t = await openCard(CFG, { touch: true, height: 1300, scrollRoom: 2500,
        mock: { rows: { 'sensor.power': _rows(400), 'sensor.watering_cycle': _rows(3), 'sensor.days_to_watering': _rows(2) } } });
    const E = x => t.E(x);
    const step = (name, fn) => t.step(name, async () => { await t.scrollTop(); return fn(); });
    const lineGraph = async () => (await t.graphs()).findIndex(x => x.startsWith('l:'));

    // A vertical swipe starting on any interactive zone still scrolls the page
    const swipeScrolls = (name, ptExpr, probe) => step(name, async () => {
        const v0 = await probe(); const a = await E(ptExpr);
        await t.swipe(a, { x: a.x, y: a.y - 250 });
        const y = await t.scrollY(); const v1 = await probe();
        return y > 50 && v0 === v1 ? true : `scrollY=${y} ${v0} -> ${v1}`;
    });
    const order = async () => (await t.graphs()).join(' | ');
    await swipeScrolls('swipe up on a curve label scrolls the page, moves nothing', 'legendPt(0,1)', order);
    await swipeScrolls('swipe up on the Y axis scrolls the page, Y scale unchanged', 'yaPt(0,0.7)', async () => (await E('yRange(0)')).join());
    await swipeScrolls('swipe up on the move handle scrolls the page, order unchanged', 'moPt(1)', order);
    await swipeScrolls('swipe up on a timeline label scrolls the page, order unchanged', 'tlPt(2,1)', order);

    await step('tap a curve label hides it, tap again shows it', async () => {
        const a = await E('legendPt(0,1)');
        await t.tap(a); await t.wait(800); const g1 = (await t.graphs())[0];
        await t.wait(500);
        await t.tap(a); await t.wait(800); const g2 = (await t.graphs())[0];
        return /power_kw\(h\)/.test(g1) && !/\(h\)/.test(g2) ? true : `${g1} / ${g2}`;
    });
    await step('tap then drag a curve label reorders it, never split, page not scrolled', async () => {
        const g0 = await t.graphs(); const a = await E('legendPt(0,0)'); const c = await E('legendPt(0,2)');
        await t.tapDrag(a, { x: c.x + 5, y: c.y });
        const y = await t.scrollY(); const g1 = await t.graphs();
        // same graphs, the first one's curves only reordered (a double-tap would split one off)
        const same = (x, z) => [x, z].map(v => v.replace(/^.:|@.*$/g, '').split('+').sort().join()).reduce((p, q) => p === q);
        return g1.length === g0.length && g1[0] !== g0[0] && same(g1[0], g0[0]) && y === 0 ? true : `scrollY=${y} ${g0.join(' | ')} -> ${g1.join(' | ')}`;
    });
    await step('tap then drag a timeline label of a YAML graph: moved, never split', async () => {
        const n0 = (await t.graphs()).length; const i = (await t.graphs()).findIndex(x => x.startsWith('t:'));
        const s0 = (await t.graphs())[i]; const a = await E(`tlPt(${i},0)`); const c = await E(`tlDropPt(${i},1)`);
        await t.tapDrag(a, { x: c.x, y: c.y + 10 });
        const g1 = await t.graphs();
        return g1.length === n0 && g1[i] !== s0 ? true : `${s0} -> ${g1.join(' | ')}`;
    });
    await step('tap then drag on the Y axis pans the Y scale, page not scrolled', async () => {
        const r0 = await E('yRange(1)'); const a = await E('yaPt(1,0.5)');
        await t.tapDrag(a, { x: a.x, y: a.y + 60 });
        const y = await t.scrollY(); const r1 = await E('yRange(1)');
        return r0.join() !== r1.join() && y === 0 ? true : `scrollY=${y} y ${r0} -> ${r1}`;
    });
    await step('the magnifier: a finger\'s drag over the plot draws the same elastic box — the time and the Y axis zoomed to it, the mode ended', async () => {
        const li = await lineGraph();
        const win = () => E('[+new Date(el.instance.startTime), +new Date(el.instance.endTime)]');
        await E('el.instance.toggleZoom()');
        const w0 = await win(), y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.45)`);
        await t.swipe({ x: a.x - 40, y: a.y - 40 }, { x: a.x + 40, y: a.y + 50 });
        const w1 = await win(), y1 = await E(`yRange(${li})`), mode = await E('el.instance.state.zoomMode');
        await E(`graphAt(${li}).chart.hecSetYAxisLocked(false)`); await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await t.wait(600);
        return w1[1] - w1[0] < w0[1] - w0[0] && y1[1] - y1[0] < y0[1] - y0[0] && !mode ? true : JSON.stringify({ w0, w1, y0, y1, mode });
    });
    await step('tap then drag the move handle reorders graphs', async () => {
        const g0 = await t.graphs();
        await t.tapDrag(await E('moPt(3)'), await E('graphPtAt(0,0.2)'));
        const g1 = await t.graphs();
        return g1[0] !== g0[0] ? true : g1.join(' | ');
    });
    await step('tap then drag a timeline label reorders entities', async () => {
        const i = (await t.graphs()).findIndex(x => x.startsWith('t:'));
        const s0 = (await t.graphs())[i]; const a = await E(`tlPt(${i},1)`); const c = await E(`tlPt(${i},0)`);
        await t.tapDrag(a, { x: c.x, y: c.y - 10 });
        const s1 = (await t.graphs()).find(x => x.startsWith('t:'));
        return s1 !== s0 ? true : `${s0} -> ${s1}`;
    });
    await step('double-tap a YAML curve label splits it into a linked graph, every curve still shown', async () => {
        const g0 = await t.graphs(); const gi = g0.findIndex(x => /power/.test(x));
        await t.doubleTap(await E(`legendPt(${gi},0)`));
        const g1 = await t.graphs();
        return g1.length === g0.length + 1 && !g1.some(x => /\(h\)/.test(x)) ? true : `${g0.join(' | ')} -> ${g1.join(' | ')}`;
    });
    await step('tap the chain icon merges the linked graphs', async () => {
        const c = await E('chainShown()'); const gi = c.indexOf('1');
        if( gi < 0 ) return 'no chain icon: ' + c;
        const n0 = (await t.graphs()).length;
        await t.tap(await E(`chainPt(${gi})`)); await t.wait(1200);
        const n1 = (await t.graphs()).length;
        return n1 === n0 - 1 ? true : `graphs ${n0} -> ${n1}`;
    });
    await step('a double-tap whose second tap is on the next label: the first label\'s curve split off, then merged back by the chain', async () => {
        const g0 = await t.graphs(); const gi = g0.findIndex(x => /power/.test(x));
        const first = (await E(`el.instance.graphsInDisplayOrder()[${gi}].entities[0].entity`)).split('.')[1];
        await t.doubleTap(await E(`legendPt(${gi},0)`), await E(`legendPt(${gi},1)`));
        const g1 = await t.graphs(); const added = g1.find(x => !g0.includes(x) && !x.includes('+'));
        const ok = g1.length === g0.length + 1 && !!added && added.includes(first);
        const c = await E('chainShown()'); if( c.indexOf('1') >= 0 ) { await t.tap(await E(`chainPt(${c.indexOf('1')})`)); await t.wait(1200); }
        return ok && (await t.graphs()).length === g0.length ? true : `label 0: ${first}; ${g0.join(' | ')} -> ${g1.join(' | ')}`;
    });
    await step('tap then drag on the Y axis, the second press 20 px into the plot: the Y scale panned, page not scrolled', async () => {
        const r0 = await E('yRange(1)'); const a = await E('yaPt(1,0.5)'); const b = { x: a.x + 20, y: a.y };
        await t.tapDrag(a, { x: b.x, y: b.y + 60 }, b);
        const y = await t.scrollY(); const r1 = await E('yRange(1)');
        return r0.join() !== r1.join() && y === 0 ? true : `scrollY=${y} y ${r0} -> ${r1}`;
    });
    await step('long-press a curve label opens the curve menu', async () => {
        await t.touchLongPress(await E(`legendPt(${await lineGraph()},0)`));
        const open = await E('menuOpen()');
        await t.page.keyboard.press('Escape'); await t.tap({ x: 5, y: 5 }); await t.wait(400);
        return open ? true : 'menu not open';
    });
    await step('one-finger horizontal drag on the plot pans the time range', async () => {
        const t0 = await E('timeRange()'); const a = await E('graphPtAt(0,0.7)');
        await t.touch('touchStart', [a]); await t.wait(40); await t.touchMove(a, { x: a.x + 200, y: a.y }); await t.touch('touchEnd', []); await t.wait(900);
        const t1 = await E('timeRange()');
        return t0[0] !== t1[0] ? true : 'unchanged';
    });
    await step('tap then drag on the plot pans the time — the alias of a swipe: the canvas in touch-action none from the tap, the page not scrolled by the drag\'s vertical part; back to pan-y after the long-press duration', async () => {
        const a = await E('graphPtAt(0,0.7)'), ta = () => E('graphAt(0).chart.canvas.style.touchAction');
        await t.tap(a); await t.wait(80); const armed = await ta(); await t.wait(700); const after = await ta();
        const t0 = await E('timeRange()');
        await t.tapDrag(a, { x: a.x + 150, y: a.y - 200 });
        const t1 = await E('timeRange()'), y = await t.scrollY(); await t.wait(400); const end = await ta();
        return armed === 'none' && after === 'pan-y' && t0[0] !== t1[0] && y === 0 && end === 'pan-y' ? true : JSON.stringify({ armed, after, t0, t1, y, end });
    });
    await step('a tap then drag on the plot, then drags without a tap: each pans the time, the page never scrolled — the canvas alone armed again for twice the long-press duration after each, the zones as they are; back to pan-y after it', async () => {
        const a = await E('graphPtAt(0,0.7)'), ta = () => E('graphAt(0).chart.canvas.style.touchAction');
        const drag = async () => { await t.touch('touchStart', [a]); await t.wait(60); await t.touchMove(a, { x: a.x + 120, y: a.y - 150 }, 8); await t.touch('touchEnd', []); };
        await t.tap(a); await t.wait(120); const r = [await E('timeRange()')];
        await drag(); r.push(await E('timeRange()'));
        // (the zones — a label, the handle — as they are meanwhile: never armed by the pan)
        const zones = () => E(`['_hecLegendTouchEl','_hecLabelTouchEl','_hecMoveHandleTouchEl'].map(k => graphAt(0).chart[k]?.style.touchAction ?? '').filter(x => x).join()`);
        for( let i = 0; i < 2; i++ ) { await t.wait(600); const on = await ta(), z = await zones(); await drag(); r.push(await E('timeRange()')); if( on !== 'none' || z ) return `drag ${i + 2}: touch-action ${on}, zones ${z}`; }
        const y = await t.scrollY(); await t.wait(700); const still = await ta(); await t.wait(500); const end = await ta();
        const panned = r.every((x, i) => i === 0 || x[0] !== r[i - 1][0]);
        return panned && y === 0 && still === 'none' && end === 'pan-y' ? true : JSON.stringify({ r, y, still, end });
    });
    await step('two-finger vertical pinch zooms the Y axis, page not scrolled', async () => {
        const li = await lineGraph(); const r0 = await E(`yRange(${li})`);
        await t.pinch(await E(`graphPtAt(${li},0.6)`), { x: 0, y: -6 }, { x: 0, y: 6 }, 10);
        const r1 = await E(`yRange(${li})`); const y = await t.scrollY();
        return r0.join() !== r1.join() && y === 0 ? true : `y ${r0} -> ${r1} scrollY=${y}`;
    });
    await step('a pinch whose first finger lands on a curve is no tap: no tooltip once the second is down, the tooltip mode ended; a tap after it opens one again', async () => {
        const gi = await lineGraph();
        const st = () => E(`(()=>{ const c=graphAt(${gi}).chart, el=c.tooltip._hecHoverTooltipEl;
            return { mode: !!c._hecTooltipMode, active: c.active.length, tip: !!(el && el.isConnected && el.style.opacity !== '0') }; })()`);
        const p = await E(`pointPt(${gi},0.5)`), a2 = { x: p.x + 80, y: p.y + 30 };
        await t.touch('touchStart', [p]); await t.wait(120);
        await t.touch('touchStart', [p, a2]); await t.wait(80);
        for( let i = 1; i <= 6; i++ ) { await t.touch('touchMove', [{ x: p.x - 8 * i, y: p.y }, { x: a2.x + 8 * i, y: a2.y }]); await t.wait(40); }
        const during = await st();
        await t.touch('touchEnd', []); await t.wait(1200);
        const after = await st();
        const q = await E(`pointPt(${gi},0.3)`); await t.tap(q); await t.wait(500);
        const tapped = await st();
        return !during.mode && !during.tip && !after.mode && !after.tip && tapped.tip ? true : JSON.stringify({ during, after, tapped });
    });
    await step('a swipe starting on a curve is no tap: no tooltip, horizontal (the time moved) or vertical (the page scrolled)', async () => {
        const gi = await lineGraph();
        const st = () => E(`(()=>{ const c=graphAt(${gi}).chart, el=c.tooltip._hecHoverTooltipEl;
            return { mode: !!c._hecTooltipMode, active: c.active.length, tip: !!(el && el.isConnected && el.style.opacity !== '0') }; })()`);
        const swipe = async (dx, dy) => {
            const p = await E(`pointPt(${gi},0.5)`);
            await t.touch('touchStart', [p]); await t.wait(120);
            const pressed = await st();
            for( let i = 1; i <= 8; i++ ) { await t.touch('touchMove', [{ x: p.x + dx * i, y: p.y + dy * i }]); await t.wait(30); }
            const during = await st();
            await t.touch('touchEnd', []); await t.wait(800);
            return { pressed, during, after: await st() };
        };
        await t.tap(await E(`yaPt(${gi},0.5)`)); await t.wait(1300);   // (the tooltip a tap opened before: closed)
        const h = await swipe(-20, 0);
        const v = await swipe(0, -20);
        await t.page.evaluate(() => window.scrollTo(0, 0)); await t.wait(300);
        const none = r => !r.pressed.mode && !r.pressed.tip && !r.during.mode && !r.during.tip && !r.after.mode && !r.after.tip;
        return none(h) && none(v) ? true : JSON.stringify({ h, v });
    });
    await step('pinch: fingers apart horizontally zoom the time in (by zoom steps)', async () => {
        const t0 = await E('timeRange()');
        await t.pinch(await E(`graphPtAt(${await lineGraph()},0.6)`), { x: -10, y: 0 }, { x: 10, y: 0 });
        const t1 = await E('timeRange()');
        return spanHours(t1) < spanHours(t0) && (await t.scrollY()) === 0 ? true : `${spanHours(t0)}h -> ${spanHours(t1)}h`;
    });
    await step('pinch: fingers together horizontally zoom the time out', async () => {
        const t0 = await E('timeRange()');
        await t.pinch(await E(`graphPtAt(${await lineGraph()},0.6)`), { x: 4, y: 0 }, { x: -4, y: 0 }, 10);
        const t1 = await E('timeRange()');
        return spanHours(t1) > spanHours(t0) ? true : `${spanHours(t0)}h -> ${spanHours(t1)}h`;
    });
    await step('pinch: two fingers moving right pan the time (same span)', async () => {
        const t0 = await E('timeRange()');
        await t.pinch(await E(`graphPtAt(${await lineGraph()},0.6)`), { x: 12, y: 0 }, { x: 12, y: 0 });
        const t1 = await E('timeRange()');
        return Date.parse(t1[0]) < Date.parse(t0[0]) && Math.abs(spanHours(t1) - spanHours(t0)) < 0.01 ? true : `${t0.join(' / ')} -> ${t1.join(' / ')}`;
    });
    await step('pinch: two fingers moving down pan the Y axis (content follows), page not scrolled', async () => {
        const li = await lineGraph(); const r0 = await E(`yRange(${li})`);
        await t.pinch(await E(`graphPtAt(${li},0.5)`), { x: 0, y: 4 }, { x: 0, y: 4 }, 8);
        const r1 = await E(`yRange(${li})`);
        return r1[0] > r0[0] && r1[1] > r0[1] && (await t.scrollY()) === 0 ? true : `y ${r0} -> ${r1} scrollY=${await t.scrollY()}`;
    });
    // (a pinch is never exactly horizontal, vertical or centred: the way it's mostly made in
    // first, another only beyond the dead band — 10 % of the plot area's smaller side)
    const unlockY = async li => E(`(()=>{ const c=graphAt(${li}).chart; if( c._hecYAxisLock ) c._hecToggleYAxisLock(); return c._hecYAxisLock; })()`);
    const band = li => E(`(()=>{ const a=graphAt(${li}).chart.chartArea; return 0.1*Math.min(a.right-a.left, a.bottom-a.top); })()`);
    // (a pinch of n steps from the graph's point at frac, from the default window, the Y axis
    // released: the window and the Y range after it)
    const pinchFrom = async (li, d1, d2, n, frac = 0.6) => {
        await E('(el.instance.setTimeRangeFromString(el.instance.pconfig.defaultTimeRange), el.instance.today())'); await unlockY(li); await t.wait(800);
        await t.pinch(await E(`graphPtAt(${li},${frac})`), d1, d2, n);
        return { t: (await E('timeRange()')).map(Date.parse), y: await E(`yRange(${li})`), locked: !!(await E(`graphAt(${li}).chart._hecYAxisLock`)) };
    };
    const span = r => r.t[1] - r.t[0];
    await step('pinch rather horizontal (a little vertical too): the time zoomed only, the Y axis untouched and not locked', async () => {
        const li = await lineGraph(); const r0 = await pinchFrom(li, { x: 0, y: 0 }, { x: 0, y: 0 }, 1);
        const r = await pinchFrom(li, { x: -10, y: 1 }, { x: 10, y: 1 }, 12);
        return span(r) < span(r0) && !r.locked ? true : JSON.stringify({ r0, r, band: await band(li) });
    });
    await step('pinch rather vertical (a little horizontal too): the Y axis zoomed only, the time span unchanged', async () => {
        const li = await lineGraph(); const r0 = await pinchFrom(li, { x: 0, y: 0 }, { x: 0, y: 0 }, 1);
        const r = await pinchFrom(li, { x: -0.5, y: -6 }, { x: 0.5, y: 6 }, 10);
        return r.locked && r.y.join() !== r0.y.join() && Math.abs(span(r) - span(r0)) < 60e3 ? true : JSON.stringify({ r0, r });
    });
    await step('pinch vertical near the top: zoomed around the fingers — the value under them stays under them (issue #142)', async () => {
        const li = await lineGraph();
        const at = () => E(`(()=>{ const g=graphAt(${li}), c=g.chart, r=g.canvas.getBoundingClientRect(), p=graphPtAt(${li},0.3); return c.scales['y-axis-0'].getValueForPixel(p.y-r.top); })()`);
        await E('(el.instance.setTimeRangeFromString(el.instance.pconfig.defaultTimeRange), el.instance.today())'); await unlockY(li); await t.wait(800);
        const v0 = await at(), r0 = await E(`yRange(${li})`);
        await t.pinch(await E(`graphPtAt(${li},0.3)`), { x: 0, y: -6 }, { x: 0, y: 6 }, 10);
        const v1 = await at(), r1 = await E(`yRange(${li})`);
        return r1[1] - r1[0] < r0[1] - r0[0] && Math.abs(v1 - v0) < 0.03 * (r0[1] - r0[0]) ? true : JSON.stringify({ v0, v1, r0, r1 });
    });
    await step('pinch nearly centred horizontally (its centre within the dead band): zoomed as a centred one, the time not panned', async () => {
        const li = await lineGraph(), b = await band(li);
        const c = await pinchFrom(li, { x: -10, y: 0 }, { x: 10, y: 0 }, 12);
        const n = await pinchFrom(li, { x: -10 + 0.75 * b / 12, y: 0 }, { x: 10 + 0.75 * b / 12, y: 0 }, 12);   // (its centre moved 0.75 band)
        return span(n) === span(c) && Math.abs(n.t[0] - c.t[0]) < 0.01 * span(c) + 5e3 ? true : JSON.stringify({ c: c.t, n: n.t, b });
    });
    await step('pinch off centre horizontally (its centre beyond the dead band): zoomed and the time panned too', async () => {
        const li = await lineGraph(), b = await band(li);
        const c = await pinchFrom(li, { x: -10, y: 0 }, { x: 10, y: 0 }, 12);
        const o = await pinchFrom(li, { x: -10 + 3 * b / 12, y: 0 }, { x: 10 + 3 * b / 12, y: 0 }, 12);         // (3 bands)
        return span(o) === span(c) && Math.abs(o.t[0] - c.t[0]) > 0.02 * span(c) ? true : JSON.stringify({ c: c.t, o: o.t, b });
    });
    await step('pinch nearly centred vertically: zoomed as a centred one, the Y axis not panned; off centre: panned too', async () => {
        const li = await lineGraph(), b = await band(li);
        const c = await pinchFrom(li, { x: 0, y: -6 }, { x: 0, y: 6 }, 10, 0.5);
        const n = await pinchFrom(li, { x: 0, y: -6 + 0.75 * b / 10 }, { x: 0, y: 6 + 0.75 * b / 10 }, 10, 0.5);
        const o = await pinchFrom(li, { x: 0, y: -6 + 3 * b / 10 }, { x: 0, y: 6 + 3 * b / 10 }, 10, 0.5);
        const near = (a, z) => Math.abs(a[0] - z[0]) + Math.abs(a[1] - z[1]) < 0.02 * (z[1] - z[0]);
        return near(n.y, c.y) && !near(o.y, c.y) ? true : JSON.stringify({ c: c.y, n: n.y, o: o.y, b });
    });
    await step('two fingers moving diagonally pan the time and the Y axis', async () => {
        const li = await lineGraph(); const r0 = await pinchFrom(li, { x: 0, y: 0 }, { x: 0, y: 0 }, 1, 0.5);
        const r = await pinchFrom(li, { x: 8, y: 6 }, { x: 8, y: 6 }, 8, 0.5);
        return r.t[0] < r0.t[0] - 60e3 && r.y[0] > r0.y[0] ? true : JSON.stringify({ r0, r });
    });
    await step('entity selector: tapping an entry of the list opens its display types', async () => {
        const inp = await E(`(()=>{ const r=el.querySelector('#b7_0').getBoundingClientRect(); return {x:r.left+20,y:r.top+r.height/2}; })()`);
        await t.tap(inp); await t.wait(400);
        await t.page.keyboard.type('energy'); await t.wait(500);
        // (its type's line tapped, its device's, then its own)
        const g = await E(`(()=>{ const a=selGroup(0, 'sensor.energy'); return a && a.style.display!=='none' ? linePt(a) : null; })()`);
        if( !g ) return 'entry not listed';
        await t.tap(g); await t.wait(500);
        const d = await E(`(()=>{ const a=selDevice(0, 'sensor.energy'); return a ? linePt(a) : null; })()`);
        if( !d ) return 'no device line';
        await t.tap(d); await t.wait(500);
        const pt = await E(`(()=>{ const a=el.querySelector('#es_0_series_more a[data-series="sensor.energy"]'); if(!a) return null; const r=a.getBoundingClientRect(); return {x:r.left+10,y:r.top+r.height/2}; })()`);
        if( !pt ) return 'entry not in its device\'s submenu';
        await t.tap(pt); await t.wait(600);
        const open = await E('!!addBox()');
        await t.page.keyboard.press('Escape'); await t.tap({ x: 5, y: 5 }); await t.wait(300);
        return open ? true : 'display types not open';
    });
    await t.step('the persisted entities agree with what is shown', async () => (await E('storeProblems()')) || true);
    await t.step('the magnifier held by a finger, as the browser itself gives it: its menu stays open — the focus given to the magnifier as the browser\'s long press comes (Android), or by the release\'s mouse events; a tap elsewhere closes it', async () => {
        const open = () => E(`getComputedStyle(el.querySelector('#ez_0')).display !== 'none'`), c = await t.page.context().newCDPSession(t.page);
        const p = await E(`(()=>{ const r=el.querySelector('#bz_0').getBoundingClientRect(); return { x: r.left+r.width/2, y: r.top+r.height/2 }; })()`);
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await t.wait(900); const opened = await open();
        await E(`(el.querySelector('#bz_0').focus(), 0)`); await t.wait(400); const held = await open();
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await t.wait(500); const released = await open();
        await t.tap({ x: 5, y: 200 }); await t.wait(500); const left = await open();
        // (a curve's name, the focus taken by nothing — a graph takes none)
        const label = () => E(`el.querySelector('#et_0').style.display === 'block'`), q = await E('legendNamePt(0,0)');
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] }); await t.wait(900);
        await E(`(el.getRootNode().activeElement?.blur(), document.activeElement?.blur(), 0)`); await t.wait(400); const name = await label();
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await t.wait(300);
        await t.tap({ x: 5, y: 200 }); await t.wait(500); const gone = !await label();
        return opened && held && released && !left && name && gone ? true : JSON.stringify({ opened, held, released, left, name, gone });
    });
    await t.step('the magnifier held: its menu opened by the card\'s long press, the browser\'s context menu of that press ignored — still held, or just released —; one long after, its own: the menu closed', async () => {
        const open = () => E(`getComputedStyle(el.querySelector('#ez_0')).display !== 'none'`);
        await heldPress(t, '#bz_0'); const held = await open(); await E(`el.querySelector('#ez_0_xy').click()`); await t.wait(900);
        await heldPress(t, '#bz_0', 5); const released = await open(); await E(`el.querySelector('#ez_0_xy').click()`); await t.wait(900);
        await heldPress(t, '#bz_0', 300); const after = await open();
        return held && released && !after ? true : JSON.stringify({ held, released, after });
    });
    const r = await t.close();

    // ── A text shortened, shown in full in place by a tap ──
    const t2 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', name: 'Ecowitt Vitesse du vent (Filtered)' }, { entity: 'sensor.power2', name: 'Météo-France Villeveyrac Vitesse du vent' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a', name: 'front door of the garden shed near the pool' }, { entity: 'binary_sensor.b' }] }] }, { touch: true, mock: { series: true } });
    const E2 = x => t2.E(x);
    await E2(`(()=>{ document.body.style.width='200px'; document.getElementById('host').style.width='200px'; })()`); await t2.wait(1500);
    await t2.step('a tap on a shortened legend label: its curve hidden, its full name shown over it for a while; a tap on a cut timeline row name: shown in full', async () => {
        // (on its name: its value at its end opens its entity's dialog)
        const p = await E2(`(()=>{ const c=graphAt(0).chart, b=c.legend.legendHitBoxes[0], r=c.canvas.getBoundingClientRect(); return { x: r.left+b.left+b.width*0.4, y: r.top+b.top+b.height/2 }; })()`);
        await t2.tap(p); await t2.wait(900);
        const label = await E2('reveal()'), hidden = await E2('!!graphAt(0).chart.data.datasets[0].hidden');
        await t2.tap(p); await t2.wait(4000);
        const row = await E2('tlPt(1,0)');
        await t2.tap(row); await t2.wait(900);
        const name = await E2('reveal()');
        return label === 'Ecowitt Vitesse du vent (Filtered) (400 W)' && hidden && /garden shed near the pool/.test(name || '') ? true : JSON.stringify({ label, hidden, name });
    });
    await t2.step('a press held on a graph is the card\'s: the system selects nothing under the finger (no text, no image — Apple), opens no menu of its own — the canvas and its touch zones', async () => {
        const r = await t2.E(`(()=>{ const c = graphAt(0).chart; const els = [c.canvas, ...[...c.canvas.parentNode.children].filter(e => e !== c.canvas && e.tagName === 'DIV' && e.style.touchAction !== undefined && e._hecChart)];
            return els.map(e => e.style.userSelect + '/' + e.style.webkitTouchCallout); })()`);
        return r.length > 1 && r.every(x => x === 'none/none') ? true : JSON.stringify(r);
    });
    const r2 = await t2.close();

    // ── WebKit (GestureEvent defined: an iPhone, an iPad): a finger's tap on the curves acts at
    // its single click — the first tap of a tap then drag opens no tooltip ──
    const t3 = await openCard(CFG, { touch: true, height: 1300, init: 'window.GestureEvent = function () {};',
        mock: { rows: { 'sensor.power': _rows(400) } } });
    const tip = () => t3.E(`(()=>{ const c=graphAt(0).chart, el=c.tooltip._hecHoverTooltipEl; return { mode: !!c._hecTooltipMode, tip: !!(el && el.isConnected && el.style.opacity !== '0') }; })()`);
    await t3.step('under WebKit, a finger\'s tap on a curve: its tooltip at its single click (none at once, shown after the long-press duration); a tap then drag on it: the time panned, no tooltip', async () => {
        const t0 = await t3.E('timeRange()'), q = await t3.E('pointPt(0,0.4)');
        await t3.tapDrag(q, { x: q.x + 150, y: q.y });
        const t1 = await t3.E('timeRange()'), dragged = await tip();
        const p = await t3.E('pointPt(0,0.5)');
        await t3.tap(p); await t3.wait(150); const atOnce = await tip(); await t3.wait(800); const later = await tip();
        return !atOnce.tip && later.tip && t0[0] !== t1[0] && !dragged.tip && !dragged.mode ? true : JSON.stringify({ atOnce, later, t0, t1, dragged });
    });
    const r3 = await t3.close();
    return { passed: r.passed + r2.passed + r3.passed, failed: r.failed + r2.failed + r3.failed };
};
