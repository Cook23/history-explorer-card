// Every way a menu opens, against what opened it and its zone — set by the user: every menu and
// submenu placed one way (card-menus.js _placeMenu, _fitMenuHeight: down from its opener or up
// to it, in its cascade's zone; followAnchor keeping it there): a button under a sticky toolbar,
// a point pressed, a submenu, a menu placed again as it widens, a field's list — the page scrolled
const { openCard } = require('./lib.cjs');
module.exports = async function() {
  let passed = 0, failed = 0; const done = r => { passed += r.passed; failed += r.failed; };
  const H = 300;
  const cfg = (more = {}) => ({ type: 'custom:history-explorer-card', defaultTimeRange: '24', statistics: { enabled: false }, uiLayout: { sticky: 'top' },
    graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'bar', entities: [{ entity: 'sensor.energy' }] }, { type: 'line', entities: [{ entity: 'sensor.tank' }] },
             { type: 'line', entities: [{ entity: 'sensor.rain' }] }], ...more });
  const t = await openCard(cfg(), { height: H, scrollRoom: 800, mock: { series: true } });
  await t.wait(1500);
  const R = sel => t.E(`(()=>{ const e=el.querySelector('${sel}'); if(!e || e.style.display==='none') return null; const r=e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; })()`);
  const tbBottom = () => t.E(`Math.round(el.querySelector('[data-sticky]').getBoundingClientRect().bottom)`);
  const off = (m, o) => m && ( m[0] >= o[1] - 1 || m[1] <= o[0] + 1 );
  const shut = async () => { for( let i = 0; i < 4; i++ ) await t.page.keyboard.press('Escape'); await t.page.mouse.click(5, H - 5); await t.wait(400); };
  const barId = await t.E(`el.instance.graphs.find(g=>g.type==='bar').id`);
  // (the page scrolled until a box's top is at y)
  const scrollTo = async (sel, y) => { for( let k = 0; k < 120; k++ ) { const r = await R(sel); if( !r || r[0] <= y ) break; await t.E('window.scrollBy(0, 5)'); } await t.wait(300); };
  await t.step('a button under the stuck toolbar, little room below: its menu opens up, between the toolbar and the button — never on either', async () => {
    await scrollTo(`#bd-${barId}`, H - 130);
    await t.E(`el.instance.intervalMenuSetVisibility(${barId}, true)`); await t.wait(500);
    const b = await R(`#bd-${barId}`), m = await R('#eb_0'), tb = await tbBottom(); await shut();
    return m && off(m, b) && m[0] >= tb - 1 && m[1] <= H ? true : JSON.stringify({ b, m, tb });
  });
  await t.step('a button just under the stuck toolbar: its menu opens down — never on the toolbar nor on the button', async () => {
    await t.E('window.scrollTo(0, 0)'); await t.wait(200);
    for( let k = 0; k < 120; k++ ) { const b = await R(`#bd-${barId}`), tb = await tbBottom(); if( !b || b[0] <= tb + 20 ) break; await t.E('window.scrollBy(0, 5)'); }
    await t.wait(300);
    await t.E(`el.instance.intervalMenuSetVisibility(${barId}, true)`); await t.wait(500);
    const b = await R(`#bd-${barId}`), m = await R('#eb_0'), tb = await tbBottom(); await shut();
    return m && off(m, b) && m[0] >= tb - 1 && m[1] <= H ? true : JSON.stringify({ b, m, tb });
  });
  done(await t.close());
  // (a lower window: a menu pressed near the bottom, taller than the room under the stuck toolbar)
  const H3 = 220;
  const t3 = await openCard(cfg(), { height: H3, scrollRoom: 800, mock: { series: true } });
  await t3.wait(1500);
  const R3 = sel => t3.E(`(()=>{ const e=el.querySelector('${sel}'); if(!e || e.style.display==='none') return null; const r=e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; })()`);
  const tb3 = () => t3.E(`Math.round(el.querySelector('[data-sticky]').getBoundingClientRect().bottom)`);
  const shut3 = async () => { for( let i = 0; i < 4; i++ ) await t3.page.keyboard.press('Escape'); await t3.page.mouse.click(5, H3 - 5); await t3.wait(400); };
  await t3.E('window.scrollTo(0, 150)'); await t3.wait(400);
  await t3.step('a curve\'s menu pressed near the bottom: it opens up to the point pressed, never under the stuck toolbar; its Appearance submenu within that zone, never above its menu', async () => {
    const y = H3 - 30;
    await t3.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.showEntityCurveMenu(0, g.entities[0].entity, g, { from: 'label', clientX: 200, clientY: ${y} }); })()`); await t3.wait(400);
    const r = { m: await R3('#et_0'), tb: await tb3() };
    await t3.E(`el.querySelector('#et_0_appearance').click()`); await t3.wait(400);
    r.sub = await R3('#et_0_appearance_sub'); r.m2 = await R3('#et_0');
    await shut3();
    return r.m && r.m[1] <= y + 1 && r.m[0] >= r.tb - 1 && r.sub && r.sub[0] >= Math.max(r.tb, r.m2[0]) - 1 && r.sub[1] <= H3 ? true : JSON.stringify(r);
  });
  await t3.step('a graph\'s menu pressed near the bottom, then Add ▸ (the menu widened, placed again): still up to the point pressed, never under the stuck toolbar', async () => {
    const y = H3 - 30;
    await t3.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.showGraphMenu(0, g, 150, ${y}); })()`); await t3.wait(400);
    const r = { m: await R3('#et_0'), tb: await tb3() };
    await t3.E(`el.querySelector('#et_0_add')?.click()`); await t3.wait(500);
    r.m2 = await R3('#et_0');
    await shut3();
    return r.m && r.m2 && r.m[1] <= y + 1 && r.m2[1] <= y + 1 && r.m[0] >= r.tb - 1 && r.m2[0] >= r.tb - 1 ? true : JSON.stringify(r);
  });
  done(await t3.close());
  // (a low window: the options menu opens up, over the toolbar's row of the date and the magnifiers)
  // (a narrow card: the toolbar in two rows — the date and the magnifiers over the field and ▾)
  const t4 = await openCard(cfg({ uiLayout: {} }), { height: 280, mock: { series: true }, init: `document.addEventListener("DOMContentLoaded",()=>{ document.body.style.width='560px'; document.body.style.paddingTop='190px'; });` });
  await t4.wait(1500);
  await t4.step('a narrow card, its options menu opened up over the toolbar\'s first row: over everything there — no magnifier, no button drawn on it', async () => {
    await t4.E(`el.querySelector('#bo_0').click()`); await t4.wait(500);
    const r = await t4.E(`(()=>{ const root = el.shadowRoot ?? document, m = el.querySelector('#eo_0'), mr = m.getBoundingClientRect(), out = [];
        for( const c of el.querySelectorAll('#tb_0 button, #tb_0 svg') ) {
            const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
            if( !r.width || x < mr.left + 2 || x > mr.right - 2 || y < mr.top + 2 || y > mr.bottom - 2 ) continue;
            const top = root.elementFromPoint(x, y);
            if( !top?.closest?.('[data-card-menu]') ) out.push((c.id || c.tagName) + ' over the menu');
        }
        return { shown: m.style.display, menu: [Math.round(mr.top), Math.round(mr.bottom)], out }; })()`);
    await t4.page.keyboard.press('Escape'); await t4.wait(300);
    return r.shown !== 'none' && !r.out.length ? true : JSON.stringify(r);
  });
  done(await t4.close());
  // (the display changed with a menu open — a tablet turned, a window resized, its height alone:
  // every menu open placed again, as it opened)
  const t5 = await openCard(cfg({ uiLayout: {} }), { height: 900, mock: { series: true } });
  await t5.wait(1500);
  const box5 = sel => t5.E(`(()=>{ const e=el.querySelector('${sel}'); if(!e || e.style.display==='none') return null; const r=e.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), scrolls: e.scrollHeight > e.clientHeight + 1 }; })()`);
  const view5 = async (w, h) => { await t5.E(`document.body.style.width='${w}px'`); await t5.page.setViewportSize({ width: w, height: h }); await t5.wait(600); };
  await t5.step('the entity selector\'s list at its first opening, room enough: as high as all its lines and its blocks\' titles — nothing to scroll —; opened with a text in its field, then the text erased: the same', async () => {
    const whole = () => t5.E(`(()=>{ const e=el.querySelector('#es_0'); return { h: e.clientHeight, all: e.scrollHeight, titles: [...e.children].filter(a=>a.dataset.title!==undefined).length, half: innerHeight / 2 }; })()`);
    await t5.page.click('#b7_0'); await t5.wait(400);
    const first = await whole();
    await t5.E(`(()=>{ const I=el.instance; I.closeSelector(0); document.activeElement?.blur(); const i=el.querySelector('#b7_0'); i.value='pow'; })()`); await t5.wait(200);
    await t5.page.click('#b7_0'); await t5.wait(300); const kept = await whole();
    await t5.page.fill('#b7_0', ''); await t5.wait(300);
    const again = await whole();
    await t5.page.keyboard.press('Escape'); await t5.wait(300);
    const ok = w => w.titles > 0 && ( w.all <= w.h + 1 || w.h >= w.half - 4 );
    return ok(first) && kept.all < first.all && ok(again) && again.h === first.h ? true : JSON.stringify({ first, kept, again });
  });
  await t5.step('the range menu open, the window lowered (its height alone): shorter, inside it, scrolling; raised again: as high as before', async () => {
    await t5.E(`el.querySelector('#by_0').click()`); await t5.wait(500);
    const tall = await box5('#ey_0');
    await view5(1000, 260); const low = await box5('#ey_0');
    await view5(1000, 900); const back = await box5('#ey_0');
    await t5.page.keyboard.press('Escape'); await t5.wait(300);
    return tall && low && low.bottom <= 260 && low.bottom - low.top < tall.bottom - tall.top && low.scrolls && back && back.bottom - back.top === tall.bottom - tall.top
      ? true : JSON.stringify({ tall, low, back });
  });
  await t5.step('the entity selector\'s list open, the window narrowed (a tablet turned): as wide as its field again, inside the window', async () => {
    await t5.page.click('#b7_0'); await t5.wait(500);
    await view5(560, 700);
    const f = await t5.E(`(()=>{ const r=el.querySelector('#b7_0').getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; })()`), l = await box5('#es_0');
    await t5.page.keyboard.press('Escape'); await t5.wait(300); await view5(1000, 900);
    return l && Math.abs(l.left - f.left) <= 1 && Math.abs(l.right - f.right) <= 1 && l.right <= 560 ? true : JSON.stringify({ f, l });
  });
  await t5.step('a curve\'s menu and its Appearance submenu open, the window narrowed and lowered: each inside it, the submenu never above its menu', async () => {
    await t5.E(`(()=>{ const I=el.instance, g=I.graphsInDisplayOrder()[0]; I.showEntityCurveMenu(0, g.entities[0].entity, g, { from: 'label', clientX: 300, clientY: 200 }); })()`); await t5.wait(300);
    await t5.E(`el.querySelector('#et_0_appearance').click()`); await t5.wait(400);
    await view5(500, 300);
    const m = await box5('#et_0'), sub = await box5('#et_0_appearance_sub');
    await t5.page.keyboard.press('Escape'); await t5.page.keyboard.press('Escape'); await t5.wait(300); await view5(1000, 900);
    return m && sub && m.right <= 500 && sub.right <= 500 && m.bottom <= 300 && sub.bottom <= 300 && sub.top >= m.top ? true : JSON.stringify({ m, sub });
  });
  done(await t5.close());
  // (the card in a dialog that scrolls — Home Assistant's more info, a popup: the dialog's box
  // the zone of its menus)
  const D = { top: 60, height: 260 };
  const t6 = await openCard(cfg({ uiLayout: {} }), { height: 700, mock: { series: true },
      init: `document.addEventListener("DOMContentLoaded",()=>{ const d=document.createElement('div'); d.id='dlg'; d.style.cssText='position:fixed;left:0;top:${D.top}px;width:1000px;height:${D.height}px;overflow:auto;background:#fff'; const h=document.getElementById('host'); h.parentNode.insertBefore(d,h); d.appendChild(h); });` });
  await t6.wait(1500);
  await t6.step('the card in a dialog that scrolls: the range menu within the dialog\'s box — shorter, scrolling —, never past its bottom', async () => {
    await t6.E(`el.querySelector('#by_0').click()`); await t6.wait(500);
    const m = await t6.E(`(()=>{ const e=el.querySelector('#ey_0'), r=e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), shown: e.style.display, scrolls: e.scrollHeight > e.clientHeight + 1, clip: e.style.clipPath }; })()`);
    await t6.page.keyboard.press('Escape'); await t6.wait(300);
    return m.shown !== 'none' && m.bottom <= D.top + D.height && m.top >= D.top && m.scrolls && !m.clip ? true : JSON.stringify(m);
  });
  done(await t6.close());
  // (the selector at the bottom: its list opens up over its field — never on it)
  const t2 = await openCard({ ...cfg({ uiLayout: { selector: 'bottom' } }) }, { height: H, mock: { series: true } });
  await t2.wait(1500);
  await t2.step('the entity selector at the bottom: its list opens up, never on its field', async () => {
    const f = await t2.E(`(()=>{ const r=el.querySelector('#b7_1').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; })()`);
    await t2.page.click('#b7_1'); await t2.wait(500);
    const m = await t2.E(`(()=>{ const r=el.querySelector('#es_1').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), el.querySelector('#es_1').style.display]; })()`);
    return m[2] !== 'none' && ( m[1] <= f[0] + 1 || m[0] >= f[1] - 1 ) ? true : JSON.stringify({ f, m });
  });
  done(await t2.close());
  return { passed, failed };
};
