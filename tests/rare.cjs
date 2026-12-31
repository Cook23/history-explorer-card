// What a card meets rarely, that no other suite plays: a YAML ill-formed in parts, a value's click
// going to a page, the recorded entities that can't be listed, the entities' list exported, a
// group's first, last and sum, the average of an angle, the end snapped to each unit, two cards
// setting defaultInfoPanel differently, a threshold's value changed, a threshold deleted
const { openCard } = require('./lib.cjs');

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    const card = (more = {}) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, ...more });
    const WARNED = `window.__warned=[]; { const w=console.warn; console.warn=(...a)=>{ __warned.push(a.join(' ')); w(...a); }; }`;

    // ── A YAML ill-formed in parts: each part skipped, said, the rest shown ──
    let t = await openCard(card({ filterEntities: [3, '*power*'], graphs: [
        'sensor.rain', { type: 'line', title: 'No list', entities: 'sensor.rain' }, { group: 'sensor.rain' },
        { group: [5, { type: 'line', entities: [{ entity: 'sensor.tank' }] }] },
        { type: 'line', title: 'Mixed', entities: [{ name: 'no entity' }, { entity: '' }, 7, { entity: 'sensor.power', process: 'state *' }, 'sensor.power2'] },
        { type: 'line', entities: [{ entity: 'sensor.*rain*', exclude: [4, 'nothing'] }] }] }), { mock: { series: true }, height: 1400, init: WARNED });
    await t.step('ill-formed parts of the YAML (a graph, a group, an entity, a pattern, a process): each skipped with a warning naming it, the others shown', async () => {
        const g = await t.graphs(), w = await t.E('__warned.filter(x => x.startsWith("history-explorer-card:"))');
        const said = ['graphs: "sensor.rain"', "graph 'No list' entities", 'graphs group: "sensor.rain"', 'graphs group: 5', `graph 'Mixed' entities: {"name":"no entity"}`, `graph 'Mixed' entities: 7`, 'process: "state *"', 'filterEntities / excludeFilterEntities: 3', 'filterEntities / excludeFilterEntities: 4'];
        const missing = said.filter(s => !w.some(x => x.includes(s)));
        const drawn = await t.E(`datasets(1).map(d => d.n > 10)`);
        return g.length === 3 && /tank/.test(g[0]) && /power\+power2/.test(g[1]) && /rain/.test(g[2]) && !missing.length && drawn.every(Boolean) ? true : JSON.stringify({ g, missing, drawn, w });
    });
    done(await t.close());
    t = await openCard(card({ graphs: { type: 'line', entities: ['sensor.power'] }, group: [{ entities: ['sensor.power'] }] }), { mock: { series: true }, init: WARNED });
    await t.step('graphs: not a list, group: of items on the card: no graph, both said; an entity can still be added', async () => {
        const w = await t.E('__warned.join()'), n = ( await t.graphs() ).length;
        await t.E(`el.instance.addEntity('sensor.power')`).catch(() => {}); await t.wait(500);
        return n === 0 && /graphs: .*not a list/.test(w) && /group: .*goes in graphs/.test(w) && await t.E(`!!el.querySelector('#b7_0')`) ? true : JSON.stringify({ n, w });
    });
    done(await t.close());

    // ── A card added from Home Assistant's picker ──
    t = await openCard(card({ graphs: [] }), {});
    await t.step('a card added from the dashboard: a cardName of its own, never twice the same', async () => {
        const r = await t.E(`[1, 2].map(() => el.constructor.getStubConfig().cardName)`);
        return r.every(n => /^historycard-\d+$/.test(n)) && r[0] !== r[1] ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── tapAction: navigate, url ──
    t = await openCard(card({ showState: true, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', tapAction: { action: 'navigate', navigation_path: '#/lovelace/other' } },
        { entity: 'sensor.power2', tapAction: { action: 'url', url_path: 'https://example.com/x' } }, { entity: 'sensor.rain', tapAction: { action: 'navigate' } }] }] }),
        { mock: { series: true }, init: `window.__opened=[]; window.open=u=>{ __opened.push(u); }; window.__moved=0; window.addEventListener('location-changed', ()=>{ __moved++; }); window.__info=0; document.addEventListener('hass-more-info', ()=>{ __info++; });` });
    await t.wait(1000);
    await t.step('tapAction: navigate — Home Assistant\'s page changed; url — the address opened; navigate without a path — nothing', async () => {
        const click = async i => { const p = await t.E(`(()=>{ const c=graphAt(0).chart, b=c.legend.legendHitBoxes[${i}], r=c.canvas.getBoundingClientRect(); return { x: r.left+b.left+b.width-8, y: r.top+b.top+b.height/2 }; })()`); await t.page.mouse.click(p.x, p.y); await t.wait(700); };
        const look = () => t.E(`({ hash: location.hash, moved: __moved, opened: __opened.join(), info: __info })`);
        await click(0); const a = await look(); await click(1); const b = await look(); await click(2); const c = await look();
        return a.hash === '#/lovelace/other' && a.moved === 1 && !a.opened && b.opened === 'https://example.com/x' && b.moved === 1 && JSON.stringify(c) === JSON.stringify(b) && !c.info ? true : JSON.stringify({ a, b, c });
    });
    done(await t.close());

    // ── recordedEntitiesOnly, Home Assistant not answering: no list, or the one there ──
    t = await openCard(card({ recordedEntitiesOnly: true, graphs: [] }), { mock: { series: true, fail: ['history/history_during_period'] } });
    await t.step('recordedEntitiesOnly, the list refused by Home Assistant: none, the field saying so; a click asks it again, one more with the focus there too — the list open filled once answered', async () => {
        const _now = () => t.E(`({ n: selAll(0).length, field: el.querySelector('#b7_0').placeholder, asked: window.__asked })`);
        await t.wait(800);
        const was = await _now();
        await t.E(`(()=>{ const h = el.instance._hass, ws = h.callWS; window.__asked = 0; window.__ok = false; h.callWS = d => !/^history/.test(d.type) ? ws.call(h, d) : ( __asked++, new Promise((y, n) => setTimeout(() => __ok ? y({ 'sensor.power': [] }) : n(new Error('lost')), 300)) ); })()`);
        await t.page.click('#b7_0'); await t.wait(600); const first = await _now();
        await t.E('window.__ok = true'); await t.page.click('#b7_0'); await t.wait(600); const again = await _now();
        const open = await t.E('el.instance.selectorListOpen(0)');
        await t.page.click('#b7_0'); await t.wait(600); const after = await _now();
        const none = r => r.n === 0 && r.field === 'Entities unavailable';
        return none(was) && none(first) && first.asked === 1 && again.asked === 2 && again.n === 1 && again.field === 'Add an entity' && open && after.asked === 2 ? true : JSON.stringify({ was, first, again, open, after });
    });
    done(await t.close());
    t = await openCard(card({ recordedEntitiesOnly: true, graphs: [] }), { mock: { series: true, fail: ['history/history_during_period'] } });
    await t.step('the list refused, nothing clicked: asked again by the card itself, some 10 s later — a card without curves too', async () => {
        const field = () => t.E(`el.querySelector('#b7_0').placeholder`), was = await field();
        await t.E(`(()=>{ const h = el.instance._hass, ws = h.callWS; h.callWS = d => /^history/.test(d.type) ? Promise.resolve({ 'sensor.power': [] }) : ws.call(h, d); })()`);
        await t.wait(4000); const before = await field();
        for( let i = 0; i < 15 && await field() === before; i++ ) await t.wait(1000);
        const after = await field();
        return was === 'Entities unavailable' && before === was && after === 'Add an entity' ? true : JSON.stringify({ was, before, after });
    });
    done(await t.close());
    t = await openCard(card({ recordedEntitiesOnly: true, graphs: [] }), { mock: { series: true } });
    await t.step('the list there, asked again (the card shown again, an entity created), Home Assistant not answering: kept — the recorded entities only —, the field saying it is out of date; its focus asks again, answered: made again', async () => {
        await t.wait(1500);
        const _now = () => t.E(`({ n: selAll(0).length, field: el.querySelector('#b7_0').placeholder })`), was = await _now();
        await t.E(`(()=>{ const h = el.instance._hass; window.__ws2 = h.callWS; h.callWS = d => /^history/.test(d.type) ? Promise.reject(new Error('lost')) : __ws2.call(h, d); h.states['sensor.created'] = { ...h.states['sensor.power'], entity_id: 'sensor.created' }; el.instance.refreshEntityList(); })()`);
        await t.wait(500); const failed = await _now();
        await t.E(`(()=>{ const h = el.instance._hass; h.callWS = d => /^history/.test(d.type) ? Promise.resolve({ 'sensor.power': [] }) : __ws2.call(h, d); })()`);
        await t.page.click('#b7_0'); await t.wait(500); const again = await _now();
        return was.n > 1 && was.field === 'Add an entity' && failed.n === was.n && failed.field === 'Add an entity (list out of date)' && again.n === 1 && again.field === 'Add an entity' ? true : JSON.stringify({ was, failed, again });
    });
    done(await t.close());

    // ── Export ▸ Entities list, All entities list ──
    t = await openCard(card({ csv: { separator: ';' }, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'climate.salon', attribute: 'current_temperature' }] }] }), { mock: { series: true } });
    await t.step('Export ▸ Entities list: a line an entity shown — an attribute\'s, its entity —, its device, name, id, integration, classes, unit, state and type; All entities list: every one the selector lists', async () => {
        const save = async key => { await t.E('captureSave()'); await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300); await t.E(`el.querySelector('#eo_0_export').click()`); await t.wait(300);
            await t.E(`el.querySelector('#eo_0_${key}').click()`); for( let i = 0; i < 30 && !await t.E('!!window.__saved'); i++ ) await t.wait(100);
            await t.wait(400); const s = await t.E('window.__saved'); return { name: s?.name, rows: ( s?.text ?? '' ).trim().split('\r\n').map(l => l.split(';')) }; };
        const a = await save('export_entities'), b = await save('export_all_entities');
        await t.page.click('#b7_0'); await t.wait(400); const listed = await t.E('new Set(selAll(0)).size'); await t.page.keyboard.press('Escape');
        const p = a.rows.find(r => r[2] === 'sensor.power');
        return /^Entities - \d{4}-\d\d-\d\d \d\d-\d\d\.csv$/.test(a.name) && a.rows[0].join() === 'Device,Name,Entity ID,Integration,Device class,State class,Unit,State,Type'
            && a.rows.slice(1).map(r => r[2]).sort().join() === 'climate.salon,sensor.power' && p[0] === 'Ecowitt' && p[6] === 'W' && p[8] === 'Power' && b.rows.length - 1 === listed ? true : JSON.stringify({ a, n: b.rows.length - 1, listed });
    });
    done(await t.close());

    // ── aggregateFunc: first, last, sum; showStats of an angle ──
    // (a day's hours: 3, 8 then 5 at 5, 25 and 50 minutes past; a wind held 350° then 10°, an hour each)
    const CLOCK = '2026-11-20T12:00:00Z', hours = [...Array(30).keys()];
    t = await openCard(card({ groupBy: 'hour', graphs: [{ type: 'line', entities: ['first', 'last', 'sum'].map(f => ({ entity: 'sensor.power', name: f, aggregateFunc: f })) },
        { type: 'line', showStats: true, groupBy: 'interval', entities: [{ entity: 'sensor.wind' }] }] }), { clock: CLOCK, mock: { rows: {
            'sensor.power': hours.flatMap(h => [[h * 3600 + 3300, '3'], [h * 3600 + 2100, '8'], [h * 3600 + 600, '5']]).sort((a, b) => b[0] - a[0]),
            'sensor.wind': hours.map(h => [h * 3600 + 3600, h % 2 ? '350' : '10']).sort((a, b) => b[0] - a[0]) } } });
    await t.wait(1500);
    await t.step('aggregateFunc: first, last, sum — 5 in force as the hour starts, then 3, 8, 5: first 5, last 5, sum 16 — the value in force, the hour before\'s, not counted twice', async () => {
        const r = await t.E(`(()=>{ const now = Date.parse('${CLOCK}'); return graphAt(0).chart.data.datasets.map(d => [d.label.split(' ')[0], [...new Set(d.data.filter(p => p.y !== null && +new Date(p.x) > now - 20 * 3600e3 && +new Date(p.x) < now - 3 * 3600e3).map(p => p.y))].join()]); })()`);
        return JSON.stringify(r) === JSON.stringify([['first', '5'], ['last', '5'], ['sum', '16']]) ? true : JSON.stringify(r);
    });
    await t.step('showStats of an angle, 350° and 10° as long each: its average 0°, never 180°', async () => {
        const r = await t.E(`el.innerText.match(/Average\\s*([\\d.,]+)/)?.[1] ?? el.instance.graphs[1].canvas.parentNode.innerText`);
        return ['0', '360'].includes(String(r)) || Math.min(Number(r), 360 - Number(r)) < 2 ? true : JSON.stringify(r);
    });
    await t.step('realTimeStep in uppercase, each unit: 1H the hour\'s end, 1D midnight, 1O the month\'s end, 1Y the year\'s; in lowercase, from now', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, P = I.pconfig, was = P.realTimeStep, at = s => { P.realTimeStep = s; return new Date(I.realTimeEnd()).toISOString().slice(0, 16); }; const r = ['1H', '1D', '1O', '1Y', '2w', '1o', '1y'].map(at); P.realTimeStep = was; return r; })()`);
        return r.join() === '2026-11-20T13:00,2026-11-21T00:00,2026-12-01T00:00,2027-01-01T00:00,2026-12-04T12:00,2026-12-20T12:00,2027-11-20T12:00' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Two cards setting an option for all the cards differently ──
    t = await openCard(card({ defaultInfoPanel: true, infoPanel: { lineMode: 'lines', ylock: true }, gestures: { longPress: 700, precision: 9 }, graphs: [] }), { init: `window.__alerts=[]; window.alert=m=>{ __alerts.push(m); };` });
    const _with = cards => t.E(`(async()=>{ const I = el.instance, before = __alerts.length, ws = I._hass.callWS, seen = {};
        I._hass.callWS = d => { if( d.type === 'frontend/get_user_data' ) return Promise.resolve({ value: { enabled: true, cards: ${JSON.stringify(cards)} } }); if( d.type === 'frontend/set_user_data' ) { seen.saved = d.value; return Promise.resolve(); } return ws.call(I._hass, d); };
        await I._registerOptionsForAll(); I._hass.callWS = ws; return { before, alerts: __alerts.slice(before), cards: Object.keys(seen.saved.cards).map(k => k === I.id ? 'mine' : k).sort().join(), enabled: seen.saved.enabled }; })()`);
    await t.step('defaultInfoPanel, infoPanel, a gesture set otherwise by another card: said, naming each option and the cards; the oldest one left out from then on', async () => {
        const r = await _with({ old: { options: { defaultInfoPanel: false }, ts: 1 }, newer: { options: { infoPanel: { lineMode: 'curves' }, 'gestures.longPress': 400 }, ts: 2 } }), a = r.alerts[0] ?? '';
        return r.before === 0 && r.alerts.length === 1 && /defaultInfoPanel\n  old: false/.test(a) && /infoPanel\n  newer: \{"lineMode":"curves"\}/.test(a) && /gestures\.longPress\n  newer: 400\n  \S+: 700/.test(a) && !/precision/.test(a) && r.cards === 'mine,newer' && r.enabled === true ? true : JSON.stringify(r);
    });
    await t.step('the same values, in another order, or other options set by another card: nothing said, every card kept', async () => {
        const r = await _with({ same: { options: { defaultInfoPanel: true, infoPanel: { ylock: true, lineMode: 'lines' }, 'gestures.longPress': 700 }, ts: 1 }, other: { options: { 'gestures.precisionTouch': 15 }, ts: 2 } });
        return !r.alerts.length && r.cards === 'mine,other,same' ? true : JSON.stringify(r);
    });
    await t.step('the info panel switched from the menu: the switch saved, what the cards declare beside it kept', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, ws = I._hass.callWS, seen = [];
            I._hass.callWS = d => { if( d.key !== 'history-explorer-infopanel-enabled' ) return ws.call(I._hass, d); if( d.type === 'frontend/get_user_data' ) return Promise.resolve({ value: { enabled: true, cards: { other: { options: { defaultInfoPanel: true }, ts: 1 } } } }); seen.push(d.value); return Promise.resolve(); };
            I.toggleInfoPanel(); await new Promise(r => setTimeout(r, 200)); I._hass.callWS = ws; return seen; })()`);
        return r.length === 1 && typeof r[0].enabled === 'boolean' && r[0].cards?.other?.options.defaultInfoPanel === true ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Color ▸ Entity ▸ Thresholds ▸: a threshold's value changed, one deleted by a long press ──
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', color: { 100: 'blue', 400: 'red', default: 'grey' } }] }] }), { mock: { series: true }, height: 900 });
    await t.wait(1000);
    await t.step('Thresholds ▸: a threshold\'s value changed — kept in order, its color with it —; a long press on one deletes it, that one only', async () => {
        const click = async s => { await t.E(`el.querySelector('${s}').click()`); await t.wait(300); }, id = '#et_0_appearance_color_entity_series_th';
        const now = () => t.E(`JSON.stringify(graphAt(0).entities[0].color)`);
        await t.E(`(()=>{ const I=el.instance, g=I.graphs[0]; I.showEntityCurveMenu(0, g.entities[0].entity, g, { from: 'label', clientX: 100, clientY: 100 }); })()`); await t.wait(300);
        await click('#et_0_appearance'); await click('#et_0_appearance_color'); await click('#et_0_appearance_color_entity');
        await t.page.click('label[id$="_entity_field"] input'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type('sensor.power'); await t.wait(400);
        await t.pickEntity(2, 'sensor.power'); await t.wait(300); await click(id);
        const labels = () => t.E(`[...el.querySelectorAll('${id}_sub a')].map(a => a.textContent.trim()).filter(s => s.startsWith('≥')).join()`), l0 = await labels();
        await click(id + '_t0'); await t.E(`(()=>{ const i=el.querySelector('${id}_t0_value'); i.value='500'; i.dispatchEvent(new Event('change')); })()`); await t.wait(900);
        const c1 = await now(), l1 = await labels();
        await t.page.keyboard.press('Escape'); await t.wait(300);
        const p = await t.E(`(()=>{ const r=el.querySelector('${id}_t0').getBoundingClientRect(); return { x: r.left+15, y: r.top+r.height/2 }; })()`);
        const under = await t.E(`(()=>{ const e=el.getRootNode().elementFromPoint(${p.x}, ${p.y}); return (e?.closest('a')??e)?.id; })()`);
        // (the browser's context menu of that press, on the line now there: ignored)
        await t.page.mouse.move(p.x, p.y); await t.page.mouse.down(); await t.wait(900);
        await t.E(`el.getRootNode().elementFromPoint(${p.x}, ${p.y})?.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, composed: true, cancelable: true }))`); await t.page.mouse.up(); await t.wait(900);
        const c2 = await now();
        return /100.*400/.test(l0) && /400.*500/.test(l1) && /\[400,.*\[500,/.test(c1) && !/400/.test(c2) && /500/.test(c2) ? true : JSON.stringify({ l0, c1, l1, c2, p, under });
    });
    done(await t.close());

    return { passed, failed };
};
