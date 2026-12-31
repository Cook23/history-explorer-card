// Curves of an entity's attributes: in the YAML (attribute:), from the entity selector (its
// series submenu: the value first, then the attributes), loaded with their history, kept
const { openCard } = require('./lib.cjs');

const card = (o) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...o });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    // The graphs in display order: type, then each curve's series id and its points
    const shown = t => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.type+':'+g.chart.data.datasets.map(d=>d.entity_id+'#'+d.data.length).join('+')).join(' | ')`);

    // ── In the YAML ──
    let t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'climate.salon', attribute: 'current_temperature', unit: '°C' }, { entity: 'climate.salon.temperature' }] },
        { type: 'timeline', entities: [{ entity: 'climate.salon' }, { entity: 'climate.salon', attribute: 'hvac_action' }] }] }), { mock: { series: true }, height: 900 });
    await t.wait(1500);
    await t.step('attribute: curves of an entity\'s attributes, beside its own state, each with its history', async () => {
        const v = await shown(t);
        return /^line:climate\.salon\.current_temperature#(\d+)\+climate\.salon\.temperature#\d+ \| timeline:climate\.salon#\d+\+climate\.salon\.hvac_action#\d+$/.test(v) && Number(v.match(/current_temperature#(\d+)/)[1]) > 100 ? true : v;
    });
    await t.step('named after the entity, a colon and the attribute, with its unit — set, or the one Home Assistant shows a temperature in (its unit system) — the attribute after the entity id the same', async () => {
        const v = await t.E(`el.instance.graphsInDisplayOrder()[0].chart.data.datasets.map(d=>d.name+' / '+d.unit).join(', ')`);
        return v === 'salon : Current temperature / °C, salon : Temperature / °C' ? true : v;
    });
    await t.step('their history asked once per entity in each part of the window loaded, with its attributes and every change; the states as usual', async () => {
        // (the recorded entities' request, for the selector's list, apart: it has no end)
        const r = await t.E(`(()=>{ const by={}; __ws.filter(w=>w.type==='history/history_during_period' && w.end).forEach(w=>{ (by[w.start] ??= []).push(w.ids.join()+':'+w.attributes+':'+w.allChanges); });
            return Object.values(by).map(l=>l.sort().join(' ; ')); })()`);
        return r.length && r.every(x => x === 'climate.salon:false:false ; climate.salon:true:true') ? true : JSON.stringify(r);
    });
    // (the values a curve shows exported: an attribute's own — never its entity's state —, with
    // or without the entities' attributes)
    await t.step('Export of a graph of attributes: its history counted (every attribute that may have a value in the window — in real time, its last minutes not told yet by Home Assistant; over a time all told, those with values only), the file their own values, a CSV by its type (text/csv: HA Companion names it .csv) — with the attributes asked too, the attributes shown still their own values', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, g = I.graphsInDisplayOrder()[0], file = async () => { captureSave(); I.exportFile(g.entities.map(e => e.entity)); for( let i = 0; i < 30 && !window.__saved; i++ ) await new Promise(r => setTimeout(r, 100)); return window.__saved?.text.split('\\r\\n') ?? []; };
            const _num = l => l.filter(x => /^\\d{4}-/.test(x) && !isNaN(Number(x.split(/[,;\\t]/).pop()))).length;
            const a = I.exportAvailability(g.entities.map(e => e.entity)).history, f = await file();
            const type = window.__saved?.type;
            const past = (() => { const w = [I.startTime, I.endTime]; [I.startTime, I.endTime] = w.map(x => window.HXLocal_moment(x).subtract(3, 'hour').format()); const n = I.exportAvailability(g.entities.map(e => e.entity)).history; [I.startTime, I.endTime] = w; return n; })();
            I.pconfig.cardOptions.exportAttributes = true; const fa = await file(); I.pconfig.cardOptions.exportAttributes = false;
            return { a, past, type, heads: f.filter(x => /^climate/.test(x)), num: _num(f), headsA: fa.filter(x => /^climate/.test(x)), numA: _num(fa) }; })()`);
        return r.a >= 1 && r.past === 1 && /^text\/csv/.test(r.type ?? '') && r.heads.join() === 'climate.salon.current_temperature' && r.num > 10
            && r.headsA.join() === 'climate.salon.current_temperature' && r.numA > 10 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (an attribute without a value in the window — a constant, its value recorded before it —
    // never exported, nor counted once that's certain, whatever the window's start in its day: right after midnight too)
    for( const [h, m] of [[0, 55], [12, 30]] ) {
        const d = new Date(); d.setUTCHours(h, m, 0, 0);
        t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'climate.salon', attribute: 'current_temperature', unit: '°C' }, { entity: 'climate.salon.temperature' }] }] }),
            { mock: { series: true }, height: 900, clock: d.toISOString() });
        await t.wait(2500);
        await t.step(`Export at ${String(h).padStart(2, '0')}:${m}, the window starting then: only the attributes with values within its time exported — never one whose value comes before it, the same day —, and counted, once Home Assistant has told all of it`, async () => {
            const r = await t.E(`(async()=>{ const I = el.instance, g = I.graphs[0]; captureSave(); I.exportFile(g.entities.map(e => e.entity)); for( let i = 0; i < 30 && !window.__saved; i++ ) await new Promise(r => setTimeout(r, 100));
                const past = (() => { const w = [I.startTime, I.endTime]; [I.startTime, I.endTime] = w.map(x => window.HXLocal_moment(x).subtract(3, 'hour').format()); const n = I.exportAvailability(g.entities.map(e => e.entity)).history; [I.startTime, I.endTime] = w; return n; })();
                return { a: I.exportAvailability(g.entities.map(e => e.entity)).history, past, heads: ( window.__saved?.text.split('\\r\\n') ?? [] ).filter(x => /^climate/.test(x)) }; })()`);
            return r.a >= 1 && r.past === 1 && r.heads.join() === 'climate.salon.current_temperature' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── A sub-attribute (mini-graph-card's attribute: forecast.0.temperature) ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'weather.villeveyrac', attribute: 'forecast.0.temperature' }, { entity: 'weather.villeveyrac.forecast.1.templow' }] }] }),
        { mock: { series: true }, height: 900 });
    await t.wait(1500);
    await t.step('a sub-attribute (attribute: forecast.0.temperature, or after the entity id): its curve, its history, named by each level, in the unit of its name (temperature_unit)', async () => {
        const v = await t.E(`el.instance.graphsInDisplayOrder()[0].chart.data.datasets.map(d=>d.name+' / '+d.unit+' / '+d.data.length+' / '+d.data[d.data.length-1]?.y).join(', ')`);
        return /^Villeveyrac : Forecast › 0 › Temperature \/ °C \/ [1-9]\d* \/ 23\.5, Villeveyrac : Forecast › 1 › Templow \/ °C \/ [1-9]\d* \/ 12$/.test(v) ? true : v;
    });
    done(await t.close());

    // ── A number followed by a unit; an attribute holding a curve's color ──
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'climate.salon', attribute: 'humidity' },
            { entity: 'climate.salon', attribute: 'current_temperature', color: { entity: 'climate.salon', attribute: 'hvac_action', heating: 'red', idle: 'blue' } },
            { entity: 'sensor.power', color: 'climate.salon.led_color' }, { entity: 'light.salon', attribute: 'brightness' }] }] }), { mock: { series: true }, height: 900 });
    await t.wait(1500);
    await t.step('an attribute "45.2 %": the number, in its unit — a curve', async () => {
        const r = await t.E(`(()=>{ const d=el.instance.graphsInDisplayOrder()[0].chart.data.datasets[0]; return { unit: d.unit, n: d.data.length, y: d.data.slice(0,3).map(p=>typeof p.y) }; })()`);
        return r.unit === '%' && r.n > 100 && r.y.every(x => x === 'number') ? true : JSON.stringify(r);
    });
    await t.step('a light\'s brightness, 0 to 255, in % as Home Assistant shows it', async () => {
        const r = await t.E(`(()=>{ const d=el.instance.graphsInDisplayOrder()[0].chart.data.datasets[3]; return { unit: d.unit, y: d.data[d.data.length-1].y }; })()`);
        return r.unit === '%' && Math.abs(r.y - 128 / 2.55) < 0.01 ? true : JSON.stringify(r);
    });
    await t.step('color from an attribute: thresholds on it (red heating, blue idle along the curve), or the color it holds', async () => {
        const r = await t.E(`(()=>{ const ds=el.instance.graphsInDisplayOrder()[0].chart.data.datasets;
            return { cols: [...new Set((ds[1].colorSteps ?? []).map(s=>s.borderColor))].sort().join(), led: ds[2].borderColor }; })()`);
        return r.cols === 'blue,red' && r.led === 'green' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Long-term statistics: an attribute has none ──
    t = await openCard(card({ defaultTimeRange: '1w', statistics: { enabled: true, period: 'hour' },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'climate.salon', attribute: 'current_temperature' }] }] }), { mock: { series: true, historyDays: 2 } });
    await t.wait(1500);
    await t.step('where the history ends, the statistics take over — never asked for an attribute, its curve where the history is', async () => {
        const st = await t.E(`__ws.filter(w=>w.type==='recorder/statistics_during_period').map(w=>w.ids.join())`);
        const n = await t.E(`el.instance.graphsInDisplayOrder()[0].chart.data.datasets.map(d=>d.data.length)`);
        return st.length >= 1 && st.every(x => x === 'sensor.power') && n[0] > n[1] && n[1] > 20 && !(await t.E('logs')).length ? true : JSON.stringify({ st, n, logs: await t.E('logs') });
    });
    done(await t.close());

    // ── A device's two entities: one opening its display types, the other its attributes ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }), { mock: { series: true, entities: { 'sensor.power2': { entity_id: 'sensor.power2', device_id: 'd_ecowitt' } } }, height: 1100 });
    await t.wait(800);
    await t.step('an entity\'s display types open, their title over them framed as it would be added; then the other entity, with attributes: its title, framed in its own symbol\'s color — the text\'s: not known yet —; its value: in blue, or orange', async () => {
        await t.E(`STATES['sensor.power2'].attributes.raw_level = 57; STATES['sensor.power2'].attributes.raw_state = 57; el.hass = mkHass()`); await t.wait(300);
        const band = () => t.E(`[...el.querySelectorAll('[id$="_band"]')].filter(b => b.style.display !== 'none' && b.offsetWidth).map(b => b.textContent + ' ' + ( /--(\\w+)-color|currentcolor/i.exec(b.style.outline)?.[0] ?? b.style.outline )).join()`);
        await t.page.click('#b7_0'); await t.wait(300); await t.openDevice(0, 'sensor.power');
        const open = async id => { await t.E(`el.querySelector('#es_0_series_more a[data-series="${id}"]').click()`); await t.wait(200); return band(); };
        const inner = async id => { await t.E(`el.querySelector('#es_0_series_more_more a[data-series="${id}"]').click()`); await t.wait(200); return band(); };
        const r = [await open('sensor.power'), await open('sensor.power2'), await inner('sensor.power2.raw_level'), await inner('sensor.power2'), await open('sensor.power2'), await open('sensor.power')].map(x => x.toLowerCase());
        const want = ['sensor.power --warning-color', 'sensor.power2 currentcolor', 'sensor.power2.raw_level --primary-color', 'sensor.power2 --primary-color', 'sensor.power2 currentcolor', 'sensor.power --warning-color'];
        // (the symbol of the line, the title's frame, the tooltip's: one color)
        const icon = s => t.E(`(()=>{ const x = [...el.querySelectorAll('${s} svg [color], ${s} svg [stroke]')].map(q => q.getAttribute('color') ?? q.getAttribute('stroke')); return x.find(q => /--/.test(q)) ?? 'currentColor'; })()`);
        const tip = async s => { await t.page.hover(s); await t.wait(400); return t.E(`(()=>{ const m = el.getRootNode()._hecMessageEl ?? document._hecMessageEl; return m?.isConnected ? m.style.border : ''; })()`); };
        const a1 = '#es_0_series_more a[data-series="sensor.power"]', a2 = '#es_0_series_more_more a[data-series="sensor.power2"]', colors = [];
        for( const [s, id] of [[a1, 'sensor.power'], [a2, 'sensor.power2']] ) {
            if( s === a2 ) await open('sensor.power2');
            const c = [await icon(s), await tip(s)]; await t.E(`el.querySelector('${s}').click()`); await t.wait(200);
            c.push(await t.E(`addBand().style.outline`)); colors.push(c.map(x => /--\w+-color/.exec(x)?.[0]).join());
        }
        return JSON.stringify(r) === JSON.stringify(want) && colors.join(' ') === '--warning-color,--warning-color,--warning-color --primary-color,--primary-color,--primary-color' ? true : JSON.stringify({ r, colors });
    });
    await t.step('raw_state, the entity\'s own state again (LocalTuya): not offered among its attributes', async () => {
        const r = await t.E(`JSON.stringify(el.instance._seriesLines('sensor.power2', null).map(x => x.key))`);
        return r === '[null,"raw_level"]' ? true : r;
    });
    done(await t.close());

    // ── From the entity selector ──
    t = await openCard(card({ graphs: [] }), { mock: { series: true }, height: 1100 });
    await t.wait(800);
    // (the last series submenu open over the dropdown — the cascade —, else 'closed')
    const sub = () => t.E(`(()=>{ const s=(el.querySelector('#es_0')._cascade||[]).slice(1).pop(); return !s || s.style.display==='none' ? 'closed' : [...s.querySelectorAll('a')].map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | '); })()`);
    // (the series whose display types are open: their title, the band over the first submenu — null: none)
    const curveMenuFor = () => t.E(`addBox() ? addBand()?.textContent ?? null : null`);
    // (an entity's line, in its device's submenu)
    const entryBold = id => t.E(`el.querySelector('#es_0_series_more a[data-series="${id}"]').style.fontWeight`);
    const search = async text => { await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type(text); await t.wait(400); };
    const closeAll = async () => { for( let i = 0; i < 3; i++ ) await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1090); await t.wait(400); };
    await t.step('in a device\'s submenu, every entity is marked ▸, as every menu line opening a submenu: one with attributes, its attributes; one without, its display types — its source before it (recorded or not) in the color of how it would be added; a value\'s and an attribute\'s line, its symbol', async () => {
        const list = async id => { await t.openDevice(0, id);
            return t.E(`[...el.querySelectorAll('#es_0_series_more a')].map(a=>a.dataset.series+'='+a.textContent.endsWith(' ▸')+' '+_lead(a))`); };
        // (the curve on its axes: three strokes, told by its curve's)
        await t.E(`window._lead = a => [...a.querySelectorAll('svg path')].filter(p => !/^M(4,2|2.33)/.test(p.getAttribute('d'))).map(p => ( p.getAttribute('fill') !== 'none' ? 'database' : /13.5,6.8/.test(p.getAttribute('d')) ? 'curve' : 'symbol' ) + ( /--(\\w+)-color/.exec(p.parentNode.getAttribute('color') ?? p.getAttribute('stroke'))?.[1] ?? '' )).join('+')`);
        await search('salon'); const r = await list('climate.salon'); await closeAll();
        await search('power'); r.push(...await list('sensor.power')); await closeAll();
        await t.E(`el.instance._recorded.delete('sensor.power')`);
        await search('power'); r.push(...await list('sensor.power')); await closeAll();
        await search('salon'); await t.openDevice(0, 'climate.salon'); await t.E(`el.querySelector('#es_0_series_more a[data-series="climate.salon"]').click()`); await t.wait(200);
        const v = await t.E(`[...el.querySelectorAll('#es_0_series_more_more a[data-series]')].map(_lead)`); await closeAll();
        await t.E(`el.instance._recorded.add('sensor.power')`);
        return r.includes('climate.salon=true database') && r.includes('sensor.power=true databaseprimary') && r.includes('sensor.power=true curveprimary') &&
               v.length > 1 && v.every(x => x === 'symbolprimary') ? true : JSON.stringify({ r, v });
    });
    await t.step('under a pointer: nothing said over an entity with attributes — what would be added isn\'t known yet —, over its value and its attributes how each would be added', async () => {
        const said = () => t.E(`(()=>{ const m = el.getRootNode()._hecMessageEl ?? document._hecMessageEl; return m?.isConnected && m.style.opacity !== '0' ? m.textContent : ''; })()`);
        const over = async s => { await t.page.hover(s); await t.wait(400); return said(); };
        await search('salon'); await t.openDevice(0, 'climate.salon'); const r = [await over('#es_0_series_more a[data-series="climate.salon"]')];
        await t.E(`el.querySelector('#es_0_series_more a[data-series="climate.salon"]').click()`); await t.wait(200);
        r.push(await over('#es_0_series_more_more a[data-series="climate.salon"]'), await over('#es_0_series_more_more a[data-series="climate.salon.hvac_action"]'));
        await closeAll();
        return JSON.stringify(r) === JSON.stringify(['', 'Add: climate.salon', 'Add: climate.salon.hvac_action']) ? true : JSON.stringify(r);
    });
    await t.step('a click on an entity of the list, or on the date, leaves the page\'s address as it is: its link\'s navigation prevented (else taken by Home Assistant for a navigation, which closes its card editor)', async () => {
        const _href = await t.E(`location.href`);
        await search('power');
        await t.pickEntity(0, 'sensor.power'); await t.wait(400);
        const r = [await t.E(`location.href`)]; await closeAll();
        await t.page.click('#bx_0'); await t.wait(400);
        r.push(await t.E(`location.href`)); await closeAll();
        return r.every(h => h === _href) ? true : JSON.stringify(r);
    });
    await t.step('an entity with attributes: its series submenu opens — the value first, marked, then the attributes; not a list, Home Assistant\'s own, a unit (X_unit: visibility_unit, even with no visibility), nor a reference to an entity or a web address, nor about a version or an update (installed_version, auto_update), nor a setting, a limit or a description (display_precision, min_temp, max_temp, target_temp_step, manufacturer), nor a date, with or without its time (last_seen, next_service); a temperature in Home Assistant\'s unit system', async () => {
        await search('salon'); await t.pickEntity(0, 'climate.salon'); await t.wait(400);
        const v = await sub(); const b = await entryBold('climate.salon'); const m = await curveMenuFor();
        return v === 'Value (heat) ▸* | Current temperature (19.5 °C) ▸ | Temperature (20 °C) ▸ | Apparent temperature (21) ▸ | Hvac action (heating) ▸ | Humidity (45 %) ▸ | Led color (green) ▸' && b === 'bold' && m === null ? true : JSON.stringify({ v, b, m });
    });
    await t.step('a weather entity: its attributes in the units Home Assistant shows them in (wind_gust_speed in wind_speed_unit, humidity in %, wind_bearing in °), no X_unit offered', async () => {
        await closeAll(); await search('villeveyrac'); await t.pickEntity(0, 'weather.villeveyrac'); await t.wait(400);
        const v = await sub(); await closeAll();
        return v === 'Value (rainy) ▸* | Temperature (21.7 °C) ▸ | Apparent temperature (29 °C) ▸ | Humidity (85 %) ▸ | Pressure (1,016 hPa) ▸ | Wind bearing (130 °) ▸ | Wind gust speed (0 km/h) ▸ | Wind speed (14.4 km/h) ▸ | Forecast ▸' ? true : v;
    });
    await t.step('sub-attributes: a list of dictionaries marked ▸, opening its items in a submenu over the attributes, each ▸ too, then their values in one over it (a date not offered, a temperature in its unit); ← closes the last one; the entity\'s line again: its attributes', async () => {
        await closeAll(); await search('villeveyrac'); await t.pickEntity(0, 'weather.villeveyrac'); await t.wait(400);
        await t.page.click('#es_0_series_more_more a:last-child'); await t.wait(300); const l1 = await sub();
        await t.page.click('#es_0_series_more_more_more a:first-child'); await t.wait(300); const l2 = await sub();
        await t.page.keyboard.press('ArrowLeft'); await t.wait(300); const back = await sub();
        // (the entity's line: on its left, the submenu over the rest of it)
        await t.page.click('#es_0_series_more a[data-series="weather.villeveyrac"]', { position: { x: 4, y: 6 } }); await t.wait(400); const again = await sub();
        await t.page.click('#es_0_series_more_more a:last-child'); await t.wait(300); await t.page.click('#es_0_series_more_more_more a:first-child'); await t.wait(300);
        await t.page.click('#es_0_series_more_more_more_more a[data-series="weather.villeveyrac.forecast.0.temperature"]'); await t.wait(500);
        const m = await curveMenuFor(); await closeAll();
        const ok = l1 === '0 ▸* | 1 ▸' && l2 === 'Condition (sunny) ▸* | Temperature (23.5 °C) ▸ | Templow (14 °C) ▸' && back === l1 && /^Value \(rainy\) ▸\*/.test(again) && /Forecast ▸$/.test(again)
            && m === 'weather.villeveyrac.forecast.0.temperature';
        return ok ? true : JSON.stringify({ l1, l2, back, again, m });
    });
    await search('salon'); await t.pickEntity(0, 'climate.salon'); await t.wait(400);
    await t.step('an attribute in ° is circular — and pre-selected as arrowline — only when it is a direction: wind_bearing, the sun\'s azimuth; not the sun\'s elevation', async () => {
        const r = await t.E(`(()=>{ const i=el.instance; const ids=['weather.villeveyrac.wind_bearing','sun.sun.azimuth','sun.sun.elevation'];
            return ids.map(id => id.split('.').pop()+':'+i.circularPeriodOf({ entity: id })+':'+i.detectDefaultType(id).type).join(' '); })()`);
        return r === 'wind_bearing:360:arrowline azimuth:360:arrowline elevation:null:line' ? true : r;
    });
    await t.step('like every submenu: over the dropdown, level with the entry, right edges aligned', async () => {
        const r = await t.E(`(()=>{ const q=s=>el.querySelector(s).getBoundingClientRect(); const d=q('#es_0'), e=q('#es_0_series_more a[data-series="climate.salon"]'), s=q('#es_0_series_more_more');
            return Math.abs(s.right-d.right)<1 && Math.abs(s.top-e.top)<1 ? 'ok' : JSON.stringify({ d, e, s }); })()`);
        return r === 'ok' ? true : r;
    });
    await t.step('Escape: back to the device\'s submenu, still open, the entry no longer in bold', async () => {
        await t.page.keyboard.press('Escape'); await t.wait(300);
        const r = { attributes: await t.E(`el.querySelector('#es_0_series_more_more').style.display`), entities: await t.E(`el.querySelector('#es_0_series_more').style.display`), b: await entryBold('climate.salon') };
        return r.attributes === 'none' && r.entities !== 'none' && r.b !== 'bold' ? true : JSON.stringify(r);
    });
    await t.step('Enter right away takes the value: the display types of the entity itself', async () => {
        await t.pickEntity(0, 'climate.salon'); await t.wait(400);
        await t.page.keyboard.press('Enter'); await t.wait(500);
        const m = await curveMenuFor(); await closeAll();
        return m === 'climate.salon' ? true : m;
    });
    await t.step('↓ ↓ Enter: Current temperature, its display types (a smart line pre-selected), Enter adds it', async () => {
        await search('salon'); await t.pickEntity(0, 'climate.salon'); await t.wait(400);
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('Enter'); await t.wait(500);
        const m = await curveMenuFor();
        const bold = await t.E(`[...addBox().querySelectorAll('a')].filter(a=>/_\\d$/.test(a.id) && a.style.fontWeight==='bold').map(a=>a.textContent).join()`);
        await t.page.keyboard.press('Enter'); await t.wait(1500);
        const v = await shown(t);
        return m === 'climate.salon.current_temperature' && bold === 'Smart' && /^line:climate\.salon\.current_temperature#\d\d+$/.test(v) ? true : JSON.stringify({ m, bold, v });
    });
    await t.step('a text attribute by the mouse: a timeline beside it', async () => {
        await search('salon'); await t.pickEntity(0, 'climate.salon'); await t.wait(400);
        await t.page.click('#es_0_series_more_more a[data-series="climate.salon.hvac_action"]'); await t.wait(500);
        const m = await curveMenuFor(); await t.page.keyboard.press('Enter'); await t.wait(1500);
        const v = await shown(t);
        return m === 'climate.salon.hvac_action' && /timeline:climate\.salon\.hvac_action#\d+/.test(v) ? true : JSON.stringify({ m, v });
    });
    await t.step('the same attribute again: already shown — its display types\' band in orange', async () => {
        await search('salon'); await t.pickEntity(0, 'climate.salon'); await t.wait(400);
        await t.page.click('#es_0_series_more_more a[data-series="climate.salon.current_temperature"]'); await t.wait(500);
        const r = { band: await t.E(`addBand()?.textContent`), frame: await t.E(`addBand()?.style.outline`) }; await closeAll();
        return r.band === 'climate.salon.current_temperature' && /warning-color/.test(r.frame || '') ? true : JSON.stringify(r);
    });
    await t.step('an entity without attributes to show: straight to its display types, over its line', async () => {
        await search('power two'); await t.pickEntity(0, 'sensor.power2'); await t.wait(500);
        const r = { sub: await sub(), m: await curveMenuFor() }; await closeAll();
        return /^Smart\* \| Curve/.test(r.sub) && r.m === 'sensor.power2' ? true : JSON.stringify(r);
    });
    await t.step('kept after a reload, and the selector and its submenu close when the focus leaves', async () => {
        const before = await shown(t);
        await t.page.reload(); await t.wait(3500);
        const after = await shown(t);
        await search('salon'); await t.pickEntity(0, 'climate.salon'); await t.wait(400);
        await t.page.mouse.click(5, 1090); await t.wait(500);
        const r = { before, after, sub: await sub(), list: await t.E(`el.querySelector('#es_0').style.display`) };
        return before.replace(/#\d+/g, '') === after.replace(/#\d+/g, '') && /current_temperature/.test(after) && r.sub === 'closed' && r.list === 'none' ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
