// One value, the same wherever the card shows it — the legend, over the graph (showState), the
// tooltip; on a curve, a timeline, an arrowline —, and in the same color: checked against each
// other, on every kind of value; what an angle's statistics and a gap give
const { openCard } = require('./lib.cjs');

const H = 3600, WIND = { 0: '#0000ff', 180: '#ff0000' };
// (the entity's options, its history: [seconds ago, state]; text: what is shown everywhere)
const CASES = [
    { name: 'a power', e: { entity: 'sensor.power' }, rows: [[10*H, '400'], [5*H, '1234.5678']], text: '1,235 W' },
    { name: 'a power usually over 10 000 W', e: { entity: 'sensor.power' }, rows: [[10*H, '400'], [5*H, '12345.678']], text: '12.35 kW' },
    { name: 'siConversionFactor', e: { entity: 'sensor.power', siConversionFactor: 0.001 }, rows: [[10*H, '400'], [5*H, '800']], text: '0.8 kW' },
    { name: 'process', e: { entity: 'sensor.power', process: 'state * 2', color: { 400: '#0000ff', 1000: '#ff0000' } }, rows: [[10*H, '100'], [5*H, '600']], text: '1,200 W', color: 'rgb(255, 0, 0)' },
    { name: 'a meter', e: { entity: 'sensor.energy' }, rows: [[10*H, '12345.678'], [5*H, '12346.789']], text: '12,346.79 kWh' },
    { name: 'an angle gone past 0', e: { entity: 'sensor.wind', color: WIND }, rows: [[10*H, '350'], [5*H, '10']], text: '10 °', color: 'rgb(0, 0, 255)', stats: ['350 °', '10 °'] },
    { name: 'an angle gone past 0 the other way', e: { entity: 'sensor.wind', color: WIND }, rows: [[10*H, '10'], [5*H, '350']], text: '350 °', color: 'rgb(255, 0, 0)', stats: ['350 °', '10 °'] },
    { name: 'an angle, its thresholds blended', e: { entity: 'sensor.wind', color: { 0: '#0000ff', 360: '#ff0000' }, colorTransition: 'smooth' }, rows: [[10*H, '350'], [5*H, '10']], text: '10 °', color: 'rgb(7, 0, 248)' },
    { name: 'an angle turned over (scale: -1)', e: { entity: 'sensor.wind', scale: -1, color: WIND }, rows: [[10*H, '350'], [5*H, '10']], text: '350 °', color: 'rgb(255, 0, 0)', stats: ['350 °', '10 °'] },
    { name: 'an angle by a process', e: { entity: 'sensor.wind', process: 'state - 100' }, rows: [[10*H, '90'], [5*H, '10']], text: '270 °' },
    // (a curve only: a stateMap is a curve's)
    { name: 'a stateMap on an entity with a unit — nor any on its Y axis', only: 'line', e: { entity: 'sensor.power', stateMap: [{ value: '400', label: 'low' }, { value: '800', label: 'high' }] }, rows: [[10*H, '400'], [5*H, '800']], text: 'high', axis: '' },
    // (no legend's value nor curve for a text: over the graph and a timeline's)
    { name: 'unavailable', only: 'timeline', e: { entity: 'sensor.power' }, rows: [[10*H, '400'], [5*H, 'unavailable']], text: 'unavailable', noLegend: true },
    { name: 'a text, named by Home Assistant', only: 'timeline', e: { entity: 'binary_sensor.window' }, rows: [[10*H, 'off'], [5*H, 'on']], text: 'Open', noLegend: true },
];

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    const card = o => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, ...o });

    const check = async c => {
        const types = c.only ? [c.only] : ['line', 'timeline', 'arrowline'];
        const t = await openCard(card({ graphs: types.map(type => ({ type, showState: true, ...( type === 'line' ? { showStats: ['min', 'max'] } : {} ), entities: [c.e] })) }),
            { height: 1200, mock: { rows: { [c.e.entity]: c.rows }, states: { 'binary_sensor.window': { state: 'on' } } } });
        await t.wait(800);
        // (a state's name in Home Assistant: a window's on, Open)
        await t.E(`(() => { const I = el.instance; I._hass.localize = k => /binary_sensor.*\\.on$/.test(k) ? 'Open' : ''; I.stateTexts?.clear?.(); I.graphs.forEach(g => I.showValues(g)); })()`);
        await t.step(c.name + ': ' + c.text + ( c.color ? ', one color' : '' ) + ( c.stats ? `, from ${c.stats[0]} to ${c.stats[1]}` : '' ), async () => {
            const r = await t.E(`el.instance.graphsInDisplayOrder().map(g => { const c = g.chart, d = c.data.datasets[0], D = d.data, V = c._hecValuesEl;
                const i = D.reduce((a, p, k) => ( Array.isArray(p) || p.y != null ) ? k : a, -1), text = x => x.textContent.trim().replace(/\\s+/g, ' ');
                const probe = document.createElement('span'); const rgb = x => { probe.style.color = x; return probe.style.color; };
                return { type: g.type, legend: el.instance._legendValue(d), over: text(V.querySelector('.hec-state')), tip: el.instance._tooltipValue(g.type, d, { index: i, yLabel: D[i]?.y }),
                    stats: [...V.querySelectorAll('.hec-stat')].map(x => text(x.children[1])), axis: c.options.scales.yAxes.map(y => y.scaleLabel?.labelString ?? '').join(),
                    colors: [el.instance.entityColor(g.entities[0]), V.querySelector('.hec-state').style.color || [...V.querySelectorAll('.hec-state *')].map(x => x.style.color).find(Boolean), g.type === 'line' ? d.borderColor : d.arrowColors?.[d.arrowColors.length - 1]].filter(Boolean).map(rgb) }; })`);
            const ok = r.length === types.length && r.every(x => x.over === c.text && x.tip === c.text && ( c.noLegend || x.legend === '(' + c.text + ')' )
                && ( !c.color || x.colors.every(k => k === c.color) ) && ( c.axis === undefined || x.axis === c.axis )
                && ( !c.stats || x.type !== 'line' || JSON.stringify(x.stats) === JSON.stringify(c.stats) ));
            return ok ? true : JSON.stringify(r);
        });
        done(await t.close());
    };
    // (4 cards at a time)
    const _queue = [...CASES];
    await Promise.all([0, 1, 2, 3].map(async () => { while( _queue.length ) await check(_queue.shift()); }));

    // ── A gap out of the average ──
    const rows = { 'sensor.power': [[30*H, '500'], [23.95*H, '100'], [20*H, 'unavailable'], [4*H, '0']] };
    const average = async more => {
        const t = await openCard(card({ ...more, graphs: [{ type: 'line', showStats: ['average'], entities: ['sensor.power'] }] }), { mock: { rows } });
        await t.wait(800);
        const v = await t.E(`parseFloat(el.instance.graphs[0].chart._hecValuesEl.querySelector('.hec-stat').children[1].textContent)`);
        done(await t.close());
        return v;
    };
    // (100 for 4 h, 0 for 4 h; the curve going over the gap: 100 for 20 h, 0 for 4 h; the 500 measured
    // before the window: never counted)
    const [shown, over] = await Promise.all([average({ showUnavailable: true }), average({})]);
    const ok = Math.abs(shown - 50) < 1 && Math.abs(over - 83.3) < 1;
    if( ok ) passed++; else failed++;
    console.log(( ok ? '  ✓ ' : '  ✗ ' ) + 'the average over the graph: a gap shown (showUnavailable) not counted; the curve going over it, its value held; the value before the window never counted' + ( ok ? '' : '  -> ' + JSON.stringify([shown, over]) ));
    return { passed, failed };
};
