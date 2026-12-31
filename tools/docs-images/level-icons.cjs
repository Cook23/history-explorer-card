// The icons of the READMEs' options tables — where an option can be set —: one per
// set of levels they show (its levels in their order, the others empty) — images/levels/*.svg.
//   node tools/docs-images/level-icons.cjs
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', '..', 'images', 'levels'), SIZE = 20, GAP = 3;
// Each level: its color, its drawing in a 20 px box, in white
const L = (d, more = '') => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>${more}`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
const LEVELS = {
    // (the card: its frame, its header)
    C: ['#3b7dd8', L('M4.5 4.5h11v11h-11z M4.5 8h11')],
    // (entityOptions: settings)
    O: ['#8a5cc7', L('M4.5 6.5h11 M4.5 13.5h11', dot(12.5, 6.5, 2.3) + dot(7.5, 13.5, 2.3))],
    // (a group: two graphs linked)
    G: ['#16897f', L('M4.5 4h11v4.5h-11z M4.5 11.5h11V16h-11z M10 8.5v3')],
    // (an item: a graph)
    I: ['#c96a14', L('M4.5 4v11.5h11.5 M7.5 12l2.5-3.5 2.5 2 3-5')],
    // (an entity: one curve's point)
    E: ['#3c9147', L('M3.5 13c3 0 3.2-3 4.5-3 M12 10c1.3 0 1.5-3 4.5-3', '<circle cx="10" cy="10" r="2.3" fill="#fff"/>')],
};
const box = (k, x, on) => `<g transform="translate(${x})">` + ( on ? `<rect width="${SIZE}" height="${SIZE}" rx="4.5" fill="${LEVELS[k][0]}"/>${LEVELS[k][1]}`
    : `<rect x=".6" y=".6" width="${SIZE - 1.2}" height="${SIZE - 1.2}" rx="4" fill="none" stroke="#8b949e" stroke-opacity=".35" stroke-width="1.2"/>` ) + '</g>';
const svg = (w, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${SIZE}" viewBox="0 0 ${w} ${SIZE}">${inner}</svg>\n`;
const ALL = Object.keys(LEVELS), ROOT = path.join(DIR, '..', '..');
// (those the READMEs show — C-GI-.svg: a level it hasn't, '-')
const _shown = ['README.md', 'README_Full.md'].flatMap(f => [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/images\/levels\/([COGIE-]+)\.svg/g)].map(m => m[1]));
fs.mkdirSync(DIR, { recursive: true });
for( const s of new Set(_shown) )
    fs.writeFileSync(path.join(DIR, s + '.svg'), svg(5 * SIZE + 4 * GAP, ALL.map((k, i) => box(k, i * ( SIZE + GAP ), s[i] === k)).join('')));
