// The options README_Full documents that no other suite tests: each one set, what it does —
// the legend, the tooltip, the timelines' texts and colors, a graph's colors and spacing, the
// Y axis' margins, the sizes, the theme, the toolbar, the entity selector's filters, the
// present's offset, the time ranges, the entity options' priorities, an angle by its state
// class, the statistics' period
const fs = require('fs');
const path = require('path');
const { openCard } = require('./lib.cjs');

const H = 3600;
// (a color as the browser writes it: to compare two written differently)
const CSS = `const css = c => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#000'; x.fillStyle = c; return x.fillStyle; };`;

// The five icons a README's options table ends each option with — where it can be set, empty
// elsewhere (tools/docs-images/level-icons.cjs): the card, entityOptions, beside a group:, an item, an entity —, as the
// lists of history-options.js (O) say; the options that aren't in them: their own
const OWN_SCOPES = { look: 'COGIE', title: 'I', entities: 'I', group: 'I', options: 'GI', entity: 'E', attribute: 'E', show: 'COGIE', type: 'OIE', exclude: 'CGIE',
                     defaultInfoPanel: 'A', infoPanel: 'A' };
function scopeBoxes(option, O)
{
    const [block, key] = option.split('.');
    const k = !key ? option : O.BLOCK_KEYS[block]?.[key] ?? ( block === 'tooltip' ? key === 'behavior' ? 'tooltipBehavior' : O.CURVE_TOOLTIP_FIELDS.find(f => f === key + 'Tooltip') : undefined );
    const s = OWN_SCOPES[option] ?? ( block === 'gestures' ? 'A' : null ) ?? ( O.ENTITY_ONLY_KEYS.includes(k) ? 'OE' : O.GRAPH_ONLY_KEYS.includes(k) ? 'CGI' : O.GRAPH_OPTION_KEYS.includes(k) ? 'COGIE' : 'C' );
    if( s === 'A' ) return null;
    const _levels = c => [...'COGIE'].map(b => s.includes(b) ? b : c);
    return `<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/levels/${_levels('-').join('')}.svg" alt="${_levels('·').join(' ')}" height="16">`;
}

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    // ── A card of many options at once (each test reads only its own) ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
            showCurrentValues: false, stateTextMode: 'raw', axisAddMarginMin: true, axisAddMarginMax: true, labelAreaWidth: 90,
            lineGraphHeight: 180, barGraphHeight: 120, timelineBarHeight: 18, timelineBarSpacing: 30, uimode: 'dark',
            uiLayout: { invertZoom: true }, defaultTimeOffset: '1h',
            filterEntities: ['sensor.*power*', 'binary_sensor.*'], excludeFilterEntities: 'sensor.power_kw',
            tooltip: { stateTextMode: 'auto', showColorsLine: false, showColorsTimeline: false, showLabel: false, showDuration: true },
            stateColors: { 'binary_sensor.a.on': '#000001', 'door.on': '#000002', 'binary_sensor.on': '#000003', 'on': '#000004',
                           'binary_sensor.b': '#000005', 'person.home': '--hec-test-color' },
            entityOptions: { 'sensor.net_energy': { lineMode: 'lines' }, 'volume_storage': { lineMode: 'stepped', color: '#000006' }, 'sensor': { lineMode: 'curves', width: 3 } },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw', legendVisible: false }] },
                     { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] },
                     { type: 'line', lineColor: ['#010101', '#020202'], entities: [{ entity: 'sensor.rain' }, { entity: 'sensor.tank' }] },
                     { type: 'bar', entities: [{ entity: 'sensor.energy' }] },
                     { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] }] },
            { height: 1600, mock: { series: true, extraStates: { 'sensor.heading': { entity_id: 'sensor.heading', state: '10', last_changed: new Date().toISOString(), last_updated: new Date().toISOString(),
                attributes: { friendly_name: 'heading', state_class: 'measurement_angle' } } } },
              // (--hec-test-color: a theme variable of the test page, tests/page.html)
            });
        await t.wait(2000);
        const G = gi => `graphAt(${gi}).chart`;

        await t.step('legendVisible: false on an entity — its label out of the legend, its curve drawn', async () => {
            // (a label left out stays in Chart.js' list, marked hecHidden: not drawn, no room taken)
            const r = await t.E(`({ labels: ${G(0)}.legend.legendItems.filter(i => !i.hecHidden).map(i => i.text), drawn: ${G(0)}.data.datasets[1].data.length > 0 && !${G(0)}.data.datasets[1].hidden })`);
            return JSON.stringify(r.labels) === '["power"]' && r.drawn ? true : JSON.stringify(r);
        });
        await t.step('showCurrentValues: false — no value now in the legend labels', async () => {
            const r = await t.E(`${G(0)}.legend.legendItems.map(i => i.hecLegendValue)`);
            return r.every(v => !v) ? true : JSON.stringify(r);
        });
        await t.step('lineColor: a list — each entity of the graph without its own color takes the one at its place', async () => {
            const r = await t.E(`(()=>{ ${CSS} return ${G(2)}.data.datasets.map(d => css(d.borderColor)); })()`);
            return JSON.stringify(r) === '["#010101","#020202"]' ? true : JSON.stringify(r);
        });
        await t.step('stateTextMode: raw — a timeline\'s rows show the raw states; tooltip.stateTextMode: auto — its tooltip the names Home Assistant gives them', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, c = ${G(1)}; I._hass.localize = k => /\\.state\\.on$/.test(k) ? 'Activé' : ''; I.stateTexts.clear();
                const i = c.data.datasets[0].data.findIndex(d => d[2] === 'on');
                return { row: c.options.elements.textFunction('on', c.data.datasets, 0), tip: I._tooltipValue('timeline', c.data.datasets[0], { index: i }) }; })()`);
            return r.row === 'on' && r.tip === 'Activé' ? true : JSON.stringify(r);
        });
        await t.step('stateColors: an entity\'s state, else its device class\'s, else its domain\'s, else every entity\'s; an entity\'s own fallback; a CSS variable', async () => {
            const r = await t.E(`(()=>{ ${CSS} const I = el.instance, c = (d, dc, e, v) => css(I.getStateColor(d, dc, e, v));
                return [c('binary_sensor', 'door', 'binary_sensor.a', 'on'), c('binary_sensor', 'door', 'binary_sensor.c', 'on'), c('binary_sensor', undefined, 'binary_sensor.c', 'on'),
                        c('switch', undefined, 'switch.x', 'on'), c('binary_sensor', undefined, 'binary_sensor.b', 'weird'), c('person', undefined, 'person.me', 'home')]; })()`);
            return JSON.stringify(r) === '["#000001","#000002","#000003","#000004","#000005","#123456"]' ? true : JSON.stringify(r);
        });
        await t.step('entityOptions as a dictionary: the entity\'s entry, else its device class\'s, else its domain\'s — one only, never merged', async () => {
            const r = await t.E(`['sensor.net_energy', 'sensor.tank', 'sensor.power'].map(e => { const o = el.instance.getEntityOptions(e) ?? {}; return [o.lineMode, o.color ?? null, o.width ?? null]; })`);
            return JSON.stringify(r) === '[["lines",null,null],["stepped","#000006",null],["curves",null,3]]' ? true : JSON.stringify(r);
        });
        await t.step('axisAddMarginMin / axisAddMarginMax: a margin below and above the curves', async () => {
            const r = await t.E(`(()=>{ const c = ${G(0)}, ys = c.data.datasets.flatMap(d => d.data.map(p => p.y)).filter(y => y !== null && isFinite(y)), s = c.scales[c.options.scales.yAxes[0].id];
                return { min: s.min, max: s.max, dmin: Math.min(...ys), dmax: Math.max(...ys) }; })()`);
            return r.min < r.dmin && r.max > r.dmax ? true : JSON.stringify(r);
        });
        await t.step('labelAreaWidth: the label area left of the graphs that wide', async () => {
            // (from the graph's side margin)
            const r = await t.E(`[0, 1].map(gi => Math.round(${G('gi')}.chartArea.left - ${G('gi')}.options.layout.padding.left))`);
            return r.every(x => x === 90) ? true : JSON.stringify(r);
        });
        await t.step('lineGraphHeight, barGraphHeight, timelineBarHeight, timelineBarSpacing: a line graph 180 px, a bar graph 120 px (and its interval selector), a timeline\'s bars 18 px', async () => {
            const r = await t.E(`({ line: graphAt(0).graphHeight, bar: graphAt(3).graphHeight, bars: ${G(1)}.options.scales.yAxes[0].barThickness ?? ${G(1)}.options.scales.yAxes[0].barThickness })`);
            return r.line === 180 && r.bar === 144 && r.bars === 14 ? true : JSON.stringify(r);
        });
        await t.step('uimode: dark — the dark theme\'s colors, whatever Home Assistant\'s', async () => {
            const r = await t.E(`({ dark: el.instance.ui.darkMode, labels: el.instance.graphColors(graphAt(0).graphConfig).labels })`);
            return r.dark === true ? true : JSON.stringify(r);
        });
        await t.step('uiLayout.invertZoom: the magnifiers − and + work the other way round — the left one zooms in', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, h0 = I.activeRange.minutes / 60; const b = [...el.querySelectorAll('.hec-mag')].filter(e => /^b[45]_0$/.test(e.id))[0]; b.click(); return { h0, h1: I.activeRange.minutes / 60, id: b.id }; })()`);
            return r.h1 < r.h0 ? true : JSON.stringify(r);
        });
        await t.step('filterEntities, excludeFilterEntities: the selector lists only what the filters keep, then what the exclusions leave', async () => {
            await t.E(`(()=>{ const i = el.querySelector('#b7_0'); i.focus(); i.dispatchEvent(new Event('focus')); })()`); await t.wait(800);
            const r = await t.E(`selAll(0)`);
            const ok = r.length > 0 && r.includes('sensor.power') && r.includes('binary_sensor.a') && !r.includes('sensor.power_kw') && !r.includes('sensor.rain');
            await t.page.keyboard.press('Escape');
            return ok ? true : JSON.stringify(r);
        });
        await t.step('defaultTimeOffset (realTimeStep\'s other name): 1h — the present an hour after now, the window ending there', async () => {
            const r = await t.E(`Math.round((el.instance.realTimeEnd().valueOf() - Date.now()) / 60e3)`);
            return r === 60 ? true : `${r} min`;
        });
        await t.step('an entity of state class measurement_angle, without a unit: circular, period 360', async () => {
            const r = await t.E(`el.instance.circularPeriodOf({ entity: 'sensor.heading' })`);
            return r === 360 ? true : JSON.stringify(r);
        });
        await t.step('tooltip.showColorsLine / showColorsTimeline: false — no color boxes; showLabel: false — no series\' name; showDuration — a timeline\'s state with how long it lasted', async () => {
            const r = await t.E(`(()=>{ const l = ${G(0)}, tl = ${G(1)}, ds = tl.data.datasets[0];
                const item = { datasetIndex: 0, index: 0, xLabel: '', yLabel: l.data.datasets[0].data[0].y };
                return { colorsLine: l.options.tooltips.displayColors, colorsTimeline: tl.options.tooltips.displayColors,
                         label: l.options.tooltips.callbacks.label(item, l.data), name: l.data.datasets[0].name,
                         title: tl.options.tooltips.callbacks.title([{ datasetIndex: 0, index: 0, xLabel: '' }], tl.data) }; })()`);
            return r.colorsLine === false && r.colorsTimeline === false && !r.label.includes(r.name) && /\(\d\d:\d\d:\d\d\)$/.test(r.title) ? true : JSON.stringify(r);
        });
        await t.step('an arrowline\'s tooltip: its value, in its unit', async () => {
            const r = await t.E(`(()=>{ const c = ${G(4)}, ds = c.data.datasets[0]; return { v: el.instance._tooltipValue('arrowline', ds, { index: 0 }), unit: ds.unit, state: ds.data[0][2] }; })()`);
            // (its spread around it — the least / the mean / the most —: the mean its value)
            const _v = r.v.replace(r.unit, '').trim().split(' / '), _mean = parseFloat(_v[_v.length === 3 ? 1 : 0]);
            return Math.abs(_mean - r.state) < 0.06 && r.v.endsWith(r.unit) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── barSpacing on a graph, under its options, on an entity: the room between two bars ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: false },
            graphs: [{ type: 'bar', interval: 'daily', barSpacing: 10, entities: [{ entity: 'sensor.energy' }] },
                     { type: 'bar', interval: 'daily', options: { barSpacing: 10 }, entities: [{ entity: 'sensor.gas' }] },
                     { type: 'bar', interval: 'daily', entities: [{ entity: 'sensor.rain', barSpacing: 10 }] }] }, { height: 1200, mock: { series: true } });
        await t.wait(1500);
        await t.step('barSpacing: 10 on a graph, under its options, on an entity — 10 px between two bars', async () => {
            const r = await t.E(`[0, 1, 2].map(gi => { const m = graphAt(gi).chart.getDatasetMeta(0).data.map(b => b._model).filter(b => b && b.width > 0);
                return m.slice(1).map((b, i) => +((b.x - b.width / 2) - (m[i].x + m[i].width / 2)).toFixed(1)); })`);
            return r.every(gaps => gaps.length >= 3 && gaps.every(g => Math.abs(g - 10) <= 1)) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── legendPosition: left — the legend in a column left of the Y labels, in their room ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, labelAreaWidth: 160,
            graphs: [{ type: 'line', legendPosition: 'left', entities: [{ entity: 'sensor.power', name: 'The power drawn by the whole house today' }, { entity: 'sensor.tank' }] },
                     { type: 'line', legendPosition: 'left', height: 110, entities: ['sensor.power', 'sensor.tank', 'sensor.rain', 'sensor.gas', 'sensor.energy', 'sensor.net_energy'].map(entity => ({ entity })) },
                     { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.tank' }] }] }, { height: 1000, mock: { series: true } });
        await t.wait(2000);
        await t.step('legendPosition: left — no room taken over the plot, the plot as wide as a graph with its legend on top; the labels in the left axis\' free room, a long one on two lines', async () => {
            const r = await t.E(`(()=>{ const c = graphAt(0).chart, o = graphAt(2).chart, l = c.legend, ys = Object.values(c.scales).find(s => s.position === 'left');
                const hb = l.legendHitBoxes.filter(b => b.width > 0), fs = l.options.labels.fontSize;
                return { h: l.height, left: c.chartArea.left, right: c.chartArea.right, oLeft: o.chartArea.left, oRight: o.chartArea.right, n: hb.length,
                         inside: hb.every(b => b.left >= ys.left && b.left + b.width <= ys.right - 6), twoLines: hb[0].height > fs * 2, oneLine: hb[1].height < fs * 2,
                         picked: c._hecLegendIndexAt(hb[1].left + 4, hb[1].top + hb[1].height / 2) }; })()`);
            return r.h === 0 && r.left === r.oLeft && r.right === r.oRight && r.n === 2 && r.inside && r.twoLines && r.oneLine && r.picked === 1 ? true : JSON.stringify(r);
        });
        await t.step('legendPosition: left, room to spare — the labels centred in the column, spread (their spacing at most doubled) toward two thirds of its height; the left axis\' unit right of them, half a line from its labels', async () => {
            const r = await t.E(`(()=>{ const c = graphAt(0).chart, l = c.legend, ys = Object.values(c.scales).find(s => s.position === 'left');
                const hb = l.legendHitBoxes.filter(b => b.width > 0), fs = l.options.labels.fontSize, lineH = Math.round(fs * 1.2);
                const top = hb[0].top, bottom = hb[hb.length - 1].top + hb[hb.length - 1].height, gap = hb[1].top - ( hb[0].top + hb[0].height );
                const C = window.HXLocal_Chart, end = ys.right - C.hecTicksWidth(ys, c.ctx) - C.hecTitleWidth(ys) - 6;
                return { centre: Math.abs(( top + bottom ) / 2 - ( l.top + l.bottom ) / 2), gap, lineH, beforeUnit: hb.every(b => b.left + b.width <= end + 1) }; })()`);
            return r.centre <= 2 && r.gap > 4 && r.gap <= r.lineH + 4 && r.beforeUnit ? true : JSON.stringify(r);
        });
        await t.step('legendPosition: left, too many labels for the graph\'s height — one line each, the last row \'…\', the labels it hides shown on a hover', async () => {
            const r = await t.E(`(()=>{ const c = graphAt(1).chart, l = c.legend, m = l._hecColumnMore, fs = l.options.labels.fontSize;
                const shown = l.legendHitBoxes.filter(b => b.width > 0);
                const rv = m && c._hecRevealAt(m.left + 4, (m.top + m.bottom) / 2, false);
                return { area: c.chartArea.bottom - c.chartArea.top, shown: shown.length, oneLine: shown.every(b => b.height < fs * 2), bottom: m && m.bottom <= c.chartArea.bottom + 1, text: rv && rv.text,
                         hidden: l.legendItems.slice(shown.length).map(i => i.text) }; })()`);
            return r.shown >= 1 && r.shown < 6 && r.oneLine && r.bottom && r.hidden.every(n => (r.text || '').includes(n)) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // (the card exported in the next block, read again after it)
    let exportedGroup = null;
    // ── group: linked graphs in the YAML — one block, each graph its own options ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
            graphs: [{ height: 90, alignment: 'none', lineWidth: 3, exclude: 'binary_sensor.b', group: [{ type: 'line', title: 'Power', ymax: 5000, entities: ['sensor.power'] },
                                           { graph: 'timeline', title: 'Doors', entities: ['binary_sensor.*'] }] },
                     { type: 'line', title: 'Tank', ymax: 77, entities: ['sensor.tank'] }] }, { height: 900, mock: { series: true } });
        await t.wait(1500);
        await t.step('group: its graphs linked (one group, the chain between them), the next graph apart; each graph its own title and options, the group\'s options to its graphs', async () => {
            const r = await t.E(`(()=>{ const gs = el.instance.graphsInDisplayOrder(), I = el.instance;
                return { n: gs.length, linked: I.sameGroup(gs[0], gs[1]), apart: I.sameGroup(gs[1], gs[2]),
                         titles: gs.map(g => I.graphConfig(g)?.title), ymax: gs.map(g => I.graphOption(g, 'ymax') ?? null),
                         height: gs.map(g => I.graphOption(g, 'lineGraphHeight') ?? null), chain: !!gs[1].chart.options.linkMarkerVisible && !gs[2].chart.options.linkMarkerVisible }; })()`);
            return r.n === 3 && r.linked && !r.apart && r.titles.join() === 'Power,Doors,Tank' && JSON.stringify(r.ymax) === '[5000,null,77]'
                && r.height[0] === 90 && r.height[1] === 90 && r.height[2] !== 90 && r.chain ? true : JSON.stringify(r);
        });
        await t.step('an item\'s graph: its type; beside group:, exclude for its items, as every other option', async () => {
            const r = await t.E(`(()=>{ const gs = el.instance.graphsInDisplayOrder(); return { type: gs[1].type, doors: gs[1].entities.map(e => e.entity).join() }; })()`);
            return r.type === 'timeline' && r.doors === 'binary_sensor.a' ? true : JSON.stringify(r);
        });
        // (the card's export, read again below)
        let exported = null;
        await t.step('exported: the group\'s options beside group:, each graph its own, none copied onto its graphs or curves', async () => {
            exported = exportedGroup = await t.E(`el.instance.yamlObject({ kind: 'card' }, false)`);
            const [grp, tank] = exported.graphs ?? [], gs = grp?.group ?? [];
            const r = { grp: grp && Object.keys(grp).filter(k => k !== 'group'), height: grp?.height, alignment: grp?.alignment, lineWidth: grp?.lineWidth,
                        graphs: gs.map(g => Object.keys(g).join()), curves: gs.flatMap(g => g.entities.map(e => typeof e === 'string' ? e : Object.keys(e).join())), tank: tank && Object.keys(tank).join() };
            return gs.length === 2 && r.height === 90 && r.alignment === 'none' && r.lineWidth === 3 && r.graphs.join('|') === 'type,title,ymax,entities|type,title,entities'
                && r.curves.every(c => !/lineWidth|alignment|height/.test(c)) && r.tank === 'type,title,ymax,entities' ? true : JSON.stringify(r);
        });
        // (each graph by its title, the groups as runs: 'Power+Doors|Tank')
        const blocks = `(()=>{ const I = el.instance, gs = I.graphsInDisplayOrder(); return gs.map((g, i) => (i && I.sameGroup(gs[i - 1], g) ? '+' : i ? '|' : '') + I.graphConfig(g)?.title).join(''); })()`;
        const G = title => `el.instance.graphsInDisplayOrder().find(g => el.instance.graphConfig(g)?.title === '${title}')`;
        await t.step('where a graph dropped on another goes: by quarters on a graph alone, by thirds on the first or last of a block, by halves inside one', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, at = (t, fs) => fs.map(f => { const p = I.graphDropPlace(${G('Tank')}, t, f); return (p.before ? 'b' : 'a') + (p.linked ? 'L' : ''); }).join(' ');
                return [at(${G('Tank')}, [0.1, 0.3, 0.6, 0.9]), at(${G('Power')}, [0.1, 0.5, 0.9]), at(${G('Doors')}, [0.1, 0.5, 0.9])]; })()`);
            return JSON.stringify(r) === JSON.stringify(['b bL aL a', 'b bL aL', 'bL aL a']) ? true : JSON.stringify(r);
        });
        await t.step('linked to the graph above, unlinked, taken out: the blocks as asked, each graph its own title', async () => {
            const r = [];
            await t.E(`el.instance.linkGraphUp(${G('Tank')})`); await t.wait(500); r.push(await t.E(blocks));
            await t.E(`el.instance.unlinkGraphUp(${G('Doors')})`); await t.wait(500); r.push(await t.E(blocks));
            await t.E(`el.instance.linkGraphUp(${G('Doors')})`); await t.wait(500);
            await t.E(`el.instance.extractGraph(${G('Doors')})`); await t.wait(500); r.push(await t.E(blocks));
            return JSON.stringify(r) === JSON.stringify(['Power+Doors+Tank', 'Power|Doors+Tank', 'Power+Tank|Doors']) ? true : JSON.stringify(r);
        });
        await t.step('a graph dropped inside a block joins it there; dropped out of its block, it leaves it', async () => {
            const r = [];
            await t.E(`el.instance.moveGraph(${G('Doors')}, ${G('Tank')}, true, true)`); await t.wait(500); r.push(await t.E(blocks));
            await t.E(`el.instance.moveGraph(${G('Doors')}, ${G('Tank')}, false, false)`); await t.wait(500); r.push(await t.E(blocks));
            return JSON.stringify(r) === JSON.stringify(['Power+Doors+Tank', 'Power+Tank|Doors']) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }
    // ── an item drawn as several graphs (an entity of a type its graph can't show): exported as a
    // group: of items, each its own type, the title on the first, the item's options beside group: ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
            graphs: [{ type: 'line', title: 'Mixed', ymax: 5000, entities: ['sensor.power', { entity: 'binary_sensor.a', type: 'timeline' }] }] }, { height: 900, mock: { series: true } });
        await t.wait(1500);
        await t.step('an item drawn as several graphs, exported: a group: of items, each its own type, the title on the first, the item\'s options beside group:', async () => {
            const y = await t.E(`el.instance.yamlObject({ kind: 'card' }, false)`);
            const g = y.graphs?.[0] ?? {}, items = g.group ?? [];
            const r = { n: y.graphs?.length, ymax: g.ymax, items: items.map(i => Object.keys(i).join()), types: items.map(i => i.type), title: items.map(i => i.title ?? null), curves: items.flatMap(i => i.entities.map(e => Object.keys(e).join())) };
            return r.n === 1 && r.ymax === 5000 && r.items.join('|') === 'type,title,entities|type,entities' && r.types.join() === 'line,timeline' && JSON.stringify(r.title) === '["Mixed",null]'
                && r.curves.every(c => c === 'entity') ? true : JSON.stringify(r);
        });
        await t.step('the complete export: each curve its name, as it\'s shown (the legend\'s, a timeline\'s row) — the simplified one, none the YAML doesn\'t set', async () => {
            const r = await t.E(`(()=>{ const y = el.instance.yamlObject({ kind: 'card' }, true), I = el.instance;
                const names = (y.graphs[0].group ?? [y.graphs[0]]).flatMap(i => i.entities.map(e => [e.entity, e.name]));
                return { names, shown: I.graphs.flatMap(g => g.entities.map(e => [e.entity, I.nameOf(e.entity, e)])) }; })()`);
            return r.names.length === 2 && JSON.stringify(r.names) === JSON.stringify(r.shown) && r.names.every(([, n]) => typeof n === 'string' && n) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── nameMode: full (Home Assistant's friendly name), entity (the entity's own), auto (the
    // default: the entity's own, the full one where two are alike); the selectors by the card's
    // nameMode only, full by default ──
    {
        const lc = new Date().toISOString(), st = (id, fn) => ({ entity_id: id, state: '42', last_changed: lc, last_updated: lc, attributes: { friendly_name: fn, unit_of_measurement: 'W' } });
        const mock = { series: true,
            extraStates: { 'sensor.pool': st('sensor.pool', 'Channel 2 Électrolyseur Piscine'), 'sensor.a_power': st('sensor.a_power', 'Garage Power'), 'sensor.b_power': st('sensor.b_power', 'Cellar PÖWER.'), 'sensor.lonely': st('sensor.lonely', 'Lonely sensor') },
            entities: { 'sensor.pool': { device_id: 'd1', has_entity_name: true, name: 'Électrolyseur Piscine' }, 'sensor.a_power': { device_id: 'd2', has_entity_name: true, name: 'Power' }, 'sensor.b_power': { device_id: 'd3', has_entity_name: true, name: 'PÖWER.' } },
            devices: { d1: { name: 'Channel 2' }, d2: { name: 'Garage' }, d3: { name: 'Cellar' } } };
        const ids = ['sensor.pool', 'sensor.a_power', 'sensor.b_power', 'sensor.lonely'];
        const names = async (extra, more = {}, sel = ids) => {
            const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: ids }], ...extra }, { height: 900, mock: { ...mock, ...more } });
            await t.wait(1500);
            // (selector: the devices holding sel, by name — a device's, an integration's, Other —, sel's entities in each, in order — under their types)
            const r = await t.E(`({ legend: el.instance.graphs[0].chart.legend.legendItems.map(i => i.text), selector: el.instance.selectorGroups(selAll(0)).map(g => [g.name, g.entities.filter(e => ${JSON.stringify(sel)}.includes(e))]).filter(g => g[1].length) })`);
            done(await t.close());
            return r;
        };
        const full = ['Channel 2 Électrolyseur Piscine', 'Garage Power', 'Cellar PÖWER.', 'Lonely sensor'];
        const t0 = await names({}), t1 = await names({ nameMode: 'entity' }), t2 = await names({ entityOptions: { 'sensor.pool': { nameMode: 'full' } } }),
            t3 = await names({ graphs: [{ type: 'line', entities: ids }, { type: 'line', entities: ['sensor.pool'] }] }),
            t4 = await names({}, { noFormatEntityName: true });
        // (a third power of the Garage device: its full name alike too — the two Garage ones keep their own)
        const t5 = await names({ graphs: [{ type: 'line', entities: [...ids, 'sensor.c_power'] }] },
            { extraStates: { ...mock.extraStates, 'sensor.c_power': st('sensor.c_power', 'Garage Power') }, entities: { ...mock.entities, 'sensor.c_power': { device_id: 'd2', has_entity_name: true, name: 'Power' } } });
        // (one of the Garage device too, its friendly name without the device's: the same device, both by their own names)
        const t7 = await names({ graphs: [{ type: 'line', entities: [...ids, 'sensor.c_power'] }] },
            { extraStates: { ...mock.extraStates, 'sensor.c_power': st('sensor.c_power', 'Power *') }, entities: { ...mock.entities, 'sensor.c_power': { device_id: 'd2', name: 'Power *' } } });
        // (device: each curve its device's name, as it is — Garage twice on the card —, none without
        // one (#353); the selector: the two of Garage in its group, by their own names)
        const voltage = { extraStates: { ...mock.extraStates, 'sensor.c_volt': st('sensor.c_volt', 'Garage Voltage') }, entities: { ...mock.entities, 'sensor.c_volt': { device_id: 'd2', has_entity_name: true, name: 'Voltage' } } };
        const t6 = await names({ nameMode: 'device', graphs: [{ type: 'line', entities: [...ids, 'sensor.c_volt'] }] }, voltage, [...ids, 'sensor.c_volt']);
        const t = await openCard({ type: 'custom:history-explorer-card', statistics: { enabled: false } }, { height: 300, mock });
        await t.step('nameMode: auto by default — the entity\'s own name, the full one where two are alike (letters and digits, case and accents ignored); entity on the card; device: the device\'s name, none without one (#353); full for one entity; the selector by device, whatever nameMode — an entity without one under Other —, a device\'s entities by their own names; an entity in two graphs alike with no other; two of the same device: their own names kept, whether their full names hold it or not; the entity\'s own name Home Assistant\'s (formatEntityName), before 2026.4 its registry\'s', async () => {
            const ok = JSON.stringify(t0.legend) === JSON.stringify(['Électrolyseur Piscine', 'Garage Power', 'Cellar PÖWER.', 'Lonely sensor']) && JSON.stringify(t0.selector) === JSON.stringify([['Cellar', ['sensor.b_power']], ['Channel 2', ['sensor.pool']], ['Garage', ['sensor.a_power']], ['Other', ['sensor.lonely']]])
                && JSON.stringify(t1.legend) === JSON.stringify(['Électrolyseur Piscine', 'Power', 'PÖWER.', 'Lonely sensor']) && JSON.stringify(t1.selector) === JSON.stringify(t0.selector)
                && t2.legend[0] === full[0]
                && JSON.stringify(t3.legend) === JSON.stringify(t0.legend) && JSON.stringify(t4) === JSON.stringify(t0)
                && JSON.stringify(t5.legend) === JSON.stringify(['Électrolyseur Piscine', 'Power', 'Cellar PÖWER.', 'Lonely sensor', 'Power'])
                && JSON.stringify(t7.legend) === JSON.stringify(['Électrolyseur Piscine', 'Power', 'Cellar PÖWER.', 'Lonely sensor', 'Power *'])
                && JSON.stringify(t6.legend) === JSON.stringify(['Channel 2', 'Garage', 'Cellar', 'Lonely sensor', 'Garage']) && JSON.stringify(t6.selector) === JSON.stringify([['Cellar', ['sensor.b_power']], ['Channel 2', ['sensor.pool']], ['Garage', ['sensor.a_power', 'sensor.c_volt']], ['Other', ['sensor.lonely']]]);
            return ok ? true : JSON.stringify({ t0, t1, t2, t3, t4, t5, t6, t7 });
        });
        await t.step('the entity selector\'s filter: case and accents ignored — `electrolyseur` finds Électrolyseur, `*ÉLECTRO*` too, `pôwer` both powers', async () => {
            const shown = async text => { await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type(text); await t.wait(400);
                return t.E(`selShown(0).filter(e => ${JSON.stringify(ids)}.includes(e)).sort()`); };
            const r = [await shown('electrolyseur'), await shown('*ÉLECTRO*'), await shown('pôwer')];
            return JSON.stringify(r) === JSON.stringify([['sensor.pool'], ['sensor.pool'], ['sensor.a_power', 'sensor.b_power']]) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── circular auto-detected for an entity's state in °: an angle, unless its name — its
    // object_id or its own name — says it isn't a direction (elevation, altitude, zenith,
    // inclination, latitude); measurement_angle always; the rule lowpass_dt has ──
    {
        const lc = new Date().toISOString(), st = (id, fn, sc = 'measurement') => ({ entity_id: id, state: '-67.68', last_changed: lc, last_updated: lc, attributes: { friendly_name: fn, unit_of_measurement: '°', state_class: sc } });
        const mock = { series: true, extraStates: { 'sensor.sun_solar_elevation': st('sensor.sun_solar_elevation', 'Sun Solar elevation'), 'sensor.girouette': st('sensor.girouette', 'Girouette'),
            'sensor.sun_a': st('sensor.sun_a', 'Sun Altitude du soleil'), 'sensor.tilt_elevation': st('sensor.tilt_elevation', 'Tilt', 'measurement_angle') },
            entities: { 'sensor.sun_a': { device_id: 'ds', has_entity_name: true, name: 'Altitude du soleil' } }, devices: { ds: { name: 'Sun' } } };
        const t = await openCard({ type: 'custom:history-explorer-card', statistics: { enabled: false } }, { height: 300, mock });
        await t.step('circular for a state in °: the sun\'s elevation (its object_id) not circular, a line; a vane with a neutral name an angle, an arrowline; an altitude by its own name not circular; measurement_angle always circular', async () => {
            const r = await t.E(`['sensor.sun_solar_elevation', 'sensor.girouette', 'sensor.sun_a', 'sensor.tilt_elevation'].map(id => [el.instance.circularPeriodOf({ entity: id }), el.instance.detectDefaultType(id).type])`);
            return JSON.stringify(r) === JSON.stringify([[null, 'line'], [360, 'arrowline'], [null, 'line'], [360, 'arrowline']]) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── the card shown again (back on the page, the page back in front): the entities listed and its
    // statistics probed again, in the background ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', recordedEntitiesOnly: true, statistics: { enabled: true },
            graphs: [{ type: 'line', entities: ['sensor.power'] }] }, { height: 900, mock: { series: true } });
        await t.wait(3000);
        await t.step('the card shown again — the page back in front, the card back on the page —: the entities listed and its statistics probed again, once each time', async () => {
            await t.E(`(()=>{ const I = el.instance; window.__n = { list: 0, probe: 0 };
                const c = I._collectEntities.bind(I); I._collectEntities = () => { __n.list++; c(); };
                const p = I._probeFine.bind(I); I._probeFine = ids => { if( ids.length ) __n.probe++; p(ids); }; })()`);
            await t.E(`Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
            await t.wait(4000);
            const a = await t.E('({ ...__n })');
            // (back on the page: off it AWAY_MS at least — taken off and put back at once, a card made
            // again in place by Home Assistant, is never shown again)
            await t.E(`window.__p = el.parentNode; __p.removeChild(el)`); await t.wait(2300); await t.E(`__p.appendChild(el)`);
            await t.wait(4000);
            const b = await t.E('({ ...__n })');
            return a.list === 1 && a.probe === 1 && b.list === 2 && b.probe === 2 ? true : JSON.stringify({ a, b });
        });
        await t.step('back from Home Assistant\'s entity dialog the card opened (its info panel: a value\'s click, a curve\'s Info): read again once, when it closes — not when it opens, not for another dialog, not for one it didn\'t open', async () => {
            const closed = d => t.E(`(()=>{ const ev = new Event('dialog-closed', { bubbles: true, composed: true }); ev.detail = { dialog: '${d}' }; window.dispatchEvent(ev); })()`);
            const n = () => t.E('({ ...__n })');
            const n0 = await n();
            await closed('ha-more-info-dialog'); await t.wait(2000); const alien = await n();
            await t.E(`el.instance.openEntityInfo(el.instance.graphs[0].entities[0])`); await t.wait(2000); const opened = await n();
            await closed('dialog-box'); await t.wait(2000); const other = await n();
            await closed('ha-more-info-dialog'); await t.wait(4000); const back = await n();
            await closed('ha-more-info-dialog'); await t.wait(2000); const again = await n();
            const same = (x, y) => x.list === y.list && x.probe === y.probe;
            return same(alien, n0) && same(opened, n0) && same(other, n0) && back.list === n0.list + 1 && back.probe === n0.probe + 1 && same(again, back) ? true : JSON.stringify({ n0, alien, opened, other, back, again });
        });
        await t.step('an entity renamed in Home Assistant, the card shown again: its curve\'s name follows, its graph not built again', async () => {
            const r = await t.E(`(()=>{ const g = el.instance.graphs[0], c = g.chart, h = el.instance._hass, st = h.states['sensor.power'];
                el.hass = { ...h, states: { ...h.states, 'sensor.power': { ...st, attributes: { ...st.attributes, friendly_name: 'Renamed power' } } } };
                Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange'));
                window.__chart = c; return true; })()`);
            await t.wait(4000);
            const n = await t.E(`({ label: el.instance.graphs[0].chart.data.datasets[0].label, same: el.instance.graphs[0].chart === window.__chart })`);
            return n.label === 'Renamed power' && n.same ? true : JSON.stringify(n);
        });
        done(await t.close());
    }

    // ── the export read again: the same blocks, the same options at the same levels ──
    if( exportedGroup ) {
        const t = await openCard(exportedGroup, { height: 900, mock: { series: true } });
        await t.wait(1500);
        await t.step('the export of a group: read again, the same block, each graph its options, the group\'s alignment the block\'s, its graphs lined up with each other', async () => {
            const r = await t.E(`(()=>{ const gs = el.instance.graphsInDisplayOrder(), I = el.instance;
                return { n: gs.length, linked: I.sameGroup(gs[0], gs[1]), apart: I.sameGroup(gs[1], gs[2]), titles: gs.map(g => I.graphConfig(g)?.title).join(),
                         ymax: gs.map(g => I.graphOption(g, 'ymax') ?? null), height: gs.map(g => I.graphOption(g, 'lineGraphHeight') ?? null),
                         block: I.groupConfig(gs[0])?.alignment, inner: gs.slice(0, 2).map(g => I.graphConfig(g)?.alignment ?? null),
                         width: gs.map(g => g.entities[0].width) }; })()`);
            return r.n === 3 && r.linked && !r.apart && r.titles === 'Power,Doors,Tank' && JSON.stringify(r.ymax) === '[5000,null,77]' && r.height[0] === 90 && r.height[1] === 90
                && r.height[2] !== 90 && r.block === 'none' && r.inner.every(a => a === null) && r.width[0] === 3 && r.width[2] !== 3 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── alignment: by level — a block's graphs justified, the card's elements as each one says; no room for the time labels (#332) ──
    for( const align of ['left', 'justified', 'none'] ) {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, alignment: align,
            graphs: [{ group: [{ type: 'line', entities: ['sensor.power', 'sensor.tank'] }, { type: 'line', showTimeLabels: false, entities: ['sensor.rain'] }] },
                     { type: 'line', entities: ['sensor.gas'] }, { type: 'line', showTimeLabels: false, entities: ['sensor.energy'] }] }, { height: 1000, mock: { series: true } });
        await t.wait(1500);
        await t.step(`alignment: ${align} — a block's graphs justified (the right axis' room kept by the one without); the graphs alone ${align === 'justified' ? 'lined up on both sides' : align === 'left' ? 'on their left side' : 'as their own axes leave them'}; time labels or not, the same plot`, async () => {
            const r = await t.E(`el.instance.graphsInDisplayOrder().map(g => [g.chart.chartArea.left, g.chart.chartArea.right, g.chart.width - el.instance.edgeRoom()])`);
            // (w: where the plot of a graph without a right axis ends — the side margin's edge)
            const [a, b, c, d] = r, w = a[2];
            const block = a[0] === b[0] && a[1] === b[1] && a[1] < w - 20;
            const alone = c[0] === d[0] && c[1] === d[1] && c[1] >= w - 1;
            const card = align === 'justified' ? c[1] === a[1] && c[0] === a[0] : align === 'left' ? c[0] === a[0] : true;
            return block && ( align === 'justified' ? c[0] === d[0] && c[1] === d[1] : alone ) && card ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── alignment: auto, the default — justified on a wide card, else none (the curves' room first) ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power', yAxis: 'right' }] }, { type: 'timeline', entities: ['binary_sensor.a'] }] }, { width: 1200, height: 800, mock: { series: true } });
        await t.wait(1500);
        await t.step('alignment auto: a card 1000 px wide or more, the line graph (two Y axes) and the timeline lined up on both sides; under it, each its own room; a narrow one, both from the side margin', async () => {
            const at = async w => { await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1500);
                return t.E(`el.instance.graphsInDisplayOrder().map(g => [g.chart.chartArea.left, g.chart.width - g.chart.chartArea.right].map(Math.round))`); };
            const r = { wide: await at(1040), under: await at(960), again: await at(1040), narrow: await at(200) }, edge = x => x.every(v => v > 40), same = l => l[0].join() === l[1].join();
            return same(r.wide) && edge(r.wide[0]) && edge(r.under[0]) && r.under[1].every(v => v < 20) && r.again.join() === r.wide.join() && r.narrow.every(x => x[0] === 4) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── entityOptions as a list: patterns, the first entry winning, the later ones filling in ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
            entityOptions: [{ match: 'sensor.pow*', lineMode: 'lines' }, { match: 'sensor.power?kw', lineMode: 'stepped', color: '#020202' }, { entity: 'sensor.rain', width: 4 }], graphs: [] }, { height: 600 });
        await t.step('entityOptions as a list: * and ? patterns, an entity; every entry matching applies — the first one wins for each option, the later ones fill in', async () => {
            const r = await t.E(`['sensor.power_kw', 'sensor.power', 'sensor.rain', 'sensor.tank'].map(e => { const o = el.instance.getEntityOptions(e) ?? {}; return [o.lineMode ?? null, o.color ?? null, o.width ?? null]; })`);
            return JSON.stringify(r) === '[["lines","#020202",null],["lines",null,null],[null,null,4],[null,null,null]]' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Every entity pattern read alike — an entity's, filterEntities, entityOptions' match —:
    // Home Assistant's wildcards (* ? [abc] [!abc]), the case ignored ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
            filterEntities: 'Sensor.Pow*', entityOptions: [{ match: 'SENSOR.POWER[!_]', lineMode: 'stepped' }],
            graphs: [{ type: 'line', entities: [{ entity: 'Sensor.Power?' }, { entity: 'sensor.[rt]a*' }] }] }, { height: 600 });
        await t.wait(1500);
        await t.step('entity patterns, Home Assistant\'s wildcards, the case ignored, alike everywhere: an entity\'s (? one character, [rt] one of them), filterEntities, entityOptions\' match ([!_] none of them)', async () => {
            const r = await t.E(`(()=>{ const I = el.instance; return { curves: I.graphs[0].entities.map(e => e.entity).sort(), listed: selAll(0).filter(e => !e.startsWith('sensor.pow')).length,
                modes: ['sensor.power2', 'sensor.power_kw'].map(e => I.getEntityOptions(e)?.lineMode ?? null) }; })()`);
            return JSON.stringify(r) === JSON.stringify({ curves: ['sensor.power2', 'sensor.rain', 'sensor.tank'], listed: 0, modes: ['stepped', null] }) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The time ranges: minutes, hours, days, weeks, months, a year ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [] }, { height: 600 });
        await t.step('defaultTimeRange: m, h, d, w, o (months), y (a year) — 30m, 6h, 2d, 2w, 1o (30 days), 3o (91 days), 1y (365 days)', async () => {
            const r = await t.E(`['30m', '6h', '2d', '2w', '1o', '3o', '1y'].map(s => { const I = el.instance; I.setTimeRangeFromString(s); return I.activeRange.minutes; })`);
            return JSON.stringify(r) === JSON.stringify([30, 360, 2880, 20160, 43200, 131040, 525600]) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The tooltip's size: a timeline at least as high as its tooltip; slim, a single day, no date ──
    for( const [size, height] of [['full', 130], ['compact', 115], ['slim', 90]] ) {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, tooltip: { size },
            graphs: [{ type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }, { type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { height: 900, mock: { series: true } });
        await t.wait(1500);
        await t.step(`tooltip.size: ${size} — a timeline of one row ${height} px high${size === 'slim' ? '; a day shown: the time of a value without its date' : ''}`, async () => {
            const r = await t.E(`(()=>{ const g = graphAt(1).chart, p = g.data.datasets[0].data[0];
                return { h: graphAt(0).graphHeight, label: g.options.tooltips.callbacks.label({ datasetIndex: 0, index: 0, xLabel: 'X', yLabel: p.y }, g.data) }; })()`);
            const noDate = size !== 'slim' || /^\d{1,2}:\d\d/.test(r.label);
            return r.h === height && noDate ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── defaultInfoPanel: the YAML's, the switch's — the last one to speak; kept for the user ──
    {
        const cfg = v => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, defaultInfoPanel: v, graphs: [] });
        const t = await openCard(cfg(false), { height: 600 });
        // (the switch Global ▸ Enhanced native history: on or off; clicked)
        const on = async () => { await t.E(`el.querySelector('#bo_0').click()`); await t.wait(200); await t.E(`el.instance._openFirstSubmenu(el.instance._optionsMenu(0), 'all')`); await t.wait(200);
            const v = await t.E(`el.querySelector('#ei_0').getAttribute('aria-checked')`); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300); return v === 'true'; };
        const flip = async () => { await t.E(`el.querySelector('#bo_0').click()`); await t.wait(200); await t.E(`el.instance._openFirstSubmenu(el.instance._optionsMenu(0), 'all')`); await t.wait(200);
            await t.E(`el.querySelector('#ei_0').click()`); await t.wait(900); };
        const reload = async (v, fresh) => {
            const name = await t.E('window.CFG.cardName');
            await t.page.addInitScript(c => { window.CFG = c; }, { ...cfg(v), cardName: name });
            if( fresh ) await t.E('localStorage.clear()');
            await t.page.reload(); await t.wait(3000);
        };
        await t.step('defaultInfoPanel: the YAML\'s value until the switch speaks; the switch kept while the YAML doesn\'t change, on another device too; the YAML changed: its value again', async () => {
            const r = { yaml: await on() };
            await flip(); r.switched = await on();
            await reload(false); r.reloaded = await on();
            await reload(false, true); r.otherDevice = await on();
            await flip(); r.off = await on();
            await reload(false); r.offReloaded = await on();
            await reload(true); r.yamlChanged = await on();
            return !r.yaml && r.switched && r.reloaded && r.otherDevice && !r.off && !r.offReloaded && r.yamlChanged ? true : JSON.stringify(r);
        });
        done(await t.close());
        // (the YAML's alone, the switch never clicked)
        const y = await openCard(cfg(true), { height: 600 });
        await y.step('defaultInfoPanel: true, the switch never clicked: on, on a device that never showed the card too', async () => {
            const on = () => y.E(`!!localStorage.getItem('history-explorer-info-panel')`), name = await y.E('window.CFG.cardName'), r = { here: await on() };
            await y.page.addInitScript(c => { window.CFG = c; }, { ...cfg(true), cardName: name });
            await y.E('localStorage.clear()'); await y.page.reload(); await y.wait(3000); r.other = await on();
            await y.E('localStorage.clear()'); await y.page.reload(); await y.wait(3000); r.third = await on();
            return r.here && r.other && r.third ? true : JSON.stringify(r);
        });
        done(await y.close());
    }

    // ── statistics.period: day — the daily statistics asked ──
    {
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1y', statistics: { enabled: true, period: 'day' },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { height: 600, mock: { series: true, historyDays: 10 } });
        await t.wait(4000);
        await t.step('statistics.period: day — over a year, no hourly statistics: the daily ones where the 5-minute ones are no longer kept (10 days)', async () => {
            const r = await t.E(`[...new Set(__ws.filter(w => w.type === 'recorder/statistics_during_period').map(w => w.period))]`);
            return r.includes('day') && !r.includes('hour') ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── realTimeStep: real time — the time the new values come to on screen —, nothing after a
    // graduation past the present; the time shown after it kept ──
    {
        const open = more => openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '6h', statistics: { enabled: false }, ...more,
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { mock: { series: true } });
        // (the window's end and start from now, in s; the curve's last point from now, in s;
        // real time, nothing after; the graduation, in s; the '>' greyed, its mark shown)
        const win = t => t.E(`(()=>{ const i=el.instance, n=Date.now(), d=graphAt(0).chart.data.datasets[0].data.filter(p=>p && p.y!=null), last=d[d.length-1];
            return { end: Math.round((Date.parse(i.endTime)-n)/1e3), start: Math.round((Date.parse(i.startTime)-n)/1e3), last: last ? Math.round((+new Date(last.x)-n)/1e3) : null,
                     live: !!i.state.autoScroll, after: !!i.state.nothingAfter, grad: Math.round(i.graduationMs()/1e3),
                     greyed: el.querySelector('#b2_0').disabled, mark: getComputedStyle(el.querySelector('#rt_0')).display !== 'none' }; })()`);
        const near = (a, b) => Math.abs(a - b) <= 5;
        const pan = async (t, dx) => { const a = await t.E('graphPtAt(0,0.5)'); await t.drag(a, { x: a.x + dx, y: a.y }); await t.wait(1500); };
        let t = await open({ realTimeStep: '1h' });
        await t.wait(1500);
        await t.step('realTimeStep: 1h — loaded: the window ends an hour after now (6 h long), the curve stops at now; real time — its mark turning under \'>\' —, the \'>\' not greyed: a graduation after it still', async () => {
            const r = await win(t);
            return near(r.end, 3600) && near(r.end - r.start, 6 * 3600) && r.last !== null && Math.abs(r.last) <= 5 && r.live && r.mark && !r.after && !r.greyed ? true : JSON.stringify(r);
        });
        await t.step('realTimeStep: 1h — dragged towards the future: a graduation past the present at most — nothing after, the \'>\' greyed —, still real time', async () => {
            await pan(t, -300);
            const r = await win(t);
            return r.grad > 0 && near(r.end, 3600 + r.grad) && r.live && r.mark && r.after && r.greyed ? true : JSON.stringify(r);
        });
        await t.step('realTimeStep: 1h — a new value: drawn at now, the time shown after the present kept', async () => {
            const g = await win(t);
            await t.E(`setState('sensor.power', '777')`); await t.wait(2500);
            const r = await win(t), y = await t.E(`(()=>{ const d=graphAt(0).chart.data.datasets[0].data.filter(p=>p && p.y!=null); return d[d.length-1].y; })()`);
            return near(r.end, g.end) && Math.abs(r.last) <= 5 && y === 777 && r.live ? true : JSON.stringify({ g, r, y });
        });
        await t.step('realTimeStep: 1h — dragged back a little, the step not wholly on screen (now to an hour after it): no longer real time, no mark, the \'>\' active', async () => {
            // (from a graduation past the present — 2 h after now —, about 1 h 30 back)
            const _px = await t.E(`(()=>{ const i=el.instance; return 5400e3 / ((Date.parse(i.endTime)-Date.parse(i.startTime)) / graphAt(0).chart.hecPlotWidth()); })()`);
            await pan(t, Math.round(_px));
            const r = await win(t);
            return r.end > 0 && r.end < 3600 && !r.live && !r.mark && !r.after && !r.greyed ? true : JSON.stringify(r);
        });
        await t.step('realTimeStep: 1h — a double click on the date: back to the present, an hour after now, real time', async () => {
            await t.E(`(()=>{ const b = el.querySelector('#bx_0'); b.click(); b.click(); })()`); await t.wait(1500);
            const r = await win(t);
            return near(r.end, 3600) && r.live && !r.after ? true : JSON.stringify(r);
        });
        done(await t.close());
        t = await open({});
        await t.wait(1500);
        await t.step('realTimeStep not set: dragged a graduation past now — the latest values off the right edge —, real time, the window following now as new values come, that time kept', async () => {
            await pan(t, -300);
            const a = await win(t);
            await t.E(`setState('sensor.power', '555')`); await t.wait(2500);
            const r = await win(t);
            return a.grad > 0 && near(a.end, a.grad) && a.live && a.after && near(r.end, a.grad) && Math.abs(r.last) <= 5 ? true : JSON.stringify({ a, r });
        });
        await t.step('realTimeStep not set: dragged back past now — now off screen —: the history, no mark', async () => {
            await pan(t, 600);
            const r = await win(t);
            return r.end < 0 && !r.live && !r.mark ? true : JSON.stringify(r);
        });
        done(await t.close());
        t = await open({ realTimeStep: '-1d' });
        await t.wait(1500);
        await t.step('realTimeStep: -1d — the window ending a day before now, real time (the present, a day ago, on screen); a graduation past it at most', async () => {
            const a = await win(t);
            await pan(t, -300);
            const r = await win(t);
            return near(a.end, -86400) && a.live && near(r.end, -86400 + r.grad) && r.live && r.after ? true : JSON.stringify({ a, r });
        });
        done(await t.close());
        t = await open({ defaultTimeOffset: '1h' });
        await t.wait(1500);
        await t.step('defaultTimeOffset: realTimeStep\'s other name — the same', async () => {
            const r = await win(t);
            return near(r.end, 3600) && r.live ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The timelines' names and automatic colors, the time labels, the CSV's formats, a right
    // axis' smallest range, the info panel's own options: the same card with them, and without ──
    {
        const base = { type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: false },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] }] };
        const set = { labelsVisible: false, stateColorSeed: 42, yrangeRight: 500, timeTicks: { densityOverride: 'highest', dateFormat: 'short' },
            csv: { separator: ';', timeFormat: 'DD/MM/YYYY HH:mm', numberLocale: 'de-DE' }, defaultInfoPanel: true, infoPanel: { lineMode: 'lines', rounding: 3 } };
        const read = async cfg => {
            const t = await openCard(cfg, { height: 1200, mock: { series: true }, clock: '2026-11-20T12:00:00Z' });
            await t.wait(1500);
            const r = await t.E(`(async()=>{ const I = el.instance, of = k => I.graphs.find(g => g.type === k).chart, l = of('line'), tl = of('timeline'), x = l.scales['x-axis-0'], y = l.scales['y-axis-1'];
                captureSave(); I.exportFile(['sensor.power']); for( let i = 0; i < 50 && !window.__saved; i++ ) await new Promise(r => setTimeout(r, 100));
                // (the time labels side by side: the room between two, less what each takes)
                const ctx = l.ctx; ctx.save(); ctx.font = '12px ' + ( x.options.ticks.fontFamily ?? 'sans-serif' );
                const w = x.ticks.map(s => ctx.measureText(String(s)).width), px = x.ticks.map((s, i) => x.getPixelForTick(i)); ctx.restore();
                return { names: tl.data.labels, left: tl.chartArea.left, color: I.getStateColor('sensor', undefined, 'sensor.zz', 'weird'), right: y.max - y.min, labels: x.ticks.map(String),
                         gap: Math.min(...px.slice(1).map((p, i) => p - px[i] - ( w[i] + w[i + 1] ) / 2)), row: window.__saved?.text.split('\\r\\n')[2], head: window.__saved?.text.split('\\r\\n')[0],
                         panel: JSON.parse(localStorage.getItem('history-explorer-info-panel') ?? 'null') }; })()`);
            return { t, r };
        };
        const [a, b] = await Promise.all([read(base), read({ ...base, ...set })]), t = b.t;
        await t.step('labelsVisible: false — no names left of the timelines\' rows; beside a graph with a Y axis, lined up with it', async () =>
            JSON.stringify([a.r.names, b.r.names]) === '[["door a","door b"],["",""]]' && a.r.left === b.r.left ? true : JSON.stringify([a.r.names, b.r.names, a.r.left, b.r.left]));
        await t.step('stateColorSeed: another number, another automatic color for a state without its own', async () => a.r.color && b.r.color && a.r.color !== b.r.color ? true : JSON.stringify([a.r.color, b.r.color]));
        await t.step('yrangeRight: the right Y axis\' range at least that', async () => a.r.right < 500 && b.r.right >= 500 ? true : JSON.stringify([a.r.right, b.r.right]));
        await t.step('timeTicks.densityOverride (density\'s other name): more time labels than the card\'s width gives, still side by side; dateFormat: short — a day by its number', async () =>
            b.r.labels.length > 2 * a.r.labels.length && b.r.gap > 0 && a.r.labels.some(s => /^Nov \d+$/.test(s)) && b.r.labels.some(s => /^\d+$/.test(s)) && !b.r.labels.some(s => /Nov/.test(s)) ? true : JSON.stringify([a.r.labels, b.r.labels, b.r.gap]));
        await t.step('csv.separator, csv.timeFormat, csv.numberLocale: the CSV\'s columns, times and numbers so written', async () =>
            /^2026-11-\d\d \d\d:\d\d:\d\d,\d+\.\d+$/.test(a.r.row) && /^\d\d\/11\/2026 \d\d:\d\d;\d+,\d+$/.test(b.r.row) && b.r.head.includes(';') ? true : JSON.stringify([a.r.row, b.r.row, b.r.head]));
        await t.step('defaultInfoPanel: true, infoPanel: the info panel on, its options given to it', async () =>
            a.r.panel === null && b.r.panel?.enabled === true && JSON.stringify(b.r.panel.config) === JSON.stringify(set.infoPanel) ? true : JSON.stringify([a.r.panel, b.r.panel]));
        done(await a.t.close()); done(await t.close());

        const rows = { type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, yLabels: 'outside',
            graphs: [{ type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] }, { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] }] };
        const [c, d] = await Promise.all([rows, { ...rows, labelsVisible: false }].map(x => openCard(x, { mock: { series: true } })));
        await d.step('labelsVisible: false, no graph with a Y axis beside, the names beside their rows: their room given to the timeline\'s and the arrowline\'s plots', async () => {
            const left = t => t.E(`[0, 1].map(gi => Math.round(graphAt(gi).chart.chartArea.left))`), r = [await left(c), await left(d)];
            return JSON.stringify(r) === '[[59,59],[10,10]]' ? true : JSON.stringify(r);
        });
        await d.step('timeTicks.density: auto, the default — low, medium, then high as the card is wider; one set, itself at any width', async () => {
            const r = await d.E(`(()=>{ const I = el.instance, at = v => [400, 1000, 1500].map(w => I.computeTickDensity(w, v)), a = graphAt(0).graphConfig.timeTickDensity; return [[a, ...at(a)], at('higher')]; })()`);
            return JSON.stringify(r) === '[["auto",4,3,2],[1,1,1]]' ? true : JSON.stringify(r);
        });
        done(await c.close()); done(await d.close());
    }

    // ── The scope of each option ──
    {
        const O = await import('../src/history-options.js'), _wrong = [];
        for( const f of ['README.md', 'README_Full.md'] )
            for( const table of fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('| Option | Description |').slice(1) ) {
                // (the options for all the cards: their own table, without icons)
                const _all = table.includes('`infoPanel`');
                for( const l of table.split('\n').slice(2, table.split('\n').findIndex(( x, i ) => i > 0 && !x.startsWith('|'))) )
                    for( const [, o] of l.split(' | ')[0].split('<br>')[0].matchAll(/`([^`]+)`/g) ) {
                        const _boxes = scopeBoxes(o, O), _cell = l.split(' | ')[0];
                        if( _boxes ? !_cell.endsWith(`<br>${_boxes}`) || !fs.existsSync(path.join(__dirname, '..', _boxes.match(/images[^"]+/)[0])) : /images\/levels/.test(_cell) || !_all ) _wrong.push(`${f} ${o}: ${_boxes ?? 'for all the cards'}`);
                    }
            }
        if( _wrong.length ) failed++; else passed++;
        console.log(`  ${_wrong.length ? '✗' : '✓'} the READMEs' options tables: each option's icons, the levels the card takes it at, their images there${_wrong.length ? '\n      ' + _wrong.join('\n      ') : ''}`);

        // (a graph's options set on an entity, in entityOptions: its graph's)
        const own = { axisAddMarginMin: true, axisAddMarginMax: true, legendPosition: 'left' };
        const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', entityOptions: { 'sensor.power_kw': own },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', ...own }] }, { type: 'line', entities: [{ entity: 'sensor.power_kw' }] }, { type: 'line', options: own, entities: [{ entity: 'sensor.rain' }] },
                     { type: 'line', entities: [{ entity: 'sensor.tank' }] }] }, { mock: { series: true } });
        await t.step('axisAddMarginMin / Max, legendPosition: on an entity, in entityOptions, on an item — that graph only', async () => {
            const r = await t.E(`[0, 1, 2, 3].map(i => { const o = graphAt(i).chart.options, k = o.scales.yAxes[0].ticks; return [k.hecMarginMin, k.hecMarginMax, o.legend.hecPosition].join(); })`);
            return JSON.stringify(r) === '["true,true,left","true,true,left","true,true,left","false,false,top"]' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    return { passed, failed };
};
