// Every menu's choices, clicked with the mouse as a user does (the line clicked gets the
// focus): one that changes what its menu shows — a type, an interpolation, a look, a switch —
// leaves the menu open half a second, the new state seen, then closed; one that acts
// elsewhere closes it at once
const { openCard } = require('./lib.cjs');

const card = () => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
    graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', lineMode: 'smart' }, { entity: 'sensor.power_kw', lineMode: 'smart' }] },
             { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    // root: the card's elements ('el') or the info panel's ('inst()._this')
    const run = (t, root) => {
        const shown = sel => t.E(`(()=>{ const m=${root}.querySelector('${sel}'); return !!m && m.style.display!=='none'; })()`);
        // A line clicked with the mouse: an id, or [box, text] — the line of box whose name is text;
        // a line with a switch: on its switch (a click on its name doesn't act)
        const click = async target => {
            const q = typeof target === 'string' ? `${root}.querySelector('${target}')`
                : `[...${root}.querySelectorAll('${target[0]} a')].find(a=>a.textContent.trim().replace(/ ▸$/,'')==='${target[1]}')`;
            const p = await t.E(`(()=>{ const a=${q}; if( !a ) return null; const sw=a.querySelector('[data-switch]'), r=(sw??a).getBoundingClientRect(); return sw ? { x: r.left+r.width/2, y: r.top+r.height/2 } : { x: r.left+Math.min(20, r.width/2), y: r.top+r.height/2 }; })()`);
            if( !p ) return false;
            await t.page.mouse.click(p.x, p.y); return true;
        };
        // A menu opened by open(), the lines of path clicked in turn, the last one a choice: the
        // menu (menuSel) still open 0.4 s after it, closed 1.3 s after it — '' when so
        const choice = async (name, open, path, menuSel = '#et_0') => {
            await open(); await t.wait(250);
            for( const p of path.slice(0, -1) ) { if( !await click(p) ) return `${name}: ${JSON.stringify(p)} not found`; await t.wait(250); }
            if( !await click(path[path.length - 1]) ) return `${name}: ${JSON.stringify(path[path.length - 1])} not found`;
            await t.wait(400); const open04 = await shown(menuSel);
            await t.wait(900); const open13 = await shown(menuSel);
            if( open13 ) { await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300); }
            return open04 && !open13 ? '' : `${name}: open at 0.4 s ${open04}, at 1.3 s ${open13}`;
        };
        return { choice, click, shown };
    };
    const all = async list => { const out = []; for( const c of list ) { const r = await c(); if( r ) out.push(r); } return out.length ? out.join(' / ') : true; };

    let t = await openCard(card(), { height: 900 });
    const { choice, click, shown } = run(t, 'el');
    const curve = async () => { await t.longPress(await t.E('legendPt(0,0)')); };
    const graph = async () => { await t.longPress(await t.E('moPt(0)')); };
    const A = '#et_0_appearance_sub';
    await t.step('the selector\'s texts beside a name: a state\'s text as it is, its digits included; an empty one empty; a date and time alone as an hour', async () => {
        const r = await t.E(`['Track 3', 'Living room 5', '', '2026-11-14T10:00:00Z', '12.5'].map(state => { const I = el.instance, h = I._hass; I._hass = { ...h, states: { ...h.states, 'sensor.x': { entity_id: 'sensor.x', state, attributes: {} } } };
            try { return I._valueText('sensor.x'); } finally { I._hass = h; } })`);
        return r[0] === 'Track 3' && r[1] === 'Living room 5' && r[2] === '' && /^\d{1,2}:\d{2}/.test(r[3]) && /^12[.,]5/.test(r[4]) ? true : JSON.stringify(r);
    });
    await t.step('the selector\'s values as the card writes them: scale, unit, siConversionFactor of entityOptions — no multiple chosen without siConversionFactor', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, h = I._hass, o = I.pconfig.entityOptions, of = x => { I.pconfig.entityOptions = { 'sensor.x': x }; return I._valueText('sensor.x'); };
            I._hass = { ...h, states: { ...h.states, 'sensor.x': { entity_id: 'sensor.x', state: '12345.678', attributes: { unit_of_measurement: 'W', state_class: 'measurement' } } } };
            try { return [of({}), of({ scale: 2 }), of({ siConversionFactor: 0.001 }), of({ unit: 'kW' })]; } finally { I._hass = h; I.pconfig.entityOptions = o; } })()`);
        return JSON.stringify(r) === '["12,346 W","24,691 W","12.35 kW","12,346 kW"]' ? true : JSON.stringify(r);
    });
    await t.step('the selector\'s states under Home Assistant\'s names, as everywhere', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, h = I._hass; I._hass = { ...h, localize: k => k.endsWith('.state.on') || k.endsWith('_.on') ? 'Allumé' : '', states: { ...h.states, 'switch.x': { entity_id: 'switch.x', state: 'on', attributes: {} } } };
            try { return I._valueText('switch.x'); } finally { I._hass = h; } })()`);
        return r === 'Allumé' ? true : r;
    });
    await t.step('a curve\'s menu: Display, Interpolation, every Appearance choice — open half a second, then closed', async () => all([
        () => choice('Display Curve', curve, ['#et_0_1']),
        () => choice('Display Smart', curve, ['#et_0_0']),
        () => choice('Interpolation Steffen', curve, ['#et_0_interp', '#et_0_algo_steffen']),
        () => choice('Points All', curve, ['#et_0_appearance', [A, 'Points'], ['#et_0_appearance_points_sub', 'All']]),
        () => choice('Points Hovered', curve, ['#et_0_appearance', [A, 'Points'], ['#et_0_appearance_points_sub', 'Hovered']]),
        () => choice('Extremes Maximum', curve, ['#et_0_appearance', [A, 'Extremes'], ['#et_0_appearance_minmax_sub', 'Maximum']]),
        () => choice('Fill Fade', curve, ['#et_0_appearance', [A, 'Fill'], ['#et_0_appearance_fill_sub', 'Fade']]),
        () => choice('Width 3 px', curve, ['#et_0_appearance', [A, 'Width'], ['#et_0_appearance_width_sub', '3 px']]),
        () => choice('Line style Dots', curve, ['#et_0_appearance', [A, 'Line style'], ['#et_0_appearance_dash_sub', 'Dots']]),
    ]));
    await t.step('the cascade: each submenu over the one it comes from, right edges aligned, narrower — the start of the lines under it still shows (menu → Appearance → Fill)', async () => {
        await curve(); await click('#et_0_appearance'); await t.wait(250); await click([A, 'Fill']); await t.wait(250);
        const r = await t.E(`['#et_0','#et_0_appearance_sub','#et_0_appearance_fill_sub'].map(s=>{ const b=el.querySelector(s); const q=b.getBoundingClientRect(); return { shown: b.style.display!=='none', l: Math.round(q.left), r: Math.round(q.right) }; })`);
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 880); await t.wait(300);
        const ok = r.every(b => b.shown) && Math.abs(r[0].r - r[1].r) <= 1 && Math.abs(r[1].r - r[2].r) <= 1 && r[1].l - r[0].l >= 15 && r[2].l - r[1].l >= 15;
        return ok ? true : JSON.stringify(r);
    });
    await t.step('a curve\'s menu: Color ▸ Choose…, Separate — closed at once', async () => {
        await curve(); await click('#et_0_appearance'); await t.wait(250); await click([A, 'Color']); await t.wait(250); await click('#et_0_appearance_color_pick'); await t.wait(250);
        const color = await shown('#et_0');
        await t.page.mouse.click(5, 880); await t.wait(300);
        await curve(); await click('#et_0_behavior'); await t.wait(250); await click('#et_0_split'); await t.wait(250);
        const split = await shown('#et_0');
        return !color && !split ? true : JSON.stringify({ color, split });
    });
    await t.step('a graph\'s menu: Display, Interpolation, Appearance, Y axis ▸ Locked — open half a second, then closed', async () => all([
        () => choice('graph Display Curve', graph, ['#et_0_1']),
        () => choice('graph Interpolation Makima', graph, ['#et_0_interp', '#et_0_algo_makima']),
        () => choice('graph Points All', graph, ['#et_0_appearance', [A, 'Points'], ['#et_0_appearance_points_sub', 'All']]),
        () => choice('graph Extremes All', graph, ['#et_0_appearance', [A, 'Extremes'], ['#et_0_appearance_minmax_sub', 'All']]),
        () => choice('graph Width 2 px', graph, ['#et_0_appearance', [A, 'Width'], ['#et_0_appearance_width_sub', '2 px']]),
        () => choice('graph Y axis locked', graph, ['#et_0_behavior', '#et_0_behavior_yaxis', '#et_0_ylock']),
        () => choice('graph Y axis unlocked', graph, ['#et_0_behavior', '#et_0_behavior_yaxis', '#et_0_ylock']),
    ]));
    await t.step('a click on a line closes the submenu another line of its menu opened: Behavior ▸ Tooltip ▸ open, a click on Y axis ▸ closes it and opens its own; there, a click on Locked\'s name leaves the lock unchanged, a click on the switch locks', async () => {
        const options = async () => { await click('#bo_0'); };
        // (the menu of the step before closed, its delay over)
        await t.page.mouse.click(5, 880); await t.wait(1500);
        await options(); await t.wait(300); await click('#eo_0_behavior'); await t.wait(300); await click('#eo_0_behavior_tooltip'); await t.wait(300);
        // (the options menu's lock: every graph's that has one)
        const lock = () => t.E('el.instance.graphs.some(g => g.chart.hecYAxisLocked())');
        const a = { tooltip: await shown('#eo_0_behavior_tooltip_sub'), lock: await lock() };
        await click('#eo_0_behavior_yaxis'); await t.wait(300);
        const p = await t.E(`(()=>{ const r=el.querySelector('#eo_0_ylock').getBoundingClientRect(); return { x: r.left+20, y: r.top+r.height/2 }; })()`);
        await t.page.mouse.click(p.x, p.y); await t.wait(800);
        const b = { tooltip: await shown('#eo_0_behavior_tooltip_sub'), behavior: await shown('#eo_0_behavior_sub'), yaxis: await shown('#eo_0_behavior_yaxis_sub'), lock: await lock() };
        await click('#eo_0_ylock'); await t.wait(300);
        const c = { lock: await lock() };
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 880); await t.wait(1200);
        if( c.lock ) { await options(); await t.wait(300); await click('#eo_0_behavior'); await t.wait(300); await click('#eo_0_behavior_yaxis'); await t.wait(300); await click('#eo_0_ylock'); await t.wait(1500); }
        return a.tooltip && !a.lock && !b.tooltip && b.behavior && b.yaxis && !b.lock && c.lock ? true : JSON.stringify({ a, b, c });
    });
    await t.step('the options menu: Enhanced native history — open half a second, then closed (twice: back as it was)', async () => {
        const options = async () => { await click('#bo_0'); };
        return all([
            () => choice('native history on', options, ['#eo_0_all', '#ei_0'], '#eo_0'),
            () => choice('native history off', options, ['#eo_0_all', '#ei_0'], '#eo_0'),
        ]);
    });
    done(await t.close());

    // ── Every element's id once in the card, every menu filled — a bar graph's interval menu, the options menu, a graph's ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
        graphs: [{ type: 'bar', entities: [{ entity: 'sensor.energy' }] }, { type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { mock: { series: true } });
    await t.wait(1500);
    await t.step('every id once in the card, its menus filled: the interval menu, the options menu, a graph\'s menu', async () => {
        const dup = () => t.E(`(()=>{ const n={}; for( const e of el.instance._this.querySelectorAll('[id]') ) n[e.id]=(n[e.id]||0)+1; return Object.keys(n).filter(k=>n[k]>1).join(); })()`);
        await t.E(`el.instance._this.querySelector('#bd-'+el.instance.graphs[0].id).click()`); await t.wait(300);
        const a = await dup(); await t.page.keyboard.press('Escape'); await t.wait(300);
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        const b = await dup(); await t.page.keyboard.press('Escape'); await t.wait(300);
        await t.longPress(await t.E(`moPt(1)`)); await t.wait(400);
        const c = await dup();
        return !a && !b && !c ? true : JSON.stringify({ interval: a, options: b, graph: c });
    });
    await t.step('a menu unfolded once as it opens: the entity list opened by a click in its field (its focus, then its click), then a key typed in it', async () => {
        const n = () => t.E(`el.querySelector('#es_0').getAnimations().length`);
        await t.E(`document.activeElement?.blur()`); await t.wait(300);
        await t.page.click('#b7_0'); await t.wait(20);
        const opened = await n();
        await t.page.keyboard.type('p'); await t.wait(20);
        const typed = await n();
        return opened === 1 && typed <= 1 ? true : JSON.stringify({ opened, typed });
    });
    await t.step('the entity list laid out once as it opens (its field\'s focus, then its click), only filtered at a key typed', async () => {
        await t.page.keyboard.press('Escape'); await t.E(`document.activeElement?.blur()`); await t.wait(300);
        await t.E(`(()=>{ const I=el.instance; window._opens=0; window._filters=0; const o=I.openSelectorList, f=I._filterSelectorLines;
            I.openSelectorList=function(...a){ window._opens++; return o.apply(this,a); }; I._filterSelectorLines=function(...a){ window._filters++; return f.apply(this,a); }; })()`);
        await t.page.click('#b7_0'); await t.wait(200);
        const opened = await t.E(`window._opens`);
        await t.page.keyboard.type('p'); await t.wait(200);
        const r = await t.E(`({ opens: window._opens, filters: window._filters })`);
        await t.E(`(()=>{ const I=el.instance; delete I.openSelectorList; delete I._filterSelectorLines; })()`);
        return opened === 1 && r.opens === 1 && r.filters === 2 ? true : JSON.stringify({ opened, ...r });
    });
    await t.step('the entity selector\'s tooltip faded out (1 s) once no line is under the pointer, not left for its reading time', async () => {
        await t.page.keyboard.press('Escape'); await t.wait(300);
        await t.page.click('#b7_0'); await t.page.keyboard.type('pow'); await t.wait(400);
        await t.openDevice(0, 'sensor.power'); await t.wait(300);
        const p = await t.E(`(()=>{ const a=[...el.querySelectorAll('a[data-entity]')].find(a=>a.offsetParent && a.getBoundingClientRect().width); if(!a) return null; const r=a.getBoundingClientRect(); return {x:r.x+20,y:r.y+r.height/2}; })()`);
        if( !p ) return 'no entity line';
        const msg = () => t.E(`(()=>{ const m=el.instance._this.getRootNode()._hecMessageEl; return m && m.isConnected ? m.textContent : null; })()`);
        await t.page.mouse.move(p.x - 5, p.y); await t.page.mouse.move(p.x, p.y); await t.wait(300);
        const shown = await msg();
        await t.page.mouse.move(5, 5, { steps: 3 }); await t.wait(1400);
        const after = await msg();
        return shown && after === null ? true : JSON.stringify({ shown, after });
    });
    await t.step('the card\'s field: each line\'s tooltip framed as adding goes — a new curve blue, one already shown orange; a wildcard\'s entities left out, already shown: red dashed', async () => {
        const msg = () => t.E(`(()=>{ const m=el.instance._this.getRootNode()._hecMessageEl; return m && m.isConnected ? m.textContent + ' / ' + getComputedStyle(m).borderTopStyle + ' / ' + (/primary-color/.test(m.style.border) ? 'blue' : /warning-color/.test(m.style.border) ? 'orange' : /error-color/.test(m.style.border) ? 'red' : m.style.border) : null; })()`);
        const tip = async (text, eid) => {
            await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(200);
            await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.press('Backspace'); await t.page.keyboard.type(text); await t.wait(400);
            await t.openDevice(0, eid); await t.wait(300);
            const p = await t.E(`(()=>{ const a=[...el.querySelectorAll('[id^="es_0_series"] a[data-entity="${eid}"]')].find(a=>a.offsetParent); if(!a) return null; const r=a.getBoundingClientRect(); return {x:r.x+20,y:r.y+r.height/2}; })()`);
            if( !p ) return `no line: ${eid}`;
            await t.page.mouse.move(p.x - 5, p.y); await t.page.mouse.move(p.x, p.y); await t.wait(300);
            return msg();
        };
        const add = await tip('pow', 'sensor.power_kw');
        const second = await tip('pow', 'sensor.power');
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.move(5, 5); await t.wait(1400);
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.press('Backspace'); await t.page.keyboard.type('sensor.pow*'); await t.wait(400); await t.page.keyboard.press('Enter'); await t.wait(300);
        const out = await msg();
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(300);
        return add === 'Add: sensor.power_kw / solid / blue' && second === 'Already in graph: sensor.power / solid / orange' && out === 'Already in graph: sensor.power / dashed / red'
            ? true : JSON.stringify({ add, second, out });
    });
    done(await t.close());

    // ── The entity list open while it's made again (the card shown again: back in the app) ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { mock: { series: true } });
    await t.wait(1500);
    await t.step('the entity list open, made again (the card shown again): shown as when it opens — its blocks titled, the types used first, filtered —, a submenu open over its former lines closed', async () => {
        const look = () => t.E(`(()=>{ const d=el.querySelector('#es_0'); return { shown: d.style.display, titles: [...d.children].filter(a=>a.dataset.title!==undefined).length,
            first: [...d.children].find(a=>a.tagName==='A' && a.style.display!=='none')?.textContent, n: [...d.children].filter(a=>a.tagName==='A' && a.style.display!=='none').length,
            sub: el.querySelector('#es_0_series')?.style.display ?? 'none' }; })()`);
        await t.page.click('#b7_0'); await t.page.keyboard.type('pow'); await t.wait(400);
        await t.openDevice(0, 'sensor.power'); await t.wait(300);
        const before = await look();
        await t.E(`el.instance.refreshEntityList()`); await t.wait(1200);
        const after = await look();
        return before.titles > 0 && after.shown === 'block' && after.titles === before.titles && after.first === before.first && after.n === before.n && after.sub === 'none'
            ? true : JSON.stringify({ before, after });
    });
    done(await t.close());

    // ── A menu scrolled: its submenu follows its line, closed once its first line is wholly out of the menu ──
    // (40 devices of a type, each one entity: the type's list of devices long enough to scroll)
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs: [] }, { mock: { series: true, clones: 40,
        entities: Object.fromEntries(Array.from({ length: 40 }, (_, k) => ['sensor.s' + (k + 1), { entity_id: 'sensor.s' + (k + 1), device_id: 'dev' + (k + 1) }])),
        devices: Object.fromEntries(Array.from({ length: 40 }, (_, k) => ['dev' + (k + 1), { name: 'Device ' + (k + 1) }])) }, height: 500 });
    await t.wait(800);
    await t.step('the type\'s list of devices scrolled: a device\'s submenu open follows its line, then closes once its first line is wholly out of the list — the list still open', async () => {
        await t.page.click('#b7_0'); await t.wait(400);
        const g = await t.E(`linePt(selGroup(0, 'sensor.s1'))`); await t.page.mouse.click(g.x, g.y); await t.wait(400);
        const k = await t.E(`(()=>{ const d=el.querySelector('#es_0_series'), dr=d.getBoundingClientRect(); return [...d.children].findIndex(a=>a.getBoundingClientRect().top > dr.top + 60 && a.getBoundingClientRect().bottom < dr.bottom); })()`);
        if( k < 0 ) return 'no device line in view: ' + await t.E(`el.querySelector('#es_0_series').scrollHeight+'/'+el.querySelector('#es_0_series').clientHeight`);
        const p = await t.E(`linePt(el.querySelector('#es_0_series').children[${k}])`); await t.page.mouse.click(p.x, p.y); await t.wait(400);
        const id = k;
        const level = () => t.E(`(()=>{ const s=el.querySelector('#es_0_series_more'), l=el.querySelector('#es_0_series').children[${k}]; return { shown: s.style.display!=='none', dy: Math.round(s.getBoundingClientRect().top - l.getBoundingClientRect().top), list: el.querySelector('#es_0_series').style.display!=='none' }; })()`);
        const before = await level();
        await t.E(`el.querySelector('#es_0_series').scrollTop += 30`); await t.wait(200);
        const scrolled = await level();
        await t.E(`el.querySelector('#es_0_series').scrollTop += 400`); await t.wait(200);
        const gone = await level();
        await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 490); await t.wait(300);
        return before.shown && Math.abs(before.dy) <= 1 && scrolled.shown && Math.abs(scrolled.dy) <= 1 && !gone.shown && gone.list ? true : JSON.stringify({ id, before, scrolled, gone });
    });
    done(await t.close());

    // ── The page scrolled: a menu stays on what it was opened from, masked past what shows of
    // the page — the screen's edge, or under the sticky toolbar — closed once its first line is
    // wholly past it ──
    for( const sticky of [false, true] ) {
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...( sticky ? { uiLayout: { sticky: 'top' } } : {} ),
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }, { type: 'line', entities: [{ entity: 'sensor.tank' }] }] },
            { mock: { series: true }, height: 600 });
        // (room to scroll below the card; Home Assistant's header height, which a sticky
        // toolbar stays under: none here)
        await t.E(`(()=>{ const d=document.createElement('div'); d.style.height='1500px'; document.body.appendChild(d); document.documentElement.style.setProperty('--header-height', '0px'); })()`);
        await t.wait(800);
        await t.step(`${sticky ? 'a sticky toolbar' : 'the page'}: a curve\'s menu follows its label as the page scrolls; its first line partly past ${sticky ? 'the toolbar' : 'the screen\'s top'}: masked there, still open; wholly past: closed; scrolled the other way, its part below the screen masked, still open`, async () => {
            await t.E('scrollTo(0, 0)'); await t.wait(200);
            await t.longPress(await t.E('legendPt(1,0)'));
            const menu = () => t.E(`(()=>{ const m=el.querySelector('#et_0'); if( m.style.display==='none' ) return null; const r=m.getBoundingClientRect(); return { gap: Math.round(r.top - legendPt(1,0).y), top: r.top, bottom: r.bottom, clip: m.style.clipPath }; })()`);
            const zoneTop = () => t.E(`${sticky ? "el.querySelector('[data-sticky]').getBoundingClientRect().bottom" : '0'}`);
            const m0 = await menu();
            await t.E('scrollBy(0, 40)'); await t.wait(250);
            const m1 = await menu();
            // (its top 10 px past the zone's top: that much masked, open; 40 px past, more than
            // its first line: closed)
            await t.E(`scrollBy(0, ${m1.top} - ${await zoneTop()} + 10)`); await t.wait(250);
            const m2 = await menu();
            await t.E('scrollBy(0, 30)'); await t.wait(250);
            const m3 = await menu();
            // (room added above the card; opened again with its label 260 px above the screen's
            // bottom, then the page scrolled up until the menu goes 60 px past the screen's bottom)
            await t.E(`(()=>{ const d=document.createElement('div'); d.style.height='600px'; document.body.prepend(d); scrollTo(0, 0); })()`); await t.wait(200);
            await t.E(`scrollTo(0, legendPt(1,0).y - innerHeight + 260)`); await t.wait(250);
            await t.longPress(await t.E('legendPt(1,0)'));
            const m4 = await menu();
            await t.E(`scrollBy(0, -(innerHeight - ${m4?.bottom ?? 0} + 60))`); await t.wait(250);
            const m5 = await menu();
            await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.E('scrollTo(0, 0)'); await t.wait(300);
            const ok = m0 && m1 && Math.abs(m1.gap - m0.gap) <= 1 && m2 && /inset\((9|10|11)/.test(m2.clip) && !m3 && m4 && m5 && /inset\(0px 0px [1-9]/.test(m5.clip);
            return ok ? true : JSON.stringify({ m0, m1, m2, m3, m4, m5 });
        });
        done(await t.close());
    }

    // ── The info panel's curve menu ──
    t = await openCard({}, { page: 'panel.html', panel: {}, mock: { series: true }, height: 800 });
    await t.E(`openPanel('sensor.power')`); await t.wait(2500);
    const P = run(t, 'inst()._this');
    const typeLink = async () => { await P.click('#tf_0'); };
    await t.step('the info panel\'s menu: Display, Appearance, Interpolation — open half a second, then closed', async () => all([
        () => P.choice('panel Display Curve', typeLink, ['#et_0_1']),
        () => P.choice('panel Interpolation Steffen', typeLink, ['#et_0_interp', '#et_0_algo_steffen']),
        () => P.choice('panel Points All', typeLink, ['#et_0_appearance', ['#et_0_appearance_sub', 'Points'], ['#et_0_appearance_points_sub', 'All']]),
        () => P.choice('panel Width 3 px', typeLink, ['#et_0_appearance', ['#et_0_appearance_sub', 'Width'], ['#et_0_appearance_width_sub', '3 px']]),
    ]));
    done(await t.close());

    // ── Every menu, every submenu at any depth, opened in turn (CLAUDE.md, "Menus: a cascade,
    // always visible"): a submenu fits within the menu calling it, hiding no line's text —
    // the last line's too —, when there's room; without room, 2 or 3 characters of each
    // line it covers still show (40 px), the last line's submenu aside (as wide as the menu
    // when it needs it) ──
    // (the lines of box opening a submenu, shown — `${line id}_sub`)
    // (a line greyed — nothing to open: an export with no data — left out)
    const subLines = (t, root, box) => t.E(`[...${root}.querySelectorAll('#${box} a')].filter(a=>a.parentNode.id==='${box}' && a.id && a.offsetParent && !a.getAttribute('aria-disabled') && ${root}.querySelector('#'+a.id+'_sub')).map(a=>a.id)`);
    // (with line's submenu open: the names of box's lines it covers, how much of box shows
    // left of it, whether line is box's last, whether the submenu is as wide as box)
    const covered = (t, root, box, line) => t.E(`(()=>{ const R=${root}, b=R.querySelector('#${box}'), s=R.querySelector('#${line}_sub'), l=R.querySelector('#${line}');
        if( !s || s.style.display==='none' ) return { closed: true };
        const sq=s.getBoundingClientRect(), bq=b.getBoundingClientRect();
        const lines=[...b.querySelectorAll('a')].filter(a=>a.parentNode===b && a.offsetParent);
        const right=a=>{ const n=document.createTreeWalker(a, NodeFilter.SHOW_TEXT).nextNode(); if( !n ) return 0; const r=document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().right; };
        return { hidden: lines.filter(a=>{ const q=a.getBoundingClientRect(); return q.bottom>sq.top+1 && q.top<sq.bottom-1 && right(a)>sq.left+1; }).map(a=>a.textContent.trim()),
                 shows: Math.round(sq.left-bq.left), last: lines[lines.length-1]===l, full: sq.width>=bq.width-2 }; })()`);
    // The cascade open from menu box menu of root, as every menu's (CLAUDE.md, "Menus"): room
    // to spare (the menu wider than what each box needs — each box over another, its lines'
    // text; the last one, its own width) — no line cut nor wrapped, the room shared equally
    // (what each box shows past its need: the same, 1 px apart at most); no room — a line of
    // the last box cut only once each box over it shows no more than its strip. A fault, or ''
    const cascadeFault = (t, root, menu) => t.E(`(()=>{ const R=${root}, I=${root === 'el' ? 'el.instance' : 'inst()'}, m=R.querySelector('#${menu}');
        const chain=( m?._cascade ?? [m] ).filter(b=>b && b.style.display!=='none'), n=chain.length;
        if( n < 2 ) return '';
        const lines=b=>[...b.children].filter(a=>( a.tagName==='A' || a.tagName==='LABEL' ) && a.style.display!=='none');
        const wrapped=a=>{ const x=document.createTreeWalker(a, NodeFilter.SHOW_TEXT).nextNode(); if( !x ) return false; const r=document.createRange(); r.selectNodeContents(x); return new Set([...r.getClientRects()].map(q=>Math.round(q.top))).size > 1; };
        const cut=b=>lines(b).filter(a=>a.scrollWidth > a.clientWidth + 0.5 || wrapped(a)).map(a=>a.textContent.trim());
        const L=chain.map(b=>b.getBoundingClientRect()), last=chain[n-1];
        const readable=chain.slice(0, -1).map(b=>I._readableWidth(b)), own=I._ownWidth(last);
        const free=L[0].right - L[0].left - readable.reduce((a, b)=>a + b, 0) - own;
        const where=chain.map(b=>b.id).join(' ▸ ');
        if( free >= 0 ) {
            const cuts=chain.flatMap(cut);
            if( cuts.length ) return where + ': room to spare (' + Math.round(free) + ' px), cut: ' + cuts.join(', ');
            if( last.querySelector('input') ) return '';
            const shares=[...readable.map((w, j)=>L[j+1].left - L[j].left - w), L[n-1].width - own];
            return Math.max(...shares) - Math.min(...shares) <= 1 ? '' : where + ': room not shared equally: ' + shares.map(Math.round).join(', ');
        }
        const lastCut=cut(last);
        const wide=chain.slice(0, -1).filter((b, j)=>L[j+1].left - L[j].left > I._menuStrip(b) + 1).map(b=>b.id);
        return lastCut.length && wide.length ? where + ': ' + lastCut.join(', ') + ' cut while ' + wide.join(', ') + ' show more than their strip' : ''; })()`);
    // (menu box of root walked: each line opening a submenu clicked, the submenu checked — and
    // the cascade open, cascadeFault —, then walked; a fault: the path, what it hides)
    const walk = async (t, R, root, box, path, narrow, faults, menu = box) => {
        for( const id of await subLines(t, root, box) ) {
            const name = await t.E(`${root}.querySelector('#${id}').textContent.trim().replace(/ ▸$/,'')`);
            await R.click(`#${id}`); await t.wait(300);
            const c = await covered(t, root, box, id), where = [...path, name].join(' ▸ ');
            if( c.closed ) { faults.push(where + ': not opened'); continue; }
            const ok = !c.hidden.length || ( narrow && ( c.shows >= 40 || ( c.last && c.full ) ) );
            if( !ok ) faults.push(`${where}: hides ${c.hidden.join(', ')} (${c.shows} px of its menu show)`);
            const f = await cascadeFault(t, root, menu);
            if( f ) faults.push(`${where}: ${f}`);
            await walk(t, R, root, `${id}_sub`, [...path, name], narrow, faults, menu);
        }
    };
    const close = async t => { for( let i = 0; i < 4; i++ ) await t.page.keyboard.press('Escape'); await t.page.mouse.click(3, 3); await t.wait(300); };
    const STATS = () => ({ ...card(), statistics: { enabled: true } });
    for( const width of [1000, 400] ) {
        const narrow = width < 600;
        t = await openCard(STATS(), { height: 900 });
        await t.E(`(()=>{ document.body.style.width='${width}px'; document.getElementById('host').style.width='${width}px'; })()`); await t.wait(1500);
        const R = run(t, 'el');
        await t.step(`${width} px: every submenu of the options menu, a curve's, a graph's and a timeline row's menu — ${narrow ? 'without room: 2 or 3 characters of each line it covers show, the last line\'s as wide as the menu when it needs it' : 'each within the menu calling it, hiding no line\'s text, the last line\'s too'}; the cascade open, as every menu's: room to spare shared equally, no line cut — without room, a line cut only once the menus over it show their strip alone`, async () => {
            const faults = [];
            await R.click('#bo_0'); await t.wait(400); await walk(t, R, 'el', 'eo_0', ['Options'], narrow, faults); await close(t);
            await t.longPress(await t.E('legendPt(0,0)')); await t.wait(400); await walk(t, R, 'el', 'et_0', ['curve'], narrow, faults); await close(t);
            await t.longPress(await t.E('moPt(0)')); await t.wait(400); await walk(t, R, 'el', 'et_0', ['graph'], narrow, faults); await close(t);
            await t.longPress(await t.E('tlPt(1,0)')); await t.wait(400); await walk(t, R, 'el', 'et_0', ['timeline row'], narrow, faults); await close(t);
            return faults.length ? faults.join(' / ') : true;
        });
        done(await t.close());
        t = await openCard({}, { page: 'panel.html', panel: {}, mock: { series: true }, height: 800 });
        await t.E(`(()=>{ document.body.style.width='${width}px'; })()`); await t.E(`openPanel('sensor.power')`); await t.wait(2500);
        const Q = run(t, 'inst()._this');
        await t.step(`${width} px: every submenu of the info panel's menu, as every menu's`, async () => {
            const faults = [];
            await Q.click('#tf_0'); await t.wait(400); await walk(t, Q, 'inst()._this', 'et_0', ['panel'], narrow, faults);
            return faults.length ? faults.join(' / ') : true;
        });
        done(await t.close());
        // (the entity selector: devices of long names, one of their entities a long name and a
        // value — a line of one name longer still: the field as wide as the room)
        const lc = new Date().toISOString(), st = (id, name, v) => ({ entity_id: id, state: String(v), last_changed: lc, last_updated: lc,
            attributes: { friendly_name: name, unit_of_measurement: '%', device_class: 'battery', state_class: 'measurement' } });
        const _devs = ['Calypso SPLIT VS 270L', 'Fumée Bureau Thierry', 'Robot Aspirateur Mezzanine', 'Robot Aspirateur Montpellier', 'Switch mobile'];
        const _mock = { series: true, language: 'fr', extraStates: {}, entities: {}, devices: {} };
        _devs.forEach((d, k) => { const id = 'sensor.bat_' + k; _mock.devices['dv' + k] = { id: 'dv' + k, name: d }; _mock.entities[id] = { entity_id: id, device_id: 'dv' + k };
            _mock.extraStates[id] = st(id, d + ' Batterie Haptic Array', 40 + k); });
        _mock.extraStates['sensor.bat_long'] = st('sensor.bat_long', 'Batterie du capteur de la cabane au fond du jardin près de la piscine, côté nord', 80);
        t = await openCard(card(), { height: 900, mock: _mock });
        await t.E(`(()=>{ document.body.style.width='${width}px'; document.getElementById('host').style.width='${width}px'; })()`); await t.wait(1500);
        await t.step(`${width} px: the entity selector's type, device and entity open, as every menu's cascade — ${narrow ? 'a line cut only once the menus over it show their strip alone' : 'room to spare shared equally, no line cut'}`, async () => {
            await t.page.click('history-explorer-card >> #b7_0'); await t.wait(600);
            await t.openDevice(0, 'sensor.bat_3'); await t.wait(300);
            const n = await t.E(`( el.querySelector('#es_0')._cascade ?? [] ).filter(b => b.style.display !== 'none').length`);
            const f = await cascadeFault(t, 'el', 'es_0');
            return n === 3 && !f ? true : f || `${n} boxes open`;
        });
        done(await t.close());
    }

    // ── Every choice of the card's options menu over many graphs, at once: what they show worked
    // out whole once at most, saved once at most, each graph built again once at most ──
    const _many = ['sensor.power', 'sensor.power2', 'sensor.tank', 'sensor.rain', 'sensor.gas', 'sensor.power_kw', 'sensor.energy', 'sensor.net_energy'];
    const t2 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
        graphs: [..._many.map(entity => ({ type: 'line', entities: [{ entity }] })), { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }, { height: 2000, mock: { series: true } });
    await t2.wait(1500);
    // (in the page: the counts, the visible lines of a box — its own, not a box under it —, a line clicked)
    await t2.E(`(()=>{ const I = el.instance, wrap = (name, key) => { const o = I[name]; I[name] = function() { window.__n[key]++; return o.apply(this, arguments); }; };
        window.__n = { redraws: 0, writes: 0, rebuilds: 0 };
        // (what they show worked out whole: not the graphs off the screen drawn after those on it — only)
        const _g = I.generateGraphDataFromCache; I.generateGraphDataFromCache = function(cause, only) { if( !only ) window.__n.redraws++; return _g.apply(this, arguments); }; wrap('writeLocalState', 'writes'); wrap('rebuildGraph', 'rebuilds');
        window.__lines = id => { const b = el.querySelector('#' + id); return b ? [...b.querySelectorAll('a')].filter(a => a.offsetParent && a.closest('[id$="_sub"], #eo_0') === b) : []; };
        // (a submenu's line: clicked unless its box is open already — a menu reopened soon opens the submenu it had open)
        window.__click = (id, k, final) => { const l = window.__lines(id), a = typeof k === 'string' ? l.find(x => x.id === k) : l[k]; if( final || !a.id || !el.querySelector('#' + a.id + '_sub')?.offsetParent ) a.click(); }; })()`);
    const _close = async () => { for( let k = 0; k < 4; k++ ) await t2.page.keyboard.press('Escape'); await t2.page.mouse.click(5, 1990); await t2.wait(250); };
    // (a path: the boxes and lines from the menu, [box id, line index]…)
    const _open = async path => { await _close(); await t2.E(`el.querySelector('#bo_0').click()`); await t2.wait(350);
        for( const [b, k] of path ) { await t2.E(`window.__click('${b}', ${JSON.stringify(k)}, false)`); await t2.wait(250); } };
    const _labels = id => t2.E(`window.__lines('${id}').map(a => [a.textContent, a.id || ''])`);
    // (every final choice of the sections: their lines, and the lines of their submenus — not an
    // entity searched, a color picked, a threshold added: a value typed, not chosen)
    const _choices = [];
    for( const sec of ['rep', 'appearance', 'interp', 'behavior'] ) {
        await _close(); await t2.E(`el.querySelector('#bo_0').click()`); await t2.wait(350);
        if( !await t2.E(`window.__lines('eo_0').some(a => a.id === 'eo_0_${sec}')`) ) continue;
        await _open([['eo_0', `eo_0_${sec}`]]);
        const top = await _labels(`eo_0_${sec}_sub`);
        for( const [k, [label, id]] of top.entries() ) {
            if( !label.endsWith('▸') ) { _choices.push({ name: sec + ' › ' + label, path: [['eo_0', `eo_0_${sec}`], [`eo_0_${sec}_sub`, k]] }); continue; }
            await _open([['eo_0', `eo_0_${sec}`], [`eo_0_${sec}_sub`, k]]);
            for( const [j, [l2]] of ( await _labels(id + '_sub') ).entries() )
                if( !l2.endsWith('▸') && !/Pick|Entity|Add/.test(l2) ) _choices.push({ name: sec + ' › ' + label + ' › ' + l2, path: [['eo_0', `eo_0_${sec}`], [`eo_0_${sec}_sub`, k], [id + '_sub', j]] });
        }
    }
    await t2.step(`every choice of the card's options menu (${_choices.length}) over 9 graphs: what they show worked out once at most, saved once at most, each graph built again once at most`, async () => {
        const bad = [];
        for( const c of _choices ) {
            const path = c.path;
            await _open(path.slice(0, -1));
            await t2.E(`window.__n = { redraws: 0, writes: 0, rebuilds: 0 }`);
            const [b, k] = path.at(-1); await t2.E(`window.__click('${b}', ${JSON.stringify(k)}, true)`); await t2.wait(900);
            const n = await t2.E('window.__n');
            if( n.redraws > 1 || n.writes > 1 || n.rebuilds > 9 ) bad.push(c.name + ' ' + JSON.stringify(n));
        }
        return _choices.length > 20 && !bad.length ? true : JSON.stringify({ n: _choices.length, bad });
    });
    done(await t2.close());

    // ── Every menu's box focusable: the menus close once the focus leaves their boxes — Safari gives a
    // click's focus to the nearest focusable box, never to the line (a link) clicked ──
    const t3 = await openCard(card(), { mock: { series: true } });
    await t3.wait(800);
    await t3.step('every box of a menu, a submenu, the entity selector\'s list and its submenus: focusable (tabindex)', async () => {
        await t3.E(`el.instance.menuSelector(0)`);
        const bad = await t3.E(`[...el.querySelectorAll('div[id^="es_"], div[id^="eo_"], div[id^="et_"], div[id^="ez_"]')]
            .filter(d => d.style.position === 'absolute' && d.style.borderStyle).filter(d => !d.hasAttribute('tabindex')).map(d => d.id)`);
        return !bad.length ? true : JSON.stringify(bad);
    });
    await t3.step('the entity selector\'s list, a line pressed 0.4 s then released, the focus given as Safari does (to the box, not the line): the line chosen — its display types opened to add it', async () => {
        // (Safari: a click never focuses the link clicked — the nearest focusable box around it gets the focus, else none has it)
        await t3.E(`el.addEventListener('mousedown', e => { const a = e.target.closest('a'); if( !a ) return; e.preventDefault(); const b = a.parentElement.closest('[tabindex]'); if( b ) b.focus(); else el.getRootNode().activeElement?.blur(); }, true)`);
        await t3.page.click('#b7_0'); await t3.wait(400);
        // (an entity without attributes, not on the card: its type's line pressed, its device's, then its own)
        const id = await t3.E(`selAll(0).find(id => !el.instance.graphs.some(g => g.entities.some(e => e.entity === id)) && !/^(climate|weather|sun)\\./.test(id))`);
        if( !id ) return 'no entity to add in the list';
        for( const line of [`selGroup(0, '${id}')`, `selDevice(0, '${id}')`] ) {
            const g = await t3.E(`linePt(${line})`);
            await t3.page.mouse.move(g.x, g.y); await t3.page.mouse.down(); await t3.wait(100); await t3.page.mouse.up(); await t3.wait(400);
        }
        const r = await t3.E(`(()=>{ const r = el.querySelector('#es_0_series_more a[data-entity="${id}"]').getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; })()`);
        await t3.page.mouse.move(r.x, r.y); await t3.page.mouse.down(); await t3.wait(400); await t3.page.mouse.up(); await t3.wait(800);
        const chosen = await t3.E(`!!addBox()`);
        return chosen ? true : `${id} not chosen`;
    });
    done(await t3.close());

    // ── A menu open, its focus lost without it being told (back in the app, the focus not given
    // back): a pointer put down out of it closes it, a click in it doesn't — every menu ──
    const t4 = await openCard(card(), { height: 900, mock: { series: true } });
    await t4.wait(1200);
    const _shown = id => t4.E(`(()=>{ const m=el.querySelector('#${id}'); return !!m && m.style.display!=='none'; })()`);
    // (its boxes deaf to the focus leaving them)
    const _deaf = id => t4.E(`(()=>{ const m=el.querySelector('#${id}'); m.addEventListener('focusout', e => e.stopImmediatePropagation(), true); for( const b of el.querySelectorAll('[id^="${id}"]') ) b.addEventListener('focusout', e => e.stopImmediatePropagation(), true); })()`);
    await t4.step('a menu whose focus was lost without it knowing (back in the app): a click in it leaves it open, a click out of it closes it at once — the options menu, a curve\'s, the entity selector', async () => {
        const out = [], away = { x: 500, y: 880 };
        const check = async (name, open, id, inside) => {
            await open(); await t4.wait(400); await _deaf(id);
            if( !await _shown(id) ) { out.push(name + ': not opened'); return; }
            const p = await t4.E(inside); await t4.page.mouse.click(p.x, p.y); await t4.wait(400);
            const stays = await _shown(id);
            await t4.page.mouse.click(away.x, away.y); await t4.wait(400);
            const closed = !await _shown(id);
            if( !stays || !closed ) out.push(`${name}: after a click in it open ${stays}, after a click out of it closed ${closed}`);
            for( let i = 0; i < 3; i++ ) await t4.page.keyboard.press('Escape'); await t4.wait(300);
        };
        const mid = sel => `(()=>{ const r=el.querySelector('${sel}').getBoundingClientRect(); return { x: r.left + 8, y: r.top + 4 }; })()`;
        await check('options', () => t4.E(`el.querySelector('#bo_0').click()`), 'eo_0', mid('#eo_0'));
        await check('curve', async () => t4.longPress(await t4.E('legendPt(0,0)')), 'et_0', mid('#et_0'));
        await check('entity selector', () => t4.page.click('history-explorer-card >> #b7_0'), 'es_0', mid('#es_0'));
        return out.length ? out.join(' / ') : true;
    });
    done(await t4.close());

    // ── The keyboard: Enter on through every menu of one line that opens a submenu, stopping
    // before any action — the display types always shown —; → one level, never an action ──
    const t5 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { mock: { series: true }, height: 900 });
    await t5.wait(1500);
    const shown5 = () => t5.E(`el.instance.graphs.flatMap(g=>g.entities.map(e=>e.entity)).join()`);
    const type5 = async id => { await t5.page.click('history-explorer-card >> #b7_0'); await t5.page.keyboard.press('Control+A'); await t5.page.keyboard.type(id); await t5.wait(500); };
    await t5.step('an entity typed whole: one Enter through each list of one line (its type, its device, the entity), down to its display types, shown, nothing added; a second Enter: its default (Smart), added', async () => {
        await type5('sensor.tank');
        await t5.page.keyboard.press('Enter'); await t5.wait(700);
        const r = { first: await shown5(), menu: await t5.E(`!!addBox()`), band: await t5.E(`addBand()?.textContent`) };
        await t5.page.keyboard.press('Enter'); await t5.wait(900); r.second = await shown5();
        return r.first === 'sensor.power' && r.menu && r.band === 'sensor.tank' && r.second === 'sensor.power,sensor.tank' ? true : JSON.stringify(r);
    });
    await t5.step('a binary sensor (one display type, Timeline): Enter stops at its display types all the same — the action never taken unseen —, a second Enter adds it, once', async () => {
        await type5('binary_sensor.a'); await t5.page.keyboard.press('Enter'); await t5.wait(700);
        const r = { first: await shown5(), types: await t5.E(`[...addBox().querySelectorAll('a')].map(a=>a.textContent).join()`) };
        await t5.page.keyboard.press('Enter'); await t5.wait(900); r.second = await shown5();
        return r.first === 'sensor.power,sensor.tank' && r.types === 'Timeline' && r.second === 'sensor.power,sensor.tank,binary_sensor.a' ? true : JSON.stringify(r);
    });
    await t5.step('→ on a line that opens a submenu: opened, one level; on a line that acts: nothing', async () => {
        await type5('sensor.rain');
        await t5.page.keyboard.press('ArrowDown'); await t5.page.keyboard.press('ArrowRight'); await t5.wait(400);
        const r = { device: await t5.E(`el.querySelector('#es_0_series').style.display`), entities: await t5.E(`el.querySelector('#es_0_series_more')?.style.display ?? 'none'`) };
        await t5.page.keyboard.press('ArrowDown'); await t5.page.keyboard.press('ArrowRight'); await t5.wait(400);
        r.entitiesAfter = await t5.E(`el.querySelector('#es_0_series_more')?.style.display ?? 'none'`);
        await t5.page.keyboard.press('ArrowDown'); await t5.page.keyboard.press('ArrowRight'); await t5.wait(400);
        r.display = await t5.E(`!!addBox()`);
        await t5.page.keyboard.press('ArrowDown'); await t5.page.keyboard.press('ArrowRight'); await t5.wait(600);
        r.after = await shown5();
        return r.device !== 'none' && r.entities === 'none' && r.entitiesAfter !== 'none' && r.display && r.after === 'sensor.power,sensor.tank,binary_sensor.a' ? true : JSON.stringify(r);
    });
    done(await t5.close());

    // ── A small window (set by the user: every menu and submenu alike, as the entity selector's
    // lists): no box taller than the room it has — shorter, its lines scrolling, inside the
    // window; a submenu never above its menu ──
    const t6 = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { height: 300, mock: { series: true } });
    await t6.wait(1500);
    // (each box shown: inside the window, scrolling what it can't show; a submenu not above its menu)
    const boxes6 = () => t6.E(`(()=>{ const out=[]; for( const b of el.querySelectorAll('[data-card-menu]') ) { if( b.style.display==='none' || !b.offsetParent ) continue;
        const r=b.getBoundingClientRect(); out.push({ id:b.id, top:Math.round(r.top), bottom:Math.round(r.bottom), scrolls: b.scrollHeight > b.clientHeight + 1, overflow: getComputedStyle(b).overflowY }); } return out; })()`);
    const fits6 = l => l.every(b => b.top >= 0 && b.bottom <= 300 && ( !b.scrolls || b.overflow === 'auto' ));
    await t6.step('the range menu in a 300 px window: inside it, shorter, its lines scrolling', async () => {
        await t6.E(`el.querySelector('#by_0').click()`); await t6.wait(500);
        const l = await boxes6();
        await t6.page.keyboard.press('Escape'); await t6.page.mouse.click(5, 295); await t6.wait(400);
        return l.length && fits6(l) && l.some(b => b.scrolls) ? true : JSON.stringify(l);
    });
    await t6.step('a curve\'s menu and its Appearance submenu in a 300 px window: each inside it, scrolling what it can\'t show, the submenu never above its menu', async () => {
        await t6.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.showEntityCurveMenu(0, g.entities[0].entity, g, { from: 'label', clientX: 100, clientY: 150 }); })()`); await t6.wait(300);
        await t6.E(`el.querySelector('#et_0_appearance').click()`); await t6.wait(400);
        const l = await boxes6(), menu = l.find(b => b.id === 'et_0'), sub = l.find(b => b.id === 'et_0_appearance_sub');
        await t6.page.keyboard.press('Escape'); await t6.page.keyboard.press('Escape'); await t6.page.mouse.click(5, 295); await t6.wait(400);
        return menu && sub && fits6(l) && sub.top >= menu.top && l.some(b => b.scrolls) ? true : JSON.stringify(l);
    });
    done(await t6.close());

    // ── A curve of states (stateMap): its menu, as any curve's ──
    t = await openCard({ type: 'custom:history-explorer-card', graphs: [{ type: 'line', entities: [{ entity: 'sensor.clim_mode', stateMap: [{ value: 'cold', label: 'Cold' }, { value: 'hot', label: 'Hot' }] }, { entity: 'sensor.power' }] }] }, { mock: { series: true }, height: 700 });
    await t.wait(1500);
    await t.step('a long-press on the label of a curve whose state is a text: its curve menu', async () => {
        await t.longPress(await t.E('legendPt(0,0)')); await t.wait(400);
        const r = await t.E(`(()=>{ const m = el.querySelector('#et_0'); return [m.style.display, !!m.querySelector('#et_0_appearance'), m.querySelector('#et_0_title').textContent]; })()`);
        return r[0] === 'block' && r[1] && r[2] === 'sensor.clim_mode' ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
