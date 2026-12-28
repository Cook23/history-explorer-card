// Interactions with a mouse
const { openCard } = require('./lib.cjs');

// (the tooltip of the curves selected — a click on one —, on this large screen too: see
// points.cjs for the other modes)
const CFG = { type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, largeScreenTooltip: 'selected',
    graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }, { entity: 'sensor.rain' }] },
        { type: 'line', entities: [{ entity: 'sensor.watering_cycle' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a', name: 'front door of the garden shed near the pool' }, { entity: 'binary_sensor.b' }] }] };

module.exports = async function()
{
    // (a year of history, as a recorder keeping it that long: the windows of years drawn from it
    // where it's kept — an unlimited history would load millions of rows, which no Home Assistant gives)
    const t = await openCard(CFG, { mock: { series: true, historyDays: 365 } });
    const E = x => t.E(x);

    // The hover tooltip of graph 0: its text while shown, else null
    const tip = () => E(`(()=>{ const el=graphAt(0).chart.tooltip._hecHoverTooltipEl; return el && el.isConnected && getComputedStyle(el).display!=='none' && getComputedStyle(el).opacity!=='0' ? el.textContent : null; })()`);
    await t.step('hover alone opens no tooltip', async () => {
        const pt = await E('graphPtAt(0,0.6)');
        // (moved the way a mouse does: in small steps)
        await t.page.mouse.move(pt.x - 200, pt.y); await t.page.mouse.move(pt.x, pt.y, { steps: 10 }); await t.wait(600);
        const t1 = await tip();
        return t1 === null ? true : 'tooltip: ' + t1;
    });
    await t.step('a click on the curves opens the tooltip, with the values under the pointer; hovering moves it', async () => {
        const p1 = await E('pointPt(0,0.3)'), p2 = await E('pointPt(0,0.7)');
        await t.page.mouse.click(p1.x, p1.y); await t.wait(500);
        const t1 = await tip();
        await t.page.mouse.move(p2.x, p2.y, { steps: 15 }); await t.wait(500);
        const t2 = await tip();
        return /power|rain/.test(t1 || '') && t2 && t1 !== t2 ? true : `${t1} / ${t2}`;
    });
    await t.step('leaving the curves closes it; back over them, nothing until the next click', async () => {
        const pt = await E('graphPtAt(0,0.6)'); const y = await E('yaPt(0,0.6)');
        await t.page.mouse.move(y.x, y.y, { steps: 15 }); await t.wait(1300);   // (closes with a fade)
        const t1 = await tip();
        await t.page.mouse.move(pt.x, pt.y, { steps: 15 }); await t.wait(500);
        const t2 = await tip();
        return t1 === null && t2 === null ? true : `${t1} / ${t2}`;
    });
    await t.step('a press on the curves opens nothing until released; a drag from them opens none', async () => {
        const mode = () => E('graphAt(0).chart._hecTooltipMode');
        const p = await E('pointPt(0,0.5)');
        await t.page.mouse.move(p.x, p.y); await t.page.mouse.down(); await t.wait(300);
        const pressed = { tip: await tip(), mode: await mode() };
        await t.page.mouse.move(p.x - 120, p.y, { steps: 10 }); await t.page.mouse.up(); await t.wait(600);
        const dragged = { tip: await tip(), mode: await mode() };
        return pressed.tip === null && !pressed.mode && dragged.tip === null && !dragged.mode ? true : JSON.stringify({ pressed, dragged });
    });
    await t.step('left still, the tooltip stays its reading time (0.5 s, plus 400 ms a word by default), then fades out, the highlighted point gone with it — the graph not drawn again for it (the point on its overlay)', async () => {
        const p1 = await E('pointPt(0,0.4)');
        await t.page.mouse.click(p1.x, p1.y); await t.wait(300);
        // (the graph's draws counted: none for the hover — the point highlighted on its overlay)
        const r0 = await E(`(()=>{ const c=graphAt(0).chart; window.__draws=0; const d=c.draw; c.draw=function(){ window.__draws++; return d.apply(c, arguments); };
            return { text: c.tooltip._hecHoverTooltipEl.textContent }; })()`);
        const ms = await E(`graphAt(0).chart.constructor.hecUi.readingTime(${JSON.stringify(r0.text)})`);
        const words = await E(`${JSON.stringify(r0.text)}.split(/[\\s_]+/).filter(graphAt(0).chart.constructor.hecUi.isWord).length`);
        await t.wait(ms - 800);
        const shown = await tip();
        // (the point highlighted on the overlay: up to the end of the tooltip's fade, 1 s)
        const overlay = () => E(`(()=>{ const c=graphAt(0).chart, o=c._hecOverlay, d=o ? o.getContext('2d').getImageData(0, 0, o.width, o.height).data : [];
            let inked = 0; for( let i = 3; i < d.length; i += 4 ) if( d[i] > 0 ) inked++;
            return { active: c.active.length, draws: __draws, overlay: !!o, inked }; })()`);
        const opacity = () => E(`+getComputedStyle(graphAt(0).chart.tooltip._hecHoverTooltipEl).opacity`);
        let dim = 1; for( let i = 0; i < 40 && dim === 1; i++ ) { await t.wait(50); dim = await opacity(); }
        const fading = await overlay();
        await t.wait(1000 + 500);
        const r1 = await overlay();
        const gone = await tip();
        return ms === 500 + 400 * words && words > 0 && shown && dim < 1 && fading.active === 0 && fading.inked > 0 && gone === null && r1.active === 0 && r1.draws === 0 && r1.overlay && r1.inked === 0 ? true : JSON.stringify({ ms, shown, dim, fading, gone, r0, r1 });
    });
    await t.step('picking a label: on it, just beside it; none clearly beside, halfway between two, or on the curves', async () => {
        const r = await E(`(()=>{ const c=graphAt(0).chart; const b=c.legend.legendHitBoxes; const at=(x,y)=>c._hecLegendIndexAt(x,y);
            const a0=b[0], a1=b[1], gap=a1.left-(a0.left+a0.width), my=a0.top+a0.height/2;
            return [at(a0.left+3,my), at(a0.left+a0.width+2,my), at(a1.left-2,my), at(a0.left+a0.width+gap/2,my), at(a0.left-40,my),
                    at(a0.left+3, c.chartArea.top+3), gap].join(); })()`);
        // on 0, beside 0, beside 1, halfway: none, far: none, on the curves under it: none (then the gap)
        return /^0,0,1,-1,-1,-1,/.test(r) ? true : r;
    });
        await t.step('right click on a curve label: its curve menu, the curve not hidden, no browser menu', async () => {
        const pt = await E('legendPt(0,1)');
        await E(`window.__ctxShown=0; document.addEventListener('contextmenu', e => { if( !e.defaultPrevented ) window.__ctxShown++; }, { once: true })`);
        await t.page.mouse.click(pt.x, pt.y, { button: 'right' }); await t.wait(500);
        const open = await E(`getComputedStyle(el.instance._this.querySelector('#et_0')).display !== 'none'`);
        const g = (await t.graphs())[0]; const shown = await E('window.__ctxShown');
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(400);
        return open && !/\(h\)/.test(g) && shown === 0 ? true : JSON.stringify({ open, g, shown });
    });
        await t.step('legend click hides then shows a curve', async () => {
        const pt = await E('legendPt(0,1)');
        await t.page.mouse.click(pt.x, pt.y); await t.wait(700); const a = (await t.graphs())[0];
        await t.wait(500);
        await t.page.mouse.click(pt.x, pt.y); await t.wait(700); const c = (await t.graphs())[0];
        return a.includes('power_kw(h)') && !c.includes('(h)') ? true : `${a} / ${c}`;
    });
    await t.step('pan drag on the plot moves the time range', async () => {
        const t0 = await E('timeRange()'); const pt = await E('graphPtAt(0,0.6)');
        await t.drag(pt, { x: pt.x + 200, y: pt.y });
        const t1 = await E('timeRange()');
        return t0[0] !== t1[0] ? true : 'range unchanged';
    });
    await t.step('padlock zone click toggles the Y lock', async () => {
        const pt = await E('lockPt(0)'); const l0 = await E('lockOf(0)');
        await t.page.mouse.click(pt.x, pt.y); await t.wait(600); const l1 = await E('lockOf(0)');
        await t.page.mouse.click(pt.x + 200, pt.y + 300); await t.wait(600);
        await t.page.mouse.click(pt.x, pt.y); await t.wait(600); const l2 = await E('lockOf(0)');
        return !l0 && l1 && !l2 ? true : `lock ${l0} -> ${l1} -> ${l2}`;
    });
    await t.step('Y axis drag pans the Y scale', async () => {
        const y0 = await E('yRange(1)'); const pt = await E('yaPt(1,0.5)');
        await t.drag(pt, { x: pt.x, y: pt.y + 60 });
        const y1 = await E('yRange(1)');
        return y0.join() !== y1.join() ? true : 'Y scale unchanged';
    });
    await t.step('ctrl+wheel zooms the time range, never the page (every tick blocked)', async () => {
        await E(`window.__wh=[]; document.addEventListener('wheel',e=>__wh.push(e.defaultPrevented),{passive:true})`);
        const t0 = await E('timeRange()'); const pt = await E('graphPtAt(0,0.6)');
        await t.page.mouse.move(pt.x, pt.y); await t.page.keyboard.down('Control');
        for( let i = 0; i < 4; i++ ) { await t.page.mouse.wheel(0, -100); await t.wait(40); }
        await t.page.keyboard.up('Control'); await t.wait(800);
        const t1 = await E('timeRange()'); const wh = await E('__wh');
        return t0.join() !== t1.join() && wh.length === 4 && wh.every(x => x) ? true : `range ${t0.join() === t1.join() ? 'unchanged' : 'changed'}, prevented ${JSON.stringify(wh)}`;
    });
    await t.step('double-click a YAML curve label splits it into a linked graph', async () => {
        await t.dblclick(await E('legendPt(0,2)'));
        const g = await t.graphs();
        return g.length === 4 && /rain/.test(g[1]) && g[0].split('@')[1] === g[1].split('@')[1] ? true : g.join(' | ');
    });
    await t.step('the chain icon is shown on the split (lower) graph only', async () => {
        const c = await E('chainShown()');
        return c === '0100' ? true : 'chain flags ' + c;
    });
    await t.step('double-click the chain icon unlinks the two graphs: no chain, two groups', async () => {
        await t.dblclick(await E('chainPt(1)'));
        const g = await t.graphs();
        return g.length === 4 && /rain/.test(g[1]) && g[0].split('@')[1] !== g[1].split('@')[1] && (await E('chainShown()')) === '0000' ? true : g.join(' | ');
    });
    await t.step('click the chain icon merges the two graphs (linked again first)', async () => {
        await E('el.instance.linkGraphUp(graphAt(1))'); await t.wait(600);
        if( (await E('chainShown()')) !== '0100' ) return 'not linked again';
        const c = await E('chainPt(1)'); await t.page.mouse.click(c.x, c.y); await t.wait(1200);
        const g = await t.graphs();
        return g.length === 3 && /rain/.test(g[0]) && (await E('chainShown()')) === '000' ? true : g.join(' | ');
    });
    await t.step('a double-click whose second click is away from the first: the first one\'s target — the label split, the chain unlinked', async () => {
        const a = await E('legendPt(0,2)');
        await t.dblclick(a, { x: a.x + 14, y: a.y + 10 });
        const g1 = await t.graphs();
        if( !(g1.length === 4 && /rain/.test(g1[1]) && (await E('chainShown()')) === '0100') ) return 'not split: ' + g1.join(' | ');
        const c = await E('chainPt(1)');
        await t.dblclick(c, { x: c.x + 14, y: c.y + 10 });
        const g2 = await t.graphs(); const ok = g2.length === 4 && (await E('chainShown()')) === '0000';
        await E('el.instance.linkGraphUp(graphAt(1))'); await t.wait(600);
        const c2 = await E('chainPt(1)'); await t.page.mouse.click(c2.x, c2.y); await t.wait(1200);
        return ok && (await t.graphs()).length === 3 ? true : g2.join(' | ');
    });
    await t.step('split again, then drag the split label back onto its YAML graph merges it', async () => {
        await t.dblclick(await E('legendPt(0,2)'));
        if( (await t.graphs()).length !== 4 ) return 'not split';
        const a = await E('legendPt(1,0)'); const c = await E('legendPt(0,0)');
        await t.drag(a, { x: c.x + 30, y: c.y });
        const g = await t.graphs();
        return g.length === 3 && /rain/.test(g[0]) ? true : g.join(' | ');
    });
    await t.step('drag a curve onto another YAML graph, of another unit: it moves there; dragged back, back in place', async () => {
        const g0 = await t.graphs();
        const a = await E('legendPt(0,0)'); const c = await E('graphPtAt(1,0.1)');
        await t.drag(a, c);
        const g1 = await t.graphs();
        const n = await E('graphAt(1).chart.data.datasets.length');
        const b = await E(`legendPt(1,${n - 1})`); const d = await E('legendPt(0,0)');
        await t.drag(b, { x: d.x - 30, y: d.y });
        const g2 = await t.graphs();
        const names = x => x.replace(/^.:|@.*$/g, '').split('+');
        const name = names(g0[0])[0];
        return !names(g1[0]).includes(name) && names(g1[1]).includes(name) && g2.join() === g0.join() ? true : JSON.stringify({ g0, g1, g2 });
    });
    await t.step('click a truncated timeline label shows its full name, in place', async () => {
        const size = async w => { await E(`(()=>{ document.body.style.width='${w}'; document.getElementById('host').style.width='${w}'; })()`); await t.wait(1000); };
        await size('200px');
        const i = (await t.graphs()).findIndex(x => x.startsWith('t:'));
        const a = await E(`tlPt(${i},0)`);
        await t.page.mouse.click(a.x, a.y); await t.wait(500);
        const tip = await E('reveal()');
        await size('');
        return /garden shed near the pool/.test(tip || '') ? true : 'message=' + tip;
    });
    await t.step('reorder curve labels within a graph (time range untouched)', async () => {
        const g0 = await t.graphs(); const t0 = await E('timeRange()');
        const a = await E('legendPt(0,0)'); const c = await E('legendPt(0,2)');
        await t.drag(a, { x: c.x + 40, y: c.y });
        const g1 = await t.graphs(); const t1 = await E('timeRange()');
        return g1[0] !== g0[0] && t0.join() === t1.join() ? true : 'order ' + g1[0] + ' time ' + (t0.join() === t1.join() ? 'same' : 'moved');
    });
    await t.step('timeline label drag reorders entities', async () => {
        const g0 = await t.graphs(); const a = await E('tlPt(2,1)'); const c = await E('tlPt(2,0)');
        await t.drag(a, { x: c.x, y: c.y - 10 });
        const g1 = await t.graphs();
        return g1[2] !== g0[2] ? true : 'unchanged ' + g1[2];
    });
    await t.step('move handle drag reorders graphs', async () => {
        const g0 = await t.graphs(); const a = await E('moPt(2)'); const c = await E('graphPtAt(0,0.2)');
        await t.drag(a, c);
        const g1 = await t.graphs();
        return g1[0] !== g0[0] ? true : 'unchanged ' + g1.join(' | ');
    });
    await t.step('long-press a curve label opens the curve menu', async () => {
        const li = (await t.graphs()).findIndex(x => x.startsWith('l:'));
        await t.longPress(await E(`legendPt(${li},0)`));
        const open = await E('menuOpen()');
        await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(400);
        return open ? true : 'menu not open';
    });
    await t.step('zoom mode (the magnifier): a drag over the plot, any way, draws the elastic box — the range shrinks, the mode ends', async () => {
        await E('el.instance.toggleZoom()');
        const li = (await t.graphs()).findIndex(x => x.startsWith('l:'));
        const r0 = (await t.state()).range; const a = await E(`graphPtAt(${li},0.6)`);
        await t.drag({ x: a.x - 150, y: a.y }, { x: a.x + 50, y: a.y });
        const r1 = (await t.state()).range;
        const mode = await E('el.instance.state.zoomMode');
        const tooltips = await E(`el.instance.graphsInDisplayOrder()[${li}].chart.options.tooltips.enabled`);
        return r1 < r0 && mode === false && tooltips === true ? true : JSON.stringify({ r0, r1, mode, tooltips });
    });
    // ── The elastic box: a mouse's or a pen's drag mostly vertical over the plot ──
    const boxGraph = async () => (await t.graphs()).findIndex(x => x.startsWith('l:'));
    const span = r => r[1] - r[0];
    const unlock = gi => E(`graphAt(${gi}).chart.hecSetYAxisLocked(false)`);
    // (the pointer's moves, step by step, with what is drawn halfway — the box's overlay)
    const manualDrag = async (a, c, mid, steps = 14) => {
        const m = t.page.mouse; await m.move(a.x, a.y); await m.down(); let seen;
        for( let i = 1; i <= steps; i++ ) { await m.move(a.x + (c.x - a.x) * i / steps, a.y + (c.y - a.y) * i / steps); if( i === steps >> 1 && mid ) seen = await mid(); await t.wait(15); }
        await m.up(); await t.wait(900); return seen;
    };
    await t.step('a mouse drag mostly vertical over the plot: an elastic box drawn as it goes, the magnifier lit up; released, the time zoomed to it (a round duration around its middle), the Y axis to its values, locked; the magnifier left off', async () => {
        const li = await boxGraph(); await unlock(li);
        const win = () => E('[+new Date(el.instance.startTime), +new Date(el.instance.endTime)]');
        const r0 = await win(), y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.4)`);
        const box = await manualDrag({ x: a.x - 40, y: a.y - 40 }, { x: a.x + 40, y: a.y + 60 }, () => E(`!!graphAt(${li}).chart._hecZoomSelectionEl && el.instance.state.zoomMode`));
        const r1 = await win(), y1 = await E(`yRange(${li})`), locked = await E(`!!graphAt(${li}).chart._hecYAxisLock`);
        const gone = await E(`!graphAt(${li}).chart._hecZoomSelectionEl`), mode = await E('el.instance.state.zoomMode');
        await unlock(li);
        await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await t.wait(600);
        return box && gone && !mode && span(r1) < span(r0) && span(y1) < span(y0) && y1[0] >= y0[0] && y1[1] <= y0[1] && locked ? true : JSON.stringify({ box, gone, mode, r0, r1, y0, y1, locked });
    });
    await t.step('the elastic box, whatever its time (40 min, 3 h 10, 10, 15, 25, 40, 100 and 300 days, 6 years): the time range the first of the time ranges covering it — under an hour, its minutes —, centred on it', async () => {
        const out = [];
        for( const h of [2 / 3, 3 + 1 / 6, 240, 360, 600, 960, 2400, 7200, 6 * 8760] ) {
            const r = await E(`(()=>{ const I = el.instance; I.setRange(60 * 10 * 8760, true); const s0 = +new Date(I.startTime), s1 = +new Date(I.endTime), m = ( s0 + s1 ) / 2, w = ${h} * 3600e3;
                const f = t => ( t - s0 ) / ( s1 - s0 ); I.zoomToSelection(f(m - w / 2), f(m + w / 2));
                return { a: +new Date(I.startTime), b: +new Date(I.endTime), lo: m - w / 2, hi: m + w / 2, minutes: I.activeRange.minutes, hours: I.activeRange.minutes / 60 }; })()`);
            out.push({ h, ...r });
        }
        const ranges = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 24, 48, 72, 96, 120, 144, 168, 336, 504, 720, 2184, 4368];
        const ok = out.every(x => x.a <= x.lo + 1000 && x.b >= x.hi - 1000 && ( x.h < 1 ? x.minutes == Math.ceil(x.h * 60) : ranges.includes(+x.hours) || +x.hours % 8760 === 0 ))
            && +out[1].hours === 4 && +out[2].hours === 336 && +out[7].hours === 8760 && +out[8].hours === 6 * 8760;
        // (back to the last 24 hours — a range change keeps the window's centre: years ago, out of the history)
        await E('el.instance.setRange(60 * 24, true, Date.now(), 1)'); await t.wait(300);
        return ok ? true : JSON.stringify(out);
    });
    await t.step('a mouse drag mostly horizontal: the time panned as ever, no box, the Y axis as it was', async () => {
        const li = await boxGraph();
        const win = () => E('[+new Date(el.instance.startTime), +new Date(el.instance.endTime)]');
        const w0 = await win(), y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.5)`);
        const box = await manualDrag({ x: a.x, y: a.y }, { x: a.x - 120, y: a.y + 20 }, () => E(`!!graphAt(${li}).chart._hecZoomSelectionEl`));
        const w1 = await win(), y1 = await E(`yRange(${li})`), locked = await E(`!!graphAt(${li}).chart._hecYAxisLock`);
        return !box && w1[0] !== w0[0] && Math.abs(span(w1) - span(w0)) < 2000 && y1.join() === y0.join() && !locked ? true : JSON.stringify({ box, w0, w1, y0, y1, locked });
    });
    await t.step('a pan released: every graph shows the same time, each Y axis fitted to the values now shown', async () => {
        const li = await boxGraph(); await unlock(li);
        const a = await E(`graphPtAt(${li},0.5)`);
        await t.drag(a, { x: a.x + 300, y: a.y + 5 }); await t.wait(1500);
        const r = await E(`(()=>{ const all = el.instance.graphsInDisplayOrder(), c = graphAt(${li}).chart, x = c.scales[c.options.scales.xAxes[0].id], s = c.scales['y-axis-0'];
            const ys = c.data.datasets.filter(d => !d.hidden && ( d.yAxisID ?? 'y-axis-0' ) === 'y-axis-0').flatMap(d => d.data.filter(p => +new Date(p.x) >= x.min && +new Date(p.x) <= x.max).map(p => p.y)).filter(y => y !== null && isFinite(y));
            return { axes: c.data.datasets.map(d => d.yAxisID + (d.hidden ? '(h)' : '')), mins: [...new Set(all.map(g => { const ch = g.chart; return ch.scales[ch.options.scales.xAxes[0].id].min; }))].length, ymin: s.min, ymax: s.max, dmin: Math.min(...ys), dmax: Math.max(...ys) }; })()`);
        await E('el.instance.todayNoReset ? el.instance.todayNoReset() : null'); await t.wait(800);
        return r.mins === 1 && r.ymin <= r.dmin && r.ymax >= r.dmax && ( r.dmax - r.dmin ) >= 0.5 * ( r.ymax - r.ymin ) ? true : JSON.stringify(r);
    });
    await t.step('a tall, narrow box (narrower than the precision): the Y axis zoomed, the time as it was', async () => {
        const li = await boxGraph(); await unlock(li);
        const r0 = (await t.state()).range, y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.4)`);
        await manualDrag({ x: a.x, y: a.y - 30 }, { x: a.x + 3, y: a.y + 50 });
        const r1 = (await t.state()).range, y1 = await E(`yRange(${li})`);
        await unlock(li);
        return r1 === r0 && span(y1) < span(y0) ? true : JSON.stringify({ r0, r1, y0, y1 });
    });
    await t.step('a box the plot area\'s whole height: the time zoomed, the Y axis not zoomed by it — automatic, holding what is shown —, the padlock open (a box hardly smaller than the plot area that way leaves it)', async () => {
        const li = await boxGraph(); await unlock(li);
        const win = () => E('[+new Date(el.instance.startTime), +new Date(el.instance.endTime)]');
        const w0 = await win(), y0 = await E(`yRange(${li})`);
        const r = await E(`(()=>{ const c=graphAt(${li}).chart, a=c.chartArea, cr=c.canvas.getBoundingClientRect(); return { x: cr.left+(a.left+a.right)/2, top: cr.top+a.top+1, bottom: cr.top+a.bottom-1 }; })()`);
        await manualDrag({ x: r.x - 40, y: r.top }, { x: r.x + 40, y: r.bottom });
        const w1 = await win(), y1 = await E(`yRange(${li})`), locked = await E(`!!graphAt(${li}).chart._hecYAxisLock`);
        // (what the left axis shows: its curves' points in the window)
        const v = await E(`(()=>{ const I=el.instance, c=graphAt(${li}).chart, t0=+new Date(I.startTime), t1=+new Date(I.endTime);
            const ys=c.data.datasets.filter(d=>( d.yAxisID ?? 'y-axis-0' ) === 'y-axis-0').flatMap(d=>d.data.filter(p=>p.y!==null && +new Date(p.x)>=t0 && +new Date(p.x)<=t1).map(p=>p.y)); return [Math.min(...ys), Math.max(...ys)]; })()`);
        await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await t.wait(600);
        return span(w1) < span(w0) && y1[0] <= v[0] && y1[1] >= v[1] && !locked ? true : JSON.stringify({ w0, w1, y0, y1, v, locked });
    });
    await t.step('Escape during the box: nothing applied, the box gone', async () => {
        const li = await boxGraph();
        const r0 = (await t.state()).range, y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.4)`);
        await manualDrag({ x: a.x - 40, y: a.y - 40 }, { x: a.x + 40, y: a.y + 60 }, () => t.page.keyboard.press('Escape'));
        const r1 = (await t.state()).range, y1 = await E(`yRange(${li})`), gone = await E(`!graphAt(${li}).chart._hecZoomSelectionEl`);
        return r1 === r0 && y1.join() === y0.join() && gone ? true : JSON.stringify({ r0, r1, y0, y1, gone });
    });
    await t.step('a pen\'s drag mostly vertical: no box — the page\'s (a pen\'s vertical move scrolls it, as a finger\'s)', async () => {
        const li = await boxGraph(); await unlock(li);
        const y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.4)`);
        await t.penDrag({ x: a.x - 20, y: a.y - 30 }, { x: a.x + 20, y: a.y + 60 }); await t.wait(900);
        const y1 = await E(`yRange(${li})`), locked = await E(`!!graphAt(${li}).chart._hecYAxisLock`), on = await E('el.instance.state.zoomMode');
        await unlock(li);
        return y1.join() === y0.join() && !locked && !on ? true : JSON.stringify({ y0, y1, locked, on });
    });
    // ── The magnifier: green while on; off at the end of any gesture on a graph (which goes
    // on as usual), a press outside the graphs, Escape, or a click on it again ──
    const zoomOn = () => E('el.instance.state.zoomMode');
    const glass = () => E(`el.querySelector('#bz_0 path').getAttribute('fill')`);
    await t.step('the magnifier: green while on, grey while off; a click on it again turns it off', async () => {
        const off0 = await glass(); await t.page.click('#bz_0'); await t.wait(800);
        const on = await zoomOn(), green = await glass(); await t.page.click('#bz_0'); await t.wait(800);
        const off = !(await zoomOn()), off1 = await glass();
        return /secondary-text-color/.test(off0) && on && /success-color/.test(green) && off && off1 === off0 ? true : JSON.stringify({ off0, on, green, off, off1 });
    });
    await t.step('the magnifier on: a click on a legend label turns it off and shows/hides its curve as usual', async () => {
        const li = await boxGraph(); await t.page.click('#bz_0'); await t.wait(800);
        const hidden = () => E(`graphAt(${li}).chart.getDatasetMeta(0).hidden === true || !graphAt(${li}).chart.isDatasetVisible(0)`);
        const h0 = await hidden(); const p = await E(`legendPt(${li},0)`);
        await t.page.mouse.click(p.x, p.y); await t.wait(700);
        const off = !(await zoomOn()), h1 = await hidden();
        if( h1 !== h0 ) { await t.page.mouse.click(p.x, p.y); await t.wait(700); }
        return off && h1 !== h0 ? true : JSON.stringify({ off, h0, h1 });
    });
    await t.step('the magnifier on: a press outside the graphs turns it off; Escape too', async () => {
        await t.page.click('#bz_0'); await t.wait(800);
        await t.page.mouse.click(3, 3); await t.wait(300); const a = !(await zoomOn());
        await t.page.click('#bz_0'); await t.wait(800);
        await t.page.keyboard.press('Escape'); await t.wait(300); const b = !(await zoomOn());
        return a && b ? true : JSON.stringify({ outside: a, escape: b });
    });
    // ── The magnifier's modes: a long press on it — or a right click — its menu (the time ↔,
    // the Y axes ↕, both ⤢), its symbol on the magnifier; the elastic box drawn and acting as
    // the mode says ──
    const bz = async () => { const r = await E(`(()=>{ const b=el.querySelector('#bz_0').getBoundingClientRect(); return { x: b.left+b.width/2, y: b.top+b.height/2 }; })()`); return r; };
    const zoomMenu = () => E(`(()=>{ const m=el.querySelector('#ez_0'); return m && m.style.display!=='none' ? [...m.querySelectorAll('a')].map(a=>a.id+(a.dataset.marked?'*':'')) : null; })()`);
    await t.step('a long press on the magnifier: the menu of its modes (time, Y axis, both — both marked), the elastic box\'s mode left off', async () => {
        await t.longPress(await bz());
        const menu = await zoomMenu(), on = await zoomOn();
        await t.page.keyboard.press('Escape'); await t.wait(300);
        return JSON.stringify(menu) === JSON.stringify(['ez_0_x', 'ez_0_y', 'ez_0_xy*']) && !on ? true : JSON.stringify({ menu, on });
    });
    await t.step('the time chosen (a right click opens the menu too): the magnifier shows ↔, its size kept (as large as − and +); a box drawn the plot area\'s height, the time zoomed, the Y axis as it was', async () => {
        const li = await boxGraph(); await unlock(li);
        const c = await bz(); await t.page.mouse.click(c.x, c.y, { button: 'right' }); await t.wait(300);
        await t.E(`el.querySelector('#ez_0_x').click()`); await t.wait(900);
        const mode = await E('el.instance.state.zoomBox'), axes = await E(`graphAt(${li}).chart.options.zoomBoxAxes`), closed = (await zoomMenu()) === null;
        // (the pointer away: a magnifier under it is shown twice as large)
        await t.page.mouse.move(5, 5); await t.wait(300);
        const sizes = await E(`['#bz_0', '#b4_0', '#b5_0'].map(id => Math.round(el.querySelector(id + ' svg').getBoundingClientRect().width))`);
        const win = () => E('[+new Date(el.instance.startTime), +new Date(el.instance.endTime)]');
        const w0 = await win(), y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.4)`);
        const band = await manualDrag({ x: a.x - 40, y: a.y - 40 }, { x: a.x + 40, y: a.y + 60 }, () => E(`(()=>{ const c=graphAt(${li}).chart, e=c._hecZoomSelectionEl, x=${a.x - 30}-c.canvas.getBoundingClientRect().left, d=e.getContext('2d').getImageData(Math.round(x*e.width/e.offsetWidth), Math.round((c.chartArea.top+3)*e.height/e.offsetHeight), 1, 1).data; return d[3] > 0; })()`));
        const w1 = await win(), y1 = await E(`yRange(${li})`);
        await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await E('el.instance.zoomOut()'); await t.wait(600);
        return mode === 'x' && axes === 'x' && closed && sizes.every(w => w === sizes[1]) && band && span(w1) < span(w0) && y1.join() === y0.join() ? true : JSON.stringify({ mode, axes, closed, sizes, band, w0, w1, y0, y1 });
    });
    await t.step('the Y axis chosen: a box drawn the plot area\'s width, the Y axis zoomed, the time as it was', async () => {
        const li = await boxGraph(); await unlock(li);
        await t.longPress(await bz()); await t.E(`el.querySelector('#ez_0_y').click()`); await t.wait(900);
        const r0 = (await t.state()).range, y0 = await E(`yRange(${li})`), a = await E(`graphPtAt(${li},0.4)`);
        await manualDrag({ x: a.x - 40, y: a.y - 40 }, { x: a.x + 40, y: a.y + 60 });
        const r1 = (await t.state()).range, y1 = await E(`yRange(${li})`);
        await unlock(li);
        await t.longPress(await bz()); await t.E(`el.querySelector('#ez_0_xy').click()`); await t.wait(900);
        return r1 === r0 && span(y1) < span(y0) ? true : JSON.stringify({ r0, r1, y0, y1 });
    });
    await t.step('a narrow card (the handle over the plot area — alignment auto: none there, the timeline\'s row names\' room not kept by the other graphs): a vertical drag on the handle moves its graph — the object first, never the box', async () => {
        const width = w => E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`);
        await width(260); await t.wait(1200);
        const g0 = await t.graphs(), li = g0.findIndex(x => x.startsWith('l:'));
        // (a line graph's legend hidden: its plot area from the top, under the handle)
        const gi = g0.findIndex((x, i) => i > 0 && x.startsWith('l:'));
        await E(`(()=>{ const c=graphAt(${gi}).chart; c.options.legend.display=false; c.update(); })()`); await t.wait(400);
        const r = await E(`(()=>{ const c=graphAt(${gi}).chart, b=c._hecLockAndHandleRect(), cr=c.canvas.getBoundingClientRect(); return { x: cr.left+b.x+b.width/2, y: cr.top+b.y+b.height/2, over: b.x+b.width > c.chartArea.left && b.y+b.height > c.chartArea.top }; })()`);
        const c = await E('graphPtAt(0,0.2)');
        await t.drag(r, { x: r.x, y: c.y });
        const g1 = await t.graphs(), box = await E('el.instance.state.zoomMode'), locked = await E(`!!graphAt(${li}).chart._hecYAxisLock`);
        await E(`(()=>{ for( const g of el.instance.graphs ) { g.chart.options.legend.display=true; g.chart.update(); } })()`);
        await width(1000); await t.wait(1200);
        return r.over && g1.join() !== g0.join() && !box && !locked ? true : JSON.stringify({ over: r.over, g0, g1, box, locked });
    });
    await t.step('the Y axis locked at the range shown (round bounds): its first and last labels kept', async () => {
        const li = await boxGraph(); await unlock(li);
        const labels = () => E(`graphAt(${li}).chart.scales['y-axis-0'].ticks.map(String)`);
        const l0 = await labels(); const p = await E(`lockPt(${li})`);
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        const l1 = await labels(), locked = await E(`!!graphAt(${li}).chart._hecYAxisLock`);
        await unlock(li);
        return locked && l1[0].trim() !== '' && l1[l1.length - 1].trim() !== '' && l1.join() === l0.join() ? true : JSON.stringify({ l0, l1, locked });
    });
    await t.step('Alt held while moving over a graph shows every sample, moving without it hides them', async () => {
        const li = (await t.graphs()).findIndex(x => x.startsWith('l:'));
        const shown = () => E(`graphAt(${li}).chart.getDatasetMeta(0).data.filter(p=>p._model.radius>0).length`);
        const n0 = await shown(); const a = await E(`graphPtAt(${li},0.5)`);
        await t.page.mouse.move(a.x, a.y); await t.page.keyboard.down('Alt');
        await t.page.mouse.move(a.x + 20, a.y); await t.wait(200); const n1 = await shown();
        await t.page.keyboard.up('Alt'); await t.page.mouse.move(a.x + 40, a.y); await t.wait(200); const n2 = await shown();
        const total = await E(`graphAt(${li}).chart.getDatasetMeta(0).data.length`);
        // (at most the point under the pointer shown before and after: its hover style)
        return n0 <= 1 && n1 > total / 2 && n2 <= 1 ? true : JSON.stringify({ n0, n1, n2, total });
    });
    await t.step('Alt held with the tooltip open: the samples shown, the tooltip on the one point under the pointer', async () => {
        const li = (await t.graphs()).findIndex(x => x.startsWith('l:'));
        const a = await E(`pointPt(${li},0.5)`);
        await t.page.mouse.click(a.x, a.y); await t.wait(300);
        await t.page.keyboard.down('Alt'); await t.page.mouse.move(a.x + 25, a.y, { steps: 5 }); await t.wait(300);
        const r = await E(`(()=>{ const c=graphAt(${li}).chart, el=c.tooltip._hecHoverTooltipEl;
            return { active: c.active.length, rows: el && el.isConnected ? [...el.children].filter(x=>x.textContent).length : 0, dots: c.getDatasetMeta(0).data.filter(p=>p._model.radius>0).length }; })()`);
        await t.page.keyboard.up('Alt'); await t.page.mouse.move(a.x + 40, a.y); await t.wait(200);
        await t.page.mouse.move(5, 5); await t.wait(1500);
        // (one point: the time and its value)
        return r.active === 1 && r.rows === 2 && r.dots > 10 ? true : JSON.stringify(r);
    });
    await t.step('Shift + drag on a graph moves it both ways: the time and the Y axis', async () => {
        const li = (await t.graphs()).findIndex(x => x.startsWith('l:'));
        const st = async () => [await E('el.instance.startTime'), await E(`yRange(${li})`)];
        const s0 = await st(); const c = await E(`graphPtAt(${li},0.5)`);
        await t.page.keyboard.down('Shift'); await t.drag(c, { x: c.x - 150, y: c.y + 50 }); await t.page.keyboard.up('Shift'); await t.wait(1200);
        const s1 = await st();
        const p = await E(`lockPt(${li})`); await t.page.mouse.click(p.x, p.y); await t.wait(800);   // (the Y axis released)
        return s1[0] !== s0[0] && s1[1].join() !== s0[1].join() ? true : JSON.stringify({ s0, s1 });
    });
    await t.step('a click on the toolbar just beside a small button is on it: < — back 80 % to 90 % of the window', async () => {
        const st = () => E('Date.parse(el.instance.startTime)');
        const r = await E(`(()=>{ const a=el.querySelector('#b1_0').getBoundingClientRect(), d=el.querySelector('#dl_0').getBoundingClientRect();
            return { x: (d.left+a.left)/2, y: a.top+a.height/2 }; })()`);
        // (a click on the button first: the first one also sets the window's start on a round time)
        const b = await E(`(()=>{ const a=el.querySelector('#b1_0').getBoundingClientRect(); return { x: a.left+a.width/2, y: a.top+a.height/2 }; })()`);
        const s0 = await st(); await t.page.mouse.click(b.x, b.y); await t.wait(900);
        const s1 = await st(); await t.page.mouse.click(r.x, r.y); await t.wait(900); const s2 = await st();
        const span = await E('Date.parse(el.instance.endTime) - Date.parse(el.instance.startTime)');
        return s1 < s0 && s1 - s2 >= 0.8 * span - 1000 && s1 - s2 <= 0.9 * span + 1000 ? true : JSON.stringify({ r, on: (s0 - s1) / 3600e3, beside: (s1 - s2) / 3600e3 });
    });
    await t.step('the persisted entities agree with what is shown', async () => (await E('storeProblems()')) || true);
    await t.step('the buttons beside the entity field: what they do said under them while the mouse is over — Entity source, Card settings —, gone as it leaves', async () => {
        const said = () => E(`(()=>{ const m=el.getRootNode().querySelector('#hec-label-tooltip')??document.querySelector('#hec-label-tooltip'); return m && getComputedStyle(m).opacity > 0.5 ? m.textContent : ''; })()`), r = [];
        for( const id of ['bd_0', 'bo_0'] ) { await t.page.hover('#' + id); await t.wait(700); r.push(await said()); await t.page.mouse.move(5, 400); await t.wait(900); r.push(await said()); }
        return r.join() === 'Entity source,,Card settings,' ? true : r.join();
    });
    const r = await t.close();

    // ── The padlock: what it keeps when the data changes ──
    const t2 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1', statistics: { enabled: false }, refresh: { automatic: false },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }, { mock: { series: true } });
    const E2 = x => t2.E(x);
    // (the window and its sides loaded — its blocks of history come one after the other: no answer drawn during the step)
    for( let k = 0; k < 50 && await E2('el.instance._requests.some(q => !q.background)'); k++ ) await t2.wait(200);
    await t2.wait(800);
    await t2.step('padlock clicked: the Y scale shown is kept when the data changes (the time panned, a new value); released, it follows the data again', async () => {
        // (a value far above the others, as new data brought by a pan or a refresh — the graph
        // drawn again as the card does it: redrawChart, its Y axes' values given first)
        const spike = () => E2(`(()=>{ const g=graphAt(0), d=g.chart.data.datasets[0].data; d.push({ x: d[d.length-1].x, y: 5000 }); el.instance.redrawChart(g); })()`);
        const unspike = () => E2(`(()=>{ const g=graphAt(0); g.chart.data.datasets[0].data.pop(); el.instance.redrawChart(g); })()`);
        const lk = await E2('lockPt(0)');
        const free0 = await E2('yRange(0)'); await spike(); const free1 = await E2('yRange(0)'); await unspike();
        await t2.page.mouse.click(lk.x, lk.y); await t2.wait(800);
        const l0 = await E2('yRange(0)'); await spike(); const l1 = await E2('yRange(0)'), locked = await E2('lockOf(0)');
        await t2.page.mouse.click(lk.x, lk.y); await t2.wait(800);
        const back = await E2('lockOf(0)'), b1 = await E2('yRange(0)');
        return free0.join() !== free1.join() && locked && l0.join() === l1.join() && !back && b1.join() !== l1.join() ? true
            : JSON.stringify({ free0, free1, l0, l1, locked, back, b1 });
    });
    const r2 = await t2.close();

    // ── A text shortened or hidden, shown in full in place: a hover, a click ──
    const t3 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', name: 'Ecowitt Vitesse du vent (Filtered)' }, { entity: 'sensor.power2', name: 'Météo-France Villeveyrac Vitesse du vent' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a', name: 'front door of the garden shed near the pool' }, { entity: 'binary_sensor.b' }] }] }, { mock: { series: true } });
    const E3 = x => t3.E(x);
    await E3(`(()=>{ document.body.style.width='200px'; document.getElementById('host').style.width='200px'; })()`); await t3.wait(1500);
    const away = async () => { await t3.page.mouse.move(5, 5, { steps: 3 }); await t3.wait(300); };
    const hover = async p => { await t3.page.mouse.move(p.x, p.y, { steps: 4 }); await t3.wait(300); return E3('reveal()'); };
    // (where the reveal box is, against where the shortened text starts)
    const box = () => E3(`(()=>{ const e=document.getElementById('hec-reveal'); const r=e.getBoundingClientRect(); return { l: r.left, r: r.right }; })()`);
    await t3.step('a hover on a shortened legend label shows its full name over it, from where it starts; leaving it, gone', async () => {
        const p = await E3(`(()=>{ const c=graphAt(0).chart, b=c.legend.legendHitBoxes[0], r=c.canvas.getBoundingClientRect(); return { x: r.left+b.left+b.width-10, y: r.top+b.top+b.height/2, right: r.left+b.left+b.width, text: c.legend.legendItems[0].text }; })()`);
        const shown = await hover(p), b = await box(); await away(); const after = await E3('reveal()');
        return shown === 'Ecowitt Vitesse du vent (Filtered) (400 W)' && p.text !== shown && b.r > p.right && after === null ? true : JSON.stringify({ p, shown, b, after });
    });
    await t3.step('a hover on a cut timeline row name shows it in full; on one shown whole, nothing', async () => {
        const row = i => E3(`tlPt(1,${i})`);
        const cut = await hover(await row(0)); await away();
        const whole = await hover(await row(1)); await away();
        return /garden shed near the pool/.test(cut || '') && whole === null ? true : JSON.stringify({ cut, whole });
    });
    await t3.step('a hover on a timeline state its bar is too narrow for shows it', async () => {
        const s = await E3(`(()=>{ const c=graphAt(1).chart, r=c.canvas.getBoundingClientRect(); const v=c.getDatasetMeta(0).data.map(p=>p._view).find(v=>v.width>2&&v.width<30&&v.x>c.chartArea.left+5);
            return v ? { x: r.left+v.x+v.width/2, y: r.top+v.y+v.height/2, text: String(v.text) } : null; })()`);
        if( !s ) return 'no narrow state';
        const shown = await hover(s); await away();
        return shown === s.text ? true : JSON.stringify({ s, shown });
    });
    const r3 = await t3.close();

    // ── Graphs moved by their ⠿ handle, linked blocks, the drag's feedback, the page scrolled at its
    // edge; a YAML graph never joined by an entity added from the card ──
    const t4 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, combineSameUnits: true,
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] },
                 { type: 'line', entities: [{ entity: 'sensor.rain' }, { entity: 'binary_sensor.a', type: 'timeline' }] },
                 { type: 'line', entities: [{ entity: 'sensor.tank' }] }] }, { height: 1400, scrollRoom: 2500 });
    const look = async () => (await t4.graphs()).map(g => g.split('@')[0].replace('[k]', '')).join(' | ');
    const m = t4.page.mouse;
    await t4.step('a YAML graph never joined by an entity added from the card, even with combineSameUnits and its unit: a graph of its own', async () => {
        await t4.E(`el.instance.addCurves(['sensor.power_kw'], 'default')`); await t4.wait(1500);
        const g = await look();
        return g === 'l:power | l:rain | t:a | l:tank | l:power_kw' ? true : g;
    });
    await t4.step('a graph dragged by its ⠿ handle onto a graph alone: above it, outside a group, when released on its top quarter; below it on its bottom one', async () => {
        await t4.drag(await t4.E('moPt(3)'), await t4.E('graphPtAt(0,0.1)'));
        const up = await look();
        await t4.drag(await t4.E('moPt(0)'), await t4.E('graphPtAt(1,0.85)'));
        const down = await look();
        return up === 'l:tank | l:power | l:rain | t:a | l:power_kw' && down === 'l:power | l:tank | l:rain | t:a | l:power_kw' ? true : JSON.stringify({ up, down });
    });
    await t4.step('a linked block (a YAML graph of a line and a timeline): a graph dropped between its graphs joins it there; one of its graphs dropped outside another graph moves the whole block', async () => {
        await t4.drag(await t4.E('moPt(4)'), await t4.E('graphPtAt(3,0.2)'));
        const between = await look(), chain = await t4.E('chainShown()');
        await t4.drag(await t4.E('moPt(3)'), await t4.E('graphPtAt(0,0.1)'));
        const block = await look();
        return between === 'l:power | l:tank | l:rain | l:power_kw | t:a' && chain === '00011' && block === 'l:rain | l:power_kw | t:a | l:power | l:tank' ? true : JSON.stringify({ between, chain, block });
    });
    await t4.step('a drag shows a ghost following the pointer — a label\'s, a graph\'s by its handle — and, for a graph, the insertion marker where it goes; all gone once dropped', async () => {
        const shown = id => t4.E(`(()=>{ const e = document.getElementById('${id}'); return !!e && e.isConnected && getComputedStyle(e).display !== 'none'; })()`);
        // (dropped as any drag: the graph moved, the curve moved)
        const during = async (a, c) => {
            await m.move(a.x, a.y); await m.down();
            for( let i = 1; i <= 10; i++ ) { await m.move(a.x + (c.x - a.x) * i / 10, a.y + (c.y - a.y) * i / 10); await t4.wait(25); }
            await t4.wait(200);
            const r = { ghost: await shown('_hec_ghost'), marker: await shown('_hec_insert') };
            await m.up(); await t4.wait(800);
            return r;
        };
        const last = async () => (await t4.graphs()).length - 1;
        const graph = await during(await t4.E('moPt(0)'), await t4.E(`graphPtAt(${await last()},0.8)`));
        const withLegend = await t4.E(`el.instance.graphsInDisplayOrder().findIndex(g => g.chart.legend.legendHitBoxes.length)`);
        const label = await during(await t4.E(`legendPt(${withLegend},0)`), await t4.E(`graphPtAt(${await last()},0.5)`));
        const after = { ghost: await shown('_hec_ghost'), marker: await shown('_hec_insert') };
        return label.ghost && graph.ghost && graph.marker && !after.ghost && !after.marker ? true : JSON.stringify({ label, graph, after });
    });
    await t4.step('a drag held near the bottom edge of the screen scrolls the page down; near the top, back up', async () => {
        const withLegend = await t4.E(`el.instance.graphsInDisplayOrder().findIndex(g => g.chart.legend.legendHitBoxes.length)`);
        const y0 = await t4.E('document.scrollingElement.scrollTop'), a = await t4.E(`legendPt(${withLegend},0)`);
        await m.move(a.x, a.y); await m.down(); await m.move(a.x, a.y + 30, { steps: 5 });
        await m.move(a.x, 1385, { steps: 10 }); await t4.wait(800);
        const down = await t4.E('document.scrollingElement.scrollTop');
        await m.move(a.x, 15, { steps: 10 }); await t4.wait(800);
        const up = await t4.E('document.scrollingElement.scrollTop');
        await t4.page.keyboard.press('Escape'); await m.up(); await t4.wait(800);
        return down > y0 + 50 && up < down - 50 ? true : JSON.stringify({ y0, down, up });
    });
    const r4 = await t4.close();

    // ── A tooltip shown only while its point is on the screen: hidden as soon as its point leaves it, shown
    // again once its point is 10 px inside it (Chart.hecUi.showIfPointShown) — as it opens, and as the page scrolls ──
    const t5 = await openCard({ ...CFG, graphs: [...CFG.graphs, ...CFG.graphs, ...CFG.graphs] }, { height: 700, scrollRoom: 2000, mock: { series: true } });
    // (graph gi's tooltip: whether it's open and shown, its point's client y)
    const tipAt = gi => t5.E(`(()=>{ const el=graphAt(${gi}).chart.tooltip._hecHoverTooltipEl; if( !el || !el.isConnected ) return { open: false };
        const p=el._hecPoint, r=p.anchor.getBoundingClientRect(); return { open: true, shown: getComputedStyle(el).visibility!=='hidden', y: Math.round(r.top+p.dy) }; })()`);
    const scrollBy = async dy => { await t5.E(`document.scrollingElement.scrollTop += ${dy}`); await t5.wait(150); };
    await t5.step('a tooltip opened for a point off the screen — the other graphs\' tooltips with the cursor line —: open, not shown; those on the screen shown', async () => {
        await t5.E(`el.instance.setGraphsCursor(el.instance.graphs, { cursorMode: 'all', cursorTypes: ['all'], tooltipMode: 'all' })`); await t5.wait(300);
        const p = await t5.E('graphPtAt(0, 0.5)');
        for( let i = 0; i < 6; i++ ) { await t5.page.mouse.move(p.x - 60 + i * 12, p.y); await t5.wait(40); }
        await t5.wait(300);
        const n = await t5.E('el.instance.graphs.length'), tips = [];
        for( let gi = 1; gi < n; gi++ ) tips.push(await tipAt(gi));
        const off = tips.filter(x => x.open && x.y > 700), on = tips.filter(x => x.open && x.y >= 0 && x.y <= 700);
        await t5.page.mouse.move(2, 2); await t5.wait(300);
        await t5.E(`el.instance.setGraphsCursor(el.instance.graphs, { cursorMode: 'none', cursorTypes: ['all'], tooltipMode: 'auto' })`); await t5.wait(300);
        return off.length && on.length && off.every(x => !x.shown) && on.every(x => x.shown) ? true : JSON.stringify(tips);
    });
    await t5.step('a tooltip open, the page scrolled: hidden as soon as its point leaves the screen; its point back 5 px inside: still hidden; 15 px: shown', async () => {
        const p = await t5.E('pointPt(0,0.5)');
        await t5.page.mouse.click(p.x, p.y); await t5.wait(300);
        const r = { open: await tipAt(0) };
        if( !r.open.open ) return JSON.stringify(r);
        await scrollBy(r.open.y + 1); r.out = await tipAt(0);
        await scrollBy(-6); r.in5 = await tipAt(0);
        await scrollBy(-10); r.in15 = await tipAt(0);
        await scrollBy(25); r.outAgain = await tipAt(0);
        await t5.E('document.scrollingElement.scrollTop = 0'); await t5.wait(150);
        return r.open.shown && r.out.open && !r.out.shown && r.out.y < 0 && !r.in5.shown && r.in5.y === 5 && r.in15.shown && r.in15.y === 15 && !r.outAgain.shown ? true : JSON.stringify(r);
    });
    const r5 = await t5.close();
    return { passed: r.passed + r2.passed + r3.passed + r4.passed + r5.passed, failed: r.failed + r2.failed + r3.failed + r4.failed + r5.failed };
};
