// The time zone times are shown in: Home Assistant's own rule — the user's profile, Time zone: its
// server's, or the device's —, everywhere at once; a browser in New York, a house in Paris
const { openCard } = require('./lib.cjs');

const PARIS = 'Europe/Paris', NEW_YORK = 'America/New_York';
const card = { type: 'custom:history-explorer-card', defaultTimeRange: '3d', timeTicks: { density: 'high' }, csv: { timeFormat: 'YYYY-MM-DD HH:mm:ss' }, graphs: [
    { type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'bar', interval: 'daily', entities: [{ entity: 'sensor.rain' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] };
// What a zone's clock says at t — worked out here, not by the card
const clock = (t, timeZone) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).map(p => [p.type, p.value]));
const hour = (t, z) => { const c = clock(t, z); return `${c.hour}:${c.minute}:${c.second}`; }, date = (t, z) => { const c = clock(t, z); return `${c.year}-${c.month}-${c.day}`; };

module.exports = async function()
{
    let passed = 0, failed = 0;
    // (the night Paris' clocks go back — New York's a week later —: a day of 25 hours)
    const open = mock => openCard(card, { mock: { series: true, timeZone: PARIS, ...mock }, timezone: NEW_YORK, clock: '2026-10-26T09:20:00Z' });
    // What is shown in zone z: an answer for each place that shows a time, '' when right
    const wrong = async (t, z) => {
        const r = await t.E(`(()=>{ const I = el.instance, [L, B, T] = I.graphs.map(g => g.chart), title = (c, k) => c.options.tooltips.callbacks.title([{ datasetIndex: 0, index: k, xLabel: c.scales['x-axis-0'].getLabelForIndex(k, 0) }], c.data), X = L.scales['x-axis-0'];
            const l = L.data.datasets[0].data, k = l.findIndex(p => !p.hecVirtual && p.x > I.windowTimes()[0]), t0 = T.data.datasets[0].data, moment = window.HXLocal_moment;
            return { ticks: X._ticks.map(x => [x.value, x.major, x.label]), curve: [l[k].columnFrom ?? +l[k].x, title(L, k)], bars: B.data.datasets[0].data.map(p => p.columnFrom), state: [+moment(t0[1][0]), title(T, 1)], button: el.querySelector('[id^=bx_]')?.textContent.trim(), start: I.windowTimes()[0], format: moment(${Date.parse('2026-10-25T00:30:00Z')}).format('YYYY-MM-DD HH:mm:ss') }; })()`);
        const h12 = s => s.replace(/(\d+):(\d\d):(\d\d) ([ap])m/gi, (_, h, m, s, a) => `${String(+h % 12 + ( /p/i.test(a) ? 12 : 0 )).padStart(2, '0')}:${m}:${s}`);
        const bad = [];
        // (a day's tick at midnight, its label its day)
        const days = r.ticks.filter(x => x[1]); if( !days.length || !days.every(x => hour(x[0], z) === '00:00:00' && String(x[2]).includes(String(+clock(x[0], z).day))) ) bad.push('midnights ' + JSON.stringify(days.map(x => [hour(x[0], z), x[2]])));
        if( !r.bars.length || !r.bars.every(x => hour(x, z) === '00:00:00') ) bad.push('bars ' + r.bars.map(x => hour(x, z)));
        for( const k of ['curve', 'state'] ) if( !h12(r[k][1]).includes(hour(r[k][0], z)) ) bad.push(`${k} ${r[k][1]} for ${hour(r[k][0], z)}`);
        if( r.format !== `${date(Date.parse('2026-10-25T00:30:00Z'), z)} ${hour(Date.parse('2026-10-25T00:30:00Z'), z)}` ) bad.push('format ' + r.format);
        // a day picked in the calendar — the one of 25 hours in Paris
        const day = await t.E(`(()=>{ const I = el.instance; I.setTimeRangeFromString('24h'); I.showDay('2026-10-25'); return [I.windowTimes()[0]]; })()`);
        if( !day.every(x => date(x, z) === '2026-10-25' && hour(x, z) === '00:00:00') ) bad.push('calendar ' + day.map(x => date(x, z) + ' ' + hour(x, z)));
        await t.wait(1500);
        const csv = await t.E(`(async () => { captureSave(); el.instance.exportFile(['sensor.power']); for( let i = 0; i < 50 && !window.__saved; i++ ) await new Promise(r => setTimeout(r, 100)); return { text: window.__saved?.text.split('\\n')[2], name: window.__saved?.name, t: el.instance.windowTimes()[0] }; })()`);
        if( !csv.text?.startsWith(`${date(csv.t, z)} ${hour(csv.t, z)}`) || !csv.name.includes(date(csv.t, z) + ' 00-00') ) bad.push('export ' + JSON.stringify(csv));
        return bad.join(' ; ');
    };
    const close = async t => { const r = await t.close(); passed += r.passed; failed += r.failed; };
    for( const [profileZone, z] of [['server', PARIS], ['local', NEW_YORK]] ) {
        const t = await open({ profileZone }); await t.wait(1500);
        await t.step(`the profile's time zone: ${profileZone} — the axis, midnight, the bars of a day, the tooltips, the calendar, the export in ${z}`, async () => await wrong(t, z) || true);
        await close(t);
    }
    // The nights the clocks change in Paris: the hours ticked by the clock, never an hour that isn't there,
    // the one that comes twice ticked twice — the browser's own time zone and one given alike
    const ticks = (t, range, from) => t.E(`(async () => { const I = el.instance; I.setTimeRangeFromString('${range}', true); I.moveTimeWindow(${Date.parse(from)}); await new Promise(r => setTimeout(r, 1200)); return I.graphs[0].chart.scales['x-axis-0']._ticks.map(x => x.value); })()`);
    for( const [timezone, profileZone] of [[PARIS, 'local'], [NEW_YORK, 'server']] ) {
        const t = await openCard({ ...card, timeTicks: undefined }, { mock: { series: true, timeZone: PARIS, profileZone }, timezone, clock: '2027-04-10T08:00:00Z' });
        await t.step(`the nights the clocks change in Paris, a browser in ${timezone}: October, by hour, 2:00 ticked twice, none missing; March, by 2 hours, no tick at 1:00 or 3:00 for the 2:00 that isn't there`, async () => {
            const a = await ticks(t, '6h', '2026-10-24T22:00:00Z'), b = await ticks(t, '12h', '2027-03-27T20:00:00Z'), H = l => l.map(x => +clock(x, PARIS).hour);
            const even = a.slice(1).every((x, i) => x - a[i] === 3600e3), step = H(b).every(h => h % 2 === 0);
            return even && H(a).filter(h => h === 2).length === 2 && step && b.length > 4 || JSON.stringify([H(a), H(b)]);
        });
        await close(t);
    }
    const s = await openCard(card, { mock: { series: true, timeZone: 'America/Santiago', profileZone: 'server' }, timezone: PARIS, clock: '2026-09-20T08:00:00Z' });
    await s.step('a day without midnight (Santiago, its clocks going forward then): picked in the calendar, it starts at its 1:00, labelled its day', async () => {
        const r = await s.E(`(async () => { const I = el.instance; I.setTimeRangeFromString('24h'); I.showDay('2026-09-06'); await new Promise(r => setTimeout(r, 1200)); const X = I.graphs[0].chart.scales['x-axis-0']._ticks[0]; return [I.windowTimes()[0], X.value, X.major, X.label]; })()`);
        return r[0] === Date.parse('2026-09-06T04:00:00Z') && r[1] === r[0] && r[2] && /6/.test(r[3]) || JSON.stringify(r);
    });
    await close(s);
    const t = await open({ profileZone: 'local' }); await t.wait(1000);
    await t.step('the profile changed to the server\'s while the card is open: all of it in the other time zone', async () => {
        await t.E(`(()=>{ MOCK.profileZone = 'server'; el.hass = mkHass(); })()`); await t.wait(3000); return await wrong(t, PARIS) || true;
    });
    await close(t);
    return { passed, failed };
};
