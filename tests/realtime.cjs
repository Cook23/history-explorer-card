// Zooming the time in real time (the present shown) or looking at the history: the zoom
// buttons and the duration menu keep the present on the right in real time, the middle
// otherwise; the wheel and a pinch keep the present on the right only from the right of the
// plot area (10 % for the wheel, 20 % for a finger), else zoom around their own point
const { openCard } = require('./lib.cjs');

const card = extra => ({ type: 'custom:history-explorer-card', defaultTimeRange: '6', statistics: { enabled: false },
    graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }], ...extra });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    // The window: its start, end, middle (ms), whether it follows the present, how far its end is from now
    const win = t => t.E(`(()=>{ const i=el.instance, s=Date.parse(i.startTime), e=Date.parse(i.endTime);
        return { s, e, mid: (s + e) / 2, live: !!i.state.autoScroll && Date.now() >= s, fromNow: Math.round((Date.now() - e) / 1000) }; })()`);
    // A point of the plot area of graph 0, at factor f along it
    const plotPt = (t, f) => t.E(`(()=>{ const c=graphAt(0).chart, r=c.canvas.getBoundingClientRect(), A=c.chartArea;
        return { x: r.left + A.left + (A.right - A.left) * ${f}, y: r.top + (A.top + A.bottom) / 2 }; })()`);
    const select = (t, v) => t.E(`chooseRange(${v})`);
    const toHistory = async t => { const p = await plotPt(t, 0.5); await t.drag(p, { x: p.x + 300, y: p.y }); await t.wait(1200); };
    const near = (a, b) => Math.abs(a - b) < 2000;

    // ── With a mouse ──
    let t = await openCard(card(), { mock: { series: true } });
    await t.wait(800);
    await t.step('real time: the zoom buttons and the duration menu keep the present on the right', async () => {
        const w0 = await win(t);
        await t.page.click('#b5_0'); await t.wait(800); const w1 = await win(t);
        await select(t, '48'); await t.wait(800); const w2 = await win(t);
        // (the present itself on the right — not the window's end as it was, a few seconds old)
        return w0.live && w1.live && w2.live && Math.abs(w1.fromNow) <= 2 && Math.abs(w2.fromNow) <= 2 && w1.e - w1.s < w0.e - w0.s ? true : JSON.stringify({ w0, w1, w2 });
    });
    await t.step('the history: the zoom buttons and the duration menu keep the middle — whatever the duration, 48 h as 3 h', async () => {
        await toHistory(t);
        const w0 = await win(t);
        await select(t, '3'); await t.wait(800); const w1 = await win(t);
        await t.page.click('#b4_0'); await t.wait(800); const w2 = await win(t);
        await select(t, '48'); await t.wait(800); const w3 = await win(t);
        return !w0.live && near(w1.mid, w0.mid) && near(w2.mid, w0.mid) && near(w3.mid, w0.mid) ? true : JSON.stringify({ w0, w1, w2, w3 });
    });
    const wheel = async f => { const p = await plotPt(t, f); await t.page.mouse.move(p.x, p.y); await t.page.keyboard.down('Control');
        await t.page.mouse.wheel(0, -100); await t.page.keyboard.up('Control'); await t.wait(1000); };
    await t.step('real time: the wheel in the right 10 % of the plot area keeps the present on the right', async () => {
        await t.E('el.instance.today()'); await t.wait(800);
        const w0 = await win(t); await wheel(0.95); const w1 = await win(t);
        return w0.live && w1.live && Math.abs(w1.fromNow) <= 2 && w1.e - w1.s < w0.e - w0.s ? true : JSON.stringify({ w0, w1 });
    });
    await t.step('real time: the wheel elsewhere zooms around the pointer, and leaves real time', async () => {
        await t.E('el.instance.today()'); await t.wait(800);
        const w0 = await win(t); await wheel(0.5); const w1 = await win(t);
        return w0.live && !w1.live && w1.e < w0.e ? true : JSON.stringify({ w0, w1 });
    });
    done(await t.close());

    // ── With fingers ──
    t = await openCard(card(), { touch: true, mock: { series: true } });
    await t.wait(800);
    // (two fingers 80 px apart around factor f, moving apart: a zoom in)
    const pinch = async f => { const c = await plotPt(t, f); await t.pinch(c, { x: -10, y: 0 }, { x: 10, y: 0 }); };
    await t.step('real time: a pinch with a finger in the right 20 % of the plot area keeps the present on the right', async () => {
        const w0 = await win(t); await pinch(0.85); const w1 = await win(t);
        return w0.live && w1.live && Math.abs(w1.fromNow) < 120 && w1.e - w1.s < w0.e - w0.s ? true : JSON.stringify({ w0, w1 });
    });
    await t.step('real time: a pinch elsewhere zooms around the fingers, and leaves real time', async () => {
        await t.E('el.instance.today()'); await t.wait(800);
        const w0 = await win(t); await pinch(0.4); const w1 = await win(t);
        return w0.live && !w1.live && w1.e - w1.s < w0.e - w0.s ? true : JSON.stringify({ w0, w1 });
    });
    done(await t.close());

    // ── From the first drawing ──
    // (the first layout of each chart: its time axis' span, in hours)
    const INIT = `(()=>{ let C; window.__first = {}; Object.defineProperty(window, 'HXLocal_Chart', { configurable: true,
        get(){ return C; }, set(v){ C = v; v.plugins.register({ afterLayout(c){ const s = c.scales && c.scales['x-axis-0'];
            if( s && !(c.id in window.__first) ) window.__first[c.id] = { h: (s.max - s.min) / 3600e3, ticks: s.ticks.length }; } }); } }); })();`;
    t = await openCard(card({ defaultTimeRange: '30m' }), { mock: { series: true }, init: INIT });
    await t.wait(800);
    await t.step('from the first drawing, the time axis shows the window (30 min) — not a whole day ticked every few minutes, hundreds of labels over each other', async () => {
        const f = Object.values(await t.E('window.__first'));
        return f.length && f.every(x => Math.abs(x.h - 0.5) < 0.02 && x.ticks <= 40) ? true : JSON.stringify(f);
    });
    done(await t.close());

    // ── A narrow card: the time labels that don't fit skipped ──
    t = await openCard(card(), { mock: { series: true } });
    await t.wait(800);
    // (each graph's time labels drawn: [their number, whether two of them overlap])
    const labels = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>{ const s=g.chart.scales['x-axis-0'], ctx=g.chart.ctx;
        const shown=s.getTicks().map((k,i)=>({ x:s.getPixelForTick(i), l:k.label })).filter(k=>k.l!==undefined&&k.l!==null&&k.l!=='');
        ctx.save(); ctx.font='12px sans-serif'; const w=shown.map(k=>ctx.measureText(String(k.l)).width); ctx.restore();
        return [shown.length, shown.some((k,i)=>i>0 && k.x-shown[i-1].x < (w[i]+w[i-1])/2)]; })`);
    await t.step('a narrow card (168 px): the time labels that would overlap skipped — at full width, all of them', async () => {
        const wide = await labels();
        await t.E(`(()=>{ document.body.style.width='168px'; document.getElementById('host').style.width='168px'; })()`); await t.wait(1500);
        const narrow = await labels();
        return wide.every(([n, o]) => n >= 4 && !o) && narrow.every(([n, o]) => n >= 1 && !o) && narrow.some(([n], i) => n < wide[i][0]) ? true : JSON.stringify({ wide, narrow });
    });
    done(await t.close());

    // ── The night the clocks go back: 2:30 comes twice — the second one, 1:30 UTC ──
    t = await openCard(card({ defaultTimeRange: '24h' }), { mock: { series: true }, clock: '2026-10-25T01:30:00Z', timezone: 'Europe/Paris' });
    await t.wait(1000);
    await t.step('the night the clocks go back, the hour that comes twice: the window ends now, 24 hours long; realTimeStep 1H, at the end of the hour', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, at = () => I.windowTimes().map(x => Math.round(( x - Date.parse('2026-10-25T01:30:00Z') ) / 60000)), now = at();
            I.pconfig.realTimeStep = '1H'; I.today(); return [now, at()]; })()`);
        return JSON.stringify(r) === '[[-1440,0],[-1410,30]]' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The automatic refresh: the graphs drawn again by what it brings, never for nothing — a
    // move of the window of less than a column of pixels draws nothing again ──
    t = await openCard(card({ defaultTimeRange: '1y', statistics: { enabled: true } }), { mock: { series: true, historyDelay: 300 } });
    await t.wait(5000);
    await t.step('a refresh: the window in the past, nothing drawn again (nothing it shows changed); a year at the present (a column of some 11 hours): the window moved a few seconds — less than a column —, nothing drawn again when its answers bring nothing new, only its graph for a state changed; an hour at the present (a column of some 5 s), 8 s later: the window moved past a column, every graph drawn again', async () => {
        const r = await t.E(`(async()=>{
            const I = el.instance, o = I.generateGraphDataFromCache, out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
            const watch = async (name, f) => {
                const log = [];
                I.generateGraphDataFromCache = function(cause, only) { log.push(only ? 'some' : 'all'); return o.apply(this, arguments); };
                await f();
                I.generateGraphDataFromCache = o;
                out[name] = log;
            };
            I.moveTimeWindow(+window.HXLocal_moment().subtract(500, 'day')); await wait(3000);
            await watch('past', async () => { I.refresh(); await wait(3000); });
            I.today(); await wait(3000);
            await watch('same', async () => { I.refresh(); await wait(3000); });
            await watch('year', async () => { setState('sensor.power', '777'); await wait(6000); });
            I.setTimeRangeFromString('1h', true); I.today(); await wait(3000);
            await watch('hour', async () => { await wait(8000); I.refresh(); await wait(3000); });
            return out; })()`);
        return r.past.length === 0 && r.same.length === 0 && r.year.length > 0 && r.year.every(x => x === 'some') && r.hour[0] === 'all' ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
