// The display types of an entity being added (an Add menu's display submenu): their order, the
// one pre-selected, and the keyboard
const { openCard } = require('./lib.cjs');

const card = (extra) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [], ...extra });
// Its lines by index (addKey, written et_0_<index> here): the curve menu's order
const ORDER = 'et_0_0,et_0_1,et_0_2,et_0_3,et_0_4,et_0_5,et_0_6';

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };

    let t = await openCard(card(), { height: 1100 });
    const lines = `[...(addBox()?.querySelectorAll('a') ?? [])].filter(a=>/_(\\d|default)$/.test(a.id))`;
    const visible = () => t.E(`${lines}.filter(a=>getComputedStyle(a).display!=='none').map(a=>'et_0_'+addKey(a)).join(',')`);
    const bold = () => t.E(`${lines}.filter(a=>a.style.display!=='none' && a.style.fontWeight==='bold').map(a=>'et_0_'+addKey(a)).join(',')`);
    const highlighted = () => t.E(`${lines}.filter(a=>a.style.background).map(a=>'et_0_'+addKey(a)).join(',')`);
    const entry = id => t.E(`(()=>{ const e=el.instance.store.list.find(e=>typeof e==='object'&&e.entity==='${id}'); return e?{type:e.type,lineMode:e.lineMode??null}:null; })()`);
    // Selects entity id in the entity selector, which opens its display submenu
    const select = async (id) => {
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type(id); await t.wait(400);
        await t.pickEntity(0, id); await t.wait(500);
    };
    // (Escape closes the submenu, then the menu)
    const close = async () => { await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1090); await t.wait(300); };

    await t.step('the menu lists smart, curves, straight, stepped, bar, arrowline, timeline', async () => {
        await select('sensor.power'); const v = await visible(); await close();
        return v === ORDER ? true : v;
    });
    await t.step('an entity being added: its display types in a submenu over its line, in the cascade — their title, the entity, framed blue, a band just over the cascade\'s first submenu, as wide, as high as a section\'s title; its line marked ⊕ and ▸, in bold while it\'s open; no curve menu', async () => {
        await select('sensor.power');
        const band = await t.E(`(()=>{ const a=addBand()?.getBoundingClientRect(), f=el.querySelector('#es_0_series').getBoundingClientRect(); return a ? Math.abs(a.left-f.left)<1 && Math.abs(a.right-f.right)<1 && Math.abs(a.bottom-f.top)<1 : false; })()`);
        const r = await t.E(`(()=>{ const b=addBox(), ti=addBand(), l=el.querySelector('#es_0_series_more a[data-entity="sensor.power"]');
            return { title: ti?.textContent, frame: ti?.style.outline, high: Math.round(ti?.offsetHeight) === Math.round(el.querySelector("#es_0 [data-title]")?.offsetHeight), line: l?.textContent, lead: !!l?.querySelector('svg'), bold: l?.style.fontWeight, curveMenu: el.querySelector('#et_0').style.display }; })()`);
        await close();
        return band && r.high && r.title === 'sensor.power' && /2px solid/.test(r.frame) && /primary-color/.test(r.frame) && / ▸$/.test(r.line) && r.lead && r.bold === 'bold' && r.curveMenu === 'none' ? true : JSON.stringify(r);
    });
    const PRESELECT = [
        ['sensor.power', 'et_0_0', 'a measurement: a line, smart'],
        ['sensor.tank', 'et_0_0', 'a volume being measured (a tank): a line, smart'],
        ['sensor.wind', 'et_0_5', 'an angle (°): arrowline'],
        ['sensor.energy', 'et_0_4', 'energy that adds up (total_increasing): bar'],
        ['sensor.net_energy', 'et_0_4', 'energy as a total (device class energy): bar'],
        ['sensor.gas', 'et_0_4', 'a gas volume that adds up (m³): bar'],
        ['binary_sensor.a', 'et_0_6', 'a state: timeline'],
    ];
    for( const [id, want, what] of PRESELECT ) {
        await t.step(`pre-selected for ${what}`, async () => {
            await select(id); const b = await bold(); await close();
            return b === want ? true : `bold ${b || '(none)'}`;
        });
    }
    await t.step('Enter right away adds it as pre-selected (a smart line)', async () => {
        await select('sensor.power'); await t.page.keyboard.press('Enter'); await t.wait(1200);
        const e = await entry('sensor.power');
        return e && e.type === 'line' && e.lineMode === 'smart' ? true : JSON.stringify(e);
    });
    await t.step('the first arrow highlights the pre-selected type, the next one moves on', async () => {
        await select('sensor.wind');
        await t.page.keyboard.press('ArrowDown'); const h1 = await highlighted();
        await t.page.keyboard.press('ArrowDown'); const h2 = await highlighted();
        await t.page.keyboard.press('Enter'); await t.wait(1200);
        const e = await entry('sensor.wind');
        return h1 === 'et_0_5' && h2 === 'et_0_6' && e?.type === 'timeline' ? true : JSON.stringify({ h1, h2, e });
    });
    await t.step('a pattern: "Default" gives each entity its own type', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type('sensor.energy*'); await t.wait(400);
        await t.page.keyboard.press('ArrowDown'); await t.page.keyboard.press('Enter'); await t.wait(500);
        const b = await bold(); await t.page.keyboard.press('Enter'); await t.wait(1200);
        const e = [await entry('sensor.energy'), await entry('sensor.energy2')];
        return b === 'et_0_default' && e.every(x => x?.type === 'bar') ? true : JSON.stringify({ b, e });
    });
    done(await t.close());

    t = await openCard(card({ entityOptions: { 'sensor.power': { lineMode: 'lines' }, 'sensor.wind': { circular: false } } }), { height: 1100 });
    await t.step('entityOptions win: lineMode lines pre-selects straight', async () => {
        await t.page.click('#b7_0'); await t.page.keyboard.type('sensor.power'); await t.wait(400);
        await t.pickEntity(0, 'sensor.power'); await t.wait(500);
        const b = await bold();
        return b === 'et_0_2' ? true : b;
    });
    await t.step('entityOptions win: circular false makes an angle a smart line', async () => {
        await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, 1090); await t.wait(300);
        await t.page.click('#b7_0'); await t.page.keyboard.press('Control+A'); await t.page.keyboard.type('sensor.wind'); await t.wait(400);
        await t.pickEntity(0, 'sensor.wind'); await t.wait(500);
        const b = await bold();
        return b === 'et_0_0' ? true : b;
    });
    done(await t.close());

    return { passed, failed };
};
