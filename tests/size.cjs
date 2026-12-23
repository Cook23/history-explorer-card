// The built card's size against the last release's — set by the user: a size growing is a sign
// to look at, a warning (never a failure) past SIZE_WARN of it: is the growth justified (a new
// function), or patches piled on patches, particular cases instead of a general rule? The last
// release: the highest version tag of the repository (git), its history-explorer-card.js
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SIZE_WARN = 0.001;   // 0.1 %

module.exports = async function()
{
    const root = path.join(__dirname, '..');
    const now = fs.statSync(path.join(root, 'history-explorer-card.js')).size;
    let tag, then;
    try {
        tag = execSync('git tag --sort=-v:refname', { cwd: root }).toString().split('\n').find(t => /^v\d+\.\d+\.\d+$/.test(t));
        then = tag && execSync(`git show ${tag}:history-explorer-card.js`, { cwd: root, maxBuffer: 1 << 26 }).length;
    } catch( e ) {}
    if( !then ) { console.log('  ⚠ size: no release found to compare with (git tags not fetched?)'); return { passed: 0, failed: 0 }; }
    const d = now - then, pct = ( 100 * d / then ).toFixed(2);
    if( d > then * SIZE_WARN ) console.log(`  ⚠ size: ${now} bytes, ${d > 0 ? '+' : ''}${d} (${pct} %) since ${tag} (${then}) — past ${SIZE_WARN * 100} %: justified, or patches piled up?`);
    else console.log(`  ✓ size: ${now} bytes, ${d > 0 ? '+' : ''}${d} (${pct} %) since ${tag} (${then})`);
    return { passed: d > then * SIZE_WARN ? 0 : 1, failed: 0 };
};
