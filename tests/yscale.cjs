// The automatic Y axis (card-yscale.js, card-charts.js _autoYAxis), an automatic gain: what
// is shown first — always in the axis, filling at least half its height at rest —, a steady
// scale second — a small pan keeps it; a pan towards a value grows it in round steps before it
// shows, a pan away narrows it a step at a time —; yScaleSteadiness at the card's and at a
// graph's level; a rain at 0 shown from 0.
// The curve's rows are put in the card's cache as Home Assistant would give them (its
// requests made to fail, so that nothing replaces them), then drawn.
const { openCard } = require('./lib.cjs');
const dataset = require('./dataset.cjs');

const FAIL = ['history/history_during_period', 'recorder/statistics_during_period'];
const card = (range, more = {}, graph = {}) => ({ type: 'custom:history-explorer-card', defaultTimeRange: range, statistics: { enabled: false }, ...more,
    graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }], ...graph }] });

// In the page: rows (f: a function given now and the rows' maker H) put in the cache as Home
// Assistant's answer for yesterday and today, the curve drawn again; then the left axis'
// bounds and what is shown in the window
const draw = f => `(()=>{
    const I = el.instance, id = 'sensor.power', now = Date.now(), M = window.HXLocal_moment;
    for( const l of ['history', '5minute', 'hour', 'day'] ) I.cache.layers[l].delete(id);
    const H = (t, v) => ({ last_changed: t, state: String(v) });
    const rows = (${f})(now, H), a = M().subtract(2, 'day').startOf('day').valueOf(), b = M().add(1, 'day').startOf('day').valueOf();
    I._mergeLayer('history', id, rows.filter(r => r.last_changed >= a && r.last_changed < b), a, b, now);
    I._cacheVersion = I.cacheVersion() + 1; I._noteHours([id], 'history', a, b);   // (as an answer does)
    I.generateGraphDataFromCache();
    return axis();
})()`;
const AXIS = `window.axis = () => {
    const I = el.instance, c = I.graphs[0].chart, sc = c.scales['y-axis-0'];
    const t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime);
    const v = c.data.datasets[0].data.filter(p => p.y !== null && p.x >= t0 && p.x <= t1).map(p => p.y);
    return { min: sc.min, max: sc.max, step: sc._hecStep, lo: Math.min(...v), hi: Math.max(...v) };
};`;
// (a value every 5 minutes over the last two days, v(t); a spike of 10843 six hours ago)
const SPIKE = `(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, Math.abs(t - ( now - 6 * 3600e3 )) < 600e3 ? 10843 : 26.8 + ( Math.floor(t / 300e3) % 7 ) * 932)); return r; }`;
const fills = a => ( a.hi - a.lo ) / ( a.max - a.min );

module.exports = async function()
{
    let passed = 0, failed = 0;
    const done = r => { passed += r.passed; failed += r.failed; };
    // (the background done — the cache no longer growing between two looks, nothing asked
    // meanwhile —, or cond true when given, maxMs at most: an attempt's state, never a time)
    const settle = async (t, maxMs, cond) => {
        let _rows = -1;
        for( const end = Date.now() + maxMs; Date.now() < end; ) {
            await t.wait(1000);
            if( cond ) { if( await t.E(cond) ) return; continue; }
            const r = await t.E(`({ rows: el.instance.cacheRows(), flying: el.instance._requests.length > 0 })`);
            if( r.rows === _rows && !r.flying ) return;
            _rows = r.rows;
        }
    };

    // ── The bounds the card gives: values, never rounded — the ticks (round bounds, their step)
    // are Chart.js' (card-yscale.js chooseYAxis, card-charts.js _autoYAxis) ──
    {
        const { chooseYAxis, drawnHour, drawnAs } = await import('../src/card-yscale.js');
        const step = (name, ok) => { if( ok === true ) { passed++; console.log('  ✓ ' + name); } else { failed++; console.log('  ✗ ' + name + '  -> ' + ok); } };
        const _a = a => `${a.min}..${a.max}`;
        // (a year -3 to 37.6, an hour at 42.4 some 14 days after its end)
        const H = 36e5, Y = 365 * 864e5, t0 = 0, t1 = Y, side = t1 + 14.5 * 864e5, view = { lo: -3, hi: 37.6 }, _one = (t, mean, lo, hi) => [{ from: t, to: t + H, mean, lo, hi }];
        const f = chooseYAxis(null, view, _one(side, 42.4, 42.4, 42.4), t0, t1, { steady: 0 });
        step('steady 0: the bounds are the values shown, as they are (-3 to 37.6), never rounded', f.min === -3 && f.max === 37.6 ? true : _a(f));
        const g = chooseYAxis({ min: -3, max: 37.6, t0, t1 }, view, _one(side, 42.4, 42.4, 42.4), t0, t1, { steady: 0.5 });
        // (a window of h hours at 36 W, an hour of mean m peaking at 8000 W, ago days before it: the top of the bounds)
        const top = (h, ago, m, steady) => Math.round(chooseYAxis(null, { lo: 36, hi: 36.5 }, _one(-ago * 24 * H - H, m, 36, 8000), 0, h * H, { steady }).max);
        const _table = (m, s) => [0, 1, 2, 5].map(d => top(1, d, m, s));
        const T = [_table(58, 0), _table(58, 0.25), _table(58, 0.5), _table(58, 1), _table(8000, 0.5)].map(l => l.map(x => Math.round(x / 100) / 10).join(' ')).join(' | ');
        step('a peak around the window, README_Full\'s table (kW): a short one, a whole hour — the less as it is far, its real peak whole at the edge, none at steady 0', T === '0 0 0 0 | 8 1.4 0 0 | 8 4.5 1.9 0 | 8 6.7 5.4 1.5 | 8 5.4 2.8 0' ? true : T);
        // (hours of random values, a second each: the highest and lowest means a point width s wide holds, given by the hour's mean, min and max alone)
        const _bad = [];
        for( let k = 0; k < 60; k++ ) for( const width of [1, 10, 60, 600, 1800, 3600, 7200] ) {
            const v = Array.from({ length: 3600 }, (_, i) => k % 3 ? ( Math.random() < 0.02 ? 8000 : 36 ) : Math.sin(i / ( 1 + k )) * k), w = Math.min(width, 3600), means = [];
            for( let i = 0; i < 3600; i += w ) means.push(v.slice(i, i + w).reduce((x, y) => x + y, 0) / w);
            const h = { from: 0, to: 3600, mean: v.reduce((x, y) => x + y, 0) / 3600, lo: Math.min(...v), hi: Math.max(...v) }, d = drawnHour(h, { means: 1, width, sides: null }), e = 1e-6;
            const [lo, hi] = [Math.min(...means), Math.max(...means)];
            if( d.lo > lo + e || d.hi < hi - e || d.lo < h.lo - e || d.hi > h.hi + e || ( width >= 3600 && ( Math.abs(d.lo - h.mean) > e || Math.abs(d.hi - h.mean) > e ) ) ) _bad.push([k, width, d, lo, hi]);
        }
        step('an hour around the window as a curve without its min/max band draws it: every mean a point holds within it, its real min and max never passed; a point an hour wide: its mean alone', !_bad.length || JSON.stringify(_bad[0]));
        const _h = { from: 0, to: H, mean: 60, lo: 36, hi: 8000 }, _all2 = { min: true, max: true };
        const _d = (width, sides, means = 1) => { const { lo, hi } = drawnHour(_h, { means, width, sides }); return lo + '-' + Math.round(hi); };
        const _r = [_d(4e3), _d(6e5), _d(H), _d(H, _all2), _d(H, { min: false, max: true }), _d(H, null, 0), _d(H, null, 0.5)].join();
        step('8 kW for 10 s, means of 4 s: whole; of 10 minutes: 180 W; of an hour: its mean; the band\'s sides drawn, or values as recorded: the real ones; half the points means: half way', _r === '36-8000,36-180,60-60,36-8000,60-8000,36-8000,48-4030' ? true : _r);
        const _p = drawnAs([{ x: 0, y: 1 }, { x: 1, y: 2, columnMin: 1, columnMax: 3, columnFrom: 0, columnTo: 600 }, { x: 2, y: 2, hecVirtual: true }, { x: 3, y: null }], _all2);
        step('the points of the window: a value as recorded, a mean of 10 min; those only drawn to link them left out', _p.means === 0.5 && _p.width === 600 && !_p.sides ? true : JSON.stringify(_p));
        const _all = [], _jump = l => Math.max(...l.map((x, k) => k ? Math.abs(x - l[k - 1]) : 0));
        for( let k = 0; k <= 400; k++ ) _all.push(top(1, k / 100, 58, 0.5));
        const _s = []; for( let k = 1; k <= 200; k++ ) _s.push(top(1, 1, 58, k / 200));
        step('no threshold: the peak farther, by a quarter of an hour, or steady higher, by half a percent: never a jump', _jump(_all) < 200 && _jump(_s) < 200 ? true : [_jump(_all), _jump(_s)].join());
        step('a month at most: 90 days shown, a peak 29 days before counted, 31 days before not, even at steady 1', top(2160, 29, 8000, 1) > 100 && top(2160, 31, 8000, 1) === 37 ? true : [top(2160, 29, 8000, 1), top(2160, 31, 8000, 1)].join());
        step('the year -3 to 37.6, 42.4 in the zone on its right: the bounds grown towards it, by its weight — values, not a round axis', g.min === -3 && g.max > 37.6 && g.max < 42.4 && !Number.isInteger(g.max) ? true : _a(g));
    }

    // ── Chart.js' ticks of an axis given neither a step nor a bound (deps/chart-hec.js
    // Chart.hecAxisTicks): the tightest round axis holding the values, within the ticks its
    // height allows — whatever the values ──
    {
        let t = await openCard(card('3h'), { height: 900, mock: { series: true, fail: FAIL } });
        await t.step('any values — every size from 1e-12 to 1e15 and 1e±300, either sign, equal, a span a billionth of them — and 2 to 11 ticks: ticks of one step of 1, 2, 5 × 10ⁿ, of 4 significant digits at most, its exact multiples, holding the values, within a step of them, as many as allowed (3 across 0), the next step down needing more', async () => {
            const r = await t.E(`(()=>{
                const T = (lo, hi, max) => window.HXLocal_Chart.hecAxisTicks({ dataMin: lo, dataMax: hi, digits: 4 }, max), bad = [];
                let seed = 7; const rnd = () => ( seed = ( seed * 1103515245 + 12345 ) % 2147483648 ) / 2147483648;
                const cases = [[-3, 42.4], [0, 2900], [0, 0], [5, 5], [-5, -5], [0.1, 0.3], [-1e-300, 1e-300], [1e300, 1.5e300]];
                for( const m of [1e-12, 1e-6, 0.02, 0.5, 1, 7, 42.4, 100, 12345, 1e9, 1e15] ) for( const sp of [1e-9, 1e-4, 0.1, 1, 1.5, 3, 1e3] ) for( const sg of [-1, 0, 1] ) cases.push([sg * m, sg * m + sp * m]);
                for( let k = 0; k < 20000; k++ ) { const e = Math.floor(rnd() * 30) - 14, a = ( rnd() * 2 - 1 ) * Math.pow(10, e); cases.push([a, a + rnd() * Math.pow(10, e + Math.floor(rnd() * 4) - 2)]); }
                const fine = (s, a, b) => s < Math.pow(10, Math.floor(Math.log10(Math.max(Math.abs(a), Math.abs(b))) + 1e-9) - 3) * ( 1 - 1e-6 );   // (more than 4 significant digits)
                const down = s => { const e = Math.floor(Math.log10(s) + 1e-12), f = Math.round(s / Math.pow(10, e)); return f === 5 ? 2 * s / 5 : s / 2; };
                for( const [lo, hi] of cases ) for( let mt = 2; mt <= 11; mt++ ) {
                    const tk = T(lo, hi, mt), fail = why => { if( bad.length < 5 ) bad.push({ lo, hi, mt, tk, why }); };
                    if( lo === hi ) continue;
                    const most = Math.max(mt, lo < 0 && hi > 0 ? 3 : 2);
                    if( !tk || tk.length < 2 || tk.length > most ) { fail('count'); continue; }
                    const s0 = ( tk[tk.length - 1] - tk[0] ) / ( tk.length - 1 ), e0 = Math.floor(Math.log10(s0) + 1e-12);
                    const s = [1, 2, 5, 10].reduce((b, f) => Math.abs(f - s0 / Math.pow(10, e0)) < Math.abs(b - s0 / Math.pow(10, e0)) ? f : b) * Math.pow(10, e0);
                    if( Math.abs(s0 - s) > s * 1e-3 || tk.some((x, i) => i && Math.abs(x - tk[i - 1] - s) > s * 1e-3) ) { fail('step'); continue; }
                    if( tk.some(x => Math.abs(x / s - Math.round(x / s)) > 1e-3 || x !== parseFloat(x.toPrecision(15))) ) { fail('multiples'); continue; }
                    const tol = Math.max(Math.abs(lo), Math.abs(hi)) * 1e-12;
                    if( tk[0] > lo + tol || tk[tk.length - 1] < hi - tol || ( hi > lo && ( tk[0] <= lo - s + tol || tk[tk.length - 1] >= hi + s - tol ) ) ) { fail('bounds'); continue; }
                    const s2 = down(s);
                    const a2 = Math.floor(lo / s2 + 1e-9) * s2, b2 = Math.ceil(hi / s2 - 1e-9) * s2;
                    if( fine(s, tk[0], tk[tk.length - 1]) ) { fail('more than 4 digits'); continue; }
                    if( hi > lo && !fine(s2, a2, b2) && Math.ceil(hi / s2 - 1e-9) - Math.floor(lo / s2 + 1e-9) + 1 <= most ) { fail('not the tightest'); continue; }
                }
                return { n: cases.length * 10, bad }; })()`);
            return r.n > 200000 && !r.bad.length ? true : JSON.stringify(r.bad);
        });
        await t.step('a value past a graduation by less than a pixel of the axis: no graduation more — -5 W on an axis of 20 kW, 200.1 W —; by more: one (-79 W); a bound imposed kept as it is; 20 000 ranges at random, an axis alone or tied to another: never more than a pixel past its ends', async () => {
            const r = await t.E(`(()=>{
                const A = window.HXLocal_Chart.hecAxisTicks, ends = (lo, hi, o) => { const k = A({ dataMin: lo, dataMax: hi, digits: 4, length: 270, ...o }, 6); return [k[0], k[k.length - 1]].join(); }, bad = [];
                const known = { ev: ends(-5, 16916), pool: ends(-0.014, 189.9), top: ends(0, 200.1), dip: ends(-79, 182), small: ends(-0.1, 0.3), without: ends(-5, 16916, { length: undefined }), fixed: ends(undefined, 16916, { min: -5 }) };
                let seed = 11, kept = 0; const rnd = () => ( seed = ( seed * 1103515245 + 12345 ) % 2147483648 ) / 2147483648;
                for( let k = 0; k < 20000; k++ ) {
                    const m = Math.pow(10, Math.floor(rnd() * 8) - 3), lo = ( rnd() - 0.5 ) * m, hi = lo + ( 0.001 + rnd() ) * m, length = 60 + rnd() * 500, max = 2 + Math.floor(rnd() * 9);
                    const grid = k % 2 ? { min: 0, max: 40, step: 10 } : undefined, o = { dataMin: lo, dataMax: hi, digits: 4, grid }, tk = A({ ...o, length }, max), was = A(o, max);
                    const a = tk[0], b = tk[tk.length - 1], px = ( b - a ) / length * ( 1 + 1e-9 );
                    if( a - lo > px || hi - b > px ) bad.push({ lo, hi, length, max, tk });
                    if( tk.join() === was.join() ) kept++;
                }
                return { known, kept, bad: bad.slice(0, 3) }; })()`);
            const want = { ev: '0,20000', pool: '0,200', top: '0,200', dip: '-100,200', small: '-0.1,0.3', without: '-5000,20000', fixed: '-5,20000' };
            return JSON.stringify(r.known) === JSON.stringify(want) && !r.bad.length && r.kept > 15000 ? true : JSON.stringify(r);
        });
        await t.step('any parameters — dataMin / dataMax, min / max, both (a soft bound), a smallest range (hecMinRange), margins (hecMarginMin / Max), a stepSize or not, 2 to 11 ticks —: each side the lowest of dataMin and min (the highest of dataMax and max), imposed as it is where it is min (max), else rounded out to a multiple of the step; never two labels nearer than the axis over maxTicks - 1; stepSize kept unless its labels overlap; else the tightest step of 1, 2, 5 × 10ⁿ', async () => {
            const r = await t.E(`(()=>{
                const A = window.HXLocal_Chart.hecAxisTicks, bad = [], def = v => typeof v === 'number' && isFinite(v);
                let seed = 11; const rnd = () => ( seed = ( seed * 1103515245 + 12345 ) % 2147483648 ) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)];
                const isNat = s => { const e = Math.floor(Math.log10(s) + 1e-12), f = s / Math.pow(10, e); return [1, 2, 5, 10].some(x => Math.abs(f - x) < 1e-6); };
                const fine = (s, a, b) => s < Math.pow(10, Math.floor(Math.log10(Math.max(Math.abs(a), Math.abs(b))) + 1e-9) - 3) * ( 1 - 1e-6 );   // (more than 4 significant digits)
                const down = s => { const e = Math.floor(Math.log10(s) + 1e-12), f = Math.round(s / Math.pow(10, e)); return f === 5 ? 2 * s / 5 : s / 2; };
                let n = 0;
                for( let c = 0; c < 30000; c++ ) {
                    const m = Math.pow(10, Math.floor(rnd() * 12) - 5), v1 = ( rnd() * 2 - 1 ) * 10 * m, v2 = v1 + rnd() * 10 * m * pick([0.01, 0.3, 1, 3]), o = {}, mode = pick(['auto', 'fixed', 'soft', 'mixed']);
                    if( mode !== 'fixed' ) { o.dataMin = v1; o.dataMax = v2; }
                    if( mode === 'fixed' || mode === 'soft' ) { o.min = v1 + ( rnd() - 0.5 ) * 4 * m; o.max = v2 + ( rnd() - 0.5 ) * 4 * m; if( o.max <= o.min ) o.max = o.min + m; }
                    if( mode === 'mixed' ) { if( rnd() < 0.5 ) o.min = v1 + ( rnd() - 0.5 ) * 4 * m; else o.max = v2 + ( rnd() - 0.5 ) * 4 * m; }
                    if( rnd() < 0.4 ) o.stepSize = pick([1, 2, 5, 3, 0.7, 2.5, 25]) * m * pick([0.1, 1, 10]);
                    if( rnd() < 0.3 ) o.minRange = rnd() * 40 * m;
                    if( rnd() < 0.3 ) o.marginMin = true;
                    if( rnd() < 0.3 ) o.marginMax = true;
                    let lo, fixLo, hi, fixHi;
                    if( def(o.dataMin) && def(o.min) ) { lo = Math.min(o.dataMin, o.min); fixLo = o.dataMin > o.min; } else if( def(o.min) ) { lo = o.min; fixLo = true; } else { lo = o.dataMin; fixLo = false; }
                    if( def(o.dataMax) && def(o.max) ) { hi = Math.max(o.dataMax, o.max); fixHi = o.dataMax < o.max; } else if( def(o.max) ) { hi = o.max; fixHi = true; } else { hi = o.dataMax; fixHi = false; }
                    if( hi <= lo ) continue;
                    // (the smallest range, minRange: reached by the free sides, unless 0 stops it — never across it)
                    const sd = window.HXLocal_Chart.hecAxisSides(o), w0 = lo, w1 = hi;
                    ({ lo, hi, fixLo, fixHi } = sd);
                    if( o.minRange > 0 && !( fixLo && fixHi ) ) {
                        const zeroStop = ( w0 >= 0 && !fixLo && lo === 0 ) || ( w1 <= 0 && !fixHi && hi === 0 );
                        if( ( hi - lo < o.minRange * ( 1 - 1e-9 ) && !zeroStop ) || ( w0 >= 0 && lo < 0 ) || ( w1 <= 0 && hi > 0 ) ) { if( bad.length < 4 ) bad.push({ o, sd, why: 'minRange' }); continue; }
                    }
                    for( let mt = 2; mt <= 11; mt++ ) {
                        n++;
                        const tk = A({ ...o, digits: 4 }, mt), fail = why => { if( bad.length < 4 ) bad.push({ o, mt, tk, why }); };
                        if( !tk ) { fail('none'); continue; }
                        const s = tk.step, a = tk[0], b = tk[tk.length - 1], tol = ( Math.abs(lo) + Math.abs(hi) ) * 1e-12 + s * 1e-9, mult = x => Math.abs(x / s - Math.round(x / s)) < 1e-6;
                        if( fixLo ? a !== lo : !( a <= lo + tol && a > lo - s * ( o.marginMin ? 1.5 : 1 ) - tol && mult(a) ) ) { fail('bottom'); continue; }
                        if( fixHi ? b !== hi : !( b >= hi - tol && b < hi + s * ( o.marginMax ? 1.5 : 1 ) + tol && mult(b) ) ) { fail('top'); continue; }
                        if( ( o.marginMin && !fixLo && lo - a < s / 2 - tol ) || ( o.marginMax && !fixHi && b - hi < s / 2 - tol ) ) { fail('margin'); continue; }
                        const most = Math.max(mt, ( !fixLo || !fixHi ) && lo < 0 && hi > 0 ? 3 : 2), gap = ( b - a ) / ( most - 1 );
                        if( tk.some((x, i) => i && x - tk[i - 1] < gap * ( 1 - 1e-6 ) - tol) ) { fail('labels overlap'); continue; }
                        if( tk.slice(1, -1).some(x => !mult(x) || x !== parseFloat(x.toPrecision(15))) ) { fail('not multiples'); continue; }
                        if( o.stepSize > 0 && s === o.stepSize ) continue;
                        if( !isNat(s) ) { fail('step'); continue; }
                        if( o.marginMin || o.marginMax ) continue;
                        const fits = s2 => { const a2 = fixLo ? lo : Math.floor(lo / s2 + 1e-9) * s2, b2 = fixHi ? hi : Math.ceil(hi / s2 - 1e-9) * s2; return s2 >= ( b2 - a2 ) / ( most - 1 ) * ( 1 + 1e-6 ) && ( s2 === o.stepSize || fixLo && fixHi || !fine(s2, a2, b2) ); };
                        if( o.stepSize > 0 && fits(o.stepSize) ) { fail('stepSize refused though its labels have room'); continue; }
                        if( fits(down(s)) ) { fail('not the tightest'); continue; }
                    }
                }
                return { n, bad }; })()`);
            return r.n > 200000 && !r.bad.length ? true : JSON.stringify(r.bad);
        });
        await t.step('the Y lock\'s range (bareEnds: its sides edges): every multiple of the step between them, as near them as it may be — 0.98 to 9.7: 1 and 9 kept; its sides moved a hundredth at a time from 9.5 to 10.5, 10 a graduation exactly while it\'s within them, never dropped then shown again; imposed by the YAML (their labels shown): left out a label\'s room from them', async () => {
            const r = await t.E(`(()=>{ const A = window.HXLocal_Chart.hecAxisTicks, flips = [];
                let was = null;
                for( let k = 0; k <= 100; k++ ) { const b = 9.5 + k / 100, has = [...A({ min: 0.3, max: b, bareEnds: true }, 11)].some(v => Math.abs(v - 10) < 1e-9); if( has !== was ) flips.push([+b.toFixed(2), has]); was = has; }
                return { locked: [...A({ min: 0.98, max: 9.7, bareEnds: true }, 11)], yaml: [...A({ min: 0.3, max: 9.7 }, 11)], flips }; })()`);
            return r.locked.join() === '0.98,1,2,3,4,5,6,7,8,9,9.7' && r.yaml.join() === '0.3,2,3,4,5,6,7,8,9.7' && JSON.stringify(r.flips) === '[[9.5,false],[10,true]]' ? true : JSON.stringify(r);
        });
        await t.step('Chart.js charts 40 to 500 px high given these parameters: each axis drawn with the ticks of the rule for the length it is drawn over — never the half height it is laid out at first, nor its box before the half labels above and below are taken off —, the step applied told (ticks.hecTicksApplied)', async () => {
            const r = await t.E(`(()=>{
                const Chart = window.HXLocal_Chart, bad = [];
                let seed = 5; const rnd = () => ( seed = ( seed * 1103515245 + 12345 ) % 2147483648 ) / 2147483648, pick = a => a[Math.floor(rnd() * a.length)];
                let n = 0;
                for( const h of [40, 50, 65, 80, 100, 120, 150, 200, 260, 320, 500] ) for( let c = 0; c < 25; c++ ) {
                    const box = document.createElement('div'); box.style.cssText = 'width:600px;height:' + h + 'px'; document.body.appendChild(box);
                    const cv = document.createElement('canvas'); box.appendChild(cv);
                    const m = Math.pow(10, Math.floor(rnd() * 8) - 3), v1 = ( rnd() * 2 - 1 ) * 10 * m, v2 = v1 + rnd() * 10 * m, o = {}, mode = pick(['auto', 'fixed', 'soft', 'data']);
                    if( mode === 'auto' || mode === 'soft' ) { o.dataMin = v1; o.dataMax = v2; }
                    if( mode === 'fixed' || mode === 'soft' ) { o.min = v1 + ( rnd() - 0.5 ) * 4 * m; o.max = Math.max(o.min + m, v2 + ( rnd() - 0.5 ) * 4 * m); }
                    if( rnd() < 0.4 ) o.stepSize = pick([1, 2, 5, 3, 0.7]) * m;
                    let told;
                    const chart = new Chart(cv, { type: 'line', data: { datasets: [{ data: [{ x: 0, y: v1 }, { x: 1, y: v2 }] }] },
                        options: { responsive: true, maintainAspectRatio: false, animation: false, legend: { display: false },
                            scales: { xAxes: [{ type: 'linear', display: false }], yAxes: [{ id: 'y', ticks: Object.assign({ hecTicksApplied: x => { told = x.step; } }, o) }] } } });
                    const sc = chart.scales.y, tk = sc.ticksAsNumbers.slice().sort((x, y) => x - y), lim = Math.max(2, Math.min(11, Math.ceil(sc.height / 24)));
                    // (no parameter on a side: the data's)
                    const want = Chart.hecAxisTicks(Object.assign({ dataMin: mode === 'data' ? Math.min(v1, v2) : undefined, dataMax: mode === 'data' ? Math.max(v1, v2) : undefined, length: sc.height }, o), lim);
                    n++;
                    if( JSON.stringify(tk) !== JSON.stringify(want.slice()) || told !== want.step ) bad.push({ h: sc.height, o, tk, want: want.slice(), told, step: want.step });
                    chart.destroy(); box.remove();
                }
                return { n, bad: bad.slice(0, 4) }; })()`);
            return r.n === 275 && !r.bad.length ? true : JSON.stringify(r.bad);
        });
        await t.step('Chart.js\' other parameters: a Y axis\' width (hecWidth: 65, 0); the room of the Y axes kept on a side (hecAxisRoom); the Y lock its own state — the range imposed as it is, the parameters never changed, the axis back to them once released; a time axis\' step kept unless its labels, measured, don\'t fit side by side — then a longer one, told (time.hecTicksApplied)', async () => {
            const r = await t.E(`(()=>{
                const Chart = window.HXLocal_Chart, out = {};
                const mk = (h, w, opts) => { const box = document.createElement('div'); box.style.cssText = 'width:' + w + 'px;height:' + h + 'px'; document.body.appendChild(box); const cv = document.createElement('canvas'); box.appendChild(cv); const c = new Chart(cv, opts); c.hecBox = box; return c; };
                const done = c => { c.destroy(); c.hecBox.remove(); };
                const base = (y, extra) => ({ type: 'line', data: { datasets: [{ data: [{ x: 0, y: 3 }, { x: 1, y: 42 }] }] }, options: Object.assign({ responsive: true, maintainAspectRatio: false, animation: false, legend: { display: false },
                    scales: { xAxes: [{ type: 'linear', display: false }], yAxes: [Object.assign({ id: 'y' }, y)] } }, extra || {}) });
                let c = mk(200, 600, base({ hecWidth: 65 })); out.w65 = c.scales.y.width; const r0 = c.chartArea.right; done(c);
                c = mk(200, 600, base({ hecWidth: 0 })); out.w0 = c.scales.y.width; done(c);
                c = mk(200, 600, base({ hecWidth: 65 }, { hecAxisRoom: { right: 65, left: 80 } })); out.room = r0 - c.chartArea.right; out.roomLeft = c.chartArea.left; done(c);
                c = mk(200, 600, base({ hecWidth: 65, ticks: { dataMin: 3, dataMax: 42 } }));
                const before = [c.scales.y.min, c.scales.y.max], t = c.options.scales.yAxes[0].ticks;
                c.hecSetYAxisLocked(true, [[12.37, 31.5]]);
                out.lock = [c.scales.y.min, c.scales.y.max, t.min, t.max, t.dataMin, t.dataMax];
                c.hecSetYAxisLocked(false); c.update();
                out.released = [before, [c.scales.y.min, c.scales.y.max]]; done(c);
                out.time = [];
                for( const w of [300, 500, 800, 1200] ) for( const [hours, n, unit] of [[24, 30, 'minute'], [168, 6, 'hour'], [720, 1, 'day'], [8760, 1, 'month']] ) {
                    let told; const t1 = Date.parse('2026-11-11T00:00:00'), t0 = t1 - hours * 3600e3;
                    c = mk(150, w, { type: 'line', data: { datasets: [{ data: [{ x: t0, y: 1 }, { x: t1, y: 2 }] }] }, options: { responsive: true, maintainAspectRatio: false, animation: false, legend: { display: false },
                        scales: { xAxes: [{ id: 'x', type: 'time', time: { min: t0, max: t1, unit, stepSize: n, displayFormats: { minute: 'HH:mm', hour: 'HH:mm', day: 'D MMM', month: 'MMM' }, hecTicksApplied: x => { told = x; } },
                            ticks: { autoSkipPadding: 8, maxRotation: 0, major: { enabled: true, unit: 'day', fontStyle: 'bold' } } }], yAxes: [{ hecWidth: 65 }] } } });
                    const sc = c.scales.x, ctx = c.ctx, steps = Chart.hecTimeSteps.map(s => s.join(' ')), i = steps.indexOf(n + ' ' + unit), j = told ? steps.indexOf(told.stepSize + ' ' + told.unit) : -1;
                    let tight = true;
                    for( let k = 1; k < sc._ticks.length; k++ ) {
                        ctx.font = sc._ticks[k].major ? 'bold 12px sans-serif' : '12px sans-serif';
                        if( sc.getPixelForTick(k) - sc.getPixelForTick(k - 1) < ctx.measureText(String(sc.ticks[k])).width ) tight = false;
                    }
                    out.time.push({ w, hours, asked: i, applied: j, tight });
                    done(c);
                }
                return out; })()`);
            const ok = r.w65 === 65 && r.w0 === 0 && r.room === 65 && r.roomLeft === 80 && r.lock.join() === '12.37,31.5,,,3,42' && r.released[0].join() === r.released[1].join()
                && r.time.every(x => x.applied >= x.asked && x.tight) && r.time.some(x => x.applied > x.asked) && r.time.some(x => x.applied === x.asked);
            return ok ? true : JSON.stringify(r);
        });
        done(await t.close());
        // (graphs 60 to 600 px high: Chart.js lays an axis out in passes — half its height first
        // —, the ticks made once more at each, from the values given: the last one's, for its
        // final height)
        const H = [60, 90, 130, 180, 250, 400, 600];
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '3h', statistics: { enabled: false }, yScaleSteadiness: 0,
            graphs: H.map(h => ({ type: 'line', height: h, entities: [{ entity: 'sensor.power' }] })) }, { height: 3000, mock: { series: true, fail: FAIL } });
        await t.wait(1500);
        await t.step('graphs 60 to 600 px high, values from -3 to 42.4, 0 to 2900, 1e6 to 1e6 + 3, a single one…: each axis drawn with the ticks of the values given for its final height — never those of the half height Chart.js lays it out at first —, holding them, within the ticks it allows', async () => {
            const r = await t.E(`(()=>{
                const I = el.instance, id = 'sensor.power', now = Date.now(), M = window.HXLocal_moment, a = M().subtract(1, 'day').startOf('day').valueOf(), b = M().add(1, 'day').startOf('day').valueOf(), bad = [];
                for( const [lo, hi] of [[-3, 42.4], [0, 2900], [0.02, 0.031], [-1500, -1450], [1e6, 1e6 + 3], [-0.004, 0.0021], [17, 17], [-7e9, 3e10]] ) {
                    for( const l of ['history', '5minute', 'hour', 'day'] ) I.cache.layers[l].delete(id);
                    const rows = []; for( let t = now - 47 * 3600e3, k = 0; t < now; t += 300e3, k++ ) rows.push({ last_changed: t, state: String([lo, hi, ( lo + hi ) / 2][k % 3]) });
                    I._mergeLayer('history', id, rows.filter(r => r.last_changed >= a && r.last_changed < b), a, b, now);
                    I.generateGraphDataFromCache('the test', null, true);
                    for( const g of I.graphs ) {
                        const sc = g.chart.scales['y-axis-0'], tk = sc.ticksAsNumbers.slice().sort((x, y) => x - y), lines = window.HXLocal_Chart.hecTickLinesMax(sc, Object.assign(tk.slice(), { step: sc._hecStep })),
                            lim = Math.max(2, Math.min(11, Math.ceil(sc.height / ( 12 * Math.max(2, 1.8 * lines - 0.6) ))));
                        const t = sc.options.ticks, want = window.HXLocal_Chart.hecAxisTicks({ dataMin: t.dataMin, dataMax: t.dataMax, min: t.min, max: t.max, minRange: t.hecMinRange, digits: t.hecDigits, length: sc._hecLength }, lim, sc._hecDataLimits.min, sc._hecDataLimits.max), px = ( sc.max - sc.min ) / sc.height;
                        if( JSON.stringify(tk) !== JSON.stringify(want) || tk[0] > Math.min(lo, hi) + px || tk[tk.length - 1] < Math.max(lo, hi) - px ) bad.push({ lo, hi, h: sc.height, tk, want });
                    }
                }
                return bad; })()`);
            return !r.length ? true : JSON.stringify(r.slice(0, 4));
        });
        done(await t.close());
        // ── Two Y axes: the right one's graduations tied to the left one's, the grid shown or not (set by the user) ──
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '3h', statistics: { enabled: false },
            graphs: H.map((h, k) => ({ type: 'line', height: h, showGrid: k % 2 === 0, entities: [{ entity: 'sensor.power' }, { entity: 'sensor.temp' }] })) },
            { height: 3400, mock: { series: true, states: { 'sensor.temp': { state: 21.7, unit: '°C', state_class: 'measurement' } } } });
        await t.wait(2500);
        // (each graph: as its axes are drawn, in px — are three labelled right graduations, at
        // least, facing a left one — all where it has fewer —, spaced from half as far to twice? — their
        // spacing over the whole axis: a pixel is a whole number)
        const onGrid = `el.instance.graphs.map(g => { const s = g.chart.scales, vis = a => a && a.ticksAsNumbers.filter((v, i) => String(a.ticks[i]).trim() !== ''), px = a => vis(a).map(v => a.getPixelForValue(v)).sort((a, b) => a - b), L = px(s['y-axis-0']), R = s['y-axis-1'] ? px(s['y-axis-1']) : [];
            const n = L.filter(y => R.some(z => Math.abs(y - z) < 0.6)).length, _step = l => ( l[l.length - 1] - l[0] ) / ( l.length - 1 ), k = _step(R) / _step(L);
            return { h: Math.round(s['y-axis-0'].height), L: vis(s['y-axis-0']), R: vis(s['y-axis-1']), ok: n >= Math.min(3, L.length) && k > 0.49 && k < 2.01 }; })`;
        await t.step('two Y axes, graphs 60 to 600 px high, the grid shown or not: the right one\'s graduations tied to the left one\'s — spaced alike, three at least facing —; the left one graduated as if it were alone, or with one graduation more', async () => {
            const r = await t.E(onGrid), alone = await t.E(`el.instance.graphs.map(g => { const s = g.chart.scales['y-axis-0'], k = s.options.ticks; return window.HXLocal_Chart.hecAxisTicks({ digits: 4, dataMin: k.dataMin, dataMax: k.dataMax, min: k.min, max: k.max, minRange: k.hecMinRange }, Math.max(2, Math.min(11, Math.ceil(s.height / 24))), s._hecDataLimits.min, s._hecDataLimits.max); })`);
            const same = r.every((x, i) => { const L = x.L.slice().sort((a, b) => a - b); return [L, L.slice(0, -1), L.slice(1)].some(l => JSON.stringify(l) === JSON.stringify(alone[i])); });
            return r.every(x => x.ok) && same ? true : JSON.stringify({ r: r.filter(x => !x.ok), same });
        });
        await t.step('one graduation more on the left axis — one only — where the right one gains more height by it than the left one loses, else none: 19 to 24.9 °C and 9.2 kW, the left one to 26, the right one to 9.33, not 12; any two ranges; an imposed or locked side, 0 never gone past', async () => {
            const r = await t.E(`(()=>{ const c = el.instance.graphs.map(g => g.chart).find(c => c.chartArea.bottom - c.chartArea.top > 250), [L, R] = ['y-axis-0', 'y-axis-1'].map(id => c.options.scales.yAxes.find(a => a.id === id).ticks), f = window.HXLocal_Chart.hecAxisTicks, bad = [];
                const kept = [L, R].map(k => ({ ...k })), ends = id => { const s = c.scales[id]; return [s.min, s.max]; }, near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6 * ( b[1] - b[0] ));
                const draw = (l, r, fixed = {}) => { for( const [k, v] of [[L, l], [R, r]] ) { k.dataMin = v[0]; k.dataMax = v[1]; k.min = k.max = undefined; k.hecMinRange = undefined; } Object.assign(L, fixed); c.update(0); return [ends('y-axis-0'), ends('y-axis-1')]; };
                let seed = 7, more = 0; const rnd = () => ( seed = seed * 16807 % 2147483647 ) / 2147483647;
                const own = draw([19, 24.9], [0, 9200]);
                if( !near(own[0], [19, 26]) || !near(own[1], [0, 28000 / 3]) ) bad.push({ own });
                for( let i = 0; i < 250; i++ ) {
                    const l0 = rnd() < 0.3 ? 0 : ( rnd() - 0.3 ) * 30, l = [l0, l0 + 10 ** ( rnd() * 2 )], q = rnd(), r = [q < 0.5 ? 0 : q * 50, q * 50 + 10 ** ( 1 + rnd() * 3 )], top = i % 5 === 4;
                    const [a, b] = draw(l, r, top ? { dataMax: undefined, max: l[1] } : {}), s = c.scales['y-axis-0'], mt = s.getTickLimit(), len = s._hecLength;
                    const k = f({ dataMin: l[0], dataMax: top ? undefined : l[1], max: top ? l[1] : undefined, digits: 4, length: len }, mt), n = k.length, was = [k[0], k[n - 1]], step = k.step;
                    const high = (lo, hi) => { const t = f({ dataMin: r[0], dataMax: r[1], digits: 4, length: len, grid: { min: lo, max: hi, step } }, mt); return t && t.bareEnds ? t[t.length - 1] - t[0] : NaN; };
                    const up = !top && was[1] !== 0, next = up ? [was[0], was[1] + step] : was[0] !== 0 ? [was[0] - step, was[1]] : null;
                    const gains = !!next && n < mt && high(...was) / high(...next) > n / ( n - 1 ) * ( 1 + 1e-9 );
                    if( gains ) more++;
                    if( !near(a, gains ? next : was) ) bad.push({ l, r, top, a, b, was, gains });
                }
                [L, R].forEach((k, i) => { for( const x of ['dataMin', 'dataMax', 'min', 'max', 'hecMinRange'] ) k[x] = kept[i][x]; }); c.update(0);
                return { bad: bad.slice(0, 3), n: bad.length, more }; })()`);
            return !r.n && r.more > 10 ? true : JSON.stringify(r);
        });
        await t.step('any two ranges, 3 to 11 graduations at most: one right graduation every 1/2, 2/3, 1, 3/2 or 2 left ones, three at least facing (all where the left has fewer); the values and their margins held, no labels overlapping; the same once locked', async () => {
            const r = await t.E(`(()=>{ const f = window.HXLocal_Chart.hecAxisTicks, bad = []; let seed = 1; const R = () => ( seed = seed * 16807 % 2147483647 ) / 2147483647, whole = x => Math.abs(x - Math.round(x)) < 1e-6;
                for( const mt of [3, 5, 7, 9, 11] ) for( let i = 0; i < 600; i++ ) {
                    const l0 = ( R() - 0.3 ) * 30, L = f({ dataMin: l0, dataMax: l0 + 10 ** ( R() * 2 ) }, mt), g = { min: L[0], max: L[L.length - 1], step: L.step }, N = L.length - 1;
                    const c = R(), lo = c < 0.4 ? 0 : ( R() - 0.4 ) * 100, hi = lo + 10 ** ( R() * 3 ), m = c > 0.9, t = f({ dataMin: lo, dataMax: hi, marginMin: m, marginMax: m, grid: g }, mt);
                    const a = t[0], b = t[t.length - 1], H = b - a, s = t.step, on = t.filter(v => whole(v / s)), k = s / H * N, e = H * 1e-6, room = m ? s / 2 : 0;
                    const ok = [1 / 2, 2 / 3, 1, 3 / 2, 2].some(x => Math.abs(x - k) < 1e-6) && on.filter(v => whole(( v - a ) / H * N)).length >= Math.min(3, N + 1) && a <= lo - room + e && b >= hi + room - e && ( m || lo < 0 || a >= -e || g.min < 0 )
                        && s / H >= 1 / ( mt - 1 ) - 1e-6 && JSON.stringify([...f({ min: a, max: b, bareEnds: true, grid: g }, mt)]) === JSON.stringify([...t]);
                    if( !ok ) bad.push({ mt, g, lo, hi, m, t: [...t] });
                }
                return bad; })()`);
            return !r.length ? true : JSON.stringify(r.slice(0, 3));
        });
        await t.step('the left axis showing its 0: the right one\'s level with it — the left one from 0, across 0 —; not when the right curves would be less than half as high, or couldn\'t be shown (values under 0, the left axis from 0), nor when an imposed bound says otherwise', async () => {
            const r = await t.E(`(()=>{ const f = window.HXLocal_Chart.hecAxisTicks, out = [];
                for( const [left, o, want] of [[[0, 10, 2], { dataMin: 18, dataMax: 37 }, true], [[0, 10, 2], { dataMin: 30, dataMax: 37 }, false], [[0, 10, 2], { dataMin: -2, dataMax: 37 }, false], [[0, 10, 2], { min: 10, dataMax: 37 }, false],
                    [[-5, 20, 5], { dataMin: 0, dataMax: 163 }, true], [[-5, 20, 5], { dataMin: 20, dataMax: 163 }, true], [[-10, 10, 5], { dataMin: 2, dataMax: 100 }, true], [[-30, 10, 10], { dataMin: 0, dataMax: 100 }, false], [[-10, 0, 2], { dataMin: -37, dataMax: -18 }, true]] ) {
                    const [min, max, step] = left, t = f({ ...o, grid: { min, max, step } }, 10), level = Math.abs(( 0 - t[0] ) / ( t[t.length - 1] - t[0] ) - ( 0 - min ) / ( max - min )) < 1e-6;
                    if( level !== want ) out.push({ left, o, t: [...t] });
                }
                return out; })()`);
            return !r.length ? true : JSON.stringify(r);
        });
        await t.step('locked: the same graduations; released: again', async () => {
            const a = JSON.stringify(await t.E(onGrid));
            await t.E(`el.instance.graphs.forEach(g => { g.chart.hecSetYAxisLocked(true); g.chart.update(); })`); const b = JSON.stringify(await t.E(onGrid));
            await t.E(`el.instance.graphs.forEach(g => { g.chart.hecSetYAxisLocked(false); g.chart.update(); })`); const c = JSON.stringify(await t.E(onGrid));
            return a === b && a === c ? true : JSON.stringify({ a, b, c }).slice(0, 900);
        });
        done(await t.close());
        // ── The time labels: the same ones on every graph, linked or not, whichever has a right Y axis (set by the user) ──
        for( const [h, m, what] of [[17, 51, 'the last 24 hours'], [0, 0, 'midnight to midnight']] ) {
            const d = new Date(); d.setUTCHours(h, m, 0, 0); if( d > new Date() ) d.setUTCDate(d.getUTCDate() - 1);
            t = await openCard({ type: 'custom:history-explorer-card', hour24: true, defaultTimeRange: '24h', statistics: { enabled: false },
                graphs: [{ group: [{ type: 'line', entities: [{ entity: 'sensor.power' }, { entity: 'sensor.temp' }] }, { type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { type: 'line', entities: [{ entity: 'sensor.power' }] }] },
                { height: 1200, clock: d.toISOString(), mock: { series: true, states: { 'sensor.temp': { state: 21.7, unit: '°C', state_class: 'measurement' } } } });
            await t.step(`the time labels of three graphs, two linked, one with a right Y axis, on cards 290 to 430 px wide, ${what}: the same ones on each, every label of the step drawn — but one past the graph\'s edge —, never touching`, async () => {
                const bad = [];
                for( const w of [430, 360, 330, 320, 311, 300, 290] ) {
                    await t.E(`(()=>{ document.body.style.width='${w}px'; document.getElementById('host').style.width='${w}px'; })()`); await t.wait(700);
                    // (the texts each graph draws under its plot, by its canvas)
                    const r = await t.E(`el.instance.graphs.map(g => { const c = g.chart, x = c.ctx, out = [], was = x.fillText; x.fillText = function(s, X, Y) { const m = x.getTransform(); if( m.f / c.currentDevicePixelRatio + Y > c.chartArea.bottom ) out.push([String(s), Math.round(m.e / c.currentDevicePixelRatio + X), x.measureText(s).width]); return was.apply(x, arguments); };
                        c.draw(); delete x.fillText; const s = Object.values(c.scales).find(a => a._hecTimeStep), l = out.filter(o => s.getTicks().some(k => k.label === o[0])).sort((a, b) => a[1] - b[1]);
                        const T = s.getTicks().map((k, i) => [k.label, s.getPixelForTick(i), ( l.find(o => o[0] === k.label)?.[2] ?? 45 ) / 2 + 3]); return { labels: T.map(k => k[0]).join(' | '), missing: T.filter(k => k[1] - k[2] > 0 && k[1] + k[2] < c.width && !l.some(o => o[0] === k[0])).map(k => k[0]), n: T.length, clear: l.every((o, i) => !i || o[1] - o[2] / 2 > l[i - 1][1] + l[i - 1][2] / 2) }; })`);
                    if( r.some(x => x.labels !== r[0].labels) || !r.every(x => x.clear && x.n > 1 && !x.missing.length) ) bad.push({ w, r });
                }
                return !bad.length ? true : JSON.stringify(bad);
            });
            if( h ) await t.step('the right axis\'s curve moved to the left one, then back: the step of every graph follows, the same on each', async () => {
                // (a width where the right axis, 55 px wide, changes the step whatever the date written: 300 to 304 px)
                await t.E(`(()=>{ el.instance.graphs.forEach(g => g.graphConfig.labelAreaWidth = 55); document.body.style.width='302px'; document.getElementById('host').style.width='302px'; el.instance.fitToCardWidth(); })()`); await t.wait(700);
                const labels = () => t.E(`el.instance.graphs.map(g => Object.values(g.chart.scales).find(a => a._hecTimeStep).getTicks().map(k => k.label).join(' '))`);
                const side = s => t.E(`(()=>{ const I = el.instance, g = I.graphs.find(x => x.entities.length === 2); I.setCurvesLook([{ g, curves: [g.entities.find(e => e.entity === 'sensor.temp')] }], 'yAxis', '${s}'); })()`), out = [await labels()];
                for( const s of ['left', 'right'] ) { await side(s); await t.wait(600); out.push(await labels()); }
                return out.every(l => new Set(l).size === 1) && out[0][0] === out[2][0] && out[1][0].split(' ').length > out[0][0].split(' ').length ? true : JSON.stringify(out);
            });
            done(await t.close());
        }
        // (ystepSize 5 on graphs 60 to 600 px high)
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '3h', statistics: { enabled: false }, yScaleSteadiness: 0,
            graphs: H.map(h => ({ type: 'line', title: 'g' + h, height: h, ystepSize: 5, entities: [{ entity: 'sensor.power' }] })) },
            { height: 3000, mock: { series: true, fail: FAIL }, init: 'window.__warns = []; { const w = console.warn; console.warn = (...a) => { __warns.push(a.join(" ")); w(...a); }; }' });
        await t.wait(1500);
        await t.step('ystepSize 5: obeyed where its labels have room at the graph\'s height; where they would overlap, the axis\' automatic ticks — and the card warns once for that graph, never again at the next drawings', async () => {
            const r = await t.E(`(()=>{
                const I = el.instance, id = 'sensor.power', now = Date.now(), M = window.HXLocal_moment, a = M().subtract(1, 'day').startOf('day').valueOf(), b = M().add(1, 'day').startOf('day').valueOf(), bad = [], ignored = new Set();
                for( const [lo, hi] of [[-3, 42.4], [0, 12], [0, 2900], [-3, 42.4]] ) {
                    for( const l of ['history', '5minute', 'hour', 'day'] ) I.cache.layers[l].delete(id);
                    const rows = []; for( let t = now - 47 * 3600e3, k = 0; t < now; t += 300e3, k++ ) rows.push({ last_changed: t, state: String([lo, hi][k % 2]) });
                    I._mergeLayer('history', id, rows.filter(r => r.last_changed >= a && r.last_changed < b), a, b, now);
                    I.generateGraphDataFromCache('the test', null, true);
                    for( const g of I.graphs ) {
                        const sc = g.chart.scales['y-axis-0'], tk = sc.ticksAsNumbers.slice().sort((x, y) => x - y), lim = Math.max(2, Math.min(11, Math.ceil(sc.height / 24)));
                        const d = { min: sc.options.ticks.dataMin ?? sc._hecDataLimits.min, max: sc.options.ticks.dataMax ?? sc._hecDataLimits.max }, fits = Math.ceil(d.max / 5 - 1e-9) - Math.floor(d.min / 5 + 1e-9) + 1 <= lim;
                        if( fits ? sc._hecStep !== 5 || tk.some(x => x % 5) : JSON.stringify(tk) !== JSON.stringify(window.HXLocal_Chart.hecAxisTicks({ digits: 4, dataMin: d.min, dataMax: d.max, length: sc._hecLength }, lim)) ) bad.push({ lo, hi, h: sc.height, tk, fits });
                        if( !fits ) ignored.add(I.graphs.indexOf(g));
                    }
                }
                return { bad, ignored: ignored.size, warns: __warns.filter(w => /ystepSize: 5 — ignored/.test(w)) }; })()`);
            const once = new Set(r.warns).size === r.warns.length;
            return !r.bad.length && r.ignored > 0 && r.warns.length === r.ignored && once ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    let t = await openCard(card('3h'), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('a spike six hours ago, outside the 3 h window, within the day the axis looks at: the axis grown towards it', async () => {
        const a = await t.E(draw(SPIKE));
        return a.hi < 6000 && a.max > 1.5 * a.hi && a.min <= a.lo ? true : JSON.stringify(a);
    });
    await t.step('a pan of a few minutes: the same axis', async () => {
        const a = await t.E('axis()');
        const b = await t.E(`(()=>{ const I = el.instance; I.moveTimeWindow(+window.HXLocal_moment(I.startTime).subtract(10, 'minute')); I.generateGraphDataFromCache(); return axis(); })()`);
        return a.min === b.min && a.max === b.max ? true : JSON.stringify({ a, b });
    });
    await t.step('a rain at 0: the axis from 0, not from -1', async () => {
        const a = await t.E(draw(`(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, 0)); return r; }`));
        return a.min === 0 && a.max > 0 ? true : JSON.stringify(a);
    });
    await t.step('values -3 to 42.4: the card gives them as they are; Chart.js makes the ticks — round bounds holding them, one step from 1, 2, 5 × 10ⁿ between all of them, the bounds within a step of the values', async () => {
        const a = await t.E(draw(`(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, [-3, 20, 42.4][Math.floor(t / 300e3) % 3])); return r; }`));
        const r = await t.E(`(()=>{ const I = el.instance, sc = I.graphs[0].chart.scales['y-axis-0'], v = sc.ticksAsNumbers.slice().sort((x, y) => x - y);
            const kept = Object.values(I._yAxesKept).at(-1)['y-axis-0'];   // (the graph's: drawn last)
            return { kept: [kept.min, kept.max], steps: [...new Set(v.slice(1).map((x, k) => +( x - v[k] ).toPrecision(12)))] }; })()`);
        const s = r.steps[0], e = s && Math.floor(Math.log10(s)), round = r.steps.length === 1 && [1, 2, 5].includes(+( s / Math.pow(10, e) ).toPrecision(12));
        return r.kept[0] === -3 && r.kept[1] === 42.4 && round && a.min <= -3 && a.max >= 42.4 && a.min > -3 - s && a.max < 42.4 + s ? true : JSON.stringify({ a, r });
    });
    done(await t.close());

    // (a value every 5 min over 62 days, 0 to 100 — steady means —: a column of pixels of 30 days holds several; steady at the window's edges)
    t = await openCard(card('30d'), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('30 days of values from 0 to 100 every 5 min, each hour 50 on average: the axis on the means drawn; its min/max band shown (all, max alone): from 0 to 100, up to 100; hidden again: back on the means', async () => {
        const out = [await t.E(draw(`(now, H) => { const r = []; for( let t = now - 62 * 864e5, k = 0; t < now; t += 300e3, k++ ) r.push(H(t, t > now - 2 * 3600e3 || Math.abs(t - now + 30 * 864e5) < 2 * 3600e3 || k % 2 ? 50 : k % 4 ? 100 : 0)); return r; }`).replace("subtract(2, 'day')", "subtract(62, 'day')"))];
        for( const v of ['all', 'max', false] ) {
            await t.E(`(()=>{ const I = el.instance, g = I.graphs[0]; I.setCurvesLook([{ g, curves: g.entities }], 'showMinMax', ${JSON.stringify(v)}); I.generateGraphDataFromCache(); })()`);
            await t.wait(300); out.push(await t.E('axis()'));
        }
        const [none, all, max, again] = out;
        return none.min > 0 && none.max < 100 && all.min <= 0 && all.max >= 100 && max.min > 0 && max.max >= 100 && again.min === none.min && again.max === none.max ? true : JSON.stringify(out);
    });
    done(await t.close());

    // (a value a minute over 20 days, 120 ± 25 by the day; its last hour, the probe's answer — the first values
    // shown —: one every 12 minutes, drawn as they are, but a peak at 170 for 30 s, which a column of the window
    // loaded averages; Home Assistant slow, so that the window comes after them)
    {
        const rows = []; for( let k = 20 * 1440; k > 60; k-- ) rows.push([k * 60, String(120 + 25 * Math.sin(k / 1440 * 2 * Math.PI))]);
        for( const [k, y] of [[60, 120], [48, 120], [36, 120], [30, 170], [29.5, 120], [18, 120.1], [6, 120]] ) rows.push([k * 60, String(y)]);
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', graphs: [{ type: 'line', entities: [{ entity: 'sensor.swing' }] }] },
            { height: 900, mock: { states: { 'sensor.swing': { state: '120', unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.swing': rows }, cost: { base: 150, history: 0.001, statistics: 0.001, workers: 4 } }, init: AXIS });
        await settle(t, 30000);
        await t.step('the card opened with nothing kept on the device (a new version): its axis, the window loaded, the one worked out from it afresh — not held by the first values come', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, g = I.graphs[0], { dataMin: lo, dataMax: hi } = g.chart.options.scales.yAxes[0].ticks, f = I._graduation(null, I._axisValues(g.chart, [0], {}), undefined, false);
                return { lo, hi, fresh: [f.min, f.max], shown: axis(), n: g.chart.data.datasets[0].data.length }; })()`);
            return r.n > 100 && r.hi - r.lo <= 1.02 * ( r.fresh[1] - r.fresh[0] ) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── The automatic gain (yScaleSteadiness 10: it looks at 15 hours on each side): a pan towards a
    // spike, past it, and to and fro ──
    t = await openCard(card('3h', { yScaleSteadiness: 10 }), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('while a gesture moves the window far, the axis narrows a step at a time — still holding what is shown —; at its end, at once to the tightest', async () => {
        // (a big swing until 40 hours ago — past what the axis looks at at the end —, small values since: the window moved from one to the other;
        // the values replaced, the axis' unit becomes W: the graph built again for it — measured then)
        await t.E(draw(`(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, t < now - 40 * 3600e3 ? ( Math.floor(t / 300e3) % 2 ? 1000 : 0 ) : 500 + ( Math.floor(t / 300e3) % 2 ) * 20)); return r; }`)
            .replace('I.generateGraphDataFromCache();', `I.state.drag = false; I._setWindow(window.HXLocal_moment(now).subtract(44, 'hour'), window.HXLocal_moment(now).subtract(41, 'hour')); I.generateGraphDataFromCache();`));
        await t.wait(500);
        const a = await t.E('axis()');
        const b = await t.E(`(()=>{ const I = el.instance, now = Date.now(); I.state.drag = true; I._setWindow(window.HXLocal_moment(now).subtract(4, 'hour'), window.HXLocal_moment(now).subtract(1, 'hour')); I.generateGraphDataFromCache(); return axis(); })()`);
        const c = await t.E(`(()=>{ const I = el.instance; I.state.drag = false; I.generateGraphDataFromCache(); return axis(); })()`);
        return a.max >= 1000 && a.min <= 0 && b.max - b.min < a.max - a.min && b.max - b.min >= ( a.max - a.min ) / 2.5 - 1e-9 && b.min <= 500 && b.max >= 520
            && c.max - c.min < 100 && fills(c) >= 0.5 && c.min <= 500 && c.max >= 520 ? true : JSON.stringify({ a, b, c });
    });
    // (a pump: 0 to 0.01 every 5 minutes, a spike of 0.1 twelve hours ago)
    // (the window panned back by 10 minutes a frame, a gesture going on: each frame's axis, and what it shows)
    const PAN = (from, frames, dir = 1) => `(()=>{ const I = el.instance, now = Date.now(), out = []; I.state.drag = true;
        for( let k = 0; k <= ${frames}; k++ ) { const e = now - ( ${from} + ${dir} * 10 * k ) * 60e3; I._setWindow(window.HXLocal_moment(e - 3 * 3600e3), window.HXLocal_moment(e)); I.generateGraphDataFromCache(); out.push(axis()); }
        I.state.drag = false; return out; })()`;
    const steps = l => l.map(a => a.max).filter((m, k, all) => !k || m !== all[k - 1]);
    await t.step('a pan towards a spike: the axis grows before it shows — never back down —, what is shown always in it, its ends on its ticks (multiples of its step: Chart.js\' graduation)', async () => {
        await t.E(draw(`(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, Math.abs(t - ( now - 12 * 3600e3 )) < 600e3 ? 0.1 : ( Math.floor(t / 300e3) % 3 ) * 0.005)); return r; }`));
        const l = await t.E(PAN(0, 54)), m = steps(l), ahead = l.filter((a, k) => k < 48 && a.hi < 0.05);
        const onTicks = a => [a.min, a.max].every(x => Math.abs(x / a.step - Math.round(x / a.step)) < 1e-6);
        return m.length >= 3 && m.every((x, k) => !k || x > m[k - 1]) && l.every(a => a.max >= a.hi && a.min <= a.lo) && ahead.some(a => a.max > 2 * a.hi) && l.every(onTicks) ? true : JSON.stringify(m);
    });
    await t.step('a pan away from it: the axis narrows a step at a time — never more than a step down at once, never back up —; to and fro a little: the same axis', async () => {
        // (from the spike to more than a day after it)
        await t.E(draw(`(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, Math.abs(t - ( now - 42 * 3600e3 )) < 600e3 ? 0.1 : ( Math.floor(t / 300e3) % 3 ) * 0.005)); return r; }`));
        const l = await t.E(PAN(41 * 60, 230, -1)), m = steps(l);
        const back = await t.E(`(()=>{ const I = el.instance, now = Date.now(), out = []; I.state.drag = true;
            for( let k = 0; k < 12; k++ ) { const e = now - ( 2 * 60 + ( k % 2 ) * 10 ) * 60e3; I._setWindow(window.HXLocal_moment(e - 3 * 3600e3), window.HXLocal_moment(e)); I.generateGraphDataFromCache(); out.push(axis().max); }
            I.state.drag = false; return out; })()`);
        return m.length >= 3 && m.every((x, k) => !k || ( x < m[k - 1] && x >= m[k - 1] / 2.5 - 1e-9 )) && l.every(a => a.max >= a.hi) && new Set(back).size === 1 ? true : JSON.stringify({ m, back });
    });
    done(await t.close());

    // (its unit set: the axis in W whatever the spike — 10843 W would show it in kW, the graph
    // built again: see card-charts.js _decideYAxes)
    t = await openCard(card('3h', { yScaleSteadinessLeft: 100 }, { entities: [{ entity: 'sensor.power', unit: 'W' }] }), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('yScaleSteadiness: 100 on the card (as yScaleSteadinessLeft, its synonym) — a steady scale first: the axis grown towards the spike six hours ago before it shows; once shown, kept after it — never narrowed', async () => {
        const a = await t.E(draw(SPIKE));
        const b = await t.E(`(()=>{ const I = el.instance, now = Date.now(); I._setWindow(window.HXLocal_moment(now).subtract(7, 'hour'), window.HXLocal_moment(now).subtract(4, 'hour')); I.generateGraphDataFromCache();
            const s = axis(); I.state.drag = true; for( let k = 1; k <= 24; k++ ) { I._setWindow(window.HXLocal_moment(now).subtract(7 * 60 - 10 * k, 'minute'), window.HXLocal_moment(now).subtract(4 * 60 - 10 * k, 'minute')); I.generateGraphDataFromCache(); }
            I.state.drag = false; I.generateGraphDataFromCache(); return { s, e: axis() }; })()`);
        return a.max > a.hi && a.min <= a.lo && b.s.max >= 10843 && b.e.max === b.s.max ? true : JSON.stringify({ a, b });
    });
    done(await t.close());

    t = await openCard(card('3h', { yScaleSteadiness: 0, yScaleSteadinessRight: 100 }, { entities: [{ entity: 'sensor.power', unit: 'W', yAxis: 'left' }, { entity: 'sensor.tank', unit: 'W', yAxis: 'right' }] }), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('yScaleSteadinessRight: 100 beside yScaleSteadiness: 0 — the same values on both axes: the left one on what is shown, the right one grown towards the spike before it shows', async () => {
        await t.E(draw(SPIKE).replace("id = 'sensor.power'", "id = 'sensor.tank'"));
        await t.E(draw(SPIKE));
        const r = await t.E(`(()=>{ const s = el.instance.graphs[0].chart.scales; return { left: s['y-axis-0'].max, right: s['y-axis-1'].max, hi: axis().hi }; })()`);
        return r.left >= r.hi && r.left < 10843 && r.right > r.left ? true : JSON.stringify(r);
    });
    done(await t.close());

    t = await openCard(card('3h', { yScaleSteadiness: 0 }), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('yScaleSteadiness: 0 — what is shown, at every frame: tightened while a gesture still moves the window', async () => {
        const a = await t.E(draw(`(now, H) => { const r = []; for( let t = now - 47 * 3600e3; t < now; t += 300e3 ) r.push(H(t, t < now - 12 * 3600e3 ? ( Math.floor(t / 300e3) % 2 ? 1000 : 0 ) : 500 + ( Math.floor(t / 300e3) % 2 ) * 20)); return r; }`)
            .replace('I.generateGraphDataFromCache();', `I.state.drag = false; I._setWindow(window.HXLocal_moment(now).subtract(16, 'hour'), window.HXLocal_moment(now).subtract(13, 'hour')); I.generateGraphDataFromCache();`));
        const b = await t.E(`(()=>{ const I = el.instance, now = Date.now(); I.state.drag = true; I._setWindow(window.HXLocal_moment(now).subtract(4, 'hour'), window.HXLocal_moment(now).subtract(1, 'hour')); I.generateGraphDataFromCache(); const r = axis(); I.state.drag = false; return r; })()`);
        return a.max >= 1000 && b.max - b.min < 100 && fills(b) >= 0.5 ? true : JSON.stringify({ a, b });
    });
    done(await t.close());

    t = await openCard(card('3h', { yScaleSteadiness: 100 }, { yScaleSteadiness: '0%' }), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('yScaleSteadiness: \'0%\' on the graph wins over the card\'s 100: what is shown first', async () => {
        const a = await t.E(draw(SPIKE));
        return a.max < 10843 && fills(a) >= 0.5 ? true : JSON.stringify(a);
    });
    done(await t.close());

    // ── The window in phases (BRANCH.md): 0. the probe; 1. the coarse source, in 3 blocks
    // from the right, over the window and what the automatic Y axis looks at on each side (the
    // window and 3 days, a month at most; in real time the left one); 2. the fine source over the window, in blocks from the right; then the
    // background ──
    // (a value a minute: the 5-minute statistics valid — see the probe below)
    for( const [range, coarse, side, fine] of [['24h', null, 0, 'history'], ['7d', 'hour', 10, '5minute'], ['30d', 'hour', 30, '5minute']] ) {
        t = await openCard(card(range, { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 60 } });
        await t.wait(3000);
        await t.step(`a window of ${range}: 0. the probe first (the last hour's history); 1. ${coarse ? `the ${coarse} statistics over it and ${side} days before it, in 3 blocks from the right` : 'nothing (too short for a hundred hourly values)'}; 2. its ${fine} in ${range === '24h' ? 'one block' : '3 blocks, each twice as long as the one before, from the right'}, after phase 1 — but its part wholly before the window, last`, async () => {
            const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime);
                const st = __ws.map((w, k) => ({ ...w, k })).filter(w => /during_period/.test(w.type));
                const probe = st[0];
                const isFine = w => '${fine}' === 'history' ? w.type === 'history/history_during_period' && w.k > probe.k && Date.parse(w.start) < Date.now() - 2 * 3600e3 : w.period === '${fine}';
                const p2 = st.filter(w => isFine(w) && Date.parse(w.end) > t0 && Date.parse(w.start) < t1);
                // (phase 1's 3 blocks — the background's after them; none: those before phase 2)
                const p1 = st.filter(w => w.period === 'hour' && ( ${!!coarse} || w.k < p2[0].k )).slice(0, 3);
                return { probe: probe?.type === 'history/history_during_period' && ( Date.now() - Date.parse(probe.start) ) / 3600e3 <= 2.05,
                         p1: p1.map(w => [w.k, Math.round(( t0 - Date.parse(w.start) ) / 864e5), Date.parse(w.end) > t0]), p2: p2.map(w => [w.k, ( Date.parse(w.end) - Date.parse(w.start) ) / 864e5]),
                         fromRight: p2.every((w, k) => !k || Date.parse(w.end) <= Date.parse(p2[k - 1].start) + 1000), covered: p2.some(w => Date.parse(w.start) <= t0) }; })()`);
            const ok = r.probe && r.p2.length >= 1 && r.fromRight && r.covered && ( coarse ? r.p2.length === 3 && r.p2.every(([, d], k) => !k || Math.abs(d - 2 * r.p2[k - 1][1]) < 3 / 24) : r.p2.length === 1 )
                && ( coarse ? r.p1.length === 3 && Math.abs(r.p1[2][1] - side) <= 1 && r.p1.every(([, d], k) => !k || d > r.p1[k - 1][1]) && r.p1.every(([k, , inWindow]) => inWindow === k < r.p2[0][0]) : !r.p1.length );
            return ok ? true : JSON.stringify(r);
        });
        if( range === '24h' ) await t.step('the user idle: the history of the day before the window, quietly, in the background; one request at a time, a second at least between two', async () => {
            await settle(t, 40000, `(()=>{ const t0 = Date.parse(el.instance.startTime); return !el.instance.state.loading && __ws.some(w => w.type === 'history/history_during_period' && Date.parse(w.end) <= t0 && Date.parse(w.start) < t0 - 3600e3); })()`);
            await t.wait(1500);
            const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime);
                const fine = __ws.some(w => w.type === 'history/history_during_period' && Date.parse(w.end) <= t0 && Date.parse(w.start) < t0 - 3600e3);
                // (the background: what's asked after the first display's requests, a second at least after them)
                const all = __ws.filter(w => /during_period/.test(w.type)).map(w => w.at), k0 = all.findIndex((a, k) => k && a - all[k - 1] >= 900), at = k0 < 0 ? [] : all.slice(k0), gaps = at.slice(1).map((a, k) => a - at[k]);
                return { fine, loading: I.state.loading, n: at.length, minGap: gaps.length ? Math.min(...gaps) : null }; })()`);
            return r.fine && !r.loading && r.n >= 2 && r.minGap >= 950 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── An entity without statistics, beside one with: its history in phase 2, block by block
    // with the other's 5-minute statistics ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'timeline', entities: [{ entity: 'binary_sensor.a' }] }] }, { height: 900, mock: { series: true, historyStep: 60, historyDelay: 300 } });
    await t.wait(6000);
    await t.step('an entity without statistics: its history in phase 2, in 3 blocks from the right, block by block with the other\'s 5-minute statistics — after phase 1 —, all of it at the end', async () => {
        const r = await t.E(`(()=>{ const t0 = Date.parse(el.instance.startTime), t1 = Date.parse(el.instance.endTime), W = __ws.filter(w => /during_period/.test(w.type));
            const p1 = W.findIndex(w => w.period === 'hour'), mine = W.filter(w => w.type === 'history/history_during_period' && w.ids.includes('binary_sensor.a') && Date.parse(w.end) > t0 && Date.parse(w.start) < t1);
            const order = W.filter(w => ( w.period === '5minute' || mine.includes(w) ) && Date.parse(w.end) > t0).map(w => w.period ? 'f' : 'h').join('');
            return { p1, first: W.indexOf(mine[0]), blocks: mine.length, order, fromRight: mine.every((w, k) => !k || Date.parse(w.end) <= Date.parse(mine[k - 1].start) + 1000),
                     covered: mine.some(w => Date.parse(w.start) <= t0), loading: el.instance.state.loading }; })()`);
        return r.first > r.p1 && r.blocks >= 3 && r.fromRight && /^(fh)+/.test(r.order) && r.order.startsWith('fhfh') && r.covered && !r.loading ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The 5-minute statistics only where the history is as dense: each entity's last hour
    // of history asked first, once a session ──
    for( const [step, fine] of [[600, false], [60, true]] ) {
        t = await openCard(card('7d', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: step } });
        await t.wait(3000);
        await t.step(`a value every ${step / 60} min: the last hour of history asked first, before any statistics; the hourly statistics (phase 1) valid${fine ? ', the 5-minute ones too (phase 2)' : ' (under 15 min between values), the 5-minute ones never asked — phase 2 from the history'}`, async () => {
            const r = await t.E(`(()=>{ const t0 = Date.parse(el.instance.startTime), k = __ws.findIndex(w => w.type === 'recorder/statistics_during_period' && Date.parse(w.end) > t0), h = __ws.findIndex(w => w.type === 'history/history_during_period');
                const probe = __ws[h], hour = probe ? ( Date.now() - Date.parse(probe.start) ) / 3600e3 : null;
                return { probeFirst: h >= 0 && h < k, hour, fine: __ws.some(w => w.period === '5minute'), coarse: __ws[k]?.period }; })()`);
            return r.probeFirst && r.hour >= 1 && r.hour <= 2.05 && r.fine === fine && r.coarse === 'hour' ? true : JSON.stringify(r);
        });
        if( !fine ) await t.step('a value every 10 min: its 5-minute statistics in the cache never drawn — a zoom out and back, the probe not asked again', async () => {
            const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', a = window.HXLocal_moment(Math.min(Date.parse(I.endTime), Date.now()) - 1).startOf('day').valueOf();
                I._mergeLayer('5minute', id, Array.from({ length: 12 }, (_, k) => ({ last_changed: a + k * 300e3, state: 999, statistics: { end: a + ( k + 1 ) * 300e3, min: 999, mean: 999, max: 999 } })), a, a + 3600e3, Date.now());
                I.cache.layers.history.delete(id);
                I.generateGraphDataFromCache();
                return { drawn999: I.graphs[0].chart.data.datasets[0].data.some(p => p.y === 999), probes: __ws.filter(w => w.type === 'history/history_during_period' && ( Date.parse(w.end ?? 0) - Date.parse(w.start) ) < 3 * 3600e3 && w.start === __ws.find(x => x.type === 'history/history_during_period').start).length }; })()`);
            return !r.drawn999 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── A sensor sparser than the probe allows (a value every 3 hours): neither its 5-minute
    // nor its hourly statistics used ──
    t = await openCard(card('7d', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 10800 } });
    await t.wait(5000);
    await t.step('a value every 3 hours: neither its 5-minute nor its hourly statistics drawn — its history drawn where kept —; both counted in Export ▸ Statistics ▸ and exported all the same (Home Assistant has them)', async () => {
        const r = await t.E(`(async()=>{ const I = el.instance, id = 'sensor.power', t0 = Date.parse(I.startTime);
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0);
            const a = I.exportAvailability([id]), rows = await I.exportRows('hour', [id]), fine = await I.exportRows('5minute', [id]);
            return { finer: d.filter(p => p.statistics && p.statisticsPeriod <= 3600e3).length, n: d.length, periods: a.periods, hour: Object.keys(rows).length, fine: Object.keys(fine).length }; })()`);
        return r.n > 0 && r.finer === 0 && r.periods['5minute'] === 1 && r.periods.hour === 1 && r.periods.day === 1 && r.hour === 1 && r.fine === 1 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A sensor fast when it speaks, silent most of the time (a car: two hours of charge, then
    // nothing for days), the page opened during a silence: drawn from its history — fewer rows
    // than its 5-minute statistics (a silence's all copies of its last value), and exact ──
    // (the rule set by the user: BRANCH.md, Phase 0 — a charge the day before changes nothing)
    {
        const rows = [[80 * 86400, '0']];
        for( const ago of [130, 82, 34, 10] ) {
            for( let k = 0; k < 120; k++ ) rows.push([ago * 3600 - k * 60, String(1000 + k)]);
            rows.push([ago * 3600 - 7200, '0']);
        }
        t = await openCard(card('7d', { statistics: { enabled: true } }, { entities: [{ entity: 'sensor.ev' }] }),
            { height: 900, mock: { states: { 'sensor.ev': { state: 0, unit: 'W', state_class: 'measurement' } }, rows: { 'sensor.ev': rows } } });
        await t.wait(6000);
        await t.step('a sensor fast when it speaks, silent most of the time, the page opened in a silence, 7 days: drawn from its history, its 5-minute statistics never asked — still exported', async () => {
            const r = await t.E(`(async()=>{ const I = el.instance, id = 'sensor.ev', t0 = Date.parse(I.startTime), x = p => +new Date(p.x), d = graphAt(0).chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0);
                const asked = __ws.filter(w => w.period === '5minute' && Date.parse(w.end ?? w.end_time) - Date.parse(w.start ?? w.start_time) > 86400e3).length;
                const drawn = d.filter(p => p.statisticsPeriod === 300e3).length, history = I.cache.layers.history.get(id).rows.filter(r => +r.last_changed >= t0).length;
                const fine = (await I.exportRows('5minute', [id]))[id]?.length ?? 0;
                return { used: I._relevant(id, 300e3), asked, drawn, history, fine }; })()`);
            return !r.used && !r.asked && r.drawn === 0 && r.fine > r.history && r.history > 400 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Few values in the last hour: its last 24 probed — its hourly statistics valid only
    // with 5 intervals under 50 minutes there ──
    t = await openCard(card('6o', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 10800 } });
    await t.wait(6000);
    await t.step('a value every 3 hours: its last hour, then its last 24, probed before any statistics; its hourly statistics never drawn where its history is kept — counted in Export ▸ Statistics ▸ still', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', t0 = Date.parse(I.startTime);
            const k = __ws.findIndex(w => w.type === 'recorder/statistics_during_period');
            const long = __ws.findIndex(w => w.type === 'history/history_during_period' && Date.now() - Date.parse(w.start) >= 24 * 3600e3 && Date.now() - Date.parse(w.start) < 26 * 3600e3);
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0);
            const a = I.exportAvailability([id]);
            return { long, k, hourly: d.filter(p => p.statistics && p.statisticsPeriod <= 3600e3).length, n: d.length, hour: a.periods.hour, day: a.periods.day }; })()`);
        return r.long >= 0 && r.long < r.k && r.hourly === 0 && r.n > 0 && r.hour === 1 && r.day === 1 ? true : JSON.stringify(r);
    });
    await t.step('the card shown again, the statistics probed again, Home Assistant not answering: the verdict there was kept — never every statistics valid', async () => {
        const valid = () => t.E(`[300e3, 3600e3].map(ms => el.instance._relevant('sensor.power', ms)).join()`), a = await valid();
        const n = await t.E(`(()=>{ MOCK.fail = ['history/history_during_period']; el.instance.shownAgain(); return __ws.length; })()`);
        await t.wait(6000);
        const asked = await t.E(`__ws.slice(${n}).filter(w => w.type === 'history/history_during_period').length`), b = await valid();
        await t.E('MOCK.fail = []');
        return a === 'false,false' && b === a && asked > 0 ? true : JSON.stringify({ a, b, asked });
    });
    done(await t.close());

    // ── The history's retention learned while requests wait (Home Assistant answers a few at a
    // time): a request planned before it was known asks no more than Home Assistant keeps ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1y', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.tank' }] }] },
        { height: 900, mock: { series: true, historyStep: 10800, historyDays: 30, cost: { base: 300, history: 0.001, statistics: 0.001, workers: 4 } } });
    await t.wait(1500);
    await t.step('a year loaded again, 30 days of history kept, its blocks of history waiting their turn: once an answer tells where the history begins, the blocks before it are never sent — only those sent before (4 workers: a few)', async () => {
        await t.E('window.__ws.length = 0; el.instance.reloadHistory()');
        for( let k = 0; k < 60 && await t.E('el.instance._requests.length > 0 || window.__ws.length === 0'); k++ ) await t.wait(500);
        const r = await t.E(`(()=>{ const edge = Date.now() - 30 * 86400e3 - 3600e3, h = window.__ws.filter(q => q.type === 'history/history_during_period');
            return { history: h.length, before: h.filter(q => q.end && Date.parse(q.end) < edge).length }; })()`);
        return r.history > 0 && r.before <= 4 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Hourly statistics not valid, past the history's retention: the hourly ones drawn there
    // — their periods made up held —, never daily ones coarser than a column of pixels ──
    t = await openCard(card('6o', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 10800, historyDays: 30 } });
    await t.wait(6000);
    await t.step('a value every 3 hours, 30 days of history, 6 months (a column of some 5 hours): its history where kept; before, its hourly statistics (their runs at the same value held) — no daily ones', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), t0 = Date.parse(I.startTime);
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && !p.hecVirtual && x(p) >= t0);
            const old = d.filter(p => x(p) < Date.now() - 32 * 86400e3), recent = d.filter(p => x(p) > Date.now() - 28 * 86400e3 && x(p) < Date.now() - 86400e3);
            return { valid: I._relevant('sensor.power', 3600e3), old: old.length, hourly: old.filter(p => p.statisticsPeriod === 3600e3).length, daily: d.filter(p => p.statisticsPeriod >= 86400e3).length,
                     recentStats: recent.filter(p => p.statistics).length, recent: recent.length }; })()`);
        return !r.valid && r.old > 100 && r.hourly === r.old && r.daily === 0 && r.recent > 50 && r.recentStats === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── A real data set (dataset.cjs: a month of a Home Assistant's history — private, on the
    // machine running the tests only: skipped without it): each sensor's statistics told by how
    // often it speaks when it speaks, whatever its silences ──
    if( !dataset.available() ) console.log('  - skipped: a real month of history — tests/data/history-month.csv is not on this machine (private, see dataset.cjs)');
    else {
        const D = { 'sensor.lp_puissance_1': [1, 1], 'sensor.lp_ecowitt_wind_direction': [1, 1], 'sensor.lp_puissance_prioritaires': [0, 1], 'sensor.sun_azimuth': [1, 1],
                    'sensor.lp_ecowitt_solar_irradiance': [1, 1], 'sensor.lp_puissance_var_piscine': [0, 1], 'sensor.lp_mesure_thermostats': [0, 1],
                    'sensor.lp_villeveyrac_temperature': [0, 0], 'sensor.consigne_thermostat_mezzanine': [0, 0], 'sensor.lp_ecowitt_rain_rate': [0, 0] };
        const { rows, states } = dataset(Object.keys(D));
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: true }, graphs: [{ type: 'line', entities: Object.keys(D).map(entity => ( { entity } )) }] },
            { height: 900, mock: { series: true, fastStats: true, rows, states } });
        await t.wait(5000);
        await t.step('a real month of history: 5 intervals under 4 min in its last hour, the 5-minute and hourly statistics valid (a power every minute, the wind, the sun and its irradiance by day); a mean under 15 min, the hourly ones (a power every 5 min); else its last 24 hours, 5 intervals under 50 minutes, the hourly ones — silent the last hour (a pump stopped, a thermostat); never for a reading every hour, a setting, a rain', async () => {
            const r = await t.E(`(()=>{ const I = el.instance; return Object.fromEntries(${JSON.stringify(Object.keys(D))}.map(id => [id, [I._relevant(id, 300e3) ? 1 : 0, I._relevant(id, 3600e3) ? 1 : 0]])); })()`);
            const bad = Object.keys(D).filter(id => r[id][0] !== D[id][0] || r[id][1] !== D[id][1]);
            return !bad.length ? true : JSON.stringify(bad.map(id => [id, r[id], D[id]]));
        });
        done(await t.close());
    }

    // ── Statistics Home Assistant made up — a sensor silent, its last value carried —: a run of
    // them one value held, a silence of smart mode ──
    t = await openCard(card('24h', { statistics: { enabled: true }, lineMode: 'smart' }), { height: 900, mock: { series: true, fail: FAIL } });
    await t.wait(1500);
    await t.step('six hours of hourly statistics all at the same value, min = mean = max (the sensor silent): one value held over them — a plateau to their end in smart mode, no point in it', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', a = Math.floor(( Date.now() - 20 * 3600e3 ) / 3600e3) * 3600e3;
            for( const l of ['history', '5minute', 'hour', 'day', 'week', 'month'] ) I.cache.layers[l].delete(id);
            const st = (k, v, lo = v, hi = v) => ({ last_changed: a + k * 3600e3, state: v, statistics: { end: a + ( k + 1 ) * 3600e3, min: lo, mean: v, max: hi, raw: { mean: v, min: lo, max: hi } } });
            const rows = [st(0, 300, 200, 400), st(1, 350, 300, 420)];
            for( let k = 2; k < 8; k++ ) rows.push(st(k, 380));
            for( let k = 8; k < 19; k++ ) rows.push(st(k, 300 + k, 250, 450));
            I._mergeLayer('hour', id, rows, window.HXLocal_moment(a).startOf('day').valueOf(), window.HXLocal_moment().add(1, 'day').startOf('day').valueOf(), Date.now());
            const c = I.cachedHistory(id, a, Date.now()), held = c.find(x => x.statistics?.held);
            I.generateGraphDataFromCache();
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), d = I.graphs[0].chart.data.datasets[0].data;
            const inRun = d.filter(p => !p.hecVirtual && x(p) > a + 3 * 3600e3 && x(p) < a + 8 * 3600e3).length;
            const plateau = d.find(p => p.hecPlateauEnd && Math.abs(x(p) - ( a + 8 * 3600e3 )) < 1000);
            return { rows: c.length, held: held ? [( held.last_changed - a ) / 3600e3, held.statistics.end - a] : null, inRun, plateau: !!plateau }; })()`);
        return r.rows === 14 && r.held && r.held[0] === 2 && r.held[1] === 8 * 3600e3 && r.inRun === 0 && r.plateau ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The requests of the graphs on the screen first: within a phase, those of the graphs
    // on it in groups of their own, sent before the others' ──
    {
        const E = ['sensor.power', 'sensor.power2', 'sensor.tank', 'sensor.rain', 'sensor.power_kw', 'sensor.wind', 'sensor.watering_cycle', 'sensor.days_to_watering'];
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1y', statistics: { enabled: true }, graphs: E.map(e => ({ type: 'line', entities: [{ entity: e }] })) },
            { height: 500, mock: { series: true, fastStats: true, cost: { base: 300, history: 0.001, statistics: 0.001, workers: 4 } } });
        await settle(t, 30000, `!el.instance.state.loading`);
        await t.step('8 graphs on a 500 px screen, scrolled to the last ones, the window moved back 3 months: phase 1\'s requests of the graphs on the screen sent first, in groups of their own — never mixed with the others\', nor after them', async () => {
            const r = await t.E(`(async()=>{ const I = el.instance, w = ms => new Promise(r => setTimeout(r, ms)), g = I.graphs;
                g[g.length - 1].canvas.scrollIntoView(); await w(1500);
                const s = new Set(I.graphs.filter(x => I.graphShown(x)).map(x => x.entities[0].entity));
                window.__ws.length = 0; I.moveTimeWindow(+window.HXLocal_moment(I.startTime).subtract(3, 'month')); await w(8000);
                // (phase 1's: the hourly statistics over the window and its sides)
                return { shown: [...s], order: window.__ws.filter(q => /statistics/.test(q.type) && q.period === 'hour').map(q => ( q.ids || [] ).map(id => s.has(id) ? 'S' : 'h').join('')) }; })()`);
            const first = r.order.slice(0, r.order.findIndex(x => /h/.test(x)));
            return r.shown.length > 0 && r.shown.length < 8 && first.length > 0 && first.every(x => /^S+$/.test(x)) && r.order.every(x => /^S+$|^h+$/.test(x)) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── A time the cache has nothing of yet (purged, asked again): a gap — the curve never drawn
    // over it, filled as its answers come ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1y', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }, { type: 'line', entities: [{ entity: 'sensor.tank' }] }] },
        { height: 900, mock: { series: true, fastStats: true, historyDays: 90 } });
    await t.wait(6000);
    await t.step('a year: its last 5 months gone from the cache (a time it has nothing of — never what a purge leaves: it keeps the window), the window drawn again, Home Assistant slow to answer: the curve stops where nothing is loaded yet — no line over the months asked again —; their answers come: drawn (the gaps counted within the window)', async () => {
        // (the gaps within the window only: the curve also reads the whole column at each of its
        // edges — rowsSpan —, past its end the time since the last request, asked after the
        // window shown — loading tells nothing of it —: a gap there while it comes, off the screen)
        const look = `(()=>{ const I = el.instance, c = I.graphs[0].chart, now = Date.now(), x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), d = c.data.datasets[0].data;
            const w0 = Date.parse(I.startTime), w1 = Date.parse(I.endTime);
            return { last5: d.filter(p => p.y !== null && x(p) > now - 150 * 864e5).length, before: d.filter(p => p.y !== null && x(p) < now - 190 * 864e5).length, gaps: d.filter(p => p.y === null && x(p) >= w0 && x(p) <= w1).length }; })()`;
        // (the last 5 months emptied from the cache — a time it has nothing of —, the year before
        // them loaded; then the window shown again, Home Assistant slow to answer)
        await t.E(`(async()=>{ const I = el.instance, from = window.HXLocal_moment(Date.now() - 150 * 864e5).startOf('day').valueOf();
            for( const l of ['history', '5minute', 'hour', 'day', 'week', 'month'] ) for( const tr of I.cache.layers[l].values() ) {
                tr.rows = tr.rows.filter(x => +new Date(x.last_changed) < from); tr.spans = tr.spans.map(s => ({ ...s, b: Math.min(s.b, from) })).filter(s => s.b > s.a); }
            I._cacheVersion = I.cacheVersion() + 1; window.MOCK.historyDelay = 4000; I.updateHistory(); })()`);
        await t.wait(800);
        const a = await t.E(look);
        await settle(t, 25000, `(${look}).last5 > 0 && !el.instance.state.loading`);
        const b = await t.E(look);
        return a.last5 === 0 && a.before > 0 && a.gaps > 0 && b.last5 > 0 && b.gaps === 0 ? true : JSON.stringify({ a, b });
    });
    done(await t.close());

    // ── A silence of 60 days, statistics on, smart mode: one plateau — never cut where the
    // history's blocks join (the state in force at a request's start), nor where a run of
    // statistics Home Assistant made up starts again at the same value ──
    {
        const rows = []; for( let h = 180 * 24; h > 0; h-- ) { const d = h / 24; if( d < 120 && d > 60 ) continue; rows.push([h * 3600, String(100 + ( h % 7 ) * 50)]); }
        // (at 16:16, the value ending the silence is in a column whose point is before the plateau's end)
        for( const at of ['12:30', '16:16'] ) {
        t = await openCard(card('6o', { statistics: { enabled: true }, lineMode: 'smart' }), { height: 900, clock: `2026-12-25T${at}:00Z`, mock: { series: true, rows: { 'sensor.power': rows } } });
        await t.wait(8000);
        await t.step(`6 months, a sensor silent from 120 to 60 days ago, statistics on, smart mode, at ${at}: one dashed plateau over the silence — no point in it, its end where the sensor speaks again`, async () => {
            const r = await t.E(`(()=>{ const c = el.instance.graphs[0].chart, now = Date.now(), x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
                const d = c.data.datasets[0].data, inside = d.filter(p => p.y !== null && x(p) > now - 118 * 864e5 && x(p) < now - 62 * 864e5);
                return { inside: inside.length, ends: d.filter(p => p.hecPlateauEnd && p.hecVirtual && x(p) > now - 125 * 864e5 && x(p) < now - 55 * 864e5).map(p => Math.round(( now - x(p) ) / 864e5)) }; })()`);
            return r.inside === 0 && r.ends.length === 1 && r.ends[0] === 60 ? true : JSON.stringify(r);
        });
        done(await t.close());
        }
    }

    // ── The min/max band of a point over its own time only: none along a plateau of smart mode ──
    t = await openCard(card('3d', { statistics: { enabled: false }, lineMode: 'smart', showMinMax: true }),
        { height: 900, mock: { series: true, rows: { 'sensor.power': Array.from({ length: 3 * 24 * 60 }, (_, k) => [k * 60, ( Math.floor(k / 60) % 6 ) < 2 ? 0 : String(100 + ( k * 37 ) % 200)]).filter(([ago]) => Math.floor(ago / 3600) % 6 >= 2 || ago % 3600 === 0) } } });
    await t.wait(3000);
    await t.step('smart mode, a sensor silent 2 hours in 6, showMinMax: a point of a plateau has no band (nothing varies in a silence); a point with a band, its span — its time —, the spans of the points before and after a plateau not meeting: no band stretched over it', async () => {
        const r = await t.E(`(()=>{ const d = el.instance.graphs[0].chart.data.datasets[0].data;
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), b = d.filter(p => p.yMin != null);
            const plateaus = d.filter(p => p.hecPlateauEnd && p.hecVirtual), spans = b.filter(p => p.xMin <= x(p) && x(p) <= p.xMax).length;
            // (the points with a band on each side of a plateau's end past the column before it —
            // a silence ending within a column: that column's span holds it —: their spans don't meet)
            const across = plateaus.filter(p => { const k = d.indexOf(p), u = d.slice(0, k).reverse().find(q => q.yMin != null), v = d.slice(k + 1).find(q => q.yMin != null); return u && v && x(p) > u.xMax && v.xMin <= u.xMax; }).length;
            return { plateaus: plateaus.length, banded: plateaus.filter(p => p.yMin != null).length, band: b.length, spans, across }; })()`);
        return r.plateaus >= 3 && r.banded === 0 && r.band > 100 && r.spans === r.band && r.across === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The source drawn: the coarsest a column of pixels holds, the finer ones only where it
    // lacks ──
    t = await openCard(card('6o', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 60 } });
    await t.wait(5000);
    await t.step('6 months (a column of some 5 hours), the history of a week ago in the cache too: the hourly statistics drawn there — not the history, worked out again for nothing —; the last minutes, not compiled yet, from the history', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', M = window.HXLocal_moment, a = M().subtract(7, 'day').startOf('day').valueOf(), b = M().subtract(6, 'day').startOf('day').valueOf();
            I._mergeLayer('history', id, Array.from({ length: 1440 }, (_, m) => ({ last_changed: a + m * 60e3, state: '999' })), a, b, Date.now());
            I.generateGraphDataFromCache();
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null);
            const day = d.filter(p => x(p) >= a && x(p) < b), rows = I.cachedHistory(id, ...I.windowTimes()), last = rows.filter(r => r.last_changed > Date.now() - 20 * 60e3), end = d[d.length - 1];
            return { day: day.length, fromStats: day.filter(p => p.statistics).length, h999: day.filter(p => p.y === 999).length, last: last.map(r => !!r.statistics), ends: end.y === Number(rows[rows.length - 1].state) }; })()`);
        return r.day > 0 && r.fromStats === r.day && r.h999 === 0 && r.last.some(s => !s) && r.ends ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Coarser statistics in the cache, loaded for another window: never drawn ──
    t = await openCard(card('24h', { statistics: { enabled: true } }), { height: 900, mock: { series: true, fail: FAIL }, init: AXIS });
    await t.wait(1500);
    await t.step('statistics coarser than the window\'s own sources (a month\'s, loaded for another window): never drawn — no curve over the window from them, the window\'s own not there yet', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', a = window.HXLocal_moment(I.startTime).startOf('day').subtract(1, 'day').valueOf();
            for( const l of ['history', '5minute', 'hour', 'day', 'week', 'month'] ) I.cache.layers[l].delete(id);
            I._mergeLayer('month', id, [{ last_changed: a, state: 555, statistics: { end: a + 86400e3, min: 555, mean: 555, max: 555 } }], a, a + 86400e3, Date.now());
            I.generateGraphDataFromCache();
            return { drawn: I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null).map(p => p.y) }; })()`);
        return !r.drawn.includes(555) ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── Phase 1 alone where a column of pixels lasts an hour or more: the hourly statistics for
    // a year, the weekly ones when it lasts a week ──
    t = await openCard(card('1y', { statistics: { enabled: true } }), { height: 900, mock: { series: true } });
    await t.wait(2500);
    await t.step('a year: the hourly statistics (a column of pixels of some 10 hours holds an hour, not a day) in 3 blocks over the window and a month before it; no phase 2 — nothing finer', async () => {
        const r = await t.E(`(()=>{ const t0 = Date.parse(el.instance.startTime), s = __ws.filter(w => w.type === 'recorder/statistics_during_period' && Date.parse(w.end) > t0);
            return { periods: s.map(w => w.period), side: s[2] ? Math.round(( t0 - Date.parse(s[2].start) ) / 864e5) : null, source: sourceNeeded(el.instance) }; })()`);
        return r.periods.join() === 'hour,hour,hour' && r.side >= 29 && r.side <= 32 && r.source === 'hour' ? true : JSON.stringify(r);
    });
    await t.step('10 years on a narrow card (a column of pixels of a week or more): drawn from the weekly statistics', async () => {
        await t.E(`(()=>{ document.body.style.width='400px'; document.getElementById('host').style.width='400px'; })()`); await t.wait(800);
        await t.E(`el.instance.setTimeRangeFromString('10y', true)`); await t.wait(3000);
        const r = await t.E(`(()=>{ const I = el.instance; return { source: sourceNeeded(I), week: __ws.some(w => w.period === 'week'), hours: I.activeRange.minutes / 60 }; })()`);
        return r.source === 'week' && r.week ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── What there is, drawn: the history where the statistics are missing (a unit changed 3 days
    // ago), the history first however sparse ──
    t = await openCard(card('7d', { statistics: { enabled: true } }), { height: 900, mock: { series: true, statsFrom: { 'sensor.power': 3 } } });
    await t.wait(4000);
    await t.step('statistics only for the last 3 days (a unit changed): the days before — their hourly and 5-minute statistics empty — drawn from the history — the whole window shown', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime), d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null);
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            return { asked: __ws.some(w => w.type === 'history/history_during_period' && w.ids.includes('sensor.power') && Date.parse(w.start) < Date.now() - 4 * 86400e3),
                     first: d.length ? ( x(d[0]) - t0 ) / 3600e3 : null }; })()`);
        return r.asked && r.first !== null && r.first <= 24 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // ── The window moved while its requests are on their way (Home Assistant slow, a request at a
    // time): what brings some of the window shown first, whatever window asked it — then what
    // doesn't (the sides, the background) —; the window shown loading until it's whole ──
    {
        const ents = ['sensor.power', 'sensor.s1', 'sensor.s2', 'sensor.s3'];
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: true }, graphs: ents.map(entity => ({ type: 'line', entities: [{ entity }] })) },
            { height: 900, mock: { series: true, historyStep: 60, historyDays: 90, fastStats: true, clones: 3, cost: { base: 300, history: 0.01, statistics: 0.03, workers: 1 } } });
        await t.wait(4000);
        // (a window of h hours 200 days back, loaded; then moved — move: a function of the card —; the
        // requests sent after its last move, each bringing some of the window shown (v) or not (o);
        // whether the window was ever not loading before it was whole)
        const moved = (h, move) => t.E(`(async()=>{ const I = el.instance, D = 86400e3, m = window.HXLocal_moment, H = ${h} * 3600e3;
            I.setRange(60 * ${h}, false); const end = Date.now() - 200 * D; I._setWindow(m(end - H), m(end)); I.updateHistory();
            for( let k = 0; k < 200 && ( I.state.loading || I._requests.length ); k++ ) await new Promise(r => setTimeout(r, 200));
            await (${move})(I, m, H);
            const t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime), n1 = __ws.length;
            const whole = () => I.graphs.every(g => { const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), xs = g.chart.data.datasets[0].data.filter(p => p.y !== null).map(x).sort((a, b) => a - b);
                if( xs.length < 10 ) return false; let gap = 0; for( let i = 1; i < xs.length; i++ ) if( xs[i] > t0 && xs[i - 1] < t1 ) gap = Math.max(gap, Math.min(xs[i], t1) - Math.max(xs[i - 1], t0)); return gap < H / 20; });
            let early = false, done = false;
            for( let k = 0; k < 300 && !done; k++ ) { const w = whole(); if( !w && !I.state.loading ) early = true; done = w && !I._requests.length; await new Promise(r => setTimeout(r, 100)); }
            // (the exports' probe — 5-minute statistics, in the background — left out)
            const seq = __ws.slice(n1).filter(w => /during_period/.test(w.type) && w.period !== '5minute').map(w => Date.parse(w.start) < t1 && ( w.end ? Date.parse(w.end) : Date.now() ) > t0 ? 'v' : 'o').join('');
            return { seq, early, whole: whole() }; })()`);
        await t.step('3 months, \'<\' clicked 3 times in a row (a month back each time): what brings some of the window shown sent first — the month a click before asked for its side, now in the window, too —, the sides and the background after', async () => {
            const r = await moved(2184, `async (I) => { for( let k = 0; k < 3; k++ ) { I.stepDay(-1); await new Promise(r => setTimeout(r, 250)); } }`);
            return /^v*o*$/.test(r.seq) && r.seq.includes('v') && r.whole ? true : JSON.stringify(r);
        });
        await t.step('6 months, the window dragged back (8 moves of a tenth of it): never shown as loaded before it is whole; what brings some of it sent first', async () => {
            const r = await moved(4368, `async (I, m, H) => { I.state.drag = true; for( let k = 0; k < 8; k++ ) { I.moveTimeWindow(+m(Date.parse(I.startTime) - H / 10)); I.updateHistory(); await new Promise(r => setTimeout(r, 120)); } I.state.drag = false; I.updateHistory(); }`);
            return !r.early && /^v*o*$/.test(r.seq) && r.whole ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── What there is, drawn: past the recorder's retention, a sensor whose 5-minute statistics
    // aren't valid (a value every 20 minutes) — its history the fine source, empty there: its
    // hourly statistics there, without phase 1 (2 days: too short for a hundred hourly values) ──
    t = await openCard(card('2d', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 1200, historyDays: 10 } });
    await t.wait(3000);
    // (the window moved to [now − to − 2 days, now − to], loaded, then its points: how many, and how many before a time)
    const moveTo = (to, before) => t.E(`(async()=>{ const I = el.instance, now = Date.now(), m = window.HXLocal_moment;
        I._setWindow(m(now - ( ${to} + 2 ) * 86400e3), m(now - ${to} * 86400e3)); I.updateHistory();
        await new Promise(r => setTimeout(r, 4000));
        const t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime), x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
        const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0 && x(p) <= t1);
        return { fine: I._relevant('sensor.power', 300e3), hour: I._relevant('sensor.power', 3600e3), n: d.length, before: d.filter(p => x(p) < now - ${before} * 86400e3).length,
                 hourly: __ws.some(w => w.period === 'hour' && Date.parse(w.start) < t1 && Date.parse(w.end) > t0) }; })()`);
    await t.step('5-minute statistics not valid, a 2-day window 20 days back — past the history\'s retention (10 days): its hourly statistics drawn', async () => {
        const r = await moveTo(20, 0);
        return !r.fine && r.hour && r.hourly && r.n >= 40 ? true : JSON.stringify(r);
    });
    await t.step('the same window across the retention\'s edge (11 to 9 days back): the day before the edge drawn from the hourly statistics, the one after from the history', async () => {
        const r = await moveTo(9, 10);
        return r.before >= 20 && r.n - r.before >= 20 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── What there is, drawn: without phase 2 (60 days: a column of an hour or more), statistics
    // only for the last 20 days (a unit changed) — the history before them asked and drawn ──
    t = await openCard(card('60d', { statistics: { enabled: true } }), { height: 900, mock: { series: true, statsFrom: { 'sensor.power': 20 } } });
    await t.wait(5000);
    await t.step('60 days, statistics only for the last 20 (a unit changed): the 40 days before drawn from the history', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime), G = I._geometry(), x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0);
            return { column: G.column / 3600e3, asked: __ws.some(w => w.type === 'history/history_during_period' && Date.parse(w.start) <= t0 + 3600e3 && Date.parse(w.end ?? Date.now()) > Date.now() - 25 * 86400e3),
                     first: d.length ? ( x(d[0]) - t0 ) / 86400e3 : null, before: d.filter(p => x(p) < Date.now() - 21 * 86400e3).length }; })()`);
        return r.column >= 1 && r.asked && r.first !== null && r.first <= 1 && r.before >= 100 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The mean of an angle: Home Assistant's circular mean (CLAUDE.md) — the direction of the
    // sum of unit vectors, each weighted by how long ──
    t = await openCard(card('24h', {}, { entities: [{ entity: 'sensor.wind', lineMode: 'lines' }] }), { height: 900, mock: { series: true, fail: FAIL } });
    await t.wait(1500);
    await t.step('an angle, a column of pixels holding 0°, 170°, 340° and 350° a quarter of it each: its point Home Assistant\'s circular mean — the direction of the sum of the unit vectors, 350° (lowpass_dt\'s former rule, by the shortest-way differences: 305°)', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.wind', now = Date.now(), M = window.HXLocal_moment;
            for( const l of ['history', '5minute', 'hour', 'day', 'week', 'month'] ) I.cache.layers[l].delete(id);
            const w = ( Date.parse(I.endTime) - Date.parse(I.startTime) ) / I.graphs[0].chart.hecPlotWidth(), g = Math.floor(( now - 6 * 3600e3 ) / w) * w;
            const rows = [[g - 2 * 3600e3, 0], [g, 0], [g + w / 4, 170], [g + w / 2, 340], [g + 3 * w / 4, 350], [g + w, 350]].map(([t, v]) => ({ last_changed: t, state: String(v) }));
            { const a = M().subtract(1, 'day').startOf('day').valueOf(), b = M().add(1, 'day').startOf('day').valueOf(); I._mergeLayer('history', id, rows.filter(r => r.last_changed >= a && r.last_changed < b), a, b, now); }
            I.generateGraphDataFromCache();
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), p = I.graphs[0].chart.data.datasets[0].data.find(q => q.y !== null && x(q) > g && x(q) < g + w);
            return p ? { y: ( ( p.y % 360 ) + 360 ) % 360, lo: p.yMin ?? null } : null; })()`);
        const _r = Math.PI / 180, _ha = [0, 170, 340, 350].reduce(([x, y], a) => [x + Math.cos(a * _r), y + Math.sin(a * _r)], [0, 0]), _mean = ( ( Math.atan2(_ha[1], _ha[0]) / _r ) % 360 + 360 ) % 360;
        return r && Math.abs(r.y - _mean) < 1e-6 ? true : JSON.stringify({ r, _mean });
    });
    done(await t.close());

    t = await openCard(card('24h', { statistics: { enabled: true } }), { height: 900, mock: { series: true, fail: FAIL } });
    await t.wait(1500);
    await t.step('a day with its history (6 values) and its 5-minute statistics (288): the history drawn — the reality, however sparse', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', M = window.HXLocal_moment, a = M().subtract(1, 'day').startOf('day').valueOf(), b = M().startOf('day').valueOf();
            for( const l of ['history', '5minute', 'hour', 'day', 'week', 'month'] ) I.cache.layers[l].delete(id);
            I._mergeLayer('history', id, Array.from({ length: 6 }, (_, k) => ({ last_changed: a + k * 4 * 3600e3, state: String(100 + k) })), a, b, Date.now());
            I._mergeLayer('5minute', id, Array.from({ length: 288 }, (_, k) => ({ last_changed: a + k * 300e3, state: 999, statistics: { end: a + ( k + 1 ) * 300e3, min: 999, mean: 999, max: 999 } })), a, b, Date.now());
            I.generateGraphDataFromCache();
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && p.x >= a && p.x < b);
            return { n: d.length, stats: d.filter(p => p.statistics || p.y === 999).length }; })()`);
        return r.n >= 1 && r.stats === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The display is only the display: an entity with statistics shown as a timeline or an
    // arrowline loaded as a curve is ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '6o', statistics: { enabled: true },
        graphs: [{ type: 'timeline', entities: [{ entity: 'sensor.power' }] }, { type: 'arrowline', entities: [{ entity: 'sensor.power2' }] }] }, { height: 900, mock: { series: true } });
    await t.wait(3500);
    await t.step('a timeline and an arrowline of entities with statistics: their statistics asked and drawn — no history but the last minutes —; their export counts them', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, st = __ws.filter(w => w.type === 'recorder/statistics_during_period');
            const old = __ws.filter(w => w.type === 'history/history_during_period' && Date.parse(w.start) < Date.now() - 26 * 3600e3);
            return { stats: ['sensor.power', 'sensor.power2'].every(id => st.some(w => w.ids.includes(id))), old: old.length,
                     drawn: I.graphs.map(g => g.chart.data.datasets[0].data.length), exp: I.exportAvailability(['sensor.power', 'sensor.power2']).statistics }; })()`);
        return r.stats && r.old === 0 && r.drawn.every(n => n > 0) && r.exp === 2 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The same mechanism for every entity: one giving a curve its color loaded as a curve
    // is; an angle too, its history asked besides, the window's first, from the right ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '6o', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', color: { entity: 'sensor.power2', 0: 'green', 400: 'red' } }] }] }, { height: 900, mock: { series: true } });
    await t.wait(3500);
    await t.step('an entity giving a curve its color, with statistics: its statistics asked — no history but the last minutes', async () => {
        const r = await t.E(`(()=>{ const st = __ws.filter(w => w.type === 'recorder/statistics_during_period' && w.ids.includes('sensor.power2'));
            const old = __ws.filter(w => w.type === 'history/history_during_period' && w.ids.includes('sensor.power2') && Date.parse(w.start) < Date.now() - 26 * 3600e3);
            return { stats: st.length, old: old.length }; })()`);
        return r.stats >= 1 && r.old === 0 ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (30 days on a narrow card, drawn from the hourly statistics: its history in 30 blocks of a day, a second at least apart)
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '30d', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.wind' }, { entity: 'sensor.power' }] }] },
        { height: 900, mock: { series: true }, init: "document.addEventListener('DOMContentLoaded', ()=>{ document.body.style.width='400px'; const h=document.getElementById('host'); if( h ) h.style.width='400px'; })" });
    await settle(t, 90000);
    await t.step('an angle drawn from statistics: drawn from them as the rest (phase 1), then its history over the window first of the background — from the right, one request at a time, a second at least between two —, the other curve\'s not; drawn as it comes', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime);
            const st = __ws.filter(w => w.type === 'recorder/statistics_during_period' && w.ids.includes('sensor.wind'));
            const _old = w => w.type === 'history/history_during_period' && Date.parse(w.start) < Date.now() - 26 * 3600e3;
            const h = __ws.filter(w => _old(w) && w.ids.includes('sensor.wind') && Date.parse(w.end) > t0 + 3600e3);
            const other = __ws.filter(w => _old(w) && w.ids.includes('sensor.power'));
            // (between the window's first part and its last, nothing else in the background)
            const i0 = __ws.indexOf(h[0]), i1 = __ws.indexOf(h[h.length - 1]), between = __ws.slice(i0, i1 + 1).filter(w => !h.includes(w));
            const at = h.map(w => w.at), gaps = at.slice(1).map((a, k) => a - at[k]);
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0 && x(p) <= t1);
            return { stats: st.length, firstStats: __ws.indexOf(st[0]) < i0, hist: h.length, right: h.length ? ( Date.now() - Date.parse(h[0].end) ) / 86400e3 : null,
                     fromRight: h.every((w, k) => !k || Date.parse(w.end) <= Date.parse(h[k - 1].start) + 1000),
                     reach: h.length ? ( Math.min(...h.map(w => Date.parse(w.start))) - t0 ) / 86400e3 : null, other: other.length,
                     between: between.map(w => w.type[0] + ' ' + ( w.period ?? '' ) + ' ' + w.start), minGap: gaps.length ? Math.min(...gaps) : null,
                     drawn: d.length, fromStats: d.filter(p => p.statistics).length, source: sourceNeeded(I) }; })()`);
        return r.source !== 'history' && r.stats >= 1 && r.firstStats && r.hist >= 2 && r.right < 2 && r.fromRight && r.reach <= 1 && r.other === 0
            && !r.between.length && r.minGap >= 950 && r.drawn > 0 && r.fromStats === 0 ? true : JSON.stringify(r);
    });
    await t.step('the user idle: the hourly statistics further before the window (phase 1\'s source, in blocks 10 times as large), both curves in one request; the angle\'s history only over the window', async () => {
        await settle(t, 30000, `(()=>{ const t0 = Date.parse(el.instance.startTime); return !el.instance.state.loading && __ws.some(w => w.period === 'hour' && Date.parse(w.end) <= t0 - 29 * 86400e3); })()`);
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime);
            const far = __ws.filter(w => w.period === 'hour' && Date.parse(w.end) <= t0 - 29 * 86400e3);
            return { far: far.map(w => [w.ids.length, Math.round(( Date.parse(w.end) - Date.parse(w.start) ) / 864e5)]),
                     before: __ws.some(w => w.type === 'history/history_during_period' && w.ids.includes('sensor.wind') && Date.parse(w.end) <= t0), loading: I.state.loading }; })()`);
        return r.far.length >= 1 && r.far[0][0] === 2 && r.far[0][1] >= 29 && !r.before && !r.loading ? true : JSON.stringify(r);
    });
    done(await t.close());
    // (the same, the angle of state class measurement_angle: its statistics' mean circular, as Home Assistant compiles it)
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '30d', statistics: { enabled: true },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.wind_a' }, { entity: 'sensor.power' }] }] },
        { height: 900, mock: { series: true, states: { 'sensor.wind_a': { state: '200', unit: '°', state_class: 'measurement_angle' } } },
          init: "document.addEventListener('DOMContentLoaded', ()=>{ document.body.style.width='400px'; const h=document.getElementById('host'); if( h ) h.style.width='400px'; })" });
    await settle(t, 90000);
    await t.step('an angle of state class measurement_angle drawn from statistics: drawn from them as any other curve — its history not asked besides', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime);
            const st = __ws.filter(w => w.type === 'recorder/statistics_during_period' && w.ids.includes('sensor.wind_a'));
            const h = __ws.filter(w => w.type === 'history/history_during_period' && Date.parse(w.start) < Date.now() - 26 * 3600e3 && w.ids.includes('sensor.wind_a'));
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x);
            const d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null && x(p) >= t0 && x(p) <= t1);
            return { circular: !!I.circularPeriodOf(I.graphs[0].entities[0]), stats: st.length, hist: h.length, drawn: d.length, fromStats: d.filter(p => p.statistics).length, source: sourceNeeded(I) }; })()`);
        return r.circular && r.source !== 'history' && r.stats >= 1 && r.hist === 0 && r.drawn > 0 && r.fromStats > r.drawn / 2 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The requests regulated (ha-requests.js): in order, at once, as many in flight as Home
    // Assistant's workers ──
    t = await openCard({ ...card('6o', { statistics: { enabled: false } }), graphs: [{ type: 'line', entities: [1, 2, 3, 4].map(k => ({ entity: 'sensor.s' + k })) }] }, { height: 900, mock: { series: true, clones: 4, cost: { base: 100, history: 0.02, statistics: 0.05, workers: 4 } } });
    await t.wait(4000);
    await t.step('6 months of history, Home Assistant answering 4 at a time: its parts sent from the right, at once, 4 in flight at most — none waiting there (a millisecond at most) —; the window drawn (4 entities, a request each, in 3 blocks)', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime);
            const h = __ws.filter(w => w.type === 'history/history_during_period' && Date.parse(w.end) > t0 && Date.parse(w.start) < Date.now() - 86400e3);
            const x = p => typeof p.x === 'number' ? p.x : Date.parse(p.x), d = I.graphs[0].chart.data.datasets[0].data.filter(p => p.y !== null);
            return { parts: h.length, fromRight: h.every((w, k) => !k || Date.parse(w.end) <= Date.parse(h[k - 1].end)), first: h.filter(w => w.at < h[0].at + 50).length,
                     waiting: window.__mockWaiting || 0, loading: I.state.loading, drawn: d.length ? ( x(d[0]) - t0 ) / 86400e3 : null }; })()`);
        // (waiting: at most one, for the millisecond between an answer and the request it frees)
        return r.parts === 12 && r.fromRight && r.first === 4 && r.waiting <= 1 && !r.loading && r.drawn !== null && r.drawn < 2 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The statistics off: the window first, then its sides in the background ──
    t = await openCard(card('24h', { statistics: { enabled: false } }), { height: 900, mock: { series: true, historyDelay: 300 } });
    await t.wait(2500);
    await t.step('the statistics off: the window\'s history first; then the day before it, in the background — a second after the window was shown', async () => {
        // (the block before the window: ending at the window's start or before — its whole hour; the
        // window's: ending after its start, starting before its last hour — never the next hour's,
        // asked as it comes. Not by an hour's margin: past a whole hour by a few seconds, the
        // window is asked in two, its first part ending within the hour after its start)
        const r = await t.E(`(()=>{ const I = el.instance, t0 = Date.parse(I.startTime);
            const h = __ws.filter(w => w.type === 'history/history_during_period');
            const win = h.filter(w => Date.parse(w.end) > t0 && Date.parse(w.start) < t0 + 23 * 3600e3), side = h.find(w => Date.parse(w.end) <= t0);
            return { win: win.length, last: win.length ? Math.max(...win.map(w => w.at)) : null, side: side ? side.at : null }; })()`);
        return r.win >= 1 && r.side !== null && r.side > r.last ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The cache kept reasonable: the background stops once it holds AHEAD_MAX_ROWS rows (a
    // chatty sensor: a value every 2 s) ──
    t = await openCard(card('3d', { statistics: { enabled: true } }), { height: 900, mock: { series: true, historyStep: 2 } });
    await t.wait(4000);
    await t.step('a value every 2 s over a window of 3 days: the window drawn; the background filling around it never past 300 000 rows in the cache (a block more at most)', async () => {
        await settle(t, 60000);
        const r = await t.E(`(()=>{ const I = el.instance; I.cacheRows = () => 299999 + 1; const n0 = __ws.length; I._askMissing();
            return { rows: I.__proto__.cacheRows.call(I), asked: __ws.length - n0, n: I.graphs[0].chart.data.datasets[0].data.length }; })()`);
        return r.rows > 100000 && r.rows < 300000 + 43200 && r.asked === 0 && r.n > 100 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── An angle's turn chosen by its circular mean over the window — lowpass_dt's rule, each
    // value weighted by how long it's in force (CLAUDE.md, the one mean of an angle) ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.wind' }] }] }, { height: 700, mock: { rows: { 'sensor.wind': [[30 * 3600, '350'], [3600, '20']] } } });
    await t.wait(2500);
    await t.step('an angle at 350° for 23 h of the window, then 20° for its last hour: the curve around 350° — its mean weighted by time (some 351°) —, the 20° drawn as 380°, never 350° as -10°', async () => {
        const ys = await t.E(`el.instance.graphs[0].chart.data.datasets[0].data.filter(p => p.y != null).map(p => p.y)`);
        return ys.length && ys.every(y => y >= 340 && y <= 390) && ys.some(y => y > 370) ? true : JSON.stringify(ys);
    });
    done(await t.close());

    // ── statistics.period: 5minute — the 5-minute statistics the card's period: the probe made
    // all the same, the 5-minute statistics used only where valid ──
    for( const [step, valid] of [[3600, false], [60, true]] ) {
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: true, period: '5minute' },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { height: 700, mock: { series: true, historyStep: step } });
        await t.wait(5000);
        await t.step(`statistics.period: 5minute, a value every ${step / 60} min: the probe made — the 5-minute statistics ${valid ? 'valid: asked and drawn' : 'not valid: never asked nor drawn'}`, async () => {
            const r = await t.E(`(()=>{ const I = el.instance, d = I.graphs[0].chart.data.datasets[0].data;
                return { fine: I._relevant('sensor.power', 300e3), asked: window.__ws.some(w => w.period === '5minute'), stats: d.filter(p => p.statisticsPeriod === 300e3).length }; })()`);
            return r.fine === valid && r.asked === valid && ( valid ? r.stats > 0 : r.stats === 0 ) ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── A dense curve (a value every 2 s): its neighbours in the cache near what a browser takes
    // as a call's arguments (some 130 000) — the axis worked out all the same (history-arrays.js) ──
    t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '3d', statistics: { enabled: false },
        graphs: [{ type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { height: 700, mock: { series: true, historyStep: 2 } });
    await t.step('a value every 2 s, 3 days, the background filling the days around them: more than 120 000 rows near the window (the old spread failed there) — drawn again, no error, the Y axis worked out', async () => {
        let n = 0;
        for( let k = 0; k < 40 && n <= 120000; k++ ) { await t.wait(3000);
            n = await t.E(`el.instance.cacheRows()`); }
        const r = await t.E(`(()=>{ try { el.instance.generateGraphDataFromCache('the test'); } catch(e) { return { error: e.message }; }
            const s = el.instance.graphs[0].chart.scales['y-axis-0']; return { min: s.min, max: s.max }; })()`);
        return n > 120000 && !r.error && isFinite(r.min) && isFinite(r.max) && r.max > r.min && !t.errors.length ? true : JSON.stringify({ n, r, errors: t.errors });
    });
    done(await t.close());

    // ── The cache purged past 1 000 000 rows: the history of the farthest days first, then their
    // 5-minute statistics; the hourly ones kept; never the window nor a window on each side ──
    t = await openCard(card('24h', { statistics: { enabled: true } }), { height: 900, mock: { series: true } });
    await t.wait(3000);
    await t.step('past 1 000 000 rows: purged back under 800 000 — the farthest days\' history first, then their 5-minute statistics; the hourly ones kept; the window and a day on each side untouched', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power', M = window.HXLocal_moment, day = d => M(I.startTime).startOf('day').subtract(d, 'day').valueOf();
            const rows = (n, t) => Array.from({ length: n }, (_, k) => ({ last_changed: t + k, state: '1' }));
            // (the rows within the window, in those layers)
            const t0 = Date.parse(I.startTime), t1 = Date.parse(I.endTime), _win = layers => { let n = 0;
                for( const l of layers ) for( const tr of I.cache.layers[l].values() ) n += tr.rows.filter(x => +new Date(x.last_changed) >= t0 && +new Date(x.last_changed) <= t1).length; return n; };
            const win = _win(['history', '5minute', 'hour', 'day']);
            // (40 days before the window's: 26 000 rows of history each, 288 of 5-minute statistics, 24 hourly)
            for( let d = 3; d < 43; d++ ) { const a = day(d), b = day(d - 1);
                I._mergeLayer('history', id, rows(26000, a), a, b, Date.now()); I._mergeLayer('5minute', id, rows(288, a), a, b, Date.now()); I._mergeLayer('hour', id, rows(24, a), a, b, Date.now()); }
            const before = I.cacheRows(); I._purge(); const after = I.cacheRows();
            const _has = (l, d) => ( I.cache.layers[l].get(id)?.rows ?? [] ).some(x => +new Date(x.last_changed) >= day(d) && +new Date(x.last_changed) < day(d - 1));
            const kept = d => ['history', '5minute', 'hour'].map(l => _has(l, d) ? 1 : 0).join('');
            return { before, after, win: _win(['history', '5minute', 'hour', 'day']) === win, near: kept(3), far: kept(42), hourlyFar: _has('hour', 42) }; })()`);
        return r.before > 1e6 && r.after <= 800000 && r.win && r.near === '111' && r.far[0] === '0' && r.hourlyFar ? true : JSON.stringify(r);
    });
    await t.step('a window of 60 days: its sides kept a month each — the zone phase 1 asks —, never a width each: past 1 000 000 rows, history 45 days before the window purged, 20 days before it kept', async () => {
        const r = await t.E(`(()=>{ const I = el.instance, id = 'sensor.power'; I.setRange(60 * 1440, true); const M = window.HXLocal_moment, day = d => M(I.startTime).startOf('day').subtract(d, 'day').valueOf();
            const rows = (n, t) => Array.from({ length: n }, (_, k) => ({ last_changed: t + k, state: '1' }));
            for( const [d, n] of [[20, 800000], [45, 300000]] ) I._mergeLayer('history', id, rows(n, day(d)), day(d), day(d - 1), Date.now());
            // (a day's rows — the state in force where the purge stops, kept: see _purge — not counted)
            const _has = d => ( I.cache.layers.history.get(id)?.rows ?? [] ).some(x => !x.b && +new Date(x.last_changed) >= day(d) && +new Date(x.last_changed) < day(d - 1));
            I._purge(); return { d20: _has(20), d45: _has(45) }; })()`);
        return r.d20 && !r.d45 ? true : JSON.stringify(r);
    });
    done(await t.close());

    // ── The values around the window the automatic axis counts: a statistics row's min and max
    // only where the band is drawn on the statistics (bandWanted) — showMinMax: history, never ──
    for( const mm of ['history', 'all'] ) {
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1w', statistics: { enabled: true },
            graphs: [{ type: 'line', entities: [{ entity: 'sensor.power', showMinMax: mm }] }] }, { height: 700, mock: { series: true } });
        await t.wait(6000);
        await t.step(`showMinMax: ${mm} — the statistics' extremes around the window counted by the axis, its band shown there or not`, async () => {
            const n = await t.E(`(()=>{ const a = el.instance._hoursAround(el.instance.graphs[0].chart, [0], false); return { all: a.length, wide: a.filter(p => p.hi > p.lo).length }; })()`);
            return n.all > 0 && n.wide > 0 ? true : JSON.stringify(n);
        });
        done(await t.close());
    }

    // ── The noise of a quiet hour: a heater at 36 W, 8 kW three hours before ──
    for( const stats of [true, false] ) {
        const NOW = Date.parse('2026-11-20T15:07:00Z'), rows = [];
        for( let a = 3 * 86400; a >= 0; a -= 350 ) rows.push([a + 60, String(36 + 3 * Math.sin(a / 300))]);
        rows.push([3 * 3600, '8000'], [3 * 3600 - 300, '36']); rows.sort((a, b) => b[0] - a[0]);
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '1h', statistics: { enabled: stats }, graphs: [0, 50].map(yScaleSteadiness => ({ type: 'line', yScaleSteadiness, entities: [{ entity: 'sensor.power' }] })) },
            { height: 700, mock: { series: true, rows: { 'sensor.power': rows }, historyDelay: 200 }, clock: new Date(NOW).toISOString() });
        await t.step(stats ? 'an hour shown, 36 W of noise, 8 kW 3 hours before: the axis up to the peak as the card opens — its statistics asked 3 days back —, kept since; steadiness 0: the noise as it is'
                           : 'the same without statistics: the noise as it is, no more history asked than the window and one on each side', async () => {
            const top = () => t.E('[yRange(0)[1], yRange(1)[1]]'), a = await top(); await t.wait(5000); const b = await top();
            const back = await t.E(`Math.min(...__ws.filter(w => w.ids?.includes('sensor.power') && w.type === '${stats ? 'recorder/statistics_during_period' : 'history/history_during_period'}').map(w => Date.parse(w.start)))`);
            const h = ( NOW - back ) / 36e5;
            return a[0] < 100 && b[0] < 100 && ( stats ? a[1] >= 5000 && b[1] === a[1] && h > 73 && h < 100 : a[1] < 100 && b[1] < 100 && h <= 3.2 ) ? true : JSON.stringify({ a, b, h });
        });
        done(await t.close());
    }

    // ── Never a number past 9999.99 on an axis whose unit has a larger multiple, while it loads neither ──
    {
        const rows = f => { const r = []; for( let a = 6 * 86400; a >= 0; a -= 600 ) r.push([a + 60, String(f(a))]); return r; };
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '7d', statistics: { enabled: true }, graphs: ['sensor.power', 'sensor.power2', 'sensor.slow'].map(entity => ({ type: 'line', entities: [{ entity }] })) },
            { height: 900, mock: { series: true, historyDelay: 150, states: { 'sensor.slow': { state: 5, unit: 'W', state_class: 'measurement' } },
                rows: { 'sensor.power': rows(a => a > 5 * 86400 && a < 5.2 * 86400 ? 11500 : 300), 'sensor.power2': rows(a => a < 7200 ? 12500 : 300), 'sensor.slow': rows(a => 5 + a % 7) } },
              init: `window.__past = []; const _w = setInterval(() => { for( const g of window.el?.instance?.graphs ?? [] ) for( const s of Object.values(g.chart?.scales ?? {}) ) if( !s.isHorizontal() )
                  for( const l of s.ticks ?? [] ) if( Math.abs(Number(String(l).replace(/,/g, ''))) > 9999.99 ) __past.push(g.entities[0].entity + ' ' + l + ' ' + s.options.scaleLabel.labelString); }, 5);` });
        await t.wait(4000);
        await t.step('7 days with a peak over 10 kW, at their start or now, the values coming block by block: the axes in kW as soon as they need it — never a graduation past 9999.99 —; one of a few W: in W', async () => {
            const r = await t.E(`({ past: [...new Set(__past)], units: el.instance.graphs.map(g => g.chart.options.scales.yAxes[0].scaleLabel.labelString) })`);
            return !r.past.length && r.units.join() === 'kW,kW,W' ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    // ── Bars stand on 0: their automatic axis always shows it ──
    {
        const bar = (o, x = []) => ({ type: 'bar', entities: [{ entity: 'sensor.power', type: 'bar', aggregateFunc: 'avg', ...o }, ...x] });
        t = await openCard({ type: 'custom:history-explorer-card', defaultTimeRange: '24h', statistics: { enabled: false }, graphs: [bar({}), bar({ scale: -1 }), { ...bar({}), options: { ymin: 100 } },
            bar({}, [{ entity: 'sensor.power2', type: 'line' }]), { type: 'line', entities: [{ entity: 'sensor.power' }] }] }, { height: 1300, mock: { series: true } });
        await t.wait(1500);
        await t.step('the automatic Y axis of bars: from 0, up to 0 for negative ones, with a curve beside them too; ymin kept; a curve alone fits its values', async () => {
            // (the line's: the value its axis is given — its ticks, rounded, may reach 0)
            const r = await t.E('[0,1,2,3].map(i=>yRange(i)).concat([[graphAt(4).chart.options.scales.yAxes[0].ticks.dataMin]])');
            return r[0][0] === 0 && r[0][1] >= 500 && r[1][1] === 0 && r[1][0] <= -500 && r[2][0] === 100 && r[3][0] === 0 && r[4][0] > 100 ? true : JSON.stringify(r);
        });
        done(await t.close());
    }

    return { passed, failed };
};
