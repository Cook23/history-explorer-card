// From history data to what the graphs draw: one dataset per entity for the time window
// shown — line modes (smart, stepped...), bars by interval, circular values, timelines.
// Part of HistoryCardState (added to it in history-explorer-card.js).

import { parseColorValue, parseFillValue, fillValue, translucent, NO_FILL, colorForValue, isColorSeries, isBlendable, blendedColorForValue } from "./history-default-colors.js";
import { seriesId, seriesOf, isDirectionAttribute, isNotDirectionName, msOf, HOUR_MS, DAY_MS } from "./history-series.js";
import { barColumns, RAW_INTERVAL, STATE_NOT_LISTED, minMaxBand, INDIRECT_OPTIONS, isCurveType } from "./history-options.js";
import { heldValues, groupValues, withEmptyGroups, groupOf, DIFFERENCES, meanOf, wrapDiff, wrap, inTurn } from "./history-stats.js";
import { perf } from "./card-perf.js";
import { maxOf, insertAll } from "./history-arrays.js";
import { isMissingState, numberOf, isNumber } from "./history-units.js";
import { chooseYAxis, rangeIndex } from "./card-yscale.js";
import { keyOf } from "./history-entity-store.js";

// The steadiness of the scale of an arrowline's arrows' length (see arrowLengthMax): as the
// automatic Y axis' yScaleSteadiness, its default — fixed
const ARROW_SCALE_STEADY = 0.5;
// The room between two arrows of an arrowline, in px — each arrow the mean of that zone
// (Chart.js, deps/timeline.js: the dataset's arrowSpacing; the length's scale, arrowLengthMax)
const ARROW_SPACING_PX = 30;

// The opacities of an arrowline's light and solid fills — its own, an exception set by the user: the
// arrows are drawn over it in the same color, a solid one would hide them
const ARROW_FILLS = { light: 0.1, solid: 0.2 };

const Chart = window.HXLocal_Chart;
const moment = window.HXLocal_moment;

// Pixels under which a timeline's states following each other are merged ('multiple',
// _timelineRows)
const MERGE_PX = 2;

// The series option k of entity e reads (k: one of INDIRECT_OPTIONS, in its one form), or
// null: an entity_id — or one of its attributes, after it (climate.salon.hvac_action) — whose
// state then holds the value; or the `entity` (and `attribute`) of thresholds, whose value
// they then compare instead of the value shown
export function optionSeriesOf(e, k)
{
    const c = e?.[k];
    const id = typeof c === 'string' ? c : ( c && typeof c === 'object' && typeof c.entity === 'string' ) ? seriesId(c.entity, c.attribute) : '';
    return isColorSeries(id) ? id : null;
}

// The series entity e's options read (optionSeriesOf), each once
export function optionSeriesIdsOf(e)
{
    return [...new Set(INDIRECT_OPTIONS.map(k => optionSeriesOf(e, k)).filter(Boolean))];
}

// The parsers of a value an entity's state holds, by option (see _optionFunction): a color's,
// a fill's; an arrows' length's, a number
const _STATE_VALUE = {
    color: parseColorValue,
    fill: parseFillValue,
    arrowLength: v => isNumber(v) ? { color: numberOf(v) } : null,
};

// A series' states, as they are, and how long each lasts (heldValues), the last one until `until`
const _statesOf = (rows, until) => heldValues(rows, until, undefined, s => s).values;

export class CardDatasets
{
    // --------------------------------------------------------------------------------------
    // Colors: `color` is a value (a color, or thresholds on the value shown), an entity
    // whose state holds one, or thresholds on the value of an entity — then it varies along
    // the curve, with that entity's history. Evaluated at each point (each bar): a curve
    // changes color on a point, never between two.
    // --------------------------------------------------------------------------------------

    // Option k of entity e (INDIRECT_OPTIONS) at time t (ms) for the value v, or undefined
    // when none applies: (t, v) => its value — thresholds compare v, or the series' value they
    // name; a series' state holds it. An angle's v, in whatever turn its curve places it: compared as its
    // value (inTurn). Its color: blended from a threshold to the next (blendsColor). null when e's option is a value itself — nothing to
    // evaluate. history: the history of the series read, by id (see optionSeriesIds)
    _optionFunction(e, k, history)
    {
        const _ce = optionSeriesOf(e, k);
        const _spec = typeof e[k] === 'object' && e[k] !== null ? e[k] : null;
        const _P = this.circularPeriodOf(e), _own = _P ? v => inTurn(v, _P) : v => v;
        const _at = k === 'color' && this.blendsColor(e) ? blendedColorForValue : colorForValue;
        if( !_ce ) return _spec && !( 'color' in _spec ) ? (t, v) => _at(_spec, _own(v)) : null;
        // (the series' states over time, each read once — the calls come in increasing time:
        // thresholds compare them; else each holds a value)
        const _states = _statesOf(history?.[_ce] ?? [], Infinity).map(({ t, y }) => ({ t, state: y, spec: _spec ? null : _STATE_VALUE[k](y) }));
        let i = -1;
        return (t, v) => {
            if( i >= 0 && _states[i].t > t ) i = -1;
            while( i + 1 < _states.length && _states[i + 1].t <= t ) i++;
            if( i < 0 ) return undefined;
            return _spec ? colorForValue(_spec, _states[i].state) : colorForValue(_states[i].spec, _own(v));
        };
    }

    // Is entity e's color blended from one threshold on its value to the next (colorTransition: smooth, see
    // isBlendable)
    blendsColor(e)
    {
        return !optionSeriesOf(e, 'color') && this.resolveOption(e, 'colorTransition') === 'smooth' && isBlendable(typeof e.color === 'object' ? e.color : null);
    }

    // Option k of entity e now (INDIRECT_OPTIONS), for its current value: thresholds on it, or
    // on the series' value now; the value the series holds now; else the option's value
    // itself — undefined when none applies
    optionNow(e, k)
    {
        const _ce = optionSeriesOf(e, k);
        const _state = id => this.stateOf(id)?.state;
        if( _ce && typeof e[k] === 'object' ) return colorForValue(e[k], _state(_ce));
        const _spec = _ce ? _STATE_VALUE[k](_state(_ce)) : typeof e[k] === 'object' && e[k] !== null ? e[k] : e[k] === undefined ? null : { color: e[k] };
        return ( k === 'color' && this.blendsColor(e) ? blendedColorForValue : colorForValue )(_spec, numberOf(this.valueNow(e)));
    }

    // The color of entity e now, for its current value — the legend's, and the curve's until
    // its history is drawn; the palette's (e.paletteColor) when no valid color applies
    entityColor(e)
    {
        const c = this.optionNow(e, 'color');
        return typeof c === 'string' ? c : e.paletteColor;
    }

    // Is option k of entity e read — thresholds, another entity's state —, not a value itself
    isRead(e, k)
    {
        return !!optionSeriesOf(e, k) || ( typeof e[k] === 'object' && e[k] !== null );
    }

    // The fill of entity e drawn as kind (entityKind) as a style, f its fill's value (see fillLeaf) and
    // c its color there — the one way a fill becomes what is drawn, a curve's, a bar's, an arrowline's,
    // its color varying or not —: light, its color light; solid, its color; fade, { fade: c } (its color
    // fading out downwards); a color: that one — in color c when its color varies (varies: its
    // transparency only) —; undefined for none: false, a color that shows nothing, a bar entity's drawn as
    // a raw curve (interval 4: not filled like a bar). An arrowline's light and solid at their own
    // opacities (ARROW_FILLS)
    fillStyle(e, kind, f, c, varies)
    {
        if( f === undefined || f === false || ( kind === 'line' && e.type === 'bar' ) ) return undefined;
        if( f === 'fade' ) return { fade: c };
        if( kind === 'arrowline' && ARROW_FILLS[f] ) return translucent(c, ARROW_FILLS[f]);
        if( f === 'solid' ) return c;
        const _f = fillValue(f, c);
        if( !varies ) return _f;
        const _like = Chart.helpers.color(_f), _c = Chart.helpers.color(c);
        return _like.valid && _like.alpha() && _c.valid ? _c.alpha(_like.alpha()).rgbString() : undefined;
    }

    // A fill style (see fillStyle) as one color: a fill fading out, its color light (as the
    // top of its gradient); none, transparent
    fillAsColor(f)
    {
        return typeof f === 'object' ? fillValue(true, f.fade) : f ?? NO_FILL;
    }

    // The fill of entity e drawn as kind now, as a style (see fillStyle): what its legend shows, an
    // arrowline's background
    entityFill(e, kind)
    {
        return this.fillStyle(e, kind, this.isRead(e, 'fill') ? this.optionNow(e, 'fill') : e.fill, this.entityColor(e), false);
    }

    // What entity e drawn as kind looks like along its time: a function (t, v) → its color and its
    // fill's style (fillStyle) for the value v at t — each read there when it varies (_optionFunction),
    // else as it is —; null when neither varies
    _lookFunction(e, kind, history)
    {
        const colorFn = this._optionFunction(e, 'color', history), fillFn = this._optionFunction(e, 'fill', history);
        if( !colorFn && !fillFn ) return null;
        const _fixed = this.entityColor(e);
        return (t, v) => {
            const color = colorFn ? colorFn(t, v) ?? e.paletteColor : _fixed;
            return { color, fill: this.fillStyle(e, kind, fillFn ? fillFn(t, v) : e.fill, color, !!colorFn) };
        };
    }

    // The colors of a curve's points (look: _lookFunction's): the dataset's colorSteps (one where its
    // color or its fill changes), and its own colors made those of the point now (the last one at or
    // before now) — the legend's — or, its color's thresholds blended (blendsColor), the stops of the
    // dataset's gradient over its Y axis (hecValueGradient: Chart.js draws it) and each point's own
    // color, its fill's steps along the time when it varies. A fill fading out: each step's in its color,
    // the whole curve's (hecFillFade) without steps
    _applyPointColors(ds, e, s, look)
    {
        const _blend = this.blendsColor(e), _fillRead = this.isRead(e, 'fill');
        ds.hecValueGradient = undefined;
        if( _blend ) {
            ds.hecValueGradient = e.color.thresholds.map(([k, c]) => ({ value: k, color: c, fill: _fillRead ? undefined : this.fillAsColor(this.fillStyle(e, 'line', e.fill, c, true)) }));
            ds.pointBackgroundColor = s.map(pt => look(msOf(pt.x), pt.y).color);
        }
        const _steps = [];
        const _now = this.askNow();
        let _prev, _current;
        for( const pt of s ) {
            const t = msOf(pt.x), l = look(t, pt.y), fill = l.fill ?? NO_FILL;
            const _key = l.color + '|' + ( typeof fill === 'object' ? 'fade:' + fill.fade : fill );
            if( _key !== _prev ) _steps.push({ x: t, borderColor: _blend ? undefined : l.color, backgroundColor: fill });
            _prev = _key;
            if( t <= _now || _current === undefined ) _current = { c: l.color, fill };
        }
        // (thresholds blended: the steps only for a fill that varies)
        ds.colorSteps = _steps.length > 1 && ( !_blend || _fillRead ) ? _steps : undefined;
        if( _current ) {
            ds.borderColor = _current.c;
            if( !_blend ) ds.pointBackgroundColor = _current.c;
            ds.backgroundColor = this.fillAsColor(_current.fill);
            ds.hecFillFade = !ds.colorSteps && typeof _current.fill === 'object';
        }
    }

    // --------------------------------------------------------------------------------------
    // Graph data generation
    // --------------------------------------------------------------------------------------

    // 'smart' line mode: a curve while the source reports, and a flat plateau — the last
    // known value held — over each of its silences, instead of a diagonal or a spline
    // bridging the gap to the next value. Same rules as the lowpass_dt integration:
    // - the source's usual interval between values is an EMA (alpha 0.1) of the intervals,
    //   seeded with their median (and σ with their median absolute deviation) so that a
    //   first long interval can't skew it;
    // - an interval longer than mean + 3σ + 0.1 s (never under 1 s) is a silence, and only
    //   counts as that limit in the EMA (lowpass_dt's first-sample-after-silence rule);
    // - the curve resumes one usual interval before the value that ends the silence (a
    //   virtual point at t0 − mean on the plateau), so the spline only ever joins values
    //   the source actually reported at its usual rhythm.
    // Plateaus are marked for Chart.js (hecPlateauEnd on the point ending one: straight,
    // dashed segment; hecVirtual: curve-shaping only, never shown or hovered). An ongoing
    // silence (last value to now / the end of the window) is a plateau too.
    // Note: Home Assistant only records a value when it changes, so a "silence" here is
    // "no new value recorded" — a steady source looks the same, and the plateau is
    // equally right for it (the last value still holds).
    _applySilencePlateaus(s, raw, extended)
    {
        if( raw.length < 3 || s.length < 2 ) return s;

        const _dts = [];
        // (an interval with statistics in it — raw[i].afterStats — is no interval of the source:
        // neither a silence nor counted in its usual interval)
        for( let i = 1; i < raw.length; i++ ) {
            const dt = raw[i].t - raw[i - 1].t;
            if( dt > 0 && !raw[i].afterStats ) _dts.push(dt);
        }
        if( _dts.length < 2 ) return s;
        _dts.sort((a, b) => a - b);
        let mean = _dts[Math.floor(_dts.length / 2)];
        // σ seeded the same robust way: from the median absolute deviation (×1.4826, its
        // ratio to σ for normally distributed values) — not 0, which would make the first
        // limit mean + 0.1 s and turn the first bit of timing jitter into a "silence"
        const _dev = _dts.map(d => Math.abs(d - mean)).sort((a, b) => a - b);
        const sigma0 = 1.4826 * _dev[Math.floor(_dev.length / 2)];
        let m2 = mean * mean + sigma0 * sigma0;
        const _limit = () => Math.max(mean + 3 * Math.sqrt(Math.max(0, m2 - mean * mean)) + 100, 1000);

        const tOf = p => msOf(p.x);
        // (the values known may go past what's drawn — a window in the past —: the ongoing
        // silence judged at the last value at or before the end drawn, by the limit then)
        const _endT = tOf(s[s.length - 1]);
        let _limitEnd = _limit(), _lastIn = raw[0].t <= _endT ? raw[0] : null;
        const gaps = [];
        for( let i = 1; i < raw.length; i++ ) {
            const dt = raw[i].t - raw[i - 1].t;
            if( dt <= 0 || raw[i].afterStats ) continue;
            const limit = _limit();
            let dtStat = dt;
            if( dt > limit ) {
                gaps.push({ ta: raw[i - 1].t, y: raw[i - 1].y, tb: raw[i].t, lead: mean });
                dtStat = limit;
            }
            mean = 0.9 * mean + 0.1 * dtStat;
            m2   = 0.9 * m2   + 0.1 * dtStat * dtStat;
            if( raw[i].t <= _endT ) { _limitEnd = _limit(); _lastIn = raw[i]; }
        }

        const out = s.slice();

        // Inserts the plateau start point (the last value before the silence) right before
        // index k, unless it's already there — decimation may have dropped it
        const ensureStart = (k, ta, y) => {
            if( k > 0 && tOf(out[k - 1]) >= ta ) return k;
            out.splice(k, 0, { x: ta, y });
            return k + 1;
        };

        let k = 0;
        for( const gap of gaps ) {
            while( k < out.length && tOf(out[k]) < gap.tb ) k++;
            if( k === 0 || k >= out.length ) continue;
            // (the point drawn before the value ending the silence is the column of pixels holding
            // that value — its point drawn at the middle of the time its values cover, the
            // silence's last part included —, or already past the plateau's end. The plateau ends
            // where that column begins; a silence within a column — it begins before the
            // silence does —: nothing to show, a point put there would go back in time)
            let _at = k, _end = gap.tb - gap.lead;
            if( out[k - 1].columnTo > gap.tb || tOf(out[k - 1]) >= _end ) {
                const _from = out[k - 1].columnFrom;
                if( _from == null || _from <= gap.ta ) continue;
                _at = k - 1; _end = _from;
            }
            _at = ensureStart(_at, gap.ta, gap.y);
            k = this._insertPlateau(out, _at, _end, gap.y);
        }

        // Ongoing silence: from the last recorded value to the extension point at the end
        const last = _lastIn;
        const end = out[out.length - 1];
        if( extended && last && tOf(end) - last.t > _limitEnd ) {
            const kEnd = ensureStart(out.length - 1, last.t, last.y);
            out[kEnd].hecPlateauEnd = true;
        }

        return out;
    }

    // A silence's plateau put in a curve's points out, before index at: flat until end at the
    // value held y — the last one known, as lowpass_dt, never the mean of a column of pixels
    // (or of a period of statistics) it begins in: the curve goes from that mean to the value
    // held where the column ends; a column lasting until the plateau's end: nothing to show →
    // the index after it (drawing only: no point of its own, hecVirtual)
    _insertPlateau(out, at, end, y)
    {
        const p = out[at - 1], _points = [{ x: end, y, hecPlateauEnd: true, hecVirtual: true }];
        if( p.y !== y ) {
            if( !( p.columnTo < end ) ) return at;
            _points.unshift({ x: p.columnTo, y, hecVirtual: true });
        }
        insertAll(out, at, _points);
        return at + _points.length;
    }

    // The graphs' datasets from the history (result: each entity's, in the graphs' order) —
    // graphs: only those (the others as they are), none: every one
    buildChartData(result, colorHistory, graphs = null)
    {
        // The time window drawn: now (the later of this device's clock and Home Assistant's: see
        // card-history.js askNow), its start and end
        const w = { now: moment(this.askNow()), start: moment(this.startTime), end: moment(this.endTime) };

        let id = 0;

        for( let g of this.graphs ) {

            if( graphs && !graphs.includes(g) ) { id += g.entities.length; continue; }

            let updated = false;

            for( let j = 0; j < g.entities.length; j++, id++ ) {

                if( this.state.updateCanvas && this.state.updateCanvas !== g.canvas ) continue;

                const e = g.entities[j];
                const _dataset = g.chart.data.datasets[j];
                let s = [];
                const _tp = performance.now();

                if( result && result.length > id ) {

                    // Per entity: a bar graph can hold curves too (see entityKind)
                    const _kind = this.entityKind(g, e);
                    // (its states as internal values: nothing after converts any — a timeline's and an
                    // arrowline's without a state_map; a timeline's, texts, are drawn as they are)
                    const _rows = this.internalRows(e, result[id], isCurveType(_kind));
                    if( _kind === 'timeline' ) {
                        s = this._timelineRows(g, _statesOf(_rows, w.now.valueOf()), w);
                        _dataset.blockFills = this._timelineFills(e, s, colorHistory);
                    } else {
                        // (any other: numbers, by the one path — history-stats.js)
                        let held = this._heldValues(_rows, Math.min(w.now, w.end));
                        if( _kind === 'line' ) this.keepValueSamples(g, j, held.values);

                        // Circular values (angles): placed as a continuous curve, see _placeCircular
                        const _circP = isCurveType(_kind) ? this.circularPeriodOf(e) : null;
                        let _circBand = false;
                        if( _circP ) ({ held, band: _circBand } = this._placeCircular(held, _circP, w));

                        const _look = this._lookFunction(e, _kind, colorHistory);
                        if( _kind === 'line' ) {
                            s = this._lineSamples(e, held, w, g.chart.hecPlotWidth());
                            if( _circBand ) this._markCircularJumps(s, _circP);
                            if( _look ) this._applyPointColors(_dataset, e, s, _look);
                        } else if( _kind === 'bar' ) {
                            s = this._barSamples(g, e, held.values, w);
                            // (each bar's own, when they vary)
                            const _looks = _look ? s.map(p => _look(p.x, p.y)) : [];
                            if( _looks.length ) Object.assign(_dataset, { borderColor: _looks.map(l => l.color), backgroundColor: _looks.map(l => this.fillAsColor(l.fill)),
                                hecFillFade: _looks.map(l => typeof l.fill === 'object') });
                        } else {
                            const _len = this._arrowLengths(g, e, colorHistory);
                            s = this._arrowColumns(e, held.values, w, g.chart.hecPlotWidth(), _len);
                            _dataset.arrowLength = _len?.drawn;
                            _dataset.arrowWeighting = this.resolveOption(e, 'arrowWeighting');
                            _dataset.arrowSpacing = ARROW_SPACING_PX;
                            Object.assign(_dataset, this._arrowColors(s, _look));
                        }
                    }

                }

                _dataset.data = s;
                // (timed while the performance test records: the points worked out from the rows)
                perf.add('points', performance.now() - _tp);

                updated = true;

            }

            if( updated ) { this.applyTimeAxis(g); this.showValues(g); }

        }
    }

    // A series' values and its gaps (history-stats.js heldValues), the last one until `until` (ms): a
    // state without a number is a gap — unavailable or unknown with showUnavailable, one a stateMap
    // doesn't list with showMissingState —, else the value before it goes on
    _heldValues(rows, until)
    {
        return heldValues(rows, until, state => state === STATE_NOT_LISTED ? this.pconfig.showMissingState : this.pconfig.showUnavailable && isMissingState(state));
    }

    // The time entity e's rows are read over for graph g (see card-history.js cachedHistory):
    // the window widened to the whole groups at its edges, each worked out from all its
    // values — a column of pixels or an aggregation's group (_groupsOf), a bar's interval, an
    // arrow's zone —; a timeline's, from its column's start (its narrow blocks merged from
    // there: the same while the window moves within a column) → [from, to] (ms)
    rowsSpan(g, e)
    {
        const [t0, t1] = this.windowTimes(), r = Math.max(1, t1 - t0), px = Math.max(1, g.chart.hecPlotWidth());
        const _kind = this.entityKind(g, e);
        if( _kind === 'line' ) { const G = this._groupsOf(this.resolveAggregation(e), r / px); return [G.start(t0), G.next(G.start(t1))]; }
        if( _kind === 'bar' ) {
            const G = this._barGroups(g);
            return [G.start(t0), G.next(G.next(t1))];
        }
        if( _kind === 'arrowline' ) { const Z = ARROW_SPACING_PX * r / px; return [Math.floor(t0 / Z) * Z, ( Math.floor(t1 / Z) + 1 ) * Z]; }
        // (a timeline: its narrow blocks merged from a column of pixels' start — see _timelineRows)
        const C = r / px;
        return [Math.floor(t0 / C) * C, t1];
    }

    // Is series id drawn from all the cache knows of it (knownHistory) — a curve in smart mode,
    // its silences worked out there: drawn again when its history outside the window comes
    drawnFromKnownHistory(id)
    {
        return this.graphs.some(g => g.entities.some(e => e.entity === id && this.lineModeOf(e) === 'smart'));
    }

    // Entity e's band (showMinMax, see minMaxBand) for a point of a column with count values —
    // stat: statistics in it —: drawn everywhere ('all', 'min', 'max'), on the statistics only,
    // on the history only; nowhere else (a single value of the history has no band: what's
    // shown is what was recorded) → its sides ({ min, max }), null: none
    bandWanted(e, stat, count)
    {
        const b = minMaxBand(e.showMinMax);
        if( !b || ( !stat && count < 2 ) ) return null;
        return b.where === 'all' || ( b.where === 'statistics' ) === !!stat ? b : null;
    }

    // A curve's points: its values — or, in each column of pixels of the plot area
    // (columns) holding more than one (or an hour of statistics, its rows marked statistics),
    // one point: their mean (weighted by how long each lasted) at the middle of the time
    // they cover, with their min and max (columnMin, columnMax), that time (columnFrom, columnTo) and
    // whether statistics are in it (statistics: their period, statisticsPeriod) — what the screen can show of them, the
    // columns on a grid of time fixed from 1970 (the same from one refresh, or one part of
    // a long window, to the next); the band between their min and max (yMin, yMax) where
    // showMinMax wants it (bandWanted) —, its last value carried to the end of the window
    // (or now), its silences as plateaus in smart mode
    _lineSamples(e, held, w, columns)
    {
        let s = [];
        const _width = columns > 0 ? ( w.end.valueOf() - w.start.valueOf() ) / columns : 0;
        const _until = ( w.now > w.end ? w.end : w.now ).valueOf();
        // (fixedValue — mini-graph-card's fixed_value: its last value, flat over the whole
        // window)
        const _latest = held.values[held.values.length - 1];
        const { values: _values, gaps: _gaps } = this.resolveOption(e, 'fixedValue') && _latest
            ? { values: [{ ..._latest, t: w.start.valueOf(), end: _until, min: _latest.y, max: _latest.y, stat: false }], gaps: [] } : held;

        // (the groups the values are put in: each column of pixels — or, aggregated
        // (_groupsOf), the groups asked, never narrower than a column)
        const _agg = this.resolveAggregation(e), G = this._groupsOf(_agg, _width);
        // (a run of statistics held: its first period only, the rest is drawn as a silence — see _heldPlateaus)
        const _start = G.start(w.start.valueOf()), _held = groupValues(_values, G, _start, _until).map(g => ({ ...g, parts: g.parts.filter(p => !p.silence) })).filter(g => g.parts.length);
        const _groups = _agg.explicit ? withEmptyGroups(_held, G, _start, _until) : _held;
        _groups.forEach(({ from, to, parts }, k) => {
            const _own = parts.filter(p => p.own), prev = _groups[k - 1];
            const _from = _agg.explicit ? from : parts[0].a, _to = _agg.explicit ? Math.min(to, Math.max(_until, from)) : parts[parts.length - 1].b;
            // (aggregated, a group without a value: the point before; none for a difference: 0 — as
            // mini-graph-card does; within a gap: none, the curve broken there)
            if( !parts.length ) {
                const _gap = _gaps.some(t => t <= from && !_values.some(v => v.t > t && v.t <= from));
                s.push({ x: ( _from + _to ) / 2, y: _gap ? null : DIFFERENCES.includes(_agg.func) ? 0 : s[s.length - 1]?.y });
                return;
            }
            // (a column of pixels without a value recorded in it: nothing to show there — but after one
            // drawn as the mean of several, the value in force from its start, without which the curve
            // would go from the mean to the next point drawn, never at the value in force between them:
            // drawing only, never shown nor hovered — hecVirtual)
            if( !_agg.explicit && !_own.length ) {
                const _last = prev?.parts[prev.parts.length - 1];
                if( prev?.parts.length > 1 && prev.parts.some(p => p.own) && _last.v === parts[0].v ) s.push({ x: parts[0].a, y: parts[0].v.y, hecVirtual: true });
                return;
            }
            // (a single value of its own drawn as recorded, unless aggregated)
            if( !_agg.explicit && _own.length === 1 && !_own[0].v.stat ) { s.push({ x: _own[0].a, y: _own[0].v.y }); return; }
            // (an angle's in the turn it's placed in)
            const { y, lo, hi } = groupOf(_agg.func, parts, this.circularPeriodOf(e)), stat = parts.some(p => p.v.stat);
            const p = { x: ( _from + _to ) / 2, y, columnMin: lo, columnMax: hi, columnFrom: _from, columnTo: _to, statistics: stat };
            // (a group with no value recorded in it — only one in force: drawing only, never shown
            // nor hovered)
            if( !_own.length ) p.hecVirtual = true;
            // (the statistics' period: 5 minutes, an hour — the coarsest in the column)
            if( stat ) p.statisticsPeriod = maxOf(parts.map(x => x.v.period));
            // (its band over its time only: Chart.js links it to the next point's only where
            // their times meet — see showMinMax)
            // (one side only — min, max —: from the curve to that side)
            const _band = this.bandWanted(e, stat, _agg.explicit ? 2 : parts.length);
            if( _band ) Object.assign(p, { yMin: _band.min ? lo : y, yMax: _band.max ? hi : y, xMin: _from, xMax: _to });
            s.push(p);
        });

        // The last value carried to the end of the window, or to now when the window
        // reaches it (aggregated: its groups go there)
        let _extended = false;
        if( !_agg.explicit && s.length > 0 && s[s.length-1].x < _until && _values.length && !_gaps.some(g => g > _values[_values.length - 1].t) ) {
            s.push({ x: _until, y: _values[_values.length - 1].y });
            _extended = true;
        }

        if( !_agg.explicit && this.lineModeOf(e) === 'smart' ) {
            // Silences are detected on every value of the history the cache knows of the entity
            // (card-history.js knownHistory) — not on the columns, nor on the statistics (an hour of them is no
            // silence), nor only on the days the window touches: the same limits whatever the
            // window, changing only as the cache fills. Never across a time the cache doesn't
            // know (not loaded — drawn from statistics, or not asked yet): no interval there
            const _raw = [];
            const _toValue = this.valueFunctionOf(e, true), _period = this.valuePeriodOf(e, true);
            for( const x of this.knownHistory(e.entity) ) {
                const y = numberOf(this.internalValue(e, x.state, _toValue, _period));
                if( !isNaN(y) ) _raw.push({ t: x.t, y, afterStats: x.afterGap });
            }
            // (an ongoing silence only after a value of the history: statistics last until
            // their end)
            const _last = _values[_values.length - 1];
            s = this._applySilencePlateaus(s, _raw, _extended && !!_last && !_last.stat);
            s = this._heldPlateaus(s, _values, _until);
        }

        // (aggregated: its gaps are its groups without any value, above)
        return _agg.explicit ? s : this._withGaps(s, _values, _gaps, _until);
    }

    // The statistics Home Assistant made up — a run of periods where the sensor sent nothing,
    // held (see card-history.js heldRuns) — a silence too in smart mode: a plateau at its value
    // from the point drawn for it to the run's end, or the end of what's drawn (until), without
    // a band — nothing varies in a silence — unless the next point drawn is already past it (a
    // run within a column of pixels)
    _heldPlateaus(s, values, until)
    {
        const out = s.slice();
        for( const v of values ) {
            if( !v.stat || !v.held ) continue;
            const _end = Math.min(v.end, until), j = out.findIndex(p => msOf(p.x) >= _end);
            if( j <= 0 ) continue;
            const p = out[j - 1];
            if( p.hecVirtual || ( p.columnTo ?? msOf(p.x) ) < v.t ) continue;
            this._insertPlateau(out, j, _end, v.y);
        }
        return out;
    }

    // A curve's points s broken at each gap (its time, after a value — see _lineSamples): the
    // value before it held until it — never the point drawn, a column's mean —, then nothing until the
    // next value (a null point: Chart.js breaks the line there); no point drawn within it
    _withGaps(s, values, gaps, until)
    {
        for( const g of gaps ) {
            const _next = values.find(v => v.t > g)?.t ?? until;
            const _prev = values.filter(v => v.t < g).pop();
            s = s.filter(p => p.x <= g || p.x >= _next);
            const i = s.findIndex(p => p.x > g);
            insertAll(s, i < 0 ? s.length : i, _prev ? [{ x: g, y: _prev.y }, { x: g, y: null }] : [{ x: g, y: null }]);
        }
        return s;
    }

    // The groups a curve's values are put in, each one point: { start(t) — the start of the
    // group of time t —, next(start) — the start of the one after }. A column of pixels each,
    // on a grid of time fixed from 1970 (the same from one refresh, or one part of a long
    // window, to the next) — or, aggregated (resolveAggregation): a day (date), an hour
    // (hour), 1 / pointsPerHour hours on the local day's grid (2 h: 0:00, 2:00…); never
    // narrower than a column, nothing is drawn under a pixel
    _groupsOf(agg, width)
    {
        const _columns = { start: t => width > 0 ? Math.floor(t / width) * width : t, next: t => width > 0 ? ( Math.round(t / width) + 1 ) * width : Infinity };
        if( agg.groupBy === 'date' && width <= DAY_MS )
            return { start: t => moment(t).startOf('day').valueOf(), next: t => moment(t).add(1, 'day').valueOf() };
        const _w = agg.groupBy === 'hour' ? HOUR_MS : agg.pointsPerHour > 0 ? HOUR_MS / agg.pointsPerHour : 0;
        if( !_w || _w < width ) return _columns;
        const _local = t => moment(t).utcOffset() * 60e3;
        return { start: t => Math.floor(( t + _local(t) ) / _w) * _w - _local(t), next: t => t + _w };
    }

    // The intervals of bar graph g (BAR_INTERVALS), as groups (_groupsOf's form); length: how long
    // one is
    _barGroups(g)
    {
        const I = barColumns(g), length = moment.duration(...I.length);
        // (10 or 30 minutes: counted from the hour's start)
        const start = t => { const s = moment(t).startOf(I.start).valueOf(); return I.start === 'hour' ? s + Math.floor(( t - s ) / length) * length : s; };
        return { start, next: t => moment(t).add(length).valueOf(), length };
    }

    // A bar entity's bars, from its values (heldValues'): each interval of the graph (10 minutes, an
    // hour, a day, a week — from Monday — a month: BAR_INTERVALS) a group, its bar what it gives
    // (groupOf) — by aggregateFunc, else what the meter added in it: its rises (its falls, turned over
    // by a negative scale), a reset starting again from its new value; netBars, every step —, at the
    // middle of its interval
    _barSamples(g, e, values, w)
    {
        const s = [], G = this._barGroups(g), _start = G.start(w.start), _end = w.end + G.length;
        const _func = this.resolveAggregation(e).func ?? ( this.resolveOption(e, 'netBars') ? 'net' : this.scaleOf(e) < 0 ? 'fall' : 'rise' );
        let y;
        for( const { from, to, parts } of withEmptyGroups(groupValues(values, G, _start, _end), G, _start, Math.min(w.now, w.end)) ) {
            // (an interval without a value: the bar before's; none for a difference: 0)
            y = parts.length ? groupOf(_func, parts, this.circularPeriodOf(e)).y : DIFFERENCES.includes(_func) ? 0 : y;
            if( from < _start || from > _end ) continue;
            const x = from + G.length / 2;
            // (the time it covers, as a curve's column — its tooltip's title)
            s.push({ x, y, columnFrom: from, columnTo: to, statistics: parts.some(p => p.v.stat) });
        }
        return s;
    }

    // A timeline's rows: [start, end, state] blocks within the window, from its states (heldValues',
    // each as it is) — states following each other that are each narrower than MERGE_PX pixels merged
    // into one block ('multiple'): too thin to tell apart or to point at, unlike a wider one, always
    // drawn; a short state alone, and the last one, keep their own
    _timelineRows(g, values, w)
    {
        const _start = msOf(w.start), _end = Math.min(msOf(w.end), msOf(w.now)), _merge = MERGE_PX * ( msOf(w.end) - _start ) / Math.max(1, g.chart.hecPlotWidth());
        // (a state in force repeated: one block, judged by its whole length)
        const _blocks = [];
        for( const { t, end, y } of values ) {
            const _last = _blocks[_blocks.length - 1];
            if( _last?.y === y ) _last.end = end; else _blocks.push({ t, end, y });
        }
        const out = [];
        _blocks.forEach((b, k) => {
            const _last = out[out.length - 1], thin = b.end - b.t < _merge && k < _blocks.length - 1;
            if( thin && _last?.thin ) { _last.end = b.end; _last.y = 'multiple'; } else out.push({ ...b, thin });
        });
        return out.filter(b => b.end >= _start && b.t <= _end).map(b => [Math.max(b.t, _start), Math.min(b.end, _end), String(b.y)]);
    }

    // An arrowline's arrows' length (arrowLength) for entity e of graph g: undefined, none set
    // (their whole length); else { drawn } — the dataset's arrowLength, see deps/timeline.js.md:
    // { fraction }, a number (that part of it, in %); { max, unit }, a series or thresholds,
    // max its value giving the whole length (arrowLengthMax; thresholds: 100, each a length
    // in %), unit its unit (the tooltip's) —, with, read from a series or thresholds, at(t, v)
    // its value at time t for the value v (a number, else undefined; the calls in increasing
    // time) and the times its series changes (times: the values of an arrow's zone split
    // there, see _arrowColumns). history: the history of the series read, by id
    _arrowLengths(g, e, history)
    {
        const L = this.resolveOption(e, 'arrowLength');
        if( L === undefined || L === null ) return undefined;
        if( typeof L === 'number' ) return { drawn: { fraction: L / 100 } };
        const _e = { ...e, arrowLength: L }, fn = this._optionFunction(_e, 'arrowLength', history);
        const _times = _statesOf(history?.[optionSeriesOf(_e, 'arrowLength')] ?? [], Infinity).map(v => v.t);
        const at = (t, v) => { const x = fn(t, v); return typeof x === 'number' ? x : undefined; };
        // (thresholds: each gives a length itself, in % of the whole one)
        const drawn = typeof L === 'object' ? { max: 100, unit: '%' } : { max: this.arrowLengthMax(g, e, L, history), unit: this.getUnitOfMeasure(L) };
        return { drawn, at, times: _times };
    }

    // The means of a series' rows by zones Z ms long on a grid of time fixed from 1970 (each value for
    // as long as it lasts there) → [{ t: the zone's start, mean }], the zones holding a value only
    _zoneMeans(rows, Z)
    {
        const _until = this.askNow(), { values } = this._heldValues(rows, _until);
        return groupValues(values, this._groupsOf({}, Z), -Infinity, _until).filter(g => g.parts.some(p => p.b > p.a))
            .map(g => ({ t: g.from, mean: groupOf('avg', g.parts).y }));
    }

    // What fn(t, value) says of each of a row's blocks (s, [start, end, state]): at its middle, for
    // its value
    _ofBlocks(s, fn)
    {
        return s.map(b => fn(( msOf(b[0]) + msOf(b[1]) ) / 2, numberOf(b[2])));
    }

    // An arrowline's arrows' colors and backgrounds, each block's (_ofBlocks — look:
    // _lookFunction's): the dataset's arrowColors and
    // arrowBackgrounds (deps/timeline.js.md) — a fill fading out as it is, { fade: its color } — each
    // undefined when neither varies (the dataset's arrowColor, arrowBackground: the same for every arrow)
    _arrowColors(s, look)
    {
        const _looks = look ? this._ofBlocks(s, look) : null;
        return { arrowColors: _looks?.map(l => l.color), arrowBackgrounds: _looks?.map(l => l.fill ?? NO_FILL) };
    }

    // A timeline's blocks' fill, each block's (_ofBlocks): the dataset's blockFills (deps/timeline.js.md) — undefined when e's
    // fill is a value itself (the dataset's blockFill, the same for every block). history:
    // the history of the series read, by id
    _timelineFills(e, s, history)
    {
        const fillFn = this._optionFunction(e, 'fill', history);
        return fillFn ? this._ofBlocks(s, (t, v) => this.blockFillOf(fillFn(t, v))) : undefined;
    }

    // A timeline block's fill, from a fill value: none, fade, light, solid — any other (a color
    // of its own, none given) ignored: solid, a timeline's default
    blockFillOf(f)
    {
        if( f === false || f === NO_FILL ) return 'none';
        return f === 'fade' || f === 'light' ? f : 'solid';
    }

    // The value of series id giving entity e's arrows (of graph g) their whole length: arrowMax
    // set — a number —, that one; else chosen as the automatic Y axis chooses its top (see
    // card-yscale.js chooseYAxis: what is shown first, a steady scale second, at
    // ARROW_SCALE_STEADY), from the series over the time window and around it (history: the
    // series' history, by id) as the arrows show it: its means by the time of an arrow's zone
    // (ARROW_SPACING_PX of the plot — on a grid of time fixed from 1970 —, each value weighted by
    // how long it lasts there), their absolute values — the longest arrow at its whole length,
    // or nearly —, 0 at the bottom; a soft arrowMax (~value) reached at least. Kept for the next
    // update, by curve (keyOf: one per curve of the card) — never by its graph's id, which a
    // graph built again changes
    arrowLengthMax(g, e, id, history)
    {
        const M = this.resolveOption(e, 'arrowMax');
        if( typeof M === 'number' ) return Math.abs(M);
        const _soft = M?.soft !== undefined ? Math.abs(M.soft) : undefined;
        const [_t0, _t1] = this.windowTimes(), Z = ARROW_SPACING_PX * ( _t1 - _t0 ) / Math.max(1, g.chart.hecPlotWidth());
        const entries = this._zoneMeans(history?.[id] ?? [], Z).map(({ t, mean }) => ({ x: t, lo: 0, hi: Math.abs(mean) }));
        const _index = rangeIndex([entries]);
        const rangeOf = (t0, t1) => {
            const r = _index(t0, t1);
            return _soft === undefined ? r : { lo: 0, hi: Math.max(r?.hi ?? 0, _soft) };
        };
        this._arrowScales ??= new Map();
        const _key = keyOf(e);
        const a = chooseYAxis(this._arrowScales.get(_key), rangeOf, _t0, _t1,
                              { steady: ARROW_SCALE_STEADY, moving: !!this.state.drag, zero: true });
        if( a ) this._arrowScales.set(_key, a);
        return a?.max;
    }

    // An arrowline's rows, from its entity's values (heldValues') within the time window w, in the
    // columns of pixels of its plot (columns of them; as a curve's, on a grid of time fixed from 1970)
    // — what Chart.js averages over each arrow's zone, and the tooltip shows (deps/timeline.js.md): a
    // value alone in its columns, its own row — over the columns it fills alone, joined —; a column
    // holding several, one row (_arrowRow). A gap: no row
    _arrowColumns(e, values, w, columns, len)
    {
        const _start = msOf(w.start), _until = Math.min(msOf(w.end), msOf(w.now)), G = this._groupsOf({}, ( msOf(w.end) - _start ) / Math.max(1, columns));
        // (the values within the window, cut where their length's series changes, each with its length
        // there)
        const _cut = [], _times = len?.times ?? [];
        let c = 0;
        for( const v of values ) {
            const a = Math.max(_start, v.t), b = Math.min(_until, v.end);
            if( b <= a ) continue;
            while( c < _times.length && _times[c] <= a ) c++;
            for( let t = a, k = c; t < b; k++ ) {
                const end = Math.min(b, _times[k] ?? Infinity);
                _cut.push({ ...v, t, end, len: len?.at ? len.at(( t + end ) / 2, v.y) : undefined });
                t = end;
            }
        }
        const out = [];
        for( const { parts } of groupValues(_cut, G, _start, _until) ) {
            const _last = out[out.length - 1], [x] = parts;
            // (a value alone in its column, after itself alone in the one before: the same row)
            if( parts.length === 1 && _last?.[4].alone === x.v && _last[1] === x.a ) {
                const d = x.b - x.a, r = _last[4];
                _last[1] = x.b; r.span += d;
                if( x.v.len !== undefined ) { r.lenSpan += d; r.lenWeight += d * Math.abs(x.v.len); }
            } else out.push(this._arrowRow(e, parts));
        }
        return out;
    }

    // An arrowline's row of the parts of its values in a column (groupValues'; len: a value's length,
    // _arrowLengths) → [from, to, their mean (meanOf; a circular entity's in [0, period)), their
    // length's mean (undefined: none), { lo, hi — the lowest and highest, as differences to the mean
    // —, lenMin, lenMax, span — how long its values last —, lenSpan — those with a length —, lenWeight
    // — Σ how long × |length| —, byLen — their mean weighted by it (arrowWeighting: length) —,
    // statistics, statisticsPeriod, sides — showMinMax's sides there (bandWanted) —, turn, alone }]
    _arrowRow(e, parts)
    {
        const P = this.circularPeriodOf(e), _d = p => p.b - p.a, _y = p => p.v.y, _withLen = parts.filter(p => p.v.len !== undefined);
        const m = meanOf(parts, P, _y, _d, p => p.v.min, p => p.v.max), _len = meanOf(_withLen, 0, p => p.v.len, _d);
        const _sum = (l, f) => l.reduce((s, p) => s + f(p), 0), _byLength = p => _d(p) * Math.abs(p.v.len), lenWeight = _sum(_withLen, _byLength);
        const _shown = v => P ? wrap(v, P) : v;
        const statistics = parts.some(p => p.v.stat), statisticsPeriod = maxOf(parts.map(p => p.v.period));
        // (a circular entity's turn: its values followed in time order, each the shortest way
        // from the one before — from the first, how far it went each way and where it ended:
        // the turns of the rows of an arrow's zone joined, a whole turn or more seen, see
        // deps/timeline.js.md)
        let u = 0, lo = 0, hi = 0;
        if( P ) for( let k = 1; k < parts.length; k++ ) { u += wrapDiff(_y(parts[k]) - _y(parts[k - 1]), P); lo = Math.min(lo, u); hi = Math.max(hi, u); }
        return [parts[0].a, parts[parts.length - 1].b, _shown(m.mean), _len?.mean,
                { lo: m.lo - m.mean, hi: m.hi - m.mean, lenMin: _len?.lo, lenMax: _len?.hi,
                  span: _sum(parts, _d), lenSpan: _sum(_withLen, _d), lenWeight,
                  // (the direction weighted by how long × |length|)
                  byLen: lenWeight > 0 ? _shown(meanOf(_withLen, P, _y, _byLength).mean) : undefined,
                  statistics, ...( statisticsPeriod ? { statisticsPeriod } : {} ), sides: this.bandWanted(e, statistics, 2),
                  turn: P ? { first: _shown(_y(parts[0])), lo, hi, last: u } : undefined,
                  // (a value alone: which one — its row joined to the next column's when it's alone there too)
                  alone: parts.length === 1 ? parts[0].v : undefined }];
    }

    // --------------------------------------------------------------------------------------
    // How an entity is drawn: as a curve, bars or rows; circular values
    // --------------------------------------------------------------------------------------

    // How one entity of graph g is drawn: its bars, unless the graph's interval is 'raw
    // line' (4) — which only ever turns its bar entities into raw curves. A graph holding
    // at least one bar entity is a 'bar' graph (interval selector), its line entities
    // being drawn as curves over the bars.
    entityKind(g, e)
    {
        if( !isCurveType(g.type) ) return g.type;
        return ( g.type === 'bar' && e?.type === 'bar' && g.interval != RAW_INTERVAL ) ? 'bar' : 'line';
    }

    // Period of a circular entity (an angle: 0 and 360 are the same direction), or null —
    // `circular` in its one form (see normalizeOptions): false never; a period; absent
    // auto-detects (state_class measurement_angle, or a unit of exactly '°' — not °C/°F —
    // gives 360; an entity's state in °, unless its name — its object_id or its own name —
    // says it isn't a direction: see isNotDirectionName; an attribute in °, only when its
    // name says it's one: see isDirectionAttribute)
    circularPeriodOf(e)
    {
        const c = e?.circular;
        if( c === false ) return null;
        if( typeof c === 'number' ) return c;
        if( this.getStateClass(e.entity) === 'measurement_angle' ) return 360;
        if( this.valueUnitOf(e) !== '°' ) return null;
        const { entity, attribute } = seriesOf(e.entity);
        if( attribute ) return isDirectionAttribute(attribute) ? 360 : null;
        return isNotDirectionName(entity.split('.').pop()) || isNotDirectionName(this.nameOf(entity, { entity }, 'entity')) ? null : 360;
    }

    // Circular values (period P) placed for the time window shown (w), before they're grouped by column: a mean
    // across 0 needs them continuous. The rule is Chart.js's, the one for every circular
    // curve (Chart.hecCircular.place: continuous, around the circular mean of the window
    // shown — from the value in force at its start to the first one after its end, each
    // weighted by how long it is in force in it: the one rule, meanOf —, what is
    // loaded around it in the same turn; more than a turn there: each value in the turn
    // around that mean, band true, its jumps dashed by _markCircularJumps). A Y range set by
    // hand places them again around its middle (Chart.js, dataset option circularPeriod).
    _placeCircular(held, P, w)
    {
        const { values, gaps } = held, _t0 = w.start.valueOf(), _t1 = w.end.valueOf();
        if( !values.length ) return { held, band: false };
        const _first = Math.max(0, values.findLastIndex(v => v.t <= _t0)), k = values.findIndex(v => v.t > _t1), _last = k < 0 ? values.length - 1 : k;
        const { mean } = meanOf(values.slice(_first, _last + 1), P, v => v.y, v => Math.min(v.end, _t1) - Math.max(v.t, _t0));
        const { values: ys, band } = Chart.hecCircular.place(values.map(v => v.y), P, _first, _last, undefined, mean);
        // (its min and max move with it)
        return { held: { gaps, values: values.map((v, i) => ( { ...v, y: ys[i], min: v.min + ys[i] - v.y, max: v.max + ys[i] - v.y } )) }, band };
    }

    // A circular curve put in a one-turn band jumps where it crosses the band's edge (the
    // rule: Chart.hecCircular.jumps): the segment is drawn as a straight dashed line, like the
    // plateaus of the smart line mode — marked as a jump too (hecCircularJump), which Chart.js
    // unmarks when it puts the curve in another turn (circularPeriod). Q: the period in chart
    // units.
    _markCircularJumps(s, Q)
    {
        for( let k = 1; k < s.length; k++ )
            if( Chart.hecCircular.jumps(s[k - 1].y, s[k].y, Q) ) { s[k].hecPlateauEnd = true; s[k].hecCircularJump = true; }
    }
}
