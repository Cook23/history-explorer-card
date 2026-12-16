// Two cards on one page, the entity curve menu, an entity added twice
const { openCard } = require('./lib.cjs');

const card = (graphs) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, graphs });

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    // ── Two cards: a drag never reaches the other card ──
    let t = await openCard(card([{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }] }]));
    await t.page.evaluate(c => {
        const e2 = document.createElement('history-explorer-card'); e2.setConfig(c);
        document.getElementById('host').appendChild(e2); e2.hass = mkHass(); window.el2 = e2;
    }, { ...card([{ type: 'line', entities: [{ entity: 'sensor.rain' }] }]), cardName: 'second' + Date.now() });
    await t.wait(2200);
    await t.step('a curve dragged onto another card\'s graph never reaches that card', async () => {
        await t.E(`(()=>{ window.__seen=0; const c=el2.instance.graphs[0].chart; const o=c.options.customEvent;
            c.options.customEvent=function(i){ if(i.gestureType==='dragovergraph') __seen++; return o.apply(this,arguments); };
            window.__outl=[]; const w=el2.instance.graphs[0].canvas.parentNode;
            new MutationObserver(()=>{ if(w.style.outline) __outl.push(w.style.outline); }).observe(w,{attributes:true,attributeFilter:['style']}); })()`);
        const a = await t.E('legendPt(0,1)');
        const r = await t.E('el2.instance.graphs[0].canvas.getBoundingClientRect().toJSON()');
        await t.drag(a, { x: r.x + r.width / 2, y: r.y + r.height / 2 }, 16);
        const seen = await t.E('__seen'); const outl = await t.E('__outl');
        const g1 = await t.graphs(); const e2 = await t.E(`el2.instance.graphs.map(g=>g.entities.map(e=>e.entity)).join('|')`);
        return seen === 0 && outl.length === 0 && g1.join() === 'l:power+power_kw@0' && e2 === 'sensor.rain' ? true : JSON.stringify({ seen, outl, g1, e2 });
    });
    done(await t.close());

    // ── The curve menu offers what fits the entity, its current type marked ──
    t = await openCard(card([{ type: 'line', entities: [{ entity: 'sensor.power', lineMode: 'smart' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }]), { height: 900 });
    // The entries shown in the menu and in each submenu (the marked one with *); the open
    // submenu after a colon
    const menu = `(()=>{ const list=id=>[...el.querySelectorAll(id+' a')].filter(a=>a.style.display!=='none').map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | ');
        const open=['rep','interp','behavior'].filter(k=>{ const s=el.querySelector('#et_0_'+k+'_sub'); return s && s.style.display!=='none'; });
        return [list('#et_0'), 'open: '+open.join(), list('#et_0_rep_sub'), list('#et_0_behavior_sub')].join(' || '); })()`;
    const closeMenu = async () => { await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 880); await t.wait(300); };
    await t.step('curve menu of a numeric curve: Display (open: every type, smart first and marked), Appearance, Interpolation, Behavior (the tooltip, the Y axis — its lock in it —, cut, delete), Info, Export', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        const m = await t.E(menu);
        await closeMenu();
        return m === 'Display ▸* | Appearance ▸ | Interpolation ▸ | Behavior ▸ | Info | Export ▸ || open: rep || Smart* | Curve | Straight | Stepped | Bar | Direction | Timeline || Tooltip ▸ | Y axis ▸ | Cut | Delete' ? true : m;
    });
    await t.step('curve menu of a binary sensor: Display (timeline only), Appearance (its fill), Behavior (cut, delete: no curve, no Y axis), Info, Export', async () => {
        await t.longPress(await t.E('tlPt(1,0)'));
        const m = await t.E(menu);
        await closeMenu();
        return m === 'Display ▸* | Appearance ▸ | Behavior ▸ | Info | Export ▸ || open: rep || Timeline* || Cut | Delete' ? true : m;
    });
    done(await t.close());

    // ── The Behavior submenu: separate, merge back, delete — the same as the gestures ──
    t = await openCard(card([{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }] }]), { height: 900, mock: { system: true } });
    const org = `[...el.querySelectorAll('#et_0_behavior_sub a')].filter(a=>a.style.display!=='none').map(a=>a.id.replace('et_0_','')).join(',')`;
    const arrange = async (gi, li, action) => {
        await t.longPress(await t.E(`legendPt(${gi},${li})`));
        await t.E(`el.querySelector('#et_0_behavior').click()`); await t.wait(200);
        const v = await t.E(org);
        if( action ) { await t.E(`el.querySelector('#et_0_${action}').click()`); await t.wait(800); }
        else await closeMenu();
        return v;
    };
    await t.step('Behavior on a curve of a YAML graph: its tooltip, its Y axis (its graph\'s lock in it), separate (linked), separate, cut, delete; separate (linked) takes it into a linked graph', async () => {
        const v = await arrange(0, 0, 'splitlinked');
        const g = await t.graphs();
        return v === 'behavior_tooltip,behavior_yaxis,splitlinked,split,cut,delete' && g.length === 2 && (await t.E('chainShown()')) === '01' ? true : JSON.stringify({ v, g });
    });
    await t.step('Behavior on the curve taken out: its tooltip, its Y axis, merge back, cut, delete (no separate: alone in its graph); merged back', async () => {
        const v = await arrange(1, 0, 'merge');
        const g = await t.graphs();
        return v === 'behavior_tooltip,behavior_yaxis,merge,cut,delete' && g.length === 1 && /power\+power_kw|power_kw\+power/.test(g[0]) ? true : JSON.stringify({ v, g });
    });
    await t.step('Behavior, delete: the curve removed', async () => {
        const id = await t.E(`graphAt(0).entities[1].entity`);
        await arrange(0, 1, 'delete');
        const g = await t.graphs();
        return g.length === 1 && !g[0].split(/[:+@]/).includes(id.split('.')[1]) ? true : id + ' -> ' + g.join(' | ');
    });
    await t.step('testing interpolations: an algorithm picked, a long-press on the label again within 10 s reopens Interpolation', async () => {
        await t.longPress(await t.E('legendPt(0,0)')); await t.E(`el.querySelector('#et_0_interp').click()`); await t.wait(200);
        await t.E(`el.querySelector('#et_0_algo_makima').click()`); await t.wait(500);
        await t.longPress(await t.E('legendPt(0,0)'));
        const open = await t.E(`['rep','interp','behavior'].filter(k=>{ const s=el.querySelector('#et_0_'+k+'_sub'); return s && s.style.display!=='none'; })`);
        await t.E(`el.querySelector('#et_0_algo_monotone').click()`); await t.wait(500);
        return open.join() === 'interp' ? true : JSON.stringify(open);
    });
    await t.step('the menu is wide enough for its items beside an open submenu', async () => {
        await t.longPress(await t.E('legendPt(0,0)')); await t.E(`el.querySelector('#et_0_rep').click()`); await t.wait(200);
        const r = await t.E(`(()=>{ const m=el.querySelector('#et_0').getBoundingClientRect(), s=el.querySelector('#et_0_rep_sub').getBoundingClientRect();
            const w=Math.max(...[...el.querySelectorAll('#et_0 > a')].filter(a=>a.style.display!=='none').map(a=>{ const g=document.createRange(); g.selectNodeContents(a); return g.getBoundingClientRect().right; }));
            return { free: s.left - w, right: Math.abs(s.right - m.right) }; })()`);
        await closeMenu();
        return r.free > 0 && r.right < 1 ? true : JSON.stringify(r);
    });
    // ── Tests ▸ (the card's menu, ▾): the pen events test, in a dialog over the page ──
    const dlg = `[...document.body.children].find(d => d.shadowRoot && d.shadowRoot.querySelector('.dlg'))`;
    await t.step('Tests ▸ Pen events: its dialog, a pen contact reported, closed by Escape, the menu closed', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        const entries = await t.E(`[...el.querySelectorAll('#eo_0_tests_sub a')].map(a=>a.textContent).join()`);
        await t.E(`el.querySelector('#eo_0_test_pen').click()`); await t.wait(300);
        const title = await t.E(`${dlg}?.shadowRoot.getElementById('title').textContent`);
        await t.E(`${dlg}.shadowRoot.getElementById('padFree').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, pointerType: 'pen', buttons: 1, button: 0, bubbles: true }))`);
        await t.E(`${dlg}.shadowRoot.getElementById('padFree').dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, pointerType: 'pen', buttons: 0, button: 0, bubbles: true }))`);
        const check = await t.E(`${dlg}.shadowRoot.querySelector('#checks li').textContent`);
        const log = await t.E(`${dlg}.shadowRoot.getElementById('log').textContent`);
        const menuOpen = await t.E('menuOpen()');
        await t.page.keyboard.press('Escape'); await t.wait(200);
        const gone = await t.E(`!${dlg}`);
        return entries === 'Pen events,Performance' && /^Pen events — history-explorer-card \d+\.\d+\.\d+(b\d+)?$/.test(title) && /^yes/.test(check) && /free\s+pointerdown\s+pen/.test(log) && /pointerup .* d=0px max=0px \d+ms/.test(log) && !menuOpen && gone
            ? true : JSON.stringify({ entries, title, check, log, menuOpen, gone });
    });
    await t.step('Tests ▸ Pen events: each swipe summed up (#342) — its first move\'s way, its way at 3, 6 and 12 px, its moves, released or taken by the browser; the tap then drag zone in touch-action none from a tap to the release of the drag that follows, then for twice the long-press duration; WebKit said', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_pen').click()`); await t.wait(300);
        const r = await t.E(`(()=>{ const R=${dlg}.shadowRoot, ev=(id, type, x, y) => R.getElementById(id).dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1, button: 0, clientX: x, clientY: y, bubbles: true }));
            // (a swipe sideways whose first pixel goes down, released; another taken by the browser)
            ev('padScroll', 'pointerdown', 100, 100); ev('padScroll', 'pointermove', 100, 101); for( let i = 1; i <= 8; i++ ) ev('padScroll', 'pointermove', 100 + 3 * i, 101); ev('padScroll', 'pointerup', 124, 101);
            ev('padScroll', 'pointerdown', 100, 100); ev('padScroll', 'pointermove', 100, 104); ev('padScroll', 'pointermove', 100, 110); ev('padScroll', 'pointercancel', 0, 0);
            const pad = () => R.getElementById('padTap').style.touchAction, before = pad();
            ev('padTap', 'pointerdown', 50, 50); ev('padTap', 'pointerup', 50, 50); const armed = pad();
            ev('padTap', 'pointerdown', 50, 50); const held = pad(); ev('padTap', 'pointermove', 50, 90); ev('padTap', 'pointerup', 50, 90); const after = pad();
            return { swipes: R.getElementById('swipes').textContent.split('\\n'), device: R.getElementById('device').textContent, before, armed, held, after }; })()`);
        await t.wait(1100); r.end = await t.E(`${dlg}.shadowRoot.getElementById('padTap').style.touchAction`);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        const [drag, cancel, up] = r.swipes;
        const ok = /^\s*\d+ms tap\s+touch touch-action=none \| first: dx=0 dy=40/.test(drag) && /up at dx=0 dy=40/.test(drag)
            && /graph\s+touch touch-action=pan-y \| first: dx=0 dy=4 .*up\/down.*\| 2 moves \| cancel at dx=0 dy=10/.test(cancel)
            && /graph\s+touch touch-action=pan-y \| first: dx=0 dy=1 .*up\/down\) \| 3px: dx=3 dy=1 .*sideways\) \| 6px: dx=6 dy=1 .* \| 12px: dx=12 dy=1 .* \| 9 moves \| up at dx=24 dy=1/.test(up)
            && /WebKit \(GestureEvent\): no/.test(r.device) && r.before === 'pan-y' && r.armed === 'none' && r.held === 'none' && r.after === 'none' && r.end === 'pan-y';
        return ok ? true : JSON.stringify(r);
    });
    await t.step('Tests ▸ Pen events: the time between two hover moves, each kind of event apart (pointermove, pointerrawupdate, mousemove)', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_pen').click()`); await t.wait(300);
        // (3 hover moves, each a pointerrawupdate, a pointermove and a mousemove, 50 ms apart)
        for( let i = 0; i < 3; i++ ) {
            await t.E(`(()=>{ const p=${dlg}.shadowRoot.getElementById('padFree'), o={ pointerId: 7, pointerType: 'pen', buttons: 0, button: -1, bubbles: true };
                p.dispatchEvent(new PointerEvent('pointerrawupdate', o)); p.dispatchEvent(new PointerEvent('pointermove', o)); p.dispatchEvent(new MouseEvent('mousemove', { buttons: 0, bubbles: true })); })()`);
            await t.wait(50);
        }
        const gaps = await t.E(`${dlg}.shadowRoot.getElementById('gaps').textContent`);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        const ok = ['pointermove', 'pointerrawupdate', 'mousemove'].every(k => new RegExp('^' + k + ': 2 gaps: mean \\d+ms', 'm').test(gaps));
        return ok ? true : gaps;
    });
    await t.step('Tests ▸ Pen events: hover gaps in two regimes (moving fast, nearly still): each one\'s share, mean and standard deviation; one regime: no split', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_pen').click()`); await t.wait(300);
        // (pointermove: 30 moves 20 ms apart, then 10 moves 130 ms apart — the clock driven by hand)
        const r = await t.E(`(()=>{ const p=${dlg}.shadowRoot.getElementById('padFree'), o={ pointerId: 7, pointerType: 'pen', buttons: 0, button: -1, bubbles: true };
            const _now=performance.now; let t=0; performance.now=()=>t;
            const move=()=>p.dispatchEvent(new PointerEvent('pointermove', o));
            for( let i=0;i<30;i++ ){ move(); t+=18+(i%5); }
            for( let i=0;i<10;i++ ){ move(); t+=125+(i%4)*3; }
            const two=${dlg}.shadowRoot.getElementById('gaps').textContent;
            ${dlg}.shadowRoot.getElementById('clear').click();
            for( let i=0;i<40;i++ ){ move(); t+=18+(i%5); }
            const one=${dlg}.shadowRoot.getElementById('gaps').textContent;
            performance.now=_now; return { two, one }; })()`);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        return /two regimes — fast: 30 gaps \(77 %\): mean 20ms.*slow: 9 gaps \(23 %\): mean 1[23]\dms/.test(r.two) && !/two regimes/.test(r.one) ? true : JSON.stringify(r);
    });
    await t.step('Tests ▸ Pen events: "Copy the stats" copies the stats only; "Clear all, start again" clears everything, its clock back to 0', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_pen').click()`); await t.wait(1200);
        const r = await t.E(`(async()=>{ const d=${dlg}.shadowRoot, p=d.getElementById('padFree'), o={ pointerId: 7, pointerType: 'pen', buttons: 0, button: -1, bubbles: true };
            for( let i=0;i<3;i++ ){ p.dispatchEvent(new PointerEvent('pointermove', o)); await new Promise(r=>setTimeout(r,30)); }
            let copied=null; const _c=navigator.clipboard; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { copied=t; return Promise.resolve(); } } });
            d.getElementById('copyStats').click(); await new Promise(r=>setTimeout(r,50));
            Object.defineProperty(navigator, 'clipboard', { configurable: true, value: _c });
            const hint=d.getElementById('statsHint').textContent;
            d.getElementById('restart').click();
            const cleared={ gaps: d.getElementById('gaps').textContent, log: d.getElementById('log').textContent, yes: d.querySelectorAll('#checks .yes').length };
            p.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1, button: 0 })); await new Promise(r=>setTimeout(r,200));
            const logText=d.getElementById('log').textContent;
            return { copied, hint, cleared, logText: logText.slice(0,80) }; })()`);
        r.first = parseInt(r.logText, 10);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        const ok = /^Hover, time between two moves:\npointermove: 2 gaps/.test(r.copied) && !/YES|Device|pointerdown/.test(r.copied) && r.hint === 'Copied.'
            && r.cleared.gaps === '— no hover yet —' && r.cleared.log === '' && r.cleared.yes === 0 && r.first < 300;
        return ok ? true : JSON.stringify(r);
    });
    await t.step('Tests ▸ Performance: the card as it is (its graphs, the statistics\' verdicts), its graphs drawn again (by graph), those on the screen told, the window loaded again from nothing (each request: its phase, its source, its time, its entities on the screen, waited, took), the window moved (\'<\', \'>\' 3 times, a drag), choices and gestures (a curve\'s look, every curve\'s, the cursor line on every graph, the pointer along a curve, a zoom — nothing saved, the curves set back), the real time — each timed, the graphs drawn again counted by cause, what follows each answer timed, the page\'s freezes counted', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_perf').click()`); await t.wait(300);
        const title = await t.E(`${dlg}?.shadowRoot.getElementById('title').textContent`);
        await t.E(`${dlg}.shadowRoot.getElementById('start').click()`);
        for( let k = 0; k < 240 && !/Done/.test(await t.E(`${dlg}.shadowRoot.getElementById('step').textContent`)); k++ ) await t.wait(1000);
        const out = await t.E(`${dlg}.shadowRoot.getElementById('out').textContent`);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        // (each graph told on the screen or not; each request, how many of its entities are)
        const ok = /^Performance — history-explorer-card \d+\.\d+\.\d+(b\d+)?$/.test(title) && /Graphs: \d+, entities: \d+ \(\d+ with statistics\), points drawn: \d+/.test(out)
            && /\n  line — \d+ entities, \d+ points, on the screen\n/.test(out)
            // (first, what Home Assistant runs on and this device: see mock-ha.js system)
            && /^Home Assistant [\d.]+: Home Assistant OS on Home Assistant OS 16\.3, aarch64, Raspberry Pi 5, 8\.0 GB memory \(40 % used\), disk 21\.0 GB \/ 228\.5 GB, database MariaDB 11\.4\.5 \(3412\.50 MiB\)\nThis device: .*\d+ cores.*screen \d+×\d+ px, window \d+×\d+ px, pixel ratio [\d.]+\nBrowser: Chrome \d+\n/.test(out)
            && /== The graphs drawn again[\s\S]*\d+ ms: the card \d+ ms \(the rows read from the cache \d+ ms, the points worked out \d+ ms, the rest \d+ ms\), Chart\.js \d+ ms — by graph: \d+ ms/.test(out)
            && /== The window loaded again from nothing\n(  (phase \d|background|export) +(history|5minute|hour|day|week|month|stats) +[-+]?[\d.]+ d → ([-+][\d.]+ d|now)  \d+ entities \(\d+ on the screen\), \d+ values — waited [\d.]+ s, took [\d.]+ s.*\n)+  whole after [\d.]+ s: \d+ requests/.test(out)
            && /answers put in the cache/.test(out) && /== '<' clicked 3 times: whole after/.test(out) && /== '>' clicked 3 times: whole after/.test(out) && /== dragged back .*: whole after/.test(out)
            && /s of real time\n  \d+ requests, the graphs drawn again \d+ times/.test(out) && /freezes, /.test(out)
            // (choices and gestures: each over after, its longest frame, its late frames, the graphs drawn — the pointer drawing none)
            && /== Choices and gestures\n  a curve's look changed \(its width\): over after \d+ ms, the longest frame \d+ ms, \d+ frames over 50 ms — \d+ graphs drawn; \d+ freezes/.test(out)
            && /the pointer along a curve \(30 moves, its tooltip following it\): over after \d+ ms, the longest frame \d+ ms, \d+ frames over 50 ms — 0 graphs drawn/.test(out)
            && /a zoom \(the window halved\): over after/.test(out) && /the window back to its length: over after/.test(out)
            // (the graphs drawn again: each cause, how many times — the window moved, by '<' and '>')
            && /the graphs drawn again \d+ times: \d+ ms in all, the longest \d+ ms \((answers from Home Assistant|the window moved|the window or its settings changed|a graph come on the screen|a graph off the screen, drawn after those on the screen) \d+/.test(out)
            && /== '<' clicked 3 times[^=]*the graphs drawn again \d+ times: [^\n]*the window moved \d+/.test(out)
            // (after each answer: the cache's size kept, what's still lacking asked — timed)
            && /answers put in the cache[^\n]*\n  after each answer: the cache's size kept \d+ ms in all, the longest \d+ ms; what's still lacking asked \d+ ms in all, the longest \d+ ms/.test(out);
        return ok ? true : JSON.stringify({ title, out });
    });
    await t.step('Tests ▸ Performance, back on the page: armed, the page hidden then shown again — the card taken off the page and made again meanwhile (as Home Assistant does) —: the card it replaces taken back, its steps from the moment the page came back; the time away told as away from the app, never as a freeze', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_perf').click()`); await t.wait(300);
        await t.E(`${dlg}.shadowRoot.getElementById('back').click()`);
        // (the page hidden; the card made again; the page shown again)
        await t.E(`(()=>{ window.__vis = 'hidden'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__vis }); document.dispatchEvent(new Event('visibilitychange')); })()`);
        await t.wait(300);
        await t.E(`(()=>{ const old = el, host = old.parentNode; old.remove(); const el2 = document.createElement('history-explorer-card'); el2.setConfig(window.CFG); host.appendChild(el2); el2.hass = mkHass(); window.el = el2; window.hassTargets = [el2];
            const _t = performance.now(); while( performance.now() - _t < 600 );
            window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); })()`);
        for( let k = 0; k < 30 && !/Done/.test(await t.E(`${dlg}.shadowRoot.getElementById('backStep').textContent`)); k++ ) await t.wait(1000);
        const out = await t.E(`${dlg}.shadowRoot.getElementById('out').textContent`);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        await t.E(`delete document.visibilityState`);
        const ok = /== Back on the page, after [\d.]+ s away/.test(out) && /-[\d.]+ s  card \d+: off the page/.test(out)
            && /card (\d+): off the page[\s\S]*card \1: taken back( \(\d+ ms\))?[\s\S]*card \1: first frame after it/.test(out)
            // (the pulse held while away — here the page busy before it's shown again —: away from the app, not a freeze)
            && /\+[\d.]+ s  away from the app \d+ ms/.test(out) && !/the page froze [6-9]\d\d ms/.test(out);
        return ok ? true : out;
    });
    done(await t.close());

    // ── Tests ▸ Performance with statistics: each probe's verdict told with what it found ──
    t = await openCard({ ...card([{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }]), defaultTimeRange: '7d', statistics: { enabled: true } },
        { height: 900, mock: { series: true, historyStep: 60 } });
    await t.wait(4000);
    await t.step('Tests ▸ Performance: each probe\'s verdict with what it found — when, its last hour\'s values, its intervals under 4 min, the shortest', async () => {
        await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_tests').click()`); await t.wait(200);
        await t.E(`el.querySelector('#eo_0_test_perf').click()`); await t.wait(300);
        await t.E(`${dlg}.shadowRoot.getElementById('start').click()`);
        for( let k = 0; k < 20 && !/Statistics valid/.test(await t.E(`${dlg}.shadowRoot.getElementById('out').textContent`)); k++ ) await t.wait(500);
        const out = await t.E(`${dlg}.shadowRoot.getElementById('out').textContent`);
        await t.page.keyboard.press('Escape'); await t.wait(200);
        const ok = /  sensor\.power: 5 min valid, hourly valid \(probed at \d\d:\d\d: last hour \d+ values, 5\+ intervals under 4 min, the shortest 60 s\)/.test(out);
        return ok ? true : out.split('\n').filter(l => /sensor\./.test(l)).join(' | ');
    });
    done(await t.close());

        // ── Adding an entity already shown: a message, and that graph outlined for a moment ──
    t = await openCard(card([{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.rain' }] }]), { height: 900 });
    const outlines = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.canvas.parentNode.style.outline||'-').join(' / ')`);
    await t.step('adding an entity already shown says so and outlines its graph in orange, cleared soon after', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.type('rain'); await t.wait(400);
        await t.pickEntity(0, 'sensor.rain'); await t.wait(300);
        const msg = await t.E('tip()'); const o1 = await outlines();
        await t.wait(2200); const o2 = await outlines();
        return /sensor\.rain/.test(msg || '') && /^- \/ 2px solid/.test(o1) && /warning-color/.test(o1) && o2 === '- / -' ? true : JSON.stringify({ msg, o1, o2 });
    });
    done(await t.close());

    // ── Graphs added from the UI: split, move a curve across groups, delete ──
    t = await openCard({ ...card([]), combineSameUnits: true }, { height: 1200 });
    const add = id => t.E(`(()=>{ const I=el.instance; I.addCurves(['${id}'], 'default'); })()`);
    const check = async () => (await t.E('storeProblems()')) || true;
    await t.step('entities added from the UI: combined by unit, persisted in display order', async () => {
        for( const id of ['sensor.power', 'sensor.power_kw', 'sensor.rain', 'binary_sensor.a', 'binary_sensor.b'] ) { await add(id); await t.wait(300); }
        await t.wait(800);
        const g = await t.graphs();
        return g.length === 3 && /power\+power_kw/.test(g[0]) ? (await check()) : g.join(' | ');
    });
    await t.step('double-click a curve label takes it into a graph of its own, linked to its graph', async () => {
        await t.dblclick(await t.E('legendPt(0,1)'));
        const g = await t.graphs();
        return g.length === 4 && /^l:power_kw(\[k\])?@/.test(g[1]) && g[0].split('@')[1] === g[1].split('@')[1] ? (await check()) : g.join(' | ');
    });
    await t.step('drag it onto the rain graph below (another unit): moved there, an axis each', async () => {
        await t.drag(await t.E('legendPt(1,0)'), await t.E('graphPtAt(2,0.15)'));
        const g = await t.graphs(); const axes = await t.E('graphAt(1).chart.options.scales.yAxes.length');
        return g.length === 3 && /rain\+power_kw|power_kw\+rain/.test(g[1]) && axes === 2 ? (await check()) : g.join(' | ') + ' axes=' + axes;
    });
    await t.step('then onto the power graph above: merged with it', async () => {
        const n = await t.E('graphAt(1).chart.data.datasets.findIndex(d=>d.entity_id===\'sensor.power_kw\')');
        const a = await t.E(`legendPt(1,${n})`); const c = await t.E('legendPt(0,0)');
        await t.drag(a, { x: c.x + 30, y: c.y });
        const g = await t.graphs();
        return g.length === 3 && /power\+power_kw|power_kw\+power/.test(g[0]) ? (await check()) : g.join(' | ');
    });
    await t.step('a timeline row moved to its own graph, then dropped back', async () => {
        const i = (await t.graphs()).findIndex(x => x.startsWith('t:'));
        await t.dblclick(await t.E(`tlPt(${i},1)`));
        const g1 = await t.graphs();
        if( g1.length !== 4 ) return 'not split: ' + g1.join(' | ');
        const a = await t.E(`tlPt(${i + 1},0)`); const c = await t.E(`tlPt(${i},0)`);
        await t.page.mouse.dblclick(a.x, a.y); await t.wait(100);
        await t.drag(a, { x: c.x, y: c.y + 4 });
        const g2 = await t.graphs();
        return g2.length === 3 && /t:(a\+b|b\+a)/.test(g2.join()) ? (await check()) : g2.join(' | ');
    });
    await t.step('the curve menu\'s delete removes the entity for good', async () => {
        await t.longPress(await t.E('legendPt(0,0)'));
        await t.E(`el.querySelector('#et_0_delete').click()`); await t.wait(600);
        const g = await t.graphs();
        const gone = !g.some(x => /(^l:|\+)power(\+|@|\[)/.test(x)) && !(await t.E(`el.instance.store.has('sensor.power')`));
        return g.length === 3 && gone ? (await check()) : g.join(' | ');
    });
    done(await t.close());

    // ── A curve dropped on a graph of another group, below it: graphs stay in place ──
    t = await openCard({ ...card([]), combineSameUnits: true }, { height: 1200 });
    const add2 = id => t.E(`(()=>{ const I=el.instance; I.addCurves(['${id}'], 'default'); })()`);
    await t.step('a curve dropped on the graph split off below its own: the graphs keep their order', async () => {
        for( const id of ['sensor.power', 'sensor.power_kw', 'sensor.power2', 'sensor.rain'] ) { await add2(id); await t.wait(300); }
        await t.wait(800);
        await t.dblclick(await t.E('legendPt(0,2)'));
        const g0 = await t.graphs();
        if( g0.length !== 3 ) return 'not split: ' + g0.join(' | ');
        const a = await t.E('legendPt(0,0)'); const c = await t.E('legendPt(1,0)');
        await t.drag(a, { x: c.x + 30, y: c.y });
        const g1 = await t.graphs();
        return /^l:power_kw(\[k\])?@/.test(g1[0]) && /power2\+power(\[k\])?@/.test(g1[1]) ? ((await t.E('storeProblems()')) || true) : g1.join(' | ');
    });
    done(await t.close());

    // ── A curve dropped onto a graph showing another type: shown the way that graph shows its
    // entities; a state that isn't a number only ever on a timeline ──
    t = await openCard(card([]), { height: 1200 });
    {
        const add = id => t.E(`el.instance.addCurves(['${id}'], 'default')`);
        for( const id of ['sensor.power', 'binary_sensor.a', 'sensor.wind', 'sensor.power_kw'] ) { await add(id); await t.wait(300); }
        await t.wait(800);
        const at = async re => (await t.graphs()).findIndex(x => re.test(x));
        const typeOf = id => t.E(`(()=>{ const e = el.instance.store.find('${id}'); return e ? e.type + '/' + e.lineMode : null; })()`);
        await t.step('a row of states that aren\'t numbers dropped onto a graph of curves: refused, nothing moves', async () => {
            const g0 = await t.graphs();
            await t.drag(await t.E(`tlPt(${await at(/^t:a@/)},0)`), await t.E(`graphPtAt(${await at(/^l:power@/)},0.5)`)); await t.wait(800);
            const g1 = await t.graphs();
            return JSON.stringify(g1) === JSON.stringify(g0) ? true : g1.join(' | ');
        });
        await t.step('a curve dropped onto a timeline: a row of it, saved as a timeline', async () => {
            await t.drag(await t.E(`legendPt(${await at(/^l:power@/)},0)`), await t.E(`graphPtAt(${await at(/^t:a@/)},0.5)`)); await t.wait(800);
            const g = await t.graphs(), type = await typeOf('sensor.power');
            return g.some(x => /^t:(a\+power|power\+a)@/.test(x)) && !g.some(x => /^l:power@/.test(x)) && /^timeline\//.test(type) ? true : g.join(' | ') + ' ' + type;
        });
        await t.step('an angle dropped from its arrowline onto a graph of curves: a curve, in its own default line mode', async () => {
            await t.drag(await t.E(`tlPt(${await at(/^a:wind@/)},0)`), await t.E(`graphPtAt(${await at(/^l:power_kw@/)},0.5)`)); await t.wait(800);
            const g = await t.graphs(), type = await typeOf('sensor.wind');
            return g.some(x => /^l:(power_kw\+wind|wind\+power_kw)@/.test(x)) && !g.some(x => /^a:/.test(x)) && type === 'line/smart' ? true : g.join(' | ') + ' ' + type;
        });
    }
    done(await t.close());

    return { passed, failed };
};
