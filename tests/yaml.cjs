// YAML written and read back (src/history-yaml.js) on its own — no browser: what the export
// writes read as it was, the YAML a user writes for a card, what isn't read refused with its line;
// and the numbers as Home Assistant's user writes them (src/history-units.js)
const load = f => import(`../src/${f}.js`);

module.exports = async function()
{
    const { toYaml, fromYaml } = await load('history-yaml'), { numberLocale, localNumber } = await load('history-units');
    let passed = 0, failed = 0;
    const step = (name, fn) => {
        let res;
        try { res = fn(); } catch( ex ) { res = 'EXCEPTION ' + ex.message; }
        if( res === true ) passed++; else failed++;
        console.log((res === true ? '  ✓ ' : '  ✗ ') + name + (res === true ? '' : '  -> ' + res));
    };
    const J = JSON.stringify;
    const reads = (text, want) => { const v = fromYaml(text); return J(v) === J(want) ? true : `read ${J(v)}, want ${J(want)}`; };
    const all = l => l.find(r => r !== true) ?? true;
    const refused = (text, re) => { try { return `read: ${J(fromYaml(text))}`; } catch( e ) { return re.test(e.message) ? true : e.message; } };

    step('written then read: the same — nested lists and objects, texts YAML would read otherwise, numbers, booleans, null', () => {
        const v = { type: 'custom:history-explorer-card', graphs: [{ group: [{ type: 'line', entities: [{ entity: 'sensor.a', color: { '0': 'blue', '1.5': '#ff0000', default: 'grey' } }, 'sensor.b'] }], height: 120 }],
                    texts: ['true', 'no', '12', '1e3', '', ' a ', 'a: b', 'a #b', '#ff0000', "it's", 'say "x"', 'two\nlines', '- x', '~0', '*', 'null'], n: [0, -1.5, 1e21], b: [true, false], z: null, dash: [10, 4] };
        return reads(toYaml(v), v);
    });
    step('thresholds written in their own order (a Map): their numbers as keys, read back', () => reads(toYaml({ color: new Map([['entity', 'sensor.x'], [20, 'red'], [0, 'blue']]) }), { color: { 0: 'blue', 20: 'red', entity: 'sensor.x' } }));
    step('comments — on their line, after a value —, never a # in a color or a quoted text; blank lines, --- first', () =>
        reads('---\n# a card\ntype: line   # its type\n\ncolor: "#ff0000" # red\nplain: a#b\nq: \'x # y\'\n', { type: 'line', color: '#ff0000', plain: 'a#b', q: 'x # y' }));
    step('flow lists and maps on one line, nested, their commas in quotes kept', () =>
        reads('a: [10, 4]\nb: {0: blue, "1.5": red, d: [x, {y: 1}]}\nc: ["a, b", c]\ne: []\nf: {}\n', { a: [10, 4], b: { 0: 'blue', 1.5: 'red', d: ['x', { y: 1 }] }, c: ['a, b', 'c'], e: [], f: {} }));
    step('a list under its key, indented or not; an object opened on its dash or under it; a list in a list', () => all([
        reads('g:\n- entity: a\n  name: A\n- entity: b\n', { g: [{ entity: 'a', name: 'A' }, { entity: 'b' }] }),
        reads('g:\n  -\n    entity: a\n  - b\n', { g: [{ entity: 'a' }, 'b'] }),
        reads('- - 1\n  - 2\n- 3\n', [[1, 2], 3])]));
    step('quoted texts: \' doubled, " with its escapes; a quoted key', () => reads(`a: 'it''s'\nb: "x\\ny"\n"0.0": blue\n`, { a: "it's", b: 'x\ny', '0.0': 'blue' }));
    step('YAML\'s words, any case; a key without a value: null; an empty text: null', () => all([reads('a: Yes\nb: OFF\nc: ~\nd:\n', { a: true, b: false, c: null, d: null }), reads('', null), reads('# nothing\n', null)]));
    step('Windows line ends', () => reads('a: 1\r\nb:\r\n  - x\r\n', { a: 1, b: ['x'] }));
    step('not read, its line said: a text on several lines (|, >), an anchor, an alias, a tag, several documents, an indentation astray, a line without a key', () => all([
        refused('a: 1\nb: |\n  x\n', /^line 2:/), refused('b: >\n  x\n', /^line 1:/), refused('a: &x 1\n', /^line 1:/), refused('a: 1\nc: *x\n', /^line 2:/), refused('a: !secret x\n', /^line 1:/),
        refused('a: 1\n---\nb: 2\n', /^line 2:/), refused('a: 1\n    b: 2\n', /^line 2:/), refused('a: 1\nnothing\n', /^line 2:/)]));
    step('a quoted text left open, or something after it: refused, its line said', () => all([refused('a: 1\nb: "x\n', /^line 2:/), refused('a: "x" y\n', /^line 1:/), refused("a: 1\nb: 'x\n", /^line 2:/), refused('a: "x\\q"\n', /^line 1:/)]));
    step('a flow list or map left open on its line: refused, its line said', () => all([refused('a: 1\nb: [x,\n  y]\n', /^line 2:/), refused('b: {x: 1\n', /^line 1:/)]));

    step('a number in each of Home Assistant\'s number formats: 1,234.5 — 1.234,5 — 1 234,5 — 1\'234.5 — 1234.5; else its language\'s', () => {
        const n = number_format => localNumber(1234.5, numberLocale({ number_format, language: 'fr' }), 1).replace(/[\u202f\u00a0]/g, ' ').replace('’', "'");
        const r = [n('comma_decimal'), n('decimal_comma'), n('space_comma'), n('quote_decimal'), n('none'), n('language')];
        return J(r) === J(['1,234.5', '1.234,5', '1 234,5', "1'234.5", '1234.5', '1 234,5']) ? true : J(r);
    });

    return { passed, failed };
};
