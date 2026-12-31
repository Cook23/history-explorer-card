// An entity's `color`: a value — a color, an RGB triplet, thresholds on the value shown — or
// an entity whose state holds one, the curve then changing color along its history. Evaluated
// at each point: a curve changes color on a point. The legend shows the current color.
const { openCard } = require('./lib.cjs');

const card = (o) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...o });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    let t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', color: 'input_text.curve_color' }] },
        { type: 'line', entities: [{ entity: 'sensor.power2', color: { 0: 'green', 400: 'red' } }] },
        { type: 'line', entities: [{ entity: 'sensor.tank', color: 'input_text.curve_thresholds' }] },
        { type: 'line', entities: [{ entity: 'sensor.watering_cycle', color: [255, 0, 0] }] },
        { type: 'line', entities: [{ entity: 'sensor.days_to_watering', color: 'input_text.not_a_color' }] },
        { type: 'bar', entities: [{ entity: 'sensor.energy', color: 'input_text.curve_color' }] },
        { type: 'line', entities: [{ entity: 'sensor.rain', color: { entity: 'sensor.clim_mode', hot: 'red', cold: 'blue', default: 'grey' } }] },
        { type: 'line', entities: [{ entity: 'sensor.wind', color: { entity: 'sensor.clim_mode', hot: 'red', cold: 'blue' } }] },
    ] }), { height: 2000, mock: { series: true } });
    // (the window and its sides loaded — every entity's blocks of history come one after the other)
    for( let k = 0; k < 50 && await t.E('el.instance._requests.some(q => !q.background)'); k++ ) await t.wait(200);
    await t.wait(800);
    // Graph gi's first dataset: its color steps, its points (time, value), its colors, its legend swatch
    const ds = gi => t.E(`(()=>{ const c=graphAt(${gi}).chart, d=c.data.datasets[0], l=c.legend.legendItems[0];
        return { steps: d.colorSteps ?? null, pts: d.data.map(p=>({ x: +new Date(p.x), y: p.y })), border: d.borderColor, fill: d.backgroundColor,
                 legend: { stroke: l.strokeStyle, fill: l.fillStyle } }; })()`);
    const colorsOf = d => [...new Set(d.steps.map(s => s.borderColor))].sort().join();

    await t.step('the entities holding a color are loaded with the others', async () => {
        const ids = (await t.E(`__ws.filter(w=>w.type==='history/history_during_period').flatMap(w=>w.ids)`));
        return ['input_text.curve_color', 'input_text.curve_thresholds', 'input_text.not_a_color'].every(i => ids.includes(i)) ? true : JSON.stringify(ids);
    });
    await t.step('color from an entity: the curve takes, at each point, the color the entity had then', async () => {
        // (the steps shown: from the window's start — before it, its day's points off the screen,
        // the color entity's history there perhaps not come yet)
        const d = await ds(0), t0 = await t.E('Date.parse(el.instance.startTime)');
        const steps = d.steps && d.steps.filter(s => s.x >= t0), shown = { ...d, steps };
        const onPoints = steps && steps.every(s => d.pts.some(p => p.x === s.x));
        return steps && steps.length > 3 && colorsOf(shown) === '#0000ff,red' && onPoints ? true : JSON.stringify({ steps: d.steps, t0, n: d.pts.length });
    });
    await t.step('color from an entity: the legend shows the curve\'s color now', async () => {
        // (the mock's history goes on past now: the color now is that of the last point at or before now)
        const d = await ds(0); const now = await t.E('Date.now()');
        const last = d.steps.filter(s => s.x <= now).pop().borderColor;
        return d.legend.stroke === last && d.border === last ? true : JSON.stringify({ legend: d.legend, last });
    });
    await t.step('thresholds on a curve: each point colored by its value', async () => {
        const d = await ds(1);
        const ok = d.steps && d.steps.every(s => { const p = d.pts.find(q => q.x === s.x); return p && (p.y >= 400) === (s.borderColor === 'red'); });
        return d.steps && d.steps.length > 1 && colorsOf(d) === 'green,red' && ok ? true : JSON.stringify(d.steps);
    });
    await t.step('thresholds held by an entity (as a template writes them): the same', async () => {
        const d = await ds(2);
        return d.steps && d.steps.length > 1 && colorsOf(d) === 'green,red' ? true : JSON.stringify(d.steps);
    });
    await t.step('an RGB triplet: the curve\'s color', async () => {
        const d = await ds(3);
        return d.border === 'rgb(255,0,0)' && !d.steps && d.legend.stroke === 'rgb(255,0,0)' ? true : JSON.stringify(d);
    });
    await t.step('an entity holding no valid color: a color of the palette', async () => {
        const d = await ds(4);
        return typeof d.border === 'string' && d.border !== 'nothing' && (await t.E(`CSS.supports('color', ${JSON.stringify(d.border)})`)) && !d.steps ? true : JSON.stringify(d);
    });
    await t.step('bars: each bar takes the color of its time, the legend the last bar\'s', async () => {
        const d = await ds(5);
        const cols = Array.isArray(d.fill) ? [...new Set(d.fill)].sort().join() : null;
        return cols === '#0000ff,red' && d.legend.fill === d.fill[d.fill.length - 1] ? true : JSON.stringify({ cols, legend: d.legend });
    });
    // (the mocked sensor.clim_mode: hot, cold, off, in turn every 2 h — its state at time x, as the mock gives it)
    const modes = steps => t.E(`${JSON.stringify(( steps ?? [] ).map(s => s.x))}.map(x => valueAt('sensor.clim_mode', x / 1000))`);
    await t.step('thresholds on the value of an entity (its states): each point colored by the state then', async () => {
        const d = await ds(6), m = await modes(d.steps); const want = { hot: 'red', cold: 'blue', off: 'grey' };
        const ok = d.steps && d.steps.every((s, k) => s.borderColor === want[m[k]]);
        return d.steps && colorsOf(d) === 'blue,grey,red' && ok ? true : JSON.stringify(d.steps);
    });
    await t.step('thresholds on the value of an entity, a state not listed and no default: a color of the palette', async () => {
        const d = await ds(7);
        const m = await modes(d.steps), off = d.steps && d.steps.filter((s, k) => m[k] === 'off').map(s => s.borderColor);
        return off && off.length && off.every(c => c !== 'red' && c !== 'blue') ? true : JSON.stringify(d.steps);
    });
    await t.step('the entity holding the color changes: the curve takes the new color from then on', async () => {
        // (Home Assistant pushes its states again and again: the card compares each push with the previous one)
        await t.E('el.hass = mkHass()'); await t.wait(200);
        await t.E(`setState('input_text.curve_color', '#00ff00')`); await t.wait(3500);
        const d = await ds(0); const last = d.steps[d.steps.length - 1];
        return last.borderColor === '#00ff00' && last.x >= (await t.E('Date.now()')) - 10000 ? true : JSON.stringify(d.steps.slice(-2));
    });
    done(await t.close());

    // ── A color the configuration sets is kept, even when another curve of the graph has it ──
    t = await openCard(card({ combineSameUnits: true, entityOptions: [{ match: 'sensor.power*', color: '#ff0000' }] }), { height: 900 });
    const select = async (id) => {
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type(id); await t.wait(400);
        await t.pickEntity(0, id); await t.wait(500);
        await t.page.keyboard.press('Enter'); await t.wait(1200);
    };
    await t.step('two curves of one graph set to the same color: both keep it', async () => {
        await select('sensor.power'); await select('sensor.power2');
        const g = await t.E(`el.instance.graphs.map(g=>g.entities.map(e=>e.entity+'='+e.color).join('+'))`);
        return g.length === 1 && g[0] === 'sensor.power=#ff0000+sensor.power2=#ff0000' ? true : JSON.stringify(g);
    });
    done(await t.close());

    // ── A curve moved onto another graph where its color is taken ──
    // (power's and tank's colors are set, power2's is automatic — a power's first: the same one)
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', color: '#f9a825' }] },
        { type: 'line', entities: [{ entity: 'sensor.power2' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank', color: '#f9a825' }] },
    ] }), { height: 1200, mock: { series: true } });
    await t.wait(800);
    const colorOf = id => t.E(`el.instance.graphs.flatMap(g=>g.entities).find(e=>e.entity==='${id}').color`);
    const graphsOf = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.entities.map(e=>e.entity.split('.')[1]).join('+')).join(' | ')`);
    const legendPtOf = id => t.E(`(()=>{ const all=el.instance.graphsInDisplayOrder(); const gi=all.findIndex(g=>g.entities.some(e=>e.entity==='${id}'));
        return legendPt(gi, all[gi].entities.findIndex(e=>e.entity==='${id}')); })()`);
    const graphPtOf = id => t.E(`(()=>{ const gi=el.instance.graphsInDisplayOrder().findIndex(g=>g.entities.some(e=>e.entity==='${id}')); return graphPtAt(gi, 0.15); })()`);
    const dragOnto = async (id, ontoId) => { await t.drag(await legendPtOf(id), await graphPtOf(ontoId)); await t.wait(800); };
    await t.step('a curve whose color the card picked, dropped where that color is taken: the next one of its class', async () => {
        const before = await colorOf('sensor.power2');
        await dragOnto('sensor.power2', 'sensor.power');
        const r = { before, layout: await graphsOf(), power: await colorOf('sensor.power'), power2: await colorOf('sensor.power2') };
        return before === '#f9a825' && r.layout.startsWith('power+power2') && r.power === '#f9a825' && r.power2 === '#1e88e5' ? true : JSON.stringify(r);
    });
    await t.step('a curve whose color is set, dropped where that color is taken: it keeps it', async () => {
        await dragOnto('sensor.tank', 'sensor.power');
        const r = { layout: await graphsOf(), power: await colorOf('sensor.power'), tank: await colorOf('sensor.tank') };
        return r.layout.startsWith('power+power2+tank') && r.power === '#f9a825' && r.tank === '#f9a825' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── color and unit on a graph; line_color below the graph's and entityOptions' color ──
    t = await openCard(card({ lineColor: ['#00ff00'], entityOptions: { 'sensor.tank': { color: '#0000ff' } }, graphs: [
        { type: 'line', color: '#ff0000', unit: 'kW', entities: [{ entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank' }] },
        { type: 'line', entities: [{ entity: 'sensor.power2' }] },
        { type: 'line', lineColor: ['#ffff00'], color: '#ff0000', entities: [{ entity: 'sensor.rain' }, { entity: 'sensor.tank', color: '#000000' }] } ] }), { mock: { series: true }, height: 1100 });
    await t.wait(1200);
    const _cu = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.chart.data.datasets.map(d=>d.borderColor+' '+d.unit).join(', ')).join(' | ')`);
    await t.step('color and unit on a graph: every curve of it; the card\'s line_color below a graph\'s color and entityOptions\', a graph\'s line_color above its color, an entity\'s own color above all', async () => {
        const v = await _cu();
        return v === '#ff0000 kW | #0000ff L | #00ff00 W | #ffff00 mm, #000000 L' ? true : v;
    });
    done(await t.close());

    // ── line_color for the curves added from the card too, by their place ──
    t = await openCard(card({ lineColor: ['#123456', '#654321'], combineSameUnits: true }), { mock: { series: true }, height: 900 });
    await t.wait(800);
    await t.E(`el.instance.addCurves(['sensor.power'], 'default')`); await t.wait(300);
    await t.E(`el.instance.addCurves(['sensor.power2'], 'default')`); await t.wait(800);
    await t.step('line_color: the curves added from the card take the color at their place in their graph', async () => {
        const v = await t.E(`el.instance.graphs.map(g=>g.entities.map(e=>e.color).join(',')).join(' | ')`);
        return v === '#123456,#654321' ? true : v;
    });
    done(await t.close());

    // ── fill read indirectly, as color: thresholds on the value, on another entity's ──
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', fill: { 0: false, 500: 'fade', 590: '#ff000080' } }] },
        { type: 'line', entities: [{ entity: 'sensor.power', fill: { entity: 'sensor.clim_mode', hot: 'fade', cold: true, default: false } }] } ] }), { mock: { series: true }, height: 900 });
    await t.wait(1200);
    // (each graph's fills along the time, each change once: none, fade, a color)
    const _fills = gi => t.E(`(()=>{ const d=graphAt(${gi}).chart.data.datasets[0], out=[];
        for( const s of d.colorSteps ?? [] ) { const f=typeof s.backgroundColor==='object' ? 'fade' : s.backgroundColor; if( out[out.length-1]!==f ) out.push(f); } return out; })()`);
    await t.step('fill thresholds on the value: none below 500, fading out from 500, a color from 590 — along the time, as each point\'s value', async () => {
        const f = await _fills(0);
        return f.includes('rgba(0,0,0,0)') && f.includes('fade') && f.includes('#ff000080') ? true : JSON.stringify(f);
    });
    await t.step('fill thresholds on another entity\'s state: its fill there (hot: fading out, cold: its color light, else none)', async () => {
        const f = await _fills(1);
        return f.length >= 2 && f.includes('fade') ? true : JSON.stringify(f);
    });
    done(await t.close());

    // ── A fill in the color of its value, wherever that varies: a curve's, a bar's, an arrowline's ──
    const _look = { color: { 0: 'blue', 300: 'red' }, aggregateFunc: 'avg' };
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [
        ...['light', 'solid', 'fade'].map(fill => ({ type: 'line', entities: [{ entity: 'sensor.power', color: _look.color, fill }] })),
        ...['light', 'solid', 'fade'].map(fill => ({ type: 'bar', entities: [{ entity: 'sensor.power', type: 'bar', ..._look, fill }] })),
        { type: 'arrowline', entities: [{ entity: 'sensor.wind', color: { 0: 'blue', 180: 'red' }, fill: 'light' }] } ] }), { mock: { series: true }, height: 1400 });
    await t.wait(1500);
    await t.step('a color by thresholds: the fill (light, solid, fade) in the color of each value, on a curve, bars, arrows', async () => {
        const r = await t.E(`(()=>{ const uniq=l=>[...new Set(l.map(f=>typeof f==='object' ? 'fade:'+f.fade : f))].sort().join(' '), d=i=>graphAt(i).chart.data.datasets[0];
            return [0,1,2].map(i=>uniq(d(i).colorSteps.map(x=>x.backgroundColor))).concat([3,4].map(i=>uniq(d(i).backgroundColor)), uniq(d(6).arrowBackgrounds)); })()`);
        const light = 'rgba(0, 0, 255, 0.15) rgba(255, 0, 0, 0.15)';
        return JSON.stringify(r) === JSON.stringify([light, 'blue red', 'fade:blue fade:red', light, 'blue red', light.replaceAll('0.15', '0.1')]) ? true : JSON.stringify(r);
    });
    // (how opaque the highest bar is under its top and over its bottom, on the canvas, and as a curve's fading fill is there)
    const _ends = i => t.E(`(()=>{ const c=graphAt(${i}).chart, A=c.chartArea, r=c.canvas.width/c.width, x=c.canvas.getContext('2d'); const b=c.getDatasetMeta(0).data.map(e=>e._view).filter(v=>v.x>A.left+5&&v.x<A.right-5).sort((a,b)=>a.y-b.y)[0];
        const y0=b.y+6, y1=A.bottom-6, a=y=>x.getImageData(Math.round((b.x+1)*r), Math.round(y*r), 1, 1).data[3], w=y=>102*(A.bottom-y)/(A.bottom-A.top); return { at: [a(y0), a(y1)], curve: [w(y0), w(y1)] }; })()`);
    await t.step('bars with fill: fade: their color fading out downwards, as under a curve; light, solid: the same all over', async () => {
        const [light, solid, fade] = [await _ends(3), await _ends(4), await _ends(5)];
        return Math.abs(light.at[0] - light.at[1]) < 3 && solid.at.every(a => a === 255) && fade.at.every((a, k) => Math.abs(a - fade.curve[k]) < 8) && fade.at[0] > fade.at[1] + 30 ? true : JSON.stringify({ light, solid, fade });
    });
    done(await t.close());

    // ── The automatic color told apart in a group of linked graphs (set by the user, #361): two
    // powers in two graphs of one group: its class's color, then the next; in two graphs not
    // linked: each its class's first ──
    t = await openCard(card({ graphs: [
        { group: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] },
    ] }), { height: 900, mock: { series: true } });
    await t.wait(800);
    await t.step('two curves of a class (power) in two graphs of one group: its color, then the next of its class — told apart in the group', async () => {
        const r = await t.E(`['sensor.power', 'sensor.power2'].map(id => el.instance.graphs.flatMap(g=>g.entities).find(e=>e.entity===id).color)`);
        return r[0] === '#f9a825' && r[1] === '#1e88e5' ? true : JSON.stringify(r);
    });
    done(await t.close());
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] },
    ] }), { height: 900, mock: { series: true } });
    await t.wait(800);
    await t.step('the same in two graphs not linked: each its class\'s first color', async () => {
        const r = await t.E(`['sensor.power', 'sensor.power2'].map(id => el.instance.graphs.flatMap(g=>g.entities).find(e=>e.entity===id).color)`);
        return r[0] === '#f9a825' && r[1] === '#f9a825' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The automatic color: by class — a power's, then the next one of its class in its graph
    // —; Color ▸ Automatic: the configuration's color back, else the class's ──
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank', color: '#0000ff' }] },
    ] }), { height: 900, mock: { series: true } });
    await t.wait(800);
    const curveOf = id => `el.instance.graphs.flatMap(g=>g.entities).find(e=>e.entity==='${id}')`;
    const graphOf = id => `el.instance.graphs.find(g=>g.entities.some(e=>e.entity==='${id}'))`;
    await t.step('two curves of a class (power, in W), no color set: its color, then the next of its class — each told apart', async () => {
        const r = await t.E(`[${curveOf('sensor.power')}.color, ${curveOf('sensor.power2')}.color]`);
        return r[0] === '#f9a825' && r[1] === '#1e88e5' ? true : JSON.stringify(r);
    });
    await t.step('Color ▸ Automatic: a color chosen, then Automatic — the class\'s back (power2: the next free one), Automatic then in bold; the YAML\'s color back for a curve that has one', async () => {
        await t.E(`(()=>{ const I=el.instance; I.setCurvesLook([{ g: ${graphOf('sensor.power2')}, curves: [${curveOf('sensor.power2')}] }], 'color', '#ff0000'); I.setCurvesLook([{ g: ${graphOf('sensor.tank')}, curves: [${curveOf('sensor.tank')}] }], 'color', '#ff0000'); })()`); await t.wait(600);
        await t.E(`(()=>{ const I=el.instance; I.showEntityCurveMenu(0, 'sensor.power2', ${graphOf('sensor.power2')}, { from: 'label', clientX: 100, clientY: 100 }); })()`); await t.wait(250);
        await t.E(`el.querySelector('#et_0_appearance').click()`); await t.wait(200); await t.E(`el.querySelector('#et_0_appearance_color').click()`); await t.wait(200);
        const b0 = await t.E(`el.querySelector('#et_0_appearance_color_auto').style.fontWeight`);
        await t.E(`el.querySelector('#et_0_appearance_color_auto').click()`); await t.wait(900);
        const p2 = await t.E(`${curveOf('sensor.power2')}.color`);
        await t.E(`(()=>{ const I=el.instance; I.showEntityCurveMenu(0, 'sensor.power2', ${graphOf('sensor.power2')}, { from: 'label', clientX: 100, clientY: 100 }); })()`); await t.wait(250);
        await t.E(`el.querySelector('#et_0_appearance').click()`); await t.wait(200); await t.E(`el.querySelector('#et_0_appearance_color').click()`); await t.wait(200);
        const b1 = await t.E(`el.querySelector('#et_0_appearance_color_auto').style.fontWeight`);
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 880); await t.wait(700);
        await t.E(`el.instance.setCurvesAutoColor([{ g: ${graphOf('sensor.tank')}, curves: [${curveOf('sensor.tank')}] }])`); await t.wait(600);
        const tank = await t.E(`${curveOf('sensor.tank')}.color`);
        return b0 !== 'bold' && p2 === '#1e88e5' && b1 === 'bold' && tank === '#0000ff' ? true : JSON.stringify({ b0, p2, b1, tank });
    });
    await t.step('a state\'s color: by night the same one, darker by one rule, whatever it is — medium grey at rest, light greys for what isn\'t known, green when on, red for an alert only; a class\' own color; the YAML\'s first', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, was = [I.ui.darkMode, I.pconfig.cardOptions.stateColors], of = l => l.map(([d, c, v]) => I.getStateColor(d, c, d + '.x', v)).join();
            const rest = [['input_boolean', , 'off'], ['switch', , 'off'], ['light', , 'off'], ['binary_sensor', 'door', 'off'], ['binary_sensor', 'smoke', 'off'], ['cover', , 'closed'], ['lock', , 'locked'], ['person', , 'not_home'], ['alarm_control_panel', , 'disarmed']],
                  other = [['sensor', , 'unavailable'], ['sensor', , 'unknown'], ['switch', , 'on'], ['binary_sensor', 'door', 'on'], ['binary_sensor', 'smoke', 'on'], ['light', , 'on']];
            const out = [false, true].map(k => { I.ui.darkMode = k; return [of(rest), of(other)]; });
            I.pconfig.cardOptions.stateColors = { off: 'red' }; out.push(of(rest.slice(0, 1))); [I.ui.darkMode, I.pconfig.cardOptions.stateColors] = was; return out; })()`);
        const rgb = c => ( /^#/.test(c) ? c.slice(1).match(/../g).map(x => parseInt(x, 16)) : c.match(/\d+/g).map(Number) ), l = x => x.split(/,(?=\s*[#r])/).map(rgb);
        const _dark = r[0].every((x, i) => l(x).every((d, k) => d.every((v, m) => Math.abs(l(r[1][i])[k][m] - v * 0.83) <= 1)));
        return new Set(r[0][0].split(',')).size === 1 && r[0][0].startsWith('#666666') && r[0][1] === '#bdbdbd,#9e9e9e,#43a047,#43a047,#d50000,#ff8f00' && _dark && r[2] === 'red' ? true : JSON.stringify(r);
    });
    done(await t.close());

    t = await openCard(card({ graphs: [{ type: 'timeline', entities: [{ entity: 'sensor.clim_mode' }] }] }), { mock: { series: true } });
    await t.step('a state\'s color blending into the card\'s background — white on a white card, black on a dark one: its block outlined in its text\'s color; any other in its own', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, c = I.graphs.find(g => g.type === 'timeline').chart, ctl = c.getDatasetMeta(0).controller, was = I.ui.darkMode;
            const of = v => { const x = ctl.look([0, 0, v], 0); return x.outlineColor === x.textColor ? 'text' : x.outlineColor === x.backgroundColor ? 'own' : '?'; };
            const look = (dark, bg) => { I.ui.darkMode = dark; c.canvas.style.setProperty('--card-background-color', bg); ctl._colors = new Map(); return ['White', 'Black', 'Red', 'unavailable'].map(of).join(); };
            const out = [look(false, '#ffffff'), look(true, '#1c1c1c')]; I.ui.darkMode = was; c.canvas.style.removeProperty('--card-background-color'); ctl._colors = new Map(); return out.join(' '); })()`);
        return r === 'text,own,own,own own,text,own,own' ? true : r;
    });
    await t.step('the text of a block solid or fading out, over 729 colors and a transparent one, by day and by night: white or dark grey (fading out: or the page\'s), never under 3.5 of contrast with what is behind it, nor under the page\'s when fading out', async () => {
        const r = await t.E(`(()=>{ const c = I0().chart, ctl = c.getDatasetMeta(0).controller, H = window.HXLocal_Chart.helpers, o = c.options.elements, fn = o.colorFunction, out = [];
            const ratio = (a, b) => { const [x, y] = [a, b].map(k => k.luminosity()).sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
            const all = ['rgba(0,0,0,0)']; for( let k = 0; k < 729; k++ ) all.push('rgb(' + [k % 9, Math.floor(k / 9) % 9, Math.floor(k / 81)].map(v => Math.round(v * 255 / 8)).join(',') + ')');
            try { for( const [part, fill] of [[1, 'solid'], [0.5, 'fade']] ) for( const bg of ['#ffffff', '#1c1c1c'] ) { c.data.datasets[0].blockFill = fill; c.canvas.style.setProperty('--card-background-color', bg); c.canvas.style.setProperty('--ha-card-background', bg);
                for( const x of all ) { o.colorFunction = () => x; ctl._colors = new Map(); const l = ctl.look([0, 0, x], 0), q = ratio(H.color(l.textColor), H.hecOver(H.hecAlpha(x, part * H.color(x).alpha()), H.color(bg))), page = H.hecPageColors(c.canvas).text;
                    if( q < 3.5 || ( fill === 'solid' ? !['#ffffff', '#333333'].includes(l.textColor) : q < ratio(page, H.hecOver(H.hecAlpha(x, part * H.color(x).alpha()), H.color(bg))) - 1e-6 ) ) out.push([fill, bg, x, l.textColor, q.toFixed(2)]); } } }
            finally { o.colorFunction = fn; delete c.data.datasets[0].blockFill; c.canvas.style.removeProperty('--card-background-color'); c.canvas.style.removeProperty('--ha-card-background'); }
            return out.slice(0, 5); })()`.replace('I0()', `el.instance.graphs.find(g => g.type === 'timeline')`));
        return !r.length || JSON.stringify(r);
    });
    done(await t.close());

    // (the test page's card: white, its text dark)
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', color: 'white' }, { entity: 'sensor.power2', color: 'black' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank', color: { 0: 'white', 20: 'red' } }] },
        { type: 'line', entities: [{ entity: 'sensor.rain', color: { entity: 'sensor.clim_mode', hot: 'white', default: 'blue' } }] },
        { type: 'bar', entities: [{ entity: 'sensor.energy', color: 'white', fill: 'solid' }] },
        { type: 'line', entities: [{ entity: 'sensor.wind', type: 'line', color: 'transparent' }] },
        { type: 'arrowline', entities: [{ entity: 'sensor.wind', color: 'white', fill: false }] },
        { type: 'arrowline', entities: [{ entity: 'sensor.wind', color: 'red', fill: false }] },
        { type: 'arrowline', entities: [{ entity: 'sensor.wind', color: 'red', fill: 'red' }] },
    ] }), { height: 2000, mock: { series: true } });
    await t.wait(1500);
    await t.step('a color blending into the card\'s background, given by the YAML, thresholds or an entity: a curve\'s, a bar\'s moved to the text\'s; a transparent one too; any other as it is', async () => {
        const r = await t.E(`(()=>{ const D = (g, i = 0) => graphAt(g).chart.data.datasets[i], S = g => [...new Set(( D(g).colorSteps ?? [{ borderColor: D(g).borderColor }] ).map(s => s.borderColor))];
            return { white: D(0).borderColor, black: D(0, 1).borderColor, thresholds: S(1), entity: S(2), bar: D(3).backgroundColor, none: D(4).borderColor, picker: el.instance.entityColor(graphAt(0).entities[0]) }; })()`);
        const seen = c => !/^white$|#fff/.test(c) && Math.min(...c.match(/\d+/g).map(Number)) < 200;
        return seen(r.white) && r.black === 'black' && !r.thresholds.includes('white') && r.entity.includes('blue') && !r.entity.includes('white') && r.entity.length === 2 && seen(r.bar) && seen(r.none) && r.picker === 'white' ? true : JSON.stringify(r);
    });
    await t.step('the page\'s colors: a text color partly transparent seen over the card\'s background, a background partly transparent left for the next one', async () => {
        const r = await t.E(`(()=>{ const d = document.createElement('div'); d.style.cssText = '--ha-card-background:rgba(0,0,0,0.2);--card-background-color:#000000;--primary-text-color:rgba(255,255,255,0.8)'; document.body.appendChild(d);
            const p = window.HXLocal_Chart.helpers.hecPageColors(d); d.remove(); return p.background.hexString() + ' ' + p.text.hexString(); })()`);
        return r === '#000000 #CCCCCC' ? true : r;
    });
    await t.step('an arrow\'s color blending into its band: its color kept, the band changed; else the band as asked', async () => {
        const r = await t.E(`[5, 6, 7].map(g => { const c = graphAt(g).chart, v = c.getDatasetMeta(0).data[0]._view, k = c.currentDevicePixelRatio || 1;
            const p = c.ctx.getImageData(( c.chartArea.left + 3 ) * k, ( v.y + v.height / 2 - 13 ) * k, 1, 1).data; return { arrow: c.data.datasets[0].arrowColor, band: [...p] }; })`);
        const [white, plain, same] = r, near = ([a, b, d]) => Math.hypot(255 - a, b, d) < 60;
        return white.arrow === 'white' && white.band[3] > 200 && white.band[0] < 200 && plain.band[3] < 60 && same.arrow === 'red' && same.band[3] > 200 && !near(same.band) ? true : JSON.stringify(r);
    });
    done(await t.close());

    t = await openCard(card({ graphs: [{ type: 'timeline', entities: [{ entity: 'sensor.clim_mode' }] }] }), { mock: { series: true, language: 'fr' } });
    await t.step('a state naming a color, in the card\'s language or in English, whatever its case: that color, among other words too, the first one named — the YAML\'s first; a part of a word, another language\'s: none', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, was = [I.ui.darkMode, I.pconfig.cardOptions.stateColors], of = v => I.getStateColor('sensor', undefined, 'sensor.x', v);
            I.ui.darkMode = false; const out = [['Rouge', 'red', 'bonjour RouGe vif', 'tempo_rouge', 'Rouge puis bleu', '🔴 rouge'], ['Bleu', 'light blue', ' bleue '], ['Blanc', 'White']].map(l => [...new Set(l.map(of))].join());
            out.push(['Protection', 'scored', 'Il sort', 'rot', 'azul', '22:00', '+', '✓', '©'].every(v => /^hsl/.test(of(v)))); I.pconfig.cardOptions.stateColors = { Rouge: 'pink' }; out.push(of('Rouge'));
            [I.ui.darkMode, I.pconfig.cardOptions.stateColors] = was; return out.join(' '); })()`);
        return r === 'red blue white true pink' ? true : r;
    });
    // (as this device's emoji font draws them)
    await t.step('an icon: its main color, on a timeline and wherever a color is read', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, was = I.ui.darkMode, of = v => I.getStateColor('sensor', undefined, 'sensor.x', v).slice(1).match(/../g).map(x => parseInt(x, 16)); I.ui.darkMode = false;
            const out = ['🔴', '🔵', '🟢', '⚪', '⚫', 'Tempo 🟥 !', '❤️'].map(of); I.ui.darkMode = was; return out; })()`);
        const [red, blue, green, white, black, square, heart] = r, most = (c, k) => c.every((v, i) => i === k || v < c[k] - 40);
        return most(red, 0) && most(blue, 2) && most(green, 1) && Math.min(...white) > 170 && Math.max(...black) < 100 && most(square, 0) && most(heart, 0) ? true : JSON.stringify(r);
    });
    done(await t.close());

    const _state = (id, state) => ({ [id]: { entity_id: id, state, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), attributes: {} } });
    t = await openCard(card({ stateColors: { hot: 'bleu', cold: 'red' }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', color: 'Rouge' }, { entity: 'sensor.power2', color: 'red', fill: 'bleu' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank', color: { 0: 'vert', 20: 'light blue' } }, { entity: 'sensor.rain', color: 'rot' }] },
        { type: 'timeline', entities: [{ entity: 'sensor.clim_mode' }] },
        { type: 'line', entities: [{ entity: 'sensor.wind', type: 'line', color: 'input_text.couleur_rouge' }] },
    ] }), { mock: { series: true, language: 'fr', extraStates: _state('input_text.couleur_rouge', 'bleu') } });
    await t.step('a color\'s name, in the card\'s language or in English, wherever a color is read: color, fill, thresholds, stateColors, an entity\'s state — an exact CSS color, an entity_id stay themselves; another language\'s: none', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, e = (g, i = 0) => graphAt(g).entities[i];
            return [e(0).color, e(0, 1).color, e(0, 1).fill, ...e(1).color.thresholds.map(x => x[1]), I.entityColor(e(1, 1)) !== 'red' && CSS.supports('color', I.entityColor(e(1, 1))), I.getStateColor('sensor', , 'sensor.x', 'hot'), I.getStateColor('sensor', , 'sensor.x', 'cold'), e(3).color, I.entityColor(e(3))].join(' '); })()`.replace(/', , '/g, "', undefined, '"));
        return r === 'red red blue green blue true blue red input_text.couleur_rouge blue' ? true : r;
    });
    done(await t.close());

    // (hour24: the time's format said by the YAML)
    const _H = 3600;
    t = await openCard(card({ hour24: true, uimode: 'light', graphs: [{ type: 'timeline', entities: [{ entity: 'sensor.tempo' }] }] }), { mock: { language: 'fr', states: { 'sensor.tempo': { state: '🔵' } },
        rows: { 'sensor.tempo': [[20 * _H, 'Rouge'], [16 * _H, 'unavailable'], [15 * _H, null], [12 * _H, ''], [10 * _H, 'Blanc'], [5 * _H, '🔵']] } } });
    await t.wait(1200);
    await t.step('a timeline from Home Assistant\'s history, hour24 set: names, icons on their color; a state not given (null, empty: the entity gone then) unknown, one block, light grey', async () => {
        const r = await t.E(`(()=>{ const c = graphAt(0).chart, m = c.getDatasetMeta(0); return m.data.map((b, i) => [c.data.datasets[0].data[i][2], b._model.backgroundColor.match(/[\\d.]+/g).slice(0, 3).map(Number)]).filter((x, i) => i || x[0] !== 'unknown'); })()`);
        const [, , grey, , blue] = r.map(x => x[1]);
        return r.map(x => x[0]).join() === 'Rouge,unavailable,unknown,Blanc,🔵' && r[0][1].join() === '255,0,0' && grey.join() === '158,158,158' && r[3][1].join() === '255,255,255' && blue[2] > blue[0] + 40 ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
