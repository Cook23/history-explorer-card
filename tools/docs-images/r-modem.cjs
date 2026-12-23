// Adding entities: "modem" typed in the entity field, the types of data matching, one open on
// its device, the device on its entities, one under the pointer
const { openDoc, union } = require('./doclib.cjs');
const { modem } = require('./scenes.cjs');
if( process.argv[2] && process.argv[2] !== 'adding-entities' ) process.exit(0);
(async () => {
    const d = await openDoc(modem.cfg, { states: modem.states, rows: modem.rows, devices: modem.devices, clock: modem.clock, width: 900, height: 900 });
    await d.wait(1000);
    await d.search('modem');
    await d.selLine('Signal strength'); await d.selLine('Modem'); await d.selLine('Signal strength (64 %)', false);
    await d.wait(3000);   // (its tooltip, over the lists, faded out)
    const boxes = await d.E(`[...el.querySelectorAll('[id^=es_0]')].filter(b=>b.offsetParent && getComputedStyle(b).position==='absolute').map(b=>{ const r=b.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height}; })`);
    console.log('adding-entities', await d.shot('adding-entities', union(await d.card(), ...boxes), 12), d.errors.join(' | '));
    await d.close();
})();
