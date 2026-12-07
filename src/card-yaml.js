// The card's configuration as YAML (Export ▸ YAML): the card, a graph or a curve as they
// are now — what the YAML and the menus set —, in the card's own syntax (an option's first
// name, never a synonym), the options kept on each device (LOCAL_ONLY_FIELDS: hidden,
// points, tooltips, Y axes locked) left out. Each level writes what it holds that the level
// above it in the export doesn't give it — the first level exported, what differs from the
// option's default:
//   simplified  those only — the card's look (look:) and entityOptions as the YAML says
//               them, the options they give left to them
//   complete    those, plus at each level the options the look sets, and the ones any of
//               its neighbours writes — the others of its level in the export: the card
//               exported, every graph and every curve of the card; a graph, its curves; a
//               curve alone, none —, each with its own; no entityOptions: each curve says
//               what they give it; each curve its name, as it's shown

import { OPTION_DEFAULTS, ENTITY_ONLY_KEYS, GRAPH_STORED_KEYS, GRAPH_SCOPE_KEYS, BAR_INTERVALS, CURVE_GRAPH_KEYS, GROUP_ALIGNMENT, typesCompatible,
         CURVE_LOOK_KEYS, CURVE_FIELD_OF, lookParts, minMaxValue, BOUND_OPTIONS, boundText, INDIRECT_OPTIONS, GRAPH_BLOCK_KEYS } from "./history-options.js";
import { LOCAL_ONLY_FIELDS } from "./card-storage.js";
import { seriesOf } from "./history-series.js";
import { NO_FILL, indirectYaml } from "./history-default-colors.js";
import { toYaml } from "./history-yaml.js";

const _LOCAL = new Set(LOCAL_ONLY_FIELDS);
// The options only an entity sets (ENTITY_ONLY_KEYS)
const _ENTITY_ONLY = new Set(ENTITY_ONLY_KEYS);
// A graph's options (its type and title aside), its bar interval last
const GRAPH_KEYS = [...GRAPH_STORED_KEYS.filter(k => !_LOCAL.has(k)), 'interval'];
// The card's keys that aren't options of the card: written apart (type, look, entityOptions,
// its graphs) or made into graphs (entities)
const CARD_APART = new Set(['type', 'look', 'graphs', 'entities', 'entityOptions']);

// (two values the same — whatever their keys' order, a key undefined as one absent)
const _plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
const _canon = v => JSON.stringify(v ?? null, (k, x) => _plain(x) ? Object.fromEntries(Object.keys(x).sort().filter(n => x[n] !== undefined).map(n => [n, x[n]])) : x);
const _same = (a, b) => _canon(a) === _canon(b);
// (what v says that base doesn't — a block (an object) key by key —, undefined: nothing)
function _diff(v, base)
{
    if( _plain(v) && _plain(base) ) {
        const o = {};
        for( const k in v ) { const d = _diff(v[k], base[k]); if( d !== undefined ) o[k] = d; }
        return Object.keys(o).length ? o : undefined;
    }
    return v === undefined || _same(v, base) ? undefined : v;
}
// (a bar interval's YAML name)
const _intervalName = code => BAR_INTERVALS.find(i => i.code === code)?.yaml ?? undefined;
// (a fill's value as the YAML writes it: light for true)
// (option k's value v as the YAML writes it: a bar interval by its name, a soft bound with its
// '~', a value read indirectly — thresholds, a series — as written: see indirectYaml)
// (a graph's options kept under names of their own — cursorMode… — written in their block:
// cursor.mode…, see GRAPH_BLOCK_KEYS; the card's, as its YAML writes them: its blocks)
const _BLOCK_NAMES = new Set(Object.values(GRAPH_BLOCK_KEYS).flatMap(b => Object.values(b)));
function _inBlocks(o)
{
    for( const [block, keys] of Object.entries(GRAPH_BLOCK_KEYS) )
        for( const [k, name] of Object.entries(keys) ) if( o[name] !== undefined ) { o[block] = { ...( o[block] ?? {} ), [k]: o[name] }; delete o[name]; }
    return o;
}
const _yamlValue = (k, v) => k === 'interval' ? _intervalName(v) : BOUND_OPTIONS.includes(k) ? boundText(v)
    : INDIRECT_OPTIONS.includes(k) && v !== undefined ? indirectYaml(v) : v;

export class CardYaml
{
    // The configuration a menu exports — the card (scope.kind 'card'), graph scope.g ('graph'),
    // curve scope.e of graph scope.g ('curve') —, simplified or complete (full): as an object,
    // as YAML
    yamlObject(scope, full)
    {
        const x = this._yamlContext(scope.kind, full);
        return scope.kind === 'card' ? this._cardYaml(x) : scope.kind === 'graph' ? this._graphsYaml(x, [scope.g])[0] : this._curvesYaml(x, scope.g, [scope.e])[0];
    }
    yamlText(scope, full)
    {
        return toYaml(this.yamlObject(scope, full));
    }

    // What every level of an export reads: its first level (root), complete or not (full), the
    // card's options as its YAML writes them (raw) and as they are with its look (card), the
    // look's (look)
    _yamlContext(root, full)
    {
        return { root, full, ...lookParts(this._this?.yamlConfig) };
    }

    // The card: its type, its look, its options, entityOptions (simplified), its graphs
    _cardYaml(x)
    {
        const o = { type: x.raw.type ?? 'custom:history-explorer-card' };
        if( x.raw.look !== undefined ) o.look = x.raw.look;
        const _src = x.full ? x.card : x.raw;
        // (the card's own entities — mini-graph-card's syntax —: their graph's title and type
        // its name and show_graph, written as that graph's)
        const _ownGraph = Array.isArray(x.raw.entities) ? ['name', 'showGraph'] : [];
        for( const k in _src ) {
            if( CARD_APART.has(k) || _ownGraph.includes(k) || _BLOCK_NAMES.has(k) ) continue;
            const _base = x.full ? OPTION_DEFAULTS[k] : _plain(x.look[k]) ? { ...OPTION_DEFAULTS[k], ...x.look[k] } : x.look[k] ?? OPTION_DEFAULTS[k];
            const v = x.full && k in x.look ? _src[k] : _diff(_src[k], _base);
            if( v !== undefined ) o[k] = _yamlValue(k, v);
        }
        if( !x.full && x.raw.entityOptions !== undefined ) o.entityOptions = x.raw.entityOptions;
        // (linked graphs — one group, several graphs —: a group:, its options beside it, each
        // graph its own)
        const _gs = this.graphsInDisplayOrder();
        const _blockOf = g => { const b = _gs.filter(h => this.sameGroup(h, g)); return b.length > 1 ? b : null; };
        const _groups = new Map(_gs.map(g => _blockOf(g)).filter(b => b && b[0]).map(b => [b[0], this._groupValues(x, b)]));
        const _ys = this._graphsYaml(x, _gs, g => { const b = _blockOf(g); return b ? _groups.get(b[0]) : null; });
        o.graphs = [];
        _gs.forEach((g, i) => {
            const _linked = _blockOf(g);
            if( !_linked ) o.graphs.push(_ys[i]);
            else if( _linked[0] === g ) {
                const _o = {};
                for( const [k, v] of Object.entries(_groups.get(g)) ) if( !_same(v, this._cardValue(x, k)) ) _o[k] = _yamlValue(k, v);
                _inBlocks(_o);
                o.graphs.push({ ..._o, group: _linked.map(h => _ys[_gs.indexOf(h)]) });
            }
        });
        return o;
    }

    // The options of block, a group of linked graphs written as a group:: its YAML group:'s — or,
    // the block one YAML item drawn as several graphs (an entity of a type its graph can't show),
    // that item's: they were its entities', they are its graphs' —; its alignment the block's —
    // its first curve's own, else its YAML group:'s (card-timerange.js _axisRoom: an alignment
    // lines up the elements of one level only, an exception agreed by the user — CLAUDE.md,
    // STANDARD)
    _groupValues(x, block)
    {
        const _item = block[0].graphId != null && block.every(g => g.graphId === block[0].graphId);
        const _yaml = this.groupConfig(block[0]) ?? ( _item ? this.graphConfig(block[0]) : null ) ?? {};
        const o = Object.fromEntries(GRAPH_KEYS.filter(k => k !== 'interval' && _yaml[k] !== undefined).map(k => [k, _yaml[k]]));
        const _a = block[0].entities[0]?.alignment ?? _yaml.alignment;
        if( _a !== undefined ) o.alignment = _a;
        return o;
    }

    // The option k of the card a level under it takes: the card's (with its look), else its
    // default
    _cardValue(x, k)
    {
        return x.card[k] ?? OPTION_DEFAULTS[k];
    }

    // The type graph g is written as: its YAML item's — or, its item drawn as several graphs (an
    // entity of a type its item's graph can't show, see card-graphs.js _combineTarget), its own
    _itemType(g)
    {
        const t = this.graphConfig(g)?.type;
        return t && typesCompatible(t, g.type) ? t : g.type;
    }

    // Whether graph g is the first one drawn of its YAML item (an item drawn as several graphs:
    // its title written on the first only; a graph added from the card: its own)
    _firstOfItem(g)
    {
        return g.graphId == null || this.graphsInDisplayOrder().find(h => h.graphId === g.graphId) === g;
    }

    // Graph g's own option k: its YAML's — for its Y axis and size, else the first of its
    // curves setting it (see addGraph) —, else its YAML group:'s, unless written in a group:
    // (grp: its options), which holds them; its interval for a bar graph. In a group:, its
    // alignment its YAML's only: its curves' is the block's (see _groupValues)
    _graphOwn(g, k, grp = null)
    {
        if( k === 'interval' ) return g.type === 'bar' ? g.interval : undefined;
        const v = this.graphConfig(g)?.[k] ?? ( grp ? undefined : this.groupConfig(g)?.[k] );
        if( v !== undefined || !GRAPH_SCOPE_KEYS.includes(k) || ( grp && k === 'alignment' ) ) return v;
        return g.entities.map(e => e[k]).find(v => v !== undefined && v !== null);
    }

    // Graph g's option k as it is (its own, else the level above it's), and as the level
    // above it in the export gives it: its group:'s (grp), else the card's (the first level
    // exported: its default) — in a group:, its alignment GROUP_ALIGNMENT (the graphs of a
    // block lined up with each other, see _groupValues)
    _graphValue(x, g, k, grp = null) { return this._graphOwn(g, k, grp) ?? ( grp ? this._graphBase(x, k, grp) : this._cardValue(x, k) ); }
    _graphBase(x, k, grp = null)
    {
        if( grp ) return k === 'alignment' ? GROUP_ALIGNMENT : grp[k] ?? this._cardValue(x, k);
        return x.root === 'card' ? this._cardValue(x, k) : OPTION_DEFAULTS[k];
    }

    // Graphs gs, the ones exported, each — the others its neighbours (complete: the options
    // any of them writes, each graph its own) —: its type, title, options, curves; groupOf(g):
    // the options of the group: g is written in, else null
    _graphsYaml(x, gs, groupOf = () => null)
    {
        const _written = g => GRAPH_KEYS.filter(k => ( k !== 'interval' || g.type === 'bar' ) && !_same(this._graphValue(x, g, k, groupOf(g)), this._graphBase(x, k, groupOf(g))));
        const _keys = x.full ? new Set([...gs.flatMap(_written), ...GRAPH_KEYS.filter(k => k in x.look)]) : null;
        return gs.map(g => {
            const o = { type: this._itemType(g) };
            const _title = this._firstOfItem(g) ? this.graphConfig(g)?.title : undefined;
            if( _title !== undefined ) o.title = _title;
            for( const k of GRAPH_KEYS.filter(k => _keys ? _keys.has(k) : _written(g).includes(k)) ) {
                const v = _yamlValue(k, this._graphValue(x, g, k, groupOf(g)));
                if( v !== undefined ) o[k] = v;
            }
            _inBlocks(o);
            o.entities = this._curvesYaml(x, g, g.entities);
            return o;
        });
    }

    // Curve e's options (their YAML names): its type, color and fill, those copied onto it
    // (curveOptionNames), those resolved from its graph (CURVE_GRAPH_KEYS) — the ones kept on
    // each device aside —; exported alone, its interval
    _curveKeys(x, e)
    {
        const _ks = [...CURVE_LOOK_KEYS, ...this.curveOptionNames(e), ...CURVE_GRAPH_KEYS].filter(k => !_LOCAL.has(CURVE_FIELD_OF[k] ?? k));
        return x.root === 'curve' ? [..._ks, 'interval'] : _ks;
    }

    // Curve e's option k as its entry holds it: its color when it's its own (colorSet — the
    // default one: none), its fill in the YAML's terms (none: false; light, solid, fade as
    // they are); its interval only exported alone (else its graph's)
    _curveOwn(x, e, k)
    {
        if( k === 'color' ) return e.colorSet ? e.color : undefined;
        if( k === 'fill' ) {
            const f = e.fill;
            if( f === undefined || f === null ) return undefined;
            if( f === NO_FILL ) return false;
            return f;
        }
        if( k === 'interval' ) return x.root === 'curve' && e.type === 'bar' ? e.interval : undefined;
        // (its band by the value's own name — all, not true)
        if( k === 'showMinMax' ) return minMaxValue(e.showMinMax);
        return e[CURVE_FIELD_OF[k] ?? k];
    }

    // Curve e's option k as the levels above it in the export give it: its graph's (its
    // type: the graph's), entityOptions' (simplified, the card exported), the card's — the
    // card's every-curve options, the graph exported first: its own options only —, else its
    // default (a bar's line mode: lines, a line's: curves; a color of its own: no fill; a
    // curve exported alone: the type its entity is shown with)
    _curveBase(x, g, e, k)
    {
        if( x.root !== 'curve' ) {
            // (its graph's, else its YAML group:'s — written beside group:, or on its graph
            // when exported alone —: the levels' chain, as resolveOption)
            const _gy = n => this.graphConfig(g)?.[n] ?? this.groupConfig(g)?.[n];
            if( k === 'type' ) return this._itemType(g);
            const _eo = x.root === 'card' && !x.full ? this.getEntityOptions(e.entity) ?? {} : {};
            const _card = ( x.root === 'card' && !_ENTITY_ONLY.has(k) && k !== 'type' ) || ( x.root === 'graph' && GRAPH_KEYS.includes(k) ) ? x.card[k] : undefined;
            const v = _gy(k) ?? _eo[k] ?? _card;
            if( v !== undefined ) return v;
        }
        if( k === 'type' ) return this.baseTypeOf(e.entity);
        if( k === 'lineMode' ) return this.defaultLineModeOf(e.type);
        // (the default fill: a bar's and a timeline's solid; light, none with a color defined)
        if( k === 'fill' ) return e.type === 'bar' || e.type === 'timeline' ? 'solid' : e.colorSet ? false : 'light';
        if( k === 'interval' ) return OPTION_DEFAULTS.interval;
        return OPTION_DEFAULTS[k];
    }

    // Curves es of graph g, each — the curves exported with it its neighbours: the card
    // exported, every curve of the card; a graph, its curves; a curve alone, none (complete:
    // the options any of them writes, each curve its own, else what the levels give it) —:
    // its entity (and attribute), its options
    _curvesYaml(x, g, es)
    {
        const _exported = x.root === 'card' ? this.graphs.flatMap(h => h.entities.map(e => [h, e])) : es.map(e => [g, e]);
        const _written = (h, e) => this._curveKeys(x, e).filter(k => { const v = this._curveOwn(x, e, k); return v !== undefined && !_same(v, this._curveBase(x, h, e, k)); });
        // (complete: its name too, each curve's as it's shown)
        const _keys = x.full ? new Set([..._exported.flatMap(([h, e]) => _written(h, e)), ..._exported.flatMap(([, e]) => this._curveKeys(x, e)).filter(k => k in x.look), 'name']) : null;
        // (what curve e shows of option k: its own, its color and fill as drawn, its name as
        // shown — nameMode's —, else what the levels give it)
        const _shown = (e, k) => this._curveOwn(x, e, k) ?? ( k === 'color' ? e.color : k === 'fill' ? e.fill : k === 'name' ? this.nameOf(e.entity, e) : undefined ) ?? this._curveBase(x, g, e, k);
        return es.map(e => {
            const { entity, attribute } = seriesOf(e.entity);
            const o = { entity };
            if( attribute ) o.attribute = attribute;
            for( const k of this._curveKeys(x, e).filter(k => _keys ? _keys.has(k) : _written(g, e).includes(k)) ) {
                const v = _keys ? _shown(e, k) : this._curveOwn(x, e, k);
                const _v = _yamlValue(k, v);
                if( _v !== undefined ) o[k] = _v;
            }
            return _inBlocks(o);
        });
    }
}
