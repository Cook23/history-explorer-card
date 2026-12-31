// The architecture (ARCHITECTURE.md), checked on the sources: each part keeps to its own job
// and reaches another one only through its contract. A rule broken fails here, before any
// review. An exception is written below with its reason — it shows in the diff, for the
// author to agree with — and one no longer needed fails too.
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const CARD = fs.readdirSync(path.join(ROOT, 'src')).filter(f => f.endsWith('.js')).map(f => 'src/' + f);
const CONTRACT = read('deps/Chart Custom.js.md');
const documented = name => new RegExp('\\b' + name + '\\b').test(CONTRACT);

// A source without its comments (blanked, the lines kept: the line numbers stay right)
function code(file)
{
    const src = read(file), out = src.split('');
    acorn.parse(src, { ecmaVersion: 'latest', sourceType: file.startsWith('src/') || /^import\s/m.test(src) ? 'module' : 'script',
        onComment: (block, text, start, end) => { for( let i = start; i < end; i++ ) if( out[i] !== '\n' ) out[i] = ' '; } });
    return out.join('');
}

// The options' fixed defaults (history-options.js OPTION_DEFAULTS): their names
const DEFAULTED = [...code('src/history-options.js').match(/export const OPTION_DEFAULTS = \{([\s\S]*?)\n\};/)[1].matchAll(/\b(\w+)\s*:/g)].map(m => m[1]);
// What a function of a source sets on its object, by name (P.x = — this.pconfig.x =)
const setIn = (s, from, to, re) => { const b = s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from))); return new Set([...b.matchAll(re)].map(m => m[1])); };

// The lists of names written in a source (arrays of strings, at least two): { index, key, names }
const stringLists = (s, file) => {
    const out = [];
    walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
        // (an array of strings — with lists spread in it too: its own names counted)
        if( n.type !== 'ArrayExpression' || n.elements.length < 2 ) return;
        if( !n.elements.every(e => ( e?.type === 'Literal' && typeof e.value === 'string' ) || e?.type === 'SpreadElement') ) return;
        const names = n.elements.filter(e => e.type === 'Literal').map(e => e.value);
        if( names.length < 2 ) return;
        out.push({ index: n.start, key: JSON.stringify(names), names });
    });
    return out;
};
// The lists of names written in a source, whatever their shape — an array of strings, an
// object's keys (a table of constants by name), the first strings of an array of pairs (a menu's values) —,
// at least three names: { index, key: the names in order, as a set (same names, same list) }
const nameLists = s => {
    const out = [], _push = (index, names) => { if( names.length >= 3 ) out.push({ index, key: JSON.stringify([...new Set(names)].sort()) }); };
    // (a row of a table — an object in a list, a property's, a call's argument: a record, its
    // keys the table's columns — is no list of names of its own)
    const _rows = new Set();
    walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
        if( n.type === 'ArrayExpression' ) n.elements.forEach(e => e?.type === 'ObjectExpression' && _rows.add(e.start));
        if( n.type === 'Property' && n.value.type === 'ObjectExpression' ) _rows.add(n.value.start);
        if( /CallExpression|NewExpression/.test(n.type) ) n.arguments.forEach(e => e.type === 'ObjectExpression' && _rows.add(e.start));
    });
    walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
        if( n.type === 'ArrayExpression' && n.elements.length && n.elements.every(e => e?.type === 'Literal' && typeof e.value === 'string') )
            _push(n.start, n.elements.map(e => e.value));
        else if( n.type === 'ArrayExpression' && n.elements.length && n.elements.every(e => e?.type === 'ArrayExpression' && e.elements[0]?.type === 'Literal' && typeof e.elements[0].value === 'string') )
            _push(n.start, n.elements.map(e => e.elements[0].value));
        // (a table by name: its values constants — a literal, a list of them —, never a record of variables)
        else if( n.type === 'ObjectExpression' && !_rows.has(n.start) && n.properties.length && n.properties.every(p => p.type === 'Property' && !p.computed && ( p.key.type === 'Identifier' || typeof p.key.value === 'string' )
                 && ( p.value.type === 'Literal' || ( p.value.type === 'Identifier' && p.value.name === 'undefined' ) || ( p.value.type === 'ArrayExpression' && p.value.elements.every(e => e?.type === 'Literal') ) )) )
            _push(n.start, n.properties.map(p => p.key.name ?? p.key.value));
    });
    return out;
};
// Every list of names of the card's sources, by its names: where it's written
const LISTS = (() => {
    const m = new Map();
    for( const f of CARD ) for( const l of nameLists(code(f)) ) m.set(l.key, [...( m.get(l.key) ?? [] ), f]);
    return m;
})();
// The options' names (history-options.js: its lists of option names, OPTION_DEFAULTS)
const OPTION_NAMES = new Set([...DEFAULTED,
    ...[...code('src/history-options.js').matchAll(/const (?:\w*_KEYS|_GRAPH_OPTIONS) = \[([^\]]*)\]/g)].flatMap(m => [...m[1].matchAll(/'(\w+)'/g)].map(x => x[1]))]);

// Stock Chart.js API the card may use on a chart or on Chart (chartjs.org, 2.7)
const STOCK = new Set(['data', 'options', 'config', 'update', 'resize', 'destroy', 'helpers', 'defaults']);

// The card's parts (HistoryCardState's methods, spread over files by role): which file
// defines each method, and what each method writes on the state — this.x, or this.state.x,
// this.pconfig.x, this.ui.x, this.i18n.x
const PART_FILES = CARD.filter(f => /^src\/(card-[^/]*|history-explorer-card)\.js$/.test(f));
function walk(n, f) { if( !n || typeof n !== 'object' ) return; if( Array.isArray(n) ) return n.forEach(x => walk(x, f)); if( typeof n.type === 'string' ) f(n); for( const k in n ) if( n[k] && typeof n[k] === 'object' ) walk(n[k], f); }
const PARTS = (() => {
    const methods = new Map(), writes = [];
    for( const file of PART_FILES ) {
        const src = read(file);
        const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
        walk(ast, n => {
            if( n.type !== 'ClassDeclaration' ) return;
            // (the card element itself — HistoryExplorerCard — isn't a part of the state)
            if( n.id?.name === 'HistoryExplorerCard' ) return;
            for( const m of n.body.body ) {
                if( m.type !== 'MethodDefinition' || !m.key.name ) continue;
                if( m.key.name !== 'constructor' ) methods.set(m.key.name, file);
                // (the state's constructor gives every field its first value: not a writer)
                if( m.key.name === 'constructor' ) continue;
                walk(m.value.body, x => {
                    if( x.type !== 'AssignmentExpression' && x.type !== 'UpdateExpression' ) return;
                    let t = x.left || x.argument; const chain = [];
                    while( t && t.type === 'MemberExpression' ) { chain.unshift(t.computed ? '[]' : t.property.name); t = t.object; }
                    if( t?.type !== 'ThisExpression' || !chain.length ) return;
                    const field = ['state', 'pconfig', 'ui', 'i18n'].includes(chain[0]) && chain[1] ? chain.slice(0, 2).join('.') : chain[0];
                    writes.push({ field, file, method: m.key.name, line: x.loc.start.line });
                });
            }
        });
    }
    return { methods, writes };
})();

// What the card's sources and the chart library name, each name counted; what Home Assistant and the browser call
// on a card, by its name
const NAMED = (() => { const m = new Map(); for( const f of [...CARD, 'deps/Chart.js', 'deps/chart-hec.js', 'deps/timeline.js'] ) for( const [x] of code(f).matchAll(/\w+/g) ) m.set(x, ( m.get(x) ?? 0 ) + 1); return m; })();
const CALLED_FROM_OUTSIDE = ['getCardSize', 'getStubConfig', 'connectedCallback', 'disconnectedCallback'];

const RULES = [
    { id: 'method-never-called', why: "a method the card never calls (one only the tests call: they call what it calls)",
      files: CARD, check: s => { const out = []; walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
          if( n.type === 'MethodDefinition' && NAMED.get(n.key.name) === 1 && !CALLED_FROM_OUTSIDE.includes(n.key.name) ) out.push({ index: n.start, text: n.key.name }); }); return out; } },
    // (a WebGL context of its own, never a chart's: only to read the device's graphics — the
    // performance test's report, card-tests.js)
    { id: 'chart-internals', why: 'the card never reads or sets what Chart.js keeps for itself (its layout, its meta, what it drew, anything _hec)',
      files: CARD, re: /getDatasetMeta|chartArea|legendHitBoxes|\.scales\[|\b_hec|\._view\b|chart\??\.ctx\b|measureText|getContext\((?!'webgl'\))/g },
    { id: 'chart-contract', why: "the card uses only Chart.js's stock API and what deps/Chart Custom.js.md documents",
      files: CARD, check: src => {
          const out = [];
          // (a chart's member, an option set on a chart already made, Chart's and Chart.hecUi's
          // members, any hec… name)
          for( const m of src.matchAll(/\.chart\??\.([A-Za-z_]\w*)(?:\??\.([A-Za-z_]\w*))?/g) ) {
              const ok = m[1] === 'options' && m[2] ? STOCK_OPTIONS.has(m[2]) || documented(m[2]) : STOCK.has(m[1]) || documented(m[1]);
              if( !ok ) out.push({ index: m.index, text: m[0] });
          }
          for( const m of src.matchAll(/\bChart\.(?:hecUi\.)?([A-Za-z_]\w*)/g) )
              if( !STOCK.has(m[1]) && !documented(m[1]) ) out.push({ index: m.index, text: m[0] });
          for( const m of src.matchAll(/\bhec[A-Z]\w*/g) )
              if( !documented(m[0]) ) out.push({ index: m.index, text: m[0] });
          return out;
      } },
    // (the boundary with Chart.js: the card gives parameters, Chart.js draws — neither writes in
    // what is the other's)
    { id: 'chart-callbacks', why: "the card never steps into Chart.js' layout (a scale's or a chart's before… / after… callbacks): it gives its parameters, Chart.js lays out and draws with them",
      files: CARD, re: /\b(?:before|after)(?:Update|SetDimensions|DataLimits|BuildTicks|TickToLabelConversion|CalculateTickRotation|Fit|Layout|Draw|DatasetsDraw|Render)\s*:/g },
    { id: 'chart-state', why: "the card never writes what a chart or a scale of Chart.js holds (its min, its width, its ticks…): only its parameters, the options",
      files: CARD, re: /\b(?:me|scale|scaleInstance|sc|chart)\??\.(?!options\b|data\b)\w+(?:\.\w+)*\s*(?:[-+*\/]?=)(?!=)/g },
    { id: 'chart-redraw', why: "the card has a chart drawn again only through redrawChart (card-charts.js): its parameters given first — a Y axis' values (ticks.dataMin / dataMax) —, never a drawing with stale ones",
      files: CARD, re: /\.chart\??\.update\(/g },
    { id: 'gesture-answers', why: "during a gesture of Chart.js, the card writes only the answers the contract asks of it (dropAllowed, insertionPlace, handleButtons — deps/Chart Custom.js.md §0): how the gesture looks (its tooltip…) is Chart.js'",
      files: ['src/card-gestures.js'], check: s => [...s.matchAll(/chart\??\.options\.(\w+)(?:\.\w+)*\s*=(?!=)/g)]
          .filter(m => !GESTURE_ANSWERS.includes(m[1])).map(m => ({ index: m.index, text: m[0] })) },
    { id: 'chart-own-parameters', why: "Chart.js never writes its parameters (options): what it changes itself — the Y lock's range, a gesture's — is its own state",
      files: ['deps/chart-hec.js'], re: /\b(?:options|opts|_t|tickOpts)\.\w+(?:\.\w+)*\s*=(?!=)/g },
    // (one rule for every mean, the card's and Chart.js' — an arrowline's arrows: deps/timeline.js —, one way
    // to keep what was worked out — entryOf; both data only: pure-data below. Another file: the user's agreement)
    { id: 'chart-imports', why: "Chart.js imports nothing of the card but its rules of means (src/history-stats.js) and its tools for lists and maps (src/history-arrays.js): data only — no DOM, no Chart",
      files: ['deps/chart-hec.js', 'deps/timeline.js'], check: s => [...s.matchAll(/^\s*import\b[^;]*?from\s*["']([^"']+)["']/gm)]
          .filter(m => !['../src/history-stats.js', '../src/history-arrays.js'].includes(m[1])).map(m => ({ index: m.index, text: m[0] })) },
    { id: 'no-business-in-chart', why: "Chart.js never knows what an entity, Home Assistant, the store or the card's texts are",
      files: ['deps/chart-hec.js', 'deps/timeline.js'], re: /\b(entity|entities|entity_id|hass|pconfig|store|i18n|statistics?)\b/gi },
    { id: 'no-spread-push', why: "an array is never spread into a call — push, unshift, splice, Math.min, Math.max: a browser takes a limited number of arguments (some 100 000 in Chrome) — past it, 'Maximum call stack size exceeded'; one way, whatever the list's size: history-arrays.js appendAll, insertAll, minOf, maxOf",
      files: [...CARD, 'deps/chart-hec.js'], re: /\.(?:push|unshift)\(\s*\.\.\.|\.splice\([^()]*,\s*\.\.\.|Math\.(?:min|max)\([^()]*?\.\.\./g },
    { id: 'pure-data', why: 'these parts are data only: no DOM, no style, no event',
      files: ['src/history-arrays.js', 'src/history-entity-store.js', 'src/legend-names.js', 'src/history-units.js', 'src/history-options.js', 'src/history-series.js', 'src/history-stats.js', 'src/card-values.js', 'src/ha-requests.js', 'src/live-states.js'],
      re: /\bdocument\b|getComputedStyle|querySelector|addEventListener|\.style\b|innerHTML|getBoundingClientRect|\bChart\b/g },
    { id: 'persistence', why: 'what is kept between sessions is read and written by card-storage.js only',
      files: CARD.filter(f => f !== 'src/card-storage.js'), re: /localStorage|indexedDB|frontend\/(set|get)_user_data/g },
    { id: 'one-way-to-ask', why: "Home Assistant is asked only through askHa (ha-requests.js): an answer awaited a time at most, one thing at a time while it fails — never one awaited for good",
      files: CARD.filter(f => !['src/ha-requests.js', 'src/card-tests.js'].includes(f)), re: /\bcallWS\(|sendMessagePromise|\bcallApi\(/g },
    { id: 'stored-keys', why: "what is kept on this device is a user's choice (KEPT_KEYS: never let go) or what the card worked out to spare working it out again (DERIVED_KEYS: let go when the card's version changes — card-storage.js versionIsNew): every key a constant, in one of the two lists — never a key written where it's used",
      files: ['src/card-storage.js'],
      check: s => {
          const _listed = ['KEPT_KEYS', 'DERIVED_KEYS'].flatMap(n => ( new RegExp('const ' + n + '\\s*=\\s*\\[([^\\]]*)\\]').exec(s)?.[1] ?? '' ).split(',').map(x => x.trim()));
          return [...[...s.matchAll(/(\w+_KEY)\s*=\s*'history-explorer[^']*'/g)].filter(m => !_listed.includes(m[1])).map(m => ( { index: m.index, text: m[1] + ' in neither list' } )),
                  ...[...s.matchAll(/(?:setItem|getItem|removeItem|_readLocal|_writeLocal|_removeLocal)\(\s*'[^']*'/g)].map(m => ( { index: m.index, text: m[0] } ))];
      } },
    { id: 'store', why: 'the entity list changes only through the store',
      files: CARD.filter(f => f !== 'src/history-entity-store.js'), re: /pconfig\.entities\s*(=(?!=)|\.(push|splice|unshift|pop|shift|sort|reverse)\()/g },
    { id: 'graph-gestures', why: "a gesture on a graph is Chart.js's: the card listens only to its own toolbars, menus and dialogs",
      files: CARD.filter(f => !['src/card-toolbar.js', 'src/card-menus.js', 'src/card-selector.js', 'src/card-tests.js'].includes(f)),
      re: /addEventListener\(\s*(?!['"](click|change|keydown|focusin|focusout|input|selectionchange)['"])/g },
    { id: 'timers', why: "a timer the card keeps is started and stopped in one place, history-explorer-card.js (later, onFrame, whenFree, every, stopTimer): letGo stops them all — one kept in a field of its own is forgotten there",
      files: CARD.filter(f => !['src/history-explorer-card.js', 'src/card-tests.js'].includes(f)), re: /this\.\w+(\[\w+\])?\s*(\?\?|\|\|)?=(?!=)[^;\n]*\b(setTimeout|setInterval|requestAnimationFrame|requestIdleCallback)\(/g },
    { id: 'datasets', why: "a graph's datasets are made and changed by card-charts.js (card-datasets.js fills their data); the others ask it",
      files: CARD.filter(f => !['src/card-charts.js', 'src/card-datasets.js'].includes(f)), re: /chart\??\.data\??\.datasets/g },
    { id: 'menus', why: "a menu's elements are card-menus.js's (and the selector's own)",
      files: CARD.filter(f => !['src/card-menus.js', 'src/card-toolbar.js'].includes(f)), re: /(#|byId\(['"`])(et|eo|ets|eoo)_/g },
    { id: 'rendering', why: "how something is drawn is Chart.js's (or the card's own toolbars' and menus' layout)",
      files: CARD, re: /getComputedStyle/g },
    { id: 'part-contracts', why: "a part calls another part's public methods only — its contract; a method starting with _ is its own",
      files: PART_FILES, check: (src, file) => [...src.matchAll(/this\.(_\w+)\(/g)]
          .filter(m => PARTS.methods.has(m[1]) && PARTS.methods.get(m[1]) !== file).map(m => ({ index: m.index, text: m[1] + ' (' + PARTS.methods.get(m[1]) + ')' })) },
    { id: 'state-owner', why: "each field of the card's state is written by one part (its constructor gives every field its first value)",
      files: PART_FILES, check: (src, file) => {
          const owners = new Map();
          for( const w of PARTS.writes ) (owners.get(w.field) ?? owners.set(w.field, new Set()).get(w.field)).add(w.file);
          const lines = src.split('\n'), at = l => lines.slice(0, l - 1).join('\n').length + 1;
          return PARTS.writes.filter(w => w.file === file && owners.get(w.field).size > 1)
              .map(w => ({ index: at(w.line), text: w.field + ' (also ' + [...owners.get(w.field)].filter(f => f !== file).join(', ') + ')' }));
      } },
    { id: 'options-read', why: "the options are put in their one form where they're read (card-config.js, history-options.js's normalizeOptions): the rest of the card only knows that form",
      files: CARD.filter(f => !['src/card-config.js', 'src/history-options.js', 'src/history-default-colors.js'].includes(f)),
      re: /\bnormalize(Options|Color|LineMode|Interpolation|YAxis|Stats)\b|\bparseIntervalConfig\b/g },
    // (an option's default applied where it's read, never where it's used — ARCHITECTURE.md rule 8)
    { id: 'option-defaults', why: "an option's fixed default is applied where the options are read (card-config.js, from history-options.js OPTION_DEFAULTS): where it's used, the option is never given a value of its own nor compared with one its default stands for — every local fallback is reported: check it against the exact rule (CLAUDE.md: a business default written once, in the one place of its family; ARCHITECTURE.md rule 9 and its two exceptions) — a business default: moved there; a module's fallback the rule allows: listed in the exceptions below, with why it's right there",
      files: CARD.filter(f => !['src/card-config.js', 'src/history-options.js'].includes(f)),
      re: new RegExp('\\b(?:resolveOption|graphOption)\\([^()]*\\)\\s*(?:\\?\\?|[!=]==\\s*(?:true|false)\\b)'
          + '|\\.(?:' + DEFAULTED.join('|') + ')\\s*(?:\\?\\?\\s*(?:true|false|-?\\d|[\'"`])|[!=]==\\s*(?:true|false)\\b)'
          + '|\\bpconfig\\.\\w+\\s*\\?\\?\\s*(?:true|false|-?\\d|[\'"`])', 'g') },
    { id: 'defaults-in-family', why: "a parameter's default is written once, in the table of its family — the options' in history-options.js OPTION_DEFAULTS, the colors' in history-default-colors.js (uiColors: UI_COLOR_DEFAULTS), the gestures' in gesture-settings.js —, so it isn't found again where the parameter is read or used, card-config.js included; a computation's result and a module's fallback are not concerned (CLAUDE.md, ARCHITECTURE.md rule 9)",
      files: CARD.filter(f => !['src/history-options.js', 'src/history-default-colors.js', 'src/gesture-settings.js'].includes(f)),
      re: /\buiColors\??\.\w+\s*\?\?\s*(?:\(|['"`#])|\bpconfig\.\w+\s*\?\?\s*(?:true|false|-?\d|['"`{])/g },
    { id: 'option-defaults-once', why: "the card's constructor gives no option a value of its own: applyConfig (card-config.js) sets them, with their defaults",
      files: ['src/history-explorer-card.js'],
      check: (s, f) => {
          const _applied = setIn(code('src/card-config.js'), 'applyConfig(config', 'Object.assign(P, fixed)', /\bP\.(\w+)\s*=(?!=)/g);
          return [...s.matchAll(/this\.pconfig\.(\w+)\s*=(?!=)/g)].filter(m => _applied.has(m[1])).map(m => ({ index: m.index, text: m[0] }));
      } },
    { id: 'element-ids', why: "an element's id is the card's own name, never a piece of data (an entity_id isn't always a valid CSS identifier): data goes in dataset",
      files: CARD, re: /(?<!\bthis|\binstance)\.id\s*=(?!=)\s*(?!['"`])/g },
    { id: 'inputs', why: "the gestures, the menus, the selector and the toolbar ask card-operations.js for a change of what's shown: they never change the entity list or the graphs themselves",
      files: ['src/card-gestures.js', 'src/card-menus.js', 'src/card-selector.js', 'src/card-toolbar.js'],
      re: /this\.store\.(add|remove|reset|removeDynamic|backToYaml|withoutFields|moveToGroup|setGraphOrder|syncGroupOrder|moveBefore|regroup|setGraphKey|newGroupId|normalizeGroupIds|setNextGroupId)\(|this\.(addGraph|detachGraph|rebuildGraph|detachAndRebuildRemaining|removeGraphs|placeGraphs|buildGraphsFromStore|clearGraphs|writeLocalState|holdSaving|releaseSaving)\(/g },
    // (a list written once, by name — ARCHITECTURE.md rule 3)
    { id: 'lists-once', why: "a list of names is written once, as a named constant: never the same names written again — as an array, an object's keys or a menu's values",
      files: CARD, check: s => nameLists(s).filter(l => LISTS.get(l.key).length > 1).map(l => ({ index: l.index, text: l.key + ' (' + LISTS.get(l.key).length + '×)' })) },
    { id: 'hover-one-way', why: "a hover is read one way, everywhere (CLAUDE.md, Pointer events): through Chart.hecUi.hover — never a pointer's moves or entries — the signs of a hover — listened to by the card itself (its tests aside: they report what the browser sends)",
      files: CARD.filter(f => f !== 'src/card-tests.js'), re: /addEventListener\(\s*['"]pointer(?:move|over|enter)['"]|\[[^\]]*['"]pointer(?:move|over|enter)['"][^\]]*\]\s*\)\s*\w*\??\.?addEventListener/g },
    { id: 'levels-once', why: "an option's levels — the entity's, its graph's, entityOptions', the card's, its default — are read through one chain, card-config.js resolveOption: never written again",
      files: CARD.filter(f => f !== 'src/card-config.js'), re: /pconfig\.graphs\[[^\]]*\]\?\.\[?\w+\]?\s*\?\?[^;\n]*getEntityOptions/g },
    { id: 'config-warnings', why: "a warning about the configuration goes through history-options.js configWarning — one form, each said once (CLAUDE.md, the YAML is free): never a console.warn of its own",
      files: CARD.filter(f => f !== 'src/history-options.js' && f !== 'src/card-tests.js'), re: /console\.warn\(/g },
    { id: 'option-lists', why: "a list of options is written in history-options.js, named, with the others: the rest of the card uses it, never writes its own",
      files: CARD.filter(f => f !== 'src/history-options.js'),
      check: (s, f) => stringLists(s, f).filter(l => l.names.length >= 3 && l.names.every(n => OPTION_NAMES.has(n))).map(l => ({ index: l.index, text: l.key })) },
    // (a result kept, never reused once what it was worked out from changed — CLAUDE.md, the
    // user: "ne pas recalculer alors que justement ça a changé")
    { id: 'rows-revision', why: "every change of a track's rows in the cache gives it a new revision (tr.rev = ++_rowsRevision), on its line or the next: what's kept from them (knownRange) is worked out again then, and only then",
      files: ['src/card-history.js'],
      check: s => { const L = s.split('\n'); return [...s.matchAll(/\b\w+\.rows\s*=(?!=)|\.rows\.(?:splice|push|unshift|pop|shift|length\s*=(?!=))/g)].filter(m => {
          const i = s.slice(0, m.index).split('\n').length - 1;
          return !/\+\+_rowsRevision/.test(L[i] + L[i + 1]);
      }).map(m => ({ index: m.index, text: m[0] })); } },
    { id: 'font-key', why: "a text's width kept is keyed on its font through fontKey (card-menus.js: every property of the font, and the fonts loaded) — never a few properties of its own",
      files: CARD, re: /\.font(?:Family|Size|Weight|Style)\s*\+|\+\s*[\w.]+\.font(?:Family|Size|Weight|Style)\b/g },
    { id: 'no-sentinel-color', why: "the absence of a color is the absence of a value (null, undefined), never a color compared to: a color written there is one a user may choose (a black)",
      files: CARD, re: /[!=]==?\s*['"`]#[0-9a-fA-F]{3,8}['"`]|['"`]#[0-9a-fA-F]{3,8}['"`]\s*[!=]==?/g },
    { id: 'numeric-entity', why: "whether an entity is a number is decided by one rule, its type's (card-config.js isTimelineState, isNumericEntity: a state class, a unit, or a number) — never by its state now alone",
      files: CARD, re: /(?:stateOf\([^)]*\)|states\[[^\]]*\])\??\.state[^;\n]*isNaN|isNaN\(Number\(_?state\)\)/g },
    { id: 'graph-id-key', why: "what is kept for a graph or a curve is keyed on what it shows (its curves, keyOf) — never on the graph's id (g.id: its canvas' number), which a graph built again changes",
      files: CARD, re: /\b_?g\.id\s*\+\s*['"`]|_?key\w*\s*=\s*[^;\n]*\b_?g\.id\b/g },
    { id: 'menu-width-set', why: "a menu's width is set in one place, for every menu: when it opens (openMenu: its own, or the one given — a field's list, as wide as its field), fitted to its submenus (_fitMenuToSubmenus), fitted in its cascade (fitCascade); a box built (cascadeBox, menuSelector) starts without one, a measure lays it out a moment (_laidOut, _ownWidth, textWidths) — never anywhere else",
      files: ['src/card-menus.js', 'src/card-selector.js'], check: s => {
        const ALLOWED = ['openMenu', '_fitMenuToSubmenus', 'fitCascade', 'cascadeBox', 'menuSelector', '_laidOut', '_ownWidth', 'textWidths'];
        const out = [];
        walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
            if( n.type !== 'MethodDefinition' || ALLOWED.includes(n.key.name) ) return;
            const body = s.slice(n.start, n.end);
            for( const m of body.matchAll(/\.style\.(?:width|minWidth|maxWidth)\s*=(?!=)|Object\.assign\([^,]*\.style\s*,\s*\{[^}]*\b(?:width|minWidth|maxWidth)\s*:/g) )
                out.push({ index: n.start + m.index, text: n.key.name + ': ' + m[0] });
        });
        return out;
      } },
    { id: 'menu-height-set', why: "a menu's height and its scrolling are set in one place, for every menu and submenu, the entity selector's lists too (card-menus.js _fitMenuHeight, from openMenu) — never a height, a max-height or an overflow given to one menu on its own, in its code or its HTML",
      files: ['src/card-menus.js', 'src/card-selector.js', 'src/card-toolbar.js', 'src/history-info-panel.js'], check: s => {
        const out = [];
        walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
            if( n.type !== 'MethodDefinition' || n.key.name === '_fitMenuHeight' ) return;
            const body = s.slice(n.start, n.end);
            for( const m of body.matchAll(/\.style\.(?:maxHeight|overflowY|overflow)\s*=(?!=)|Object\.assign\([^,]*\.style\s*,\s*\{[^}]*\b(?:maxHeight|overflowY|overflow)\s*:/g) )
                out.push({ index: n.start + m.index, text: n.key.name + ': ' + m[0] });
        });
        // (a menu box's HTML: MENU_BOX_STYLE and its own max-height or overflow)
        for( const m of s.matchAll(/\$\{MENU_BOX_STYLE\}[^"'`]*\b(?:max-height|overflow(?:-y)?)\s*:/g) ) out.push({ index: m.index, text: m[0] });
        return out;
      } },
    { id: 'menu-placed', why: "a menu's place is set in one way, for every menu and submenu, the entity selector's lists too: given where it opens (openMenu), its side and height in its cascade's zone (_fitMenuHeight, through _placeMenu — also when its width changes), then kept on what opened it (followAnchor, _shiftBox) — never a top or a bottom given to a menu anywhere else; a submenu's band on its submenu (_placeBands)",
      files: ['src/card-menus.js', 'src/card-selector.js'], check: s => {
        const ALLOWED = ['openMenu', '_fitMenuHeight', '_shiftBox', '_placeBands'];
        const out = [];
        walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
            if( n.type !== 'MethodDefinition' || ALLOWED.includes(n.key.name) ) return;
            const body = s.slice(n.start, n.end);
            for( const m of body.matchAll(/\.style\.(?:top|bottom)\s*=(?!=)|Object\.assign\([^,]*\.style\s*,\s*\{[^}]*\b(?:top|bottom)\s*:/g) )
                out.push({ index: n.start + m.index, text: n.key.name + ': ' + m[0] });
        });
        // (a menu moved only to stay on what opened it: _shiftBox from followAnchor; its zone, its
        // cascade's — _zoneOf of menuEl._zoneEl —, read only where it's placed and followed)
        walk(acorn.parse(s, { ecmaVersion: 'latest', sourceType: 'module' }), n => {
            if( n.type !== 'MethodDefinition' ) return;
            const body = s.slice(n.start, n.end), name = n.key.name;
            for( const m of body.matchAll(/this\._shiftBox\(/g) ) if( name !== 'followAnchor' ) out.push({ index: n.start + m.index, text: name + ': ' + m[0] });
            for( const m of body.matchAll(/this\._zoneOf\(([^)]*)\)/g) )
                if( !['followAnchor', '_fitMenuHeight'].includes(name) || !/_zoneEl/.test(m[1]) ) out.push({ index: n.start + m.index, text: name + ': ' + m[0] });
        });
        return out;
      } },
    { id: 'menu-layer', why: "every menu and submenu over everything else of the card (card-menus.js MENU_Z, the layer its boxes start from): no other z-index of the card reaching it — only the messages, the entity selector's tooltip and the windows covering the whole page above it (9999 and more); a chart's own icons and its curves' tooltip are ordered within it, the chart isolated (deps/chart-hec.js): a menu open over a graph covers them",
      files: ['src/card-menus.js', 'src/card-selector.js', 'src/card-toolbar.js', 'src/card-graphs.js', 'src/card-gestures.js', 'src/history-info-panel.js', 'src/history-explorer-card.js', 'src/card-charts.js', 'src/card-values.js', 'src/card-tests.js', 'src/history-csv-exporter.js'], check: s => {
        const out = [];
        for( const m of s.matchAll(/z-?[iI]ndex\s*[:=]\s*['"]?(\d+)/g) ) {
            const z = +m[1];
            if( z >= 10 && z < 9999 ) out.push({ index: m.index, text: m[0] });
        }
        return out;
      } },
    { id: 'state-read-once', why: "a state is read as a number in one way, everywhere: history-units.js numberOf / isNumber (an empty state, a text: none) — never Number(), parseFloat() or isNaN() on a state",
      files: CARD.filter(f => f !== 'src/history-units.js'), re: /(?:\b(?:Number|parseFloat|isNaN)\(\s*|[^+\w)\]]\+)[\w.?[\]]*\.state\b/g },
    { id: 'one-path', why: "a series' rows are read in one place, history-stats.js heldValues (its values, how long each lasts), then grouped and worked out there (groupValues, groupOf, meanOf): what is drawn or written never reads a row's state, time or statistics itself, nor works out a mean — else two displays of one sensor differ",
      files: ['src/card-datasets.js', 'src/card-charts.js', 'src/card-values.js', 'deps/timeline.js'],
      re: /\b(?:timeOf|isMissingValue)\(|\.last_changed\b|\.statistics\??\.(?:min|max|mean|end|period)\b|\bnumberOf\([^()]*\.state\)|\bMath\.atan2\b/g },
    { id: 'ha-now', why: "the present is Home Assistant's: card-history.js askNow — never this device's clock (an elapsed time: performance.now)",
      files: [...CARD.filter(f => f !== 'src/card-history.js'), 'deps/chart-hec.js', 'deps/timeline.js'], re: /\bDate\.now\(\)|\bmoment\(\)|\bnew Date\(\)/g },
    { id: 'types-once', why: "a kind of graph is told in one way: history-options.js isCurveType (line, bar), isRowType (timeline, arrowline)",
      files: CARD.filter(f => f !== 'src/history-options.js'), re: /([\w.]+)\s*[!=]==?\s*(['"])(?:line\2\s*(?:\|\||&&)\s*\1\s*[!=]==?\s*\2bar|bar\2\s*(?:\|\||&&)\s*\1\s*[!=]==?\s*\2line|timeline\2\s*(?:\|\||&&)\s*\1\s*[!=]==?\s*\2arrowline|arrowline\2\s*(?:\|\||&&)\s*\1\s*[!=]==?\s*\2timeline)\2/g },
    { id: 'menu-own-width', why: "a menu's or a submenu's width is measured one way, for every menu (card-menus.js _ownWidth: its lines whole) — never read where the browser put it (offsetWidth, its box's width: its room cut by the edge it's right-aligned on, a submenu taken narrower than it is)",
      files: ['src/card-menus.js', 'src/card-selector.js'], re: /\b(?:_?menuEl|subEl|_?box|b|_?menu|_?sub|dropdown)\.(?:offsetWidth|getBoundingClientRect\(\)\.width)\b/g },
];

// The answers the card gives during a gesture of Chart.js (deps/Chart Custom.js.md §0)
const GESTURE_ANSWERS = ['dropAllowed', 'insertionPlace', 'handleButtons'];

// Stock Chart.js options the card sets on a chart already made (chartjs.org, 2.7)
const STOCK_OPTIONS = new Set(['scales', 'layout', 'legend', 'tooltips', 'elements']);

// The exceptions: [rule, file, the text matched, why it's right there]
const EXCEPTIONS = [
    ['store', 'src/history-explorer-card.js', 'pconfig.entities             =', 'the card creates the list the store then manages'],
    ['chart-redraw', 'src/card-charts.js', 'g.chart.update(duration)', "redrawChart itself: the one place a chart is drawn again"],
    ['graph-gestures', 'src/history-explorer-card.js', 'addEventListener(', "the card's background's fade when the theme switches (transitionend): no gesture — its colors read again once it's over"],
    ['datasets', 'src/card-values.js', 'chart.data.datasets', "the values read a curve's own data there (its unit, its scale, its period, its color, hidden), never change it"],
    ['rendering', 'src/card-toolbar.js', 'getComputedStyle', "the toolbar's own layout"],
    ['rendering', 'src/card-menus.js', 'getComputedStyle', "a menu's own layout"],
    ['rendering', 'src/history-default-colors.js', 'getComputedStyle', "a color option naming a theme variable (--name), resolved to the color the card gives"],
    ['rendering', 'src/history-explorer-card.js', 'getComputedStyle', "the theme dark or light, from the card's background: the state colors' depth, the uiColors defaults"],
];

module.exports = async function()
{
    let passed = 0, failed = 0;
    const used = new Set(), sources = {};
    const src = f => sources[f] ??= code(f);
    for( const rule of RULES ) {
        const found = [];
        for( const f of rule.files ) {
            const s = src(f);
            const hits = rule.check ? rule.check(s, f) : [...s.matchAll(rule.re)].map(m => ({ index: m.index, text: m[0] }));
            for( const h of hits ) {
                const line = s.slice(0, h.index).split('\n').length, lineText = s.split('\n')[line - 1];
                const ex = EXCEPTIONS.findIndex(([r, ef, t]) => r === rule.id && ef === f && lineText.includes(t));
                if( ex >= 0 ) { used.add(ex); continue; }
                found.push(`${f}:${line} ${h.text}`);
            }
        }
        if( found.length ) failed++; else passed++;
        console.log((found.length ? '  ✗ ' : '  ✓ ') + rule.id + ': ' + rule.why + (found.length ? '\n      ' + found.join('\n      ') : ''));
    }
    const stale = EXCEPTIONS.filter((e, i) => !used.has(i));
    if( stale.length ) failed++; else passed++;
    console.log((stale.length ? '  ✗ ' : '  ✓ ') + 'every exception still needed' + (stale.length ? '\n      ' + stale.map(e => e.slice(0, 3).join(' | ')).join('\n      ') : ''));
    return { passed, failed };
};
