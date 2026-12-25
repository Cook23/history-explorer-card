// `scale` and `process` change the value, everywhere — drawn, the legend, the tooltip, the
// thresholds, the values over the graph —; `unit` replaces its unit, the number unchanged; a
// multiple (W, kW) is only the way it's written
const { openCard } = require('./lib.cjs');

module.exports = async function()
{
    const t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
        graphs: [
            { type: 'line', entities: [{ entity: 'sensor.rain', scale: -1 }, { entity: 'sensor.power', scale: 0.001, unit: 'kW' }] },
            { type: 'line', entities: [{ entity: 'sensor.power2', scale: 2 }, { entity: 'sensor.power_kw' }] },
            { type: 'line', entities: [{ entity: 'sensor.wind', scale: -1 }] }] }, { mock: { series: true } });
    // For each curve of graph G: its legend label, a point as drawn, and the tooltip's value for it
    const curves = G => t.E(`(()=>{ const c=el.instance.graphs[${G}].chart; const cb=c.options.tooltips.callbacks.label;
        return c.data.datasets.map((d,i)=>{ const pt=d.data.find(p=>p.y!=null);
            return { label: legendText(d), y: pt.y, tip: cb({ datasetIndex: i, yLabel: pt.y }, c.data).replace(/^.*: /, '') }; }); })()`);
    // (written for a person: 4 significant digits)
    const near = (a, b) => Math.abs(a - b) < Math.max(0.011, Math.abs(b) * 6e-4);
    // (a number as written in English: 1,740 is 1740)
    const num = s => parseFloat(String(s).replace(/,/g, ''));

    await t.step('scale: -1 — the value negative everywhere, its unit unchanged', async () => {
        const [rain] = await curves(0);
        return rain.y < 0 && near(num(rain.tip), rain.y) && / mm$/.test(rain.tip) && /\(-4 mm\)/.test(rain.label) ? true : JSON.stringify(rain);
    });
    await t.step('scale: 0.001 and unit: kW — converted: 400 W is 0.4 kW, the best way to write it 400 W', async () => {
        const [, power] = await curves(0);
        return power.y < 1 && near(num(power.tip), power.y * 1000) && / W$/.test(power.tip) && /\(400 W\)/.test(power.label) ? true : JSON.stringify(power);
    });
    await t.step('scale: 2 — twice the value, everywhere (300 W: 600 W); a curve in kW beside it: its own value, written in W', async () => {
        const [p2, kw] = await curves(1);
        return near(num(p2.tip), p2.y) && / W$/.test(p2.tip) && /\(600 W\)/.test(p2.label) && near(num(kw.tip), kw.y * 1000) && / W$/.test(kw.tip) ? true : JSON.stringify([p2, kw]);
    });
    await t.step('an angle with a negative scale: turned over, in [0, 360)', async () => {
        const [wind] = await curves(2);
        const v = num(wind.tip), real = ((wind.y % 360) + 360) % 360;
        return v >= 0 && v < 360 && near(v, real) ? true : JSON.stringify(wind);
    });
    const r = await t.close();

    // (the same value given by process, and by scale; unit alone; the value over the graph; thresholds on it)
    const one = more => ({ type: 'line', showState: true, entities: [{ entity: 'sensor.power', ...more }] });
    const t2 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
        graphs: [one({ process: 'state * 50' }), one({ scale: 50 }), one({ unit: 'kW' }), one({ scale: 100, unit: 'W', color: { 0: '#0000ff', 1000: '#ff0000' } }), one({ process: 'state * 1.8 + 32', unit: '°F' }),
                 { type: 'timeline', entities: [{ entity: 'sensor.power', scale: 2 }] }] }, { height: 2200, mock: { rows: { 'sensor.power': [[36000, '400']] } } });
    await t2.wait(1500);
    const at = await t2.E(`el.instance.graphsInDisplayOrder().map(g => { const c = g.chart, d = c.data.datasets[0], p = g.type === 'timeline' ? null : d.data.find(p => p.y != null);
        return { y: p ? p.y : d.data[0][2], legend: p && el.instance._legendValue(d).replace(/,/g, ''), tip: p && el.instance._tooltipValue('line', d, { index: 0, yLabel: p.y }).replace(/,/g, ''), axis: d.axisUnit, color: d.borderColor }; })`);
    await t2.step('process: state * 50 and scale: 50 — the same value, everywhere: 20 000 W, written 20 kW', async () =>
        [at[0], at[1]].every(x => +x.y === 20000 && x.legend === '(20 kW)' && x.tip === '20 kW' && x.axis === 'kW') ? true : JSON.stringify(at.slice(0, 2)));
    await t2.step('unit: kW — Home Assistant\'s W replaced, the number unchanged: 400 kW', async () => at[2].y === 400 && at[2].legend === '(400 kW)' && at[2].tip === '400 kW' ? true : JSON.stringify(at[2]));
    await t2.step('unit: W, 40 000 of them: written 40 kW, as Home Assistant\'s own unit is; its color\'s thresholds on that value', async () => at[3].y === 40000 && at[3].legend === '(40 kW)' && /ff0000|255, ?0, ?0/i.test(at[3].color) ? true : JSON.stringify(at[3]));
    await t2.step('process: a formula, its own unit — 400 × 1.8 + 32 = 752 °F, in the legend too', async () => at[4].y === 752 && at[4].legend === '(752 °F)' && at[4].tip === '752 °F' ? true : JSON.stringify(at[4]));
    await t2.step('a timeline\'s number: multiplied too', async () => +at[5].y === 800 ? true : JSON.stringify(at[5]));
    await t2.step('the value over the graph: the same one', async () => {
        const v = await t2.E(`[0, 4].map(i => { const o = []; const g = el.instance.graphsInDisplayOrder()[i], w = g.chart.hecSetValues; g.chart.hecSetValues = x => { o.push(x.states.map(s => s.text + ' ' + s.unit).join()); }; el.instance.showValues(g); g.chart.hecSetValues = w; delete g.chart.hecSetValues; return o[0]; })`);
        return v.join() === '20 kW,752 °F' ? true : JSON.stringify(v);
    });
    const r2 = await t2.close();

    // (siConversionFactor, counted from the value's unit: Home Assistant's, or unit's)
    const imposed = [[{ siConversionFactor: 1 }, '(20000 W)', 'W'], [{ siConversionFactor: 0.001 }, '(20 kW)', 'kW'], [{ siConversionFactor: 1000 }, '(20000000 mW)', 'mW'],
                     [{ unit: 'kW', siConversionFactor: 1 }, '(20000 kW)', 'kW'], [{ unit: 'kW', siConversionFactor: 0.001 }, '(20 MW)', 'MW'], [{ unit: 'kW', siConversionFactor: 1000 }, '(20000000 W)', 'W']];
    const t3 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs: imposed.map(([more]) => one(more)) }, { height: 2200, mock: { rows: { 'sensor.power': [[36000, '20000']] } } });
    await t3.wait(1500);
    await t3.step('siConversionFactor 1, 0.001, 1000 — the unit itself, 1000 times larger, 1000 times smaller, always, on the axis, in the legend, the tooltip and over the graph; in W, and with unit: kW; the value itself never changed', async () => {
        const v = await t3.E(`el.instance.graphsInDisplayOrder().map(g => { const d = g.chart.data.datasets[0]; return [d.data.find(p => p.y != null).y, el.instance._legendValue(d).replace(/,/g, ''), '(' + el.instance._tooltipValue('line', d, { index: 0, yLabel: 20000 }).replace(/,/g, '') + ')', '(' + (h => h.text + ' ' + h.unit)(el.instance.valueText(d, 20000)).replace(/,/g, '') + ')', g.chart.options.scales.yAxes[0].scaleLabel.labelString]; })`);
        return v.every(([y, l, tip, over, u], k) => y === 20000 && [l, tip, over].every(x => x === imposed[k][1]) && u === imposed[k][2]) ? true : JSON.stringify(v);
    });
    const r3 = await t3.close();

    // (one way from a state to its value, for all that reads it: the statistics, a state map, a timeline, an angle, bars)
    const H = 3600, day = [[24, 10], [18, 12], [12, 15], [6, 3], [1, 8]];
    const t4 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: true, force: true }, graphs: [
        { type: 'line', showStats: true, showMinMax: true, entities: [{ entity: 'sensor.power', scale: -1 }] },
        { type: 'line', entities: [{ entity: 'climate.salon', scale: 10, stateMap: ['off', 'heat', 'cool'] }] },
        { type: 'timeline', entities: [{ entity: 'sensor.power2', siConversionFactor: 0.001, rounding: 1 }] },
        { type: 'arrowline', entities: [{ entity: 'sensor.wind', scale: 0.5 }] }, { type: 'line', entities: [{ entity: 'sensor.wind', scale: 0.5 }] },
        { type: 'bar', entities: [{ entity: 'sensor.net_energy' }] }, { type: 'bar', entities: [{ entity: 'sensor.net_energy', scale: -1 }] }] },
        { height: 2600, mock: { series: true, rows: { 'climate.salon': [[10*H, 'off'], [8*H, 'heat'], [2*H, 'cool']], 'sensor.power2': [[10*H, '12345.678']], 'sensor.net_energy': day.map(([h, v]) => [h * H, String(v)]) } } });
    await t4.wait(3000);
    const v4 = await t4.E(`(() => { const I = el.instance, G = I.graphsInDisplayOrder(), ds = i => G[i].chart.data.datasets[0], sum = i => Math.round(ds(i).data.reduce((a, p) => a + p.y, 0) * 100) / 100;
        const m = ds(1), last = m.data.filter(p => p.y != null).pop(), tl = ds(2);
        return { sides: G[0].valueSamples[0].every(x => x.min <= x.y && x.y <= x.max), band: ds(0).data.some(p => p.yMin != null) && ds(0).data.every(p => p.yMin == null || p.yMin <= p.yMax),
                 state: I._tooltipValue('line', m, { index: 0, yLabel: last.y }).trim() + ' ' + I._legendValue(m), row: I._tooltipValue('timeline', tl, { index: tl.data.length - 1 }), turns: [ds(3).circularPeriod, ds(4).circularPeriod].join(), bars: [sum(5), sum(6)] }; })()`);
    await t4.step('scale: -1 — the lowest under the mean, the highest over it: the statistics, the band', async () => v4.sides && v4.band ? true : JSON.stringify(v4));
    await t4.step('scale with stateMap: the state\'s label, in the tooltip as in the legend', async () => v4.state === 'cool (cool)' ? true : v4.state);
    await t4.step('a timeline\'s number written as a curve\'s: siConversionFactor, rounding — 12.3 kW', async () => v4.row === '12.3 kW' ? true : v4.row);
    await t4.step('an angle\'s turn: 360 in an arrowline as in a curve, whatever the scale', async () => v4.turns === '360,360' ? true : v4.turns);
    await t4.step('a meter turned over (scale: -1): the same bars, down — its reset still one', async () => v4.bars[0] > 0 && v4.bars[1] === -v4.bars[0] ? true : JSON.stringify(v4.bars));
    const r4 = await t4.close(), all = [r, r2, r3, r4];
    return { passed: all.reduce((a, x) => a + x.passed, 0), failed: all.reduce((a, x) => a + x.failed, 0) };
};
