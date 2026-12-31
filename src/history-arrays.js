// --------------------------------------------------------------------------------------
// Arrays of any length: an array is never spread into a call's arguments (push(...a),
// splice(i, 0, ...a), Math.min(...a)) — a browser takes a limited number of them (some
// 100 000 in Chrome): past it, "Maximum call stack size exceeded". One way, whatever the
// list's size (checked: tests/architecture.cjs no-spread-push). And the entry of a map (entryOf). Pure, no state: Chart.js
// imports it too (chart-imports).
// --------------------------------------------------------------------------------------

// Every element of src appended to dst → dst
export const appendAll = (dst, src) => { for( const x of src ) dst.push(x); return dst; };

// Every element of src inserted in dst at index at, in order → dst
export const insertAll = (dst, at, src) => { const _tail = dst.splice(at); appendAll(dst, src); return appendAll(dst, _tail); };

// The entry of map at key, made (by make: a list by default) when there's none → it
export const entryOf = (map, key, make = () => []) => { if( !map.has(key) ) map.set(key, make()); return map.get(key); };

// A value or a list of them, as a list
export const asList = v => Array.isArray(v) ? v : [v];

// How many times each value is in a list → a map: the value, its count
export const countsOf = list => { const m = new Map(); for( const x of list ) m.set(x, ( m.get(x) ?? 0 ) + 1); return m; };

// The indices of a list's elements that test takes
export const indicesOf = (list, test) => list.flatMap((x, i) => test(x, i) ? [i] : []);

// Two names in natural order — 2 before 10, case and accents aside —, to sort by
export const naturalOrder = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// The one value of a list whose values are all the same, undefined when they differ (or none)
export const sharedOf = values => { const s = new Set(values); return s.size === 1 ? [...s][0] : undefined; };

// The smallest and the largest of values (Infinity, -Infinity when none)
export const minOf = values => { let m = Infinity; for( const v of values ) if( v < m ) m = v; return m; };
export const maxOf = values => { let m = -Infinity; for( const v of values ) if( v > m ) m = v; return m; };
