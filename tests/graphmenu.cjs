// A graph's menu — a long-press or a right click on its lock+handle zone: the display and
// interpolation of all its curves, its Y axis locked or released, merged back, cut, deleted — and cut and paste: a curve or a graph put
// elsewhere from the menus, as a drag would, the graphs' zones showing where it can go
const { openCard } = require('./lib.cjs');

const card = (o) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, ...o });
// A block of two linked graphs (a line, its timeline), then two graphs
const GRAPHS = [
    { type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power_kw' }, { entity: 'binary_sensor.a', type: 'timeline' }] },
    { type: 'line', entities: [{ entity: 'sensor.rain' }] },
    { type: 'line', entities: [{ entity: 'sensor.tank' }] },
];

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    let t = await openCard(card({ graphs: GRAPHS }), { height: 1600, mock: { series: true } });
    await t.wait(800);
    // The graphs in display order, each its entities
    const layout = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.entities.map(e=>e.entity.split('.')[1]).join('+')).join(' | ')`);
    const gi = name => t.E(`el.instance.graphsInDisplayOrder().findIndex(g=>g.entities.some(e=>e.entity.split('.')[1]==='${name}'))`);
    // The menu: its title, its items shown (* in bold), the items of its open submenu
    const menu = () => t.E(`(()=>{ const shown=a=>a.style.display!=='none';
        const items=[...el.querySelectorAll('#et_0 > a')].filter(shown).map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':''));
        const sub=[...el.querySelectorAll('[id^="et_0_"][id$="_sub"]')].find(s=>s.style.display!=='none');
        return el.querySelector('#et_0').style.display==='none' ? 'closed' :
            el.querySelector('#et_0_title').textContent+' || '+items.join(' | ')+' || '+(sub?[...sub.querySelectorAll('a')].filter(shown).map(a=>a.textContent).join(' | '):''); })()`);
    const click = id => t.E(`el.querySelector('#et_0_${id}').click()`).then(() => t.wait(500));
    // The buttons of each graph's zone, in display order (- disabled)
    const buttons = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>(g.chart.options.handleButtons||[]).map(b=>(b.disabled?'-':'')+b.id).join(',')).join(' | ')`);
    // Where button k of graph i's zone is
    // (each one's slot: the zone's width shared — Chart.js' _hecHandleButtonAt)
    const buttonPt = (i, k) => t.E(`(()=>{ const c=el.instance.graphsInDisplayOrder()[${i}].chart, z=c._hecLockAndHandleRect(), w=c._hecLockAndHandleWidth()/c.options.handleButtons.length;
        const r=c.canvas.getBoundingClientRect(); return {x:r.left+z.x+w*(${k}+0.5), y:r.top+z.y+z.height/2}; })()`);
    const pressButton = async (i, k) => { const p = await buttonPt(i, k); await t.page.mouse.click(p.x, p.y); await t.wait(900); };
    const graphMenu = async name => { await t.longPress(await t.E(`moPt(${await gi(name)})`)); };
    const L0 = 'power+power_kw | a | rain | tank';

    await t.step('a long-press on a graph\'s zone opens its menu: add, display (open), appearance, interpolation, behavior (the tooltip, the cursor, the Y axis — its lock, a switch, in it —, link, cut)', async () => {
        await graphMenu('rain');
        const m = await menu(); await click('behavior'); const l = await menu();
        return m === 'rain || Add ▸ | Display ▸* | Appearance ▸ | Interpolation ▸ | Behavior ▸ | Export ▸ | Reset ▸ || Smart | Curve | Straight | Stepped | Bar | Direction | Timeline'
            && l === 'rain || Add ▸ | Display ▸ | Appearance ▸ | Interpolation ▸ | Behavior ▸* | Export ▸ | Reset ▸ || Tooltip ▸ | Cursor ▸ | Y axis ▸ | Link to the graph above | Cut' ? true : `${m} / ${l}`;
    });
    await t.step('reopened within 10 s of being closed, a menu opens the submenu it had open; later, its default one', async () => {
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1590); await t.wait(400);
        await graphMenu('rain'); const soon = await menu();
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1590); await t.wait(10500);
        await graphMenu('rain'); const late = await menu();
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1590); await t.wait(400);
        return /Behavior ▸\* \| Export ▸ \| Reset ▸ \|\| Tooltip ▸ \| Cursor ▸ \| Y axis ▸ \| Link to the graph above \| Cut/.test(soon) && /Display ▸\* /.test(late) ? true : `${soon} / ${late}`;
    });
    await t.step('Behavior ▸ Y axis ▸ Locked, a switch: on, the axis locked; the menu then shows it on, and off releases it', async () => {
        const sw = () => t.E(`el.querySelector('#et_0_ylock').getAttribute('aria-checked')`);
        await graphMenu('rain'); await click('behavior'); await click('behavior_yaxis'); const r = { off: await sw(), label: await t.E(`el.querySelector('#et_0_ylock').textContent`) }; await click('ylock');
        r.locked = await t.E(`lockOf(${await gi('rain')})`);
        await graphMenu('rain'); await click('behavior'); await click('behavior_yaxis'); r.on = await sw(); await click('ylock');
        r.released = await t.E(`lockOf(${await gi('rain')})`);
        return r.off === 'false' && r.label === 'Locked' && r.locked === 1 && r.on === 'true' && r.released === 0 ? true : JSON.stringify(r);
    });
    await t.step('a right click on the zone opens the same menu', async () => {
        await t.contextMenu(await t.E(`moPt(${await gi('tank')})`)); await t.wait(500);
        const m = await menu(); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1590); await t.wait(400);
        return m.startsWith('tank || ') ? true : m;
    });
    // (the layout back to L0: tank taken out of the block it joined, below rain)
    const backToL0 = async () => { await t.E(`(()=>{ const I = el.instance, G = n => I.graphsInDisplayOrder().find(g => g.entities.some(e => e.entity.split('.')[1] === n));
        I.extractGraph(G('tank')); I.moveGraph(G('tank'), G('rain'), false, false); })()`); await t.wait(900); };
    await t.step('cut a graph: ✂ where it was; ↓ 📋 ↑ on the others, inside the linked block too', async () => {
        await graphMenu('tank'); await click('cut');
        const b = await buttons();
        return b === 'below,clipboard,above | below,clipboard,above | below,clipboard,above | cancel' ? true : b;
    });
    await t.step('↓ on the first graph of the linked block: the cut one joins the block, below it', async () => {
        await pressButton(0, 0);
        const r = { layout: await layout(), chain: await t.E('chainShown()'), b: await buttons() };
        await backToL0();
        return r.layout === 'power+power_kw | tank | a | rain' && r.chain === '0110' && r.b === ' |  |  | ' && (await layout()) === L0 ? true : JSON.stringify(r);
    });
    await t.step('↑ on another graph: the cut one inserted above it, the zones back to normal', async () => {
        await graphMenu('tank'); await click('cut');
        await pressButton(await gi('rain'), 2);
        const r = { layout: await layout(), b: await buttons() };
        return r.layout === 'power+power_kw | a | tank | rain' && r.b === ' |  |  | ' ? true : JSON.stringify(r);
    });
    await t.step('↓ under the linked block: the graph inserted below it', async () => {
        await graphMenu('rain'); await click('cut');
        await pressButton(await gi('a'), 0);
        const l = await layout();
        return l === 'power+power_kw | a | rain | tank' ? true : l;
    });
    // A point of graph i's zone: x of a button's slot from its box's left, y of its box's height
    // from its top
    const zonePt = (i, x, y) => t.E(`(()=>{ const c=el.instance.graphsInDisplayOrder()[${i}].chart, r=c.canvas.getBoundingClientRect(), z=c._hecLockAndHandleRect(),
        w=c._hecLockAndHandleWidth()/c.options.handleButtons.length; return {x:r.left+z.x+${x}*w, y:r.top+z.y+${y}*z.height}; })()`);
    const clickAt = async p => { await t.page.mouse.click(p.x, p.y); await t.wait(900); };
    await t.step('just beside a button (under ↓): that button', async () => {
        await graphMenu('tank'); await click('cut');
        await clickAt(await zonePt(await gi('rain'), 0.5, 1.5));
        const l = await layout();
        return l === 'power+power_kw | a | rain | tank' ? true : l;
    });
    await t.step('about halfway between two buttons: nothing, the cut goes on', async () => {
        await graphMenu('tank'); await click('cut');
        await clickAt(await zonePt(await gi('rain'), 1, 0.5));
        const r = { b: await buttons(), layout: await layout() };
        return r.b.includes('cancel') && r.layout === 'power+power_kw | a | rain | tank' ? true : JSON.stringify(r);
    });
    await t.step('clearly away from the buttons, on a graph: the cut cancelled', async () => {
        await clickAt(await t.E(`graphPtAt(${await gi('rain')},0.6)`));
        const b = await buttons();
        await graphMenu('tank'); await click('cut'); await pressButton(await gi('rain'), 0);   // (back as it was)
        return b === ' |  |  | ' && (await layout()) === L0 ? true : b + ' / ' + (await layout());
    });
    const swipeOn = async (i, dy) => { const a = await buttonPt(i, 1); await t.drag(a, { x: a.x, y: a.y + dy }); await t.wait(900); };
    await t.step('a swipe up on a graph\'s buttons inserts above it, a swipe down below it', async () => {
        await graphMenu('tank'); await click('cut');
        await swipeOn(await gi('rain'), -40);
        const r = { up: await layout() };
        await graphMenu('tank'); await click('cut');
        await swipeOn(await gi('rain'), 40);
        r.down = await layout();
        return r.up === 'power+power_kw | a | tank | rain' && r.down === L0 ? true : JSON.stringify(r);
    });
    await t.step('a swipe up on the last graph of the linked block: the cut one joins the block, above it', async () => {
        await graphMenu('tank'); await click('cut');
        await swipeOn(await gi('a'), -40);
        const r = { layout: await layout(), chain: await t.E('chainShown()') };
        await backToL0();
        return r.layout === 'power+power_kw | tank | a | rain' && r.chain === '0110' && (await layout()) === L0 ? true : JSON.stringify(r);
    });
    await t.step('a click outside the graphs cancels the cut, Escape too, ✂ too', async () => {
        await graphMenu('tank'); await click('cut');
        await t.page.mouse.click(5, 1590); await t.wait(400);
        const r = { outside: await buttons() };
        await graphMenu('tank'); await click('cut');
        await t.page.keyboard.press('Escape'); await t.wait(400);
        r.escape = await buttons();
        await graphMenu('tank'); await click('cut');
        await pressButton(await gi('tank'), 0);
        r.scissors = await buttons(); r.layout = await layout();
        return [r.outside, r.escape, r.scissors].every(b => b === ' |  |  | ') && r.layout === L0 ? true : JSON.stringify(r);
    });
    await t.step('cut a curve (its curve menu, Behavior): 📋 on the graphs it can go to — a timeline too, a number shown as a row there, as for a drag', async () => {
        await t.longPress(await t.E(`legendPt(${await gi('rain')},0)`));
        await click('behavior'); await click('cut');
        const b = await buttons();
        return b === 'paste | paste | cancel | paste' ? true : b;
    });
    await t.step('📋 on a graph: the curve moved there, at the end of its legend', async () => {
        await pressButton(0, 0);
        const l = await layout();
        return l === 'power+power_kw+rain | a | tank' ? true : l;
    });
    await t.step('a graph added from the card: its menu can delete it', async () => {
        await t.E(`(()=>{ const I=el.instance; I.addCurves(['sensor.wind_rad'], 'default'); })()`);
        await t.wait(1200);
        await graphMenu('wind_rad'); await click('behavior');
        const m = await menu(); await click('gdelete');
        const r = { m, layout: await layout(), stored: await t.E(`el.instance.store.has('sensor.wind_rad')`) };
        return r.m.endsWith('Cut | Delete') && !r.layout.includes('wind_rad') && !r.stored ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Display and Interpolation for all the curves of a graph ──
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power', lineMode: 'smart' }, { entity: 'sensor.power2', lineMode: 'smart' }] },
        { type: 'line', entities: [{ entity: 'sensor.rain', lineMode: 'smart' }, { entity: 'sensor.tank', lineMode: 'lines' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }, { entity: 'binary_sensor.b' }] }] }), { height: 1400, mock: { series: true } });
    await t.wait(800);
    // The graphs in display order: type, then each entity with its line mode and interpolation
    const shown = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.type+':'+g.entities.map(e=>e.entity.split('.')[1]+(e.lineMode?'/'+e.lineMode:'')+(e.interpolation?'/'+e.interpolation:'')).join('+')).join(' | ')`);
    // The entries of submenu key shown, the marked one(s) with *
    const subOf = key => t.E(`[...el.querySelectorAll('#et_0_${key}_sub a')].filter(a=>a.style.display!=='none').map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | ')`);
    const items = () => t.E(`[...el.querySelectorAll('#et_0 > a')].filter(a=>a.style.display!=='none').map(a=>a.textContent).join(' | ')`);
    const closeAll = async () => { await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1390); await t.wait(400); };
    // (a choice: the menu closed half a second after it's made — waited for: a press while
    // it's open would only close it)
    const pick = async (gIdx, key, id) => { await t.longPress(await t.E(`moPt(${gIdx})`)); await click(key); await click(id); await t.wait(400); };
    await t.step('Display on a graph: every type, the one all its curves share marked', async () => {
        await t.longPress(await t.E('moPt(0)')); await click('rep');
        const v = await subOf('rep'); await closeAll();
        return v === 'Smart* | Curve | Straight | Stepped | Bar | Direction | Timeline' ? true : v;
    });
    await t.step('its submenus as everywhere: over the menu, right edges aligned, level with their item, the item in bold', async () => {
        const r = [];
        for( const k of ['rep', 'interp'] ) {
            await t.longPress(await t.E('moPt(0)')); await click(k);
            r.push(await t.E(`(()=>{ const q=s=>el.querySelector(s); const m=q('#et_0').getBoundingClientRect(), i=q('#et_0_${k}').getBoundingClientRect(), s=q('#et_0_${k}_sub').getBoundingClientRect();
                const bold=[...el.querySelectorAll('#et_0 > a')].filter(a=>a.style.fontWeight==='bold').map(a=>a.id).join();
                return Math.abs(s.right-m.right)<1 && Math.abs(s.top-i.top)<1 && s.left>=m.left && bold==='et_0_${k}' ? 'ok' : JSON.stringify({ m, i, s, bold }); })()`));
            await closeAll();
        }
        return r.every(x => x === 'ok') ? true : r.join(' ; ');
    });
    await t.step('curves drawn differently: none marked', async () => {
        await t.longPress(await t.E('moPt(1)')); await click('rep');
        const v = await subOf('rep'); await closeAll();
        return !v.includes('*') ? true : v;
    });
    await t.step('Straight: every curve of the graph straight, in its graph, saved with each', async () => {
        await pick(0, 'rep', '2');
        const r = { shown: await shown(), saved: await t.E(`['sensor.power','sensor.power2'].map(id=>el.instance.store.find(id).lineMode).join()`) };
        // (each curve's interpolation its own, copied when it's added: monotone)
        return r.shown.startsWith('line:power/lines/monotone+power2/lines/monotone | ') && r.saved === 'lines,lines' ? true : JSON.stringify(r);
    });
    await t.step('Bar: one bar graph of them, in its place', async () => {
        await pick(0, 'rep', '4');
        const v = await shown();
        return /^bar:power[^+|]*\+power2[^|]* \| line:rain/.test(v) ? true : v;
    });
    await t.step('Timeline: one timeline of them, in its place', async () => {
        await pick(0, 'rep', '6');
        const v = await shown();
        return /^timeline:power[^+|]*\+power2[^|]* \| line:rain/.test(v) ? true : v;
    });
    await t.step('Smart again: one graph of curves again', async () => {
        await pick(0, 'rep', '0');
        const v = await shown();
        return /^line:power\/smart\/monotone\+power2\/smart\/monotone \| line:rain/.test(v) ? true : v;
    });
    await t.step('Interpolation on a graph: applied to its interpolated curves only, then marked', async () => {
        await pick(1, 'interp', 'algo_steffen');
        const v = await shown();
        await t.longPress(await t.E('moPt(1)')); await click('interp');
        const m = await subOf('interp'); await closeAll();
        return / \| line:rain\/smart\/steffen\+tank\/lines\/monotone \| /.test(v) && m.includes('Steffen*') ? true : v + ' ; ' + m;
    });
    await t.step('a graph of states: no Display, no Interpolation', async () => {
        await t.longPress(await t.E('moPt(2)'));
        const v = await items(); await closeAll();
        return !/Display|Interpolation/.test(v) ? true : v;
    });
    done(await t.close());

    // ── The menu's title: the graph's title, else the start of its curves' names ──
    const METEO = 'Météo-France forecast for city Villeveyrac - Languedoc-Roussillon (34) - FR Villeveyrac Temperature';
    t = await openCard(card({ graphs: [
        { type: 'line', title: 'Outside', entities: [{ entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.rain', name: METEO }, { entity: 'sensor.tank', name: METEO + ' (Filtered)' },
            { entity: 'sensor.power_kw', name: 'GW2000A-WIFI7FFF Température extérieure (Filtered)' }] },
        { type: 'line', entities: [{ entity: 'sensor.power2', name: 'Salon' }, { entity: 'sensor.watering_cycle', name: 'Cuisine sud' }] },
        { type: 'line', entities: [{ entity: 'climate.salon', attribute: 'current_temperature' }] }] }), { height: 1400, mock: { series: true } });
    await t.wait(800);
    const title = async i => { await t.longPress(await t.E(`moPt(${i})`)); const v = await t.E(`el.querySelector('#et_0_title').textContent`);
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1190); await t.wait(400); return v; };
    await t.step('the menu\'s title: the graph\'s title when it has one', async () => {
        const v = await title(0); return v === 'Outside' ? true : v;
    });
    await t.step('else the first two words of each curve\'s name, \'...\' when cut, each start once', async () => {
        const v = await title(1); return v === 'Météo-France forecast..., GW2000A-WIFI7FFF Température...' ? true : v;
    });
    await t.step('short names whole', async () => {
        const v = await title(2); return v === 'Salon, Cuisine sud' ? true : v;
    });
    await t.step('an attribute\'s curve: the entity\'s name, its colon, the attribute\'s first word', async () => {
        const v = await title(3); return v === 'salon : Current...' ? true : v;
    });
    done(await t.close());

    // ── Touch: a long-press on the zone opens the graph's menu ──
    t = await openCard(card({ graphs: GRAPHS }), { touch: true, height: 1600, scrollRoom: 1500, mock: { series: true } });
    await t.wait(800);
    await t.step('touch: a long-press on a graph\'s zone opens its menu', async () => {
        await t.touchLongPress(await t.E(`moPt(${await gi('tank')})`));
        const m = await menu();
        return m.startsWith('tank || ') ? true : m;
    });
    await t.step('touch: cut a graph, a swipe up on another graph\'s buttons inserts it above (the page doesn\'t scroll)', async () => {
        await click('cut');
        const a = await buttonPt(await gi('rain'), 1);
        await t.swipe(a, { x: a.x, y: a.y - 60 });
        const r = { layout: await layout(), y: await t.scrollY() };
        return r.layout === 'power+power_kw | a | tank | rain' && r.y === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The card's menu, a graph's, a curve's: the last one to speak wins, whatever its level ──
    // (graph 0: power and power2; graph 1: rain)
    t = await openCard(card({ graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.power2' }] },
                                       { type: 'line', entities: [{ entity: 'sensor.rain' }] }] }), { height: 1000, mock: { series: true } });
    await t.wait(800);
    // (a line of an open box, by its text — a list's values have no id)
    const lPick = (box, text) => t.E(`[...el.querySelector('#${box}').querySelectorAll('a')].find(a=>a.textContent.trim()==='${text}').click()`);
    const lClickIds = async ids => { for( const id of ids ) { await t.E(`el.querySelector('#${id}').click()`); await t.wait(300); } };
    // Each menu opened, its lines of path clicked in turn, then its value text in the last box
    const lViaCard = async (path, box, text) => { await t.E(`el.querySelector('#bo_0').click()`); await t.wait(300); await lClickIds(path.map(k => `eo_0_${k}`)); await lPick(`eo_0_${box}`, text); await t.wait(900); };
    const lViaGraph = async (gi, path, box, text) => { await t.longPress(await t.E(`moPt(${gi})`)); await t.wait(300); await lClickIds(path.map(k => `et_0_${k}`)); await lPick(`et_0_${box}`, text); await t.wait(900); };
    const lViaCurve = async (gi, li, path, box, text) => { await t.longPress(await t.E(`legendPt(${gi},${li})`)); await t.wait(300); await lClickIds(path.map(k => `et_0_${k}`)); await lPick(`et_0_${box}`, text); await t.wait(900); };
    // Each curve, in display order: what it shows of a field
    const lCurves = what => t.E(`el.instance.graphsInDisplayOrder().map(g=>g.entities.map((e,i)=>{ const d=g.chart.data.datasets[i]; return ${what}; }).join(' ')).join(' | ')`);
    const TIP = ['behavior', 'behavior_tooltip'], TIPBOX = 'behavior_tooltip_sub';
    await t.step('the tooltip: All from the card\'s menu, Selected on a curve, Nearest on its graph, Selected from the card: each time the last one to speak wins, for each curve it concerns', async () => {
        const mode = () => lCurves(`el.instance.tooltipBehaviorOf(e)+'/'+d.hecTooltip`);
        await lViaCard(TIP, TIPBOX, 'All'); const a = await mode();
        await lViaCurve(0, 0, TIP, TIPBOX, 'Selected'); const b = await mode();
        await lViaGraph(0, TIP, TIPBOX, 'Nearest'); const c = await mode();
        await lViaCard(TIP, TIPBOX, 'Selected'); const d = await mode();
        const want = ['all/all all/all | all/all', 'selected/selected all/all | all/all', 'nearest/nearest nearest/nearest | all/all', 'selected/selected selected/selected | selected/selected'];
        const r = [a, b, c, d];
        return r.every((x, i) => x === want[i]) ? true : JSON.stringify(r);
    });
    await t.step('the width: 3 px from the card\'s menu, 5 px on a curve, 1 px on its graph: each time the last one to speak wins, for each curve it concerns', async () => {
        const W = ['appearance', 'appearance_width'], WBOX = 'appearance_width_sub';
        const width = () => lCurves('d.borderWidth');
        await lViaCard(W, WBOX, '3 px'); const a = await width();
        await lViaCurve(0, 0, W, WBOX, '5 px'); const b = await width();
        await lViaGraph(0, W, WBOX, '1 px'); const c = await width();
        const r = [a, b, c], want = ['3 3 | 3', '5 3 | 3', '1 1 | 3'];
        return r.every((x, i) => x === want[i]) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Add ▸: an entity added to a graph from its menu ──
    t = await openCard(card({ graphs: GRAPHS }), { height: 1600, mock: { series: true } });
    await t.wait(800);
    await t.step('Add ▸ open: the graph\'s menu widened to its ideal width (its field\'s, within the card), as wide as its other lines again once another section is opened', async () => {
        await graphMenu('rain');
        const W = () => t.E(`Math.round(el.querySelector('#et_0').getBoundingClientRect().width)`);
        const r = { opened: await W() };
        await click('add'); r.add = await W();
        await click('rep'); r.back = await W();
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1590); await t.wait(400);
        return r.add > r.opened + 100 && r.back === r.opened ? true : JSON.stringify(r);
    });
    await t.step('Add ▸ first: an entity added to this graph — the card\'s field, then its display types over its line, those the graph takes; one it shows already greyed, its symbol struck out, not taken; its tooltip its refusal, framed red; one in another graph, its display types titled in orange: a second curve, into this graph; a state that isn\'t a number greyed but on a timeline', async () => {
        // (refused: its device opened only — a greyed line can't be clicked)
        const add = async (name, text, eid, refusedHere) => { await graphMenu(name); await click('add'); await t.page.click('#et_0_add_field input'); await t.page.keyboard.type(text); await t.wait(500);
            if( refusedHere ) await t.openDevice(2, eid); else await t.pickEntity(2, eid); await t.wait(500); };
        const close = async () => { for( let i = 0; i < 5; i++ ) await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1590); await t.wait(400); };
        // (the display types open: their names; the entity's line: refused or not)
        const types = () => t.E(`[...(addBox()?.querySelectorAll('a') ?? [])].filter(a=>/_\\d$/.test(a.id)).map(a=>a.textContent).join(' | ')`);
        const refused = eid => t.E(`el.querySelector('#es_2_series_more a[data-series="${eid}"]')?.getAttribute('aria-disabled') === 'true'`);
        // (its tooltip, the pointer on its line: its text, its frame)
        const tip = async eid => { const p = await t.E(`(()=>{ const r=el.querySelector('#es_2_series_more a[data-series="${eid}"]').getBoundingClientRect(); return {x:r.x+30,y:r.y+r.height/2}; })()`);
            await t.page.mouse.move(p.x - 5, p.y); await t.page.mouse.move(p.x, p.y); await t.wait(300);
            return t.E(`(()=>{ const m=el.instance._this.getRootNode()._hecMessageEl; return m && m.isConnected ? m.textContent + ' / ' + getComputedStyle(m).borderTopStyle : null; })()`); };
        const choose = label => t.E(`[...addBox().querySelectorAll('a')].find(a=>a.textContent==='${label}').click()`).then(() => t.wait(800));
        const r = {};
        // (a line's tooltip before it's taken: a new curve blue, a second one orange)
        const tipOf = async (text, eid) => { await graphMenu('rain'); await click('add'); await t.page.click('#et_0_add_field input'); await t.page.keyboard.type(text); await t.wait(500);
            await t.openDevice(2, eid); await t.wait(300); const v = await tip(eid); await close();
            return v + ' / ' + await t.E(`(()=>{ const m=el.instance._this.getRootNode()._hecMessageEl; return /primary-color/.test(m?.style.border) ? 'blue' : /warning-color/.test(m?.style.border) ? 'orange' : 'other'; })()`); };
        await graphMenu('rain'); r.first = ( await menu() ).split(' || ')[1].split(' | ')[0]; await close();
        r.addTip = await tipOf('gas', 'sensor.gas'); r.secondTip = await tipOf('tank', 'sensor.tank');
        await add('rain', 'gas', 'sensor.gas'); r.types = await types(); await choose('Curve'); r.added = await layout(); await close();
        await add('rain', 'gas', 'sensor.gas', true); r.here = await refused('sensor.gas'); r.hereTip = await tip('sensor.gas'); r.red = await t.E(`(()=>{ const c = [...el.querySelectorAll('#es_2_series_more a[data-series="sensor.gas"] svg [stroke]')].map(q => q.getAttribute('stroke')), m = el.getRootNode()._hecMessageEl ?? document._hecMessageEl; return c.some(x => /error-color/.test(x)) && /error-color/.test(m.style.border); })()`); r.hereBox = await t.E('!!addBox()'); r.hereLayout = await layout(); await close();
        await add('rain', 'tank', 'sensor.tank'); r.dup = await t.E(`addBand()?.style.outline`); await choose('Curve'); r.second = await layout(); await close();
        await add('rain', 'binary_sensor.b', 'binary_sensor.b', true); r.cant = await refused('binary_sensor.b'); r.cantTip = await tip('binary_sensor.b'); r.cantLayout = await layout(); await close();
        await add('a', 'binary_sensor.b', 'binary_sensor.b'); r.timeline = await types(); await close();
        const L = 'power+power_kw | a | rain+gas | tank';
        return r.first === 'Add ▸' && r.types === 'Smart | Curve | Straight | Stepped | Bar' && r.added === L && r.here && !r.hereBox && r.hereLayout === L && /warning-color/.test(r.dup || '')
            && r.second === 'power+power_kw | a | rain+gas+tank | tank' && r.cant && r.cantLayout === r.second && r.timeline === 'Timeline'
            && r.addTip === 'Add: sensor.gas / solid / blue' && r.secondTip === 'Duplicate: sensor.tank / solid / orange'
            && r.hereTip === 'Already in graph: sensor.gas / dashed' && r.cantTip === 'Incompatible: binary_sensor.b / dashed' && r.red ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Alignment: justified — a graph without a right Y axis keeps the room of one when another graph of the card has one ──
    for( const [align, right] of [['left', true], ['justified', true], ['justified', false]] ) {
        t = await openCard(card({ alignment: align, graphs: [
            { type: 'line', entities: [{ entity: 'sensor.power' }, ...( right ? [{ entity: 'sensor.rain' }] : [] )] },
            { type: 'line', entities: [{ entity: 'sensor.tank' }] },
            { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] },
            { type: 'arrowline', entities: [{ entity: 'sensor.wind' }] } ] }), { height: 1600, mock: { series: true } });
        await t.wait(1500);
        await t.step(`alignment: ${align}, ${right ? 'a graph with a right Y axis' : 'none with a right Y axis'}: ${align === 'left' ? 'the others as wide as their own axes leave them' : right ? 'every graph — a timeline, an arrowline — ending where it ends' : 'no room kept'}`, async () => {
            const r = await t.E(`el.instance.graphsInDisplayOrder().map(g=>Math.round(g.chart.chartArea.right))`);
            const ok = align === 'justified' && right ? r.every(x => x === r[0]) : r.slice(1).every(x => x === r[1]) && ( right ? r[0] < r[1] : r[0] === r[1] );
            return ok ? true : JSON.stringify(r);
        });
        if( align === 'left' ) await t.step('Appearance ▸ Alignment ▸ in a timeline graph\'s menu: Auto, None, Left in bold, Justified; Justified chosen — saved on its entities, lined up with those justified only: the right axis\'s graph justified too, the timeline ending where it ends', async () => {
            const sub = () => t.E(`(()=>{ const s=[...el.querySelectorAll('[id^="et_0_"][id$="_sub"]')].filter(x=>x.style.display!=='none').pop(); return s?[...s.querySelectorAll('a')].filter(a=>a.style.display!=='none').map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | '):''; })()`);
            const justify = async i => {
                await t.longPress(await t.E(`moPt(${i})`)); await t.wait(500);
                await t.E(`el.querySelector('#et_0_appearance').click()`); await t.wait(400);
                await t.E(`el.querySelector('#et_0_appearance_alignment').click()`); await t.wait(400);
                const list = await sub();
                await t.E(`[...el.querySelectorAll('[id^="et_0_"] a')].find(a=>a.textContent==='Justified'&&a.offsetParent).click()`); await t.wait(1200);
                return list;
            };
            const rights = () => t.E(`el.instance.graphsInDisplayOrder().map(g=>Math.round(g.chart.chartArea.right))`);
            const r = { list: await justify(2) };
            r.alone = await rights();
            r.saved = await t.E(`el.instance.graphsInDisplayOrder()[2].entities.map(e=>e.alignment).join()`);
            await justify(0); r.both = await rights();
            return r.list === 'Auto | None | Left* | Justified' && r.alone[2] === r.alone[1] && r.alone[0] < r.alone[1] && r.saved === 'justified'
                && r.both[2] === r.both[0] && r.both[1] === r.alone[1] ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Behavior ▸ Cursor: the graph's cursor line and tooltips across graphs, as its alignment ──
    t = await openCard(card({ graphs: [
        { type: 'line', entities: [{ entity: 'sensor.power' }] },
        { type: 'line', entities: [{ entity: 'sensor.tank' }] },
        { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] } ] }), { height: 1200, mock: { series: true } });
    await t.wait(1500);
    await t.step('Behavior ▸ Cursor ▸ in a line graph\'s menu, after Tooltip: its choices only (none, the graph pointed at, every graph, every graph with tooltips), None in bold (cursor.types: timeline); All with tooltips chosen — saved on its entities, drawn so, exported as cursor and tooltip', async () => {
        const sub = () => t.E(`(()=>{ const s=[...el.querySelectorAll('[id^="et_0_"][id$="_sub"]')].filter(x=>x.style.display!=='none').pop(); return s?[...s.querySelectorAll('a')].filter(a=>a.style.display!=='none').map(a=>a.textContent+(a.style.fontWeight==='bold'?'*':'')).join(' | '):''; })()`);
        await t.longPress(await t.E(`moPt(0)`)); await t.wait(500);
        await t.E(`el.querySelector('#et_0_behavior').click()`); await t.wait(400);
        const r = { lines: await sub() };
        await t.E(`el.querySelector('#et_0_behavior_cursor').click()`); await t.wait(400);
        r.list = await sub();
        await t.E(`el.querySelector('#et_0_cursor_tooltips').click()`); await t.wait(1200);
        r.saved = await t.E(`el.instance.graphsInDisplayOrder()[0].entities.map(e=>[e.cursorMode,e.cursorTypes.join('+'),e.tooltipMode].join('/')).join()`);
        r.line = await t.E(`JSON.stringify(el.instance.graphsInDisplayOrder().map(g=>g.chart.options.plugins.hecCursorLine).map(o=>[o.show,o.shared,o.tooltips]))`);
        r.yaml = await t.E(`(()=>{ const g=el.instance.graphsInDisplayOrder()[0], o=el.instance.yamlObject({ kind: 'graph', g }, false); return JSON.stringify([o.cursor, o.tooltip, 'cursorMode' in o]); })()`);
        return /^Tooltip ▸ \| Cursor ▸ \| Y axis/.test(r.lines) && r.list === 'None* | Graph pointed at | All graphs | All with tooltips' && r.saved === 'all/all/all'
            && r.line === '[[true,true,true],[false,false,false],[true,false,false]]' && r.yaml === '[{"mode":"all","types":["all"]},{"mode":"all"},false]' ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The card's options menu over many graphs: a cursor, an alignment chosen — no graph built
    // again, nothing worked out again; the pointer moved: no graph drawn again for its line or
    // the other graphs' tooltips ──
    const _many = ['sensor.power', 'sensor.power2', 'sensor.tank', 'sensor.rain', 'sensor.gas', 'sensor.power_kw', 'sensor.energy', 'sensor.net_energy'];
    t = await openCard(card({ graphs: _many.map(entity => ({ type: 'line', entities: [{ entity }] })) }), { height: 1600, mock: { series: true } });
    await t.wait(1500);
    // (each graph's chart, its draws and the card's redraws counted from now on)
    const COUNT = `(()=>{ const I = el.instance; window.__charts = I.graphsInDisplayOrder().map(g => g.chart); window.__draws = window.__charts.map(() => 0);
        window.__charts.forEach((c, k) => { const d = c.draw; c.draw = function() { window.__draws[k]++; return d.apply(this, arguments); }; });
        window.__redraws = 0; const o = I.generateGraphDataFromCache; I.generateGraphDataFromCache = function() { window.__redraws++; return o.apply(this, arguments); }; })()`;
    const SAME = `(()=>{ const I = el.instance; return JSON.stringify({ same: I.graphsInDisplayOrder().every((g, k) => g.chart === window.__charts[k]), redraws: window.__redraws }); })()`;
    const chooseCard = async (sub, item) => { await t.E(`el.querySelector('#bo_0').click()`); await t.wait(400); await t.E(`el.querySelector('#eo_0_${sub.split('_')[0]}').click()`); await t.wait(300);
        await t.E(`el.querySelector('#eo_0_${sub}').click()`); await t.wait(300);
        await t.E(`[...el.querySelectorAll('[id^="eo_0_"] a')].find(a => a.textContent === '${item}' && a.offsetParent).click()`); await t.wait(800); };
    await t.step('the card\'s options menu, Behavior ▸ Cursor ▸ All with tooltips: every graph given it — none built again, nothing worked out again', async () => {
        await t.E(COUNT);
        await chooseCard('behavior_cursor', 'All with tooltips');
        const r = JSON.parse(await t.E(SAME));
        r.set = await t.E(`el.instance.graphsInDisplayOrder().every(g => { const o = g.chart.options.plugins.hecCursorLine; return o.show && o.shared && o.tooltips; })`);
        return r.same && r.redraws === 0 && r.set ? true : JSON.stringify(r);
    });
    await t.step('the pointer moved over a graph (20 moves): the line on every graph, the other graphs\' tooltips open — not one graph drawn again for them', async () => {
        await t.E(COUNT);
        const p = await t.E(`graphPtAt(0, 0.3)`);
        for( let k = 0; k < 20; k++ ) { await t.page.mouse.move(p.x + k * 6, p.y); await t.wait(40); }
        await t.wait(300);
        const r = await t.E(`(()=>{ const I = el.instance, gs = I.graphsInDisplayOrder();
            return { draws: window.__draws.slice(1), line: gs.map(g => g.chart._hecCursorLine?.draw && !!g.chart._hecOverlay ? 1 : 0).join(''),
                     tips: gs.slice(1).map(g => ( g.chart.tooltip?._active?.length ?? 0 ) > 0 ? 1 : 0).join('') }; })()`);
        return r.draws.every(n => n === 0) && /^1+$/.test(r.line) && /^1+$/.test(r.tips) ? true : JSON.stringify(r);
    });
    await t.step('the card\'s options menu, Appearance ▸ Alignment ▸ Justified: every graph aligned — none built again, nothing worked out again', async () => {
        await t.page.mouse.move(2, 2); await t.wait(300);
        await t.E(COUNT);
        await chooseCard('appearance_alignment', 'Justified');
        const r = JSON.parse(await t.E(SAME));
        r.aligned = await t.E(`el.instance.graphsInDisplayOrder().every(g => g.entities.every(e => e.alignment === 'justified'))`);
        return r.same && r.redraws === 0 && r.aligned ? true : JSON.stringify(r);
    });
    done(await t.close());

    return { passed, failed };
};
