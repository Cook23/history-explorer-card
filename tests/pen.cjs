// Interactions with a pen: its tip as a finger, its barrel button as a mouse's right button,
// and the tooltip opened by a contact, then moved by hovering above the screen
const { openCard } = require('./lib.cjs');

// (the tooltip of the curves selected — a click on one —, on this large screen too: see
// points.cjs for the other modes)
const CFG = { type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, largeScreenTooltip: 'selected',
    graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }, { entity: 'sensor.rain' }] },
        { type: 'line', entities: [{ entity: 'sensor.watering_cycle' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] }] };

// The hover tooltip of graph gi: its text while shown, else null
const TIP = gi => `(()=>{ const el=graphAt(${gi}).chart.tooltip._hecHoverTooltipEl; return el && el.isConnected && getComputedStyle(el).display!=='none' && getComputedStyle(el).opacity!=='0' ? el.textContent : null; })()`;

module.exports = async function()
{
    const t = await openCard(CFG, { height: 1300, mock: { series: true } });
    const E = x => t.E(x);
    const names = s => s.replace(/^.:|@.*$/g, '').split('+').sort().join();

    await t.step('barrel button held: a drag moves a curve label right away (no tap first)', async () => {
        const g0 = await t.graphs(); const a = await E('legendNamePt(0,0)'); const c = await E('legendNamePt(0,2)');
        await t.penDrag(a, { x: c.x + 5, y: c.y }, true);
        const g1 = await t.graphs();
        return g1.length === g0.length && g1[0] !== g0[0] && names(g1[0]) === names(g0[0]) && !/\(h\)/.test(g1[0]) ? true : `${g0[0]} -> ${g1.join(' | ')}`;
    });
    await t.step('barrel button held: a tap on a curve label opens its curve menu, no browser menu', async () => {
        const a = await E('legendNamePt(0,1)');
        await E(`window.__ctx=0; document.addEventListener('contextmenu', e => { if( !e.defaultPrevented ) window.__ctx++; }, { once: true })`);
        await t.penTap(a, true);
        await E(`graphAt(0).canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: ${a.x}, clientY: ${a.y} }))`);
        await t.wait(400);
        const open = await E(`getComputedStyle(el.instance._this.querySelector('#et_0')).display !== 'none'`);
        const ctx = await E('window.__ctx');
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300);
        return open && ctx === 0 ? true : `menu open: ${open}, browser menu: ${ctx}`;
    });
    await t.step('tip on a YAML curve label, barrel button pressed twice: split into a linked graph', async () => {
        const n0 = (await t.graphs()).length;
        await t.penBarrelDouble(await E('legendNamePt(0,0)'));
        const g1 = await t.graphs();
        return g1.length === n0 + 1 && !g1.some(x => /\(h\)/.test(x)) ? true : g1.join(' | ');
    });
    await t.step('tip tap on a curve label: shows/hides it, as a finger does', async () => {
        const a = await E('legendNamePt(0,0)');
        await t.penTap(a); await t.wait(800); const g1 = (await t.graphs())[0];
        await t.wait(500);
        await t.penTap(a); await t.wait(800); const g2 = (await t.graphs())[0];
        return /\(h\)/.test(g1) && !/\(h\)/.test(g2) ? true : `${g1} / ${g2}`;
    });

    // ── The tooltip: opened by a contact on the plot area, moved by hovering ──
    const gi = 0;   // power_kw and rain, many values
    await t.step('hovering above the curves opens no tooltip', async () => {
        const a = await E(`graphPtAt(${gi},0.5)`);
        await t.penHover({ x: a.x - 150, y: a.y }, a); await t.wait(500);
        const tip = await E(TIP(gi));
        return tip === null ? true : 'tooltip: ' + tip;
    });
    await t.step('a tap on the curves opens it, hovering then moves it', async () => {
        const p1 = await E(`pointPt(${gi},0.3)`), p2 = await E(`pointPt(${gi},0.7)`);
        await t.penTap(p1); await t.wait(400);
        const t1 = await E(TIP(gi));
        await t.penHover(p1, p2); await t.wait(400);
        const t2 = await E(TIP(gi));
        return t1 && t2 && t1 !== t2 ? true : `${t1} / ${t2}`;
    });
    await t.step('the pen leaving hover range closes it, and hovering back opens nothing', async () => {
        const a = await E(`graphPtAt(${gi},0.5)`);
        await t.pen('pointerout', a, 0); await t.pen('pointerleave', a, 0); await t.wait(1300);   // (closes with a fade)
        const t1 = await E(TIP(gi));
        await t.penHover({ x: a.x - 100, y: a.y }, a); await t.wait(400);
        const t2 = await E(TIP(gi));
        return t1 === null && t2 === null ? true : `${t1} / ${t2}`;
    });
    await t.step('the pen gone out of hover range without leaving (no more moves, no pointerleave): what its hover showed ends 0.5 s after its last move, as if it had left', async () => {
        const p1 = await E(`pointPt(${gi},0.3)`), p2 = await E(`pointPt(${gi},0.7)`);
        await t.penTap(p1); await t.wait(400);
        await t.penHover(p1, p2); await t.wait(250);
        const t1 = await E(TIP(gi));                        // (still hovering: 0.25 s after its last move)
        await t.wait(1600);                                  // (0.5 s, then the tooltip's fade)
        const t2 = await E(TIP(gi)), dot = await E(`graphAt(${gi}).chart._hecHoverDot ?? null`);
        await t.penHover({ x: p2.x - 100, y: p2.y }, p2); await t.wait(400);
        const t3 = await E(TIP(gi));                         // (its mode ended: hovering back opens nothing)
        return t1 && t2 === null && t3 === null && !dot ? true : JSON.stringify({ t1, t2, t3, dot });
    });
    await t.step('a tap the browser takes over (pointercancel), then a hover reported as a mouse: the tooltip stays open and follows', async () => {
        const p1 = await E(`pointPt(${gi},0.3)`), p2 = await E(`pointPt(${gi},0.7)`);
        await t.pen('pointerdown', p1, 1, 0); await t.pen('pointermove', { x: p1.x + 2, y: p1.y }, 1);
        await t.pen('pointercancel', p1, 0, 0); await t.pen('pointerout', p1, 0, 0); await t.pen('pointerleave', p1, 0, 0);
        await t.wait(400); const t1 = await E(TIP(gi));
        await t.penHover(p1, p2, 10, 'mouse'); await t.wait(400); const t2 = await E(TIP(gi));
        await t.pen('pointerout', p2, 0, -1, 'mouse'); await t.wait(1300);
        return t1 && t2 && t1 !== t2 ? true : `${t1} / ${t2}`;
    });
    // ── A hover the browser reports oddly ──
    // Chrome 158 (Android, a Samsung tablet): the pen's moves as "pen" (pointerId 7), its
    // pointerover / pointerenter / pointerout / pointerleave as "mouse" (pointerId 1), and a
    // mousemove after each move. Firefox: the pen's hover as a mouse — pointer events typed
    // "mouse", each followed by its mouse event.
    const mag = id => E(`(()=>{ const r=el.querySelector('#${id}_0').getBoundingClientRect(); return { x: r.left+r.width/2, y: r.top+r.height/2 }; })()`);
    const big = id => E(`el.querySelector('#${id}_0').classList.contains('hec-big')`);
    // (a Chrome hover from a to c: each pen move followed by its mousemove)
    const chromeHover = async (a, c, steps = 10) => {
        for( let i = 1; i <= steps; i++ ) {
            const q = { x: a.x + (c.x - a.x) * i / steps, y: a.y + (c.y - a.y) * i / steps };
            await t.pen('pointermove', q, 0, -1, 'pen', 7); await t.mouseEv('mousemove', q); await t.wait(25);
        }
    };
    await t.step('Chrome: a magnifier entered by a "mouse", hovered by a "pen": twice as large; left by a "mouse": back to its size', async () => {
        const b = await mag('b5');
        await t.pen('pointerover', b, 0, -1, 'mouse', 1); await t.pen('pointerenter', b, 0, -1, 'mouse', 1);
        await chromeHover({ x: b.x - 3, y: b.y }, { x: b.x + 3, y: b.y }, 4);
        const on = await big('b5');
        await t.pen('pointerout', b, 0, -1, 'mouse', 1); await t.pen('pointerleave', b, 0, -1, 'mouse', 1); await t.wait(200);
        const off = await big('b5');
        return on && !off ? true : JSON.stringify({ on, off });
    });
    await t.step('Chrome: a magnifier entered by a "mouse", the "pen" gone out of range without leaving: back to its size 0.5 s after its last move', async () => {
        const b = await mag('b5');
        await t.pen('pointerover', b, 0, -1, 'mouse', 1); await t.pen('pointerenter', b, 0, -1, 'mouse', 1);
        await chromeHover({ x: b.x - 3, y: b.y }, { x: b.x + 3, y: b.y }, 4);
        await t.wait(250); const still = await big('b5');
        await t.wait(500); const after = await big('b5');
        return still && !after ? true : JSON.stringify({ still, after });
    });
    await t.step('Chrome: a magnifier the "pen" went out of range of, back to its size; the pen back in range above it (moves, no new entry): twice as large again', async () => {
        const b = await mag('b5');
        await t.pen('pointerover', b, 0, -1, 'mouse', 1); await t.pen('pointerenter', b, 0, -1, 'mouse', 1);
        await chromeHover({ x: b.x - 3, y: b.y }, { x: b.x + 3, y: b.y }, 4);
        await t.wait(1400); const gone = await big('b5');
        await chromeHover({ x: b.x + 3, y: b.y }, { x: b.x - 3, y: b.y }, 4);
        const back = await big('b5');
        await t.pen('pointerout', b, 0, -1, 'mouse', 1); await t.pen('pointerleave', b, 0, -1, 'mouse', 1); await t.wait(200);
        return !gone && back ? true : JSON.stringify({ gone, back });
    });
    await t.step('a pen held still above a magnifier (a hovering pen never is): back to its size after 0.5 s; moving again: twice as large again', async () => {
        const b = await mag('b4');
        await t.pen('pointerenter', b, 0, -1, 'pen', 7);
        await t.penHover({ x: b.x - 3, y: b.y }, { x: b.x + 3, y: b.y }, 4);
        const on = await big('b4');
        await t.wait(1300); const still = await big('b4');
        await t.penHover({ x: b.x + 3, y: b.y }, { x: b.x - 3, y: b.y }, 4); const again = await big('b4');
        await t.pen('pointerleave', b, 0, -1, 'pen', 7); await t.wait(200);
        return on && !still && again ? true : JSON.stringify({ on, still, again });
    });
    await t.step('a pen held still above a graph: its hover dot goes after 0.5 s; moving again: the dot of the value under it again', async () => {
        const p1 = await E(`pointPt(${gi},0.4)`), p2 = await E(`pointPt(${gi},0.45)`);
        const dot = () => E(`graphAt(${gi}).chart._hecHoverDot ? true : false`);
        await t.penHover({ x: p1.x - 30, y: p1.y }, p1); await t.wait(200);
        const on = await dot();
        await t.wait(1300); const still = await dot();
        await t.penHover(p1, p2); await t.wait(200); const again = await dot();
        await t.pen('pointerout', p2, 0, -1, 'pen', 7); await t.pen('pointerleave', p2, 0, -1, 'pen', 7); await t.wait(300);
        return on && !still && again ? true : JSON.stringify({ on, still, again });
    });
    // ── Entries with no move: the browser's, when the page moves under a pointer still or gone
    // (a scroll) — nothing starts on them ──
    await t.step('an entry with no move (the page scrolled under a pointer gone): the magnifier stays small; a move: twice as large', async () => {
        const b = await mag('b4');
        await t.pen('pointerover', b, 0, -1, 'mouse', 1); await t.pen('pointerenter', b, 0, -1, 'mouse', 1); await t.wait(300);
        const entered = await big('b4');
        await chromeHover({ x: b.x - 2, y: b.y }, { x: b.x + 2, y: b.y }, 2); const moved = await big('b4');
        await t.pen('pointerout', b, 0, -1, 'mouse', 1); await t.pen('pointerleave', b, 0, -1, 'mouse', 1); await t.wait(200);
        return !entered && moved ? true : JSON.stringify({ entered, moved });
    });
    await t.step('a finger on a magnifier: twice as large while it presses (a contact, no move); lifted: back to its size', async () => {
        const b = await mag('b5');
        await t.pen('pointerover', b, 1, 0, 'touch', 9); await t.pen('pointerenter', b, 1, 0, 'touch', 9); await t.pen('pointerdown', b, 1, 0, 'touch', 9); await t.wait(100);
        const pressed = await big('b5');
        await t.pen('pointerup', b, 0, 0, 'touch', 9); await t.pen('pointerout', b, 0, -1, 'touch', 9); await t.pen('pointerleave', b, 0, -1, 'touch', 9); await t.wait(200);
        const lifted = await big('b5');
        return pressed && !lifted ? true : JSON.stringify({ pressed, lifted });
    });
    await t.step('a graph: an entry with no move (the page scrolled under a pointer gone): no hover dot, no hover; a move: its dot', async () => {
        const p = await E(`pointPt(${gi},0.5)`);
        // (a record, shown only if it fails: each move the chart processed — where (canvas px),
        // the curve picked there, the dot after it —, the point aimed at, the time)
        await E(`(()=>{ const c=graphAt(${gi}).chart, f=c._hecUpdateHoverDot, r=c.canvas.getBoundingClientRect(); window.__dotLog=[]; window.__dotAim=[${p.x}-r.left, ${p.y}-r.top];
            c._hecUpdateHoverDot=function(e){ const x=f.apply(this, arguments); __dotLog.push(e ? [Math.round(e.x), Math.round(e.y), this._hecCurveAt(e.x, e.y), !!this._hecHoverDot, Math.round(performance.now())] : ['none', Math.round(performance.now())]); return x; }; })()`);
        const st = () => E(`(()=>{ const c=graphAt(${gi}).chart; return { dot: !!c._hecHoverDot, over: !!c._hecPointerOver }; })()`);
        await t.pen('pointerover', p, 0, -1, 'mouse', 1); await t.pen('pointerenter', p, 0, -1, 'mouse', 1); await t.wait(300);
        const entered = await st();
        await t.penHover({ x: p.x - 20, y: p.y }, p, 4); await t.wait(200); const moved = await st();
        const record = await E(`(()=>{ const c=graphAt(${gi}).chart; delete c._hecUpdateHoverDot; return { aim: __dotAim.map(Math.round), moves: __dotLog, at: Math.round(performance.now()), clock: new Date().toISOString() }; })()`);
        await t.pen('pointerout', p, 0, -1, 'mouse', 1); await t.pen('pointerleave', p, 0, -1, 'mouse', 1); await t.wait(300);
        return !entered.dot && !entered.over && moved.dot && moved.over ? true : JSON.stringify({ entered, moved, record });
    });
    // (the entity selector's entries: a device's submenu opened — the one holding id, under its type, the filter's — its lines)
    const openDevice = async (text, id) => { await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.press('Backspace'); await t.page.keyboard.type(text); await t.wait(500);
        await t.openDevice(0, id); await t.wait(100); };
    await t.step('the entity selector: an entry the list brings under a pointer with no move previews nothing; a move over it: its preview, once', async () => {
        await openDevice('power', 'sensor.power');
        const a = await E(`(()=>{ const e=el.querySelector('#es_0_series_more a[data-series]'); const r=e.getBoundingClientRect(); return { x: r.left+20, y: r.top+r.height/2, id: e.dataset.series }; })()`);
        await E(`window.__msgs=[]; window.__show=window.__show||el.instance.showMessage.bind(el.instance); el.instance.showMessage=(...m)=>{ __msgs.push(m[0]); return __show(...m); }`);
        await t.pen('pointerover', a, 0, -1, 'mouse', 1); await t.pen('pointerenter', a, 0, -1, 'mouse', 1); await t.wait(200);
        const entered = await E('__msgs.length');
        for( let i = 0; i < 3; i++ ) { await t.pen('pointermove', { x: a.x + i, y: a.y }, 0, -1, 'pen', 7); await t.wait(30); }
        const moved = await E('JSON.stringify(__msgs)');
        await t.pen('pointerleave', a, 0, -1, 'mouse', 1);
        await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(300);
        return entered === 0 && JSON.parse(moved).length === 1 && JSON.parse(moved)[0].includes(a.id) ? true : JSON.stringify({ entered, moved, id: a.id });
    });
    await t.step('the entity selector: a finger\'s contact previews its entry; moves within it: no other preview; another entry: its preview; the list left, then the first again: previewed again', async () => {
        // (a device holding two entities of one type, at least)
        const two = await E(`(()=>{ for( const ty of el.instance._entityList.groups ) for( const d of el.instance.selectorGroups(ty.entities) ) if( d.entities.length > 1 ) return d.entities[0]; return null; })()`);
        if( !two ) return 'no device with two entities of a type';
        await openDevice('', two);
        const ids = await E(`[...el.querySelectorAll('#es_0_series_more a[data-series]')].slice(0,2).map(e=>e.dataset.series)`);
        if( ids.length < 2 ) return 'fewer than 2 entries: ' + JSON.stringify(ids);
        // (an entry's place, read just before each event: the list may move)
        const at = (id, dx = 0) => E(`(()=>{ const r=el.querySelector('#es_0_series_more a[data-series="${id}"]').getBoundingClientRect(); return { x: r.left+20+${dx}, y: r.top+r.height/2 }; })()`);
        await E(`window.__msgs=[]; window.__show=window.__show||el.instance.showMessage.bind(el.instance); el.instance.showMessage=(...m)=>{ __msgs.push(m[0]); return __show(...m); }`);
        await t.pen('pointerdown', await at(ids[0]), 1, 0, 'touch', 9);
        await t.pen('pointermove', await at(ids[0], 3), 1, -1, 'touch', 9); await t.pen('pointermove', await at(ids[0], 6), 1, -1, 'touch', 9);
        await t.pen('pointermove', await at(ids[1]), 1, -1, 'touch', 9); await t.pen('pointercancel', await at(ids[1]), 0, -1, 'touch', 9);
        await t.pen('pointerleave', await at(ids[1]), 0, -1, 'mouse', 1);
        await t.pen('pointermove', await at(ids[0]), 0, -1, 'pen', 7); await t.wait(100);
        const m = JSON.parse(await E('JSON.stringify(__msgs)'));
        await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(300);
        return m.length === 3 && m[0].endsWith(ids[0]) && m[1].endsWith(ids[1]) && m[2].endsWith(ids[0]) ? true : JSON.stringify({ ids, m });
    });
    await t.step('the entity selector: a pen still over an entry for longer than its silence (PEN_HOVER_TIMEOUT) — gone, its hover over —; moving again over it: previewed again', async () => {
        await openDevice('power', 'sensor.power');
        const a = await E(`(()=>{ const e=el.querySelector('#es_0_series_more a[data-series]'); const r=e.getBoundingClientRect(); return { x: r.left+20, y: r.top+r.height/2, id: e.dataset.series }; })()`);
        await E(`window.__msgs=[]; window.__show=window.__show||el.instance.showMessage.bind(el.instance); el.instance.showMessage=(...m)=>{ __msgs.push(m[0]); return __show(...m); }`);
        await t.pen('pointermove', a, 0, -1, 'pen', 7); await t.wait(900);
        await t.pen('pointermove', { x: a.x + 2, y: a.y }, 0, -1, 'pen', 7); await t.wait(100);
        const m = JSON.parse(await E('JSON.stringify(__msgs)'));
        await t.pen('pointerleave', a, 0, -1, 'mouse', 1);
        await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 5); await t.wait(300);
        return m.length === 2 && m.every(x => x.includes(a.id)) ? true : JSON.stringify({ m, id: a.id });
    });
    await t.step('Chrome: the tooltip opened by a tap follows a "pen" hover entered by a "mouse", with its mousemoves; left by a "mouse": it closes', async () => {
        const p1 = await E(`pointPt(${gi},0.3)`), p2 = await E(`pointPt(${gi},0.7)`);
        await t.penTap(p1); await t.wait(400);
        const t1 = await E(TIP(gi));
        await t.pen('pointerover', p1, 0, -1, 'mouse', 1); await t.pen('pointerenter', p1, 0, -1, 'mouse', 1);
        await chromeHover(p1, p2); await t.wait(400);
        const t2 = await E(TIP(gi));
        await t.pen('pointerout', p2, 0, -1, 'mouse', 1); await t.pen('pointerleave', p2, 0, -1, 'mouse', 1); await t.wait(1300);
        const t3 = await E(TIP(gi));
        return t1 && t2 && t1 !== t2 && t3 === null ? true : JSON.stringify({ t1, t2, t3 });
    });
    await t.step('Firefox: a magnifier hovered by a pen reported as a mouse: twice as large; left: back to its size', async () => {
        const b = await mag('b4');
        await t.pen('pointerover', b, 0, -1, 'mouse', 0); await t.pen('pointerenter', b, 0, -1, 'mouse', 0);
        await t.pen('pointermove', b, 0, -1, 'mouse', 0); await t.mouseEv('mousemove', b);
        const on = await big('b4');
        await t.pen('pointerout', b, 0, -1, 'mouse', 0); await t.pen('pointerleave', b, 0, -1, 'mouse', 0); await t.wait(200);
        const off = await big('b4');
        return on && !off ? true : JSON.stringify({ on, off });
    });
    await t.step('Firefox: the tooltip opened by a tap follows a pen hover reported as a mouse, pointer and mouse events', async () => {
        const p1 = await E(`pointPt(${gi},0.3)`), p2 = await E(`pointPt(${gi},0.7)`);
        await t.penTap(p1); await t.wait(400);
        const t1 = await E(TIP(gi));
        for( let i = 1; i <= 10; i++ ) {
            const q = { x: p1.x + (p2.x - p1.x) * i / 10, y: p1.y + (p2.y - p1.y) * i / 10 };
            await t.pen('pointermove', q, 0, -1, 'mouse', 0); await t.mouseEv('mousemove', q); await t.wait(25);
        }
        await t.wait(400); const t2 = await E(TIP(gi));
        await t.pen('pointerout', p2, 0, -1, 'mouse', 0); await t.pen('pointerleave', p2, 0, -1, 'mouse', 0); await t.wait(1300);
        return t1 && t2 && t1 !== t2 ? true : JSON.stringify({ t1, t2 });
    });

    // A tap with the pen's button (Chrome and its web views, the Home Assistant app): no
    // contact reported at all, only a context menu, a moment later, where the pen is
    const menuOpen = () => E(`getComputedStyle(el.instance._this.querySelector('#et_0')).display !== 'none'`);
    const closeMenu = async () => { await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(300); };
    await t.step('a tap with the pen\'s button on a curve label (only a context menu): its curve menu, no browser menu', async () => {
        const a = await E('legendNamePt(0,0)');
        const prevented = await t.contextMenu(a); await t.wait(400);
        const open = await menuOpen(); const g = await t.graphs();
        await closeMenu();
        return open && prevented && !g.some(x => /\(h\)/.test(x)) ? true : JSON.stringify({ open, prevented, g });
    });
    await t.step('a tap on a curve label, then a tap with the pen\'s button on it: the curve stays hidden, its curve menu', async () => {
        const a = await E('legendNamePt(0,0)');
        await t.penTap(a); await t.wait(800);
        const g1 = await t.graphs();
        await t.contextMenu(a); await t.wait(400);
        const open = await menuOpen(); const g2 = await t.graphs();
        await closeMenu();
        await t.penTap(a); await t.wait(800);   // (shown again for the next steps)
        return open && /\(h\)/.test(g1[0]) && g2[0] === g1[0] ? true : JSON.stringify({ open, g1, g2 });
    });
    await t.step('a long press, then the context menu a browser reports at the release: one long press only', async () => {
        const a = await E('legendNamePt(0,1)');
        await E(`(()=>{ window.__lp=0; const c=graphAt(0).chart; const f=c.options.customEvent; c.options.customEvent=(p)=>{ if( p.gestureType==='longpress' ) window.__lp++; return f(p); }; })()`);
        await t.pen('pointerdown', a, 1, 0); await t.wait(900); await Promise.all([t.pen('pointerup', a, 0, 0), t.contextMenu(a)]); await t.wait(400);
        const n = await E('window.__lp'); const open = await menuOpen();
        await closeMenu();
        return n === 1 && open ? true : JSON.stringify({ n, open });
    });
    const r1 = await t.close();

    // ── Next to the plot area — the legend's band, the Y axis' labels —: a curve and a label
    // picked by the one picking rule (the smaller target on the same pixel). The power's
    // highest value is the axis' top: drawn on the plot area's top edge, the legend's band's
    // last row ──
    const t2 = await openCard({ ...CFG, graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.rain' }] }] },
        { height: 1300, mock: { series: true }, clock: '2026-11-11T06:20:00Z' });
    await t2.wait(2500);
    const E2 = x => t2.E(x);
    const _rel = p => E2(`(()=>{ const c=graphAt(0).chart, r=c.canvas.getBoundingClientRect(); return { x: ${p.x} - r.left, y: ${p.y} - r.top, top: c.chartArea.top }; })()`);
    const _close = async p => { await t2.pen('pointerout', p, 0); await t2.pen('pointerleave', p, 0); await t2.wait(1300); };
    // (the power's highest value drawn: on the plot area's top edge)
    const _top = () => E2(`(()=>{ const c=graphAt(0).chart, A=c.chartArea, r=c.canvas.getBoundingClientRect();
        const v=c.getDatasetMeta(0).data.map(p=>p._view).filter(v=>!v.skip && v.x>A.left && v.x<A.right).reduce((b,v)=>v.y<b.y?v:b); return {x:r.left+v.x, y:r.top+v.y}; })()`);
    await t2.step('a value drawn on the plot area\'s top edge (the legend\'s band\'s last row): a tap on it opens its tooltip', async () => {
        const p = await _top(), r = await _rel(p);
        await t2.penTap(p); await t2.wait(400);
        const tip = await E2(TIP(0));
        await _close(p);
        return r.y === r.top && tip ? true : JSON.stringify({ r, tip });
    });
    await t2.step('a tap 3 px above it, in the legend\'s band, no label nearer: its tooltip too', async () => {
        const p = await _top();
        await t2.penTap({ x: p.x, y: p.y - 3 }); await t2.wait(400);
        const tip = await E2(TIP(0));
        await _close(p);
        return tip ? true : String(tip);
    });
    await t2.step('beside the Y axis: a contact 4 px left of the plot area, by the curve, is on the curve; far in the labels\' column, the Y axis', async () => {
        const r = await E2(`(()=>{ const c=graphAt(0).chart, A=c.chartArea, p=c.getDatasetMeta(0).data.find(p=>!p._view.skip && p._view.x>=A.left)._view;
            return { near: c._hecContactAt(A.left - 4, p.y).zone, far: c._hecContactAt(3, A.top + ( A.bottom - A.top ) / 2).zone }; })()`);
        return r.near === 'plot' && r.far === 'yAxis' ? true : JSON.stringify(r);
    });
    const r2 = await t2.close();
    return { passed: r1.passed + r2.passed, failed: r1.failed + r2.failed };
};
