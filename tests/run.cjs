// Runs every interaction test suite against the built history-explorer-card.js (run
// `yarn build` first). usage: yarn test [lint|architecture|size|store|legend|yaml|mouse|touch|cards|features|panel|curvemenu|arrowline|scale|same|options|persistence|devices|documented|pen|colors|yaxes|yscale|graphmenu|attributes|copies|values|smart|minigraph|appearance|menus|indirect|cache|rare|speed ...]
const SUITES = ['lint', 'architecture', 'size', 'store', 'legend', 'yaml', 'mouse', 'touch', 'cards', 'features', 'panel', 'curvemenu', 'arrowline', 'scale', 'same', 'options', 'persistence', 'devices', 'documented', 'pen', 'colors', 'yaxes', 'yscale', 'formats', 'graphmenu', 'attributes', 'copies', 'values', 'realtime', 'points', 'smart', 'settings', 'modes', 'minigraph', 'appearance', 'menus', 'menuplace', 'indirect', 'cache', 'rare', 'speed'];

(async () => {
    const only = process.argv.slice(2);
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
