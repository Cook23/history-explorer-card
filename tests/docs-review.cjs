// The documentation's review before a merge — an alert, never a pass or a fail: every line
// of CHANGELOG.md, README.md and README_Full.md added or changed since the last release (its
// tag), listed with the question to answer for each one, the most loaded first. The signals
// only order the list: none of them decides — the question does, read line by line (see
// CLAUDE.md, "A README is not a changelog"). Their limits are fixed here, never taken from
// the document itself: the lines before have drifted too.
// usage: node tests/docs-review.cjs [tag]   (default: the last v* tag)
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DOCS = ['CHANGELOG.md', 'README.md', 'README_Full.md'];
const QUESTION = 'Can I say the same thing, with the same meaning, without useless details?';
const LIMITS = { length: 250, asides: 3, codeNames: 1, sharedWords: 0.5 };
const HISTORY_WORDS = /\b(before|no longer|now|was|were|since)\b/gi;
const ASIDE_MARKS = /—|;|\(/g;
const SHINGLE = 4;

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
const base = process.argv[2] || git('tag', '--list', 'v*', '--sort=-v:refname').split('\n')[0];
if( !base ) { console.error('docs-review: no release tag found — fetch the tags, or give one'); process.exit(1); }

// The lines added or changed since the release, with their line number now.
function addedLines(file) {
    const out = [];
    let n = 0;
    for( const l of git('diff', '-U0', base, '--', file).split('\n') ) {
        const h = l.match(/^@@ -\S+ \+(\d+)/);
        if( h ) { n = +h[1]; continue; }
        if( !l.startsWith('+') || l.startsWith('+++') ) continue;
        const text = l.slice(1);
        if( text.trim() && !/^\s*(#|\|[-: |]+\|$|```)/.test(text) ) out.push({ file, line: n, text });
        n++;
    }
    return out;
}

const words = s => s.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
const shingles = s => { const w = words(s), set = new Set(); for( let i = 0; i + SHINGLE <= w.length; i++ ) set.add(w.slice(i, i + SHINGLE).join(' ')); return set; };

const added = DOCS.flatMap(addedLines);
const readmeFull = fs.readFileSync(path.join(ROOT, 'README_Full.md'), 'utf8');

for( const a of added ) {
    const s = [];
    if( a.text.length > LIMITS.length ) s.push(`${a.text.length} characters`);
    const asides = (a.text.match(ASIDE_MARKS) ?? []).length;
    if( asides >= LIMITS.asides ) s.push(`${asides} asides`);
    const history = a.text.match(HISTORY_WORDS);
    if( history ) s.push(`what it was: ${[...new Set(history.map(w => w.toLowerCase()))].join(', ')}`);
    if( a.file === 'CHANGELOG.md' ) {
        // A name of the code: between backticks, never written in the user's documentation.
        const code = (a.text.match(/`[^`]+`/g) ?? []).filter(c => !readmeFull.includes(c));
        if( code.length > LIMITS.codeNames ) s.push(`${code.length} code names`);
    }
    // A copy of another document: most of its runs of words found there.
    const own = shingles(a.text);
    if( own.size ) for( const b of added ) {
        if( b.file === a.file ) continue;
        const other = shingles(b.text);
        const shared = [...own].filter(x => other.has(x)).length / own.size;
        if( shared >= LIMITS.sharedWords ) { s.push(`copied from ${b.file}:${b.line}`); break; }
    }
    a.signals = s;
}

added.sort((x, y) => y.signals.length - x.signals.length || y.text.length - x.text.length);
console.log(`Documentation added or changed since ${base}: ${added.length} lines.`);
console.log(`For each one: ${QUESTION}\n`);
for( const a of added )
    console.log(`${a.file}:${a.line}${a.signals.length ? `  [${a.signals.join('; ')}]` : ''}\n  ${a.text.trim()}\n`);
