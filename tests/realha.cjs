// What depends on Home Assistant's own frontend, checked in a real one — not among the suites of
// run.cjs: it needs Home Assistant installed. usage: node tests/realha.cjs <its hass program> [<lowpass_dt's custom_components>]
// (python 3.14: uv venv; uv pip install homeassistant home-assistant-frontend). A configuration of
// its own, made in a temporary folder, its user made by the onboarding, its states given by REST.
// - the card loaded by frontend: extra_module_url (README_Full.md, Load at startup)
// - the info panel in an entity's dialog, on a page without any dashboard opened
// - the entities not recorded listened to, whatever the page, and after the page is loaded again
// - its registries given after the dashboard is shown; stopped, then started again; a device whose clock is wrong
// - with lowpass_dt (github.com/Cook23/lowpass_dt): a raw sensor, not recorded, beside its filtered one
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');

// (localhost: its service worker, its own cache, there as in https)
const PORT = 8129, BASE = `http://localhost:${PORT}`, CARD = path.join(__dirname, '..', 'history-explorer-card.js');
const URL_CARD = '/local/community/history-explorer-card/history-explorer-card.js';
// (lowpass_dt's custom_components, when given)
const LOWPASS = process.argv[3];
const wait = ms => new Promise(r => setTimeout(r, ms));

function configuration(dir)
{
    fs.mkdirSync(path.join(dir, 'www/community/history-explorer-card'), { recursive: true });
    fs.copyFileSync(CARD, path.join(dir, 'www/community/history-explorer-card/history-explorer-card.js'));
    fs.writeFileSync(path.join(dir, 'configuration.yaml'), `
homeassistant: { name: Test, time_zone: Europe/Paris }
http: { server_port: ${PORT}, server_host: 127.0.0.1 }
api:
config:
history:
recorder: { commit_interval: 5, exclude: { entity_globs: ['sensor.free*'] } }
frontend: { extra_module_url: ['${URL_CARD}'] }
lovelace:
  resource_mode: yaml
  resources: []
  dashboards:
    hec-test: { mode: yaml, title: Test, filename: dash.yaml }
`);
    if( LOWPASS ) {
        fs.cpSync(LOWPASS, path.join(dir, 'custom_components'), { recursive: true });
        fs.appendFileSync(path.join(dir, 'configuration.yaml'), 'lowpass_dt: { sensors: [{ source: sensor.free, tau: 5, max_rate_dt: 1 }] }\n');
    }
    fs.writeFileSync(path.join(dir, 'dash.yaml'), `
views:
  - title: Card
    path: card
    cards:
      - type: custom:history-explorer-card
        cardName: real
        defaultTimeRange: 1h
        defaultInfoPanel: true
        graphs:
          - { type: line, entities: [{ entity: sensor.free }, { entity: sensor.kept }] }
          - { type: line, entities: [{ entity: sensor.free, attribute: level }] }
  - title: Lowpass
    path: lowpass
    cards:
      - type: custom:history-explorer-card
        cardName: lowpass
        defaultTimeRange: 15m
        graphs:
          - { type: line, entities: [{ entity: sensor.lp_free }, { entity: sensor.free }] }
`);
}

async function call(url, body, token, form = false)
{
    const r = await fetch(BASE + url, { method: body ? 'POST' : 'GET', body: body && ( form ? new URLSearchParams(body) : JSON.stringify(body) ),
        headers: { ...( body && !form ? { 'Content-Type': 'application/json' } : {} ), ...( token ? { Authorization: 'Bearer ' + token } : {} ) } });
    if( !r.ok ) throw new Error(`${url}: ${r.status} ${await r.text()}`);
    return r.json().catch(() => null);
}

(async () => {
    const hass = process.argv[2];
    if( !hass ) { console.log('usage: node tests/realha.cjs <hass>'); process.exit(2); }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hec-realha-'));
    configuration(dir);
    const log = fs.openSync(path.join(dir, 'out.log'), 'w'), start = () => spawn(hass, ['-c', dir], { stdio: ['ignore', log, log] });
    let ha = start();
    const end = code => { ha.kill(); console.log(code ? `Home Assistant's log: ${dir}/out.log` : ''); process.exit(code); };
    let passed = 0, failed = 0;
    const step = async (name, fn) => { let r; try { r = await fn(); } catch( e ) { r = 'SCRIPT ' + e.message.split('\n')[0]; }
        if( r === true ) passed++; else failed++; console.log(( r === true ? '  ✓ ' : '  ✗ ' ) + name + ( r === true ? '' : '  -> ' + JSON.stringify(r) )); };
    try {
        for( let k = 0; ; k++ ) { try { await call('/api/onboarding'); break; } catch( e ) { if( k > 180 ) throw new Error('Home Assistant not started'); await wait(1000); } }
        const client_id = BASE + '/', { auth_code } = await call('/api/onboarding/users', { client_id, name: 'test', username: 'test', password: 'test-local', language: 'en' });
        const tok = await call('/auth/token', { client_id, grant_type: 'authorization_code', code: auth_code }, null, true), A = tok.access_token;
        for( const [s, b] of [['core_config', {}], ['analytics', {}], ['integration', { client_id, redirect_uri: client_id }]] ) await call('/api/onboarding/' + s, b, A).catch(() => {});
        const set = ( id, v ) => call('/api/states/' + id, { state: String(v), attributes: { friendly_name: id.slice(7), unit_of_measurement: 'W', state_class: 'measurement', level: v * 10 } }, A);
        // The answers to these requests of page p held that long (ms): a slow device's
        const slow = (p, types, ms) => p.routeWebSocket(/api\/websocket/, ws => { const srv = ws.connectToServer(), held = new Set();
            ws.onMessage(m => { for( const x of [].concat(JSON.parse(m)) ) if( types.includes(x.type) ) held.add(x.id); srv.send(m); });
            srv.onMessage(m => { const l = [].concat(JSON.parse(m)), late = l.filter(x => held.has(x.id)), now = l.filter(x => !held.has(x.id));
                if( !late.length ) return ws.send(m); if( now.length ) ws.send(JSON.stringify(now)); setTimeout(() => ws.send(JSON.stringify(late)), ms); }); });
        const speak = async values => { for( const v of values ) { await set('sensor.free', v); await set('sensor.kept', v); await wait(1100); } };
        // (its recorder writes once it's started)
        while( ( await call('/api/config', null, A) ).state !== 'RUNNING' ) await wait(500);
        await speak([1, 2]); await wait(1500);

        const browser = await chromium.launch(), tokens = JSON.stringify({ ...tok, hassUrl: BASE, clientId: client_id, expires: Date.now() + 17e5 });
        // A device: its browser's storage its own
        const device = async () => { const c = await browser.newContext({ viewport: { width: 1200, height: 900 } }); await c.addInitScript(t => localStorage.setItem('hassTokens', t), tokens);
            const p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); p.sent = [];
            p.on('websocket', w => w.on('framesent', f => { for( const m of [].concat(JSON.parse(f.payload)) ) if( m.type === 'subscribe_entities' && m.entity_ids ) p.sent.push(m.entity_ids.join()); })); return p; };
        // (any depth of shadow roots)
        const FIND = `(name => { const f = r => { for( const e of r.querySelectorAll('*') ) { if( e.localName === name ) return e; const x = e.shadowRoot && f(e.shadowRoot); if( x ) return x; } return null; }; return f(document); })`;
        const open = async (p, url) => { await p.goto(BASE + url); await p.waitForFunction(`!!document.querySelector('home-assistant')?.hass?.states`, null, { timeout: 40000 }); await wait(2500); };
        // (another page of Home Assistant, the page not loaded again)
        const go = async (p, url) => { await p.evaluate(`history.pushState(null, '', '${url}'); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }))`); await wait(2500); };
        const rows = (p, id = 'sensor.free') => p.evaluate(`${FIND}('history-explorer-card')?.instance?.cache?.layers.history.get('${id}')?.rows.map(x => Number(x.state)) ?? []`);
        const drawn = p => p.evaluate(`${FIND}('history-explorer-card').instance.graphsInDisplayOrder().map(g => g.chart.data.datasets[0].data.map(x => x.y))`);
        const dialog = async (p, id) => { await p.evaluate(`document.querySelector('home-assistant').dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: '${id}' }, bubbles: true, composed: true }))`); await wait(3500);
            return p.evaluate(`(() => { const h = ${FIND}('ha-more-info-history'); return !h ? 'no history' : h.shadowRoot.querySelector('#maincard') ? { graphs: h.hec_instance?.graphs.length, canvas: !!h.shadowRoot.querySelector('canvas'), drawn: h.hec_instance?.graphs[0]?.chart.data.datasets[0].data.length, values: h.hec_instance?.cache.layers.history.get('${id}')?.rows.map(x => Number(x.state)) } : 'native'; })()`); };
        const has = (l, v) => v.every(x => l.includes(x));

        console.log('Home Assistant ' + ( await call('/api/config', null, A) ).version);
        let p = await device();
        await step('a page without any dashboard (Settings): the card\'s file run, no error, its element defined; the dialog Home Assistant\'s own while the panel is off', async () => {
            await open(p, '/config/entities');
            // (its port of its own confirmed: put back otherwise, Home Assistant started again 5 minutes later)
            await p.evaluate(`document.querySelector('home-assistant').hass.callWS({ type: 'http/config/promote' })`).catch(() => {}); await open(p, '/config/entities');
            const r = { defined: await p.evaluate(`!!customElements.get('history-explorer-card')`), dialog: await dialog(p, 'sensor.kept'), errors: p.errors };
            return r.defined && r.dialog === 'native' && !r.errors.length || r;
        });
        await step('the dashboard opened, without any resource: the card shown, its entity not recorded listened to, that one only', async () => {
            await open(p, '/hec-test/card'); await speak([3]);
            const r = { rows: await rows(p), sent: p.sent, recorded: await p.evaluate(`[...${FIND}('history-explorer-card').instance._recorded].filter(x => /^sensor.(free|kept)$/.test(x)).join()`) };
            return has(r.rows, [2, 3]) && r.sent.join('|') === 'sensor.free' && r.recorded === 'sensor.kept' || r;
        });
        await step('another page of Home Assistant, then back: the states heard meanwhile in its curves — the entity\'s, its attribute\'s', async () => {
            await go(p, '/config/entities'); await speak([4, 5, 6]); await go(p, '/hec-test/card'); await wait(2500);
            const r = { state: await rows(p), level: await rows(p, 'sensor.free.level'), drawn: await drawn(p) };
            return has(r.state, [3, 4, 5, 6]) && has(r.level, [30, 40, 50, 60]) && r.drawn[0].at(-1) === 6 && r.drawn[1].at(-1) === 60 || r;
        });
        await step('the page loaded again elsewhere — no dashboard opened —: listened to at once', async () => {
            p.sent = []; await open(p, '/config/entities'); const r = { sent: [...p.sent] };
            return r.sent.join('|') === 'sensor.free' || r;
        });
        await step('its dashboard opened only then: what was heard before the page was loaded again, and since', async () => {
            await speak([7, 8]); await go(p, '/hec-test/card'); await wait(2500); const r = await rows(p);
            return has(r, [3, 4, 5, 6, 7, 8]) || r;
        });
        await step('the connection lost, then back: listened to again, each state once', async () => {
            await go(p, '/config/entities'); await p.evaluate(`window.hassConnection.then(({ conn }) => conn.reconnect(true))`); await wait(4000);
            await speak([9]); await go(p, '/hec-test/card'); await wait(2500); const r = await rows(p);
            return has(r, [8, 9]) && new Set(r).size === r.length || r;
        });
        await step('the info panel, on (defaultInfoPanel): in the dialog, on a page without any dashboard — a recorded entity\'s history, one not recorded what was heard of it', async () => {
            await open(p, '/config/entities'); const r = { kept: await dialog(p, 'sensor.kept') };
            await open(p, '/config/entities'); r.free = await dialog(p, 'sensor.free'); r.errors = p.errors;
            return r.kept.drawn && r.free.drawn && r.kept.canvas && has(r.kept.values, [5, 9]) && r.free.canvas && has(r.free.values, [5, 9]) && !r.errors.length || r;
        });
        await step('another device, where no card was ever shown: the panel in the dialog all the same (Home Assistant\'s user data)', async () => {
            const q = await device(); await open(q, '/config/entities'); await dialog(q, 'sensor.kept'); await open(q, '/config/entities');
            const r = { dialog: await dialog(q, 'sensor.kept'), errors: q.errors }; await q.context().close();
            return r.dialog.canvas && !r.errors.length || r;
        });
        if( LOWPASS ) await step('lowpass_dt: the raw sensor, not recorded, beside its filtered one, recorded — both drawn, the raw one\'s values heard on another page all there', async () => {
            const q = await device(); await open(q, '/hec-test/lowpass'); await go(q, '/config/entities'); await speak([20, 60, 20, 60, 20]); await go(q, '/hec-test/lowpass'); await wait(4000);
            const r = await q.evaluate(`(() => { const I = ${FIND}('history-explorer-card').instance, of = id => I.cache.layers.history.get(id).rows; return { recorded: ['sensor.lp_free', 'sensor.free'].map(id => I._recorded.has(id)).join(),
                raw: of('sensor.free').map(x => Number(x.state)), filtered: of('sensor.lp_free').filter(x => !x.live).map(x => Number(x.state)), drawn: I.graphs[0].chart.data.datasets.map(d => d.data.length) }; })()`);
            r.sent = q.sent.join('|'); r.errors = q.errors; if( process.env.SHOT ) await q.screenshot({ path: process.env.SHOT }); await q.context().close();
            const f = r.filtered.filter(x => x > 10);
            return r.recorded === 'true,false' && r.sent === 'sensor.free' && r.raw.slice(-5).join() === '20,60,20,60,20' && f.length && Math.max(...f) < 60 && r.drawn.every(n => n > 2) && !r.errors.length || r;
        });
        await step('the file run twice, from two URLs (its resource left there): one element, one subscription, no error', async () => {
            const q = await device(); await open(q, '/hec-test/card'); q.sent = [];
            await q.addInitScript(() => document.addEventListener('DOMContentLoaded', () => import('/local/community/history-explorer-card/history-explorer-card.js?v=0')));
            await open(q, '/config/entities'); const r = { sent: q.sent, dialog: await dialog(q, 'sensor.kept'), errors: q.errors }; await q.context().close();
            return r.sent.join('|') === 'sensor.free' && r.dialog.canvas && !r.errors.length || r;
        });
        for( const [name, type] of [['entity', 'config/entity_registry/list_for_display'], ['device', 'config/device_registry/list']] )
            await step(`the ${name} registry given after the dashboard is shown: the card drawn once it's there; the info panel, its dialog opened meanwhile, too`, async () => {
                const r = {};
                for( const url of ['/hec-test/card', '/config/entities?more-info-entity-id=sensor.kept'] ) {
                    const q = await device(), said = []; q.on('console', m => { if( m.type() === 'error' && /history-explorer/.test(m.text()) ) said.push(m.text().slice(0, 300)); });
                    // (the panel's switch, known to this device)
                    await open(q, '/hec-test/card'); q.errors.length = 0;
                    await slow(q, [type], 6000); await q.goto(BASE + url); await q.waitForFunction(`!!document.querySelector('home-assistant')?.hass?.states`, null, { timeout: 40000 }); await wait(2500);
                    const I = `( ${FIND}('ha-more-info-history')?.hec_instance ?? ${FIND}('history-explorer-card')?.instance )`, of = () => q.evaluate(`${I}?.graphs.map(g => g.chart?.chartArea?.right > 0 && g.chart.data.datasets[0].data.length > 0).join() ?? 'none'`);
                    const before = await of(); await wait(9000);
                    r[url] = { before, after: await of(), said, errors: [...q.errors] }; await q.context().close();
                }
                return Object.values(r).every(x => /^true(,true)*$/.test(x.after) && !x.said.length) || r;
            });
        await step('a device 10 min ahead, one 10 min behind: each value at Home Assistant\'s own time (to 2 ms), the window ending at its present', async () => {
            const r = {};
            await Promise.all([10, -10].map(async min => {
                const q = await device(); await q.clock.install({ time: Date.now() + min * 60e3 }); await q.clock.resume(); await open(q, '/hec-test/card');
                await wait(min > 0 ? 0 : 500); if( min > 0 ) await speak([31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42]); else await wait(14000);
                await wait(3000); const o = await q.evaluate(`(()=>{ const I = ${FIND}('history-explorer-card').instance; return { end: I.windowTimes()[1], rows: I.cache.layers.history.get('sensor.kept').rows.filter(x => x.state >= 31 && x.state <= 42).map(x => [Number(x.state), x.last_changed]) }; })()`);
                const real = ( await call('/api/history/period/' + new Date(Date.now() - 6e5).toISOString() + '?filter_entity_id=sensor.kept&no_attributes', null, A) )[0];
                r[min] = { end: Math.round(( o.end - Date.now() ) / 1000), off: Math.max(...real.filter(x => x.state >= 31 && x.state <= 42).map(x => { const y = o.rows.find(l => l[0] === Number(x.state)); return y ? Math.abs(y[1] - Date.parse(x.last_changed)) : 1e9; })) }; await q.context().close();
            }));
            return Object.values(r).every(x => Math.abs(x.end) < 15 && x.off <= 2) || r;
        });
        await step('a device in New York, Home Assistant in Paris: the times in New York\'s zone, then in the house\'s once its user\'s profile says so (Time zone: the server\'s), as on Home Assistant\'s own pages', async () => {
            const c = await browser.newContext({ viewport: { width: 1200, height: 900 }, timezoneId: 'America/New_York' }); await c.addInitScript(t => localStorage.setItem('hassTokens', t), tokens); const q = await c.newPage(), r = {};
            const see = z => q.evaluate(`(()=>{ const h = document.querySelector('home-assistant').hass, I = ${FIND}('history-explorer-card').instance, c = I.graphs[0].chart, X = c.scales['x-axis-0'], j = I.graphs[0].entities.findIndex(e => e.entity === 'sensor.kept'), d = c.data.datasets[j].data, k = d.findLastIndex(p => !p.hecVirtual), t = d[k].columnFrom ?? d[k].since ?? +d[k].x; // (several values in one column of pixels: its span, from its start)
                const said = c.options.tooltips.callbacks.title([{ datasetIndex: j, index: k, xLabel: X.getLabelForIndex(k, j) }], c.data), at = new Date(t).toLocaleTimeString('en-US', { timeZone: '${z}' }); return { zone: h.locale.time_zone, said, at, ok: said.toLowerCase().includes(at.toLowerCase()) }; })()`);
            await q.goto(BASE + '/hec-test/card'); await q.waitForFunction(`!!document.querySelector('home-assistant')?.hass?.states`, null, { timeout: 40000 }); await wait(3000); r.device = await see('America/New_York');
            await q.evaluate(`document.querySelector('home-assistant').dispatchEvent(new CustomEvent('hass-time-zone-select', { detail: 'server', bubbles: true, composed: true }))`); await wait(4000); r.house = await see('Europe/Paris');
            await q.evaluate(`document.querySelector('home-assistant').dispatchEvent(new CustomEvent('hass-time-zone-select', { detail: 'local', bubbles: true, composed: true }))`); await wait(1000); await c.close();
            return r.device.ok && r.house.ok && r.house.zone === 'server' || r;
        });
        await step('Home Assistant stopped, then started again, the card open: the window goes on meanwhile, nothing stuck; back, its values again, by itself — on a device 10 min ahead too', async () => {
            const Q = [await device(), await device()]; await Q[1].clock.install({ time: Date.now() + 600e3 }); await Q[1].clock.resume();
            for( const q of Q ) await open(q, '/hec-test/card'); await speak([51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62]);
            const see = () => Promise.all(Q.map(q => q.evaluate(`(()=>{ const I = ${FIND}('history-explorer-card').instance; return { late: ${Date.now()} - I.windowTimes()[1], drawn: I.graphs.filter(g => g.chart.chartArea.right > 0).length, last: Number(I.cache.layers.history.get('sensor.kept').rows.at(-1)?.state) }; })()`)));
            const r = { before: await see() }; ha.kill(); await wait(20000);
            // (the user moving about meanwhile)
            for( const q of Q ) await q.evaluate(`(()=>{ const I = ${FIND}('history-explorer-card').instance; I.setTimeRangeFromString('2h'); I.today(); })()`); r.away = await see();
            ha = start(); for( let k = 0; k < 90; k++ ) { try { if( ( await call('/api/config', null, A) ).state === 'RUNNING' ) break; } catch( e ) {} await wait(1000); }
            await speak([71, 72]); for( let k = 0; k < 40; k++ ) { r.back = await see(); if( r.back.every(x => x.last === 72) ) break; await wait(2000); await set('sensor.free', 200 + k); }
            r.errors = Q.map(q => q.errors); for( const q of Q ) await q.context().close();
            return ['before', 'away', 'back'].every(k => r[k].every(x => Math.abs(x.late) < 20000 && x.drawn === 2)) && r.back.every(x => x.last === 72) || r;
        });
        await step('the card updated, its URL the same: the new version there the second time Home Assistant is opened, without anything to change', async () => {
            const q = await device(), v = []; q.on('console', m => { const x = /HISTORY-EXPLORER-CARD.*Version (\S+)/.exec(m.text()); if( x ) v.push(x[1]); });
            // (its service worker there first, as on a device already used)
            await open(q, '/config/entities'); await wait(3000); await open(q, '/config/entities');
            const f = path.join(dir, 'www/community/history-explorer-card/history-explorer-card.js'), own = v[0]; fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replaceAll(own, '9.9.9'));
            await open(q, '/config/entities'); await wait(2000); await open(q, '/config/entities');
            const r = { v, worker: await q.evaluate(`!!navigator.serviceWorker?.controller`) }; await q.context().close();
            return own && v.at(-1) === '9.9.9' && r.worker || r;
        });
        await browser.close();
    } catch( e ) { failed++; console.log(e); }
    console.log(`\n${passed} passed, ${failed} failed`);
    end(failed ? 1 : 0);
})();
