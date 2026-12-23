// The info panel: the card's graph in Home Assistant's entity dialog
const { openCard } = require('./lib.cjs');

const HOUR = 3600e3;

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    const open = async (eid, panel = {}) => {
        const t = await openCard({}, { page: 'panel.html', panel, mock: { series: true }, height: 800 });
        await t.E(`openPanel('${eid}')`); await t.wait(2500);
        return t;
    };

    let t = await open('sensor.power');
    await t.step('the entity\'s history is shown as the card\'s graph', async () => {
        const d = await t.E('datasets(0)');
        return d.length === 1 && d[0].n > 100 ? true : JSON.stringify(d);
    });
    await t.step('a click on the padlock locks the Y axis (no legend: the padlock over the Y labels)', async () => {
        const p = await t.E(`(()=>{ const r=inst().graphs[0].chart._hecLockIconEl.getBoundingClientRect(); return { x: r.left+9, y: r.top+9 }; })()`);
        const l0 = await t.E('!!inst().graphs[0].chart._hecYAxisLock');
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        const l1 = await t.E('!!inst().graphs[0].chart._hecYAxisLock');
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        return !l0 && l1 ? true : JSON.stringify({ l0, l1 });
    });
    await t.step('the toolbar moves the time window (back by 80 % to 90 % of it, its start on a round time)', async () => {
        const t0 = await t.E('timeRange()'), G = await t.E('inst().graduationMs()');
        await t.E(`inst()._this.querySelector('#b1_0').click()`); await t.wait(1200);
        const t1 = await t.E('timeRange()');
        const back = Date.parse(t0[1]) - Date.parse(t1[1]), span = Date.parse(t0[1]) - Date.parse(t0[0]);
        return back >= 0.8 * span - 1000 && back <= 0.9 * span + 1000 ? true : `${t0} -> ${t1} (graduation ${G / HOUR} h)`;
    });
    await t.step('the curve menu has Export ▸, as the card\'s curve menu: its history exported — the panel\'s entity\'s only', async () => {
        await t.E(`(()=>{ const I=inst(); const g=I.graphs[0]; I.showEntityCurveMenu(0, g.entities[0].entity, g, { from: 'panel', align: 'center' }); })()`); await t.wait(400);
        const has = await t.E(`!!inst()._this.querySelector('#et_0_export')`);
        await t.E('captureSave()'); await t.E(`inst()._this.querySelector('#et_0_export').click()`); await t.wait(300); await t.E(`inst()._this.querySelector('#et_0_csv').click()`);
        for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100);
        const lines = ( ( await t.E('__saved') )?.text ?? '' ).split('\r\n'), id = await t.E('inst().graphs[0].entities[0].entity');
        await t.page.keyboard.press('Escape');
        return has && lines.includes(id) && lines.filter(l => /^[a-z_]+\.[a-z0-9_]+$/.test(l)).length === 1 ? true : JSON.stringify({ has, head: lines.slice(0, 3) });
    });
    await t.step('the curve menu turns the curve into bars, with their interval selector', async () => {
        await t.E(`(()=>{ const I=inst(); const g=I.graphs[0]; I.showEntityCurveMenu(0, g.entities[0].entity, g, { from: 'panel', align: 'center' }); I._this.querySelector('#et_0_4').click(); })()`);
        await t.wait(1500);
        const g = await t.E(`[inst().graphs[0].type, !!inst()._this.querySelector('#bd-' + inst().graphs[0].id)]`);
        return g[0] === 'bar' && g[1] ? true : JSON.stringify(g);
    });
    await t.step('Home Assistant switched to dark, then back to light: the labels and the grid in the new theme\'s colors each time, the graph as chosen (bars) and its color kept', async () => {
        const look = () => t.E(`(()=>{ const g = inst().graphs[0], o = g.chart.options.scales.yAxes[0]; return [inst().ui.darkMode, String(o.ticks.fontColor), String(o.gridLines.color), g.type, g.entities[0].color]; })()`);
        const c0 = await look();
        await t.E('MOCK.dark = true; P.hass = mkHass()'); await t.wait(1200); const dark = await look();
        await t.E('MOCK.dark = false; P.hass = mkHass()'); await t.wait(1200); const light = await look();
        const isDark = c => c[0] && /9b9b9b|155, ?155, ?155/i.test(c[1]) && /255, ?255, ?255, ?0\.1/.test(c[2]), isLight = c => !c[0] && /#333|51, ?51, ?51/.test(c[1]) && /0, ?0, ?0, ?0\.1/.test(c[2]);
        const kept = c => c[3] === 'bar' && c[4] === c0[4];
        return isLight(c0) && isDark(dark) && isLight(light) && kept(dark) && kept(light) ? true : JSON.stringify({ c0, dark, light });
    });
    await t.step('the type chosen in the panel isn\'t saved: the panel opened again shows the curve as before, the card\'s saved state untouched', async () => {
        const saved = () => t.E(`JSON.stringify(Object.keys(localStorage).filter(k => /history-explorer_card_/.test(k)).map(k => localStorage.getItem(k)))`);
        const s0 = await saved();
        await t.E(`openPanel('sensor.power')`); await t.wait(2500);
        const type = await t.E(`inst().graphs[0].type`), s1 = await saved();
        return type === 'line' && s1 === s0 ? true : JSON.stringify({ type, s0, s1 });
    });
    done(await t.close());

    // ── On a phone, Home Assistant's entity dialog is a bottom sheet following every touch
    // that reaches it (touchstart, in JavaScript: touch-action can't stop it) — downwards, it
    // closes. A sheet listening as it does: what the card takes never reaches it ──
    t = await openCard({}, { page: 'panel.html', panel: {}, mock: { series: true }, height: 800, touch: true });
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    await t.E(`(()=>{ window.__sheet=0; document.addEventListener('touchstart', () => __sheet++); })()`);
    await t.step('a tap then drag down on the Y axis: the axis moves, the sheet gets the tap only, not the drag', async () => {
        const c = 'inst().graphs[0].chart';
        const p = await t.E(`(()=>{ const c=${c}, r=c.canvas.getBoundingClientRect(); return { x: r.left+c.chartArea.left/2, y: r.top+(c.chartArea.top+c.chartArea.bottom)/2 }; })()`);
        const y0 = await t.E(`${c}.scales[${c}.options.scales.yAxes[0].id].min`);
        await t.tapDrag(p, { x: p.x, y: p.y + 80 });
        const y1 = await t.E(`${c}.scales[${c}.options.scales.yAxes[0].id].min`), n = await t.E('__sheet');
        return y1 !== y0 && n === 1 ? true : JSON.stringify({ y0, y1, sheet: n });
    });
    await t.step('a drag on the curves: the sheet gets it, as before (the page scrolled, or the sheet moved)', async () => {
        const p = await t.E(`(()=>{ const c=inst().graphs[0].chart, r=c.canvas.getBoundingClientRect(); return { x: r.left+(c.chartArea.left+c.chartArea.right)/2, y: r.top+(c.chartArea.top+c.chartArea.bottom)/2 }; })()`);
        await t.wait(800); const n0 = await t.E('__sheet');
        await t.swipe(p, { x: p.x, y: p.y + 60 });
        const n1 = await t.E('__sheet');
        return n1 === n0 + 1 ? true : JSON.stringify({ n0, n1 });
    });
    await t.step('the magnifier on: a drag on the curves is the elastic box\'s — the sheet never gets it, as with the padlock\'s zone; the magnifier off after', async () => {
        const p = await t.E(`(()=>{ const c=inst().graphs[0].chart, r=c.canvas.getBoundingClientRect(); return { x: r.left+(c.chartArea.left+c.chartArea.right)/2, y: r.top+(c.chartArea.top+c.chartArea.bottom)/2 }; })()`);
        await t.E('inst().startZoomMode()'); await t.wait(400);
        const ta = await t.E('getComputedStyle(inst().graphs[0].chart.canvas).touchAction'), n0 = await t.E('__sheet');
        await t.swipe({ x: p.x - 30, y: p.y - 30 }, { x: p.x + 30, y: p.y + 40 });
        const n1 = await t.E('__sheet'), on = await t.E('inst().state.zoomMode');
        return ta === 'none' && n1 === n0 && !on ? true : JSON.stringify({ ta, n0, n1, on });
    });
    done(await t.close());

    t = await open('sensor.wind');
    await t.step('an angle (unit °) is drawn as circular, period 360', async () => {
        const d = await t.E('datasets(0)');
        return d[0]?.circular === 360 ? true : JSON.stringify(d);
    });
    done(await t.close());

    t = await open('sensor.wind', { entityOptions: { 'sensor.wind': { circular: false } } });
    await t.step('the panel\'s entityOptions apply (circular: false)', async () => {
        const d = await t.E('datasets(0)');
        return d[0] && !d[0].circular ? true : JSON.stringify(d);
    });
    done(await t.close());

    t = await open('binary_sensor.a');
    await t.step('a binary sensor is shown as a timeline', async () => {
        const g = await t.E(`[inst().graphs[0].type, datasets(0).length]`);
        return g[0] === 'timeline' && g[1] >= 1 ? true : JSON.stringify(g);
    });
    done(await t.close());

    // ── On every page: hooked whether the panel is on or not, decided at each render ──
    const shown = () => t.E(`P.shadowRoot.innerHTML.includes('native') ? 'native' : P.hec_instance && P.shadowRoot.querySelector('#graphlist') ? 'panel' : '?'`);
    const openOff = async (opts = {}) => {
        const t = await openCard({}, { page: 'panel.html', panel: null, mock: { series: true }, height: 800, ...opts });
        await t.E(`openPanel('sensor.power')`); await t.wait(1500);
        return t;
    };
    t = await openOff();
    await t.step('panel off: the dialog shows Home Assistant\'s own history', async () => {
        const v = await shown();
        return v === 'native' ? true : v;
    });
    await t.step('switched on (as the card saves it): the next render shows the panel, no reload', async () => {
        await t.E(`window.__noReload = true; localStorage.setItem('history-explorer-info-panel', JSON.stringify({ enabled: true, config: {} })); P.requestUpdate()`);
        await t.wait(2500);
        const v = await shown(); const d = await t.E('P.hec_instance ? datasets(0) : null');
        return v === 'panel' && d && d[0].n > 100 && await t.E('window.__noReload') ? true : JSON.stringify({ v, d });
    });
    await t.step('switched off again: Home Assistant\'s own history', async () => {
        await t.E(`localStorage.removeItem('history-explorer-info-panel'); P.requestUpdate()`); await t.wait(500);
        const v = await shown();
        return v === 'native' ? true : v;
    });
    done(await t.close());

    t = await openOff({ userData: { 'history-explorer-info-panel': { enabled: true, config: {} } } });
    await t.step('a browser where the card never ran: the panel on from Home Assistant\'s user data, saved here', async () => {
        await t.wait(1500);
        const v = await shown(); const ls = await t.E(`!!localStorage.getItem('history-explorer-info-panel')`);
        return v === 'panel' && ls ? true : JSON.stringify({ v, ls });
    });
    done(await t.close());

    t = await openOff();
    await t.step('off in Home Assistant\'s user data too: its own history stays', async () => {
        const v = await shown(); const asked = await t.E(`__ws.filter(w=>w.type==='frontend/get_user_data').length`);
        return v === 'native' && asked === 1 ? true : JSON.stringify({ v, asked });
    });
    done(await t.close());

    t = await openCard({}, { page: 'panel.html', panel: {}, mock: { series: true }, height: 800, init: 'window.LOAD_TWICE=true;' });
    const errs = t.errors.slice();
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    await t.step('the card\'s file loaded twice (two URLs): no error, the panel shown once', async () => {
        const v = await shown(); const d = await t.E('datasets(0)');
        const twice = await t.E(`[...document.scripts].filter(s=>s.src.includes('history-explorer-card.js')).length`);
        return twice === 2 && !errs.length && v === 'panel' && d.length === 1 && d[0].n > 100 ? true : JSON.stringify({ twice, errs, v, d });
    });
    done(await t.close());

    // ── The panel's own options (the card's infoPanel:) ──
    t = await openCard({}, { page: 'panel.html', panel: { lineMode: 'stepped', lineWidth: 4, height: 180 }, mock: { series: true }, height: 800 });
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    await t.step('its own options, as the card\'s: the line mode, the line\'s width', async () => {
        const r = await t.E(`(()=>{ const I = inst(), g = I.graphs[0], d = g.chart.data.datasets[0]; return { mode: I.lineModeOf(g.entities[0]), width: d.borderWidth }; })()`);
        return r.mode === 'stepped' && r.width === 4 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The graph within the dialog: never wider than it, 2 px from its right edge, a right axis' unit whole (#341) ──
    t = await openCard({}, { page: 'panel.html', panel: { entityOptions: { 'sensor.power': { yAxis: 'right' } } }, mock: { series: true }, height: 800 });
    await t.E(`document.body.style.width='600px'`); await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    await t.step('the graph within the dialog: its canvas as wide as the panel less 2 px on the right, the right axis and its unit drawn whole inside it (#341)', async () => {
        const r = await t.E(`(()=>{ const c = inst().graphs[0].chart, cv = c.canvas, b = cv.getBoundingClientRect(), box = document.getElementById('host').getBoundingClientRect(), ctx = cv.getContext('2d'), k = cv.width / b.width;
            const s = Object.values(c.scales).find(s => s.position === 'right'), x0 = Math.round(s.left * k), h = Math.round((s.bottom - s.top) * k), W = cv.width - x0;
            const d = ctx.getImageData(x0, Math.round(s.top * k), W, h).data; let ink = -1;
            for( let y = 0; y < h; y++ ) for( let x = 0; x < W; x++ ) { const i = (y * W + x) * 4; if( d[i+3] > 60 && d[i] + d[i+1] + d[i+2] < 600 ) ink = Math.max(ink, x); }
            return { left: Math.round(b.left - box.left), right: Math.round(box.right - b.right), axisRight: Math.round(s.right - c.width), gap: Math.round((W - 1 - ink) / k) }; })()`);
        return r.left === 0 && r.right === 2 && r.axisRight <= 0 && r.gap >= 2 ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
