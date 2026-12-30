// Runs every interaction test suite against the built history-explorer-card.js (run
// `yarn build` first). usage: yarn test [lint|architecture|size|store|legend|yaml|mouse|touch|cards|features|panel|curvemenu|arrowline|scale|same|options|persistence|devices|documented|pen|colors|yaxes|yscale|graphmenu|attributes|copies|values|smart|minigraph|appearance|menus|indirect|cache|rare|sweep|missing|asleep|timezone|speed ...] [at=2026-10-25T00:30:00Z]
// at: the suites run as if it were then — what they draw follows the time of day —: their pages (lib.cjs),
// and their own code's Date; the browser's driver keeps the real one (it counts the pages' time from it)
const at = process.argv.find(a => a.startsWith('at='))?.slice(3);
if( at ) {
    process.env.HEC_AT = at;
    const _shift = Date.parse(at) - Date.now(), Module = require('module'), _compile = Module.prototype._compile;
    globalThis.__testsDate = class extends Date { constructor(...a) { if( a.length ) super(...a); else super(Date.now() + _shift); } static now() { return Date.now() + _shift; } };
    Module.prototype._compile = function(code, file) { return _compile.call(this, require('path').dirname(file) === __dirname ? 'const Date = globalThis.__testsDate;' + code : code, file); };
}
const SUITES = ['lint', 'architecture', 'size', 'store', 'legend', 'yaml', 'mouse', 'touch', 'cards', 'features', 'panel', 'curvemenu', 'arrowline', 'scale', 'same', 'options', 'persistence', 'devices', 'documented', 'pen', 'colors', 'yaxes', 'yscale', 'formats', 'graphmenu', 'attributes', 'copies', 'values', 'realtime', 'live', 'missing', 'asleep', 'timezone', 'points', 'smart', 'settings', 'modes', 'minigraph', 'appearance', 'menus', 'menuplace', 'indirect', 'cache', 'rare', 'sweep', 'speed'];

(async () => {
    const only = process.argv.slice(2).filter(a => !a.startsWith('at='));
    let passed = 0, failed = 0;
    for( const name of SUITES ) {
        if( only.length && !only.includes(name) ) continue;
        console.log(name);
        const r = await require(`./${name}.cjs`)();
        passed += r.passed; failed += r.failed;
    }
    console.log(`\n${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
