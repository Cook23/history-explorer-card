// A value written as YAML — the card's configuration exported (see card-yaml.js): objects
// and lists in block form, each level indented by two spaces, a list's objects opened on
// their dash; a string quoted only when YAML would read it otherwise (a number, a boolean,
// null, a special character first, `: ` or ` #` inside, spaces around it, a line break)

const _isBlock = v => !!v && typeof v === 'object';
// (a Map: its keys in their own order — an indirect value's: entity first, then its thresholds)
const _size = v => Array.isArray(v) ? v.length : v instanceof Map ? v.size : Object.keys(v).length;

// (YAML's words for true, false and null, in every case it reads them so)
const _RESERVED = /^(true|false|yes|no|on|off|y|n|null|~)$/i;
const _NUMBER = /^[-+]?(\d[\d_]*(\.\d*)?|\.\d+)([eE][-+]?\d+)?$|^0x[0-9a-f]+$|^0o[0-7]+$|^[-+]?\.(inf|nan)$/i;

function _scalar(v)
{
    if( v === null || v === undefined ) return 'null';
    if( Array.isArray(v) ) return '[]';
    if( typeof v === 'object' ) return '{}';
    if( typeof v !== 'string' ) return String(v);
    const _quoted = v === '' || v !== v.trim() || _RESERVED.test(v) || _NUMBER.test(v) || /^[-?:,[\]{}#&*!|>'"%@`]/.test(v)
                 || /: |:$| #|[\n\r\t]/.test(v);
    return _quoted ? JSON.stringify(v) : v;
}

// (a number as a key written as is: a threshold, read back as that number)
function _key(k)
{
    return typeof k === 'number' ? String(k) : _scalar(String(k));
}

// v (an object or a list, not empty) as lines, each starting with pad
function _block(v, pad)
{
    if( Array.isArray(v) )
        return v.map(x => _isBlock(x) && _size(x) ? pad + '- ' + _block(x, pad + '  ').slice(pad.length + 2) : pad + '- ' + _scalar(x)).join('\n');
    return ( v instanceof Map ? [...v] : Object.entries(v) ).filter(([, x]) => x !== undefined)
        .map(([k, x]) => _isBlock(x) && _size(x) ? `${pad}${_key(k)}:\n${_block(x, pad + '  ')}` : `${pad}${_key(k)}: ${_scalar(x)}`).join('\n');
}

// v as YAML text (a key undefined left out), ending with a line break
export function toYaml(v)
{
    return ( _isBlock(v) && _size(v) ? _block(v, '') : _scalar(v) ) + '\n';
}

// --------------------------------------------------------------------------------------
// YAML text read back as a value — what toYaml writes, and the YAML a user writes for a
// card: block maps and lists (a list's objects opened on their dash), flow lists and maps on
// one line ([a, b], {a: 1}), scalars plain or quoted, comments. Not read — an error, its line
// given: multi-line strings (| >), anchors and aliases (& *), tags (!), several documents
// --------------------------------------------------------------------------------------

// (a plain scalar: null, a boolean, a number — YAML's words, any case —, else the text)
function _plain(t)
{
    if( /^(null|~)?$/i.test(t) ) return null;
    if( /^(true|yes|on)$/i.test(t) ) return true;
    if( /^(false|no|off)$/i.test(t) ) return false;
    if( _NUMBER.test(t) && !/^0x|^0o|_/i.test(t) ) return Number(t);
    return t;
}

// (text cut at a comment — a # first, or after a space — outside quotes)
function _uncomment(t)
{
    let q = null;
    for( let i = 0; i < t.length; i++ ) {
        const c = t[i];
        if( q ) { if( c === q && ( q === "'" || t[i - 1] !== '\\' ) ) q = null; continue; }
        if( c === '"' || c === "'" ) q = c;
        else if( c === '#' && ( i === 0 || /\s/.test(t[i - 1]) ) ) return t.slice(0, i);
    }
    return t;
}

// (t split at the commas of its level, outside quotes and brackets)
function _splitFlow(t)
{
    const out = []; let depth = 0, q = null, start = 0;
    for( let i = 0; i < t.length; i++ ) {
        const c = t[i];
        if( q ) { if( c === q && ( q === "'" || t[i - 1] !== '\\' ) ) q = null; continue; }
        if( c === '"' || c === "'" ) q = c;
        else if( c === '[' || c === '{' ) depth++;
        else if( c === ']' || c === '}' ) depth--;
        else if( c === ',' && !depth ) { out.push(t.slice(start, i)); start = i + 1; }
    }
    out.push(t.slice(start));
    return out.map(s => s.trim()).filter(s => s !== '');
}

// (the position of a key's colon in t — `: `, or `:` last — outside quotes and brackets; -1: none)
function _keyColon(t)
{
    let depth = 0, q = null;
    for( let i = 0; i < t.length; i++ ) {
        const c = t[i];
        if( q ) { if( c === q && ( q === "'" || t[i - 1] !== '\\' ) ) q = null; continue; }
        if( c === '"' || c === "'" ) q = c;
        else if( c === '[' || c === '{' ) depth++;
        else if( c === ']' || c === '}' ) depth--;
        else if( c === ':' && !depth && ( i === t.length - 1 || t[i + 1] === ' ' ) ) return i;
    }
    return -1;
}

// (a scalar or a flow value written on one line — what opens it, a quote or a bracket, closed at
// its end, or it isn't read)
function _inline(t, line)
{
    t = t.trim();
    const _refused = () => { throw new Error(`line ${line}: not read (${t[0]})`); };
    if( t.startsWith('"') ) try { return JSON.parse(t); } catch { _refused(); }
    if( t.startsWith("'") ) return /^'(''|[^'])*'$/.test(t) ? t.slice(1, -1).replaceAll("''", "'") : _refused();
    if( ( t[0] === '[' && !t.endsWith(']') ) || ( t[0] === '{' && !t.endsWith('}') ) || /^[|>&*!]/.test(t) ) _refused();
    if( t.startsWith('[') ) return _splitFlow(t.slice(1, -1)).map(x => _inline(x, line));
    if( t.startsWith('{') ) return Object.fromEntries(_splitFlow(t.slice(1, -1)).map(x => {
        const k = _keyColon(x);
        return k < 0 ? [_inline(x, line), null] : [_inline(x.slice(0, k), line), _inline(x.slice(k + 1), line)];
    }));
    return _plain(t);
}

// YAML text → its value. Throws an Error saying the line of what it can't read
export function fromYaml(text)
{
    const lines = [];
    String(text).split(/\r?\n/).forEach((raw, i) => {
        if( /^(---|\.\.\.)\s*$/.test(raw) ) { if( lines.length ) throw new Error(`line ${i + 1}: several documents`); return; }
        const t = _uncomment(raw).replace(/\s+$/, '');
        if( t.trim() !== '' ) lines.push({ indent: t.length - t.trimStart().length, text: t.trimStart(), line: i + 1 });
    });
    let at = 0;
    // (the block whose lines are indented `indent`: a list, or a map)
    const block = indent => {
        if( lines[at].text.startsWith('- ') || lines[at].text === '-' ) {
            const list = [];
            while( at < lines.length && lines[at].indent === indent && ( lines[at].text.startsWith('- ') || lines[at].text === '-' ) ) {
                const l = lines[at], rest = l.text.slice(1).trimStart();
                if( rest === '' ) { at++; list.push(at < lines.length && lines[at].indent > indent ? block(lines[at].indent) : null); continue; }
                // (an object — or a list — opened on its dash: its first key — item — there, the others under it)
                if( rest.startsWith('- ') || ( _keyColon(rest) >= 0 && !/^["'[{]/.test(rest) ) ) { lines[at] = { ...l, indent: indent + 2, text: rest }; list.push(block(indent + 2)); continue; }
                at++;
                list.push(_inline(rest, l.line));
            }
            return list;
        }
        const map = {};
        while( at < lines.length && lines[at].indent === indent ) {
            const l = lines[at], k = _keyColon(l.text);
            if( k < 0 ) throw new Error(`line ${l.line}: a key expected`);
            const key = _inline(l.text.slice(0, k), l.line), rest = l.text.slice(k + 1).trim();
            at++;
            if( rest !== '' ) map[key] = _inline(rest, l.line);
            else map[key] = at < lines.length && ( lines[at].indent > indent || ( lines[at].indent === indent && lines[at].text.startsWith('-') ) ) ? block(lines[at].indent) : null;
        }
        return map;
    };
    if( !lines.length ) return null;
    if( lines.length === 1 && _keyColon(lines[0].text) < 0 && !lines[0].text.startsWith('-') ) return _inline(lines[0].text, lines[0].line);
    const v = block(lines[0].indent);
    if( at < lines.length ) throw new Error(`line ${lines[at].line}: not read (its indentation)`);
    return v;
}
