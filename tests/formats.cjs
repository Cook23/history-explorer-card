// The card's formats, by the room there is — normal, small, very small —: where the
// Y axes' units and the rows' names are, the margins, what is drawn at an edge in line.
const { openCard } = require('./lib.cjs');

// The side margins of a card w px wide: 4 px, growing past 560 px, 16 px at most from 1400 px
const edgeOf = w => Math.round(Math.min(16, 4 + Math.max(0, w - 560) / 70));

const card = extra => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...extra });

module.exports = async function()
{
    let failed = 0, passed = 0;
    const done = r => { failed += r.failed ?? 0; passed += r.passed ?? 0; };
    const G = [{ group: [{ type: 'line', entities: [{ entity: 'sensor.temp' }, { entity: 'sensor.power' }] }, { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] }] },
               { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] }];
    const mock = { series: true, states: { 'sensor.temp': { state: 21.7, unit: '°C', state_class: 'measurement' } } };
    let t = await openCard(card({ graphs: G }), { height: 1200, mock });
    // (the window and the card given their widths)
    const size = async (win, w) => { await t.page.setViewportSize({ width: win, height: 1200 });
        await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(700); };
    // (each graph: its margins, its axes' columns, what is above, its symbols' places; the units
    // as drawn: their text, their angle, their middle, their top)
    const look = () => t.E(`el.instance.graphsInDisplayOrder().map(g => { const c = g.chart, x = c.ctx, a = c.chartArea, units = [], was = x.fillText, k = c.currentDevicePixelRatio, m0 = c._hecControlSymbolsAt(), X = c._hecCloseButtonRect();
        x.fillText = function(s, X, Y) { const m = x.getTransform(), w = x.measureText(s).width; if( ['°C', 'W'].includes(String(s)) ) units.push({ s, across: Math.abs(m.b) < 1e-6, mid: ( m.e + X * m.a ) / k, y: ( m.f + Y * m.d ) / k, w }); return was.apply(this, arguments); };
        c.draw(); delete x.fillText;
        return { type: g.type, left: a.left, right: c.width - a.right, top: a.top, legend: Math.max(...( c.legend?.legendHitBoxes ?? [] ).filter(b => b.width > 0).map(b => b.top + b.height / 2)), width: c.width, h: g.graphHeight, canvas: c.height, units, handle: m0.handle.x, names: c._hecRowNames()?.map(n => n.text), widths: c.options.scales.yAxes.map(y => y.hecWidth) }; })`);
    const edges = () => t.E(`(()=>{ const c = document.querySelector('#maincard') ?? el.querySelector('#maincard'), r = c.getBoundingClientRect(), d = el.querySelector('#dl_0').getBoundingClientRect(), e = el.querySelector('#dr_0').getBoundingClientRect(); return [d.left - r.left, r.right - e.right]; })()`);
    const near = (a, b, e = 1.5) => Math.abs(a - b) <= e;

    // What is drawn on something else, or past the graph's edges, in that format: a list of faults
    const clashes = name => t.E(`el.instance.graphsInDisplayOrder().flatMap((g, i) => { const c = g.chart, out = [], over = (p, q) => p && q && p.x < q.x + q.width - 1 && q.x < p.x + p.width - 1 && p.y < q.y + q.height - 1 && q.y < p.y + p.height - 1;
        const icons = [c._hecLockAndHandleRect(), c._hecLinkMarkerRect(), c._hecCloseButtonRect()].filter(Boolean);
        icons.forEach(k => { if( k.x < 0 || k.x + k.width > c.width ) out.push('an icon out'); });
        const x = c.ctx, was = x.fillText, k = c.currentDevicePixelRatio, units = [], ticks = [];
        x.fillText = function(s, X, Y) { const m = x.getTransform(), w = x.measureText(s).width, mid = ( m.e + X * m.a ) / k, y = ( m.f + Y * m.d ) / k, l = x.textAlign === 'center' ? mid - w / 2 : x.textAlign === 'right' ? mid - w : mid;
            if( Math.abs(m.b) < 1e-6 ) ( ['°C', 'W', 'kWh'].includes(String(s)) ? units : /^[-\\d ., ]+$/.test(s) && String(s).trim() && y < c.chartArea.bottom + 1 && ( l + w < c.chartArea.left || l > c.chartArea.right ) ? ticks : [] ).push({ s, x: l, y: y - 4.5, width: w, height: 9 }); return was.apply(this, arguments); };
        c.draw(); delete x.fillText;
        units.forEach(u => { if( u.x < 3 || u.x + u.width > c.width - 3 ) out.push('unit out ' + u.s); if( icons.some(k => over(k, u)) ) out.push('unit under an icon ' + u.s); if( ticks.some(k => over(k, u)) ) out.push('unit on a graduation ' + u.s); });
        if( ${name === 'small'} && ( g.type === 'line' || g.type === 'bar' ) && units.length !== c.options.scales.yAxes.length ) out.push('units: ' + units.length);
        if( ${name !== 'very small'} && !c._hecIconsOverLegend && ( c.legend?.legendHitBoxes ?? [] ).some(L => L.width > 0 && icons.some(k => over(k, { x: L.left, y: L.top, width: L.width, height: L.height }))) ) out.push('legend under an icon');
        return out.map(o => i + ': ' + o); })`);

    for( const [name, win, w, edge, col] of [['normal', 1000, 700, 6, 49], ['normal', 870, 840, 8, 49], ['normal', 1300, 1000, 10, 49], ['normal', 1300, 1200, 13, 49], ['normal', 1700, 1600, 16, 49]] )
        await t.step(`${name} — a card ${w} px wide: the units along their axes, ${col} px columns, margins of ${edge} px, the toolbar and the handle in line with them; the rows' names above them; a timeline as wide as the card, from 1000 px lined up with the curves`, async () => {
            await size(win, w); const [l, r, tl] = await look(), e = await edges();
            return l.left === edge + col && l.right === edge + col && l.units.length === 2 && l.units.every(u => !u.across) && near(l.handle, edge) && e.every(x => near(x, edge))
                && l.h === 250 && r.names.length === 1 && r.left === l.left && tl.names.length === 2 && tl.right === ( w < 1000 ? edge : l.right ) && tl.left === ( w < 1000 ? edge : l.left ) ? true : JSON.stringify({ l, r, tl, e });
        });
    await t.step('small — a window 400 px wide: the units above their axes, across, centred on their line, a line above the first graduation and one under the legend; 35 px columns, the graph 16 px higher', async () => {
        await size(400, 390); const [l] = await look();
        const at = [l.left, l.width - l.right];
        return l.left === 39 && l.right === 39 && l.units.length === 2 && l.units.every((u, i) => u.across && near(u.mid, at[i]) && near(u.y, l.top - 14, 1) && near(u.y - l.legend, 18, 1)) && l.h === 266 && near(l.canvas, 266) ? true : JSON.stringify(l);
    });
    await t.step('very small — a card 200 px wide, in a large window: the labels in the plot, as wide as the card but its margins, no unit; back to normal: as before', async () => {
        await size(1000, 200); const [l, r] = await look();
        await size(1000, 700); const [n] = await look();
        return l.left === 4 && l.right === 4 && !l.units.length && l.h === 250 && r.left === 4 && r.names.length === 1 && n.left === 55 && n.units.every(u => !u.across) && n.h === 250 ? true : JSON.stringify({ l, r, n });
    });
    await t.step('the margins grow with the card, a little at a time: never a plot narrower on a wider card', async () => {
        const out = [];
        for( const w of [600, 800, 850, 900, 999, 1001, 1100, 1300, 1400, 1500] ) { await size(1600, w); const [l] = await look(); out.push([w, l.left - 49, l.width - l.left - l.right]); }
        return out.every(([w, e]) => e === edgeOf(w)) && out.every((x, k) => !k || x[2] > out[k - 1][2] && x[1] >= out[k - 1][1]) && out[0][1] === 5 && out[9][1] === 16 ? true : JSON.stringify(out);
    });
    await t.step('the window alone crossing 640 px, the card\'s width unchanged: small, then normal again', async () => {
        await size(1000, 390); const [a] = await look();
        await t.page.setViewportSize({ width: 600, height: 1200 }); await t.wait(500); const [b] = await look();
        await t.page.setViewportSize({ width: 1000, height: 1200 }); await t.wait(500); const [c] = await look();
        return a.left === 53 && b.left === 39 && b.units.every(u => u.across) && c.left === 53 && c.h === 250 ? true : JSON.stringify({ a, b, c });
    });
    await t.step('a row\'s name nearer its own row than the one above, a timeline\'s and an arrowline\'s', async () => {
        await size(1000, 700);
        const r = await t.E(`el.instance.graphsInDisplayOrder().map(g => g.chart).filter(c => c._hecRowNames() && c.data.labels.length > 1).map(c => { const band = c.getDatasetMeta(0).controller.rowHeight(), n = c._hecRowNames(); return n[1].y - ( n[0].y + n[0].height + band ); })`);
        return r.length > 0 && r.every(gap => gap >= 3.5) ? true : JSON.stringify(r);
    });
    await t.step('a row\'s name above it: a click, a long press on it are the row\'s, on its band the plot\'s', async () => {
        await size(1000, 700);
        const r = await t.E(`(()=>{ const c = el.instance.graphsInDisplayOrder()[2].chart, n = c._hecRowNames(), v = c.getDatasetMeta(1).data[0]._view;
            // (the first one's under the handle: its lower part)
            return [n.map(x => [c._hecContactAt(x.x + 5, x.y + x.height * 0.8), c._hecYAxisIndexAt(x.x + 5, x.y + x.height * 0.8)]), c._hecContactAt(v.x + v.width / 2, v.y + v.height / 2)]; })()`);
        return r[0].every(([z, i], k) => z.zone === 'yAxis' && z.label === k && i === k) && r[1].zone === 'plot' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── yLabels asked for, labelAreaWidth a number ──
    t = await openCard(card({ labelAreaWidth: 90, graphs: [{ type: 'line', yLabels: 'above', entities: [{ entity: 'sensor.temp' }] }, { type: 'line', yLabels: 'outside', entities: [{ entity: 'sensor.temp' }] }] }), { height: 900, mock });
    await t.step('yLabels: above on a large screen, outside: as asked, whatever the format; labelAreaWidth: 90 — the column that wide', async () => {
        await size(1000, 700); const [a, b] = await look(); await size(400, 390); const [c, d] = await look();
        return a.units[0].across && !b.units[0].across && c.units[0].across && !d.units[0].across && [a, b, c, d].every((x, k) => x.left === ( k < 2 ? 96 : 94 )) ? true : JSON.stringify({ a, b, c, d });
    });
    done(await t.close());

    // ── What is drawn never on something else, in every format: with a legend, without; linked graphs, their chain icon ──
    for( const [what, extra] of [['with their legends', {}], ['without a legend', { legendVisible: false }]] ) {
        t = await openCard(card({ ...extra, graphs: [{ group: [{ type: 'line', entities: [{ entity: 'sensor.temp' }, { entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.temp' }] },
            { type: 'bar', entities: [{ entity: 'sensor.energy' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }] }), { height: 1600, mock });
        await t.step(`linked graphs ${what}: in every format, nothing past the graph's edges; each unit clear of the icons and of its graduations; the legend's labels clear of them but on a very small card`, async () => {
            const bad = [];
            for( const [name, win, w] of [['normal', 1500, 1450], ['normal', 1300, 1200], ['normal', 1000, 700], ['small', 400, 390], ['small', 360, 344], ['very small', 360, 168]] ) {
                await size(win, w);
                const r = await clashes(name);
                if( r.length ) bad.push([name, w, r]);
            }
            return !bad.length ? true : JSON.stringify(bad);
        });
        done(await t.close());
    }

    // (names as long as the room, a close button: a label ends right where the icon starts)
    t = await openCard(card({ graphs: [] }), { height: 700, mock });
    await t.step('graphs added from the card, 320 to 1000 px wide: the legend never under the close button nor the handle — but a label too wide beside them, as agreed —, its place kept from where the legend starts', async () => {
        await t.E(`el.instance.addCurves(['sensor.power', 'sensor.temp', 'sensor.power2', 'sensor.tank'], 'default')`); await t.wait(900);
        await t.E(`el.instance.graphs.forEach(g => { g.chart.data.datasets.forEach((d, i) => { d.name = d.label = 'A long name of a curve number ' + i; }); el.instance.redrawChart(g); })`);
        const bad = [];
        for( let w = 320; w <= 1000; w += 40 ) { await size(1000, w); const r = ( await clashes('normal') ).filter(x => /legend/.test(x));
            const m = await t.E(`el.instance.graphs.map(g => { const c = g.chart, l = c.legend, X = c._hecCloseButtonRect(); return l.rightMargin < 5 || l.leftMargin >= l.width ? null : Math.round(l.left + l.width - l.rightMargin - ( X.x - 4 )); })`);
            if( r.length || m.some(v => v) ) bad.push([w, r, m]); }
        return !bad.length ? true : JSON.stringify(bad);
    });
    done(await t.close());

    // ── Without a title; look: mini; a right graduation without its label ──
    t = await openCard(card({ header: 'hide', uiLayout: { sticky: 'top' }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.temp' }, { entity: 'sensor.power' }] }] }), { height: 900, mock });
    await t.step('without a title: the toolbar 8 px from the card\'s top, in line with the graphs, in every format; on a very small card, no box without a graduation in it', async () => {
        const bad = [];
        for( const [win, w] of [[1300, 1200], [1000, 700], [400, 390], [1000, 200]] ) {
            await size(win, w);
            const r = await t.E(`(()=>{ const m = el.querySelector('#maincard').getBoundingClientRect(), b = el.querySelector('#tb_0').getBoundingClientRect(), c = el.instance.graphs[0].chart, boxes = [];
                const k = c.scales['y-axis-1'] ?? c.scales['y-axis-0']; return { top: Math.round(b.top - m.top), left: Math.round(b.left - m.left), pad: c.options.layout.padding.left, boxes: ( k._hecLabelBoxes ?? [] ).length, labels: ( k._hecDeferredLabels ?? [] ).filter(l => String(l.label).trim()).length }; })()`);
            if( r.top !== 8 || r.left !== r.pad || r.boxes > r.labels || ( w === 200 && !r.boxes ) ) bad.push({ w, ...r });
        }
        return !bad.length ? true : JSON.stringify(bad);
    });
    done(await t.close());
    t = await openCard(card({ look: 'mini', graphs: [{ type: 'line', entities: [{ entity: 'sensor.temp' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }), { height: 900, mock });
    await t.step('look: mini — the labels in the plot in every format, the plot as wide as the card but its margins; a timeline\'s name above its row', async () => {
        const bad = [];
        for( const [win, w, edge] of [[1500, 1400, 16], [1300, 1200, 13], [1000, 700, 6], [400, 390, 4], [1000, 168, 4]] ) {
            await size(win, w); const r = await look();
            if( !r.every(g => g.left === edge && g.right === edge && !g.units.length) || r[1].names.length !== 1 ) bad.push({ w, r });
        }
        return !bad.length ? true : JSON.stringify(bad);
    });
    done(await t.close());

    // ── A phone, a tablet, turned: the window alone changes, the card follows ──
    // (the window's width and height upright; the format upright, then lying)
    for( const [device, W, H, upright, lying] of [['a phone', 360, 780, 'small', 'normal'], ['a large phone', 412, 915, 'small', 'normal'], ['a tablet', 864, 1382, 'normal', 'normal'], ['a small tablet', 600, 960, 'small', 'normal']] ) {
        t = await openCard(card({ uiLayout: { sticky: 'top' }, graphs: G }), { height: H, mock, touch: true });
        await t.page.setViewportSize({ width: W, height: H });
        await t.E(`(()=>{ document.body.style.width='auto'; const h = document.getElementById('host'); h.style.width='auto'; h.style.margin='0 8px'; })()`); await t.wait(900);
        const turn = async (w, h) => { await t.page.setViewportSize({ width: w, height: h }); await t.wait(900); };
        const FORMAT = { small: { above: true, column: 35 }, normal: { above: false, column: 49 } };
        // (what the format gives, against what is there; nothing wider than the window)
        const faults = async (name, w) => {
            const f = FORMAT[name], edge = edgeOf(w - 16), g = await look(), out = await clashes(name);
            if( g[0].left !== edge + f.column || g[0].units.length !== 2 || g[0].units.some(u => u.across !== f.above) ) out.push('format: ' + JSON.stringify(g[0]));
            if( g.some(x => x.width !== g[0].width || Math.abs(x.width - ( w - 16 )) > 1 || Math.abs(x.canvas - x.h) > 1) ) out.push('size: ' + JSON.stringify(g.map(x => [x.width, x.canvas, x.h])));
            const o = await t.E(`(()=>{ const d = el.querySelector('#dl_0').getBoundingClientRect(), e = el.querySelector('#dr_0').getBoundingClientRect(), f = el.querySelector('#b7_0').getBoundingClientRect(); return { over: document.documentElement.scrollWidth - innerWidth, bar: d.right > e.left && Math.abs(d.top - e.top) < 5, field: f.left < 0 || f.right > innerWidth }; })()`);
            if( o.over > 0 || o.bar || o.field ) out.push('toolbar: ' + JSON.stringify(o));
            return out;
        };
        await t.step(`${device} (${W} × ${H}): ${upright} upright, ${lying} lying, ${upright} again — each as its format says, nothing past the window nor on something else`, async () => {
            const bad = [];
            for( const [name, w, h] of [[upright, W, H], [lying, H, W], [upright, W, H]] ) { await turn(w, h); const f = await faults(name, w); if( f.length ) bad.push([w, h, f]); }
            return !bad.length ? true : JSON.stringify(bad);
        });
        await t.step(`${device} turned: the window of time, the graphs, a curve hidden and the padlock kept`, async () => {
            await t.E(`(()=>{ const I = el.instance, g = I.graphsInDisplayOrder()[0]; I.toggleDatasetHidden(g, 1); g.chart.hecSetYAxisLocked(true); I.setTimeRangeFromString('3h', true); })()`); await t.wait(600);
            const state = () => t.E(`(()=>{ const I = el.instance; return JSON.stringify([Math.round(( I.endTime - I.startTime ) / 60000), I.graphsInDisplayOrder().map(g => [g.type, g.entities.map((e, i) => [e.entity, g.chart.isDatasetVisible(i)]), g.chart.hecYAxisLocked(), g.chart.hecYAxisLocked() ? g.chart.options.scales.yAxes.map(a => { const s = g.chart.scales[a.id]; return [s.min, s.max].map(v => Math.round(v * 100)); }) : null])]); })()`);
            const a = await state(); await turn(H, W); const b = await state(); await turn(W, H); const c = await state();
            return a.includes('false') && a === b && a === c ? true : [a, b, c].join('\n');
        });
        await t.step(`${device} turned with a menu open: still open, whole on the screen`, async () => {
            await turn(W, H); await t.E(`el.instance.openButtonMenu('range', 0)`); await t.wait(400);
            const at = () => t.E(`(()=>{ const m = el.querySelector('#ey_0'), r = m.getBoundingClientRect(); return { open: m.style.display === 'block', in: r.left >= 0 && r.right <= innerWidth + 1 && r.top < innerHeight && r.bottom <= innerHeight + 1, r: [r.left, r.right, r.top, r.bottom].map(Math.round) }; })()`);
            const a = await at(); await turn(H, W); const b = await at(); await turn(W, H); const c = await at();
            return [a, b, c].every(x => x.open && x.in) ? true : JSON.stringify([a, b, c]);
        });
        done(await t.close());
    }

    // ── Numbers too wide for their column: on several lines, cut between their thousands only ──
    {
        const st = (state, unit) => ({ state, unit, state_class: 'measurement' });
        const states = { 'sensor.lux': st(70000, 'lx'), 'sensor.count': st(70000, 'steps'), 'sensor.big': st(-6000000, 'steps'), 'sensor.co2': st(20000, 'ppm'), 'sensor.ac': st(24000, 'BTU/h'), 'sensor.power5': st(5000, 'W'), 'sensor.fine': st(12.345, 'steps') };
        for( const yLabels of ['outside', 'above'] ) {
            t = await openCard(card({ yLabels, graphs: Object.keys(states).flatMap(entity => [100, 250].map(height => ({ type: 'line', height, entities: [{ entity }] }))) }), { height: 3000, mock: { series: true, states } });
            await t.wait(800);
            await t.step(`${yLabels} — numbers of 5 to 8 figures: each line whole thousands, never two numbers over each other, nor past the axis' ends, the card's edge, on their unit; one that fits on one line; lux in klx, ppm in ‰, BTU/h in kBTU/h`, async () => {
                const r = await t.E(`el.instance.graphsInDisplayOrder().map(g => { const c = g.chart, s = c.scales[c.options.scales.yAxes[0].id], x = c.ctx, k = c.currentDevicePixelRatio, out = [], was = x.fillText;
                    x.fillText = function(l, X, Y) { const m = x.getTransform(), w = x.measureText(l).width; if( Math.abs(m.b) < 1e-6 && x.textAlign === 'right' && m.e / k + X <= c.chartArea.left && l !== String(new Date(el.instance.startTime).getFullYear()) && /^-?[\\d,.]+$/.test(l) ) out.push({ l: String(l), x0: m.e / k + X - w, y: m.f / k + Y }); return was.apply(x, arguments); };
                    c.draw(); delete x.fillText; out.sort((a, b) => a.y - b.y);
                    return { id: g.entities[0].entity, unit: s.options.scaleLabel.labelString, ticks: s.ticks, out, top: s.top, bottom: s.bottom, edge: ${yLabels === 'outside' ? 's.left + 8' : '0'} }; })`);
                const bad = r.filter(g => {
                    const joined = g.out.map(o => o.l).join(''), want = g.ticks.join('');
                    return joined !== want || g.out.some((o, i) => o.x0 < g.edge || o.y < g.top - 1 || o.y > g.bottom + 1 || ( i && o.y - g.out[i - 1].y < 12 ) || !/^(-?\d{1,3}(,\d{3})*(\.\d+)?|\d{3}(,\d{3})*),?$/.test(o.l));
                });
                const lines = id => r.filter(g => g.id === id).map(g => g.out.length / g.ticks.length);
                return !bad.length && lines('sensor.count').every(n => n > 1) && lines('sensor.power5').every(n => n === 1) && r.filter(g => g.id === 'sensor.lux').every(g => g.unit === 'klx') && r.filter(g => g.id === 'sensor.co2').every(g => g.unit === '‰') && r.filter(g => g.id === 'sensor.ac').every(g => g.unit === 'kBTU/h') ? true : JSON.stringify(bad.length ? bad : r).slice(0, 1500);
            });
            done(await t.close());
        }
    }

    // ── With a finger: a row's name dragged, in the small format ──
    t = await openCard(card({ graphs: [{ type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] }, { type: 'line', entities: [{ entity: 'sensor.temp' }] }] }), { height: 900, mock, touch: true });
    await t.step('small, with a finger: a tap then a drag of a row\'s name onto the other row moves it there', async () => {
        await size(400, 390);
        const order = () => t.E(`el.instance.graphsInDisplayOrder()[0].entities.map(e => e.entity).join()`), a = await order();
        await t.tapDrag(await t.E('tlPt(0,1)'), await t.E('tlPt(0,0)')); await t.wait(600); const b = await order();
        return a === 'binary_sensor.a,binary_sensor.b' && b === 'binary_sensor.b,binary_sensor.a' ? true : a + ' -> ' + b;
    });
    done(await t.close());
    return { passed, failed };
};
