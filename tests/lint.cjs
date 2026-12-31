// Static check of the sources: every identifier read is declared somewhere in reach, no
// imported binding is assigned, no variable or import is declared and never read — what a
// refactoring that moves code between files can leave behind shows up here, before any test
// has to run it
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

// Sources checked — every one of the card's (ES modules), and Chart.js's additions (a plain
// script)
const FILES = [
    ...fs.readdirSync(path.join(__dirname, '..', 'src')).filter(f => f.endsWith('.js')).sort().map(f => ['src/' + f, 'module']),
    ['deps/chart-hec.js', 'module'],
];

// Browser globals the sources use, and those the bundled deps/ scripts set
const GLOBALS = new Set([
    'window', 'document', 'navigator', 'location', 'screen', 'history', 'customElements', 'localStorage',
    'console', 'alert', 'confirm', 'performance', 'globalThis', 'arguments', 'this', 'undefined',
    'Math', 'Object', 'Array', 'Date', 'JSON', 'String', 'Number', 'Boolean', 'Symbol', 'Map', 'Set',
    'Promise', 'WeakMap', 'RegExp', 'Error', 'Function', 'Intl', 'Infinity', 'NaN',
    'isNaN', 'isFinite', 'parseFloat', 'parseInt', 'encodeURIComponent', 'decodeURIComponent', 'btoa', 'atob',
    'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
    'queueMicrotask', 'structuredClone', 'getComputedStyle', 'fetch', 'Blob', 'URL', 'FileReader',
    'Event', 'CustomEvent', 'PointerEvent', 'Element', 'HTMLElement', 'HTMLCanvasElement', 'Node', 'NodeFilter', 'ShadowRoot',
    'MutationObserver', 'ResizeObserver', 'IntersectionObserver',
    'CSS', 'md5hx', 'saveAs',
]);

// Names a pattern (parameter, variable, destructuring) declares
function patternNames(p, names)
{
    if( !p ) return;
    if( p.type === 'Identifier' ) names.add(p.name);
    else if( p.type === 'ObjectPattern' ) p.properties.forEach(q => patternNames(q.value || q.argument, names));
    else if( p.type === 'ArrayPattern' ) p.elements.forEach(q => patternNames(q, names));
    else if( p.type === 'AssignmentPattern' ) patternNames(p.left, names);
    else if( p.type === 'RestElement' ) patternNames(p.argument, names);
}

function children(n)
{
    const out = [];
    for( const k in n ) {
        const v = n[k];
        if( Array.isArray(v) ) v.forEach(x => { if( x && typeof x.type === 'string' ) out.push(x); });
        else if( v && typeof v.type === 'string' ) out.push(v);
    }
    return out;
}

// Names declared in a function's (or the program's) own scope — var/let/const, function
// declarations, classes, imports, parameters, catch parameters; nested functions excluded
// (names.constant: those that can't be assigned to — const, imports; one also declared otherwise in a
// block of the function left out)
function scopeNames(fn)
{
    const names = new Set(), constant = new Set(), variable = new Set();
    (fn.params || []).forEach(p => patternNames(p, names));
    if( fn.type === 'FunctionExpression' && fn.id ) names.add(fn.id.name);
    const walk = (n, top) => {
        if( !n || typeof n.type !== 'string' ) return;
        if( n.type === 'FunctionDeclaration' && !top ) { if( n.id ) names.add(n.id.name); return; }
        if( /Function/.test(n.type) && !top ) return;
        if( n.type === 'VariableDeclaration' ) n.declarations.forEach(d => [names, n.kind === 'const' ? constant : variable].forEach(l => patternNames(d.id, l)));
        if( n.type === 'ImportDeclaration' ) n.specifiers.forEach(s => [names, constant].forEach(l => l.add(s.local.name)));
        if( n.type === 'ClassDeclaration' && n.id ) names.add(n.id.name);
        if( n.type === 'CatchClause' ) patternNames(n.param, names);
        children(n).forEach(c => walk(c, false));
    };
    (fn.params || []).forEach(p => patternNames(p, variable));
    walk(fn.type === 'Program' ? fn : fn.body, true);
    names.constant = new Set([...constant].filter(x => !variable.has(x)));
    return names;
}

// Identifiers read but declared in no enclosing scope; constants assigned to — a const, an import —
// (the assignment throws at run time)
function problems(ast)
{
    const missing = new Set(), assigned = new Set();
    const visit = (n, scopes, parent, key) => {
        if( /Function|Program/.test(n.type) ) scopes = scopes.concat([scopeNames(n)]);
        const target = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : null;
        const _targets = new Set();
        patternNames(target, _targets);
        // (the nearest declaration of that name)
        for( const x of _targets ) if( scopes.findLast(s => s.has(x))?.constant.has(x) ) assigned.add(x);
        if( n.type === 'Identifier' ) {
            const notARead = (parent.type === 'MemberExpression' && key === 'property' && !parent.computed) ||
                (/^(Property|MethodDefinition|PropertyDefinition)$/.test(parent.type) && key === 'key' && !parent.computed) ||
                /Import|Export/.test(parent.type);
            if( !notARead && !GLOBALS.has(n.name) && !scopes.some(s => s.has(n.name)) ) missing.add(n.name);
            return;
        }
        for( const k in n ) {
            const v = n[k];
            if( Array.isArray(v) ) v.forEach(x => { if( x && typeof x.type === 'string' ) visit(x, scopes, n, k); });
            else if( v && typeof v.type === 'string' ) visit(v, scopes, n, k);
        }
    };
    visit(ast, [], null, null);
    return [...[...missing].map(m => 'undeclared: ' + m), ...[...assigned].map(a => 'constant assigned: ' + a), ...unused(ast).map(u => 'never read: ' + u)];
}

// Variables (var, let, const — a plain name) and imports a function (or the program)
// declares and nothing in it reads — an exported one excepted
function unused(ast)
{
    const out = [];
    const _exported = new Set(ast.body.filter(n => n.type === 'ExportNamedDeclaration').flatMap(n => n.declaration?.declarations?.map(d => d.id.name) ?? n.specifiers.map(s => s.local.name)));
    const check = fn => {
        const decl = [];
        const walkDecl = (n, top) => {
            if( !n || typeof n.type !== 'string' || ( /Function/.test(n.type) && !top ) ) return;
            if( n.type === 'VariableDeclaration' ) n.declarations.forEach(d => { if( d.id.type === 'Identifier' ) decl.push(d.id); });
            if( n.type === 'ImportDeclaration' ) n.specifiers.forEach(s => decl.push(s.local));
            children(n).forEach(c => walkDecl(c, false));
        };
        walkDecl(fn.type === 'Program' ? fn : fn.body, true);
        if( !decl.length ) return;
        const reads = new Set();
        const walk = (n, parent, key) => {
            if( n.type === 'Identifier' ) {
                const notARead = (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) ||
                    (/^(Property|MethodDefinition|PropertyDefinition)$/.test(parent?.type) && key === 'key' && !parent.computed && !parent.shorthand) ||
                    (parent?.type === 'VariableDeclarator' && key === 'id') || /Import/.test(parent?.type ?? '');
                if( !notARead ) reads.add(n.name);
                return;
            }
            for( const k in n ) {
                const v = n[k];
                if( Array.isArray(v) ) v.forEach(x => { if( x && typeof x.type === 'string' ) walk(x, n, k); });
                else if( v && typeof v.type === 'string' ) walk(v, n, k);
            }
        };
        walk(fn, null, null);
        for( const d of decl ) if( !reads.has(d.name) && !( fn.type === 'Program' && _exported.has(d.name) ) ) out.push(d.name);
    };
    const all = n => {
        if( /Function|Program/.test(n.type) ) check(n);
        children(n).forEach(all);
    };
    all(ast);
    return out;
}

module.exports = async function()
{
    let passed = 0, failed = 0;
    for( const [file, sourceType] of FILES ) {
        const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        const found = problems(acorn.parse(src, { ecmaVersion: 'latest', sourceType }));
        if( found.length ) failed++; else passed++;
        console.log((found.length ? '  ✗ ' : '  ✓ ') + file + (found.length ? '  -> ' + found.join(', ') : ''));
    }
    return { passed, failed };
};
