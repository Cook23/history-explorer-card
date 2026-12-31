// What the card does with Home Assistant's data: history, long-term statistics, CSV
// export, refresh, current values, the entity selector, dark mode, other languages
const { openCard } = require('./lib.cjs');

const card = (extra) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', ...extra });
const HOUR = 3600e3;

// (the series an export is asked for, as the options menu gives them: every graph's)
const SHOWN = 'el.instance.graphs.flatMap(g => g.entities.map(e => e.entity))';

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    // (the recorded entities' request, for the selector's list, apart — here, in OWN: a history's with no end)
    const wsOf = (t, type) => t.E(`__ws.filter(w=>w.type==='${type}' && w.end)`);
    // (the requests for the window itself — not those of the values around it the automatic Y
    // axis asks: their time outside the window, see card-history.js _askNeighbours)
    const OWN = `(w => { const I = el.instance; return w.end && Date.parse(w.end) > Date.parse(I.startTime) && Date.parse(w.start) < Date.parse(I.endTime); })`;
    const ownWsOf = (t, type) => t.E(`__ws.filter(w=>w.type==='${type}').filter(${OWN})`);

    // ── History ──
    let t = await openCard(card({ statistics: { enabled: false }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }), { mock: { series: true } });
    await t.step('history: each entity on its own (as many groups as Home Assistant\'s workers), the window in one block of whole hours', async () => {
        const ws = await ownWsOf(t, 'history/history_during_period');
        const t0 = await t.E('Date.parse(el.instance.startTime)');
        const of = id => ws.filter(w => w.ids.length === 1 && w.ids[0] === id), ok = id => of(id).length >= 1 && Math.min(...of(id).map(w => Date.parse(w.start))) <= t0;
        return ok('sensor.power') && ok('binary_sensor.a') && ws.every(w => w.ids.length === 1 && Date.parse(w.end) - Date.parse(w.start) <= 26 * HOUR) ? true : JSON.stringify(ws);   // (26 h in the minute after a whole hour: the hour before the window's start too)
    });
    await t.step('history: the curve gets every point, the timeline its state changes', async () => {
        const c = (await t.E('datasets(0)'))[0]; const tl = await t.E('datasets(1)');
        return c.n > 100 && tl[0].n > 5 ? true : JSON.stringify({ c, tl });
    });
    await t.step('history: moving back one day shows that day — asked then, or already there (asked ahead while the graphs were looked at)', async () => {
        await t.E(`el.querySelector('#b1_0').click()`); await t.wait(1200);
        const r = await t.E(`(()=>{ const I = el.instance, d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null), t0 = Date.parse(I.startTime);
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            return { asked: __ws.some(w => w.type === 'history/history_during_period' && Date.parse(w.start) < Date.now() - 40 * 3600e3), first: d.length ? ( x(d.find(p => x(p) >= t0 - 3600e3) ?? d[0]) - t0 ) / 3600e3 : null }; })()`);
        return r.asked && r.first !== null && r.first <= 1 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Long-term statistics ──
    t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true, period: 'hour' },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyDays: 2 } });
    await t.wait(1500);
    await t.step('statistics: where the history ends (2 days back), the statistics take over', async () => {
        const st = await wsOf(t, 'recorder/statistics_during_period');
        const d = (await t.E('datasets(0)'))[0];
        const back = d.x0 ? (Date.now() - d.x0) / HOUR : 0;
        return st.length >= 1 && st[0].ids.includes('sensor.power') && back > 24 * 5 ? true : JSON.stringify({ st, d, backHours: back });
    });
    done(await t.close());

    t = await openCard(card({ defaultTimeRange: '2d', statistics: { enabled: true, period: 'hour', force: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyStep: 60 } });
    await t.step('statistics forced: the 5-minute statistics only (a column of pixels shorter than 5 minutes; two days, too short for a hundred hourly values: no phase 1) — the hourly ones on its side only, for the automatic Y axis —, the history only for the last hours (the probe of the last one, the minutes after the 5-minute ones)', async () => {
        const _t0 = await t.E('Date.parse(el.instance.startTime)'), st = ( await ownWsOf(t, 'recorder/statistics_during_period') ).filter(w => Date.parse(w.end) > _t0); const h = await wsOf(t, 'history/history_during_period');
        const d = (await t.E('datasets(0)'))[0];
        // (the history: the last hour asked first, and the minutes after the 5-minute statistics — from a whole hour)
        const recent = h.every(w => Date.parse(w.start) >= Date.now() - 3.2 * HOUR);
        // (the daily ones over the window: what the exports can't tell yet, in the background)
        return [...new Set(st.map(w => w.period))].filter(p => p !== 'day').join() === '5minute' && h.length <= 2 && recent && d.n > 20 ? true : JSON.stringify({ st, h, d });
    });
    await t.step('the tooltip of a point of the 5-minute statistics: "Statistics 5 min" and the time it covers', async () => {
        const r = await t.E(`(()=>{ const c=graphAt(0).chart, ds=c.data.datasets[0], cb=c.options.tooltips.callbacks;
            const i=ds.data.findIndex(p=>p.statisticsPeriod===300e3); if( i<0 ) return null;
            return cb.title([{ datasetIndex:0, index:i, xLabel:'X', yLabel:ds.data[i].y }], c.data); })()`);
        return /^Statistics 5 min: .+ – /.test(r ?? '') ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── 6 months: the statistics for the curves; an entity without statistics (a timeline)
    // from the history; the tooltip telling where a point comes from ──
    t = await openCard(card({ defaultTimeRange: '6o', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }), { mock: { series: true } });
    await t.wait(3000);
    await t.step('6 months: the statistics asked for the curve only — the hourly ones (a column of pixels holds an hour, not a day), in 3 blocks over the window and a month before it; nothing finer, nothing coarser; the timeline (no statistics) from the history, over the whole window; the curve\'s history only for the last hours (the probe of the last one, the minutes after the statistics)', async () => {
        const st = await ownWsOf(t, 'recorder/statistics_during_period'), h = await wsOf(t, 'history/history_during_period');
        const hourly = st.filter(w => w.period === 'hour'), fine = st.filter(w => w.period === '5minute'), daily = st.filter(w => w.period === 'day');
        const old = h.filter(w => Date.parse(w.start) < Date.now() - 26 * HOUR), curve = h.filter(w => w.ids.includes('sensor.power'));
        // (the 5-minute statistics only where relevant: a value every 10 minutes, none)
        const ok = !daily.length && !fine.length && hourly.length === 3 && hourly.every(w => w.ids.join() === 'sensor.power') && Date.parse(hourly[2].start) <= Date.now() - 200 * 24 * HOUR
            && old.length >= 1 && old.every(w => !w.ids.includes('sensor.power') && w.ids.includes('binary_sensor.a'))
            && curve.length >= 1 && curve.every(w => Date.parse(w.start) >= Date.now() - 3.2 * HOUR);
        return ok ? true : JSON.stringify({ st, h: h.map(w => [w.start, w.ids]) });
    });
    await t.step('the tooltip: "Statistics" and the time a point covers, from – to, min / mean / max with the unit; "History" on the recent points', async () => {
        const r = await t.E(`(()=>{ const c=graphAt(0).chart, ds=c.data.datasets[0], cb=c.options.tooltips.callbacks;
            const tip=i=>{ const p=ds.data[i], it={ datasetIndex:0, index:i, xLabel:'X', yLabel:p.y }; return [cb.title([it], c.data), cb.label(it, c.data)]; };
            const si=ds.data.findIndex(p=>p.statistics && p.columnFrom!=null), hi=ds.data.map((p,i)=>!p.statistics?i:-1).filter(i=>i>=0).pop();
            return { s: si>=0 ? tip(si) : null, h: hi!=null ? tip(hi) : null, unit: ds.unit }; })()`);
        const ok = r.s && /^Statistics 1 h: .+ – (.+, )?[\d:]+:00(\s?[ap]m)?$/i.test(r.s[0]) && new RegExp('^(.+: )?-?[\\d.,]+ / -?[\\d.,]+ / -?[\\d.,]+ ' + r.unit + '$').test(r.s[1]) && r.h && /^History: /.test(r.h[0]);
        return ok ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Time ranges up to 10 years: the selector lists 2, 5 and 10 years, the magnifier's
    // zoom steps year by year (as it does day by day, 1 to 6, where the selector lists 1 to
    // 3); a window where a column of pixels lasts a day or more drawn from the daily
    // statistics — the same rule as the hourly and the 5-minute ones ──
    t = await openCard(card({ statistics: { enabled: true }, defaultTimeRange: '1y', graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.wait(2000);
    const hours = () => t.E('el.instance.activeRange.minutes / 60');
    const dayAsked = () => t.E(`window.__ws.filter(${OWN}).some(w => w.type === 'recorder/statistics_during_period' && w.period === 'day')`);
    await t.step('the menu of the ranges: 1, 2, 5 and 10 years listed; 3, 4 and 6 to 9 years not listed (reached by the magnifiers)', async () => {
        const r = await t.E(`(()=>{ el.instance.openButtonMenu('range', 0); const y=[...el.querySelectorAll('#ey_0 a[id^="ey_0_"]')].map(a => +a.id.slice(5)).filter(h => h >= 8760).map(h => h / 8760).join(' '); el.instance._closeMenu(el.instance._rangeMenu(0)); return y; })()`);
        return r === '1 2 5 10' ? true : r;
    });
    await t.step('a year: drawn from the hourly statistics (a column of pixels holds an hour, not a day), in 3 blocks over the window and a month before it — nothing coarser asked', async () => {
        const r = { source: await t.E('sourceNeeded(el.instance)'), day: await dayAsked(), month: await t.E(`window.__ws.some(w => w.period === 'month')`),
                    hour: await t.E(`window.__ws.filter(w => w.period === 'hour').map(w => Math.round(( Date.parse(el.instance.startTime) - Date.parse(w.start) ) / 864e5))`) };
        return r.source === 'hour' && !r.month && !r.day && r.hour.length >= 3 && r.hour[2] >= 29 && r.hour[2] <= 32 ? true : JSON.stringify(r);
    });
    await t.step('the magnifier\'s zoom out (−): a year at a time, 2 to 10 years, then no further', async () => {
        const r = [];
        for( let i = 0; i < 10; i++ ) { await t.E('el.instance.zoomOut()'); await t.wait(300); r.push(( await hours() ) / 8760); }
        return r.join(' ') === '2 3 4 5 6 7 8 9 10 10' ? true : r.join(' ');
    });
    await t.step('10 years: the cache reaches back to the window\'s start; the daily statistics asked and drawn — the tooltip naming them: Statistics 1 d', async () => {
        await t.wait(4000);
        const r = await t.E(`(()=>{ const I = el.instance, d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null);
            const p = d.find(p => p.statisticsPeriod >= 86400e3);
            // (the first point in the window: drawn from its start — the points before it, the values around it —:
            // within a column of pixels of it, the columns on a grid of time fixed from 1970)
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), s = Date.parse(I.startTime), w = d.filter(p => x(p) >= s);
            const column = ( Date.parse(I.endTime) - s ) / I.graphs[0].chart.hecPlotWidth();
            return { source: sourceNeeded(I), reaches: I.cache.from <= s, n: d.length, first: w.length ? ( x(w[0]) - s ) / column : null,
                     title: p ? I._tooltipTitle(p, '', I.graphs[0].graphConfig) : null }; })()`);
        r.day = await dayAsked();
        return r.source === 'day' && r.reaches && r.n > 300 && r.first !== null && r.first <= 1 && r.day && /^Statistics 1 d: /.test(r.title ?? '') ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (the shortest range at least that long: 36 hours, 2 days; 13 hours, a day)
    const Y = 8760;
    for( const [range, want, says] of [['3y', 3 * Y, '3 years'], ['20y', 10 * Y, '10 years'], ['10y', 10 * Y, '10 years'], ['24o', 2 * Y, '2 years'], ['18o', 2 * Y, '2 years'],
                                       ['52w', Y, 'a year'], ['400d', 2 * Y, '2 years'], ['36h', 48, '2 days'], ['36', 48, '2 days'], ['13h', 24, 'a day'], ['4h', 4, '4 hours']] ) {
        t = await openCard(card({ statistics: { enabled: false }, defaultTimeRange: range, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), {});
        await t.wait(1000);
        await t.step(`defaultTimeRange: ${range} — ${says}`, async () => {
            const h = await t.E('el.instance.activeRange.minutes / 60');
            return h === want ? true : h;
        });
        done(await t.close());
    }

    // ── The time labels side by side, whatever the range and the card's width: a step whose
    // labels don't fit along the axis gives way to a longer one (none skipped by Chart.js) ──
    for( const width of [360, 1000] ) {
        t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), {});
        await t.E(`(()=>{ document.body.style.width='${width}px'; document.getElementById('host').style.width='${width}px'; })()`); await t.wait(1500);
        await t.step(`${width} px: 1 day, 1 week, 1 month, 1 year, 10 years — the time labels fit side by side along the axis`, async () => {
            const bad = [];
            for( const range of ['1d', '1w', '1o', '1y', '10y'] ) {
                await t.E(`el.instance.setTimeRangeFromString('${range}', true)`); await t.wait(700);
                const r = await t.E(`(()=>{ const c=graphAt(0).chart, s=c.scales['x-axis-0'], ctx=c.ctx;
                    ctx.save(); ctx.font = s.options.ticks.fontSize + 'px ' + window.HXLocal_Chart.defaults.global.defaultFontFamily;
                    const labels = (s.ticks || []).filter(l => l !== undefined && l !== null && l !== ''), w = Math.max(0, ...labels.map(l => ctx.measureText(String(l)).width)); ctx.restore();
                    return { n: labels.length, w: Math.round(w), width: Math.round(s.width), step: (s => s.stepSize + ' ' + s.unit)(el.instance.timeTickStep(graphAt(0).graphConfig)) }; })()`);
                if( r.n * ( r.w + 8 ) > r.width + 2 ) bad.push(`${range}: ${r.n} labels of ${r.w} px on ${r.width} px (${r.step})`);
            }
            return bad.length ? bad.join(' / ') : true;
        });
        done(await t.close());
    }

    // ── A graph's menu: Export ▸, its graph's entities only — its history, ▸ its statistics
    // by the period chosen (as the options menu's) — two days to noon: a whole day ended within ──
    t = await openCard(card({ defaultTimeRange: '2d', statistics: { enabled: true }, csv: { separator: ';' },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }), { mock: { series: true }, clock: '2026-11-20T12:00:00Z' });
    await t.wait(1500);
    {
        const at = sel => t.E(`(()=>{ const a=el.querySelector('${sel}'); const r=a.getBoundingClientRect(); return { x: r.left+20, y: r.top+r.height/2 }; })()`);
        const clickAt = async sel => { const p = await at(sel); await t.page.mouse.click(p.x, p.y); await t.wait(300); };
        const graphMenu = async () => { await t.longPress(await t.E('moPt(0)')); await t.wait(400); };
        await t.step('a graph\'s menu: Export ▸ History — the history of its own entities only', async () => {
            await graphMenu(); await t.E('captureSave()'); await clickAt('#et_0_export'); await clickAt('#et_0_csv');
            for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100);
            const f = await t.E('__saved'), lines = (f?.text ?? '').split('\r\n');
            return lines.includes('sensor.power') && !lines.includes('sensor.rain') && !(await t.E(`el.querySelector('#et_0').style.display !== 'none'`)) ? true : lines.slice(0, 3).join(' | ') || 'nothing saved';
        });
        await t.step('a graph\'s menu: Export ▸ Statistics ▸ Day — its own entities\' statistics by the day; the period then in bold in the options menu\'s too', async () => {
            // (the menus closed — the window left where it is)
            for( let i = 0; i < 3; i++ ) await t.page.keyboard.press('Escape');
            await t.wait(600);
            await graphMenu(); await t.E('captureSave()'); await clickAt('#et_0_export'); await clickAt('#et_0_stats');
            // (each period's name without its count, * the one chosen last — in italic)
            const periods = await t.E(`[...el.querySelectorAll('#et_0_stats_sub a')].map(a=>a.textContent.trim().replace(/ \\(\\d+\\)$/, '')+(a.style.fontStyle==='italic'?'*':'')).join(' | ')`);
            await clickAt('#et_0_stats_day'); await t.wait(1200);
            // (the file: its own entity's daily statistics — from the cache, or asked)
            const f = await t.E('__saved'), lines = ( f?.text ?? '' ).split('\r\n'), w = /Statistics 1 d/.test(f?.name ?? '') && lines.includes('sensor.power') && !lines.includes('sensor.rain');
            await clickAt('#bo_0'); await clickAt('#eo_0_export'); await clickAt('#eo_0_stats');
            const options = await t.E(`[...el.querySelectorAll('#eo_0_stats_sub a')].map(a=>a.textContent.trim().replace(/ \\(\\d+\\)$/, '')+(a.style.fontStyle==='italic'?'*':'')).join(' | ')`);
            await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape');
            return periods === '5 min | Hour* | Day | Week | Month' && w && options === '5 min | Hour | Day* | Week | Month' ? true : JSON.stringify({ periods, w, name: f?.name, options });
        });
    }
    done(await t.close());

    // ── The time axis' labels never change the plot's width while the window pans; a label at
    // an end that doesn't fit centred: aligned on the edge, a little moved, else not drawn ──
    t = await openCard(card({ defaultTimeRange: '1y', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.wait(2500);
    await t.step('a year panned a week at a time over 3 months: the plot\'s width the same at every step, whatever the labels at its ends; every time label drawn within the chart', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, c = I.graphs[0].chart, w = ms => new Promise(r => setTimeout(r, ms)), widths = new Set(), out = [];
            const ctx = c.ctx, f = ctx.fillText;
            for( let k = 0; k < 13; k++ ) {
                I.moveTimeWindow(+window.HXLocal_moment(I.startTime).subtract(7, 'day')); await w(250);
                widths.add(c.hecPlotWidth());
                // (the labels drawn at the bottom: each within the chart's width)
                ctx.fillText = function(text, x, y) { const m = this.measureText(text).width, a = this.textAlign, l = a === 'left' ? x : a === 'right' ? x - m : x - m / 2;
                    const p = this.getTransform(); if( p.f > c.height * 0.8 * ( c.currentDevicePixelRatio || 1 ) && ( l + p.e / ( c.currentDevicePixelRatio || 1 ) < 0 || l + m + p.e / ( c.currentDevicePixelRatio || 1 ) > c.width ) ) out.push(text); return f.apply(this, arguments); };
                c.update(0); ctx.fillText = f;
            }
            return { widths: [...widths], out }; })()`);
        return r.widths.length === 1 && !r.out.length ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A curve's menu: Export ▸, its own entity only — as a graph's, the options menu's ──
    t = await openCard(card({ statistics: { enabled: true }, csv: { separator: ';' },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    await t.step('a curve\'s menu (a long-press on its label): Export ▸ History — the history of its own entity only, not its graph\'s other curve', async () => {
        await t.longPress(await t.E('legendPt(0,1)')); await t.wait(400);
        await t.E('captureSave()'); await t.E(`el.querySelector('#et_0_export').click()`); await t.wait(300); await t.E(`el.querySelector('#et_0_csv').click()`);
        for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100);
        const lines = ( ( await t.E('__saved') )?.text ?? '' ).split('\r\n');
        return lines.includes('sensor.rain') && !lines.includes('sensor.power') ? true : lines.slice(0, 3).join(' | ') || 'nothing saved';
    });
    done(await t.close());

    // ── Export ▸ YAML ▸ Simplified / Complete, in every export menu (the card's, a graph's, a
    // curve's): what the card, the graph or the curve is now — the YAML and the menus —, copied
    // to the clipboard, a message saying so; a file icon before History and Statistics, a
    // clipboard icon before YAML ──
    t = await openCard(card({ statistics: { enabled: true }, lineWidth: 3, entityOptions: { 'sensor.rain': { lineMode: 'stepped' } },
        graphs: [{ type: 'line', title: 'Power', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] },
                 { type: 'line', entities: [{ entity: 'sensor.power_kw' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    {
        // (the clipboard caught: what's written to it, or refused)
        await t.E(`(()=>{ window.__copied = []; window.__refuse = false; Object.defineProperty(navigator, 'clipboard', { configurable: true,
            value: { writeText: x => window.__refuse ? Promise.reject(new Error('no')) : ( window.__copied.push(x), Promise.resolve() ) } }); })()`);
        // (the curve's dashes set as its Appearance submenu does)
        // (the graph rebuilt by the first: the second on the graph as it now is)
        await t.E(`(()=>{ const I = el.instance, e = I.graphs[0].entities[0]; I.setCurvesLook([{ g: I.graphs[0], curves: [e] }], 'dashMode', 'points'); I.toggleCurvePoints(I.graphs.find(g => g.entities.includes(e)), [e]); })()`); await t.wait(800);
        const yaml = async (open, prefix, kind) => {
            await t.E('__copied.length = 0'); await open();
            await t.E(`el.querySelector('#${prefix}_export').click()`); await t.wait(300);
            await t.E(`el.querySelector('#${prefix}_yaml').click()`); await t.wait(300);
            await t.E(`el.querySelector('#${prefix}_yaml_${kind}').click()`);
            for( let i = 0; i < 20 && !(await t.E('__copied.length')); i++ ) await t.wait(100);
            return { text: await t.E('__copied[0] ?? ""'), message: await t.E(`document.querySelector('#hec-label-tooltip')?.textContent ?? ''`) };
        };
        const options = () => t.E(`el.querySelector('#bo_0').click()`).then(() => t.wait(300));
        await t.step('the Export submenu: a file icon before History, Statistics and Import YAML, a file and a clipboard icon before YAML ▸', async () => {
            await options(); await t.E(`el.querySelector('#eo_0_export').click()`); await t.wait(300);
            const r = await t.E(`['csv', 'stats', 'yaml', 'import'].map(k => { const a = el.querySelector('#eo_0_' + k); return a.textContent.trim() + ':' + [...a.querySelectorAll('svg path')].map(p => p.getAttribute('d')).join('+'); })`);
            await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape');
            const [csv, stats, y, imp] = r.map(x => x.split(':'));
            const [yFile, yClip] = y[1].split('+');
            return csv[1] && csv[1] === stats[1] && csv[1] === imp[1] && y[0] === 'YAML ▸' && yFile === csv[1] && yClip && yClip !== csv[1] ? true : JSON.stringify(r);
        });
        await t.step('the card\'s menu: Export ▸ YAML ▸ Simplified — the card\'s options, entityOptions, each graph and only what each curve sets (the dashes chosen; never the points, kept on each device); copied, said so', async () => {
            const { text, message } = await yaml(options, 'eo_0', 'simple');
            const want = ['type: custom:history-explorer-card', 'lineWidth: 3', 'entityOptions:\n  sensor.rain:\n    lineMode: stepped',
                          '  - type: line\n    title: Power\n    entities:\n      - entity: sensor.power\n        dashMode: points\n      - entity: sensor.rain\n  - type: line\n    entities:\n      - entity: sensor.power_kw\n'];
            return want.every(w => text.includes(w)) && !/showPoints/.test(text) && message === 'YAML copied to the clipboard' ? true : JSON.stringify({ text, message });
        });
        await t.step('the card\'s menu: Export ▸ YAML ▸ Complete — no entityOptions: each curve says what they give it; what any curve of the card sets (its neighbours: every curve exported), each curve its own — another graph\'s too; each curve its name, as it\'s shown', async () => {
            const { text } = await yaml(options, 'eo_0', 'full');
            return !/entityOptions/.test(text) && text.includes('      - entity: sensor.power\n        dashMode: points\n        lineMode: curves\n        name: power\n      - entity: sensor.rain\n        dashMode: solid\n        lineMode: stepped\n        name: rain\n')
                && text.includes('      - entity: sensor.power_kw\n        dashMode: solid\n        lineMode: curves\n        name: power kw\n') ? true : text;
        });
        const graphMenu = async () => { await t.longPress(await t.E('moPt(0)')); await t.wait(400); };
        await t.step('a graph\'s menu: Export ▸ YAML ▸ Simplified — that graph only, with what the card gives it', async () => {
            const { text } = await yaml(graphMenu, 'et_0', 'simple');
            return text === 'type: line\ntitle: Power\nlineWidth: 3\nentities:\n  - entity: sensor.power\n    dashMode: points\n  - entity: sensor.rain\n    lineMode: stepped\n' ? true : text;
        });
        await t.step('a graph\'s menu: Export ▸ YAML ▸ Complete — its curves each other\'s neighbours, none of another graph\'s', async () => {
            const { text } = await yaml(graphMenu, 'et_0', 'full');
            return text.includes('entities:\n  - entity: sensor.power\n    dashMode: points\n    lineMode: curves\n    name: power\n  - entity: sensor.rain\n    dashMode: solid\n    lineMode: stepped\n    name: rain\n') ? true : text;
        });
        const curveMenu = async () => { await t.longPress(await t.E('legendPt(0,1)')); await t.wait(400); };
        await t.step('a curve\'s menu: Export ▸ YAML ▸ Simplified — that curve only, with what the levels above give it', async () => {
            const { text } = await yaml(curveMenu, 'et_0', 'simple');
            return text === 'entity: sensor.rain\nlineWidth: 3\nlineMode: stepped\n' ? true : text;
        });
        await t.step('a curve\'s menu: Export ▸ YAML ▸ Complete — no neighbour: what it sets only (not the dashes the other curve of its graph sets)', async () => {
            const { text } = await yaml(curveMenu, 'et_0', 'full');
            return text === 'entity: sensor.rain\nlineWidth: 3\nlineMode: stepped\nname: rain\n' ? true : text;
        });
        await t.step('the clipboard refused (and no copy through a selection): nothing copied, said so', async () => {
            await t.E(`(()=>{ window.__refuse = true; document.execCommand = () => false; })()`);
            await options(); await t.E(`el.querySelector('#eo_0_export').click()`); await t.wait(300);
            await t.E(`el.querySelector('#eo_0_yaml').click()`); await t.wait(300); await t.E(`el.querySelector('#eo_0_yaml_simple').click()`); await t.wait(500);
            const message = await t.E(`document.querySelector('#hec-label-tooltip')?.textContent ?? ''`);
            return message === 'The clipboard refused the YAML' ? true : message;
        });
    }
    done(await t.close());

    // ── Export ▸ YAML with a look: simplified — look: written, the options it gives left to it;
    // complete — they're written too, at every level (a color quoted: # would start a comment) ──
    t = await openCard(card({ look: 'mini', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', color: '#ff0000' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    await t.step('look: mini — simplified: look: mini, none of its options; complete: its options on the card, the graph and the curve', async () => {
        const [simple, full] = await t.E(`[false, true].map(f => el.instance.yamlText({ kind: 'card' }, f))`);
        const ok = /^look: mini$/m.test(simple) && !/lineWidth|interpolation/.test(simple) && simple.includes('      - entity: sensor.power\n        color: "#ff0000"\n')
            && /^look: mini$/m.test(full) && /^lineWidth: 5$/m.test(full) && /^    lineWidth: 5$/m.test(full) && /^        lineWidth: 5$/m.test(full) && /^        interpolation: bspline$/m.test(full);
        return ok ? true : JSON.stringify({ simple, full });
    });
    done(await t.close());

    // ── Export ▸ YAML: a soft bound written as the YAML writes it, '~' and its value ──
    t = await openCard(card({ statistics: { enabled: false }, ymin: '~0', graphs: [
        { type: 'line', ymax: '~700', entities: [{ entity: 'sensor.power' }] },
        { type: 'arrowline', entities: [{ entity: 'sensor.wind', arrowLength: 'sensor.power', arrowMax: '~1200' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    await t.step('a soft bound (ymin, ymax, arrowMax: ~ and a value) exported as written — the card\'s, a graph\'s, a curve\'s', async () => {
        const y = await t.E(`el.instance.yamlText({ kind: 'card' }, false)`);
        return /^ymin: ~0$/m.test(y) && /^    ymax: ~700$/m.test(y) && /^        arrowMax: ~1200$/m.test(y) && !/soft/.test(y) ? true : y;
    });
    done(await t.close());

    // ── Export ▸ YAML to a file and to the clipboard, both; Export ▸ Import YAML: a file chosen,
    // the card's YAML saved first, its curves added as made from the card — shown, saved only
    // once the window says so ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', lineMode: 'stepped', entities: [{ entity: 'sensor.power', color: '#ff0000' }, { entity: 'sensor.power2' }] },
                                                                        { type: 'bar', entities: [{ entity: 'sensor.energy' }] }] }), { mock: { series: true }, height: 1200 });
    await t.wait(1500);
    await t.step('Export ▸ YAML ▸ Complete: a file (.yaml) and the clipboard; Import YAML, the Export submenu\'s last line: the backup saved, the curves added after the others — a series shown, a second curve of it, its graph\'s options and its color with it —, the window; Confirm: saved', async () => {
        const fs = require('fs'), path = require('path'), os = require('os');
        const dl = t.page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
        await t.E(`el.instance.exportYaml({ kind: 'card' }, true, null)`);
        const d = await dl, r = { file: d?.suggestedFilename() ?? null };
        const yaml = d ? fs.readFileSync(await d.path(), 'utf8') : '';
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_export').click()`); await t.wait(300);
        r.lines = await t.E(`[...el.querySelector('#eo_0_export_sub').children].map(a=>a.textContent + '[' + a.querySelectorAll('svg').length + ']').join('|')`);
        const chooser = t.page.waitForEvent('filechooser', { timeout: 5000 }), backup = t.page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
        await t.E(`el.querySelector('#eo_0_import').click()`);
        const f = path.join(os.tmpdir(), `hec-import-${Date.now()}.yaml`); fs.writeFileSync(f, yaml);
        await ( await chooser ).setFiles(f);
        r.backup = ( await backup )?.suggestedFilename() ?? null;
        // (the window shown once the file is read — the browser's time for it: waited for, 5 s at most)
        for( let i = 0; i < 50 && !await t.E(`!!el.querySelector('#hec_keep_shown')`); i++ ) await t.wait(100);
        await t.wait(500);
        r.window = await t.E(`!!el.querySelector('#hec_keep_shown')`);
        // (the file gone only now: the browser reads it after it's chosen)
        fs.unlinkSync(f);
        if( !r.window ) return JSON.stringify({ ...r, yaml: yaml.length, shown: await t.E(`document.body.innerText.slice(0, 300)`), errors: t.errors });
        r.graphs = await t.E(`el.instance.graphsInDisplayOrder().map(g=>g.type+':'+g.entities.map(e=>e.entity.split('.')[1]+(e.copy?'#'+e.copy:'')+(e.isStatic?'':'('+(e.lineMode??'')+(e.colorSet?','+e.color:'')+')')).join('+')).join(' / ')`);
        const key = `'history-explorer_card_' + el.instance.id`;
        r.before = await t.E(`JSON.parse(localStorage.getItem(${key}))?.entities?.length ?? 0`);
        await t.E(`el.querySelectorAll('#hec_keep_shown button')[0].click()`); await t.wait(1000);
        r.after = await t.E(`JSON.parse(localStorage.getItem(${key}))?.entities?.length ?? 0`);
        const ok = /^History explorer - Complete - .*\.yaml$/.test(r.file) && r.lines.endsWith('|YAML ▸[2]|Import YAML[1]') && /^History explorer - Complete - .*\.yaml$/.test(r.backup)
            && r.window && r.graphs === 'line:power+power2 / bar:energy / line:power#1(stepped,#ff0000)+power2#1(stepped,#f9a825) / bar:energy#1(lines,#fb8c00)' && r.before === 3 && r.after === 6;
        return ok && !t.errors.length ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Home Assistant's card editor: the card in its preview, a box that scrolls as high as
    // what it holds — what goes past it cut —, in its window (hui-dialog-edit-card, the box in
    // its shadow root): room kept under the card for its menus. On the dashboard being edited
    // (preview: true too — hui-card-edit-mode: nothing cut there): none. Either way an entity
    // chosen there, its menu opens ──
    for( const where of ['dashboard', 'editor'] ) {
        t = await openCard(card({ statistics: { enabled: false } }), { mock: { series: true }, height: 900 });
        await t.wait(800);
        await t.E(`(()=>{ if( '${where}' === 'editor' ) { const box=document.createElement('div'); box.style.cssText='overflow:auto;position:relative;width:600px';
                const d=document.createElement('hui-dialog-edit-card'); el.parentNode.insertBefore(d, el); d.attachShadow({ mode: 'open' }).appendChild(box); box.appendChild(el); }
            el.preview=true; })()`);
        await t.wait(400);
        const _room = await t.E(`el.style.paddingBottom`);
        await t.page.click('#b7_0'); await t.page.keyboard.type('power'); await t.wait(400);
        await t.pickEntity(0, 'sensor.power'); await t.wait(600);
        const _open = await t.E(`!!addBox()`);
        if( where === 'editor' ) await t.step('in the card editor\'s window, its preview: room kept under the card — an entity chosen there, its menu opens, the entity can be added', async () => _open && _room !== '' ? true : JSON.stringify({ _open, _room }));
        else await t.step('on the dashboard being edited (preview: true, not in the card editor\'s window — nothing cuts the card there): no room under the card — an entity chosen there, its menu opens', async () => _open && _room === '' ? true : JSON.stringify({ _open, _room }));
        done(await t.close());
    }

    // ── interval: raw — a bar graph's Raw in the YAML (the bar entities drawn as curves), exported so ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'bar', interval: 'raw', entities: [{ entity: 'sensor.energy' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    await t.step('interval: raw — the graph shown in Raw (its button telling it); its YAML exported with interval: raw', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, g = I.graphs[0]; return { interval: g.interval, selector: el.querySelector('#bd-' + g.id + ' span')?.textContent, yaml: I.yamlText({ kind: 'graph', g }, false) }; })()`);
        return r.interval === 4 && r.selector === 'Raw' && /^interval: raw$/m.test(r.yaml) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Export ▸ YAML read back: the configuration exported given to a new card — the same
    // graphs, the same curves, each with the same options as resolved (options at every level,
    // look: mini, choices made in the menus) ──
    {
        // (each graph's type and title, each curve's options as the card resolves them)
        const SIG = `(()=>{ const I = el.instance; return I.graphsInDisplayOrder().map(g => ({ type: g.type, title: I.pconfig.graphs[g.groupId]?.title ?? null,
            curves: g.entities.map(e => ({ entity: e.entity, type: e.type, lineMode: I.lineModeOf(e), interpolation: I.resolveOption(e, 'interpolation'), width: e.width,
                dash: I.resolveOption(e, 'dashMode'), minmax: e.showMinMax ?? null, yAxis: I.resolveYAxis(e), rounding: I.resolveOption(e, 'rounding') ?? null,
                showState: I.resolveOption(e, 'showState') ?? null, pph: I.resolveAggregation(e).pointsPerHour ?? null, size: e.sizePoints ?? null,
                color: I.entityColor(e), fill: e.fill })) })); })()`;
        const strip = sig => sig.map(g => ({ ...g, curves: g.curves.map(({ color, fill, ...c }) => c) }));
        const cards = {
            levels: card({ statistics: { enabled: false }, lineWidth: 3, interpolation: 'steffen', entityOptions: { 'sensor.rain': { lineMode: 'stepped', rounding: 1 } },
                graphs: [{ type: 'line', title: 'P', yAxis: 'right', showState: true, entities: [{ entity: 'sensor.power', yAxis: 'left', color: '#ff0000', dashMode: 'shortlines' }, { entity: 'sensor.rain', sizePoints: 6 }] },
                         { type: 'bar', entities: [{ entity: 'sensor.energy' }] },
                         { type: 'line', entities: [{ entity: 'sensor.power_kw', showMinMax: 'max', pointsPerHour: 4 }] }] }),
            mini: card({ look: 'mini', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', y_axis: 'secondary' }, { entity: 'sensor.power_kw' }] }] }),
        };
        for( const [name, cfg] of Object.entries(cards) ) {
            t = await openCard(cfg, { mock: { series: true } });
            await t.wait(1500);
            // (choices made in the menus: a width, a line style)
            await t.E(`(()=>{ const I = el.instance, g = I.graphsInDisplayOrder().at(-1); I.setCurvesLook([{ g: g, curves: [g.entities[0]] }], 'width', 4); I.setCurvesLook([{ g: g, curves: [g.entities[0]] }], 'dashMode', 'points'); })()`); await t.wait(800);
            const sig0 = await t.E(SIG), simple = await t.E(`el.instance.yamlObject({ kind: 'card' }, false)`), full = await t.E(`el.instance.yamlObject({ kind: 'card' }, true)`);
            const back = async o => { const b = await openCard(o, { mock: { series: true } }); await b.wait(1500); const r = await b.E(SIG); await b.close(); return r; };
            const s1 = await back(simple), s2 = await back(full);
            await t.step(`${name}: the simplified export read back by a new card — the same graphs, curves and options, colors and fills included`, async () => JSON.stringify(s1) === JSON.stringify(sig0) ? true : JSON.stringify({ sig0, s1, simple }));
            await t.step(`${name}: the complete export read back — the same graphs, curves and options (the palette's colors aside: still to decide)`, async () => JSON.stringify(strip(s2)) === JSON.stringify(strip(sig0)) ? true : JSON.stringify({ sig0: strip(sig0), s2: strip(s2) }));
            done(await t.close());
        }
    }

    // ── showMinMax: all, its other names (true, both), history's (states): each read as its own
    // name, exported so ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', showMinMax: true }, { entity: 'sensor.rain', showMinMax: 'both' }] },
                                                                      { type: 'line', entities: [{ entity: 'sensor.power_kw', showMinMax: 'states' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    await t.step('showMinMax: true and both read as all, states as history; exported as all and history', async () => {
        const r = await t.E(`(()=>{ const I = el.instance; return { v: I.graphsInDisplayOrder().flatMap(g => g.entities.map(e => e.showMinMax)), yaml: I.yamlText({ kind: 'card' }, false) }; })()`);
        return r.v.join() === 'all,all,history' && ( r.yaml.match(/showMinMax: all/g) ?? [] ).length === 2 && /showMinMax: history/.test(r.yaml) && !/showMinMax: (true|both|states)/.test(r.yaml) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── An entity's unit "unknown" (any case): no unit; the default type — a timeline only with no
    // state class, no unit and a state that isn't a number (one telling nothing: the two others
    // decide) —, the same for a YAML entity without a type and one added from the card ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ entities: [{ entity: 'sensor.u1' }] }, { entities: [{ entity: 'sensor.u2' }] }, { entities: [{ entity: 'sensor.u3' }] }] }),
        { mock: { states: { 'sensor.u1': { state: 12, unit: 'Unknown' }, 'sensor.u2': { state: 5 }, 'sensor.u3': { state: 'heating' },
                            'sensor.u4': { state: 'unavailable' }, 'sensor.u5': { state: 'unavailable', unit: 'W' }, 'sensor.u6': { state: 'unavailable', state_class: 'measurement' } } } });
    await t.wait(1500);
    await t.step('unit Unknown: no unit — none in the legend; types: a number without unit nor state class a line, a text a timeline; unavailable: a timeline without unit nor state class, a line with either', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, gs = I.graphsInDisplayOrder();
            return { yaml: gs.map(g => g.type).join(), unit: I.getUnitOfMeasure('sensor.u1') ?? null, legend: graphAt(0).chart.data.datasets[0].label,
                     added: ['sensor.u1', 'sensor.u2', 'sensor.u3', 'sensor.u4', 'sensor.u5', 'sensor.u6'].map(id => I.detectDefaultType(id).type).join() }; })()`);
        return r.yaml === 'line,line,timeline' && r.unit === null && !/unknown/i.test(String(r.legend)) && r.added === 'line,line,timeline,timeline,line,line' ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (its state telling nothing now: its last one that does in the cache decides — none
    // there, the rule above)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.u7' }] }, { type: 'timeline', entities: [{ entity: 'sensor.u8' }] }] }),
        { mock: { states: { 'sensor.u7': { state: 'unavailable' }, 'sensor.u8': { state: 'unknown' }, 'sensor.u9': { state: 'unavailable' } },
                  rows: { 'sensor.u7': [[10 * 3600, '12'], [2 * 3600, 'unavailable']], 'sensor.u8': [[10 * 3600, 'heating'], [2 * 3600, 'unknown']] } } });
    await t.wait(1500);
    await t.step('a state unavailable or unknown now: the type by the last state of the cache telling something — a number a line, a text a timeline; nothing in the cache, the rule above (a timeline)', async () => {
        const r = await t.E(`(()=>{ const I = el.instance;
            return { cache: ['sensor.u7', 'sensor.u8', 'sensor.u9'].map(id => I.lastUsableState(id) ?? null), added: ['sensor.u7', 'sensor.u8', 'sensor.u9'].map(id => I.detectDefaultType(id).type).join(),
                     base: ['sensor.u7', 'sensor.u8', 'sensor.u9'].map(id => I.baseTypeOf(id)).join() }; })()`);
        return JSON.stringify(r.cache) === '["12","heating",null]' && r.added === 'line,timeline,timeline' && r.base === 'line,timeline,timeline' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── CSV export ──
    t = await openCard(card({ statistics: { enabled: true }, csv: { separator: ';' },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }] }), { mock: { series: true } });
    const save = async (fn) => { await t.E('captureSave()'); await t.E(fn); for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100); return t.E('__saved'); };
    await t.step('CSV export of the history: every entity, every point, the separator configured', async () => {
        const f = await save(`el.instance.exportFile(${SHOWN})`);
        if( !f ) return 'nothing saved';
        const lines = f.text.split('\r\n');
        const spinner = await t.E(`!!(el.instance.ui.spinOverlay && el.instance.ui.spinOverlay.isConnected)`);
        return /\.csv$/.test(f.name) && lines[0] === 'Time stamp;State' && lines.includes('sensor.power') && lines.includes('sensor.rain') &&
            lines.filter(l => /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d;/.test(l)).length > 200 && !spinner ? true : f.name + ' ' + lines.slice(0, 4).join(' | ') + ' spinner ' + spinner;
    });
    await t.step('CSV export of the statistics: mean, min and max per hour', async () => {
        const f = await save(`el.instance.exportStatistics('hour', ${SHOWN})`);
        if( !f ) return 'nothing saved';
        const lines = f.text.split('\r\n');
        return lines[0] === 'Time stamp;State;Mean;Min;Max' && lines.includes('sensor.power') && lines.filter(l => l.split(';').length === 5).length > 20 ? true : lines.slice(0, 4).join(' | ');
    });
    done(await t.close());

    // ── The statistics export's period: Export ▸ Statistics ▸ its periods, the one the menu
    // offers first in bold — csv.statisticsPeriod, else the hour; the one chosen until the page
    // is reloaded ──
    const periodCard = o => card({ statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }], ...o });
    // (the menu opened on Export ▸ Statistics: its lines, the bold one with *)
    const periods = async t => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_export').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_stats').click()`); await t.wait(300);
        // (each period's name without its count, * the one chosen last — in italic)
        return t.E(`[...el.querySelectorAll('#eo_0_stats_sub a')].map(a=>a.textContent.trim().replace(/ \\(\\d+\\)$/, '')+(a.style.fontStyle==='italic'?'*':'')).join(' | ')`);
    };
    // (the period exported: the one its file is named after — 'Statistics 1 d - …' —, from the
    // cache or asked)
    const lastPeriod = t => t.E(`(()=>{ const m = /^Statistics (\\d+ \\w+) - /.exec(window.__saved?.name ?? ''); return m ? ({ '5 min': '5minute', '1 h': 'hour', '1 d': 'day', '7 d': 'week', '30 d': 'month' })[m[1]] : undefined; })()`);
    t = await openCard(periodCard({}), { mock: { series: true } });
    // (the periods known once the background has asked what the exports can't tell yet)
    await t.wait(3000);
    await t.step('Export ▸ Statistics ▸ its periods — 5 min, Hour, Day, Week, Month —, the hour in bold by default; Day chosen: the statistics asked by the day and saved, Day in bold next time and after a reload — a YAML card without persistence options: kept on this device, always', async () => {
        const a = await periods(t);
        await t.E('captureSave()'); await t.E(`el.querySelector('#eo_0_stats_day').click()`);
        for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100);
        const r = { a, period: await lastPeriod(t), saved: !!(await t.E('__saved')), b: await periods(t) };
        await t.page.reload(); await t.wait(3000);
        r.c = await periods(t);
        return r.a === '5 min | Hour* | Day | Week | Month' && r.period === 'day' && r.saved && r.b === '5 min | Hour | Day* | Week | Month' && r.c === r.b ? true : JSON.stringify(r);
    });
    await t.step('csv.statisticsPeriod changed in the YAML since: the YAML\'s wins (the last one to speak); not changed again: the one chosen next is kept', async () => {
        const name = await t.E('window.CFG.cardName');
        await t.page.addInitScript(c => { window.CFG = c; }, periodCard({ csv: { statisticsPeriod: 'week' }, cardName: name }));
        await t.page.reload(); await t.wait(3000);
        const a = await periods(t);
        await t.E(`el.querySelector('#eo_0_stats_month').click()`); await t.wait(800);
        await t.page.reload(); await t.wait(3000);
        const b = await periods(t);
        return a === '5 min | Hour | Day | Week* | Month' && b === '5 min | Hour | Day | Week | Month*' ? true : JSON.stringify({ a, b });
    });
    done(await t.close());
    t = await openCard(periodCard({ csv: { statisticsPeriod: '5minute' } }), { mock: { series: true, historyStep: 60 } });
    await t.wait(1000);
    await t.step('csv.statisticsPeriod: 5minute — 5 min in bold, the 5-minute statistics asked by the export', async () => {
        const a = await periods(t);
        await t.E('captureSave()'); await t.E(`el.querySelector('#eo_0_stats_5minute').click()`);
        for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100);
        const r = { a, period: await lastPeriod(t) };
        return r.a === '5 min* | Hour | Day | Week | Month' && r.period === '5minute' ? true : JSON.stringify(r);
    });
    done(await t.close());
    t = await openCard(periodCard({ csv: { statisticsPeriod: 'fortnight' } }), { mock: { series: true } });
    await t.wait(1000);
    await t.step('csv.statisticsPeriod a period the menu doesn\'t offer: the hour', async () => {
        const a = await periods(t);
        return a === '5 min | Hour* | Day | Week | Month' ? true : a;
    });
    done(await t.close());

    // ── The files' cells: a 0 written (not left empty), a value holding the separator or a
    // quote quoted, its quotes doubled ──
    // (a week: whole days in the window, for the daily statistics)
    t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true }, csv: { separator: ';' },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.rain' }] }, { type: 'timeline', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { rows: { 'sensor.rain': [[2 * 86400, '0'], [5 * 3600, '0']], 'sensor.power': [[2 * 86400, 'on;off "x"']] } } });
    await t.wait(1500);
    // (its daily statistics: two values in two days, its hourly ones aren't relevant — never exported)
    await t.step('the statistics of a value of 0: its mean, min and max written 0', async () => {
        const f = await save(`el.instance.exportStatistics('day', ${SHOWN})`);
        const rows = (f?.text ?? '').split('\r\n').filter(l => /^\d{4}-/.test(l));
        return rows.length >= 1 && rows.every(l => l.endsWith(';;0;0;0')) ? true : rows.slice(0, 3).join(' | ') || 'nothing saved';
    });
    await t.step('the history: a value of 0 written 0; a state holding the separator and quotes quoted, its quotes doubled', async () => {
        const f = await save(`el.instance.exportFile(${SHOWN})`);
        const lines = (f?.text ?? '').split('\r\n');
        // (an entity's lines: from its name to the next one's)
        const section = id => { const i = lines.indexOf(id) + 1, j = lines.findIndex((l, k) => k >= i && !/^\d{4}-/.test(l)); return lines.slice(i, j < 0 ? undefined : j); };
        const rain = section('sensor.rain'), power = section('sensor.power')[0];
        return rain.length > 0 && rain.every(l => l.endsWith(';0')) && power?.endsWith(';"on;off ""x"""') ? true : JSON.stringify({ rain: rain.slice(0, 2), power });
    });
    done(await t.close());

    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.step('CSV export failing: no error, the spinner goes away', async () => {
        // (the cache emptied: the export asks Home Assistant, which fails)
        await t.E(`MOCK.fail=['history/history_during_period']`); await t.E('el.instance.reloadHistory()'); await t.wait(300);
        await t.E('captureSave()'); await t.E(`el.instance.exportFile(${SHOWN})`); await t.wait(800);
        const spinner = await t.E(`!!(el.instance.ui.spinOverlay && el.instance.ui.spinOverlay.isConnected)`);
        await t.E(`MOCK.fail=[]`);
        return !spinner && !(await t.E('__saved')) ? true : 'spinner left: ' + spinner;
    });
    done(await t.close());

    // ── The CSV export from the cache: the counts, the lines greyed, the periods in the cache in
    // bold; a file named as the tooltip's first line ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }), { mock: { series: true, historyStep: 60 } });
    await t.wait(3000);
    const exportLines = async (sub) => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300); await t.E(`el.instance._openFirstSubmenu(el.instance._optionsMenu(0), 'export')`); await t.wait(300);
        if( sub ) { await t.E(`el.querySelector('#eo_0_stats').click()`); await t.wait(300); }
        const r = await t.E(`[...el.querySelectorAll('${sub ? '#eo_0_stats_sub' : '#eo_0_export_sub'} a')].map(a => a.textContent.trim() + ( a.style.fontWeight === 'bold' ? '+' : '' ) + ( a.getAttribute('aria-disabled') ? '-' : '' )).join(' | ')`);
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300);
        return r;
    };
    await t.step('Export ▸: History (2) — the curve and the timeline —, Statistics (1) — the curve alone has statistics', async () => {
        const r = await exportLines(false);
        return /^History \(2\) \| Statistics \(1\) ▸/.test(r) ? true : r;
    });
    await t.step('Export ▸ Statistics ▸: each period (1); the hourly ones, asked over the whole window in the background (what the exports can\'t tell yet: the coarsest period the window holds twice), in bold — a day drawn from the history, the 5-minute ones not loaded', async () => {
        const r = await exportLines(true);
        return /5 min \(1\)(?!\+)/.test(r) && /Hour \(1\)\+/.test(r) && /Day \(1\)/.test(r) && /Month \(1\)/.test(r) ? true : r;
    });
    await t.step('a window of 3 hours, 40 days ago: the day, the week and the month holding it exported, one row each; the hours it touches, the first begun before it too', async () => {
        await t.E(`el.instance.setTimeRangeFromString('3h', true)`); await t.E(`el.instance.moveTimeWindow(Math.floor(Date.now() / 86400e3) * 86400e3 - 40 * 86400e3 + 9.2 * 3600e3)`); await t.wait(1500);
        const r = await t.E(`(async()=>{ const I = el.instance, id = 'sensor.power', t0 = +new Date(I.startTime), t1 = +new Date(I.endTime), out = { t0, t1 };
            // (the calendar's periods as Home Assistant gives them — the mock's are its own —: the one before too)
            for( const p of ['day', 'week', 'month'] ) {
                const [b, c] = I._periodsOver(p, t0, t1), [a] = I._periodsOver(p, b - 1, b - 1), row = (x, y) => ({ last_changed: x, state: 1, statistics: { end: y, min: 1, mean: 1, max: 1 } });
                I._mergeLayer(p, id, [row(a, b), row(b, c)], a, c, Date.now());
                out['of ' + p] = [b, c];
            }
            for( const p of ['hour', 'day', 'week', 'month'] ) out[p] = ( ( await I.exportRows(p, [id]) )[id] ?? [] ).map(x => [+x.start, +x.end]);
            return out; })()`);
        await t.E(`el.instance.today()`); await t.E(`el.instance.setTimeRangeFromString('24h', true)`); await t.wait(1500);
        return ['day', 'week', 'month'].every(p => JSON.stringify(r[p]) === JSON.stringify([r['of ' + p]]))
            && r.hour.length === 4 && r.hour[0][0] < r.t0 && r.hour[0][1] > r.t0 && r.hour[3][0] < r.t1 ? true : JSON.stringify(r);
    });
    await t.step('a graph of timelines: Export ▸ Statistics (0), greyed — nothing happens on a click', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, g = I.graphs.find(g => g.type === 'timeline'); return I.exportAvailability(g.entities.map(e => e.entity)); })()`);
        return r.statistics === 0 && r.history === 1 ? true : JSON.stringify(r);
    });
    await t.step('Export ▸ History, the window in the cache: nothing asked, the file saved — named "History - start - end"', async () => {
        const n0 = await t.E(`__ws.filter(w => w.type === 'history/history_during_period').length`);
        await t.E('captureSave()'); await t.E(`el.instance.exportFile(${SHOWN})`);
        for( let i = 0; i < 20 && !(await t.E('__saved')); i++ ) await t.wait(100);
        const r = await t.E(`({ n: __ws.filter(w => w.type === 'history/history_during_period').length, name: __saved?.name, lines: __saved?.text.split('\\n').length })`);
        return r.n === n0 && /^History - \d{4}-\d\d-\d\d \d\d-\d\d - (\d{4}-\d\d-\d\d )?\d\d-\d\d\.csv$/.test(r.name ?? '') && r.lines > 10 ? true : JSON.stringify({ n0, ...r });
    });
    await t.step('Export ▸ Statistics ▸ Hour, the cache emptied of them: the days asked, the file saved — named "Statistics 1 h - …"', async () => {
        const n0 = await t.E(`__ws.filter(w => w.period === 'hour').length`);
        await t.E(`el.instance.cache.layers.hour.delete('sensor.power')`);
        await t.E('captureSave()'); await t.E(`el.instance.exportStatistics('hour', ${SHOWN})`);
        for( let i = 0; i < 30 && !(await t.E('__saved')); i++ ) await t.wait(100);
        const r = await t.E(`({ asked: __ws.filter(w => w.period === 'hour').length - ${n0}, name: __saved?.name, rows: __saved?.text.split('\\n').filter(l => /^\\d{4}-/.test(l)).length })`);
        return r.asked >= 1 && /^Statistics 1 h - /.test(r.name ?? '') && r.rows >= 20 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The export doesn't depend on what the card draws: a sensor silent in its last hours (a
    // car parked) has its 5-minute statistics exported; a day where it said
    // nothing too (Home Assistant compiles a silence's); none given: still offered, a doubt ──
    for( const [what, more, fine] of [['Home Assistant has them', {}, 1], ['Home Assistant gives none', { statsUntil: { 'sensor.ev': 24 * 60 } }, 0]] ) {
        const rows = [[80 * 86400, '0']];
        for( let k = 0; k < 120; k++ ) rows.push([5 * 86400 - k * 60, String(16 + ( k % 5 ) / 10)]);
        rows.push([5 * 86400 - 7200, '0']);
        t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.ev' }] }] }),
            { mock: { states: { 'sensor.ev': { state: 0, unit: 'kW', state_class: 'measurement' } }, rows: { 'sensor.ev': rows }, ...more } });
        await t.wait(4000);
        const counts = `(()=>{ const I = el.instance, a = I.exportAvailability(['sensor.ev']); return { fine: a.periods['5minute'], history: a.history }; })()`;
        await t.step(`a sensor silent for days, a charge in the window, ${what}: Export ▸ Statistics ▸ 5 min offered, ${ fine ? 'exported' : 'nothing exported, still offered: nothing tells that it never will be' }`, async () => {
            const before = await t.E(counts), n = await t.E(`el.instance.exportRows('5minute', ['sensor.ev']).then(r => r['sensor.ev']?.length ?? 0)`), after = await t.E(counts);
            return before.fine === 1 && before.history === 1 && ( n > 1000 ) === !!fine && after.fine === 1 && after.history === 1 ? true : JSON.stringify({ before, n, after });
        });
        if( fine ) await t.step('the last day alone, nothing said there: its 5-minute statistics offered and exported', async () => {
            await t.E(`el.instance.setTimeRangeFromString('24h', true)`);
            for( let i = 0; i < 40 && !( await t.E(counts) ).fine; i++ ) await t.wait(250);
            const a = await t.E(counts), n = await t.E(`el.instance.exportRows('5minute', ['sensor.ev']).then(r => r['sensor.ev']?.length ?? 0)`);
            return a.fine === 1 && n > 250 ? true : JSON.stringify({ a, n });
        });
        done(await t.close());
    }

    // ── An export greyed only when it's certain (set by the user: "dans le doute on ne grise
    // pas") — its statistics stopped 3 days ago, Home Assistant having given those before —, never
    // while it may come or after a failure; an export with nothing, or failed: a message, no file ──
    {
        const NOW = Date.parse('2026-11-14T12:00:00Z'), rows = [];
        for( let k = 0; k < 10 * 144; k++ ) rows.push([k * 600 + 30, String(20 + ( k % 7 ))]);
        t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.stopped' }] }] }),
            { mock: { states: { 'sensor.stopped': { state: 20, unit: '°C', state_class: 'measurement' } }, rows: { 'sensor.stopped': rows }, statsUntil: { 'sensor.stopped': 72 } }, clock: new Date(NOW).toISOString(), timezone: 'UTC' });
        await t.wait(3000);
        await t.E(`(()=>{ const I = el.instance, m = I.showMessage.bind(I); window.__said = null; I.showMessage = (s, ...a) => { __said = s; m(s, ...a); }; })()`);
        const fine = () => t.E(`el.instance.exportAvailability(['sensor.stopped']).periods['5minute']`);
        // (12 hours, begun `ago` hours before now)
        const at = async ago => { await t.E(`el.instance.setTimeRangeFromString('12h', true)`); await t.E(`el.instance.moveTimeWindow(${NOW} - ${ago} * 3600e3)`); await t.wait(1500); };
        const exported = async () => { await t.E('captureSave()'); await t.E(`(__said = null, el.instance.exportStatistics('5minute', ${SHOWN}, { clientX: 100, clientY: 100 }))`);
            for( let i = 0; i < 40 && !( await t.E('!!( __saved || __said )') ); i++ ) await t.wait(100);
            return t.E(`({ file: !!__saved, said: __said, spinner: !!document.querySelector('body > div > svg circle[stroke-opacity]') })`); };
        await at(48);
        await t.step('an export failed (Home Assistant busy, restarting): a message says so, no file, the line still offered', async () => {
            await t.E(`(el.instance.cache.layers['5minute'].delete('sensor.stopped'), MOCK.fail = ['recorder/statistics_during_period'], 0)`);
            const r = await exported(), after = await fine(); await t.E('(MOCK.fail = [], 0)');
            return !r.file && r.said === 'Export failed, try again' && !r.spinner && after === 1 ? true : JSON.stringify({ r, after });
        });
        await t.step('an export come empty: a message says so, no file; Home Assistant never having given any: a doubt, still offered', async () => {
            await t.E(`el.instance.cache.layers['5minute'].delete('sensor.stopped')`);
            const r = await exported(), after = await fine();
            return !r.file && r.said === 'No data for this period' && !r.spinner && after === 1 ? true : JSON.stringify({ r, after });
        });
        await t.step('the days before given, that time answered for good, with nothing: greyed, certain', async () => {
            await t.E(`el.instance._askSpan('5minute', 'sensor.stopped', ${NOW} - 144 * 3600e3, ${NOW} - 30 * 3600e3).then(() => 0)`); await t.wait(500);
            const r = await fine();
            return r === 0 ? true : String(r);
        });
        await t.step('the last 12 hours, asked with nothing too: what comes may still come — offered', async () => {
            await at(12); await exported();
            const r = await fine();
            return r === 1 ? true : String(r);
        });
        done(await t.close());
    }

    t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.former' }, { entity: 'sensor.never' }] }] }),
        { mock: { states: { 'sensor.former': { state: 5, unit: 'W' }, 'sensor.never': { state: 6, unit: 'W' } }, series: true, statsUntil: { 'sensor.former': 48 } } });
    await t.wait(3000);
    await t.step('an entity without a state class any more, Home Assistant keeping its former statistics: offered and exported; one that never had any: not counted; Home Assistant\'s list asked once', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, n = id => I.exportAvailability([id]).periods.hour, rows = await I.exportRows('hour', ['sensor.former']);
            return { former: n('sensor.former'), never: n('sensor.never'), rows: rows['sensor.former']?.length ?? 0, asked: __ws.filter(w => w.type === 'recorder/list_statistic_ids').length }; })()`);
        return r.former === 1 && r.never === 0 && r.rows > 100 && r.asked === 1 ? true : JSON.stringify(r);
    });
    done(await t.close());

    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyStep: 60 } });
    await t.wait(3000);
    await t.step('statistics.enabled: false: no statistics asked nor drawn; Export ▸ Statistics ▸ there, each period offered, its file saved — the curve still from the history', async () => {
        const n0 = await t.E(`__ws.filter(w => w.type === 'recorder/statistics_during_period').length`), menu = await exportLines(false), periods = await exportLines(true);
        const files = [];
        for( const p of ['5minute', 'hour'] ) {
            await t.E('captureSave()'); await t.E(`el.instance.exportStatistics('${p}', ${SHOWN})`);
            for( let i = 0; i < 30 && !(await t.E('__saved')); i++ ) await t.wait(100);
            files.push(await t.E(`__saved?.text.split('\\n').filter(l => /^\\d{4}-/.test(l)).length ?? 0`));
        }
        await t.E('el.instance.generateGraphDataFromCache()');
        const drawn = await t.E(`graphAt(0).chart.data.datasets[0].data.filter(p => p.statistics).length`);
        return n0 === 0 && /Statistics \(1\) ▸/.test(menu) && /5 min \(1\)/.test(periods) && /Hour \(1\)/.test(periods) && files[0] > 250 && files[1] >= 22 && drawn === 0 ? true : JSON.stringify({ n0, menu, periods, files, drawn });
    });
    done(await t.close());

    // ── Current values, automatic refresh ──
    t = await openCard(card({ statistics: { enabled: false }, refresh: { automatic: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.step('current value shown in the legend, updated when the state changes', async () => {
        // (Home Assistant pushes its state again and again: the card compares each push with
        // the previous one)
        await t.E('el.hass = mkHass()'); await t.wait(200);
        const l0 = (await t.E('datasets(0)'))[0].label;
        await t.E(`setState('sensor.power', 555)`); await t.wait(600);
        const l1 = (await t.E('datasets(0)'))[0].label;
        return /\(400 W\)/.test(l0) && /\(555 W\)/.test(l1) ? true : `${l0} -> ${l1}`;
    });
    await t.step('automatic refresh: a state change fetches the history again', async () => {
        const n0 = (await wsOf(t, 'history/history_during_period')).length;
        await t.E(`setState('sensor.power', 610)`); await t.wait(3000);
        const n1 = (await wsOf(t, 'history/history_during_period')).length;
        return n1 > n0 ? true : `requests ${n0} -> ${n1}`;
    });
    done(await t.close());

    t = await openCard(card({ statistics: { enabled: false }, refresh: { interval: 1 },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.step('refresh interval: the history is fetched again every interval', async () => {
        const n0 = (await wsOf(t, 'history/history_during_period')).length;
        await t.wait(3500);
        const n1 = (await wsOf(t, 'history/history_during_period')).length;
        return n1 >= n0 + 2 ? true : `requests ${n0} -> ${n1}`;
    });
    done(await t.close());

    // ── Entity selector ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [] }), { mock: { series: true }, height: 1100 });
    const openEntries = () => t.E(`selShown(0)`);
    await t.step('entity selector: typing filters the list', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.type('power'); await t.wait(500);
        const e = await openEntries();
        return e.includes('sensor.power') && e.includes('sensor.power_kw') && !e.includes('sensor.rain') ? true : JSON.stringify(e);
    });
    await t.step('entity selector: ↓ and → on a type, on a device, on its entity (one level each), then a type chosen: the entity added', async () => {
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowRight'); await t.wait(400);
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowRight'); await t.wait(400);
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowRight'); await t.wait(500);
        if( !(await t.E('!!addBox()')) ) return 'display types not open';
        await t.E(`addLine(1).click()`); await t.wait(1200);
        const g = await t.graphs();
        return g.length === 1 && /^l:power/.test(g[0]) && (await t.E(`el.instance.store.has('sensor.power')`)) ? true : g.join(' | ');
    });
    await t.step('entity selector: clicking an entry, then a type, adds it', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type('rain'); await t.wait(400);
        await t.pickEntity(0, 'sensor.rain'); await t.wait(500);
        if( !(await t.E('!!addBox()')) ) return 'display types not open';
        await t.E(`addLine(1).click()`); await t.wait(1200);
        return (await t.E(`el.instance.store.has('sensor.rain')`)) ? true : (await t.graphs()).join(' | ');
    });
    await t.step('entity selector: a pattern adds every match not shown yet', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type('sensor.energy*'); await t.wait(400);
        // (an entry highlighted, Enter: the display types of every match, over the list — Default)
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('Enter'); await t.wait(500);
        await t.E(`addLine('default').click()`); await t.wait(1200);
        const has = await t.E(`['sensor.energy','sensor.energy2'].map(id=>el.instance.store.has(id))`);
        return has.every(x => x) ? ((await t.E('storeProblems()')) || true) : JSON.stringify({ has, g: await t.graphs() });
    });
    done(await t.close());

    // ── The search, with an entity_id that isn't a valid CSS identifier (a part starting with a digit) ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, extraStates: {
        'binary_sensor.434110536434007616_bsh_common_setting_childlock': { entity_id: 'binary_sensor.434110536434007616_bsh_common_setting_childlock', state: 'off',
            attributes: { friendly_name: 'Lave-vaisselle Sécurité enfants' }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() } } } });
    await t.wait(800);
    await t.step('entity selector: typing filters the list, whatever the entity_ids listed', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.type('power'); await t.wait(500);
        const e = await openEntries(), errors = t.errors.filter(m => /selector/.test(m));
        return e.includes('sensor.power') && !e.includes('sensor.rain') && !errors.length ? true : JSON.stringify({ e, errors });
    });
    done(await t.close());

    // ── recordedEntitiesOnly: only the entities recorded in the last hour are listed ──
    t = await openCard(card({ statistics: { enabled: false }, recordedEntitiesOnly: true, graphs: [] }), { mock: { series: true } });
    await t.wait(800);
    await t.step('recorded entities only: the last hour asked with its time zone, the entities found listed', async () => {
        const r = await t.E(`(()=>{ const q=__ws.find(w=>w.type==='history/history_during_period' && !w.end);
            return { start: q?.start ?? null, ago: q ? Date.now() - Date.parse(q.start) : null, listed: selAll(0).length }; })()`);
        // (an hour ago, give or take the time the card took to start)
        return /([+-]\d\d:\d\d|Z)$/.test(r.start ?? '') && r.ago > 3500e3 && r.ago < 3700e3 && r.listed > 0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The cursor line (cursor.mode, cursor.types), the min/max band (showMinMax) ──
    const cursorCard = mode => card({ statistics: { enabled: false }, cursor: { mode, types: ['line'] }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', showMinMax: 'history' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] } ] });
    // Over graph 0's curves: which graphs draw the cursor line
    const cursorDrawn = async () => { const c = await t.E('graphPtAt(0, 0.5)'); await t.page.mouse.move(c.x, c.y); await t.page.mouse.move(c.x + 5, c.y); await t.wait(300);
        return t.E(`el.instance.graphsInDisplayOrder().map(g=>g.chart._hecCursorLine?.draw?1:0).join('')`); };
    t = await openCard(cursorCard('auto'), { height: 1200, mock: { series: true } }); await t.wait(800);
    await t.step('cursor auto: the line drawn on the graph under the pointer only', async () => {
        const d = await cursorDrawn(); return d === '100' ? true : d;
    });
    done(await t.close());
    t = await openCard(cursorCard('all'), { height: 1200, mock: { series: true } }); await t.wait(800);
    await t.step('cursor all: the line drawn on every graph of the card at once', async () => {
        const d = await cursorDrawn(); return d === '111' ? true : d;
    });
    done(await t.close());
    t = await openCard(cursorCard('hide'), { height: 1200, mock: { series: true } }); await t.wait(800);
    await t.step('cursor hide: no line', async () => {
        const d = await cursorDrawn(); return d === '000' ? true : d;
    });
    done(await t.close());

    // ── The cursor line at the same time, the graph's own (as its alignment), the tooltips across graphs ──
    // (each graph's line: its time, the pixel it draws it at; its tooltip open)
    const cursorState = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>{ const c=g.chart, l=c._hecCursorLine, s=c.scales['x-axis-0'];
        return { draw: !!l?.draw, t: l?.t ?? null, x: l?.draw ? Math.round(s.getPixelForOffset(l.t)) : null, left: Math.round(c.chartArea.left), tip: (c.tooltip?._active?.length ?? 0) > 0 }; })`);
    t = await openCard(card({ statistics: { enabled: false }, alignment: 'left', cursor: { mode: 'all', types: ['all'] }, graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] } ] }), { height: 1200, mock: { series: true } }); await t.wait(800);
    await t.step('cursor all, plot areas of different sizes (a right Y axis on one, none on the others — alignment left): the line at the same time on every graph, at each one\'s own pixel for it', async () => {
        await cursorDrawn(); const r = await cursorState();
        const _right = await t.E(`el.instance.graphsInDisplayOrder().map(g=>Math.round(g.chart.chartArea.right))`);
        return r.every(x => x.draw && x.t === r[0].t) && _right[0] !== _right[1] && r.some(x => x.x !== r[0].x || x.left !== r[0].left) ? true : JSON.stringify({ r, _right });
    });
    done(await t.close());
    t = await openCard(card({ statistics: { enabled: false }, graphs: [
        { type: 'line', cursor: { mode: 'all', types: ['all'] }, entities: [{ entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a', cursor: { mode: 'all' } }] } ] }), { height: 1200, mock: { series: true } }); await t.wait(800);
    await t.step('cursor.mode on a graph and on an entity (as its alignment): all on the first graph and on the timeline\'s entity — the line on both, not on the other (auto, the card\'s default: a line graph, not listed in cursor.types)', async () => {
        const d = await cursorDrawn(); return d === '101' ? true : d;
    });
    done(await t.close());
    t = await openCard(card({ statistics: { enabled: false }, cursor: { mode: 'all', types: ['all'] }, graphs: [
        { type: 'line', tooltip: { mode: 'all' }, entities: [{ entity: 'sensor.power' }] },
        { type: 'line', tooltip: { mode: 'all' }, entities: [{ entity: 'sensor.tank' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] } ] }), { height: 1200, mock: { series: true } }); await t.wait(800);
    await t.step('tooltip.mode all, with cursor.mode all: the pointer over the first graph, the second one\'s tooltip open at that time too — not the timeline\'s (tooltip.mode auto); the pointer gone, closed', async () => {
        await cursorDrawn(); const r = await cursorState();
        await t.page.mouse.move(2, 2); await t.wait(400); const after = await cursorState();
        return r.every(x => x.draw) && r[1].tip && !r[2].tip && !after.some(x => x.draw) && !after[1].tip ? true : JSON.stringify({ r, after });
    });
    done(await t.close());

    // ── A legend too narrow for its labels: shortened, the value kept ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [
        { entity: 'sensor.power', name: 'Ecowitt Vitesse du vent (Filtered)' }, { entity: 'sensor.power2', name: 'Météo-France Villeveyrac Vitesse du vent' }] }] }),
        // (their values fixed — 400 and 300 —, whatever the time: the states given again later
        // (mkHass) the same, never a series' next step)
        { mock: { series: true, language: 'fr', rows: { 'sensor.power': [[7200, '400']], 'sensor.power2': [[7200, '300']] } } });
    const legendAt = async w => {
        await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1500);
        return t.E(`(()=>{ const c=graphAt(0).chart, L=c.legend;
            return { texts: L.legendItems.map(legendText), within: L.legendHitBoxes.every(b=>b.left>=0 && b.left+b.width<=c.width+1) }; })()`);
    };
    await t.step('a legend too narrow: every name at the same step (the device abbreviated for both), then cut before the value — the lines below the first on the whole width; full width: as it is', async () => {
        const wide = await legendAt(1000), mid = await legendAt(260), narrow = await legendAt(168);
        await legendAt(1000);
        return wide.texts[0] === 'Ecowitt Vitesse du vent (Filtered) (400 W)' && wide.texts[1] === 'Météo-France Villeveyrac Vitesse du vent (300 W)'
            && mid.texts[0] === 'E Vitesse du vent (Filtered) (400 W)' && mid.texts[1] === 'M-F V… Vitesse du vent (300 W)'
            && narrow.texts.every((x, i) => x.endsWith(i ? '(300 W)' : '(400 W)') && x !== wide.texts[i]) && narrow.texts.some(x => /…/.test(x)) && narrow.within ? true : JSON.stringify({ wide, mid, narrow });
    });
    await t.step('a qualifier many entities of Home Assistant carry ((Filtered), 3 of them): its initials first, (F); the other curve at the same step', async () => {
        await t.E(`(()=>{ for( const [k, n] of ['Température', 'Humidité', 'Pression'].entries() ) { const id='sensor.f_'+k;
            STATES[id]={ entity_id:id, state:'1', last_changed:lc, last_updated:lc, attributes:{ friendly_name:'Ecowitt '+n+' (Filtered)', unit_of_measurement:'x' } }; }
            el.hass=mkHass(); })()`);
        const mid = await legendAt(260);
        await legendAt(1000);
        return mid.texts[0] === 'Ecowitt Vitesse du vent (F) (400 W)' && mid.texts[1] === 'Météo-France Villeveyrac Vitesse du vent (300 W)'
            || mid.texts[0] === 'E Vitesse du vent (F) (400 W)' && mid.texts[1] === 'M-F V… Vitesse du vent (300 W)' ? true : JSON.stringify(mid);
    });
    done(await t.close());

    // ── Bars by week: from Monday, each the sum of its week ──
    t = await openCard(card({ statistics: { enabled: false }, defaultTimeRange: '30d', graphs: [{ type: 'bar', interval: 'weekly', entities: [{ entity: 'sensor.energy' }] }] }),
        { mock: { series: true } });
    await t.step('interval: weekly — its button on Week, a bar each week, from Monday; its menu (a click on the button, as the range\'s): Week marked, the intervals listed; Day picked: a bar each day, the button on Day, saved', async () => {
        const bars = () => t.E(`(()=>{ const g=el.instance.graphs[0], x=g.chart.data.datasets[0].data.map(p=>+p.x);
            return { label: el.querySelector('#bd-'+g.id+' span').textContent, step: (x[1]-x[0])/864e5,
                     monday: x.every(v=>{ const m=window.HXLocal_moment(v-(x[1]-x[0])/2); return m.isoWeekday()===1 && m.hours()===0 && m.minutes()===0; }), n: x.length,
                     saved: el.instance.pconfig.entities.find(e=>e.entity==='sensor.energy')?.interval }; })()`);
        const week = await bars();
        const bd = await t.E(`(()=>{ const r=el.querySelector('#bd-'+el.instance.graphs[0].id).getBoundingClientRect(); return { x: r.left+r.width/2, y: r.top+r.height/2 }; })()`);
        await t.page.mouse.click(bd.x, bd.y); await t.wait(500);
        const menu = await t.E(`(()=>{ const m=el.instance._this.querySelector('#eb_0'); return { shown: m.style.display !== 'none', lines: [...m.querySelectorAll('a')].map(a => a.textContent + (a.dataset.marked ? '*' : '')).join('|') }; })()`);
        await t.E(`el.instance._this.querySelector('#eb_0_2').click()`); await t.wait(1500);
        const day = await bars();
        return menu.shown && menu.lines === '10 min|30 min|Hour|Day|Week*|Month|Raw' && week.label === 'Week' && week.step === 7 && week.monday && week.n >= 4 && day.label === 'Day' && day.step === 1 && day.saved === 2
            ? true : JSON.stringify({ week, menu, day });
    });
    done(await t.close());

    // ── Bars by 30 minutes (#360): each the sum of its half hour, from the hour or the half hour ──
    t = await openCard(card({ statistics: { enabled: false }, defaultTimeRange: '6h', graphs: [{ type: 'bar', interval: '30m', entities: [{ entity: 'sensor.energy' }] }] }),
        { mock: { series: true } });
    await t.step('interval: 30m — its button on 30 min, a bar each half hour, starting on the hour or the half hour; saved as its own code', async () => {
        const r = await t.E(`(()=>{ const g=el.instance.graphs[0], x=g.chart.data.datasets[0].data.map(p=>+p.x);
            return { label: el.querySelector('#bd-'+g.id+' span').textContent, step: (x[1]-x[0])/6e4,
                     aligned: x.every(v=>{ const m=window.HXLocal_moment(v-(x[1]-x[0])/2); return m.minutes()%30===0 && m.seconds()===0; }), n: x.length,
                     saved: el.instance.pconfig.entities.find(e=>e.entity==='sensor.energy')?.interval ?? g.interval }; })()`);
        return r.label === '30 min' && r.step === 30 && r.aligned && r.n >= 12 && r.saved === 6 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A bar graph's legend clear of its interval selector ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'bar', entities: [{ entity: 'sensor.energy', name: 'Énergie consommée maison' }] }] }),
        { mock: { series: true, language: 'fr' } });
    await t.step('a bar graph: its legend labels never under its interval selector — 1000, 374 and 230 px', async () => {
        const r = [];
        for( const w of [1000, 374, 230] ) {
            await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1500);
            r.push(await t.E(`(()=>{ const g=el.instance.graphs[0], c=g.chart, cr=c.canvas.getBoundingClientRect(), bd=el.querySelector('#bd-'+g.id).getBoundingClientRect();
                return c.legend.legendHitBoxes.some(h => cr.left+h.left+h.width > bd.left && cr.left+h.left < bd.right && cr.top+h.top < bd.bottom && cr.top+h.top+h.height > bd.top) ? '${w}: under' : ''; })()`));
        }
        return r.every(x => x === '') ? true : JSON.stringify(r);
    });
    await t.step('the interval selector in the top row: on the right (before the ×, if any) when the first label fits beside it (1000 px); else centred between the handle and the right, the legend starting below it (340 px)', async () => {
        const r = {};
        for( const w of [1000, 340] ) {
            await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1500);
            r[w] = await t.E(`(()=>{ const g=el.instance.graphs[0], c=g.chart, cr=c.canvas.getBoundingClientRect(), bd=el.querySelector('#bd-'+g.id).getBoundingClientRect();
                const cb=c._hecCloseButtonRect(), lh=c._hecLockAndHandleRect(), h=c.legend.legendHitBoxes[0], R=cb?cb.x-8:c.width-4;
                return { reserved: !!c._hecTopRowReserved, right: Math.round(cr.left+R-bd.right), mid: Math.round((bd.left+bd.right)/2-(cr.left+((lh?lh.x+lh.width:0)+R)/2)),
                         top: Math.round((bd.top+bd.bottom)/2-(cr.top+13.5)), below: cr.top+h.top >= bd.bottom-1 }; })()`);
        }
        const wide = r[1000], narrow = r[340];
        const ok = !wide.reserved && Math.abs(wide.right) <= 1 && Math.abs(wide.top) <= 1 && narrow.reserved && Math.abs(narrow.mid) <= 1 && Math.abs(narrow.top) <= 1 && narrow.below;
        return ok ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A narrow card (under 300 px): the toolbar on lines of its own, the Y labels inside ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] },
        { type: 'line', yLabels: 'outside', entities: [{ entity: 'sensor.rain' }] }] }), { mock: { series: true, language: 'fr' } });
    const narrowAt = async w => {
        await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1500);
        return t.E(`(()=>{ const card=el.querySelector('#maincard').getBoundingClientRect();
            const els=[...el.querySelectorAll('#tb_0 button, #tb_0 select, #tb_0 input')].filter(b=>b.offsetParent);
            const out=els.filter(b=>{ const r=b.getBoundingClientRect(); return r.left<card.left-1||r.right>card.right+1; }).map(b=>b.id);
            const rows=new Set(els.filter(b=>!['b7_0','bo_0','bd_0'].includes(b.id)).map(b=>Math.round(b.getBoundingClientRect().top/10))).size;
            const c=graphAt(0).chart, A=c.chartArea, s0=c.scales['y-axis-0'];
            return { out, rows, inside: c.options.scales.yAxes[0].ticks.mirror, outsideKept: !graphAt(1).chart.options.scales.yAxes[0].ticks.mirror,
                     plotLeft: Math.round(A.left), boxes: (s0._hecDeferredLabels||[]).length, boxColor: c.options.scales.yAxes[0].ticks.hecBackdrop ? c.constructor.hecUi.background(c.canvas, c.constructor.hecUi.BOX_OPACITY) : null,
                     fonts: [c.options.scales.yAxes[0].ticks.minor.fontSize, graphAt(1).chart.options.scales.yAxes[0].ticks.minor.fontSize, c.options.scales.xAxes[0].ticks.minor.fontSize, c.options.legend.labels.fontSize].join() }; })()`);
    };
    await t.step('a narrow card (168 px): the date, the range and the search each on a line, nothing out of the card; the Y labels inside, each in a box of the card\'s background, 80 % opaque, at mini-graph-card\'s size (yLabels: outside kept), the text a little smaller; wide again: as before', async () => {
        const wide = await narrowAt(1000), narrow = await narrowAt(168), back = await narrowAt(1000);
        return !wide.inside && wide.rows === 1 && !wide.boxes && !narrow.out.length && narrow.rows === 2 && narrow.inside && narrow.outsideKept && narrow.plotLeft < 30
            && narrow.boxes > 1 && /^rgba\(.*,0\.8\)$/.test(narrow.boxColor) && !back.inside && back.rows === 1 && !back.boxes
            && wide.fonts === '12,12,12,12' && narrow.fonts === '10.5,11,11,11' && back.fonts === wide.fonts ? true : JSON.stringify({ wide, narrow, back });
    });
    done(await t.close());

    // ── The controls at a graph's top left (handle, padlock, chain icon): never any room of their own ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'binary_sensor.a', type: 'timeline' }] },
        { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }), { mock: { series: true } });
    const controlsAt = async w => {
        await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1500);
        return t.E(`(()=>{ const c=i=>graphAt(i).chart, bd=i=>c(i)._hecControlsBackdropEl, shown=e=>!!e&&e.style.display!=='none';
            const lm=c(1)._hecLinkMarkerRect();
            return { boxes: [0,1,2].map(i=>shown(bd(i))).join(), boxColor: shown(bd(0)) ? getComputedStyle(bd(0)).backgroundColor : null,
                     chainColor: getComputedStyle(c(1)._hecLinkMarkerEl).backgroundColor, chainLeft: lm && lm.x, zone: c(1)._hecLockAndHandleWidth(), box: (b => b && b.x + b.width)(c(1)._hecLockAndHandleRect()),
                     firstLabel: Math.round(c(0).legend.legendHitBoxes[0].left), firstTop: Math.round(c(0).legend.legendHitBoxes[0].top),
                     timelineTop: Math.round(c(1).chartArea.top), legendH: Math.round(c(0).legend.height), legendLeft: c(0).legend.leftMargin, boxRight: (b => b.x + b.width)(c(0)._hecLockAndHandleRect()),
                     unit: c(0).options.scales.yAxes[0].scaleLabel.display, yColumn: Math.round(c(0).chartArea.left), margin: el.instance.edgeRoom() }; })()`);
    };
    await t.step('the chain icon takes no room: hidden or shown, nothing moves; it stays right of the handle and the padlock\'s box, far enough for their sensitive zones never to meet', async () => {
        const tops = () => t.E(`[0,1,2].map(i=>Math.round(graphAt(i).canvas.getBoundingClientRect().top)+'/'+Math.round(graphAt(i).chart.chartArea.top)).join()`);
        const shown = await tops(), r = await controlsAt(1000);
        await t.E('(()=>{ const c=graphAt(1).chart; c.options.linkMarkerVisible=false; c.update(); })()'); await t.wait(300);
        const hidden = await tops();
        await t.E('(()=>{ const c=graphAt(1).chart; c.options.linkMarkerVisible=true; c.update(); })()'); await t.wait(300);
        const gap = await t.E(`(C => Math.max(C.hecGestures('mouse').slop, C.hecGestures('touch').slop))(graphAt(0).chart.constructor)`);
        return shown === hidden && r.chainLeft >= r.box + gap ? true : JSON.stringify({ shown, hidden, gap, r });
    });
    await t.step('a narrow card: the handle, the padlock and the chain icon in boxes as opaque as the Y labels\', over the legend or the rows, which keep no room for them; wider: half see-through boxes, beside the legend\'s first line, the room they need, the Y axis\' unit and labels kept, a timeline\'s first row at its top, the handle over it; wide again: as before', async () => {
        const wide = await controlsAt(1000), narrow = await controlsAt(168), back = await controlsAt(1000);
        return wide.boxes === 'true,true,true' && wide.chainColor === wide.boxColor && wide.boxColor !== narrow.boxColor && wide.legendLeft + wide.margin === wide.boxRight + 4 && wide.timelineTop < 10 && wide.unit && wide.yColumn > 40
            && narrow.boxes === 'true,true,true' && /^rgba\(.*, 0\.8\)$/.test(narrow.boxColor) && narrow.chainColor === narrow.boxColor
            && narrow.legendLeft === 4 && narrow.firstLabel < wide.firstLabel && narrow.firstTop < 12 && narrow.timelineTop < 10 && !narrow.unit
            && JSON.stringify(back) === JSON.stringify(wide) ? true : JSON.stringify({ wide, narrow, back });
    });
    await t.step('a narrow card: on the box (over a label), a gesture is the controls\' (a click on the padlock locks, a long-press opens the graph\'s menu), on the label beside it, the label\'s', async () => {
        await controlsAt(168);
        const locked = () => t.E('!!graphAt(0).chart._hecYAxisLock');
        const graphMenu = () => t.E(`(()=>{ const m=el.querySelector('#et_0'), i=el.querySelector('#et_0_info'); return !m||m.style.display==='none' ? 'closed' : i ? 'entity' : 'graph'; })()`);
        const close = async () => { await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(400); };
        const p = await t.E('lockPt(0)'), l0 = await locked();
        await t.page.mouse.click(p.x, p.y); await t.wait(800); const l1 = await locked();
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        await t.longPress(p); const onBox = await graphMenu(); await close();
        const lb = await t.E(`(()=>{ const c=graphAt(0).chart, b=c.legend.legendHitBoxes[0], r=c.canvas.getBoundingClientRect(); return { x: r.left+b.left+b.width-6, y: r.top+b.top+b.height/2 }; })()`);
        await t.longPress(lb); const onLabel = await graphMenu(); await close();
        return !l0 && l1 && onBox === 'graph' && onLabel === 'entity' ? true : JSON.stringify({ l0, l1, onBox, onLabel });
    });
    await t.step('the handle and the padlock are a floating icon: where they are drawn, over the plot area too (no legend), a click on the padlock locks; in an oblong box, the padlock alone in a round one as the chain icon\'s; not drawn, the corner is what is under it', async () => {
        await controlsAt(1000);
        const set = o => t.E(`(()=>{ const c=graphAt(0).chart; Object.assign(c.options, ${JSON.stringify(o)}); c.update(); })()`);
        await t.E('(()=>{ const c=graphAt(0).chart; c.options.legend.display=false; c.update(); })()'); await t.wait(300);
        const top = await t.E('Math.round(graphAt(0).chart.chartArea.top)');
        const p = await t.E('lockPt(0)'), l0 = await t.E('!!graphAt(0).chart._hecYAxisLock');
        await t.page.mouse.click(p.x, p.y); await t.wait(800); const l1 = await t.E('!!graphAt(0).chart._hecYAxisLock');
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        await t.E('(()=>{ const c=graphAt(0).chart; c.options.legend.display=true; c.update(); })()'); await t.wait(300);
        const box = () => t.E(`(()=>{ const s=getComputedStyle(graphAt(0).chart._hecControlsBackdropEl); return s.width+' '+s.height+' '+s.borderRadius; })()`);
        const chain = await t.E(`(()=>{ const s=getComputedStyle(graphAt(1).chart._hecLinkMarkerEl); return s.width+' '+s.height; })()`);
        const both = await box();
        await set({ moveHandleVisible: false }); await t.wait(300); const lockOnly = await box();
        await t.E('(()=>{ const c=graphAt(0).chart; c._hecLockIconShown=()=>false; c.update(); })()'); await t.wait(300);
        const none = await t.E('graphAt(0).chart._hecTopTargetAt(20, 14)');
        await t.E('delete graphAt(0).chart._hecLockIconShown'); await set({ moveHandleVisible: true }); await t.wait(300);
        return top < 28 && !l0 && l1 && none !== 'lockAndHandle' && lockOnly === '19px 21px 10.5px' && chain === '19px 21px' && both === '33px 21px 10.5px'
            ? true : JSON.stringify({ top, l0, l1, none, both, lockOnly, chain });
    });
    await t.step('the padlock open and green while the Y axis follows the curves, closed and red once locked (the theme\'s colors); the handle in the text\'s color, not faded', async () => {
        const look = () => t.E(`(()=>{ const c=graphAt(0).chart, p=c._hecLockIconEl.querySelector('path'), h=c._hecMoveHandleIconEl;
            return { locked: !!c._hecYAxisLock, d: p.getAttribute('d').slice(0, 12), fill: p.getAttribute('fill'), opacity: getComputedStyle(c._hecLockIconEl).opacity,
                     handle: getComputedStyle(h).opacity + ' ' + h.querySelector('svg').getAttribute('fill') }; })()`);
        const p = await t.E('lockPt(0)'), first = await look();
        await t.page.mouse.click(p.x, p.y); await t.wait(800); const second = await look();
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        const [open, closed] = first.locked ? [second, first] : [first, second];
        const ok = !open.locked && closed.locked && /success-color/.test(open.fill) && /error-color/.test(closed.fill) && open.d !== closed.d && open.opacity === '1' && closed.opacity === '1'
            && open.handle === '1 var(--primary-text-color)';
        return ok ? true : JSON.stringify({ open, closed });
    });
    await t.step('a legend label\'s dot filled as its curve: with showMinMax, its band\'s color (30 %); with fill: fade, the fill color it kept; with fill, its fill; else empty', async () => {
        const r = await t.E(`(()=>{ const C=graphAt(0).chart.constructor, f=(d,fill)=>C.hecLegendFill(d, 'rgb(10,20,30)', fill);
            return [f({ showMinMax: true }, 'rgba(0,0,0,0)'), f({ hecFillFade: true, hecFillColor: 'rgba(10, 20, 30, 0.15)' }, {}), f({}, 'rgba(1,2,3,0.15)'), f({}, 'rgba(0,0,0,0)')].join(' | '); })()`);
        return r === 'rgba(10, 20, 30, 0.3) | rgba(10, 20, 30, 0.15) | rgba(1,2,3,0.15) | rgba(0,0,0,0)' ? true : r;
    });
    await t.step('a graph added from the card: its close button a floating icon at the top right, mirroring the handle\'s box — beside the legend\'s first line on a wide card, over it on a narrow one; none on a YAML graph; a click on it arms it (its × red in a red circle as wide as the handle\'s dots\' diagonal, 1 s), a second one meanwhile removes the graph', async () => {
        await controlsAt(1000);
        await t.E(`el.instance.addCurves(['sensor.wind_rad'], 'default')`); await t.wait(1500);
        const look = () => t.E(`(()=>{ const g=el.instance.graphsInDisplayOrder(), c=g[g.length-1].chart, e=c._hecCloseButtonEl, s=e&&getComputedStyle(e), r=c._hecCloseButtonRect(), cr=c.canvas.getBoundingClientRect(), er=e.getBoundingClientRect();
            return { yaml: g.slice(0,-1).map(x=>!!x.chart._hecCloseButtonRect()||!!(x.chart._hecCloseButtonEl&&x.chart._hecCloseButtonEl.style.display!=='none')).join(), text: e.querySelector('svg path') ? '×' : e.textContent, symbol: (r => r.width+'x'+r.height)(e.querySelector('svg').getBoundingClientRect()), box: s.width+' '+s.height+' '+s.borderRadius,
                     right: Math.round(cr.right-er.right), edge: c.options.layout.padding.right, start: c.legend.left, top: Math.round(er.top-cr.top), margin: c.legend.rightMargin, zone: c._hecTopTargetAt(r.x+12, r.y+12), old: !!el.querySelector('[id^="bc-"]') }; })()`);
        const wide = await look();
        await controlsAt(168); const narrow = await look(); await controlsAt(1000);
        const p = await t.E(`(()=>{ const g=el.instance.graphsInDisplayOrder(), c=g[g.length-1].chart, r=c._hecCloseButtonRect(), b=c.canvas.getBoundingClientRect(); return { x: b.left+r.x+12, y: b.top+r.y+12 }; })()`);
        const n0 = await t.E('el.instance.graphs.length');
        // (armed: the × in a circle, red; the graph still there)
        const armed = () => t.E(`(()=>{ const g=el.instance.graphsInDisplayOrder(), e=g[g.length-1].chart._hecCloseButtonEl; const h=g[g.length-1].chart._hecMoveHandleIconEl.querySelector('svg'), d=Math.hypot(+h.getAttribute('width'), +h.getAttribute('height'));
            return !!e.querySelector('svg circle') && /error-color/.test(e.querySelector('svg path').closest('[stroke]').getAttribute('stroke')) && Math.abs(e.querySelector('svg').getBoundingClientRect().width - d) < 0.1; })()`);
        await t.page.mouse.click(p.x, p.y); await t.wait(200);
        const once = { n: await t.E('el.instance.graphs.length'), armed: await armed() };
        await t.wait(1200);
        const later = { n: await t.E('el.instance.graphs.length'), armed: await armed() };
        await t.page.mouse.click(p.x, p.y); await t.wait(800); await t.page.mouse.click(p.x, p.y); await t.wait(1200);
        const n1 = await t.E('el.instance.graphs.length'), stored = await t.E(`el.instance.store.has('sensor.wind_rad')`);
        return wide.yaml === 'false,false,false' && wide.text === '×' && wide.box === '19px 21px 10.5px' && wide.symbol === '10x10' && wide.right === Math.round(wide.edge - 4.5) && wide.top === 3 && Math.abs(wide.margin - ( 19 + wide.edge - 4.5 - wide.start + 4 )) < 0.6 && wide.zone === 'closeButton' && !wide.old
            && narrow.margin === 4 && narrow.zone === 'closeButton' && once.n === n0 && once.armed && later.n === n0 && !later.armed && n1 === n0 - 1 && !stored ? true : JSON.stringify({ wide, narrow, n0, once, later, n1, stored });
    });
    await t.step('the legend\'s first line never left empty: its first label, value included, too wide beside the controls — a shorter form there', async () => {
        await t.E(`el.instance.addCurves(['sensor.power2'], 'default')`); await t.wait(1500);
        const lines = [];
        for( let w = 260; w <= 520; w += 20 ) {
            await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(500);
            lines.push(await t.E(`el.instance.graphsInDisplayOrder().map(g=>{ const l=g.chart.legend, b=l.legendHitBoxes[0]; return b ? Math.round(b.top - l.top) : 0; }).join()`));
        }
        await controlsAt(1000);
        return lines.every(l => l.split(',').every(v => +v < 14)) ? true : JSON.stringify(lines);
    });
    done(await t.close());

    // ── The floating icons: under what covers the graph when scrolled there; over the legend's
    // labels when its first label doesn't fit beside them ──
    t = await openCard(card({ uiLayout: { sticky: 'top' }, statistics: { enabled: false }, graphs: [
            { type: 'line', entities: [{ entity: 'sensor.power', name: 'Mesure Thermostat Bureau Ma Lin (Filtered)' }] },
            { type: 'line', entities: [{ entity: 'sensor.power2', name: 'Consigne Thermostat Mezzanine' }] }] }),
        { mock: { series: true }, scrollRoom: 3000, height: 700, init: "document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('--header-height','0px'));" });
    await t.step('the floating icons scrolled under the sticky toolbar: hidden by it, as the graph is (never over the page\'s header)', async () => {
        await t.E(`el.instance.addCurves(['sensor.wind_rad'], 'default')`); await t.wait(1500);
        const last = 'el.instance.graphsInDisplayOrder().slice(-1)[0]';
        const top = await t.E(`${last}.canvas.getBoundingClientRect().top`);
        await t.E(`window.scrollBy(0, ${top} - 10)`); await t.wait(500);
        const r = await t.E(`(()=>{ const c=${last}.chart, tb=el.querySelector('div[style*="position:sticky"]'), b=c._hecCloseButtonEl.getBoundingClientRect();
            const hit=document.elementFromPoint(b.left+b.width/2, b.top+b.height/2), t2=tb.getBoundingClientRect();
            return { under: b.top < t2.bottom, hidden: !!hit && tb.contains(hit) }; })()`);
        await t.E('window.scrollTo(0, 0)'); await t.wait(300);
        return r.under && r.hidden ? true : JSON.stringify(r);
    });
    await t.step('the sticky toolbar scrolled: held under Home Assistant\'s header — its height (--header-height) and, the page under the phone\'s status bar (the companion app), the room above it (--safe-area-inset-top): 0 + 0, 40 + 0, 40 + 24 px', async () => {
        const r = [];
        for( const [h, s] of [[0, 0], [40, 0], [40, 24]] ) {
            await t.E(`(()=>{ const d=document.documentElement.style; d.setProperty('--header-height','${h}px'); d.setProperty('--safe-area-inset-top','${s}px'); window.scrollTo(0, 0); })()`); await t.wait(200);
            await t.E('window.scrollBy(0, 600)'); await t.wait(300);
            r.push(await t.E(`Math.round(el.querySelector('div[data-sticky="top"]').getBoundingClientRect().top)`));
        }
        await t.E(`(()=>{ const d=document.documentElement.style; d.setProperty('--header-height','0px'); d.removeProperty('--safe-area-inset-top'); window.scrollTo(0, 0); })()`); await t.wait(300);
        return r.join() === '0,40,64' ? true : r.join();
    });
    await t.step('a first label too wide beside the handle and the close button: no room kept for them, the icons over the labels in opaque boxes — the label on the first line; wide enough: room kept beside it, half see-through boxes', async () => {
        const at = async w => { await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1200);
            return t.E(`(()=>{ const c=graphAt(0).chart, L=c.legend, b=L.legendHitBoxes[0];
                return { line: Math.round(b.top - L.top), margins: L.leftMargin+'/'+L.rightMargin, boxRight: (r => r.x + r.width)(c._hecLockAndHandleRect()) - el.instance.edgeRoom(), box: getComputedStyle(c._hecControlsBackdropEl).backgroundColor }; })()`); };
        const narrowish = await at(330), wide = await at(1000);
        return narrowish.line < 14 && narrowish.margins === '4/4' && /rgba\(.*, 0\.8\)$/.test(narrowish.box) && wide.line < 14 && wide.margins === (wide.boxRight + 4) + '/4' && wide.box !== narrowish.box
            ? true : JSON.stringify({ narrowish, wide });
    });
    done(await t.close());

    // ── The part of the screen shown (Chart.hecUi.shownRect): the viewport less the room the device
    // keeps on its edges (--safe-area-inset-*, the page under a phone's bars); the bottom toolbar held above it ──
    t = await openCard(card({ uiLayout: { toolbar: 'both', selector: 'both', sticky: 'both' }, statistics: { enabled: false }, graphs: [
            { type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }, { type: 'line', entities: [{ entity: 'sensor.tank' }] }] }),
        { mock: { series: true }, scrollRoom: 3000, height: 500, init: "document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('--header-height','0px'));" });
    await t.step('the room a phone keeps on the screen\'s edges (--safe-area-inset-*: 24 px top, 30 px bottom): the part of the screen shown without it; the bottom sticky toolbar held above it, the top one below it — none: the whole screen, the toolbars at its edges', async () => {
        const at = async (top, bottom) => {
            await t.E(`(()=>{ const d=document.documentElement.style; d.setProperty('--safe-area-inset-top','${top}px'); d.setProperty('--safe-area-inset-bottom','${bottom}px'); window.scrollTo(0, 0); })()`); await t.wait(200);
            await t.E('window.scrollBy(0, 150)'); await t.wait(300);
            return t.E(`(()=>{ const s=window.HXLocal_Chart.hecUi.shownRect(), r=k=>el.querySelector('div[data-sticky="'+k+'"]').getBoundingClientRect();
                return [s.top, innerHeight - s.bottom, Math.round(r('top').top), Math.round(innerHeight - r('bottom').bottom)].join(); })()`);
        };
        const r = { with: await at(24, 30), without: await at(0, 0) };
        return r.with === '24,30,24,30' && r.without === '0,0,0,0' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The date: a click opens the calendar, a double-click goes back to real time; the
    // range: a double-click brings the default range back ──
    t = await openCard(card({ defaultTimeRange: '24', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    const win = () => t.E(`[el.instance.startTime, el.instance.endTime, el.instance.activeRange.minutes / 60]`);
    const at = sel => t.E(`(()=>{ const r=el.querySelector('${sel}').getBoundingClientRect(); return { x: r.left+r.width/2, y: r.top+r.height/2 }; })()`);
    await t.step('a click on the date: the browser\'s calendar, once a double-click can\'t follow, the window\'s first day preselected; the day chosen starts the window, the range kept', async () => {
        await t.E(`(()=>{ window.__picker=0; HTMLInputElement.prototype.showPicker = function(){ __picker++; }; })()`);
        const d = await at('#bx_0'); await t.page.mouse.click(d.x, d.y);
        const soon = await t.E('__picker'); await t.wait(900); const later = await t.E('__picker');
        const shown = await t.E(`[el.querySelector('#bx_0').parentNode._pickers.date.value, el.instance.startTime.slice(0, 10)]`);
        // (three days ago: a local date)
        const day = await t.E(`(()=>{ const d=new Date(); d.setDate(d.getDate()-3); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })()`);
        await t.E(`(()=>{ const i=el.querySelector('#bx_0').parentNode._pickers.date; i.value='${day}'; i.dispatchEvent(new Event('change')); })()`); await t.wait(1200);
        const [t0, t1, h] = await win(), live = await t.E('el.instance.isLive()');
        return soon === 0 && later === 1 && shown[0] === shown[1] && t0 === day + 'T00:00:00Z' && h === 24 && !live ? true : JSON.stringify({ soon, later, shown, t0, t1, day, h, live });
    });
    await t.step('the calendar: a day whose window reaches the present — real time, the range kept', async () => {
        const day = await t.E(`(()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })()`);
        await t.E(`(()=>{ const i=el.querySelector('#bx_0').parentNode._pickers.date; i.value='${day}'; i.dispatchEvent(new Event('change')); })()`); await t.wait(1200);
        const [, t1, h] = await win(), live = await t.E('el.instance.isLive()');
        const late = await t.E(`Math.abs(Date.now() - new Date(${JSON.stringify(t1)}).getTime())`);
        return live && late < 3 * 3600e3 && h === 24 ? true : JSON.stringify({ t1, late, h, live });
    });
    await t.step('a double-click on the date: back to real time, the range kept, no calendar', async () => {
        await t.E('el.instance.showDay("2026-01-10")'); await t.wait(1200);
        await t.E('__picker=0');
        const d = await at('#bx_0'); await t.page.mouse.dblclick(d.x, d.y); await t.wait(900);
        const [, t1, h] = await win(), p = await t.E('__picker');
        const late = await t.E(`Math.abs(Date.now() - new Date(${JSON.stringify(t1)}).getTime())`);
        return late < 3 * 3600e3 && h === 24 && p === 0 ? true : JSON.stringify({ t1, late, h, p });
    });
    await t.step('a double-click on the range: the default range back, the zoom mode as it was; in real time, kept there — as every range change: the buttons, the duration menu', async () => {
        const live = async () => { const [, t1] = await win(); return await t.E('el.instance.isLive()') && await t.E(`Math.abs(Date.now() - new Date(${JSON.stringify(t1)}).getTime()) < 120e3`); };
        await t.E('el.instance.today()'); await t.wait(1200);
        await t.E('(()=>{ el.instance.setRange(60 * 6, true); })()'); await t.wait(1200);
        const l6 = await live();
        const z = await at('#by_0'); await t.page.mouse.dblclick(z.x, z.y); await t.wait(1200);
        const [, , h] = await win(), mode = await t.E('!!el.instance.state.zoomMode'), l24 = await live();
        await t.E('el.instance.zoomIn()'); await t.wait(1200); const lInc = await live();
        await t.E('el.instance.zoomOut()'); await t.wait(1200); const lDec = await live();
        // (looking at the history: the window keeps its middle)
        await t.E('el.instance.showDay("2026-01-10")'); await t.wait(1200);
        await t.E('el.instance.zoomOut()'); await t.wait(1200);
        const [h0, h1] = await win();
        return h === 24 && mode === false && l6 && l24 && lInc && lDec && h0 === '2026-01-09T12:00:00Z' && h1 === '2026-01-11T12:00:00Z' ? true : JSON.stringify({ h, mode, l6, l24, lInc, lDec, h0, h1 });
    });
    await t.step('the three magnifiers, 20 px: each twice as large under the mouse, drawn over its neighbours — every box of the toolbar keeping its place and its size; back to its size once left', async () => {
        const size = id => t.E(`(()=>{ const r=el.querySelector('#${id} svg').getBoundingClientRect(); return Math.round(r.width); })()`);
        const box = () => t.E(`JSON.stringify(['dl_0','dr_0','bz_0','b4_0','by_0','b5_0'].map(id=>{ const r=el.querySelector('#'+id).getBoundingClientRect(); return [r.x,r.y,r.width,r.height]; }))`);
        const r = {};
        await t.page.mouse.move(5, 5); await t.wait(400);
        const b0 = await box();
        for( const id of ['bz_0', 'b4_0', 'b5_0'] ) {
            const rest = await size(id);
            const c = await at('#' + id); await t.page.mouse.move(c.x, c.y); await t.wait(400);
            const hover = await size(id), b1 = await box();
            await t.page.mouse.move(5, 5); await t.wait(400);
            r[id] = [rest, hover, await size(id), b1 === b0];
        }
        return Object.values(r).every(([a, b, c, same]) => a === 20 && b === 40 && c === 20 && same) ? true : JSON.stringify(r);
    });
    await t.step('a pen above the screen, a finger while it presses: the magnifier twice as large too, back to its size once left', async () => {
        const size = () => t.E(`Math.round(el.querySelector('#b5_0 svg').getBoundingClientRect().width)`);
        const send = (type, pointerType, buttons = 0) => t.E(`el.querySelector('#b5_0').dispatchEvent(new PointerEvent('${type}', { pointerId: 7, pointerType: '${pointerType}', isPrimary: true, buttons: ${buttons} }))`);
        await t.page.mouse.move(5, 5); await t.wait(300);
        await send('pointerenter', 'pen'); await send('pointermove', 'pen'); await t.wait(400); const pen = await size();
        await send('pointerleave', 'pen'); await t.wait(400); const left = await size();
        await send('pointerenter', 'touch', 1); await send('pointerdown', 'touch', 1); await t.wait(400); const finger = await size();
        await send('pointerup', 'touch'); await send('pointerleave', 'touch'); await t.wait(400); const up = await size();
        return pen === 40 && left === 20 && finger === 40 && up === 20 ? true : JSON.stringify({ pen, left, finger, up });
    });
    await t.step('a pen gone out of hover range over a magnifier (no more moves, no pointerleave): back to its size 0.5 s after its last move', async () => {
        const size = () => t.E(`Math.round(el.querySelector('#b5_0 svg').getBoundingClientRect().width)`);
        const send = (type) => t.E(`el.querySelector('#b5_0').dispatchEvent(new PointerEvent('${type}', { pointerId: 7, pointerType: 'pen', isPrimary: true, buttons: 0 }))`);
        await send('pointerenter'); await send('pointermove'); await t.wait(250); const still = await size();
        await t.wait(500); const gone = await size();
        return still === 40 && gone === 20 ? true : JSON.stringify({ still, gone });
    });
    done(await t.close());

    // ── One point per column of pixels: the mean of its values (weighted by how long each
    // lasted), their min and max kept — whatever decimation says ──
    const columns = async (dec, showMinMax) => {
        const t = await openCard(card({ defaultTimeRange: '7d', decimation: dec, statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', showMinMax }] }] }),
            { mock: { series: true, historyStep: 60 } });
        await t.wait(4000);
        const r = await t.E(`(()=>{ const g=graphAt(0), c=g.chart, ds=c.data.datasets[0], d=ds.data, A=c.chartArea, v=g.valueSamples[0].map(p=>p.y);
            const agg=d.filter(p=>p.columnFrom!=null);
            const count=()=>{ let n=0; const f=c.ctx.fill; c.ctx.fill=function(){ n++; return f.apply(this,arguments); }; c.draw(); c.ctx.fill=f; return n; };
            const on=count(); const _m=ds.showMinMax; ds.showMinMax=false; const off=count(); ds.showMinMax=_m;
            const t0=+new Date(el.instance.startTime), t1=+new Date(el.instance.endTime);
            return { n: d.filter(p=>p.x>=t0&&p.x<=t1&&!p.hecVirtual).length, values: v.length, cols: Math.round(A.right-A.left), numbers: d.every(p=>typeof p.x==='number'),
                     agg: agg.length, inside: agg.every(p=>p.columnMin<=p.y+1e-9 && p.y<=p.columnMax+1e-9 && p.columnFrom<=p.x && p.x<=p.columnTo),
                     extremes: Math.min(...agg.map(p=>p.columnMin))===Math.min(...v) && Math.max(...agg.map(p=>p.columnMax))===Math.max(...v),
                     band: d.filter(p=>p.yMin!=null).length, on, off, ordered: d.every((p,i)=>!i||p.x>=d[i-1].x) }; })()`);
        await t.close();
        return r;
    };
    // (the steps below on a page of their own: each test opens its card)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }));
    await t.step('a column\'s tooltip value: min / mean / max when they differ as shown (rounded); all three the same as shown: the mean alone', async () => {
        const r = await t.E(`(()=>{ const I=el.instance, ds={ unit: 'kW', rounding: 2, data: [{ y: 1.331, columnMin: 1.32, columnMax: 1.333 }, { y: 1.331, columnMin: 1.329, columnMax: 1.334 }, { y: 1.331 }] };
            return [0, 1, 2].map(i => I._tooltipValue('line', ds, { index: i, yLabel: ds.data[i].y })); })()`);
        return r[0] === '1.32 / 1.33 / 1.33 kW' && r[1] === '1.33 kW' && r[2] === '1.33 kW' ? true : JSON.stringify(r);
    });
    for( const dec of ['fast', false] )
        await t.step(`decimation ${dec} (ignored): one point per column of pixels — the mean of its values, between their min and max; the lowest and highest of the window kept; no band without showMinMax`, async () => {
            const r = await columns(dec);
            return r.values > 4 * r.cols && r.n <= r.cols + 2 && r.agg > r.cols / 2 && r.inside && r.extremes && r.ordered && r.numbers && r.band === 0 ? true : JSON.stringify(r);
        });
    await t.step('showMinMax: true — the band drawn between each column\'s min and max', async () => {
        const r = await columns(undefined, true);
        return r.band === r.agg && r.agg > 0 && r.on > r.off ? true : JSON.stringify(r);
    });
    await t.step('showMinMax: history — the band on the history\'s columns; statistics — none (the statistics off)', async () => {
        const h = await columns(undefined, 'history'), st = await columns(undefined, 'statistics');
        return h.band === h.agg && h.agg > 0 && st.band === 0 ? true : JSON.stringify({ h, st });
    });

    // ── The band's color: the line's, at opacity 0.3 — a gradient where the line's color varies ──
    // (each fill of the band: its fill style and opacity, from a draw with the band less one without
    // — the legend's dot, filled in the band's color at full opacity, left out)
    const bandFills = tb => tb.E(`(()=>{ const c=graphAt(0).chart, ds=c.data.datasets[0], ctx=c.ctx; const rec=()=>{ const out=[]; const f=ctx.fill;
            ctx.fill=function(){ out.push({ style: typeof ctx.fillStyle==='string' ? ctx.fillStyle : 'gradient', alpha: ctx.globalAlpha }); return f.apply(this,arguments); }; c.draw(); ctx.fill=f; return out; };
        const on=rec(); ds.showMinMax=false; const off=rec(); ds.showMinMax=true;
        return on.filter(x=>x.alpha!==1 && !off.some(y=>y.style===x.style && y.alpha===x.alpha)); })()`);
    let tb = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', color: '#ff0000', showMinMax: true }] }] }),
        { mock: { series: true, historyStep: 60 } });
    await tb.wait(2500);
    await tb.step('showMinMax: the band in the curve\'s color at opacity 0.3', async () => {
        const f = await bandFills(tb);
        return f.length && f.every(x => /^#ff0000$|rgba?\(255, ?0, ?0(, ?1)?\)/.test(x.style) && Math.abs(x.alpha - 0.3) < 1e-9) ? true : JSON.stringify(f);
    });
    await tb.step('showMinMax, the curve hidden (its legend label clicked): its band hidden with it; shown again: back', async () => {
        await tb.E('el.instance.toggleDatasetHidden(graphAt(0), 0)'); await tb.wait(200);
        const hidden = await bandFills(tb);
        await tb.E('el.instance.toggleDatasetHidden(graphAt(0), 0)'); await tb.wait(200);
        const shown = await bandFills(tb);
        return hidden.length === 0 && shown.length ? true : JSON.stringify({ hidden, shown });
    });
    // (the band's edges: the drawing calls it adds — a draw with it less one without —, the line
    // set as each line mode and interpolation draws it)
    await tb.step('showMinMax: the band\'s edges drawn as the line — curves of its interpolation (monotone, makima, catmullrom, steffen), a B-spline\'s, straight, in steps', async () => {
        const r = await tb.E(`(()=>{ const c=graphAt(0).chart, ds=c.data.datasets[0], ctx=c.ctx;
            const rec=()=>{ const n={ bezierCurveTo: 0, quadraticCurveTo: 0, lineTo: 0 }, o={};
                for( const k in n ) { o[k]=ctx[k]; ctx[k]=function(){ n[k]++; return o[k].apply(this,arguments); }; }
                c.draw(); for( const k in n ) ctx[k]=o[k]; return n; };
            const band=(tension, stepped, algo)=>{ Object.assign(ds, { lineTension: tension, steppedLine: stepped, hecInterpolation: algo }); c.update(0);
                const on=rec(); ds.showMinMax=false; const off=rec(); ds.showMinMax=true; const d={}; for( const k in on ) d[k]=on[k]-off[k]; return d; };
            return { monotone: band(0.1, false, 'monotone'), makima: band(0.1, false, 'makima'), catmullrom: band(0.1, false, 'catmullrom'), steffen: band(0.1, false, 'steffen'),
                     bspline: band(0.1, false, 'bspline'), lines: band(0, false, 'monotone'), stepped: band(0, true, 'monotone') }; })()`);
        // (n: the band's segments, straight — each edge's, from one point to the next)
        const n = r.lines.lineTo, curve = x => x.bezierCurveTo >= 0.6 * n && x.quadraticCurveTo === 0;
        return n > 20 && r.lines.bezierCurveTo === 0 && r.lines.quadraticCurveTo === 0
            && curve(r.monotone) && curve(r.makima) && curve(r.catmullrom) && curve(r.steffen)
            && r.bspline.quadraticCurveTo >= 0.6 * n && r.bspline.bezierCurveTo === 0
            && r.stepped.bezierCurveTo === 0 && r.stepped.lineTo >= 1.5 * n ? true : JSON.stringify(r);
    });
    // (points of the band's own: three whose spans meet, a hole, two whose spans meet, a hole, one alone)
    await tb.step('showMinMax: a band per run of points whose spans (xMin to xMax) meet — none across a hole between them; a point alone, a bar over its span', async () => {
        const r = await tb.E(`(()=>{ const c=graphAt(0).chart, ds=c.data.datasets[0], ctx=c.ctx, a=c.scales['x-axis-0'].min, h=( c.scales['x-axis-0'].max - a ) / 20;
            const P=(k, w=1)=>({ x: a + ( k + w / 2 ) * h, y: 10, yMin: 5, yMax: 15, xMin: a + k * h, xMax: a + ( k + w ) * h });
            const save=ds.data; Object.assign(ds, { lineTension: 0, steppedLine: false }); ds.data=[P(1), P(2), P(3), P(8), P(9), P(14)]; c.update(0);
            const rec=()=>{ const n={ fill: 0, fillRect: 0 }, o={}; for( const k in n ) { o[k]=ctx[k]; ctx[k]=function(){ n[k]++; return o[k].apply(this,arguments); }; }
                c.draw(); for( const k in n ) ctx[k]=o[k]; return n; };
            const on=rec(); ds.showMinMax=false; const off=rec(); ds.showMinMax=true; ds.data=save; c.update(0);
            return { runs: on.fill - off.fill, bars: on.fillRect - off.fillRect }; })()`);
        return r.runs === 2 && r.bars === 1 ? true : JSON.stringify(r);
    });
    done(await tb.close());
    tb = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', showMinMax: true, colorTransition: 'smooth',
        color: { '0': '#0000ff', '1000': '#ff0000' } }] }] }), { mock: { series: true, historyStep: 60 } });
    await tb.wait(2500);
    await tb.step('showMinMax with a color that varies (thresholds blended): the band in the line\'s gradient, not in black', async () => {
        const f = await bandFills(tb);
        return f.length && f.every(x => x.style === 'gradient' && Math.abs(x.alpha - 0.3) < 1e-9) ? true : JSON.stringify(f);
    });
    done(await tb.close());

    // ── A timeline over a week: only states too thin to see merged (narrower than 2 px) ──
    const H = 3600, D = 86400;
    const rows = [[7 * D + H, 'off'],
        [5 * D, 'on'], [5 * D - 40 * 60, 'off'],                                          // 40 min: some 4 px
        ...Array.from({ length: 6 }, (_, k) => [3 * D - k * 30, k % 2 ? 'off' : 'on']),   // 30 s each, in a row
        [2 * D, 'off'], [D, 'on'], [D - 30, 'off']];                                         // 30 s alone
    const timeline = async (dec, clock) => {
        const t = await openCard(card({ defaultTimeRange: '7d', ...( dec === undefined ? {} : { decimation: dec } ), statistics: { enabled: false },
            graphs: [{ type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }), { mock: { series: true, rows: { 'binary_sensor.a': rows } }, ...( clock ? { clock } : {} ) });
        await t.wait(1500);
        const r = await t.E(`graphAt(0).chart.data.datasets[0].data.map(b=>b[2]).join()`);
        await t.close();
        return r;
    };
    await t.step('a timeline over a week: a state some 4 px wide drawn; states of 30 s in a row merged (multiple); a short one alone keeps its state; decimation: false, the same (ignored)', async () => {
        const auto = await timeline(), off = await timeline(false);
        return auto === 'off,on,off,multiple,off,on,off' && off === auto ? true : JSON.stringify({ auto, off });
    });
    await t.step('the same at 23:47, the states after the short ones lasting past midnight (the state in force repeated at the day\'s start): each judged by its whole length — the short one alone keeps its state, the merged run its own width', async () => {
        const d = new Date(); d.setUTCHours(23, 47, 0, 0);
        const r = await timeline(undefined, d.toISOString());
        return r === 'off,on,off,multiple,off,on,off' ? true : r;
    });
    done(await t.close());

    // ── The history's groups computed as Home Assistant compiles its statistics (the value in
    // force at a group's start counts in it): an hour of the history, the hour's statistics ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, pointsPerHour: 1, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true, historyStep: 1700 } });
    await t.wait(2500);
    await t.step('an hour of the history (pointsPerHour 1, values every 28 min 20 s): the same mean, min and max as Home Assistant\'s statistics of that hour', async () => {
        const r = await t.E(`(async()=>{ const I=el.instance, d=I.graphs[0].chart.data.datasets[0].data.filter(p=>p.columnFrom!=null && p.columnFrom>=Date.parse(I.startTime));
            const t0=d[0].columnFrom, t1=Date.now()-3*3600e3;
            const st=(await I._hass.callWS({ type:'recorder/statistics_during_period', start_time:new Date(t0).toISOString(), end_time:new Date(t1).toISOString(), period:'hour', statistic_ids:['sensor.power'] }))['sensor.power'];
            const byStart=Object.fromEntries(st.map(x=>[x.start, x]));
            const cmp=d.filter(p=>byStart[p.columnFrom]).map(p=>{ const x=byStart[p.columnFrom]; return [p.y-x.mean, p.columnMin-x.min, p.columnMax-x.max]; });
            return { n: cmp.length, worst: Math.max(0, ...cmp.flat().map(Math.abs)) }; })()`);
        return r.n >= 15 && r.worst < 1e-6 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The real time paced by what drawing the graphs costs ──
    t = await openCard(card({ defaultTimeRange: '24', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.E(`setState('sensor.power', '1')`); await t.wait(3000);   // (a first change and its refresh, before the ones measured)
    await t.step('a change: its value in the legend at once, the curves not worked out again until the refresh', async () => {
        await t.E(`(()=>{ window.__k=[]; el.instance.setPerfRecorder({ add: k => __k.push(k) }); })()`);
        await t.E(`setState('sensor.power', '777')`); await t.wait(500);
        const r = { legend: await t.E('legendText(graphAt(0).chart.legend.legendItems[0])'), soon: await t.E(`__k.filter(k=>k==='redraw').length`) };
        await t.wait(2500);
        r.later = await t.E(`__k.filter(k=>k==='redraw').length`);
        await t.E('el.instance.setPerfRecorder(null)');
        return /777/.test(r.legend) && r.soon === 0 && r.later >= 1 ? true : JSON.stringify(r);
    });
    await t.step('a refresh no sooner than 2 s after a change — and than five times what drawing the graphs again last took', async () => {
        const asked = () => t.E(`__ws.filter(w=>w.type==='history/history_during_period').length`);
        const after = async () => { const n0 = await asked(); await t.E(`setState('sensor.power', String(Math.random()*100))`);
            const r = []; for( let k = 0; k < 4; k++ ) { await t.wait(1500); r.push(await asked() - n0); } return r.join(); };
        await t.wait(3000);
        const quick = await after();
        await t.wait(3000);
        await t.E('el.instance._lastBuildMs = 1000');
        const slow = await after();
        return quick === '0,1,1,1' && slow === '0,0,0,1' ? true : JSON.stringify({ quick, slow });
    });
    done(await t.close());

    // ── A long window loaded a few days at a time, the most recent first: each part drawn as
    // it comes (Home Assistant taking its time, as a real one does: one at a time, so that the
    // parts, all sent at once, come one after the other) ──
    const growing = async (range, samples, every) => {
        const t = await openCard(card({ defaultTimeRange: range, statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, cost: { base: 400, history: 0.1, statistics: 0.1, workers: 1 } } });
        await t.E('__ws.length = 0'); await t.page.reload();
        const firsts = [];
        for( let k = 0; k < samples; k++ ) { await t.wait(every); firsts.push(await t.E(`(()=>{ const d=el.instance.graphs[0]?.chart.data.datasets[0]?.data||[]; return d.length ? +new Date(d[0].x) : null; })()`)); }
        const seen = [...new Set(firsts.filter(x => x !== null))];
        const ws = await t.E(`__ws.filter(w=>w.type==='history/history_during_period').filter(${OWN}).map(w=>[w.start, w.end])`);
        const starts = ws.map(w => Date.parse(w[0])), newestFirst = starts.every((v, i) => !i || v < starts[i - 1]);
        const once = new Set(ws.map(w => w[0])).size === ws.length && ws.every((w, i) => !i || w[1] === ws[i - 1][0]);
        const covered = await t.E(`(()=>{ const d=el.instance.graphs[0].chart.data.datasets[0].data; return +new Date(d[0].x) <= +new Date(el.instance.startTime) + 86400e3; })()`);
        await t.close();
        // (3 blocks, each twice as long as the one before, to 2 hours — whole hours)
        const h = ws.map(w => ( Date.parse(w[1]) - Date.parse(w[0]) ) / 3600e3), blocks = h.length === 3 && h.every((x, i) => !i || Math.abs(x - 2 * h[i - 1]) <= 2);
        return seen.length >= 3 && seen.every((v, i) => !i || v < seen[i - 1]) && blocks && newestFirst && once && covered
            ? true : JSON.stringify({ seen: seen.length, ws, newestFirst, once, covered, h });
    };
    t = await openCard(card(), { mock: { series: true } });
    await t.step('a window of 7 days: 3 blocks, each twice as long as the one before, each asked once, the most recent first; the curve grows back in time as each arrives; the whole window at the end', () => growing('7d', 16, 250));
    await t.step('a window of a month: 3 blocks, each twice as long as the one before, the most recent first, the curve growing back in time; the whole window at the end', () => growing('1o', 45, 300));
    await t.step('the parts of a long window asked from the right, at once — no delay between them —, 4 in flight at most (see ha-requests.js); each answer drawn — those that came meanwhile drawn once', async () => {
        const p = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [1, 2, 3, 4].map(k => ({ entity: 'sensor.s' + k })) }] }),
            { mock: { series: true, clones: 4, historyDelay: 300 }, init: `document.addEventListener('DOMContentLoaded', ()=>setTimeout(()=>{ const I=el.instance; window.__trace=[];
                const a=I._answered, d=I.generateGraphDataFromCache;
                I._answered=function(q){ const r=a.apply(this, arguments); if( !q.background && I._inWindow(q.b0, q.b1) ) __trace.push('answer'); return r; };
                I.generateGraphDataFromCache=function(){ __trace.push('draw'); return d.apply(this, arguments); }; }, 0));` });
        await p.E('__ws.length = 0; __trace.length = 0; el.instance.reloadHistory()'); await p.wait(4500);
        const r = await p.E(`(()=>{ const h = __ws.filter(w=>w.type==='history/history_during_period').slice(0, 12);
            return { trace: __trace.join(' '), asked: h.length, fromRight: h.every((w, k) => !k || Date.parse(w.end) <= Date.parse(h[k - 1].end)),
                     first: h.filter(w => w.at < h[0].at + 100).length }; })()`);
        await p.close();
        // (4 entities, a request each, in 3 blocks: 4 asked at once, before the first answer — 300 ms —, the others as they come; the answers that came together, drawn once)
        const answers = r.trace.split(' ').filter(x => x === 'answer').length, draws = r.trace.split(' ').filter(x => x === 'draw').length;
        return r.asked === 12 && r.first === 4 && r.fromRight && answers >= r.asked && draws >= 2 && draws <= answers + 2 && r.trace.endsWith('draw')
            ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The parts of a window, whatever the history holds: a counter rising with time (each
    // older part lower), loaded as Home Assistant takes its time — sampled as it grows ──
    const watch = async (range, cfg, mock, samples, every, lockAfterFirst = false) => {
        const t = await openCard(card({ defaultTimeRange: range, graphs: [{ type: 'line', entities: [{ entity: 'sensor.energy', type: 'line' }] }], ...cfg }), { mock: { series: true, historyDelay: 400, ...mock } });
        await t.E('__ws.length = 0'); await t.page.reload();
        const trace = [];
        for( let k = 0; k < samples; k++ ) {
            await t.wait(every);
            if( lockAfterFirst && trace.length === 1 && !trace.locked ) { await t.E('el.instance.graphs[0].chart._hecToggleYAxisLock()'); trace.locked = true; await t.wait(50); }
            trace.push(await t.E(`(()=>{ const c=el.instance.graphs[0]?.chart, d=c?.data.datasets[0]?.data||[]; if( !d.length ) return null;
                const y=c.scales[c.options.scales.yAxes[0].id], v=d.map(p=>+p.y).filter(Number.isFinite);
                return { first: +new Date(d[0].x), n: d.length, min: y.min, max: y.max, px: ( y.max - y.min ) / y.height, vmin: Math.min(...v), vmax: Math.max(...v) }; })()`));
        }
        const pts = await t.E(`el.instance.graphs[0].chart.data.datasets[0].data.map(p=>[+new Date(p.x), +p.y])`);
        const ws = await t.E(`__ws.filter(w=>w.type==='history/history_during_period'||w.type==='recorder/statistics_during_period').filter(${OWN}).map(w=>[({ '5minute': 'f', day: 'd', week: 'w', month: 'm' })[w.period] ?? w.type[0], w.start, w.end])`);
        const start = await t.E('+new Date(el.instance.startTime)');
        // (the time of a column of pixels: a curve has at most one point in each)
        const column = await t.E(`(()=>{ const c=el.instance.graphs[0].chart, A=c.chartArea; return ( +new Date(el.instance.endTime) - +new Date(el.instance.startTime) ) / ( A.right - A.left ); })()`);
        await t.close();
        const seen = trace.filter(Boolean);
        // (the parts joined: in time order, no point twice, no gap much longer than the usual one
        // — or than two columns of pixels)
        // (the points shown: in the window — before it, the values around it)
        const shown = pts.filter(p => p[0] >= start);
        const gaps = shown.slice(1).map((p, i) => p[0] - shown[i][0]).sort((a, b) => a - b);
        const joined = gaps.every(g => g > 0) && gaps[gaps.length - 1] <= Math.max(3 * gaps[gaps.length >> 1], 2 * column) + 1;
        // (each request's period asked once; history then statistics, each the most recent first)
        const once = new Set(ws.map(w => w[0] + w[1])).size === ws.length;
        // (the Y scale holding the values loaded each time, but for less than a pixel — README_Full.md, A pixel —, or kept as it was, locked)
        const fits = seen.every(x => x.min < x.vmin + x.px && x.max > x.vmax - x.px);
        return { seen, pts, ws, start, joined, once, fits };
    };
    t = await openCard(card(), { mock: { series: true } });
    await t.step('little history (2 days, no statistics) in a window of 7: the days held shown, nothing asked twice, it ends; the parts joined; the Y scale following', async () => {
        const r = await watch('7d', { statistics: { enabled: false } }, { historyDays: 2 }, 14, 300);
        const last = r.seen[r.seen.length - 1], firstShown = r.seen[0];
        const ends = r.ws.length <= 8, recent = last.first >= Date.now() - 3 * 86400e3;
        return r.joined && r.once && r.fits && ends && recent ? true : JSON.stringify({ joined: r.joined, once: r.once, fits: r.fits, ws: r.ws, last, firstShown });
    });
    await t.step('a window of 30 days, 10 of history (a column of pixels of some 50 minutes): the hourly statistics first, in 3 blocks (phase 1), then the 5-minute ones in 3 blocks from the right (phase 2); the history only for the last hours (the probe of the last one — kept on this device, the page loaded again: not asked again —, the minutes after them); past the 10 days the hourly ones; the whole window, joined; nothing asked twice', async () => {
        const r = await watch('30d', { statistics: { enabled: true } }, { historyDays: 10, historyStep: 60 }, 12, 300);
        const types = r.ws.map(w => w[0]).join(''), last = r.seen[r.seen.length - 1];
        const recent = r.ws.filter(w => w[0] === 'h').every(w => Date.parse(w[1]) >= Date.now() - 3.2 * HOUR);
        // (the last hour's history first — the probe, unless kept on this device: the page is loaded again —, then the hourly statistics, the 5-minute ones and the last minutes' history)
        const order = /^h?rrr[fh]+$/.test(types) && types.split('h').length - 1 <= 3 && types.split('f').length - 1 <= 11, covered = last.first <= r.start + 86400e3;
        // (past 10 days, an hour a point at most — the hourly statistics; within them, finer)
        const old = r.pts.filter(p => p[0] < Date.now() - 11 * 86400e3), recentPts = r.pts.filter(p => p[0] > Date.now() - 9 * 86400e3 && p[0] < Date.now() - 86400e3);
        const gap = a => a.length > 1 ? ( a[a.length - 1][0] - a[0][0] ) / ( a.length - 1 ) : 0;
        const finer = gap(recentPts) < gap(old);
        return r.joined && r.once && r.fits && order && recent && covered && finer ? true : JSON.stringify({ joined: r.joined, once: r.once, fits: r.fits, types, recent, covered, gaps: [gap(old), gap(recentPts)] });
    });
    await t.step('a window of 6 months: the hourly statistics in 3 blocks (a column of pixels holds an hour, not a day), drawn at once; nothing finer, nothing coarser; the history only for the last hours (the probe of the last one, the minutes after them)', async () => {
        const r = await watch('6o', { statistics: { enabled: true } }, {}, 8, 300);
        const st = r.ws.filter(w => w[0] === 'r'), h = r.ws.filter(w => w[0] === 'h'), last = r.seen[r.seen.length - 1];
        const recent = h.every(w => Date.parse(w[1]) >= Date.now() - 3.2 * HOUR), covered = last.first <= r.start + 86400e3;
        const fine = r.ws.filter(w => w[0] === 'f').every(w => Date.parse(w[1]) >= Date.now() - 26 * HOUR);
        // (after the last hour's history, the probe)
        const daily = r.ws.filter(w => w[0] === 'd'), first = r.ws.find(w => w[0] !== 'h')?.[0];
        return !daily.length && first === 'r' && st.length === 3 && !r.ws.some(w => w[0] === 'f') && h.length <= 2 && recent && covered && r.joined ? true : JSON.stringify({ ws: r.ws, covered, joined: r.joined });
    });
    await t.step('a lot of history (6 months): the parts joined, the Y scale widening as each older, lower part comes', async () => {
        const r = await watch('6o', { statistics: { enabled: false } }, { cost: { base: 400, history: 0.1, statistics: 0.1, workers: 1 } }, 30, 300);
        const last = r.seen[r.seen.length - 1], widened = r.seen[0].min > last.min;
        return r.joined && r.once && r.fits && widened ? true : JSON.stringify({ joined: r.joined, once: r.once, fits: r.fits, widened, seen: r.seen.map(x => [x.n, x.min, x.vmin]) });
    });
    await t.step('the Y axis locked once the first part is shown: its scale kept as the older parts come', async () => {
        const r = await watch('7d', { statistics: { enabled: false } }, {}, 16, 250, true);
        const after = r.seen.slice(1), kept = after.every(x => x.min === after[0].min && x.max === after[0].max);
        return kept && r.joined ? true : JSON.stringify({ kept, seen: r.seen.map(x => [x.n, x.min, x.max]) });
    });
    done(await t.close());

    // ── The last one to speak wins, whatever is loading: an action taken at once — what it
    // shows (the range selector) and what's done (the window, its data) always together ──
    const slowCard = () => openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true, historyDelay: 1500 } });
    const firstShown = p => p.E(`(()=>{ const d=el.instance.graphs[0].chart.data.datasets[0].data; return { first: d.length ? +new Date(d[0].x) : null, last: d.length ? +new Date(d[d.length-1].x) : null,
        start: +new Date(el.instance.startTime), end: +new Date(el.instance.endTime), loading: el.instance.state.loading }; })()`);
    t = await slowCard();
    await t.step('the range chosen while the history loads (Home Assistant slow): the selector, the range and the window the new one at once; its data asked, and drawn', async () => {
        await t.wait(500);
        await t.E('el.instance.reloadHistory()'); await t.wait(100);
        const loading = await t.E('el.instance.state.loading');
        await t.E(`chooseRange(168)`); await t.wait(200);
        const now = await t.E(`({ h: el.instance.activeRange.minutes / 60, sel: el.querySelector('#by_0 span').textContent, span: Math.round((+new Date(el.instance.endTime) - +new Date(el.instance.startTime)) / 36e5) })`);
        await t.wait(8000);
        const r = await firstShown(t);
        return loading && now.h === 168 && /^1 (Week|Semaine)$/.test(now.sel) && now.span === 168 && r.first !== null && r.first <= r.start + 86400e3 && !r.loading ? true : JSON.stringify({ loading, now, r });
    });
    await t.step('the window dragged back while the history loads: the days it now shows asked, and drawn', async () => {
        await t.E('el.instance.reloadHistory()'); await t.wait(100);
        await t.E(`el.instance.moveTimeWindow(+new Date(+new Date(el.instance.startTime) - 5 * 864e5))`); await t.wait(8000);
        const r = await firstShown(t);
        return r.first !== null && r.first <= r.start + 3600e3 && r.last >= r.end - 3600e3 && !r.loading ? true : JSON.stringify(r);
    });
    await t.step('a curve added while the history loads: drawn, its history asked', async () => {
        await t.E('el.instance.reloadHistory()'); await t.wait(100);
        await t.E(`el.instance.addCurves(['sensor.rain'], 'default', null)`); await t.wait(8000);
        const r = await t.E(`(()=>{ const g=el.instance.graphs.find(g=>g.entities.some(e=>e.entity==='sensor.rain')); return { shown: !!g, n: g?.chart.data.datasets.find(d=>d.entity_id==='sensor.rain')?.data.length ?? g?.chart.data.datasets[0]?.data.length ?? 0,
            asked: __ws.some(w=>w.type==='history/history_during_period'&&w.ids.includes('sensor.rain')), loading: el.instance.state.loading }; })()`);
        return r.shown && r.n > 10 && r.asked && !r.loading ? true : JSON.stringify(r);
    });
    await t.step('a request failing (Home Assistant down for a moment): at most waiting to be asked again; answered then, the loading ends', async () => {
        await t.E(`(()=>{ MOCK.fail=['history/history_during_period']; el.instance.reloadHistory(); })()`); await t.wait(2500);
        const failed = await t.E('__ws.at(-1).at < Date.now() - 300');
        await t.E(`(()=>{ MOCK.fail=[]; el.instance.updateHistory(); })()`);
        for( let k = 0; k < 20 && ( await t.E('el.instance.state.loading || !el.instance.graphs[0].chart.data.datasets[0].data.length') ); k++ ) await t.wait(1000);
        const r = await firstShown(t);
        return failed && r.first !== null && !r.loading ? true : JSON.stringify({ failed, r });
    });
    done(await t.close());

    // ── The history after the statistics: the last minutes only, asked again at each
    // refresh with today's statistics; the whole day's when Home Assistant is late ──
    t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyStep: 60 } });
    await t.wait(3000);
    await t.step('a week (the 5-minute statistics): the curve up to now, its last minutes from the history; a refresh asks again what came since — the history since, today\'s statistics only once a new period is compiled —, never the day\'s history', async () => {
        const d0 = (await t.E('datasets(0)'))[0];
        await t.E('(()=>{ __ws.length=0; el.instance.refresh(); })()'); await t.wait(2500);
        const ws = await t.E(`__ws.filter(${OWN})`), d1 = (await t.E('datasets(0)'))[0];
        const h = ws.filter(w => w.type === 'history/history_during_period'), st = ws.filter(w => w.type === 'recorder/statistics_during_period');
        const today = await t.E('window.HXLocal_moment().startOf("day").valueOf()');
        const ok = d0.x1 >= Date.now() - 5 * 60e3 && d1.x1 >= Date.now() - 5 * 60e3 && h.length >= 1 && h.every(w => Date.parse(w.start) >= Date.now() - 25 * 60e3)
            && st.every(w => Date.parse(w.start) >= today);
        return ok ? true : JSON.stringify({ d0, d1, ws });
    });
    done(await t.close());

    t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyStep: 60, statsLag: 3 * 3600 } });
    await t.wait(3000);
    await t.step('Home Assistant late with its statistics (3 hours): the 5-minute ones stopping early, the history asked from where they stop — the curve still up to now', async () => {
        const h = await wsOf(t, 'history/history_during_period'), d = (await t.E('datasets(0)'))[0];
        return h.some(w => Date.parse(w.start) <= Date.now() - 3 * HOUR && Date.parse(w.start) >= Date.now() - 4.5 * HOUR) && d.x1 >= Date.now() - 5 * 60e3 ? true : JSON.stringify({ h, d });
    });
    done(await t.close());

    // ── The refresh: today's history kept, and drawn, until its new answer replaces it —
    // never the statistics in between (Home Assistant slow) ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true, historyDelay: 1500 } });
    await t.wait(5000);
    await t.step('a refresh with Home Assistant slow: the curve stays drawn from the history all along — never from the statistics —, as many points', async () => {
        // (the points in the window: those of its day before it, off the screen, drawn again only with it)
        const pts = () => t.E(`(()=>{ const t0=Date.parse(el.instance.startTime), x=p=>typeof p.x==='number'?p.x:Date.parse(p.x), d=el.instance.graphs[0].chart.data.datasets[0].data.filter(p=>x(p)>=t0); return { n: d.length, stat: d.filter(p=>p.statistics).length }; })()`);
        const before = await pts();
        await t.E('el.instance.refresh()');
        const during = [];
        for( let k = 0; k < 6; k++ ) { await t.wait(250); during.push(await pts()); }
        await t.wait(2500);
        const after = await pts(), asked = await t.E(`__ws.filter(w=>w.type==='history/history_during_period').length`);
        const ok = before.stat === 0 && during.every(x => x.stat === 0 && x.n >= before.n * 0.9) && after.stat === 0 && asked >= 2;
        return ok ? true : JSON.stringify({ before, during, after, asked });
    });
    done(await t.close());

    // ── A column of pixels shorter than 5 minutes: the statistics drawn at once, the history
    // replacing them as it comes; Home Assistant's history failing, the statistics stay ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true, historyDelay: 2000 } });
    await t.step('a day on 900 pixels (a column of 1.6 min), Home Assistant slow: once the history has come, no point of the statistics left', async () => {
        await t.wait(6000);
        // (the points in the window: those of its day before it, off the screen, drawn again only with it)
        const r = await t.E(`(()=>{ const t0=Date.parse(el.instance.startTime), x=p=>typeof p.x==='number'?p.x:Date.parse(p.x), d=( el.instance.graphs[0]?.chart.data.datasets[0]?.data ?? [] ).filter(p=>x(p)>=t0); return [d.length, d.filter(p=>p.statistics).length]; })()`);
        return r[1] === 0 && r[0] > 50 ? true : JSON.stringify(r);
    });
    done(await t.close());
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true, fail: ['history/history_during_period'] } });
    await t.step('a day on 900 pixels, the history not come (Home Assistant failing it): no statistics asked nor drawn in the window — a day is too short for a hundred hourly values (no phase 1)', async () => {
        await t.wait(1500);
        const r = await t.E(`(()=>{ const d=el.instance.graphs[0]?.chart.data.datasets[0]?.data ?? []; const t0=Date.parse(el.instance.startTime); return [d.length, d.filter(p=>p.statistics && +new Date(p.x)>=t0).length, __ws.filter(w=>w.type==='recorder/statistics_during_period' && ['hour', '5minute'].includes(w.period) && Date.parse(w.end)>t0).length]; })()`);
        return r[1] === 0 && r[2] === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Real time: while the present is on screen; the window a graduation past it at most —
    // nothing after, '>' greyed —; the history: the window staying where it is ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    const liveWin = () => t.E(`(()=>{ const I=el.instance, b=el.querySelector('#b2_0'); return { live: !!I.state.autoScroll, toNow: Math.round((+new Date(I.endTime) - Date.now()) / 1000),
        span: Math.round((+new Date(I.endTime) - +new Date(I.startTime)) / 1000), next: b.disabled, grad: Math.round(I.graduationMs() / 1000) }; })()`);
    // (a window ending at the present, or a graduation past it: the present set when it was, a few seconds ago)
    const atPresent = (r, s) => r.toNow <= s + 1 && r.toNow >= s - 10;
    await t.step('real time: the window ends at the present, \'>\' active; dragged towards the future, or the day after: a graduation past it at most, \'>\' greyed, still real time', async () => {
        const r0 = await liveWin();
        // (further than a graduation — 4 h on a day here)
        await t.E(`el.instance.moveTimeWindow(+new Date(+new Date(el.instance.startTime) + 9 * 3600e3))`);
        const r1 = await liveWin();
        await t.E('el.instance.stepDay(1)');
        const r2 = await liveWin();
        const ok = r0.live && !r0.next && atPresent(r0, 0) && r0.grad > 0 && [r1, r2].every(r => r.live && r.next && atPresent(r, r.grad) && r.span === 86400);
        return ok ? true : JSON.stringify({ r0, r1, r2 });
    });
    await t.step('zoomed out or in, in real time: the present kept where it is', async () => {
        await t.E('el.instance.today()');
        await t.E('el.instance.zoomOut()'); const out = await liveWin();
        await t.E('el.instance.zoomIn()'); const back = await liveWin();
        return out.live && back.live && atPresent(out, 0) && atPresent(back, 0) && out.span === 2 * 86400 && back.span === 86400 ? true : JSON.stringify({ out, back });
    });
    // (the present read once by an action: the window's end is set to the second, its last milliseconds passing meanwhile)
    await t.step('today, a zoom (buttons, wheel), \'>\' at the very end of a second, the time passing while they run: real time kept', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, D = Date.now, out = {};
            const at = (name, run) => { I.today(); let n = 0; const s = Math.floor(D() / 1000) * 1000 + 998; Date.now = () => s + 3 * n++;
                try { run(); } finally { Date.now = D; } out[name] = [!!I.state.autoScroll, !!I.state.nothingAfter]; };
            at('today', () => I.today()); at('zoomOut', () => I.zoomOut()); at('zoomIn', () => I.zoomIn());
            at('wheel', () => I.onTimeZoom({ source: 'wheel', step: 1, centerFactor: 0.99, pointerFactors: [0.99] })); at('next', () => I.stepDay(1));
            I.today(); return out; })()`);
        return Object.entries(r).every(([k, [live, after]]) => live && after === ( k === 'next' )) ? true : JSON.stringify(r);
    });
    await t.step('zoomed out then in, in real time with some time empty after the present (less than a graduation): the present kept where it is on screen', async () => {
        await t.E('el.instance.today()');
        // (the present at three quarters of a graduation from the right edge)
        await t.E(`(()=>{ const I=el.instance; I.moveTimeWindow(+new Date(+new Date(I.startTime) + 0.75 * I.graduationMs())); })()`);
        const pos = () => t.E(`(()=>{ const I=el.instance, a=+new Date(I.startTime), b=+new Date(I.endTime); return { f: Math.round((Date.now() - a) / (b - a) * 1000) / 1000, live: !!I.state.autoScroll, span: Math.round((b - a) / 1000), gap: Math.round((b - Date.now()) / 1000), grad: Math.round(I.graduationMs() / 1000) }; })()`);
        const r0 = await pos();
        await t.E('el.instance.zoomOut()'); const out = await pos();
        await t.E('el.instance.zoomIn()'); const back = await pos();
        const same = r => r.live && Math.abs(r.f - r0.f) <= 0.002;
        return r0.live && r0.gap > 0 && r0.gap < r0.grad && same(out) && same(back) && out.span === 2 * r0.span && back.span === r0.span ? true : JSON.stringify({ r0, out, back });
    });
    await t.step('dragged back: the history — \'>\' active, the window kept as new values come; dragged forward past the present: real time again, a graduation past it', async () => {
        await t.E('el.instance.today()');
        await t.E(`el.instance.moveTimeWindow(+new Date(+new Date(el.instance.startTime) - 2 * 3600e3))`);
        const past = await liveWin(), end0 = await t.E('el.instance.endTime');
        await t.E(`setState('sensor.power', '321')`); await t.wait(3500);
        const kept = await t.E('el.instance.endTime') === end0;
        await t.E(`el.instance.moveTimeWindow(+new Date(+new Date(el.instance.startTime) + 12 * 3600e3))`);
        const again = await liveWin();
        const ok = !past.live && !past.next && past.toNow <= -7000 && kept && again.live && again.next && atPresent(again, again.grad);
        return ok ? true : JSON.stringify({ past, kept, again });
    });
    await t.step('the day before then the day after: back in real time when the present is on screen, never more than a graduation past it', async () => {
        await t.E('el.instance.today()');
        await t.E('el.instance.stepDay(-1)'); const before = await liveWin();
        await t.E('el.instance.stepDay(1)'); const after = await liveWin();
        await t.E('el.instance.stepDay(1)'); const again = await liveWin();
        const ok = !before.live && !before.next && after.toNow <= after.grad + 1 && again.live && again.next && atPresent(again, again.grad);
        return ok ? true : JSON.stringify({ before, after, again });
    });
    done(await t.close());

    // ── '<' and '>': the window moved by max(min(90 %, less half a graduation), 80 %); the end a stop ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true }, clock: '2026-11-19T10:17:00+01:00', timezone: 'Europe/Paris' });
    await t.wait(1500);
    await t.step('\'<\' and \'>\': the window moved by 80 % to 90 % of it — max(min(90 %, less half a graduation), 80 %) —, its start on the roundest time nearest that keeps it so (an hour, for a day); \'>\' stops with the end on the right edge, the next one after it, then greyed; \'<\' from after it back to the end on the right edge', async () => {
        const W = () => t.E(`(()=>{ const I=el.instance; return { a: +new Date(I.startTime), b: +new Date(I.endTime), P: +I.realTimeEnd(), G: I.graduationMs(), live: !!I.state.autoScroll, greyed: el.querySelector('#b2_0').disabled, hour: new Date(I.startTime).getMinutes() === 0 && new Date(I.startTime).getSeconds() === 0 }; })()`);
        const step = async d => { await t.E(`el.instance.stepDay(${d})`); await t.wait(400); return W(); };
        const w0 = await W(), b1 = await step(-1), b2 = await step(-1), f1 = await step(1), f2 = await step(1), f3 = await step(1), f4 = await step(1), r1 = await step(-1), r2 = await step(-1);
        const span = w0.b - w0.a, near = (x, y) => Math.abs(x - y) <= 1500;
        // (a move of 80 % to 90 % of the window, its start on an hour — the roundest time a day's window allows there)
        const S = d => d >= 0.8 * span - 1000 && d <= 0.9 * span + 1000;
        const ok = w0.live && !w0.greyed && S(w0.b - b1.b) && S(b1.b - b2.b) && !b1.live && !b2.live && b1.hour && b2.hour && f1.hour
            && S(f1.b - b2.b) && near(f2.b, f2.P) && f2.live && !f2.greyed
            && near(f3.b, f3.P + f3.G) && f3.live && f3.greyed && near(f4.b, f4.P + f4.G) && f4.greyed
            && near(r1.b, r1.P) && r1.live && !r1.greyed && S(r1.b - r2.b) && r2.hour && [b1, b2, f1, r2].every(w => near(w.b - w.a, span));
        return ok ? true : JSON.stringify({ span, G: w0.G, w0, b1, b2, f1, f2, f3, f4, r1, r2 });
    });
    await t.step('\'>\' at the end some seconds after real time last moved the window — its end behind now —: a graduation after the end, greyed', async () => {
        await t.E('el.instance.today()'); await t.wait(4000);
        const before = await t.E(`(()=>{ const I=el.instance; return { lag: +I.realTimeEnd() - +new Date(I.endTime), live: !!I.state.autoScroll }; })()`);
        await t.E('el.instance.stepDay(1)'); await t.wait(400);
        const W = await t.E(`(()=>{ const I=el.instance; return { b: +new Date(I.endTime), P: +I.realTimeEnd(), G: I.graduationMs(), greyed: el.querySelector('#b2_0').disabled }; })()`);
        return before.lag > 2000 && before.live && Math.abs(W.b - W.P - W.G) <= 1500 && W.greyed ? true : JSON.stringify({ before, W });
    });
    done(await t.close());

    // ── Midnight, in the browser's time zone (Paris: a day starting 2 h before UTC's) ──
    {
        const now = Date.parse('2026-10-19T18:19:00+02:00') / 1000, ago = iso => now - Date.parse(iso) / 1000;
        const rows = [['2026-10-18T10:00:00+02:00', '17'], ['2026-10-18T22:40:00+02:00', '14'], ['2026-10-18T23:10:00+02:00', '13'], ['2026-10-19T01:00:00+02:00', '14'], ['2026-10-19T02:00:00+02:00', '13']]
            .map(([iso, v]) => [ago(iso), v]);
        t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
            { mock: { series: true, rows: { 'sensor.power': rows } }, clock: '2026-10-19T18:19:00+02:00', timezone: 'Europe/Paris' });
        await t.wait(1500);
        const around = () => t.E(`(()=>{ const d=el.instance.graphs[0].chart.data.datasets[0].data, x=d.map(p=>+new Date(p.x));
            const at=iso=>{ const t0=Date.parse(iso); let v; for( let i=0; i<x.length && x[i]<=t0; i++ ) v=d[i].y; return v; };
            return { ordered: x.every((v,i)=>!i||v>=x[i-1]), at2300: at('2026-10-18T23:00:00+02:00'), at2330: at('2026-10-18T23:30:00+02:00'), at0030: at('2026-10-19T00:30:00+02:00'), at0130: at('2026-10-19T01:30:00+02:00') }; })()`);
        await t.step('Paris time: a change at 23:10 drawn at 23:10, the day after joined at midnight, in time order — before and after a refresh', async () => {
            const a = await around();
            await t.E('el.instance.refresh()'); await t.wait(1500);
            const b = await around();
            const ok = r => r.ordered && r.at2300 == 14 && r.at2330 == 13 && r.at0030 == 13 && r.at0130 == 14;
            return ok(a) && ok(b) ? true : JSON.stringify({ a, b });
        });
        done(await t.close());
    }
    t = await openCard(card({ defaultTimeRange: '2h', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
        { mock: { series: true, historyStep: 300 }, clock: '2026-10-18T23:40:00+02:00', timezone: 'Europe/Paris' });
    await t.wait(3000);
    await t.step('Paris time, the page opened at 23:40 and still open at 0:10: the evening\'s end asked again at the first refresh after midnight, with the new day; the curve without a gap', async () => {
        await t.page.clock.fastForward('30:00'); await t.wait(500);
        await t.E('__ws.length = 0; el.instance.refresh()'); await t.wait(2500);
        const r = await t.E(`(()=>{ const I=el.instance, d=I.graphs[0].chart.data.datasets[0].data, x=d.map(p=>+new Date(p.x));
            const h=__ws.filter(w=>w.type==='history/history_during_period').map(w=>[w.start, w.end]);
            const evening=x.filter(v=>v>Date.parse('2026-10-18T23:41:00+02:00') && v<Date.parse('2026-10-19T00:00:00+02:00')).length;
            return { h, evening, live: I.state.autoScroll }; })()`);
        // (the evening's end from when it was asked — not the whole day again —, and the new day: in one request)
        const ok = r.h.some(([a, b]) => Date.parse(a) >= Date.parse('2026-10-18T23:00:00+02:00') && Date.parse(a) < Date.parse('2026-10-19T00:00:00+02:00') && Date.parse(b) > Date.parse('2026-10-19T00:00:00+02:00')) && r.evening >= 3 && r.live;
        return ok ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The time axis across a change of daylight saving time (Paris): every midnight ticked
    // and labelled with its day, the hours stepped by the clock ──
    for( const [clock, label] of [['2026-10-28T05:44:00+01:00', 'October (a day of 25 h)'], ['2026-03-31T05:44:00+02:00', 'March (a day of 23 h)']] ) {
        t = await openCard(card({ defaultTimeRange: '3d', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
            { mock: { series: true }, clock, timezone: 'Europe/Paris' });
        await t.wait(1500);
        await t.step(`3 days over the change of time in ${label}: every midnight a tick of the day, the hours on the clock's`, async () => {
            const r = await t.E(`(()=>{ const c=graphAt(0).chart, sc=c.scales[c.options.scales.xAxes[0].id], I=el.instance;
                const at=v=>{ const d=new Date(v); return d.getDate()+' '+d.getHours()+':'+String(d.getMinutes()).padStart(2,'0'); };
                const ticks=sc._ticks.map(k=>({ v:k.value, major:k.major, at:at(k.value) }));
                const nights=[], d=new Date(I.startTime); d.setHours(0,0,0,0);
                for( d.setDate(d.getDate()+1); +d<+new Date(I.endTime); d.setDate(d.getDate()+1) ) nights.push(+d);
                return { step: (s => s.stepSize + s.unit)(I.timeTickStep(graphAt(0).graphConfig)), at: ticks.map(k=>k.at),
                         missing: nights.filter(n=>!ticks.some(k=>k.v===n && k.major)).map(at),
                         offClock: ticks.filter(k=>new Date(k.v).getHours() % I.timeTickStep(graphAt(0).graphConfig).stepSize || new Date(k.v).getMinutes()).map(k=>k.at) }; })()`);
            return r.missing.length === 0 && r.offClock.length === 0 && /h|hour/.test(r.step) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The year of the window's left end, in the margin left of the plot (Chart.js
    // hecLeftLabel): a window from December 2025 to January 2026 ──
    const yearCard = o => openCard(card({ defaultTimeRange: '3d', statistics: { enabled: false }, graphs: [{ type: 'line', ...o, entities: [{ entity: 'sensor.power' }] },
            { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }), { mock: { series: true }, clock: '2026-01-01T05:44:00+01:00', timezone: 'Europe/Paris' });
    // (the texts graph gi draws, as it's redrawn: each with its place, font and alignment; its
    // plot's left, the line of its time labels)
    const drawnTexts = gi => t.E(`(()=>{ const c=graphAt(${gi}).chart, P=CanvasRenderingContext2D.prototype, f=P.fillText, out=[];
        P.fillText=function(s,x,y){ if( this.canvas===c.canvas ) out.push({ text:String(s), x, y, font:this.font, align:this.textAlign, w:this.measureText(String(s)).width }); return f.apply(this,arguments); };
        try { c.render({ duration: 0 }); } finally { P.fillText=f; }
        const xs=c.scales[c.options.scales.xAxes[0].id], o=xs.options;
        return { texts: out, left: c.chartArea.left, line: xs.top+(o.gridLines.drawTicks?o.gridLines.tickMarkLength:0)+o.ticks.padding }; })()`);
    t = await yearCard({});
    await t.wait(1500);
    await t.step('the year of the window\'s left end (2025, the window ending in 2026) on every graph: in bold, in the margin left of the plot, on the line of the time labels', async () => {
        const r = [await drawnTexts(0), await drawnTexts(1)].map(d => ({ year: d.texts.filter(x => /^\d{4}$/.test(x.text)), left: d.left, line: d.line }));
        const ok = r.every(d => d.year.length === 1 && d.year[0].text === '2025' && /bold/.test(d.year[0].font) && d.year[0].align === 'right'
            && d.year[0].x <= d.left && d.year[0].x - d.year[0].w >= 0 && Math.abs(d.year[0].y - d.line) < 0.5);
        return ok ? true : JSON.stringify(r);
    });
    // (graph gi from start to end, ticked by month — its labels as Chart.js gives them)
    const sixMonths = (gi, start, end) => t.E(`(()=>{ const c=graphAt(${gi}).chart, tm=c.options.scales.xAxes[0].time;
        Object.assign(tm, { min: '${start}', max: '${end}', unit: 'month', stepSize: 1 }); c.update(0); })()`);
    const firstLabel = gi => t.E(`(()=>{ const c=graphAt(${gi}).chart, xs=c.scales[c.options.scales.xAxes[0].id], k=xs.getTicks().findIndex((k,i)=>k.label!=null && xs.getPixelForTick(i)>=c.chartArea.left-1); return k<0?null:String(xs.getTicks()[k].label); })()`);
    await t.step('a month axis whose year changes after its left end (25 Dec 2025): its year 2026 on the axis, the margin\'s 2025 — the left end\'s', async () => {
        await sixMonths(0, '2025-12-25T00:00:00', '2026-06-25T00:00:00');
        const year = (await drawnTexts(0)).texts.filter(x => /^\d{4}$/.test(x.text)).map(x => x.text).sort().join(), first = await firstLabel(0);
        return year === '2025,2026' && first === '2026' ? true : JSON.stringify({ year, first });
    });
    await t.step('a month axis starting with its year (1 Jan 2026): the year at its left end, none in the margin — never twice side by side', async () => {
        await sixMonths(0, '2026-01-01T00:00:00', '2026-07-01T00:00:00');
        const year = (await drawnTexts(0)).texts.filter(x => /^\d{4}$/.test(x.text)).map(x => x.text).join(), first = await firstLabel(0);
        return year === '2026' && first === '2026' ? true : JSON.stringify({ year, first });
    });
    await t.step('no room — a card so narrow its Y labels are inside the plot: no year, on its curves\' graph nor its timeline (its rows\' names above them)', async () => {
        await t.E(`(()=>{ document.body.style.width='260px'; document.getElementById('host').style.width='260px'; })()`); await t.wait(1500);
        const r = [await drawnTexts(0), await drawnTexts(1)].map(d => d.texts.filter(x => /^\d{4}$/.test(x.text)).map(x => x.text).join());
        return r[0] === '' && r[1] === '' ? true : JSON.stringify(r);
    });
    done(await t.close());
    t = await yearCard({ showTimeLabels: false });
    await t.wait(1500);
    await t.step('no time labels (showTimeLabels: false): no year', async () => {
        const r = (await drawnTexts(0)).texts.filter(x => /^\d{4}$/.test(x.text)).map(x => x.text).join();
        return r === '' ? true : r;
    });
    done(await t.close());

    // ── The tooltip's size: full, compact, slim — auto as the card's width says ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [
            { entity: 'sensor.power', name: 'Météo-France Villeveyrac Temperature (Filtered)' },
            { entity: 'sensor.rain', name: 'Météo-France Villeveyrac Temperature' }] }] }),
        { mock: { series: true }, clock: '2026-10-19T18:19:00+02:00', timezone: 'Europe/Paris' });
    await t.wait(1500);
    const tipAt = (w) => t.E(`(async()=>{ el.style.display='block'; el.style.width='${w}'; await new Promise(r=>setTimeout(r,400));
        const I=el.instance, c=graphAt(0).chart, cb=c.options.tooltips.callbacks, ds=c.data.datasets[0], i=Math.floor(ds.data.length/2);
        const it={ datasetIndex:0, index:i, xLabel:'X', yLabel:ds.data[i].y };
        return { size: I.tooltipSize(graphAt(0).graphConfig), title: cb.title([it], c.data), label: cb.label(it, c.data), firstOnly: !!c.options.tooltips.hecFirstOnly }; })()`);
    await t.step('auto, a large screen (600 px or more): full — the source and the time, the whole name and the value', async () => {
        const r = await tipAt('');
        return r.size === 'full' && r.title === 'History: X' && /^Météo-France Villeveyrac Temperature \(Filtered\): /.test(r.label) && !r.firstOnly ? true : JSON.stringify(r);
    });
    await t.step('auto, a small screen (300 to 600 px): compact — the time alone, the name at its shortest, the value', async () => {
        const r = await tipAt('450px');
        return r.size === 'compact' && r.title === 'X' && /^Temperature \(Filtered\): /.test(r.label) && !r.firstOnly ? true : JSON.stringify(r);
    });
    await t.step('auto, a narrow card (under 300 px): slim — no title, the first value alone, its time without its date (one day shown, the hours on the X axis) and its value', async () => {
        const r = await tipAt('280px');
        return r.size === 'slim' && r.title === '' && /^\d\d?:\d\d(:\d\d)?(\s?[ap]m)?\u00a0\u00a0-?[\d.,]+ /i.test(r.label) && r.firstOnly ? true : JSON.stringify(r);
    });
    await t.step('slim: one value only, whatever the tooltip behavior (all) — a hover shows the first point alone', async () => {
        const r = await t.E(`(()=>{ const c=graphAt(0).chart; c.data.datasets.forEach(d=>d.hecTooltip='all'); c.update(0);
            const m=c.getDatasetMeta(0).data, p=m[Math.floor(m.length/2)]._view, b=c.canvas.getBoundingClientRect();
            return c._hecHoverElements({ x:p.x, y:p.y }).length; })()`);
        return r === 1 ? true : JSON.stringify(r);
    });
    await t.step('tooltip.size set: the same at every width', async () => {
        await t.E(`(()=>{ graphAt(0).graphConfig.tooltipSize='compact'; })()`);
        const a = await tipAt(''), b = await tipAt('280px');
        await t.E(`(()=>{ graphAt(0).graphConfig.tooltipSize='auto'; el.style.width=''; })()`);
        return a.size === 'compact' && b.size === 'compact' && !b.firstOnly ? true : JSON.stringify({ a, b });
    });
    done(await t.close());

    // ── Dark mode, language ──
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { dark: true, language: 'fr' } });
    await t.step('dark theme: light labels on the graphs', async () => {
        const c = await t.E(`[el.instance.ui.darkMode, graphAt(0).chart.options.scales.yAxes[0].ticks.fontColor]`);
        return !!c[0] && /9b9b9b|155, ?155, ?155/i.test(String(c[1])) ? true : JSON.stringify(c);
    });
    await t.step('Home Assistant switched to light, then back to dark: the labels and the grid in the new theme\'s colors each time', async () => {
        const look = () => t.E(`(()=>{ const o = graphAt(0).chart.options.scales.yAxes[0]; return [el.instance.ui.darkMode, String(o.ticks.fontColor), String(o.gridLines.color)]; })()`);
        await t.E('MOCK.dark = false; el.hass = mkHass()'); await t.wait(1200); const light = await look();
        await t.E('MOCK.dark = true; el.hass = mkHass()'); await t.wait(1200); const dark = await look();
        const isLight = c => !c[0] && /#333|51, ?51, ?51/.test(c[1]) && /0, ?0, ?0, ?0\.1/.test(c[2]), isDark = c => c[0] && /9b9b9b|155, ?155, ?155/i.test(c[1]) && /255, ?255, ?255, ?0\.1/.test(c[2]);
        return isLight(light) && isDark(dark) ? true : JSON.stringify({ light, dark });
    });
    await t.step('Home Assistant switched to light, the card\'s background fading from dark to light (ha-card: 0.3 s): the light theme\'s colors once it\'s light — not kept dark by the frame after the switch', async () => {
        const look = () => t.E(`(()=>{ const o = graphAt(0).chart.options.scales.yAxes[0]; return [el.instance.ui.darkMode, String(o.ticks.fontColor), String(o.gridLines.color)]; })()`);
        await t.E(`(()=>{ const c=el.querySelector('#maincard'); c.style.transition='none'; c.style.backgroundColor='rgb(28, 28, 28)'; c.offsetWidth; c.style.transition='all 0.3s ease-out'; })()`);
        const dark = await look();
        await t.E(`(()=>{ el.querySelector('#maincard').style.backgroundColor='rgb(255, 255, 255)'; MOCK.dark = false; el.hass = mkHass(); })()`); await t.wait(1200);
        const light = await look();
        await t.E(`(()=>{ const c=el.querySelector('#maincard'); c.style.transition=''; c.style.backgroundColor=''; MOCK.dark = true; el.hass = mkHass(); })()`); await t.wait(1200);
        const isLight = c => !c[0] && /#333|51, ?51, ?51/.test(c[1]) && /0, ?0, ?0, ?0\.1/.test(c[2]);
        return dark[0] && isLight(light) ? true : JSON.stringify({ dark, light });
    });
    await t.step('dark theme: the entity selector in the theme\'s colors, not the browser\'s white field', async () => {
        const c = await t.E(`(()=>{ const s=getComputedStyle(el.querySelector('#b7_0')); return [s.backgroundColor, s.color]; })()`);
        return !/255, ?255, ?255/.test(c[0]) ? true : JSON.stringify(c);
    });
    await t.step('French, the card narrowed: the date shortened first, the range ("1 Jour") only once the short date and the whole range don\'t fit', async () => {
        const r = [];
        for( const w of [700, 600, 500, 450, 420, 400, 380, 360, 340, 320, 300, 280, 270, 260] ) {
            await t.E(`(()=>{ el.style.display='block'; el.style.width='${w}px'; })()`); await t.wait(300);
            r.push(await t.E(`[${w}, el.instance._toolbarForm[0], el.querySelector('#by_0 span').style.maxWidth, el.querySelector('#dr_0').getBoundingClientRect().top - el.querySelector('#dl_0').getBoundingClientRect().top > 10]`));
        }
        await t.E(`el.style.width=''`); await t.wait(300);
        const forms = r.map(x => x[1]);
        // (the range on a line of its own — the card too narrow for both side by side —: its whole name)
        const ok = forms.every((f, k) => k === 0 || f >= forms[k - 1]) && forms.includes(1) && r.every(x => x[2] === ( x[1] === 2 && !x[3] ? '3.75em' : '6.25em' ));
        return ok ? true : JSON.stringify(r);
    });
    await t.step('French: the menus are in French', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300); await t.E(`el.instance._openFirstSubmenu(el.instance._optionsMenu(0), 'export')`); await t.wait(200);
        const txt = await t.E(`el.querySelector('#eo_0_csv')?.textContent`);
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300);
        return /^Historiques \(\d+\)$/.test(txt ?? '') ? true : JSON.stringify(txt);
    });
    done(await t.close());

    // ── The entity selector sized from its list: the layout chosen from the width 90 % of its
    // lines need, the field then as wide as the room, up to the width every line needs; the
    // menu as wide as the field, a line too long shortened (else on two lines) ──
    const _st = (k, name, val) => ({ entity_id: 'sensor.l' + k, state: val, last_changed: new Date().toISOString(), last_updated: new Date().toISOString(), attributes: { friendly_name: name } });
    const LISTS = {
        short: Object.fromEntries(['Salon', 'Cuisine', 'Bureau', 'Entrée', 'Garage'].map((n, k) => ['sensor.l' + k, _st(k, n, String(k))])),
        // (a realistic installation: names from usual Home Assistant patterns, a device's name
        // in front of some of them, a few much longer)
        real: (() => { const r = {}, rooms = ['Salon', 'Cuisine', 'Chambre parents', 'Bureau', 'Salle de bain', 'Garage', 'Jardin', 'Piscine'],
            things = ['Température', 'Humidité', 'Luminosité', 'Mouvement', 'Porte', 'Lampe', 'Prise', 'Volet', 'Puissance', 'Énergie', 'Batterie', 'Signal Wi-Fi'],
            devs = ['Shelly Plus 1PM ', 'Aqara ', 'Zigbee2MQTT ', 'Philips Hue ']; let k = 0;
            for( const room of rooms ) for( const th of things ) { r['sensor.l' + k] = _st(k, ( k % 5 === 0 ? devs[k % 4] : '' ) + room + ' ' + th + ( k % 9 === 0 ? ' (Filtered)' : '' ), String(k % 50)); k++; }
            for( const n of ['Shelly Pro 3EM Compteur Général Maison Phase A Puissance Active', 'Météo-France Villeveyrac Probabilité de pluie dans la prochaine heure'] ) { r['sensor.l' + k] = _st(k, n, '1'); k++; }
            return r; })(),
    };
    for( const [ln, states] of Object.entries(LISTS) ) {
        // (the selector lists devices: each name a device's, holding its entity)
        const _ids = Object.keys(states), _dev = id => 'd' + id.slice('sensor.l'.length);
        t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, language: 'fr', extraStates: states,
            entities: Object.fromEntries(_ids.map(id => [id, { entity_id: id, device_id: _dev(id) }])), devices: Object.fromEntries(_ids.map(id => [_dev(id), { name: states[id].attributes.friendly_name }])) } });
        for( const w of [344, 480, 683, 1000, 1600] ) {
            await t.page.setViewportSize({ width: w + 20, height: 900 });
            await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(1200);
            await t.step(`the selector, ${ln} names, a ${w} px card: on the date's line when 90 % of its lines fit there, as wide as the room up to every line's width; its menu as wide, its lines fitted, none twice, nothing out of the card`, async () => {
                const p = await t.E(`(()=>{ const r=el.querySelector('#b7_0').getBoundingClientRect(); return {x:r.left+10,y:r.top+r.height/2}; })()`);
                await t.page.mouse.click(p.x, p.y); await t.wait(800);
                const r = await t.E(`(()=>{ const I=el.instance, q=s=>el.querySelector(s), card=q('#maincard').getBoundingClientRect(), f=q('#b7_0').getBoundingClientRect(),
                    dl=q('#dl_0').getBoundingClientRect(), dr=q('#dr_0').getBoundingClientRect(), bo=q('#bo_0').getBoundingClientRect(), es=q('#es_0'), m=es.getBoundingClientRect(), W=I.entityLineWidths();
                    // (a line's lines: its text's, counted by their tops — never by its height, a symbol from another font, ▸, making a line taller)
                    const lines=[...es.children];
                    return { most: W.most, all: W.all, buttons: q('#bo_0').offsetWidth + q('#bd_0').offsetWidth, bar: q('#tb_0').clientWidth, field: Math.round(f.width), oneLine: Math.abs(f.top-dl.top) < 20 && f.left > dl.right && f.right < dr.left,
                        // (the room between the date and the range, the middle column centered — as the toolbar lays it
                        // out: card-toolbar.js roomA — the date's and the range's widths as it measures them, their
                        // margins, the two buttons, their gaps to the field and its padding, 2 + 2 × 10 px)
                        gap: Math.round(q('#tb_0').clientWidth - 2 * ( ( d => Math.max(d.dlwNow, d.drwNow) )(I._fitDateForm(0, q('#tb_0').clientWidth, q('#dl_0'), q('#dr_0'), q('#bx_0'), q('#by_0 span'))) + Math.max(...[q('#dl_0'), q('#dr_0')].map(e => { const c=getComputedStyle(e); return parseFloat(c.marginLeft)+parseFloat(c.marginRight); })) )
                            - q('#bo_0').offsetWidth - q('#bd_0').offsetWidth - 20 - 2), menu: Math.round(m.width), out: f.right > card.right + 1 || m.right > card.right + 1 || f.left < card.left - 1,
                        twice: lines.length - new Set(lines.map(a=>a.textContent)).size, tall: lines.filter(a => { const r=document.createRange(); r.selectNodeContents(a); return new Set([...r.getClientRects()].map(q => Math.round(q.top))).size > 2; }).length,
                        short: lines.filter(a => a.textContent !== a.dataset.name + a.dataset.tail).map(a => a.dataset.name).slice(0, 1) }; })()`);
                await t.page.keyboard.press('Escape'); await t.page.mouse.click(2, 2); await t.wait(200);
                const _layout = r.oneLine ? r.gap >= r.most - 10 : r.gap < r.most + 10;
                const _width = r.field <= r.all + 4 && ( r.field >= r.all - 4 || r.field >= Math.min(r.most, r.bar - r.buttons - 2) - 4 );
                return r.most > 0 && _layout && _width && Math.abs(r.menu - r.field) <= 2 && !r.out && !r.twice && !r.tall ? true : JSON.stringify(r);
            });
        }
        if( ln === 'real' ) await t.step('the widths its list needs and its lines\' shorter forms kept on this device: the field sized from them, reading "Loading…", before the list is built again; the forms ready before the menu opens', async () => {
            const r = await t.E(`(()=>{ const I=el.instance, k=Object.keys(localStorage).find(k=>k.startsWith('history-explorer_selector_') && !k.includes('_forms_'));
                const saved=k && JSON.parse(localStorage.getItem(k)), now=I.entityLineWidths();
                const fk=Object.keys(localStorage).find(k=>k.startsWith('history-explorer_selector_forms_')), f=fk && JSON.parse(localStorage.getItem(fk));
                const forms = f && Object.values(f)[0];
                const L=I._entityList; I._entityList=null; I._listState='loading'; I.insertUIHtmlText(0); const before=I.entityLineWidths(), ph=el.querySelector('#b7_0').placeholder;
                I._entityList=L; I._listState='ready'; I.insertUIHtmlText(0);
                return { saved, now, before, ph, after: el.querySelector('#b7_0').placeholder, forms, ready: !!I._entityList.forms }; })()`);
            return r.saved && r.saved.all >= r.saved.most && r.saved.most > 0 && JSON.stringify(r.saved) === JSON.stringify(r.now) && JSON.stringify(r.before) === JSON.stringify(r.saved)
                && /^(Loading|Chargement)…$/.test(r.ph) && r.after !== r.ph
                && typeof r.forms?.name === 'string' && Array.isArray(r.forms.forms) && r.ready ? true : JSON.stringify(r);
        });
        if( ln === 'real' ) await t.step('an entity whose name is longer than the field, at 344 px, still found by its full name: its type\'s line kept', async () => {
            await t.page.setViewportSize({ width: 364, height: 900 });
            await t.E(`(()=>{ document.body.style.width='344px'; document.getElementById('host').style.width='344px'; })()`); await t.wait(1200);
            const p = await t.E(`(()=>{ const r=el.querySelector('#b7_0').getBoundingClientRect(); return {x:r.left+10,y:r.top+r.height/2}; })()`);
            await t.page.mouse.click(p.x, p.y); await t.wait(300);
            // (the entity of the longest full name)
            const id = await t.E(`selAll(0).sort((a, b) => el.instance.nameByMode(b, 'full').length - el.instance.nameByMode(a, 'full').length)[0]`);
            const full = await t.E(`el.instance.nameByMode(${JSON.stringify(id)}, 'full')`);
            await t.page.keyboard.type(full); await t.wait(400);
            const shown = await t.E(`selShown(0)`);
            return shown.includes(id) ? true : JSON.stringify({ id, full, shown: shown.slice(0, 5) });
        });
        done(await t.close());
    }

    // ── Timelines and arrowlines: their rows moved down when they fill the graph, clear of the
    // icons at its top; a numeric state in its unit ──
    {
        const t = await openCard(card({ statistics: { enabled: false }, graphs: [
            { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }, { entity: 'climate.salon' }] },
            { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] },
            { type: 'arrowline', entities: [{ entity: 'sensor.wind' }, { entity: 'sensor.wind_rad' }, { entity: 'sensor.wind_grad' }] },
            { type: 'timeline', entities: [{ entity: 'sensor.tank' }, { entity: 'sensor.days_to_watering' }] }] }), { height: 1100 });
        await t.step('3 rows filling the graph — a timeline, an arrowline —: moved down by 5 px, the graph 5 px higher; a single row: as it was', async () => {
            const r = await t.E(`[0, 1, 2].map(i => { const c = graphAt(i).chart; return [c.height, c.chartArea.top]; })`);
            return JSON.stringify(r) === JSON.stringify([[171, 11], [130, 6], [189, 11]]) ? true : JSON.stringify(r);
        });
        await t.step('a timeline of numbers: each state in its unit, in its row and in its tooltip; a state that isn\'t a number as it is', async () => {
            const r = await t.E(`(()=>{ const c = graphAt(3).chart, I = el.instance, f = c.options.elements.textFunction, ds = c.data.datasets;
                return { row: f('800', ds, 0), tip: I._tooltipValue('timeline', ds[0], { index: 0 }), state: f('on', graphAt(1).chart.data.datasets, 0) }; })()`);
            return r.row === '800 L' && /^\d+(\.\d+)? L$/.test(r.tip) && r.state === 'on' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The data shaped before it's drawn: process, stateMap, valueFactor, netBars (a known history
    // for each: MOCK.rows, [seconds ago, state]) ──
    {
        const H = 3600;
        const t = await openCard(card({ defaultTimeRange: '24', statistics: { enabled: false }, graphs: [
            { type: 'timeline', entities: [{ entity: 'sensor.power', process: 'state > 300 ? "high" : "low"' }] },
            { type: 'line', entities: [{ entity: 'climate.salon', stateMap: [{ value: 'off', label: 'Off' }, 'heat', 'cool'] }] },
            { type: 'line', entities: [{ entity: 'sensor.power_kw', valueFactor: -3 }] },
            { type: 'bar', entities: [{ entity: 'sensor.net_energy', netBars: true }, { entity: 'sensor.energy' }] }] }),
            { height: 1400, mock: { rows: {
                'sensor.power': [[10*H, '100'], [6*H, '400'], [2*H, '200']],
                'sensor.power_kw': [[10*H, '400'], [2*H, '800']],
                'climate.salon': [[10*H, 'off'], [8*H, 'heat'], [6*H, 'cool'], [2*H, 'off']],
                'sensor.net_energy': [[10*H, '10'], [8*H, '12'], [6*H, '11'], [4*H, '15']],
                'sensor.energy': [[10*H, '10'], [8*H, '12'], [6*H, '11'], [4*H, '15']] } } });
        await t.wait(1500);
        const ds = (gi, k) => `graphAt(${gi}).chart.data.datasets[${k}]`;
        await t.step('process: each state as the expression gives it — a power shown as a timeline of "low" / "high"', async () => {
            const r = await t.E(`${ds(0, 0)}.data.map(d => d[2])`);
            return JSON.stringify(r) === JSON.stringify(['low', 'high', 'low']) ? true : JSON.stringify(r);
        });
        await t.step('stateMap: a text state drawn at its place in the list (off 0, heat 1, cool 2), its label in the tooltip', async () => {
            const r = await t.E(`({ y: ${ds(1, 0)}.data.map(p => p.y), tip: [0, 1, 2].map(y => el.instance._tooltipValue('line', ${ds(1, 0)}, { index: 0, yLabel: y }).trim()) })`);
            return JSON.stringify(r.y.filter((y, i) => y !== r.y[i - 1])) === '[0,1,2,0]' && JSON.stringify(r.tip) === '["Off","heat","cool"]' ? true : JSON.stringify(r);
        });
        await t.step('valueFactor -3: the values divided by 1000, their unit unchanged (400 kW → 0.4 kW), written in the best multiple: 400 W', async () => {
            const r = await t.E(`({ y: [...new Set(${ds(2, 0)}.data.map(p => p.y))], tip: el.instance._tooltipValue('line', ${ds(2, 0)}, { index: 0, yLabel: 0.4 }) })`);
            return JSON.stringify(r.y) === '[0.4,0.8]' && r.tip === '400 W' ? true : JSON.stringify(r);
        });
        await t.step('netBars: a total that goes down drawn as a negative bar (10, 12, 11, 15 → +2, −1, +4); without it, a decrease is a reset — no negative bar', async () => {
            const r = await t.E(`[0, 1].map(k => ${ds(3, 'k')}.data.map(p => Math.round((p.y ?? p) * 100) / 100).filter(v => v !== 0))`);
            return JSON.stringify(r) === '[[2,-1,4],[2,4]]' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── A state without a value on a curve — unavailable, or a text state its stateMap doesn't list:
    // the curve goes over it by default; a gap there with showUnavailable, showMissingState ──
    {
        const H = 3600;
        const rows = { 'sensor.power_kw': [[10*H, '400'], [6*H, 'unavailable'], [2*H, '800']],
                       'climate.salon': [[10*H, 'off'], [6*H, 'dry'], [2*H, 'heat']] };
        const graphs = [{ type: 'line', entities: [{ entity: 'sensor.power_kw', lineMode: 'stepped' }] },
                        { type: 'line', entities: [{ entity: 'climate.salon', lineMode: 'stepped', stateMap: ['off', 'heat'] }] }];
        // (each curve's points: hours ago, value — null: the curve broken there)
        const points = t => t.E(`[0, 1].map(gi => graphAt(gi).chart.data.datasets[0].data.map(p => Math.round((Date.now() - p.x) / 36e5) + 'h:' + p.y).join(' '))`);
        const open = opts => openCard(card({ defaultTimeRange: '24', statistics: { enabled: false }, graphs, ...opts }), { height: 900, mock: { rows } });
        const gap = s => /6h:\S+ 6h:null/.test(s);
        const over = s => !/null/.test(s);
        const t = await open({});
        await t.wait(1500);
        await t.step('showUnavailable, showMissingState: false by default, the curve over the state without a value; true, a gap there — the value before held until it, each option for its own states', async () => {
            const byDefault = await points(t), r = { byDefault };
            for( const [k, opts] of [['unavailable', { showUnavailable: true }], ['missing', { showMissingState: true }]] ) {
                const o = await open(opts); await o.wait(1500); r[k] = await points(o); await o.close();
            }
            return over(byDefault[0]) && over(byDefault[1]) && gap(r.unavailable[0]) && over(r.unavailable[1]) && over(r.missing[0]) && gap(r.missing[1]) ? true : JSON.stringify(r);
        });
        await t.step('showUnavailable, showMissingState: at every level, the most precise one wins — on an entity, in entityOptions, on an item, beside a group; false on an entity, the card\'s true', async () => {
            const [a, b] = graphs, r = {}, on = { showUnavailable: true, showMissingState: true }, off = { showUnavailable: false, showMissingState: false };
            const of = (g, o) => ({ ...g, entities: [{ ...g.entities[0], ...o }] });
            for( const [k, opts, ok] of [['entity', { graphs: [of(a, on), of(b, on)] }, gap], ['entityOptions', { entityOptions: { 'sensor.power_kw': on, 'climate.salon': on } }, gap], ['item', { graphs: [{ ...a, options: on }, { ...b, options: on }] }, gap],
                ['group', { graphs: [{ group: [a, b], ...on }] }, gap], ['off', { ...on, graphs: [of(a, off), of(b, off)] }, over]] ) {
                const o = await open(opts); await o.wait(1500); const p = await points(o); await o.close(); if( !p.every(ok) ) r[k] = p;
            }
            return Object.keys(r).length ? JSON.stringify(r) : true;
        });
        done(await t.close());
    }

    // ── What the card worked out kept: a card made again on the same page (Home Assistant
    // drawing the dashboard again) takes its cache back; a page loaded again (the app sent to
    // the background, its page dropped) keeps its probes and its Y axes ──
    t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyStep: 60 } });
    await t.wait(4000);
    await t.step('the card made again on the same page: its cache taken back — nothing of the window asked again but what came since (today\'s), no probe; the curve drawn at once', async () => {
        const r = await t.E(`(async()=>{ const n0 = __ws.length, old = el, made = Date.now(); old.remove();
            const el2 = document.createElement('history-explorer-card'); el2.setConfig(window.CFG); document.getElementById('host').appendChild(el2); el2.hass = mkHass();
            window.el = el2; window.hassTargets = [el2];
            await new Promise(r => setTimeout(r, 800));
            const n = el2.instance.graphs[0]?.chart.data.datasets[0]?.data.length ?? 0;
            await new Promise(r => setTimeout(r, 2500));
            // (the window's — the background widening its sides aside); what came since: the history
            // from when it was last asked (seconds before), a statistics' period from its last one (an
            // hour at most) — never at a day's boundary: the same at any time of the day
            const t0 = Date.parse(el2.instance.startTime), w = __ws.slice(n0).filter(w => /during_period/.test(w.type) && ( w.end ? Date.parse(w.end) : Date.now() ) > t0);
            const before = (x, ms) => Date.parse(x.start) < made - ms;
            return { n, asked: w.map(x => [x.type[0], x.period, x.start]), old: w.filter(x => before(x, 3600e3 + 60e3)).length,
                     probe: w.filter(x => /^history/.test(x.type) && before(x, 2 * 60e3)).length }; })()`);
        return r.n > 100 && r.old === 0 && r.probe === 0 ? true : JSON.stringify(r);
    });
    await t.step('the page loaded again: the probes\' verdicts kept on this device (a day) — no probe asked —, the Y axis as it was', async () => {
        const before = await t.E(`({ y: yRange(0), name: window.CFG.cardName, kept: !!localStorage.getItem('history-explorer_probes') })`);
        await t.page.addInitScript(c => { window.CFG = c; }, card({ defaultTimeRange: '7d', statistics: { enabled: true }, cardName: before.name, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }));
        await t.page.reload(); await t.wait(4000);
        const r = await t.E(`(()=>{ const w = __ws.filter(w => /during_period/.test(w.type)); return { first: w[0] ? [w[0].type[0], w[0].period] : null, y: yRange(0) }; })()`);
        return before.kept && r.first && r.first[0] === 'r' && r.y.join() === before.y.join() ? true : JSON.stringify({ before, r });
    });
    await t.step('a new version of the card: what it worked out let go (the probes\' verdicts, the Y axes), the user\'s choices kept; its title "(new)" after its version, that first load only', async () => {
        const name = await t.E('window.CFG.cardName'), cfg = card({ defaultTimeRange: '7d', statistics: { enabled: true }, cardName: name, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] });
        const header = () => t.E(`el.querySelector('ha-card').getAttribute('header')`);
        const first = await header();
        // (what an older version worked out: a verdict, a card's axes — marked; and a choice)
        await t.E(`(()=>{ localStorage.setItem('history-explorer-version', '1.0.0'); localStorage.setItem('history-explorer-gestures', JSON.stringify({ kept: 1 }));
            localStorage.setItem('history-explorer_probes', JSON.stringify({ 'sensor.zzz': { fine: true, hour: true, at: Date.now() } })); localStorage.setItem('history-explorer_yaxes_zzz', '{}'); })()`);
        await t.page.addInitScript(c => { window.CFG = c; }, cfg);
        await t.page.reload(); await t.wait(300);
        const after = await t.E(`({ probes: /zzz/.test(localStorage.getItem('history-explorer_probes') ?? ''), axes: localStorage.getItem('history-explorer_yaxes_zzz'),
            gestures: localStorage.getItem('history-explorer-gestures'), card: Object.keys(localStorage).some(k => k.startsWith('history-explorer_card_')), version: localStorage.getItem('history-explorer-version') })`);
        const updated = await header();
        await t.page.reload(); await t.wait(1500);
        const next = await header();
        const ok = !/new/.test(first ?? '') && !after.probes && after.axes === null && after.gestures && after.card && after.version !== '1.0.0'
            && / \(new\)$/.test(updated ?? '') && !/new/.test(next ?? '');
        return ok ? true : JSON.stringify({ first, after, updated, next });
    });
    await t.step('the page loaded again, the same card, its curve drawn 100 times larger (scale): its own axis — never the one kept for the curve as it was', async () => {
        const name = await t.E('window.CFG.cardName'), before = await t.E('yRange(0)');
        await t.page.addInitScript(c => { window.CFG = c; }, card({ defaultTimeRange: '7d', statistics: { enabled: true }, cardName: name, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', scale: 100 }] }] }));
        await t.page.reload(); await t.wait(4000);
        // (in its axis' unit: 100 times larger, kW rather than W — the axis' unit written for a person)
        const y = await t.E('yRange(0)'), unit = await t.E(`graphAt(0).chart.options.scales.yAxes[0].scaleLabel.labelString`);
        return y[1] * ( unit === 'kW' ? 1000 : 1 ) >= 50 * before[1] ? true : JSON.stringify({ before, y, unit });
    });
    done(await t.close());
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true }, clock: new Date().toISOString() });
    await t.wait(3000);
    // (a card of the same name made on the page, its config cfg)
    const another = cfg => `(()=>{ const e = document.createElement('history-explorer-card'); e.setConfig(${cfg}); document.getElementById('host').appendChild(e); e.hass = mkHass(); return e; })()`;
    await t.step('another card of the same name, other curves (its YAML): a cache of its own — never the first one\'s', async () => {
        const r = await t.E(`(async()=>{ const e = ${another(`{ ...window.CFG, graphs: [{ type: 'line', entities: [{ entity: 'sensor.rain' }] }] }`)};
            await new Promise(r => setTimeout(r, 1500));
            const shared = e.instance.cache.layers.history.has('sensor.power'); e.remove(); return { shared }; })()`);
        return !r.shared ? true : JSON.stringify(r);
    });
    await t.step('the card off the page more than 10 minutes: its cache let go — the card made again asks its window again', async () => {
        await t.E(`el.remove()`);
        await t.page.clock.fastForward('11:00'); await t.wait(300);
        const r = await t.E(`(async()=>{ const n0 = __ws.length, e = ${another('window.CFG')}; window.el = e; window.hassTargets = [e];
            await new Promise(r => setTimeout(r, 2500));
            const t0 = Date.parse(e.instance.startTime);
            return { whole: __ws.slice(n0).some(w => w.type === 'history/history_during_period' && Date.parse(w.start) <= t0) }; })()`);
        return r.whole ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── What a load costs: only the graphs whose entities got something drawn again, the
    // answers close together drawn once; the statistics not asked again before a new period
    // is compiled; a short part asked for all the entities at once; the history never asked
    // where Home Assistant keeps none; the history of a drag not taken for one starting late;
    // a card made again taking the one it replaces ──
    const _at1030 = () => { const d = new Date(); d.setUTCHours(10, 30, 0, 0); return d.toISOString(); };
    t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.rain' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }), { mock: { series: true }, clock: _at1030() });
    await t.wait(5000);
    await t.step('an answer for some entities: only their graphs drawn again — two close together, drawn once', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, d = () => I.graphs.map(g => g.chart.data.datasets[0].data), before = d();
            let draws = 0; const f = I.generateGraphDataFromCache; I.generateGraphDataFromCache = function(){ draws++; return f.apply(this, arguments); };
            await new Promise(r => setTimeout(r, 300)); draws = 0;
            I._drawSoon(new Set(['sensor.power'])); I._drawSoon(new Set(['sensor.rain']));
            await new Promise(r => setTimeout(r, 500)); I.generateGraphDataFromCache = f;
            const after = d(); return { draws, changed: after.map((a, k) => a !== before[k]) }; })()`);
        return r.draws === 1 && r.changed.join() === 'true,true,false' ? true : JSON.stringify(r);
    });
    await t.step('a refresh with no new hour compiled since: the hourly statistics not asked again', async () => {
        // (the window's and its sides' — the background widening them farther aside)
        const r = await t.E(`(async()=>{ const n0 = __ws.length; el.instance.refresh(); await new Promise(r => setTimeout(r, 1500)); el.instance.refresh(); await new Promise(r => setTimeout(r, 1500));
            const from = Date.parse(el.instance.startTime) - 7 * 86400e3;
            return __ws.slice(n0).filter(w => w.period === 'hour' && Date.parse(w.end) > from).map(w => [w.start, w.end]); })()`);
        return r.length === 0 ? true : JSON.stringify(r);
    });
    await t.step('the window moved back a day: the hourly statistics of the side — a short part, the same for all — in one request for the three entities', async () => {
        const n0 = await t.E('__ws.length');
        // (a day: the side beyond the history kept — '<' moves a screen less a graduation)
        await t.E(`el.instance.moveTimeWindow(+new Date(+new Date(el.instance.startTime) - 86400e3))`); await t.wait(3000);
        const r = await t.E(`__ws.slice(${n0}).filter(w => w.period === 'hour').map(w => [w.start, w.end, w.ids.length])`);
        return r.length >= 1 && r.every(w => w[2] === 3) ? true : JSON.stringify(r);
    });
    done(await t.close());
    t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyDays: 2 } });
    await t.wait(4000);
    await t.step('history kept 2 days: where it begins remembered — the window moved back (<), nothing of its history asked before it', async () => {
        const from = await t.E(`el.instance._histFrom?.get('sensor.power') ?? null`), n0 = await t.E('__ws.length');
        await t.E(`el.querySelector('#b1_0').click()`); await t.wait(3000);
        const r = await t.E(`__ws.slice(${n0}).filter(w => w.type === 'history/history_during_period').map(w => Date.parse(w.start))`);
        const kept = Date.now() - 2 * 86400e3;
        return from !== null && Math.abs(from - kept) < 3600e3 && r.every(a => a >= from - 1000) ? true : JSON.stringify({ from, kept, r });
    });
    done(await t.close());
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyStep: 3600 }, clock: _at1030() });
    await t.wait(3000);
    await t.step('the history of a part asked next to one already there (a drag): not taken for one starting late — its state there, the one in force before', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, t0 = Date.parse(I.startTime), x = { kind: 'history', ms: 0 };
            await I._ask('history', t0 - 4 * 3600e3, t0 - 2 * 3600e3, ['sensor.power'], { phase: 2 });
            await I._ask('history', t0 - 2 * 3600e3, t0, ['sensor.power'], { phase: 2 });
            return { late: I._emptyIn(x, 'sensor.power', t0 - 2 * 3600e3, t0), first: I._firstIn(x, 'sensor.power', t0 - 2 * 3600e3, t0) - ( t0 - 2 * 3600e3 ) }; })()`);
        return r.late === false && r.first === 0 ? true : JSON.stringify(r);
    });
    await t.step('the card made again on the page (its YAML the same): the one it replaces taken back — its graphs as they were, drawn at once, nothing built again', async () => {
        const r = await t.E(`(()=>{ const old = el, I = old.instance, canvas = old.querySelector('canvas'); old.remove();
            const e = document.createElement('history-explorer-card'); e.setConfig(window.CFG); document.getElementById('host').appendChild(e); e.hass = mkHass();
            window.el = e; window.hassTargets = [e];
            return { same: e.instance === I, oldLet: old.instance === null, canvas: e.querySelector('canvas') === canvas, points: e.instance.graphs[0].chart.data.datasets[0].data.length }; })()`);
        return r.same && r.oldLet && r.canvas && r.points > 10 ? true : JSON.stringify(r);
    });
    await t.step('Home Assistant\'s order — the new card made and given its states before the one it replaces is taken off the page, then put on the page —: the one it replaces taken back, never another one; one card only', async () => {
        const r = await t.E(`(()=>{ const old = el, I = old.instance, host = old.parentNode;
            const e = document.createElement('history-explorer-card'); e.setConfig(window.CFG); e.hass = mkHass();
            const before = !!e.instance;
            old.remove(); host.appendChild(e);
            window.el = e; window.hassTargets = [e];
            return { before, same: e.instance === I, oldLet: old.instance === null, points: e.instance.graphs[0].chart.data.datasets[0].data.length }; })()`);
        return !r.before && r.same && r.oldLet && r.points > 10 ? true : JSON.stringify(r);
    });
    await t.step('back on the page (the card taken back), states changed meanwhile: one refresh — not one for the take-back and another for the states', async () => {
        const r = await t.E(`(async()=>{ const old = el, host = old.parentNode;
            const e = document.createElement('history-explorer-card'); e.setConfig(window.CFG); e.hass = mkHass();
            old.remove(); host.appendChild(e); window.el = e; window.hassTargets = [e];
            const I = e.instance, f = I.refresh; let n = 0; I.refresh = function(){ n++; return f.apply(this, arguments); };
            setState('sensor.power', 777);
            await new Promise(r => setTimeout(r, 4000)); I.refresh = f; return n; })()`);
        return r === 1 ? true : String(r);
    });
    await t.step('a card of the same YAML made while the first is still on the page: a card of its own — the first one left as it is', async () => {
        const r = await t.E(`(()=>{ const e = document.createElement('history-explorer-card'); e.setConfig(window.CFG); document.getElementById('host').appendChild(e); e.hass = mkHass();
            const own = e.instance !== el.instance && !!el.querySelector('canvas'); e.remove(); return { own }; })()`);
        return r.own ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Loaded again from nothing: never from another card's cache; the window moved: its
    // large parts in Home Assistant's workers' groups ──
    t = await openCard(card({ defaultTimeRange: '30d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: Array.from({ length: 8 }, (_, k) => ({ entity: 'sensor.s' + ( k + 1 ) })) }] }),
        { mock: { series: true, clones: 8 } });
    await t.wait(5000);
    await t.step('30 days, 8 entities: the first load and the window moved back (<), its month, asked the same way — in 3 blocks from the right, each twice as long as the one before, each in 4 requests of 2 entities (Home Assistant\'s 4 workers)', async () => {
        const _blocks = n0 => t.E(`__ws.slice(${n0}).filter(w => w.period === 'hour' && ( Date.parse(w.end) - Date.parse(w.start) ) > 48 * 3600e3).slice(0, 12).map(w => [w.ids.length, ( Date.parse(w.end) - Date.parse(w.start) ) / 3600e3, w.end])`);
        const _ok = l => l.length === 12 && l.every(([n]) => n === 2) && [4, 8].every(k => Math.abs(l[k][1] / l[k - 4][1] - 2) < 0.05 && l[k][2] < l[k - 4][2]);
        const first = await _blocks(0);
        const n0 = await t.E('__ws.length');
        await t.E(`el.querySelector('#b1_0').click()`); await t.wait(3000);
        const moved = await _blocks(n0);
        return _ok(first) && _ok(moved) ? true : JSON.stringify({ first, moved });
    });
    await t.step('another card of the same YAML on the page, then this one loaded again from nothing: its window asked again — never the other card\'s cache taken', async () => {
        const r = await t.E(`(async()=>{ const e = document.createElement('history-explorer-card'); e.setConfig(window.CFG); document.getElementById('host').appendChild(e); e.hass = mkHass();
            await new Promise(r => setTimeout(r, 3000));
            const n0 = __ws.length; el.instance.reloadHistory(); await new Promise(r => setTimeout(r, 3000)); e.remove();
            return __ws.slice(n0).filter(w => w.period === 'hour').length; })()`);
        return r >= 8 ? true : String(r);
    });
    done(await t.close());

    // ── An attribute's history past the recorder's retention: never asked there again —
    // told by its entity's history ──
    t = await openCard(card({ defaultTimeRange: '7d', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'climate.salon', attribute: 'current_temperature', unit: '°C' }] }] }),
        { mock: { series: true, historyDays: 2 } });
    await t.wait(4000);
    await t.step('an attribute, history kept 2 days: where it begins remembered from its entity\'s history — the window moved back (<), nothing of it asked before', async () => {
        const id = 'climate.salon.current_temperature';
        const from = await t.E(`el.instance._histFrom?.get('${id}') ?? null`), n0 = await t.E('__ws.length');
        await t.E(`el.querySelector('#b1_0').click()`); await t.wait(3000);
        const r = await t.E(`__ws.slice(${n0}).filter(w => w.type === 'history/history_during_period').map(w => Date.parse(w.start))`);
        const kept = Date.now() - 2 * 86400e3;
        return from !== null && Math.abs(from - kept) < 3600e3 && r.every(a => a >= from - 1000) ? true : JSON.stringify({ from, kept, r });
    });
    done(await t.close());

    // ── The graphs off the screen: drawn after those on it ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: Array.from({ length: 8 }, () => ({ type: 'line', entities: [{ entity: 'sensor.power' }] })).map((g, k) => ({ ...g, entities: [{ entity: k % 2 ? 'sensor.rain' : 'sensor.power' }] })) }),
        { mock: { series: true }, height: 500 });
    await t.wait(3000);
    await t.step('8 graphs, a 500 px screen: drawn again, those on it first — the others right after, one at a time when the page is free, without a scroll; never while a gesture moves the window', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, gs = I.graphsInDisplayOrder(), last = gs[gs.length - 1], d = () => gs.map(g => g.chart.data.datasets[0].data), before = d();
            I.generateGraphDataFromCache(); const after = d();
            await new Promise(r => setTimeout(r, 1500)); const later = d();
            // (a gesture going on: the others waited for, drawn once it's over)
            I.state.drag = true; I.generateGraphDataFromCache(); const g0 = d();
            await new Promise(r => setTimeout(r, 1000)); const g1 = d();
            I.state.drag = false; await new Promise(r => setTimeout(r, 1500)); const g2 = d();
            const n = gs.length - 1;
            return { first: after[0] !== before[0], lastAtOnce: after[n] !== before[n], lastLater: later[n] !== after[n], scrolled: window.scrollY,
                     duringGesture: g1[n] !== g0[n], afterGesture: g2[n] !== g1[n], points: last.chart.data.datasets[0].data.length }; })()`);
        return r.first && !r.lastAtOnce && r.lastLater && r.scrolled === 0 && !r.duringGesture && r.afterGesture && r.points > 10 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── On the screen: a graph whose plot area — the curves' — is, at least in part, in what
    // the page shows; its legend alone isn't ──
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: Array.from({ length: 6 }, (_, k) => ({ type: 'line', entities: [{ entity: k % 2 ? 'sensor.rain' : 'sensor.power' }] })) }),
        { mock: { series: true }, height: 500 });
    await t.wait(2500);
    await t.step('a graph at the bottom of the screen: its legend alone shown — not on the screen; 4 px of its plot area shown — on it', async () => {
        const at = async above => t.E(`(async()=>{ const I = el.instance, g = I.graphsInDisplayOrder()[3], r = g.canvas.getBoundingClientRect(), p = g.chart.hecPlotRect();
            window.scrollBy(0, r.top + ${above === 'legend' ? 'p.top / 2' : 'p.top + 4'} - window.innerHeight); await new Promise(r => setTimeout(r, 400));
            return I.graphShown(g); })()`);
        const legend = await at('legend'), plot = await at('plot');
        await t.E('window.scrollTo(0, 0)');
        return legend === false && plot === true ? true : JSON.stringify({ legend, plot });
    });
    done(await t.close());

    // ── The state in force at a request's start (Home Assistant's answer, at local midnight for
    // the blocks of a day) no value of the sensor: never drawn nor exported as one; the export
    // of the history beginning with the state in force at the window's start ──
    // (in the window: before it, the value in force carried at the start of its first day — the curve begun at its edge)
    const _rows3h = Array.from({ length: 30 }, (_, k) => [5400 + 3 * 3600 * k, String(100 + 10 * k)]);   // a value every 3 h, at :30
    for( const [range, h, m] of [['3d', 12, 0], ['24h', 0, 30], ['24h', 12, 0]] ) {
        const d = new Date(); d.setUTCHours(h, m, 0, 0);
        t = await openCard(card({ defaultTimeRange: range, statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }),
            { mock: { series: true, rows: { 'sensor.power': _rows3h } }, clock: d.toISOString() });
        await t.wait(3000);
        await t.step(`${range} at ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}, a value every 3 hours (none at midnight): no point at midnight, no row of the export there; the export beginning with the state in force at the window's start`, async () => {
            const r = await t.E(`(async()=>{ const I = el.instance, t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime), mid = x => x % 86400e3 === 0 && x > t0 && x < t1;
                const pts = I.graphs[0].chart.data.datasets[0].data.map(p => +new Date(p.x)).filter(mid).length;
                const rows = ( await I.exportRows('history', ['sensor.power']) )['sensor.power'] ?? [];
                return { pts, rows: rows.filter(x => mid(x.lu * 1000)).length, first: rows.length ? rows[0].lu * 1000 - t0 : null, n: rows.length }; })()`);
            return r.pts === 0 && r.rows === 0 && r.first === 0 && r.n > 3 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The state in force at a day's start repeating the last row of the day before (the two
    // days asked apart): left out of the cache when it's merged — whatever the hour, midnight is
    // no row of the source ──
    {
        const at = x => Date.parse(x + '+01:00'), NOW = at('2026-11-14T12:00:00'), rows = [];
        for( let x = at('2026-11-13T13:00:00'); x < at('2026-11-14T00:00:00'); x += 6 * 60e3 ) rows.push([x, '20'], [x + 120e3, '0']);
        for( let x = at('2026-11-14T00:10:00'); x < at('2026-11-14T11:00:00'); x += 22 * 60e3 ) rows.push([x, '20'], [x + 120e3, '0']);
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '12h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.pulse' }] }] },
            { mock: { states: { 'sensor.pulse': { state: 0, unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.pulse': rows.map(([x, v]) => [( NOW - x ) / 1000, v]) } },
              clock: new Date(NOW).toISOString(), timezone: 'Europe/Berlin' });
        await t.wait(4000);
        await t.step('the day before held (its last row 0 at 23:56), the day asked apart (Home Assistant: 0 in force at 00:00): no row at 00:00 in the cache', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, m = ${at('2026-11-14T00:00:00')};
                const all = ( I.cache.layers.history.get('sensor.pulse')?.rows ?? [] ).map(x => +new Date(x.last_changed));
                return { midnight: all.filter(x => x === m).length, before: all.filter(x => x < m).length }; })()`);
            return r.midnight === 0 && r.before > 0 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── A column of pixels drawn as the mean of its values (issue #293): the value in force
    // after it drawn in the next column, however long it lasts — never the mean held until the
    // next point; and the columns worked out again when the plot's width changes ──
    {
        // (the issue's values, Berlin time, the page at 12:00 on 14 Nov: 30 for 2 min, then 0
        // for 80 — in a plot of 514 px over a day, a column of 168 s holds the 30 and the 0)
        const at = x => Date.parse(x + '+01:00'), NOW = at('2026-11-14T12:00:00');
        const V = [['2026-11-13T23:51:40', 10], ['2026-11-13T23:53:43', 0], ['2026-11-13T23:59:52', 1], ['2026-11-14T00:01:55', 0], ['2026-11-14T01:03:26', 30], ['2026-11-14T01:05:29', 0],
                   ['2026-11-14T02:27:31', 30], ['2026-11-14T02:29:35', 0], ['2026-11-14T02:41:53', 30], ['2026-11-14T02:43:56', 0]];
        const mock = { states: { 'sensor.pulse': { state: 0, unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.pulse': [[30 * 3600, '0'], ...V.map(([x, v]) => [(NOW - at(x)) / 1000, String(v)])] } };
        // (the card that wide from the page's start: its style put in as soon as the page has a
        // head — none yet when the page starts)
        const width = w => `document.addEventListener('readystatechange', () => { if( document.getElementById('hec-test-width') || !document.head ) return;
            const st = document.createElement('style'); st.id = 'hec-test-width'; st.textContent = 'body, #host { width: ${w}px !important; }'; document.head.appendChild(st); }, true);`;
        // (the points from 00:55 to 02:50: their time, their value)
        const pts = `graphAt(0).chart.data.datasets[0].data.filter(p => p.y !== null && +new Date(p.x) >= ${at('2026-11-14T00:55:00')} && +new Date(p.x) <= ${at('2026-11-14T02:50:00')}).map(p => [+new Date(p.x), Math.round(p.y * 100) / 100])`;
        // (the mean of 01:03:26–01:05:35 — the 30, then the 0; never the 0 in force before them —, then 0 drawn before the column of 02:27)
        const zeroAfterMean = r => r.some(([, y]) => y > 25 && y < 30) && r.some(([x, y]) => y === 0 && x > at('2026-11-14T01:05:35') && x < at('2026-11-14T02:20:00'));
        for( const mode of ['lines', 'stepped'] ) {
            t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.pulse', lineMode: mode }] }] }),
                { mock, clock: new Date(NOW).toISOString(), timezone: 'Europe/Berlin', init: width(571) });
            await t.wait(3000);
            await t.step(`${mode}: a column holding 30 for 2 min, then 0 (a plot of 514 px over a day): its mean, then 0 in the next column — never the mean held until the next point`, async () => {
                const r = { pw: await t.E('graphAt(0).chart.hecPlotWidth()'), pts: await t.E(pts) };
                return r.pw === 514 && zeroAfterMean(r.pts) ? true : JSON.stringify(r);
            });
            done(await t.close());
        }
        t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.pulse', lineMode: 'lines' }] }] }),
            { mock, clock: new Date(NOW).toISOString(), timezone: 'Europe/Berlin' });
        await t.wait(3000);
        const before = await t.E(pts);
        await t.E(`(()=>{ document.body.style.width = '571px'; document.getElementById('host').style.width = '571px'; })()`); await t.wait(2000);
        await t.step('the card narrower (a plot of 941 px, then 514): the columns worked out again — the 30 and the 0 in one, its mean, then 0', async () => {
            const r = { before, after: await t.E(pts) };
            return !before.some(([, y]) => y > 25 && y < 30) && zeroAfterMean(r.after) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Home Assistant's recorder writing late (its commit_interval): a state pushed is a row of
    // the history at its time (last_changed), known before the recorder writes it — drawn at
    // once, at its time; an answer of the history without it (not written yet) doesn't take it
    // away; once written, the history's row in its place. A state (a timeline), a value (a
    // line), an attribute alike ──
    // (the state drawn last, and since when: a timeline's last bar, a line's last run of the same value)
    const _lastOf = id => `(()=>{ const g = el.instance.graphs.find(g => g.entities.some(e => e.entity === '${id}')), d = g.chart.data.datasets[0].data;
        if( Array.isArray(d[0]) ) { const p = d[d.length - 1]; return { v: p[2], at: typeof p[0] === 'number' ? p[0] : Date.parse(p[0]) }; }
        let k = d.length - 1; while( k > 0 && d[k - 1].y === d[k].y ) k--; return { v: d[k].y, at: +new Date(d[k].x) }; })()`;
    const _lateMock = more => ({ commitInterval: 6, states: { 'remote.hub': { state: 'unavailable' }, 'sensor.late': { state: 100, unit: 'W', state_class: 'measurement' } },
                                 rows: { 'remote.hub': [[30 * 3600, 'unavailable']], 'sensor.late': [[30 * 3600, '100']] }, ...more });
    for( const [what, graph, id, set, last] of [
        ['a timeline: unavailable, then off', { type: 'timeline', entities: [{ entity: 'remote.hub' }] }, 'remote.hub', `setState('remote.hub', 'off')`, 'off'],
        ['a line: 100, then 250', { type: 'line', entities: [{ entity: 'sensor.late' }] }, 'sensor.late', `setState('sensor.late', '250')`, 250],
        ['an attribute: 20, then 23', { type: 'line', entities: [{ entity: 'climate.salon.temperature' }] }, 'climate.salon.temperature', `setState('climate.salon', 'heat', { temperature: 23 })`, 23]] ) {
        t = await openCard(card({ statistics: { enabled: false }, graphs: [graph, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }), { mock: _lateMock() });
        await t.wait(3000);
        const _t = await t.E(`(()=>{ const t = Date.now(); ${set}; return t; })()`);
        await t.wait(3500);
        await t.step(`${what}, written 6 s late: drawn at once, at its time — the refresh's answer, asked before it's written, doesn't take it away`, async () => {
            const r = { ...await t.E(_lastOf(id)), asked: await t.E(`__ws.some(x => x.type === 'history/history_during_period' && x.at > ${_t} && x.at < ${_t} + 6000)`) };
            return r.asked && String(r.v) === String(last) && Math.abs(r.at - _t) < 1000 ? true : JSON.stringify({ ...r, set: _t });
        });
        const _at = () => t.E(`(()=>{ const I = el.instance; return ( I.cache.layers.history.get('${id}')?.rows ?? [] ).filter(x => Math.abs(+new Date(x.last_changed) - ${_t}) < 1000).map(x => ({ v: x.state, live: !!x.live })); })()`);
        await t.wait(4000);
        await t.E(`setState('sensor.power2', '302')`); await t.wait(3500);   // (written since; another curve shown changing: a refresh, asked from after it)
        await t.step(`${what}: written since, the next refresh — asked from after it — keeps it: one row at its time`, async () => {
            const r = await _at();
            return r.length === 1 && String(r[0].v) === String(last) ? true : JSON.stringify(r);
        });
        await t.E(`el.instance._ask('history', ${_t} - 60e3, Date.now(), ['${id}'], { phase: 2 })`); await t.wait(1500);
        await t.step(`${what}: its time asked again once written: the history's row in its place — one row, Home Assistant's`, async () => {
            const r = await _at();
            return r.length === 1 && String(r[0].v) === String(last) && !r[0].live ? true : JSON.stringify(r);
        });
        done(await t.close());
    }
    // (an entity giving a curve its color, its state written late: the same — the color the
    // state gives drawn at once)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.late', color: { entity: 'sensor.mode', hot: 'red', cold: 'blue' } }] }] }),
        { mock: _lateMock({ states: { 'sensor.late': { state: 100, unit: 'W', state_class: 'measurement' }, 'sensor.mode': { state: 'hot' } }, rows: { 'sensor.late': [[30 * 3600, '100']], 'sensor.mode': [[30 * 3600, 'hot']] } }) });
    await t.wait(3000);
    await t.E(`setState('sensor.mode', 'cold')`); await t.wait(3500);
    await t.step('an entity giving a curve its color, its state written 6 s late: the curve colored by the new state at once', async () => {
        // (the color it ends with: its last step's — a single color, the curve's)
        const r = await t.E(`(()=>{ const d = graphAt(0).chart.data.datasets[0], s = d.colorSteps ?? []; return s.length ? s[s.length - 1].borderColor : d.borderColor; })()`);
        return r === 'blue' ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (two states pushed before the recorder writes either — 100, 250, then 100 again —: each a row)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.late' }] }] }), { mock: _lateMock() });
    await t.wait(3000);
    {
        const _t = await t.E(`(()=>{ const t = Date.now(); setState('sensor.late', '250'); return t; })()`);
        await t.wait(1000); await t.E(`setState('sensor.late', '100')`); await t.wait(3000);
        await t.step('100, 250, then 100 again, written 6 s late: the 250 between them in the history at once, at its time (shorter than a column: in the cache)', async () => {
            const r = await t.E(`(()=>{ const I = el.instance; return ( I.cache.layers.history.get('sensor.late')?.rows ?? [] ).filter(x => +x.state === 250).map(x => +new Date(x.last_changed) - ${_t}); })()`);
            return r.length === 1 && Math.abs(r[0]) < 1000 ? true : JSON.stringify(r);
        });
    }
    done(await t.close());
    // (a state set before the page opened, not written yet when the card asks the history: the
    // state Home Assistant gives the card a row too)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'timeline', entities: [{ entity: 'remote.hub' }] }] }), { mock: _lateMock({ setBefore: { 'remote.hub': [3, 'off'] } }) });
    await t.wait(1000);
    await t.step('a state set 3 s before the page opened, written 6 s late — after the card asked its history —: drawn at once, at its time', async () => {
        const r = { ...await t.E(_lastOf('remote.hub')), lc: await t.E(`Date.parse(el.instance._hass.states['remote.hub'].last_changed)`) };
        return r.v === 'off' && Math.abs(r.at - r.lc) < 1000 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (an entity the recorder doesn't keep: the states the card was given, its only history)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.new' }] }] }),
        { mock: { states: { 'sensor.new': { state: 7, unit: 'W', state_class: 'measurement' } }, notRecorded: ['sensor.new'] } });
    await t.wait(1000);
    {
        const _t = await t.E(`(()=>{ const t = Date.now(); setState('sensor.new', '8'); return t; })()`);
        await t.wait(3500);
        await t.step('an entity the recorder doesn\'t keep: the states the card was given drawn — 7, then 8 from its time', async () => {
            const r = await t.E(_lastOf('sensor.new'));
            return r.v === 8 && Math.abs(r.at - _t) < 1000 ? true : JSON.stringify({ ...r, set: _t });
        });
    }
    done(await t.close());
    // (nothing late: the states the card was given already in the answers — nothing more asked)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'timeline', entities: [{ entity: 'remote.hub' }] }, { type: 'line', entities: [{ entity: 'sensor.late' }] }] }),
        { mock: { states: { 'remote.hub': { state: 'off' }, 'sensor.late': { state: 100, unit: 'W', state_class: 'measurement' } }, rows: { 'remote.hub': [[30 * 3600, 'off']], 'sensor.late': [[30 * 3600, '100']] } } });
    await t.wait(3000);
    {
        const n0 = await t.E(`__ws.length`);
        await t.wait(6000);
        await t.step('nothing changing: no request more', async () => {
            const r = await t.E(`__ws.length - ${n0}`);
            return r === 0 ? true : JSON.stringify(r);
        });
    }
    done(await t.close());
    // (a state changed after its history was asked, before the card's first look at the states:
    // a change — the history asked again)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'timeline', entities: [{ entity: 'remote.hub' }] }] }),
        { mock: { states: { 'remote.hub': { state: 'unavailable' } }, rows: { 'remote.hub': [[30 * 3600, 'unavailable']] } } });
    await t.wait(1000);
    await t.E(`setState('remote.hub', 'off')`); await t.wait(3500);
    await t.step('a state changed after its history was asked, before the card\'s first look at the states: seen as a change — the history asked again, the new state drawn', async () => {
        const r = await t.E(`(()=>{ const d = el.instance.graphs[0].chart.data.datasets[0].data; return d[d.length - 1][2]; })()`);
        return r === 'off' ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (an entity without any history yet — made 3 s before the page opened, its first row written
    // 6 s late —: nothing told of where it begins)
    t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.new' }] }] }),
        { mock: { commitInterval: 6, states: { 'sensor.new': { state: 7, unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.new': [] }, setBefore: { 'sensor.new': [3, '7'] } } });
    await t.wait(1000);
    await t.step('an empty history (an entity\'s first rows not written yet): never taken for where its history begins — no part of it left out of the next requests: what\'s told of where it begins (an empty block ended an hour before it was asked) never after its first row', async () => {
        const r = await t.E(`({ from: el.instance._histFrom?.get('sensor.new') ?? null, first: Date.parse(el.instance._hass.states['sensor.new'].last_changed), asked: __ws.filter(w => w.type === 'history/history_during_period' && w.ids.includes('sensor.new')).length })`);
        return ( r.from === null || r.from <= r.first ) && r.asked > 0 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (the last hour's statistics that won't come — no valid number in it —: not asked again
    // once Home Assistant was seen to compile it for another entity, or the entity's own history
    // there shows no number)
    for( const [what, graphs, mock, id] of [
        ['two entities, one offline 2 hours: its hour compiled for the other', [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }],
            { series: true, statsUntil: { 'sensor.power2': 2 } }, 'sensor.power2'],
        ['one entity, unavailable for 3 hours: its history there without a number', [{ type: 'line', entities: [{ entity: 'sensor.off' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }],
            { states: { 'sensor.off': { state: 5, unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.off': [[30 * 3600, '5'], [3 * 3600, 'unavailable']] } }, 'sensor.off']] ) {
        const d = new Date(); d.setUTCHours(10, 20, 0, 0);
        t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true }, graphs }), { mock, clock: d.toISOString() });
        await t.wait(3000);
        const n0 = await t.E('__ws.length');
        for( const v of ['1', '2', '3'] ) { await t.E(`setState('binary_sensor.a', ${JSON.stringify(v === '2' ? 'off' : 'on')}); setState('sensor.power', '${400 + Number(v)}')`); await t.wait(3000); }
        // (the hour missing: 9:00 — the background asking older days meanwhile, not counted)
        const nine = d.getTime() - 80 * 60e3;
        // (three refreshes: asked again once at most — to be sure it won't come, nothing having
        // shown it when it was asked: see card-history.js _answered, _forgetToday)
        await t.step(`${what}: its last hour's statistics not asked again at each refresh`, async () => {
            const r = await t.E(`__ws.slice(${n0}).filter(w => w.type === 'recorder/statistics_during_period' && w.ids.includes('${id}') && Date.parse(w.start) <= ${nine} && Date.parse(w.end) > ${nine}).length`);
            return r <= 1 ? true : String(r);
        });
        done(await t.close());
    }
    // (an empty history for a time ended an hour before it was asked — past the recorder's
    // retention —: none before that time, never asked again)
    t = await openCard(card({ defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, historyDays: 2 } });
    await t.wait(3000);
    await t.step('an empty history for a day ended long before it was asked (history kept 2 days, a block 5 days back): where it begins remembered — nothing before it lacking any more', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, D = 86400e3, t1 = Date.now() - 5 * D; I._histFrom?.delete('sensor.power');
            await I._ask('history', t1 - D, t1, ['sensor.power'], { phase: 2 });
            return { from: I._histFrom?.get('sensor.power') ?? null, t1, lacking: I._lacking('history', 'sensor.power', t1 - 3 * D, t1).length }; })()`);
        // (the time asked: whole seconds, as Home Assistant is asked — see _ask)
        return r.from === Math.ceil(r.t1 / 1000) * 1000 && r.lacking === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (an entity made 10 minutes ago, a window of 3 days asked in blocks: the older days empty —
    // nothing before them asked again —, its first rows there all the same)
    t = await openCard(card({ defaultTimeRange: '3d', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.new' }] }] }),
        { mock: { states: { 'sensor.new': { state: 7, unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.new': [[600, '7']] } } });
    await t.wait(3000);
    await t.step('an entity made 10 minutes ago, a window of 3 days: its first value there, from its time', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, rows = ( I.cache.layers.history.get('sensor.new')?.rows ?? [] ).filter(x => !x.live); return rows.map(x => Math.round(( Date.now() - +new Date(x.last_changed) ) / 60e3)); })()`);
        return r.length && r.some(m => m >= 9 && m <= 11) ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (the hourly statistics compiled later than the card expects — STATS_LAG, 10 min —: at
    // 10:12 the 9:00 hour hasn't come; at the refresh at 10:16, once it's compiled, it's there)
    {
        const d = new Date(); d.setUTCHours(10, 12, 0, 0);
        const nine = d.getTime() - 72 * 60e3;
        t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }),
            { mock: { series: true, statsLag: 900 }, clock: d.toISOString() });
        await t.wait(3000);
        const _nine = () => t.E(`(()=>{ const I = el.instance; return ( I.cache.layers.hour.get('sensor.power')?.rows ?? [] ).some(x => +new Date(x.last_changed) === ${nine}); })()`);
        const before = await _nine();
        await t.page.clock.fastForward('04:00');
        await t.E(`setState('sensor.power2', '302')`); await t.wait(4000);   // (a curve shown changing: a refresh)
        await t.step('an hour\'s statistics compiled later than expected (Home Assistant slow, 15 min): not there at 10:12, asked again at the next refresh until they come — there at 10:16', async () => {
            const r = { before, after: await _nine() };
            return !r.before && r.after ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // (the hour compiled between the requests of two entities: the first one, asked before,
    // asked again — its row there at the next refresh, not an hour later)
    {
        const d = new Date(); d.setUTCHours(10, 12, 0, 0);
        const nine = d.getTime() - 72 * 60e3;
        t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.power2' }] }] }),
            { mock: { series: true, statsLag: 900 }, clock: d.toISOString() });
        await t.wait(3000);
        const _nine = id => t.E(`(()=>{ const I = el.instance; return ( I.cache.layers.hour.get('${id}')?.rows ?? [] ).some(x => +new Date(x.last_changed) === ${nine}); })()`);
        const before = await _nine('sensor.power');
        await t.page.clock.fastForward('04:00');
        // (only the second entity's statistics asked once the hour is compiled: the card sees it compiled)
        await t.E(`el.instance._ask('hour', ${nine} - 3600e3, Date.now(), ['sensor.power2'], { phase: 2 })`); await t.wait(1500);
        const seen = await _nine('sensor.power2');
        await t.E(`setState('sensor.power2', '303')`); await t.wait(4000);   // (a curve shown changing: a refresh)
        await t.step('an hour compiled between the requests of two entities: the one asked before asked again at the next refresh — its row there', async () => {
            const r = { before, seen, after: await _nine('sensor.power') };
            return !r.before && r.seen && r.after ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The entity lines measured in a box of no size: the page never larger, even meanwhile ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true } });
    await t.wait(1500);
    await t.step('text measured (textWidths) in a box of no size, hiding what goes past it: the widths as each text alone gives them; the page no larger while 5000 lines, some 1400 px wide, are measured', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, host = el.querySelector('#maincard'), de = document.documentElement;
            const texts = Array.from({ length: 5000 }, (_, k) => 'x'.repeat(k % 7 ? 10 : 200) + k);
            const ref = texts.slice(0, 20).map(t => { const d = document.createElement('span'); d.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden'; d.textContent = t; host.appendChild(d); const w = Math.ceil(d.getBoundingClientRect().width); d.remove(); return w; });
            const before = [de.scrollWidth, de.scrollHeight], g = window.getComputedStyle; let during = null;
            window.getComputedStyle = (...a) => { if( during === null ) during = [de.scrollWidth, de.scrollHeight]; return g(...a); };
            let w; try { w = I.textWidths(texts); } finally { window.getComputedStyle = g; }
            return { same: w.slice(0, 20).every((x, i) => Math.abs(x - ref[i]) <= 1), widest: Math.max(...w), before, during, after: [de.scrollWidth, de.scrollHeight] }; })()`);
        return r.same && r.widest > r.before[0] && JSON.stringify(r.during) === JSON.stringify(r.before) && JSON.stringify(r.after) === JSON.stringify(r.before) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The card in a grid or a flex (a layout card's — custom:grid-layout), inside Home
    // Assistant's card wrapper (hui-card) as there: it follows a wider screen and a narrower
    // one, its graphs with it ──
    for( const layout of ['grid', 'flex'] ) {
        const css = layout === 'grid' ? '#host{display:grid;grid-template-columns:1fr}' : '#host{display:flex}#host>*{flex:1 1 auto}';
        t = await openCard(card({ statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }),
            { height: 700, mock: { series: true }, init: `document.addEventListener("DOMContentLoaded",()=>{ const s=document.createElement("style"); s.textContent=${JSON.stringify(css)}; document.head.appendChild(s); });` });
        await t.E(`(()=>{ const w = document.createElement('hui-card'); document.getElementById('host').appendChild(w); w.appendChild(el); })()`); await t.wait(1500);
        await t.step(`in a ${layout}, inside hui-card: the card widened, then narrowed — its graphs follow both ways`, async () => {
            const w = () => t.E(`[Math.round(el.instance._this.querySelector('#maincard').getBoundingClientRect().width), ...el.instance.graphs.map(g => Math.round(g.canvas.getBoundingClientRect().width))].join('/')`);
            const r = [await w()];
            for( const px of [1400, 700, 1000] ) { await t.E(`document.body.style.width='${px}px'`); await t.wait(800); r.push(await w()); }
            return r.join() === ['1000/1000/1000', '1400/1400/1400', '700/700/700', '1000/1000/1000'].join() ? true : r.join(' → ');
        });
        done(await t.close());
    }

    return { passed, failed };
};
