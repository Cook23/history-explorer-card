// The values shown over a graph, as mini-graph-card shows them: each curve's value now, in
// its color (showState), and its minimum, average and maximum over the time window shown
// (showStats) — the minimum and the maximum with their time. Recomputed whenever the
// window or the data change, from the history itself (never from the points drawn, which
// may be decimated). Part of HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { formatNumber, humanValues, numberOf, significant, MEASURE_DIGITS, TOTAL_DIGITS, withUnit, isNumber } from "./history-units.js";
import { msOf, DAY_MS } from "./history-series.js";
import { asList } from "./history-arrays.js";
import { meanOf, wrap } from "./history-stats.js";
import { stateLabel, CHOICE_DOMAINS } from "./history-options.js";
const moment = window.HXLocal_moment;


// A curve's minimum, average (weighted by time: each value counts for as long as it lasted; an
// angle's — P its period —, Home Assistant's circular mean, in [0, P)) and maximum over [t0, t1]
// (ms) — values: heldValues', the first one possibly before t0 (the value in effect at t0) —,
// meanOf's; null when there's none
function curveStats(values, t0, t1, P = 0)
{
    // (each value over the part of [t0, t1] it lasted: from the one in effect at t0 on)
    const _parts = values.map(v => ({ v, a: Math.max(v.t, t0), b: v.open ? Math.max(v.t, t1) : Math.min(v.end, t1) }))
                         .filter(p => p.b > p.a || ( p.b === p.a && p.v.t >= t0 ));
    const m = meanOf(_parts, P, p => p.v.y, p => p.b - p.a, p => p.v.min, p => p.v.max), _shown = v => P ? wrap(v, P) : v;
    return m && { min: { v: _shown(m.lo), t: _parts[m.iLo].a }, max: { v: _shown(m.hi), t: _parts[m.iHi].a }, average: { v: _shown(m.mean) } };
}

export class CardValues
{
    // Entity e's showState / showStats (resolveOption) — resolved when shown, never copied onto the entity: an exception agreed by
    // the user to the rule that a curve's options are its own (CLAUDE.md, STANDARD) — what's
    // shown over a graph is a property of the graph, not of the curve (showStateFor: first
    // names the graph's first curve): a curve moved to another graph takes that graph's
    _resolveShow(e, key)
    {
        return this.resolveOption(e, key);
    }

    // The values of entity j of graph g (heldValues'), kept for those shown over it
    keepValueSamples(g, j, values)
    {
        ( g.valueSamples ??= [] )[j] = values;
    }

    // The values over graph g, given to its chart to show (Chart.js hecSetValues — it draws
    // them, and says when one is clicked: customEvent, zone 'value'): each curve's value now
    // (showState), then, for each curve showing them, its statistics over the window shown —
    // none: nothing shown. On a narrow card (narrowCard), as mini-graph-card keeps them:
    // layout 'narrow'. A hover on a curve shows the value it is on in its place: format
    showValues(g)
    {
        // (its header follows the values now: its colors — see updateGraphHeader)
        this.updateGraphHeader(g);
        const _entities = g.entities.map((e, j) => ({ e, j, d: g.chart.data.datasets[j] }))
            .filter(x => x.d && ( !x.d.hidden || x.d.notDrawn ));
        // (showStateFor, showStatsFor: first — the graph's or the card's showState, showStats
        // only for its first curve; the others' own (on the entity, in entityOptions) — as
        // mini-graph-card shows its first entity's)
        const o = k => this.graphOption(g, k);
        const _show = (x, key, forKey) => ( o(forKey) === 'first' && x !== _entities[0] )
            ? x.e?.[key] ?? this.getEntityOptions(x.e?.entity)?.[key] : this._resolveShow(x.e, key);
        const _states = _entities.filter(x => _show(x, 'showState', 'showStateFor'));
        const _stats = _entities.map(x => ({ ...x, which: _show(x, 'showStats', 'showStatsFor') ?? [] })).filter(x => x.which.length);
        if( !_states.length && !_stats.length ) { g.chart.hecSetValues(null); return; }
        // (its curve's color — or with stateAdaptiveColor: false, the text's)
        const _curveColor = x => typeof x.d.borderColor === 'string' ? x.d.borderColor : this.entityColor(x.e);
        const _color = x => this.resolveOption(x.e, 'stateAdaptiveColor') ? _curveColor(x) : 'var(--primary-text-color)';
        const [t0, _end] = this.windowTimes(), t1 = Math.min(_end, this.askNow());
        // (a time as the time axis writes it — the card's clock: hour24, else Home Assistant's)
        const _time = t => moment(t).format(t1 - t0 <= DAY_MS ? this.i18n.styleTimeTicks : this.i18n.styleDateTicks + ', ' + this.i18n.styleTimeTicks);
        const states = _states.map(x => {
            // (show_indicator: a dot in its curve's color before it)
            const _ind = this.resolveOption(x.e, 'showIndicator') ? _curveColor(x) : false;
            return { curve: x.j, key: x.e.entity, color: _color(x), indicator: _ind, ...this.valueText(x.d, this.valueNow(x.e), { named: this.pconfig.stateTextMode !== 'raw' }) };
        });
        const stats = _stats.map(x => {
            const st = curveStats(g.valueSamples?.[x.j] ?? [], t0, t1, this.circularPeriodOf(x.e) ?? 0);
            return st && { curve: x.j, key: x.e.entity, color: _color(x), name: _stats.length > 1 ? ( x.d.name ?? x.e.entity ) : null,
                           cells: x.which.map(k => { const h = this.valueText(x.d, st[k].v);
                               return { stat: k, label: i18n('ui.values.' + k), value: withUnit(h.text, h.unit), time: k !== 'average' ? _time(st[k].t) : null }; }) };
        }).filter(x => x);
        // (a value at a point of curve j — the point hovered: as its value now, with its time;
        // a circular curve's given by Chart.js in [0, period), as its labels show it)
        const format = (j, y, x) => {
            const d = g.chart.data.datasets[j];
            const h = this.valueText(d, Number(y));
            return { text: h.text, unit: h.unit, time: _time(msOf(x)) };
        };
        // (the icon with them, alignIcon: state; their place, alignState; their size, fontSize
        // — mini-graph-card's)
        g.chart.hecSetValues({ layout: this.narrowCard() ? 'narrow' : 'row', states, stats, format,
            align: o('alignState'), fontSize: o('fontSize'), icon: this.graphStateIcon(g) });
    }

    // What dataset d's internal values vs (one, or several in one unit) are written as, wherever they're
    // shown — the one way: its legend, its tooltip, its timeline's blocks, the values over its graph —
    // → { text, texts, unit ('' for none) }: with a stateMap, the label of the state (a text) or of the
    // place drawn (a number) — one it doesn't list, as it is —; a number, written for a person (humanText;
    // unit: another one than the curve's; choose: false, written in it as it is); a text — a
    // choice's name (CHOICE_DOMAINS), a digit or not —, named as Home Assistant names it (getLocalizedState;
    // named: false, as it is); prefix: false, no multiple chosen (humanText)
    valueText(d, vs, { unit, choose, named = true, prefix } = {})
    {
        const _list = asList(vs), _texts = texts => ({ text: texts[0], texts, unit: '' });
        if( d.stateMap?.length ) return _texts(_list.map(v => stateLabel(d.stateMap, typeof v === 'number' ? Math.round(v) : v) ?? ( typeof v === 'number' ? '' : String(v) )));
        if( !_list.every(isNumber) || CHOICE_DOMAINS.includes(d.domain) )
            return _texts(_list.map(v => named ? this.getLocalizedState(String(v), d.domain, d.device_class, d.entity_id) : String(v)));
        const h = this.humanText(d, _list.map(numberOf), unit, choose, prefix);
        return { ...h, unit: h.unit ?? '' };
    }

    // Values vs of curve d (dataset: its unit, rounding, total, entity_id, toInternal, imposedAs) written for
    // a person (a legend's value, a tooltip, the values over a graph…), in one unit → { text,
    // texts, unit }: the curve's rounding when set (the YAML's: its decimals, its unit as it is),
    // a meter's in its unit (total); else written as people
    // read them (history-units.js humanValues: one prefix for the curve, from what it usually
    // takes — knownRange, all the card knows of it: none known yet, its unit as it is —, 4
    // significant digits, 7 for a total). unit: another one than the curve's (an arrow's
    // length): as it is, the curve's values saying nothing of it. choose: false — the unit already
    // chosen elsewhere (the legend's: its axis'), written in it, never another multiple. prefix: false —
    // set by the user: no multiple chosen for a value alone, without a curve (the entity selector's);
    // siConversionFactor's kept
    humanText(d, vs, unit = d?.unit, choose = unit === d?.unit, prefix = true)
    {
        // (the multiple the YAML imposes — siConversionFactor —: written in it, none chosen)
        const _as = choose ? d?.imposedAs : undefined;
        if( _as ) return this.humanText(d, asList(vs).map(v => v / _as.multiple), _as.unit, false);
        const _list = asList(vs), _digits = d?.total ? TOTAL_DIGITS : MEASURE_DIGITS, nl = this.numberLocale();
        const _fixed = d?.rounding !== undefined;
        // (the YAML's: as it is; a meter — total, total_increasing —: its unit as Home Assistant
        // gives it, set by the user: an index read in kWh, as its meter and Home Assistant show it)
        if( _fixed || d?.total ) {
            const texts = _list.map(v => _fixed ? formatNumber(v, d.rounding, nl) : significant(v, _digits, nl));
            return { text: texts[0], texts, unit };
        }
        const r = choose && prefix && d?.entity_id ? this.internalRange(d.entity_id, d.toInternal ?? Number) : null;
        const h = humanValues(_list, unit, _digits, r ? Math.max(Math.abs(r.lo), Math.abs(r.hi)) : undefined, nl);
        return { text: h.texts[0], texts: h.texts, unit: h.unit };
    }
}
