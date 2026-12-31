// Two Y axes on a line or bar graph: one per group of compatible units — two groups: the
// first on the left, the second on the right; more: split by the size of their values,
// decided once they're drawn —, an entity's `yAxis` (or the Behavior menu) choosing its side;
// each axis' units listed, separated by " / ";
// with two axes, each legend label's swatch a triangle pointing to its axis' side (◀ ▶ here); linked graphs keep the
// same room on the right, so that their time stays aligned
const { openCard } = require('./lib.cjs');

const card = (o) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...o });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    // Each graph: its type, its Y axes (id:unit), its plot area's right edge, each curve's axis and legend label
    const graphs = t => t.E(`el.instance.graphsInDisplayOrder().map(g=>({ type: g.type, group: g.groupId, axes: g.chart.options.scales.yAxes.map(a=>a.id+':'+(a.scaleLabel.labelString ?? '')).join(),
        right: Math.round(g.chart.chartArea.right), curves: g.chart.data.datasets.map((d,i)=>(d.yAxisID ?? '')+'|'+legendText(d)+({ left: ' ◀', right: ' ▶' }[g.chart.legend.legendItems[i]?.hecMark] ?? '')) }))`);

    let t = await openCard(card({ alignment: 'left', graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }, { entity: 'sensor.rain' }, { entity: 'binary_sensor.a', type: 'timeline' }] },
        { type: 'line', entities: [{ entity: 'sensor.watering_cycle' }, { entity: 'sensor.wind_rad' }, { entity: 'input_number.watering_in_progress' }] },
        { type: 'line', entities: [{ entity: 'sensor.power2' }, { entity: 'sensor.tank', yAxis: 'left' }, { entity: 'sensor.wind', yAxis: 'right' }] },
        { type: 'line', entities: [{ entity: 'sensor.days_to_watering' }] },
    ] }), { height: 1600, mock: { series: true } });
    await t.wait(800);
    const g = await graphs(t);

    await t.step('two groups of units: the first on the left (W and kW: written for a person, 1.2 kW is 1,200 W in English), the second on the right', async () => {
        const x = g[0];
        return x.axes === 'y-axis-0:W,y-axis-1:mm' && x.curves.join() === 'y-axis-0|power (400 W) ◀,y-axis-0|power kw (1,200 W) ◀,y-axis-1|rain (4 mm) ▶' ? true : JSON.stringify(x);
    });
    await t.step('three groups of units: two axes once the values are drawn, each group whole on one of them, each axis\' units listed', async () => {
        await t.wait(1500);
        const x = ( await graphs(t) )[2];   // (the second YAML graph, after the first one's linked timeline)
        const _side = c => c.split('|')[0];
        return x.axes.split(',').length === 2 && new Set(x.curves.map(_side)).size === 2 ? true : JSON.stringify(x);
    });
    await t.step('an entity\'s yAxis chooses its side, whatever its unit', async () => {
        const x = g[3];
        return x.axes === 'y-axis-0:W / L,y-axis-1:°' && x.curves.join() === 'y-axis-0|power two (300 W) ◀,y-axis-0|tank (800 L) ◀,y-axis-1|wind direction (350 °) ▶' ? true : JSON.stringify(x);
    });
    await t.step('linked graphs: the timeline keeps the right axis\' room, an independent graph doesn\'t', async () => {
        const [line, timeline, , , alone] = g;
        return timeline.type === 'timeline' && timeline.group === line.group && timeline.right === line.right && alone.right > line.right + 20
            ? true : JSON.stringify(g.map(x => [x.type, x.group, x.right]));
    });
    await t.step('a curve of the right axis is drawn on its own scale', async () => {
        // (rain, 2 to 6 mm: on its own axis it spans the plot area's height, not a sliver at the bottom)
        const r = await t.E(`(()=>{ const c=graphAt(0).chart, m=c.getDatasetMeta(2).data.map(p=>p._model.y); return [Math.min(...m), Math.max(...m), c.chartArea.top, c.chartArea.bottom]; })()`);
        const [lo, hi, top, bottom] = r;
        return hi - lo > (bottom - top) * 0.8 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Linked graphs changed: each in its place, lined up with the others ──
    const _linked = card({ alignment: 'left', graphs: [{ group: [
        { type: 'line', entities: [{ entity: 'sensor.watering_cycle' }] },
        { type: 'line', entities: [{ entity: 'sensor.rain', yAxis: 'right' }, { entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank' }] },
    ] }] });
    // (the graphs in the order of the card, checked against the page's; their plot's right edge)
    const shown = () => t.E(`(()=>{ const I=el.instance, l=I.graphsInDisplayOrder(), top=g=>g.canvas.getBoundingClientRect().top;
        return { ids: l.map(g=>g.entities.map(e=>e.entity.slice(7)).join('+')).join(), group: l.map(g=>g.groupId===l[0].groupId?1:0).join(''), right: l.map(g=>Math.round(g.chart.chartArea.right)), ordered: l.every((g,i)=>!i||top(g)>top(l[i-1])) }; })()`);
    const middle = 'el.instance.graphsInDisplayOrder()[1]';
    for( const [name, act, ids, group, aligned] of [
        ['a curve deleted', `el.instance.deleteCurve(${middle}, 0)`, 'watering_cycle,power,tank', '111', r => r[0] === r[1] && r[1] === r[2]],
        ['a curve split off, linked', `el.instance.splitCurve(${middle}, 0)`, 'watering_cycle,power,rain,tank', '1111', r => r.every(x => x === r[0])],
        ['a curve split off, unlinked — the first of its graph', `el.instance.splitCurve(${middle}, 0, false)`, 'watering_cycle,power,tank,rain', '1110', r => r[0] === r[1] && r[1] === r[2] && r[0] > r[3] + 20],
        ['a graph taken out', `el.instance.extractGraph(${middle})`, 'watering_cycle,tank,rain+power', '110', r => r[0] === r[1] && r[0] > r[2] + 20],
        ['a curve given another type', `el.instance.setCurveType(${middle}, 0, 'arrowline', null)`, 'watering_cycle,power,rain,tank', '1111', r => r.every(x => x === r[0])],
    ] ) {
        t = await openCard(_linked, { height: 1200, mock: { series: true } });
        await t.step(`linked graphs, ${name} from the middle one: every graph in its place, its time aligned with its group's, no room kept for a right axis gone`, async () => {
            await t.E(act); await t.wait(700);
            const r = await shown();
            return r.ids === ids && r.group === group && r.ordered && aligned(r.right) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.wind_rad', circular: 6.28 }, { entity: 'sensor.wind_rad', circular: 6.28 }] }] }), { height: 800, mock: { series: true } });
    await t.step('logarithmic: an axis of angles only isn\'t — how high a curve would be on the second axis, the same with it or without', async () => {
        const r = await t.E(`(()=>{ const I=el.instance, g=graphAt(0); if( g.entities.length < 2 ) return I.graphs.length; const f=log=>{ g.graphConfig.logarithmic=log; return I._axisGain(g, 1, 0); }; return [f(false), f(true)]; })()`);
        return Array.isArray(r) && r[0] > 0 && r[0] === r[1] ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── From entityOptions too ──
    t = await openCard(card({ entityOptions: [{ match: 'sensor.power2', yAxis: 'right' }],
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2' }] }] }), { height: 800, mock: { series: true } });
    await t.step('entityOptions: yAxis right puts the curve on the right axis', async () => {
        const x = (await graphs(t))[0];
        return x.axes === 'y-axis-0:W,y-axis-1:W' && x.curves[1].startsWith('y-axis-1|') ? true : JSON.stringify(x);
    });
    done(await t.close());

    // ── yAxis on a graph and on the card: one axis, an entity choosing its own side ──
    t = await openCard(card({ graphs: [
        { type: 'line', yAxis: 'left', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] },
        { type: 'line', options: { yAxis: 'left' }, entities: [{ entity: 'sensor.power2' }, { entity: 'sensor.tank', yAxis: 'right' }] },
        { type: 'line', entities: [{ entity: 'sensor.days_to_watering' }, { entity: 'sensor.wind' }] },
        { type: 'line', entities: [{ entity: 'sensor.power_kw' }] },
    ] }), { height: 1500, mock: { series: true } });
    await t.wait(800);
    let gs = await graphs(t);
    await t.step('yAxis: left on a graph: every curve on one axis, whatever their units — their units listed', async () => {
        const x = gs[0];
        return x.axes === 'y-axis-0:W / mm' && x.curves.every(c => c.startsWith('y-axis-0|') && !/[◀▶]$/.test(c)) ? true : JSON.stringify(x);
    });
    await t.step('yAxis under the graph\'s options: the same; an entity\'s own yAxis wins over it', async () => {
        const x = gs[1];
        return x.curves[0].startsWith('y-axis-0|') && x.curves[1].startsWith('y-axis-1|') ? true : JSON.stringify(x);
    });
    await t.step('a graph without yAxis: an axis per group of units, as by default', async () => {
        const x = gs[2];
        return x.curves[0].startsWith('y-axis-0|') && x.curves[1].startsWith('y-axis-1|') ? true : JSON.stringify(x);
    });
    await t.step('a curve dragged out of a graph set to left: it takes the graph it lands in\'s axes', async () => {
        // (rain, in mm, onto a graph of kW only: two groups of units, rain on the right)
        await t.drag(await t.E('legendPt(0, 1)'), await t.E('graphPtAt(3, 0.15)')); await t.wait(800);
        const x = (await graphs(t)).find(g => g.curves.some(c => c.includes('rain')));
        return x.curves.length === 2 && x.curves[0].startsWith('y-axis-0|') && x.curves[1].startsWith('y-axis-1|') ? true : JSON.stringify(x);
    });
    done(await t.close());

    t = await openCard(card({ yAxis: 'left', graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] },
        { type: 'line', entities: [{ entity: 'sensor.power2' }, { entity: 'sensor.wind', yAxis: 'auto' }] },
    ] }), { height: 1000, mock: { series: true } });
    await t.wait(800);
    gs = await graphs(t);
    await t.step('yAxis: left on the card: one axis on every graph; an entity\'s yAxis: auto, by its unit', async () => {
        return gs[0].axes === 'y-axis-0:W / mm' && gs[1].curves[0].startsWith('y-axis-0|') && gs[1].curves[1].startsWith('y-axis-1|')
            ? true : JSON.stringify(gs.map(x => x.curves));
    });
    done(await t.close());

    // ── Circular labels and stacked bars, per axis ──
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.wind' }] },
        { type: 'bar', stacked: true, entities: [{ entity: 'sensor.energy' }, { entity: 'sensor.energy2' }, { entity: 'sensor.gas' }] },
    ] }), { height: 1000, mock: { series: true } });
    await t.step('a circular curve on the right axis: that axis\' labels wrap around (period 360), the left one\'s don\'t', async () => {
        const p = await t.E(`graphAt(0).chart.options.scales.yAxes.map(a=>a.ticks.period ?? null)`);
        return p[0] === null && p[1] === 360 ? true : JSON.stringify(p);
    });
    await t.step('stacked bars on two axes: each axis\' bars stacked in their own column', async () => {
        const r = await t.E(`(()=>{ const c=graphAt(1).chart; const x=i=>c.getDatasetMeta(i).data.map(b=>Math.round(b._model.x)); const base=i=>c.getDatasetMeta(i).data.map(b=>Math.round(b._model.base));
            return { axes: c.data.datasets.map(d=>d.yAxisID), x0: x(0)[5], x1: x(1)[5], x2: x(2)[5], top0: Math.round(c.getDatasetMeta(0).data[5]._model.y), base1: base(1)[5] }; })()`);
        // (energy and energy2, in kWh, on the left: one column, energy2 on top of energy; gas, in m³, on the right: a column of its own)
        return r.axes.join() === 'y-axis-0,y-axis-0,y-axis-1' && r.x0 === r.x1 && r.x2 !== r.x0 && r.base1 === r.top0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Gestures: an axis' label column moves that axis; Shift, a pinch, the padlock: both ──
    const twoAxes = card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }] });
    const ranges = () => t.E('[yRange(0), yRangeRight(0)]');
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    t = await openCard(twoAxes, { height: 800, mock: { series: true } });
    let r0 = await ranges();
    await t.step('mouse: dragging the left labels moves the left axis only', async () => {
        const a = await t.E('yaPt(0, 0.5)');
        await t.drag(a, { x: a.x, y: a.y + 60 }); await t.wait(300);
        const r = await ranges();
        return !same(r[0], r0[0]) && same(r[1], r0[1]) ? true : JSON.stringify({ r0, r });
    });
    await t.step('mouse: dragging the right labels moves the right axis only', async () => {
        const r1 = await ranges(); const a = await t.E('yaRightPt(0, 0.5)');
        await t.drag(a, { x: a.x, y: a.y + 60 }); await t.wait(300);
        const r = await ranges();
        return same(r[0], r1[0]) && !same(r[1], r1[1]) && r[1][0] > r1[1][0] ? true : JSON.stringify({ r1, r });
    });
    await t.step('the padlock releases both axes', async () => {
        const p = await t.E('lockPt(0)'); await t.page.mouse.click(p.x, p.y); await t.wait(800);
        const r = await ranges();
        return same(r[0], r0[0]) && same(r[1], r0[1]) ? true : JSON.stringify({ r0, r });
    });
    await t.step('Shift + drag on the curves moves both axes', async () => {
        const r1 = await ranges(); const c = await t.E('graphPtAt(0, 0.5)');
        await t.page.keyboard.down('Shift'); await t.drag(c, { x: c.x, y: c.y + 50 }); await t.page.keyboard.up('Shift'); await t.wait(300);
        const r = await ranges();
        const p = await t.E('lockPt(0)'); await t.page.mouse.click(p.x, p.y); await t.wait(800);   // (released again)
        return !same(r[0], r1[0]) && !same(r[1], r1[1]) ? true : JSON.stringify({ r1, r });
    });
    await t.step('Shift + wheel zooms both axes, each around its own middle', async () => {
        const c = await t.E('graphPtAt(0, 0.5)');
        await t.page.mouse.move(c.x, c.y); await t.page.keyboard.down('Shift');
        await t.page.mouse.wheel(0, -100); await t.wait(300); await t.page.keyboard.up('Shift');
        const r = await ranges();
        const narrower = (a, b) => a[1] - a[0] < b[1] - b[0] - 1e-6;
        const mid = a => (a[0] + a[1]) / 2;
        return narrower(r[0], r0[0]) && narrower(r[1], r0[1]) && Math.abs(mid(r[1]) - mid(r0[1])) < 0.05 * (r0[1][1] - r0[1][0]) ? true : JSON.stringify({ r0, r });
    });
    done(await t.close());

    t = await openCard(twoAxes, { touch: true, height: 800, scrollRoom: 1500, mock: { series: true } });
    r0 = await ranges();
    await t.step('touch: tap the right labels, then press again and drag: the right axis moves, the page doesn\'t scroll', async () => {
        const a = await t.E('yaRightPt(0, 0.5)');
        await t.tapDrag(a, { x: a.x, y: a.y + 60 });
        const r = await ranges(); const y = await t.scrollY();
        return same(r[0], r0[0]) && !same(r[1], r0[1]) && y === 0 ? true : JSON.stringify({ r0, r, y });
    });
    await t.step('touch: a vertical pinch zooms both axes', async () => {
        await t.E('graphAt(0).chart._hecToggleYAxisLock()'); await t.wait(300);   // (released: back to the auto ranges)
        const r1 = await ranges(); const c = await t.E('graphPtAt(0, 0.5)');
        await t.pinch(c, { x: 0, y: -4 }, { x: 0, y: 4 });
        const r = await ranges();
        const narrower = (a, b) => a[1] - a[0] < b[1] - b[0] - 1e-6;
        return narrower(r[0], r1[0]) && narrower(r[1], r1[1]) ? true : JSON.stringify({ r1, r });
    });
    done(await t.close());

    // ── The labels drawn inside the plot (a narrow card): near them, the gesture decides — a
    // drag (a finger's or a pen's after a tap) is the axis', a click, a long press, a hover the curves' ──
    const narrow = async () => { await t.E(`(()=>{ document.body.style.width='260px'; document.getElementById('host').style.width='260px'; })()`); await t.wait(1500); };
    // A point of the column along the labels of side ('left', 'right'), at frac of the plot's height
    const colPt = (side, frac) => t.E(`(()=>{ const c=graphAt(0).chart, A=c.chartArea, r=c.canvas.getBoundingClientRect(), k=c._hecInsideLabelColumns('mouse').find(k=>k.side==='${side}');
        return k ? { x: r.left+(${side === 'left'} ? k.left+4 : k.right-4), y: r.top+A.top+(A.bottom-A.top)*${frac} } : null; })()`);
    // A value of the curve of side's axis (power on the left, rain on the right) within its column — under a label's box
    // or not: the labels aren't targets — the farthest from the other curve (the two drawn alike, the right axis moved to set them apart)
    const valueInCol = (side = 'left') => t.E(`(()=>{ const c=graphAt(0).chart, A=c.chartArea, r=c.canvas.getBoundingClientRect(), k=c._hecInsideLabelColumns('mouse').find(k=>k.side==='${side}');
        const i=${side === 'left' ? 0 : 1};
        const o=c.getDatasetMeta(1-i).data.map(p=>p._view), far=v=>Math.min(...o.map(w=>Math.hypot(w.x-v.x, w.y-v.y)));
        const v=c.getDatasetMeta(i).data.map(p=>p._view).filter(v=>!v.skip&&v.x>k.left+2&&v.x<k.right-2&&v.y>A.top+10&&v.y<A.bottom-10&&far(v)>6)
            .sort((a,b)=>far(b)-far(a))[0];
        return v ? { x: r.left+v.x, y: r.top+v.y } : null; })()`);
    const tipOf = () => t.E(`(()=>{ const el=graphAt(0).chart.tooltip._hecHoverTooltipEl; return el && el.isConnected && getComputedStyle(el).display!=='none' && getComputedStyle(el).opacity!=='0' ? el.textContent : null; })()`);
    const pointsOf = (i = 0) => t.E(`graphAt(0).chart.data.datasets[${i}].pointRadius`);
    const lock = () => t.E('!!graphAt(0).chart._hecYAxisLock');
    const release = async () => { if( await lock() ) { await t.E('graphAt(0).chart._hecToggleYAxisLock()'); await t.wait(300); } };
    const time = () => t.E('JSON.stringify(timeRange())');
    // Where curve 0 (power, left axis) and curve 1 (rain, right axis) are drawn: a value's height of each
    const drawn = () => t.E(`[0,1].map(i=>{ const d=graphAt(0).chart.getDatasetMeta(i).data.filter(p=>!p._model.skip); return Math.round(d[Math.floor(d.length/2)]._model.y); })`);

    // (a narrow card's tooltip: selected — a hover shows the dot, never the tooltip)
    t = await openCard({ ...twoAxes, smallChartTooltip: 'selected' }, { height: 800, mock: { series: true } });
    await narrow();
    await t.step('labels inside: a column along each axis\' labels, as wide as their boxes and the pointer\'s precision', async () => {
        const r = await t.E(`(()=>{ const c=graphAt(0).chart, A=c.chartArea, m=c._hecInsideLabelColumns('mouse'), f=c._hecInsideLabelColumns('touch'), b=c.scales['y-axis-0']._hecLabelBoxes||[];
            return { mirror: c.options.scales.yAxes[0].ticks.mirror, sides: m.map(k=>k.side).join(), mw: Math.round(m[0].right-m[0].left), fw: Math.round(f[0].right-f[0].left),
                     box: Math.round(Math.max(...b.map(q=>q.x+q.w-A.left))), left: Math.round(m[0].left-A.left) }; })()`);
        return r.mirror && r.sides === 'left,right' && r.left === 0 && r.mw >= r.box && r.fw > r.mw ? true : JSON.stringify(r);
    });
    r0 = await ranges();
    await t.step('mouse: a drag near the left labels moves the left axis and its curve, not the time', async () => {
        const a = await colPt('left', 0.5), t0 = await time(), y0 = await drawn();
        await t.drag(a, { x: a.x, y: a.y + 50 }); await t.wait(300);
        const r = await ranges(), t1 = await time(), y = await drawn(); await release();
        return !same(r[0], r0[0]) && same(r[1], r0[1]) && t1 === t0 && y[0] - y0[0] > 20 && y[1] === y0[1] ? true : JSON.stringify({ r0, r, t0, t1, y0, y });
    });
    await t.step('mouse: a drag near the right labels moves the right axis and its curve', async () => {
        const r1 = await ranges(), a = await colPt('right', 0.5), y0 = await drawn();
        await t.drag(a, { x: a.x, y: a.y + 50 }); await t.wait(300);
        const r = await ranges(), y = await drawn();
        return same(r[0], r1[0]) && !same(r[1], r1[1]) && y[0] === y0[0] && y[1] - y0[1] > 20 ? true : JSON.stringify({ r1, r, y0, y });
    });
    await t.step('mouse: a hover on a value near the labels shows its dot', async () => {
        const v = await valueInCol(); if( !v ) return 'no value near the labels';
        await t.page.mouse.move(v.x + 30, v.y - 20, { steps: 3 }); await t.page.mouse.move(v.x, v.y, { steps: 5 }); await t.wait(300);
        const d = await t.E('(()=>{ const d=graphAt(0).chart._hecHoverDot; return d ? d._datasetIndex : null; })()');
        return d === 0 ? true : JSON.stringify({ d });
    });
    await t.step('mouse: a click on a value near the labels shows its tooltip, the axis untouched', async () => {
        const v = await valueInCol(), r1 = await ranges();
        await t.page.mouse.click(v.x, v.y); await t.wait(400);
        const tip = await tipOf(), r = await ranges();
        await t.page.keyboard.press('Escape'); await t.page.mouse.move(5, 5); await t.wait(300);
        return tip && same(r[0], r1[0]) && same(r[1], r1[1]) ? true : JSON.stringify({ tip, r1, r });
    });
    for( const [side, i] of [['left', 0], ['right', 1]] ) {
        await t.step(`mouse: a long press on a value near the ${side} labels shows its curve\'s points, the axis untouched`, async () => {
            const v = await valueInCol(side); if( !v ) return 'no value near the labels';
            const p0 = await pointsOf(i), r1 = await ranges();
            await t.longPress(v);
            const p1 = await pointsOf(i), r = await ranges();
            await t.longPress(v);
            return p1 !== p0 && same(r[0], r1[0]) && same(r[1], r1[1]) ? true : JSON.stringify({ p0, p1, r1, r });
        });
    }
    await t.step('mouse: a click on a value near the right labels shows its tooltip', async () => {
        const v = await valueInCol('right'); if( !v ) return 'no value near the labels';
        await t.page.mouse.click(v.x, v.y); await t.wait(400);
        const tip = await tipOf();
        await t.page.keyboard.press('Escape'); await t.page.mouse.move(5, 5); await t.wait(300);
        return tip ? true : JSON.stringify({ tip });
    });
    await release();
    done(await t.close());

    t = await openCard(twoAxes, { touch: true, height: 800, scrollRoom: 1500, mock: { series: true } });
    await narrow();
    r0 = await ranges();
    await t.step('touch: a swipe near the labels is not the axis\'', async () => {
        const a = await colPt('left', 0.3);
        await t.swipe(a, { x: a.x, y: a.y + 60 }); await t.scrollTop();
        const r = await ranges();
        return same(r[0], r0[0]) && !(await lock()) ? true : JSON.stringify({ r0, r });
    });
    await t.step('touch: a tap near the left labels, then press again and drag: the left axis and its curve move, the page doesn\'t scroll', async () => {
        const a = await colPt('left', 0.5), y0 = await drawn();
        await t.tapDrag(a, { x: a.x, y: a.y + 60 });
        const r = await ranges(), y = await t.scrollY(), d = await drawn(); await release();
        return !same(r[0], r0[0]) && same(r[1], r0[1]) && y === 0 && d[0] - y0[0] > 20 && d[1] === y0[1] ? true : JSON.stringify({ r0, r, y, y0, d });
    });
    await t.step('touch: the same near the right labels moves the right axis and its curve', async () => {
        const r1 = await ranges(), a = await colPt('right', 0.5), y0 = await drawn();
        await t.tapDrag(a, { x: a.x, y: a.y + 60 });
        const r = await ranges(), d = await drawn();
        return same(r[0], r1[0]) && !same(r[1], r1[1]) && d[0] === y0[0] && d[1] - y0[1] > 20 ? true : JSON.stringify({ r1, r, y0, d });
    });
    await t.step('touch: a long press on a value near the labels shows the curve\'s points, the axis untouched', async () => {
        const v = await valueInCol(), p0 = await pointsOf(), r1 = await ranges();
        await t.touchLongPress(v);
        const p1 = await pointsOf(), r = await ranges();
        await t.touchLongPress(v);
        return p1 !== p0 && same(r[0], r1[0]) && same(r[1], r1[1]) ? true : JSON.stringify({ p0, p1, r1, r });
    });
    await t.step('touch: a tap on a value near the labels shows its tooltip', async () => {
        const v = await valueInCol(), r1 = await ranges();
        await t.tap(v); await t.wait(700);
        const tip = await tipOf(), r = await ranges(); await release();
        return tip && same(r[0], r1[0]) && same(r[1], r1[1]) ? true : JSON.stringify({ tip, r1, r });
    });
    done(await t.close());

    t = await openCard(twoAxes, { height: 800, mock: { series: true } });
    await narrow();
    r0 = await ranges();
    await t.step('pen: a drag near the labels is not the axis\'; a tap, then press again and drag: it is', async () => {
        const a = await colPt('left', 0.5);
        await t.penDrag(a, { x: a.x, y: a.y + 50 }); await t.wait(300);
        const r1 = await ranges();
        await t.penTap(a); await t.wait(120); await t.penDrag(a, { x: a.x, y: a.y + 50 }); await t.wait(300);
        const r2 = await ranges(); await release();
        return same(r1[0], r0[0]) && !same(r2[0], r0[0]) && same(r2[1], r0[1]) ? true : JSON.stringify({ r0, r1, r2 });
    });
    await t.step('pen: the same near the right labels moves the right axis', async () => {
        const r1 = await ranges(), a = await colPt('right', 0.5);
        await t.penTap(a); await t.wait(120); await t.penDrag(a, { x: a.x, y: a.y + 50 }); await t.wait(300);
        const r = await ranges(); await release();
        return same(r[0], r1[0]) && !same(r[1], r1[1]) ? true : JSON.stringify({ r1, r });
    });
    done(await t.close());

    // ── A circular curve: the turn shown chosen on the window shown; a Y range set by hand
    // chooses it then ──
    // (a wind turning 20° every half hour, for two days: 960° a day — the last 4 h cross 0:
    // 320, 340, 0, 20 … 120)
    const wind = Array.from({ length: 97 }, (_, k) => [( 96 - k ) * 1800, String(( 240 + 20 * ( k - 48 ) + 3600 ) % 360)]);
    // (the points of the window shown: their values, the jumps marked, the Y axis' range)
    const shownCurve = () => t.E(`(()=>{ const c=graphAt(0).chart, x=c.scales['x-axis-0'], ys=c.scales['y-axis-0'];
        const p=c.data.datasets[0].data.filter(q=>q && typeof q.y==='number' && q.x>=x.min && q.x<=x.max);
        const y=p.map(q=>q.y); return { n: p.length, lo: Math.min(...y), hi: Math.max(...y), jumps: p.filter((q,i)=>i && q.hecCircularJump).length,
            steps: p.filter((q,i)=>i && Math.abs(q.y-p[i-1].y)>180).length, axis: [ys.min, ys.max] }; })()`);
    const windCard = range => card({ defaultTimeRange: range, statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.wind', type: 'line', lineMode: 'lines' }] }] });
    t = await openCard(windCard('24h'), { height: 700, mock: { series: true, rows: { 'sensor.wind': wind } } });
    await t.wait(1500);
    await t.step('a circular curve going round more than a turn in the window: put in one turn, its jumps dashed', async () => {
        const r = await shownCurve();
        return r.hi - r.lo <= 360 && r.jumps >= 2 && r.jumps === r.steps ? true : JSON.stringify(r);
    });
    await t.step('zoomed to the last 4 h, where it crosses 0 (more than a turn before them): continuous there — 320, 340, 360, 380 …', async () => {
        await t.E(`chooseRange(4)`); await t.wait(1500);
        const r = await shownCurve();
        return r.n >= 8 && r.hi - r.lo <= 360 && !r.jumps && !r.steps ? true : JSON.stringify(r);
    });
    await t.step('the Y axis moved by hand a turn up: the curve with it, a turn up, still continuous', async () => {
        const r0 = await shownCurve();
        await t.E(`(()=>{ const c=graphAt(0).chart; c._hecSetYRanges([[c.scales['y-axis-0'].min+360, c.scales['y-axis-0'].max+360]]); })()`); await t.wait(300);
        const r1 = await shownCurve();
        return Math.abs(r1.lo - r0.lo - 360) < 1e-6 && Math.abs(r1.hi - r0.hi - 360) < 1e-6 && !r1.jumps && !r1.steps ? true : JSON.stringify({ r0, r1 });
    });
    await t.step('the padlock released: the curve back where it was', async () => {
        await t.E(`(()=>{ const c=graphAt(0).chart; c.hecSetYAxisLocked(false); c.update(); })()`); await t.wait(300);
        const r = await shownCurve();
        return r.lo < 360 && r.hi - r.lo <= 360 && !r.jumps && !r.steps ? true : JSON.stringify(r);
    });
    await t.step('back to 24 h, the Y axis moved by hand: every value in the turn around the range\'s middle, its jumps dashed there', async () => {
        await t.E(`chooseRange(24)`); await t.wait(1500);
        await t.E(`graphAt(0).chart._hecSetYRanges([[500, 860]])`); await t.wait(300);
        const r = await shownCurve();
        return r.lo >= 500 && r.hi < 860 && r.jumps >= 2 && r.jumps === r.steps ? true : JSON.stringify(r);
    });
    await t.step('a value on the edge of the turn (140 for the turn 500–860): at its start, 500, even with the middle rounded off by its last digit (680.0000000000001)', async () => {
        const r = await t.E(`[680, 680.0000000000001, 679.9999999999999].map(c => window.HXLocal_Chart.hecCircular.place([0, 120, 240, 0, 140], 360, 0, 4, c).values)`);
        return r.every((v, i) => v.every(x => x >= [680, 680.0000000000001, 679.9999999999999][i] - 180 && x < 860) && v[4] < 501) ? true : JSON.stringify(r);
    });
    await t.step('a wind swinging back and forth over the edge of the turn (185° / 195°, the edge at 190°), the Y axis automatic: no jump back and forth — past the edge by a twentieth of a turn at most; one jump once it goes further (260°); a turn and a tenth at most', async () => {
        const r = await t.E(`(()=>{ const s = [0, 10, 350, 0, 20, 340, 0, 60, 120, 170, 185, 195, 185, 195, 185, 195, 185, 195, 260, 320, 0, 40, 60, 0, 350, 10];
            const v = window.HXLocal_Chart.hecCircular.place(s, 360, 0, s.length - 1).values;
            return { jumps: v.filter((x, i) => i && Math.abs(x - v[i - 1]) > 180).length, at: v.findIndex((x, i) => i && Math.abs(x - v[i - 1]) > 180), span: Math.max(...v) - Math.min(...v) }; })()`);
        return r.jumps === 1 && r.at === 18 && r.span <= 396 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── More than two groups of units: the small values on one axis, the large ones on the other,
    // the axis with more curves on the left — decided once drawn, never changed by a zoom or a
    // move —; Behavior ▸ Y axis ▸ Right moves a curve there, saved ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.h1' }, { entity: 'sensor.t1' }, { entity: 'sensor.w1' }] }] }),
        { height: 800, mock: { states: { 'sensor.h1': { state: 38, unit: '%', state_class: 'measurement' }, 'sensor.t1': { state: 52, unit: '°C', state_class: 'measurement' },
                                         'sensor.w1': { state: 3, unit: 'W', state_class: 'measurement' } },
                               rows: { 'sensor.h1': [[20 * 3600, '40'], [3600, '38']], 'sensor.t1': [[20 * 3600, '50'], [3600, '52']],
                                       'sensor.w1': [[20 * 3600, '3'], [10 * 3600, '700'], [9 * 3600, '3']] } } });
    await t.wait(2500);
    const axes = () => t.E(`(()=>{ const c = graphAt(0).chart; return { axes: c.options.scales.yAxes.map(a => a.id + ':' + (a.scaleLabel.labelString ?? '')).join(), sides: c.data.datasets.map(d => d.yAxisID) }; })()`);
    await t.step('%, °C and W (peaks at 700 W, 3 W now): % and °C on the left (two curves), W on the right; the left axis "% / °C"', async () => {
        const r = await axes();
        return r.axes === 'y-axis-0:% / °C,y-axis-1:W' && r.sides.join() === 'y-axis-0,y-axis-0,y-axis-1' ? true : JSON.stringify(r);
    });
    await t.step('a zoom and a move of the time: the sides kept', async () => {
        await t.E(`el.instance.setTimeRangeFromString('3h', true)`); await t.wait(1200);
        await t.E(`el.instance.moveTimeWindow(+window.HXLocal_moment(el.instance.startTime).subtract(2, 'hour'))`); await t.wait(1200);
        const r = await axes();
        return r.sides.join() === 'y-axis-0,y-axis-0,y-axis-1' ? true : JSON.stringify(r);
    });
    await t.step('Behavior ▸ Y axis ▸ (Left in bold) Right on the % curve: on the right axis ("% / W"), saved on the curve', async () => {
        await t.longPress(await t.E('legendPt(0,0)')); await t.E(`el.querySelector('#et_0_behavior').click()`); await t.wait(300);
        await t.E(`el.querySelector('#et_0_behavior_yaxis').click()`); await t.wait(300);
        const l = await t.E(`[...el.querySelectorAll('#et_0_behavior_yaxis_sub a')].map(a => a.textContent + (a.style.fontWeight === 'bold' ? '*' : '')).join(' | ')`);
        await t.E(`el.querySelector('#et_0_yaxis_right').click()`); await t.wait(1200);
        const r = await axes(), saved = await t.E(`graphAt(0).entities[0].yAxis`);
        return l === 'Left* | Right | Locked' && r.axes === 'y-axis-0:°C,y-axis-1:% / W' && saved === 'right' ? true : JSON.stringify({ l, r, saved });
    });
    done(await t.close());

    // ── With two Y axes: the legend's swatches triangles, each pointing to its axis' side; Behavior ▸ Y axis ▸ Locked, one label ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }),
        { height: 1200, mock: { series: true, language: 'fr' } });
    await t.wait(1200);
    await t.step('two axes: each label\'s swatch a triangle (left, right); one axis: none — the lock "Verrouillé", with two axes as with one', async () => {
        const marks = await t.E(`[0, 1].map(i => graphAt(i).chart.legend.legendItems.map(it => it.hecMark || '-').join(',')).join(' | ')`);
        const lock = async (i) => { await t.longPress(await t.E(`moPt(${i})`)); await t.wait(400); await t.E(`el.querySelector('#et_0_behavior').click()`); await t.wait(300);
            await t.E(`el.querySelector('#et_0_behavior_yaxis').click()`); await t.wait(300); const l = await t.E(`el.querySelector('#et_0_ylock').textContent`);
            await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1190); await t.wait(400); return l; };
        const two = await lock(0), one = await lock(1);
        return marks === 'left,right | -' && two === 'Verrouillé' && one === 'Verrouillé' ? true : JSON.stringify({ marks, two, one });
    });
    done(await t.close());

    // ── One group of units, yAxis: auto (auto-unit, the default, never splits one group) by amplitude — the values each curve usually takes, all the
    // card knows of it, never the window's: a curve taking less than a tenth of the axis goes on
    // the right; a zoom changes nothing; the padlock closed, nothing changes ──
    t = await openCard(card({ yAxis: 'auto', graphs: [{ type: 'line', entities: [{ entity: 'sensor.p1' }, { entity: 'sensor.p2' }] }] }),
        { height: 800, mock: { states: { 'sensor.p1': { state: 120, unit: 'W', state_class: 'measurement' }, 'sensor.p2': { state: 95, unit: 'W', state_class: 'measurement' } },
                               rows: { 'sensor.p1': [[20 * 3600, '0'], [12 * 3600, '2000'], [5 * 3600, '100'], [2 * 3600, '120']],
                                       'sensor.p2': [[20 * 3600, '5'], [12 * 3600, '20'], [5 * 3600, '105'], [2 * 3600, '95']] } } });
    await t.wait(2500);
    const sides = () => t.E(`graphAt(0).chart.data.datasets.map(d => d.yAxisID).join()`);
    await t.step('24 h: the small one (5 to 105 W, the axis 0 to 2000 W) on the right', async () => {
        const s = await sides();
        return s === 'y-axis-0,y-axis-1' ? true : s;
    });
    await t.step('the padlock closed, 3 h (both near 100 W): nothing changes', async () => {
        await t.E(`(()=>{ const c=graphAt(0).chart; c.hecSetYAxisLocked(true); c.update(); })()`); await t.wait(300);
        await t.E(`el.instance.setTimeRangeFromString('3h', true)`); await t.wait(1500);
        const s = await sides();
        return s === 'y-axis-0,y-axis-1' ? true : s;
    });
    await t.step('the padlock open, 3 h again (both near 100 W in the window): the sides kept — the values the curves usually take, not the window\'s', async () => {
        await t.E(`(()=>{ const c=graphAt(0).chart; c.hecSetYAxisLocked(false); c.update(); })()`); await t.wait(300);
        await t.E(`el.instance.setTimeRangeFromString('3h', true)`); await t.wait(1500);
        const s = await sides();
        return s === 'y-axis-0,y-axis-1' ? true : s;
    });
    done(await t.close());

    // ── yAxis: auto-unit (the default), auto-scale, auto — set by the user: what decides a second
    // axis (several units; a curve shown ten times higher on its own axis; either), the curves
    // then shared by one rule: p1 0–2000 W and p2 5–105 W (a gap of scale), t1 a temperature and h1 a humidity (other units) ──
    const _modes = { 'sensor.p1': { state: 120, unit: 'W', state_class: 'measurement' }, 'sensor.p2': { state: 95, unit: 'W', state_class: 'measurement' }, 'sensor.t1': { state: 20, unit: '°C', state_class: 'measurement' }, 'sensor.h1': { state: 60, unit: '%', state_class: 'measurement' } };
    const _modeRows = { 'sensor.p1': [[20 * 3600, '0'], [12 * 3600, '2000'], [5 * 3600, '100'], [2 * 3600, '120']],
                        'sensor.p2': [[20 * 3600, '5'], [12 * 3600, '20'], [5 * 3600, '105'], [2 * 3600, '95']],
                        'sensor.t1': [[20 * 3600, '18'], [12 * 3600, '22'], [2 * 3600, '20']],
                        'sensor.h1': [[20 * 3600, '40'], [12 * 3600, '90'], [5 * 3600, '55'], [2 * 3600, '60']] };
    for( const [mode, ents, expected, why] of [
        [undefined, ['p1', 'p2'], 'y-axis-0,y-axis-0', 'not set (auto-unit): one unit, a gap of scale — one axis'],
        ['auto-unit', ['p1', 't1'], 'y-axis-0,y-axis-1', 'auto-unit: two units — two axes'],
        ['auto-scale', ['p2', 'h1'], 'y-axis-0,y-axis-0', 'auto-scale: two units (5–105 W, 40–90 %), no gap of scale — one axis'],
        ['auto-scale', ['p1', 't1'], 'y-axis-0,y-axis-1', 'auto-scale: two units (0–2000 W, 18–22 °C), a gap of scale — two axes'],
        ['auto-scale', ['p1', 'p2'], 'y-axis-0,y-axis-1', 'auto-scale: one unit, a gap of scale — two axes'],
        ['auto', ['p1', 'p2'], 'y-axis-0,y-axis-1', 'auto: a gap of scale — two axes'],
        ['auto', ['p1', 't1'], 'y-axis-0,y-axis-1', 'auto: two units — two axes'] ] ) {
        t = await openCard(card({ ...( mode ? { yAxis: mode } : {} ), graphs: [{ type: 'line', entities: ents.map(e => ({ entity: 'sensor.' + e })) }] }),
            { height: 800, mock: { states: _modes, rows: _modeRows } });
        await t.wait(2500);
        await t.step(`yAxis ${why}`, async () => {
            const s = await t.E(`graphAt(0).chart.data.datasets.map(d => d.yAxisID).join()`);
            return s === expected ? true : s;
        });
        done(await t.close());
    }

    // ── One group of units, yAxis auto (#361): a curve goes on the right only when it would be
    // shown there ten times higher, measured on the graduations — a flat curve (batteries at
    // 100 %) or one the right axis wouldn't enlarge enough stays on the left ──
    t = await openCard(card({ yAxis: 'auto', graphs: [{ type: 'line', entities: [{ entity: 'sensor.b1' }, { entity: 'sensor.b2' }, { entity: 'sensor.b3' }] }] }),
        { height: 800, mock: { states: { 'sensor.b1': { state: 75, unit: '%', state_class: 'measurement' }, 'sensor.b2': { state: 100, unit: '%', state_class: 'measurement' }, 'sensor.b3': { state: 70, unit: '%', state_class: 'measurement' } },
                               rows: { 'sensor.b1': [[20 * 3600, '57'], [12 * 3600, '57'], [10 * 3600, '75'], [2 * 3600, '75']],
                                       'sensor.b2': [[20 * 3600, '100'], [2 * 3600, '100']],
                                       'sensor.b3': [[20 * 3600, '68'], [12 * 3600, '72'], [5 * 3600, '69'], [2 * 3600, '70']] } } });
    await t.wait(2500);
    await t.step('a flat curve (a battery at 100 %) and one varying 68 to 72 % beside one 57 to 75 %: all on the left — the right axis would show them no higher, or not ten times', async () => {
        const s = await t.E(`graphAt(0).chart.data.datasets.map(d => d.yAxisID).join()`);
        return s === 'y-axis-0,y-axis-0,y-axis-0' ? true : s;
    });
    done(await t.close());

    // ── A point's value, the same everywhere (set by the user: "c'est moche mais c'est juste"):
    // its data's, its tooltip's, its place read on its Y axis in the unit the axis shows for it —
    // the figures and the multiple may change, the physical value never; never two multiples of
    // one SI unit on one axis; a siConversionFactor however absurd (saved by older versions:
    // 1000, 0.001) honoured — more than two multiples imposed: the graph split ──
    // (each curve's values constant — rows —, in W: power 16 640 W, power2 300 W; power_kw 1.2 kW)
    const _rows = { 'sensor.power': [[7200, '16640']], 'sensor.power2': [[7200, '300']], 'sensor.power_kw': [[7200, '1.2']] };
    const _raw = { 'sensor.power': 16640, 'sensor.power2': 300, 'sensor.power_kw': 1200 };   // (in W)
    const _own = { ..._raw, 'sensor.power_kw': 1.2 };   // (as Home Assistant gives them: the internal values)
    // (every curve of every graph: its physical value (W) as its tooltip shows it and as read on its axis; its internal value; its unit in its axis' title; the units of each axis — a fault: its text)
    const physical = t => t.E(`(()=>{ const I = el.instance, P = { m: 1e-3, '': 1, k: 1e3, M: 1e6 }, BASES = ['W', 'Wh', 'VA', 'var'];
        const si = u => { for( const p of ['', 'k', 'M', 'm'] ) { const b = u.slice(p.length); if( u.startsWith(p) && BASES.includes(b) ) return { base: b, f: P[p] }; } return null; };
        const out = [];
        for( const g of I.graphsInDisplayOrder() ) {
            const titles = Object.fromEntries(g.chart.options.scales.yAxes.map(a => [a.id, ( a.scaleLabel.labelString ?? '' ).split(' / ')]));
            for( const [id, units] of Object.entries(titles) ) { const b = units.map(u => si(u)?.base).filter(Boolean); if( new Set(b).size < b.length ) out.push(id + ': two multiples of one unit: ' + units.join(' / ')); }
            g.chart.data.datasets.forEach((ds, di) => {
                const k = ds.data.findIndex(p => p && isFinite(p.y)); if( k < 0 ) { out.push(ds.entity_id + ': no point'); return; }
                const y = ds.data[k].y, axisU = ds.axisUnit ?? ds.unit;
                if( !titles[ds.yAxisID]?.includes(axisU) ) out.push(ds.entity_id + ': drawn in ' + axisU + ', its axis titled ' + titles[ds.yAxisID]?.join(' / '));
                const tip = String(I._tooltipValue(g.type, ds, { datasetIndex: di, index: k, yLabel: y, xLabel: '' })).replace(/[\u00a0\u202f,]/g, '').trim();
                const m = tip.match(/^(-?[0-9.]+)[ ]*([^ ]+)/), tw = m ? +m[1] * ( si(m[2])?.f ?? NaN ) : NaN, f = si(axisU)?.f ?? NaN;
                // (read on the axis as a person does: its place between two labels, in the axis' title's unit — a pixel or so of doubt)
                const s = g.chart.scales[ds.yAxisID], ax = s.ticks.map((l, i) => ({ v: +String(l).replace(/[\u00a0\u202f, ]/g, ''), px: s.getPixelForTick(i) })).filter((x, i) => String(s.ticks[i]).trim() !== '' && isFinite(x.v)), A = ax[0], B = ax[ax.length - 1];
                const py = g.chart.getDatasetMeta(di).data[k]._model.y, per = ( B.v - A.v ) / ( B.px - A.px ), aw = ( A.v + ( py - A.px ) * per ) * f;
                out.push({ id: ds.entity_id, axis: aw, doubt: Math.abs(per * 2 * f), internal: y, tooltip: tw, unit: axisU, graph: I.graphsInDisplayOrder().indexOf(g) });
            });
        }
        return out; })()`);
    const _check = (r, graphs) => {
        const faults = r.filter(x => typeof x === 'string');
        for( const x of r.filter(x => typeof x === 'object') ) {
            const near = v => Math.abs(v - _raw[x.id]) <= 1e-6 * _raw[x.id];
            if( Math.abs(x.internal - _own[x.id]) > 1e-9 * _own[x.id] ) faults.push(`${x.id}: its internal value ${x.internal}, not in its own unit (${_own[x.id]})`);
            if( Math.abs(x.axis - _raw[x.id]) > x.doubt || !near(x.tooltip) ) faults.push(`${x.id}: ${_raw[x.id]} W, its tooltip ${x.tooltip} W, read on its axis (${x.unit}) ${x.axis} W`);
        }
        const n = new Set(r.filter(x => typeof x === 'object').map(x => x.graph)).size;
        if( graphs !== undefined && n !== graphs ) faults.push(`${n} graphs, ${graphs} expected`);
        return faults.length ? faults.join(' / ') : true;
    };
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('W and kW, automatically: on each axis one multiple — each point the same value in its data, its tooltip and read on its axis', async () => _check(await physical(t), 1));
    done(await t.close());
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', siConversionFactor: 1000 }, { entity: 'sensor.power2', siConversionFactor: 0.001 }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('siConversionFactor imposing mW on a curve and kW on another (absurd, as older versions saved them): one axis each — ugly, but each point the same value in its data, its tooltip and read on its axis', async () => {
        const r = await physical(t), _units = r.filter(x => typeof x === 'object').map(x => x.unit).join();
        return _units === 'mW,kW' ? _check(r, 1) : `drawn in ${_units} — ${_check(r, 1)}`;
    });
    done(await t.close());
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', siConversionFactor: 1000 }, { entity: 'sensor.power2', siConversionFactor: 0.001 }, { entity: 'sensor.power_kw', siConversionFactor: 1000 }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('three multiples of W imposed (mW, kW, W): never two on one axis — the graph split in two —, each point the same value everywhere', async () => _check(await physical(t), 2));
    done(await t.close());

    // ── siHarmonizeMultiple (set by the user): graph — the curves of one SI unit in a graph and its
    // linked graphs in one multiple, the best for the largest of their values; none — each its
    // own (an automatic siConversionFactor: two on a graph, two Y axes); a siConversionFactor
    // wins over it ──
    const units = r => r.filter(x => typeof x === 'object').map(x => x.unit).join();
    t = await openCard(card({ graphs: [{ group: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('siHarmonizeMultiple graph (the default): 16 640 W and 300 W in two linked graphs — both in kW, the best for the largest; each point the same value everywhere', async () => {
        const r = await physical(t);
        return units(r) === 'kW,kW' ? _check(r, 2) : `drawn in ${units(r)} — ${_check(r, 2)}`;
    });
    await t.step('siHarmonizeMultiple graph: the legend\'s values in that multiple too (kW) — homogeneous, never mixed', async () => {
        const v = await t.E(`el.instance.graphsInDisplayOrder().map(g => g.chart.data.datasets.map(d => el.instance._legendValue(d)).join()).join(' / ')`);
        return /^\([\d.,\s]+ kW\) \/ \([\d.,\s]+ kW\)$/.test(v) ? true : v;
    });
    done(await t.close());
    // (8 600 W at most: its axis graduated up to 10 000, then to 9 000 at most in a window it stays low in)
    const _peak = [...Array(48)].map((_, k) => [86400 - k * 1800, String(k === 10 ? 8600 : 300 + 40 * k)]);
    t = await openCard(card({ graphs: [{ group: [{ type: 'line', height: 120, entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }] }), { mock: { series: true, rows: { 'sensor.power': _peak, 'sensor.power2': [[86400, '200'], [3600, '300']] } } });
    await t.wait(2500);
    await t.step('the unit chosen from the axis\' graduations too: 8 600 W at most on an axis up to 10 000 — in kW, its linked graph too; the same over a shorter window its values stay low in', async () => {
        const at = () => t.E(`el.instance.graphsInDisplayOrder().map(g => { const d = g.chart.data.datasets[0], s = g.chart.scales[d.yAxisID]; return d.axisUnit + ' ' + Math.max(...s.ticks.map(l => +String(l).replace(/,/g, '') || 0)); })`);
        const all = await at();
        await t.E(`(()=>{ const I = el.instance; I.setTimeRangeFromString('2h'); I.updateHistory(); })()`); await t.wait(2000);
        const short = await at();
        return /^kW 10,kW /.test(all.join()) && short.every(x => x.startsWith('kW ')) ? true : JSON.stringify({ all, short });
    });
    done(await t.close());
    // (as the user's: two temperatures on the left, the power's graduations tied to theirs; its statistics
    // — the values around the window kept for its scale, in the unit it's drawn in)
    const _days = f => [...Array(288)].map((_, k) => [6 * 86400 - k * 1800, String(f(k))]);
    const _heat = p => ({ series: true, rows: { 'sensor.temp': _days(k => (22 + 2.4 * Math.sin(k / 20)).toFixed(1)), 'sensor.power': _days(p) }, states: { 'sensor.temp': { state: 22, unit: '°C', state_class: 'measurement' } } });
    const _axis = () => t.E(`(()=>{ const c = graphAt(0).chart, d = c.data.datasets[1]; return { unit: d.axisUnit, top: Math.max(...c.scales[d.yAxisID].ticks.map(l => +String(l).replace(/,/g, '') || 0)), most: Math.max(...d.data.map(p => p.yMax ?? p.y ?? 0)) }; })()`);
    const _heated = (p, extra = {}) => openCard(card({ ...extra, statistics: { enabled: true, mode: 'mean' }, defaultTimeRange: '6d', refresh: { automatic: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.temp' }, { entity: 'sensor.power' }] }] }), { mock: _heat(p) });
    t = await _heated(k => k % 40 === 5 ? 9700 : k % 40 < 5 ? 6000 : 36);
    await t.wait(4000);
    await t.step('its statistics shown, the axis up to 10 000 W: written in kW; the internal values in W, as high as the axis', async () => {
        const r = await _axis();
        return r.unit === 'kW' && r.top >= 9 && r.top < 20 && r.most > 6000 && r.most <= 9700 ? true : JSON.stringify(r);
    });
    done(await t.close());
    t = await _heated(k => k % 40 < 5 ? 5200 : 36);
    await t.wait(4000);
    await t.step('the axis reaching 10 000 W later, the window following the present: in kW from then on', async () => {
        const before = await _axis();
        await t.E(`setState('sensor.power', '9700')`); await t.wait(5000);
        const after = await _axis();
        return before.unit === 'W' && before.top < 10000 && after.unit === 'kW' && after.top >= 9 && after.top < 20 ? true : JSON.stringify({ before, after });
    });
    done(await t.close());
    // (the graph off the screen as its unit changes, drawn once it comes on it)
    t = await openCard(card({ statistics: { enabled: true, mode: 'mean' }, defaultTimeRange: '6d', graphs: [{ type: 'line', height: 900, entities: [{ entity: 'sensor.temp' }] }, { type: 'line', entities: [{ entity: 'sensor.temp' }, { entity: 'sensor.power' }] }] }), { height: 500, mock: _heat(k => k % 40 === 5 ? 9700 : k % 40 < 5 ? 6000 : 36) });
    await t.wait(5000);
    await t.step('its graph off the screen as its unit changes: written in kW once on it, the internal values in W', async () => {
        await t.E('window.scrollTo(0, 5000)'); await t.wait(2500);
        const r = await t.E(`(()=>{ const c = graphAt(1).chart, d = c.data.datasets[1]; return { unit: d.axisUnit, top: Math.max(...c.scales[d.yAxisID].ticks.map(l => +String(l).replace(/,/g, '') || 0)), most: Math.max(...d.data.map(p => p.yMax ?? p.y ?? 0)) }; })()`);
        return r.unit === 'kW' && r.top >= 9 && r.top < 20 && r.most > 6000 && r.most <= 9700 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (the YAML's bounds in the curve's unit, whatever the multiple written; an axis of several units: each as it is)
    for( const [what, graph, unit, top] of [['ymax: 12000 for a sensor in W: 12 kW, written so', { ymax: 12000, entities: [{ entity: 'sensor.temp', yAxis: 'left' }, { entity: 'sensor.power', yAxis: 'right' }] }, 'kW', 12],
        ['ymax: 500 for a sensor in W: 500 W', { ymax: 500, entities: [{ entity: 'sensor.temp', yAxis: 'left' }, { entity: 'sensor.power', yAxis: 'right' }] }, 'W', 500],
        ['ymax: 12000 with siConversionFactor: 0.001 — a sensor in W written in kW: 12 kW', { ymax: 12000, entities: [{ entity: 'sensor.temp', yAxis: 'left' }, { entity: 'sensor.power', yAxis: 'right', siConversionFactor: 0.001 }] }, 'kW', 12],
        ['ymax: 12 with unit: kW — Home Assistant\'s W overwritten: 12 kW', { ymax: 12, entities: [{ entity: 'sensor.temp', yAxis: 'left' }, { entity: 'sensor.power', yAxis: 'right', unit: 'kW' }] }, 'kW', 12],
        ['one axis for °C and W: each unit as it is', { yAxis: 'left', entities: [{ entity: 'sensor.temp' }, { entity: 'sensor.power' }] }, 'W', 10000]] ) {
        t = await openCard(card({ statistics: { enabled: false }, defaultTimeRange: '6d', graphs: [{ type: 'line', ...graph }] }), { mock: _heat(k => k % 40 === 5 ? 9700 : 36) });
        await t.wait(3000);
        await t.step(what, async () => { const r = await _axis(); return r.unit === unit && r.top === top ? true : JSON.stringify(r); });
        done(await t.close());
    }
    // (the padlock's range, kept with the page loaded again)
    t = await _heated(k => k % 40 === 5 ? 9700 : k % 40 < 5 ? 6000 : 36, { enablePersistence: 'entities' });
    await t.wait(4000);
    await t.step('the padlock closed on an axis written in kW, the page loaded again: the same range', async () => {
        const at = () => t.E(`(()=>{ const c = graphAt(0).chart, s = c.scales[c.data.datasets[1].yAxisID]; return { unit: c.data.datasets[1].axisUnit, min: Math.round(s.min), max: Math.round(s.max), locked: c.hecYAxisLocked() }; })()`);
        await t.E('graphAt(0).chart.hecSetYAxisLocked(true)'); await t.wait(2500);
        const a = await at(), name = await t.E('window.CFG.cardName'), cfg = await t.E('window.CFG');
        await t.page.addInitScript(c => { window.CFG = c; }, { ...cfg, cardName: name }); await t.page.reload(); await t.wait(5000);
        const b = await at();
        return a.locked && b.locked && a.unit === 'kW' && a.max > 8000 && b.unit === 'kW' && a.min === b.min && a.max === b.max ? true : JSON.stringify({ a, b });
    });
    done(await t.close());
    t = await openCard(card({ siHarmonizeMultiple: 'none', graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2' }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('siHarmonizeMultiple none: 16 640 W and 300 W in one graph — each its own, kW and W, on two Y axes; each point the same value everywhere', async () => {
        const r = await physical(t);
        return units(r) === 'kW,W' ? _check(r, 1) : `drawn in ${units(r)} — ${_check(r, 1)}`;
    });
    done(await t.close());
    t = await openCard(card({ siHarmonizeMultiple: 'none', graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2', siConversionFactor: 1000 }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('siHarmonizeMultiple none, a siConversionFactor on a curve: it wins — kW (its own best) and mW (imposed: × 1000)', async () => {
        const r = await physical(t);
        return units(r) === 'kW,mW' ? _check(r, 1) : `drawn in ${units(r)} — ${_check(r, 1)}`;
    });
    done(await t.close());
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2' }] }] }), { mock: { series: true, rows: _rows } });
    await t.wait(1500);
    await t.step('Appearance ▸ SI multiples: in a graph\'s menu, not a curve\'s; Per curve chosen there — kW, W on two axes; Common (graph) back — kW, kW', async () => {
        // (a menu opened — graph: its handle's; entity: a curve's label's —, its Appearance submenu: its SI multiples line)
        const open = how => t.E(`(()=>{ const I = el.instance, g = I.graphs[0]; ${how}; el.querySelector('#et_0_appearance').click(); })()`).then(() => t.wait(400));
        const line = () => t.E(`!!el.querySelector('#et_0_appearance_harmonize')?.offsetParent`);
        const choose = async label => {
            await open('I.showGraphMenu(0, g, 100, 100)');
            await t.E(`el.querySelector('#et_0_appearance_harmonize').click()`); await t.wait(400);
            await t.E(`[...el.querySelectorAll('[id^="et_0_"] a')].find(a => a.textContent === '${label}' && a.offsetParent).click()`); await t.wait(1500);
            const r = await physical(t); return { units: units(r), ok: _check(r, 1) };
        };
        await open(`I.showEntityCurveMenu(0, 'sensor.power', g, { from: 'label', clientX: 100, clientY: 100 })`);
        const r = { curveMenu: await line() };
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300);
        r.none = await choose('Per curve');
        r.graph = await choose('Common (graph)');
        return !r.curveMenu && r.none.units === 'kW,W' && r.none.ok === true && r.graph.units === 'kW,kW' && r.graph.ok === true && !t.errors.length ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
