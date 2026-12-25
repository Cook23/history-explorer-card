// The graphs on the page: built from the entity list (the store) — each entity's defaults,
// the graph it joins —, placed in the display order, linked to the graphs of their group,
// rebuilt, removed. What one graph is for Chart.js is card-charts.js's. Part of
// HistoryCardState (added to it in history-explorer-card.js).

import { defaultColors, colorSpec, fillKept, NO_FILL, CLASS_COLORS, UNIT_CLASSES } from "./history-default-colors.js";
import { seriesOf } from "./history-series.js";
import { i18n } from "./languages.js";
import { keyOf, entityIdOf, isGroup } from "./history-entity-store.js";
import { areSICompatible, axesFit } from "./history-units.js";
import { typesCompatible, GRAPH_SCOPE_KEYS, HEADER_ALIGNS, CURVE_LEVEL_KEYS, CURVE_VALUE_KEYS, CURVE_FIELD_OF, CARD_ENTITY_KEYS, GRAPH_DEFAULTS, isCurveType, isRowType } from "./history-options.js";

// The icon of an entity without its own, by its device class (mini-graph-card's)
const DEVICE_CLASS_ICONS = { humidity: 'mdi:water-percent', illuminance: 'mdi:brightness-5', temperature: 'mdi:thermometer',
    battery: 'mdi:battery', pressure: 'mdi:gauge', power: 'mdi:flash', signal_strength: 'mdi:wifi', motion: 'mdi:walk',
    door: 'mdi:door-closed', window: 'mdi:window-closed', presence: 'mdi:account', light: 'mdi:lightbulb' };
import { appendAll, insertAll } from "./history-arrays.js";
const Chart = window.HXLocal_Chart;

// The room above a timeline's or arrowline's rows when they fill the graph, in px (rowsTopRoom):
// minimal, less than half the height of the icons at the graph's top;
// and the plot's top then: Chart.js keeps ROWS_LABELS_ROOM above them anyway (half their
// labels' height — a smaller padding changes nothing), the room added above it
const ROWS_TOP_ROOM = 5, ROWS_LABELS_ROOM = 6;
// The height of an arrowline's band (px: deps/timeline.js rowHeight)
const ARROW_BAND_PX = 30;
// A graph flagged (flagGraphs): its outline cleared that long after it's been seen, at the
// latest that long after it was flagged (ms)
const FLAG_SEEN_MS = 1500, FLAG_LATEST_MS = 15000;

export class CardGraphs
{
    // --------------------------------------------------------------------------------------
    // Graphs in the display order
    // --------------------------------------------------------------------------------------

    // The height of a graph of type with n entities, its options config (px): its height —
    // else the card's for its type —, its interval selector's, its units' row's (unitsRowHeight).
    // (a mixed bar/line graph is sized like a line graph, plus the interval selector)
    calcGraphHeight(type, n, config)
    {
        const h = config?.height, _units = this.unitsRowHeight(type, config);
        switch( type ) {
            case 'line': return ( h ? h : this.pconfig.lineGraphHeight ) + _units;
            case 'bar':  return ( h ? h : config?._mixed ? this.pconfig.lineGraphHeight : this.pconfig.barGraphHeight ) + 24 + _units;
            default:
                // (room for its tooltip, as large as its size says — see tooltipSize; its rows
                // moved down when they fill it — rowsTopRoom)
                return Math.max(this._rowsHeight(type, n, config), this._rowsGraphMinHeight()) + this.rowsTopRoom(type, n, config);
        }
    }

    // Graph g's height as it is now (calcGraphHeight: the window crossing SMALL_SCREEN_PX…): set
    // on it and its chart when it changed → whether it did
    fitGraphHeight(g)
    {
        const h = this.calcGraphHeight(g.type, g.entities.length, g.graphConfig);
        if( h === g.graphHeight ) return false;
        g.graphHeight = h;
        g.canvas.parentNode.style.height = h + 'px';
        g.chart.resize(undefined, h);
        return true;
    }

    // The height a timeline's or arrowline's n rows ask, its time labels included (px): each
    // row's (timelineBarSpacing), at least its band's and its name's above it
    _rowsHeight(type, n, config)
    {
        const _band = type === 'arrowline' ? ARROW_BAND_PX : this.pconfig.timelineBarHeight;
        return 34 + n * Math.max(this.pconfig.timelineBarSpacing, this.rowMinHeight(_band, type, config));
    }

    // A timeline's or arrowline's least height: room for its tooltip, as large as its size
    // says (tooltipSize)
    _rowsGraphMinHeight()
    {
        return { full: 130, compact: 115, slim: 90 }[this.tooltipSize()];
    }

    // The room above a timeline's or arrowline's n rows, in px: when they fill the graph (its
    // least height doesn't leave some above the first one), ROWS_TOP_ROOM — its first row
    // clear of the icons at the graph's top (the handle, the padlock, the close button);
    // else none
    rowsTopRoom(type, n, config)
    {
        return this._rowsHeight(type, n, config) >= this._rowsGraphMinHeight() ? ROWS_TOP_ROOM : 0;
    }

    // The top padding of a timeline's or arrowline's chart of n rows (Chart.js layout.padding):
    // its rows moved down by rowsTopRoom
    rowsTopPadding(type, n, config)
    {
        const _room = this.rowsTopRoom(type, n, config);
        return _room ? ROWS_LABELS_ROOM + _room : 0;
    }

    // A graph's header (mini-graph-card's): its name — its title, else, with showName, its
    // first curve's name — and its icon (showIcon: iconImage, else icon, else the entity's
    // own, else one by its device class), laid out by alignHeader (center by default, the
    // title alone; default: the name on the left, the icon on the right; left; right) and
    // alignIcon (right, left — or state: with the values over the graph, see
    // graphStateIcon), in fontSizeHeader px; the name and the icon in the color of the first
    // curve now with nameAdaptiveColor, iconAdaptiveColor. Each the graph's, else the
    // card's (graphOption). Updated with the values now (see showValues)
    updateGraphHeader(g)
    {
        const _h = g?.canvas && this.graphDiv(g)?.querySelector('.hec-graph-header');
        if( !_h ) return;
        const o = k => this.graphOption(g, k);
        const _first = g.entities[0];
        const _title = this.graphConfig(g)?.title;
        const _name = o('showName') === false ? undefined : _title ?? ( o('showName') === true && _first ? _first.name ?? this.nameOf(_first.entity, _first) : undefined );
        const _icon = o('showIcon') && o('alignIcon') !== 'state' ? this._graphIconElement(g) : null;
        _h.textContent = '';
        _h.style.display = ( _name === undefined && !_icon ) ? 'none' : 'flex';
        if( _h.style.display === 'none' ) return;
        const _align = o('alignHeader');
        Object.assign(_h.style, { alignItems: 'center', gap: '0.6em', padding: '0 10px', minWidth: '0',
            justifyContent: HEADER_ALIGNS[_align],
            fontSize: o('fontSizeHeader') ? o('fontSizeHeader') + 'px' : '' });
        const _color = _first ? this.entityColor(_first) : undefined;
        if( _name !== undefined ) {
            const n = document.createElement('span');
            n.className = 'hec-graph-name';
            n.textContent = _name;
            n.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0' + ( o('nameAdaptiveColor') && _color ? ';color:' + _color : '' );
            _h.appendChild(n);
        }
        if( _icon ) { if( o('alignIcon') === 'left' ) _icon.style.order = '-1'; _h.appendChild(_icon); }
    }

    // The icon a graph shows with its values (alignIcon: state, with showIcon), else null
    graphStateIcon(g)
    {
        const o = k => this.graphOption(g, k);
        return o('showIcon') && o('alignIcon') === 'state' ? this._graphIconElement(g) : null;
    }

    // A graph's icon (see updateGraphHeader): an image, or Home Assistant's icon element
    _graphIconElement(g)
    {
        const o = k => this.graphOption(g, k);
        const _first = g.entities[0];
        const _box = document.createElement('div');
        _box.className = 'hec-graph-icon';
        _box.style.cssText = 'flex:0 0 auto;display:flex;align-items:center;color:' +
            ( o('iconAdaptiveColor') && _first ? this.entityColor(_first) : 'var(--state-icon-color, #44739e)' );
        if( o('iconImage') ) {
            const i = document.createElement('img');
            i.src = o('iconImage'); i.height = 25;
            _box.appendChild(i);
        } else {
            const i = document.createElement('ha-icon');
            i.setAttribute('icon', o('icon') ?? this._entityIcon(_first?.entity));
            _box.appendChild(i);
        }
        return _box;
    }

    // An entity's icon: its own, else one by its device class (mini-graph-card's), else a
    // curve's
    _entityIcon(entity)
    {
        const a = this.stateOf(entity)?.attributes ?? {};
        return a.icon ?? DEVICE_CLASS_ICONS[a.device_class] ?? 'mdi:chart-line';
    }

    graphDiv(g)
    {
        // Returns the wrapper <div> containing a graph's canvas and its overlays
        return g.canvas.parentNode.parentNode;
    }

    _footerAnchor(gl)
    {
        // Returns the top-level child of #graphlist where the bottom toolbar block starts:
        // #tb_1 when the bottom toolbar/selector are shown (it renders before #rf_1), or
        // #rf_1 as a fallback — it's always rendered, even when both are hidden, so this
        // anchor always exists once the bottom section has been rendered at all. Graphs
        // must be inserted before it, never appended after — #graphlist holds both the
        // toolbars and the graphs since the v1.1.27 unified pipeline, unlike the pre-1.1.27
        // layout where toolbars lived outside it.
        const _anchorEl = this.byId('tb_1') ?? this.byId('rf_1');
        if( !_anchorEl ) return null;
        let _node = _anchorEl;
        while( _node && _node.parentNode !== gl ) _node = _node.parentNode;
        return _node;
    }

    // All graphs on the page, in true display order: pconfig.entities' own order decides
    // between different groupId blocks; within one groupId block (usually a single graph,
    // exceptionally several linked ones), graphIndex decides — position in pconfig.entities
    // does NOT reflect a block's internal graph order, that's the whole reason graphIndex
    // exists.
    // --- GRAPH-level order helpers (groupId + graphIndex — the full on-screen order) ---

    graphsInDisplayOrder()
    {
        const _seen = new Set();
        const _result = [];
        let _blockGroupId = Symbol();
        let _blockGraphs = [];
        const _flushBlock = () => {
            _blockGraphs.sort((a, b) => (a.entities[0]?.graphIndex ?? 0) - (b.entities[0]?.graphIndex ?? 0));
            appendAll(_result, _blockGraphs);
            _blockGraphs = [];
        };
        for( let en of this.store.list ) {
            if( typeof en !== 'object' ) continue;
            const _g = this.graphs.find(gr => gr.entities.some(e => keyOf(e) === keyOf(en)));
            if( !_g || _seen.has(_g) ) continue;
            if( en.groupId !== _blockGroupId ) { _flushBlock(); _blockGroupId = en.groupId; }
            _seen.add(_g);
            _blockGraphs.push(_g);
        }
        _flushBlock();
        return _result;
    }

    _firstGraph()
    {
        return this.graphsInDisplayOrder()[0] ?? null;
    }

    // The graph immediately before/after g on screen — needed to number a new graph's
    // graphIndex correctly in every situation, including inside a solid block of several
    // linked graphs.
    previousGraph(g)
    {
        const _all = this.graphsInDisplayOrder();
        const _idx = _all.indexOf(g);
        return (_idx > 0) ? _all[_idx - 1] : null;
    }

    nextGraph(g)
    {
        const _all = this.graphsInDisplayOrder();
        const _idx = _all.indexOf(g);
        return (_idx >= 0 && _idx < _all.length - 1) ? _all[_idx + 1] : null;
    }

    // --- GROUP-level order helpers (groupId only — a solid block of one or more linked
    // graphs is treated as a single unit; nothing can ever be inserted inside it) ---

    // The graph that follows g's whole group, per pconfig.entities' order — the source of
    // truth for display order (this.graphs is a working structure only, never reliable for
    // order). Scans forward from g's last entity in pconfig.entities for the next entry
    // whose groupId differs from g's — a run of same-groupId entries is one solid block, so
    // the first differing groupId is always the true next group.
    nextGroup(g)
    {
        const _lastEntity = g.entities[g.entities.length - 1];
        const _list = this.store.list;
        const _startIdx = this.store.indexOf(keyOf(_lastEntity));
        if( _startIdx < 0 ) return null;
        for( let i = _startIdx + 1; i < _list.length; i++ ) {
            const _e = _list[i];
            if( typeof _e !== 'object' || _e.groupId === g.groupId ) continue;
            const _candidateG = this.graphs.find(gr => gr !== g && gr.entities.some(en => keyOf(en) === keyOf(_e)));
            if( _candidateG ) return _candidateG;
        }
        return null;
    }

    // --------------------------------------------------------------------------------------
    // Linked graphs
    // --------------------------------------------------------------------------------------

    detachGraph(g)
    {
        // Removes a graph's wrapper div from the DOM and from this.graphs. Callers capture
        // the graph right after g in this.graphs BEFORE calling this, to use as addGraph's
        // `before` (insertBefore semantics) for whatever gets rebuilt in its place.
        this.graphDiv(g).remove();
        this.graphs.splice(this.graphs.indexOf(g), 1);
        this._releaseGraph(g);
    }

    // Removes g.entities[idx] and detaches g. If any entities remain, rebuilds g's
    // replacement in the same spot (right before whatever graph followed g) with the same
    // groupId — same "remove one entity from a combined graph" shared by splitCurve,
    // the cross-graph legend drag (source side), and entity removal. Callers still handle
    // whatever they do with the removed entity afterward (recreate it elsewhere, drop it,
    // move it into a target graph, etc.) — this only ever rebuilds what's LEFT of g.
    // nextG defaults to nextGroup(g), computed here — but a caller that mutates
    // pconfig.entities' order or their groupId BEFORE calling this (e.g. splitCurve,
    // regrouping the just-extracted entity under its new groupId first) must compute and
    // pass its own, since nextGroup's scan depends on that order already being final.
    // Returns the removed entity.
    detachAndRebuildRemaining(g, idx, nextG = undefined)
    {
        const _entity = g.entities[idx];
        const _remaining = g.entities.filter((_, i) => i !== idx);
        const _origGroupId = g.groupId;
        const _nextG = nextG !== undefined ? nextG : this.nextGroup(g);
        this.detachGraph(g);
        this.rebuildGraph(_remaining, _origGroupId, _nextG);
        return _entity;
    }

    // Each graph's move handle shown when the card has several graphs — a graph drawn again
    // only when it changes for it (a graph added or removed changes it for the others only
    // between one graph and two)
    _updateMoVisibility()
    {
        const _shown = this.graphs.length > 1;
        for( let g of this.graphs ) {
            if( !g.chart || g.chart.options.moveHandleVisible === _shown ) continue;
            g.chart.options.moveHandleVisible = _shown;
            this.redrawChart(g);
        }
    }

    // Graph g's chain icon and what is shown above it (Chart.js floating icons, drawn over the
    // graph — no room taken: never a layout for them): linked to the graph above (the same
    // group) — its icon shown —, that graph's chart and the elements above g (its header; above
    // the first graph, the toolbar's block — the room the floating icons may go up into ends
    // there), each read as it is when drawn (a chart built again: nothing to tell). Given when
    // its chart is built (_chartConfig), kept by _updateGroupLinkMarkers
    linkOptions(g)
    {
        const _sorted = this.graphsInDisplayOrder(), i = _sorted.indexOf(g);
        g._above = i > 0 ? _sorted[i - 1] : null;
        g._linkKey = this._linkKey(g);
        return { linkMarkerVisible: this._linkedAbove(g),
                 chartAbove: () => g._above?.chart ?? null,
                 elementsAbove: () => [this.graphDiv(g)?.querySelector('.hec-graph-header'), g._above ? null : this.byId('tb_0')?.parentElement].filter(Boolean),
                 linkMarkerTitle: `${i18n('ui.menu.linked_graphs')} — ${i18n('ui.menu.linked_graphs_merge')}` };
    }

    // Graph g linked to the graph above it (g._above: the same group)
    _linkedAbove(g)
    {
        return !!g._above && this.sameGroup(g._above, g);
    }

    // What graph g's chain icon and floating icons depend on (linkOptions): linked or not, the
    // graph above by its curves (one built again in its place: the same), first or not
    _linkKey(g)
    {
        return [this._linkedAbove(g), g._above ? g._above.entities.map(e => keyOf(e)).join() : ''].join('|');
    }

    // Every graph's chain icon and graph above as the graphs are now (their order, their
    // groups): a graph's changed — the graph above another one, or not linked any more —
    // drawn again (its floating icons: a render, no layout)
    _updateGroupLinkMarkers()
    {
        const _sorted = this.graphsInDisplayOrder();
        _sorted.forEach((g, i) => {
            g._above = i > 0 ? _sorted[i - 1] : null;
            const _key = this._linkKey(g);
            if( !g.chart || g._linkKey === _key ) return;
            g._linkKey = _key;
            g.chart.options.linkMarkerVisible = this._linkedAbove(g);
            g.chart.render({ duration: 0, lazy: true });
        });
    }

    // --------------------------------------------------------------------------------------
    // Adding and removing graphs from the view
    // --------------------------------------------------------------------------------------

    // No graph yet (the card's content made again): none on the page, the default colors
    // given from the palette's start
    clearGraphs()
    {
        for( const g of this.graphs ?? [] ) this._releaseGraph(g);
        this.graphs = [];
        this.pconfig.nextDefaultColor = 0;
    }

    // A new graph's id — the YAML's graphs' groups take theirs too (buildGraphListFromConfig)
    newGraphId()
    {
        return this.g_id++;
    }

    // Graphs gs taken off the page
    removeGraphs(gs)
    {
        for( const g of gs ) this.detachGraph(g);
    }

    // Graphs moved (in their display order) put right before (before) or after graph tgt on
    // the page; → whether they could be (false: a graph not where it should be — the page
    // re-rendered under it)
    placeGraphs(moved, tgt, before)
    {
        // (found again by their ids: the page may have been rendered again since)
        const _gl = this.byId('graphlist');
        const _div = g => this.byId(`graph${g.id}`)?.parentNode.parentNode;
        const _divs = moved.map(_div);
        const _tgtDiv = _div(tgt);
        if( !_gl || _divs.some(d => !d || d.parentNode !== _gl) || _tgtDiv?.parentNode !== _gl ) return false;
        let _anchor = _tgtDiv;
        if( !before ) {
            _anchor = _tgtDiv.nextSibling;
            while( _anchor && _divs.includes(_anchor) ) _anchor = _anchor.nextSibling;
            if( !_anchor || _anchor.parentNode !== _gl ) _anchor = this._footerAnchor(_gl);
        }
        for( const _div of _divs ) {
            if( _anchor ) _gl.insertBefore(_div, _anchor); else _gl.appendChild(_div);
        }
        this.graphs = this.graphs.filter(g => !moved.includes(g));
        const _i = this.graphs.indexOf(tgt);
        insertAll(this.graphs, before ? _i : _i + 1, moved);
        return true;
    }

    // The curves whose colors a curve's automatic one must differ from — set by the user: those
    // of its group of linked graphs (groupId), and of graph g it joins (none: a new graph)
    groupCurves(groupId, g = null)
    {
        const _graphs = this.graphs.filter(h => h === g || this.sameGroup({ groupId }, h));
        return _graphs.flatMap(h => h.entities);
    }

    // Graph g's block of linked graphs, in display order (g alone: a group of its own)
    linkedBlock(g)
    {
        return this.sameGroup(g, g) ? this.graphsInDisplayOrder().filter(h => this.sameGroup(h, g)) : [g];
    }

    // Same group of linked graphs (a static YAML graph split by double-click, or a group
    // split by a type change)?
    sameGroup(a, b)
    {
        return isGroup(a.groupId) && a.groupId === b.groupId;
    }

    // The controls drawn on the graphs as their number and their groups say: the handle
    // (when there are several graphs), the chain icon between two linked graphs
    refreshGraphControls()
    {
        this._updateMoVisibility();
        this._updateGroupLinkMarkers();
    }

    addGraph(entity_id, options = {})
    {
        // (its chart built at the end of the operation adding it — this one alone, or the one
        // it's part of: see buildingGraphs)
        this.buildingGraphs(() => this._addGraph(entity_id, options));
    }

    _addGraph(entity_id, { noAutoGroup = false, color = null, fill = null, before = null, hidden = undefined, isStatic = false, interval = null, groupId = null, entry = null, into = null, combine = this.pconfig.combineSameUnits } = {})
    {
        // Shows an entity: in a graph of its group it can join (its type, its sub-graph),
        // else — a new entity, without a group — in the last graph if its units are
        // compatible (combineSameUnits), else in a new graph placed right before `before`
        // (last when null). Options:
        //   noAutoGroup  never joins a graph: a new graph
        //   color, fill  the curve's color, else its entry's / entityOptions' / the palette's
        //   hidden       the curve hidden (else as its entry or entityOptions say)
        //   isStatic     a graph defined in YAML (no close button; kept static when rebuilt)
        //   interval     the bar interval of the graph
        //   groupId      the group the entity belongs to
        //   entry        its entry of the entity list (pconfig.entities), when it has one
        //   combine      without a group, joins the last graph whose units are compatible
        //   into         the graph it joins (a graph menu's Add), whatever the rules above

        if( this.stateOf(entity_id) == undefined ) return;

        const { graphProps: _graphProps, options: entityOptions } = this._optionsInGraph(entity_id, { groupId, graphId: entry?.graphId });

        // (let: becomes the graph's type below, once combined)
        let type = ( entry?.type ?? entityOptions?.type ) || this.baseTypeOf(entity_id);

        // The entity's single source of truth: entry is already the
        // pconfig.entities entry when the caller has one (the `_pe ?? en` pattern used
        // throughout this file). If not (a genuinely new entity), create one now and use
        // it — g.entities[0] below is this SAME object, never a copy, so there is nothing
        // left to keep in sync between "session" and "persisted" entity data.
        // (an entry that isn't a persisted entry yet — a plain runtime object —
        // is registered as one, rather than leaving a second, disconnected copy)
        const _pcEntry = this.store.add(entry ?? { entity: entity_id });
        _pcEntry.entity = entity_id;
        // The entity's own display type — kept per entity, since a graph can hold both
        // line and bar entities (see entityKind)
        _pcEntry.type = type;
        // A YAML entity's graph stays static whichever operation rebuilds it (uncombine,
        // drag, type change...) — not only the initial rebuild, which passes isStatic.
        if( _pcEntry.isStatic ) isStatic = true;

        const _ownFill = this._applyEntityDefaults(_pcEntry, type, entityOptions, { color, fill, hidden });

        let entities = [_pcEntry];

        // Captured so the merged graph can be reinserted at the removed graph's DOM position
        // instead of always landing at the end of #graphlist
        let _combineGl = null;
        let _combineInsertBefore = null;
        let _graphIndex;

        const _cand = into && this.graphs.includes(into) ? into : noAutoGroup ? null : this._combineTarget(_pcEntry, type, groupId, combine);
        if( _cand ) {

            // If no groupId provided, adopt the target graph's groupId
            if( groupId === null ) groupId = _cand.groupId;
            // (its options the graph's it joins — graphId, as its groupId)
            this.store.setGraphId(_pcEntry, _cand.graphId);
            entityOptions.graphId = _cand.graphId;

            // Joining an existing graph always adopts its groupId AND its graphIndex —
            // same rule, same reasoning: this is still the same displayed graph, and
            // inserting into a solid block of several linked graphs (the only case where
            // a groupId's members could have different graphIndex values) is forbidden
            // elsewhere, so every entity of _cand already shares one value.
            _graphIndex = _cand.entities[0].graphIndex ?? 1;

            this._freeColorIn(this.groupCurves(groupId, _cand), _pcEntry, _ownFill);

            // Add the new entity to the previous ones
            entities = _cand.entities.concat(entities);

            // Capture the DOM position of the graph being removed
            const _candDiv = this.graphDiv(_cand);
            _combineGl = _candDiv.parentNode;
            let _sib = _candDiv.nextSibling;
            while( _sib && !_combineGl.contains(_sib) ) _sib = _sib.nextSibling;
            _combineInsertBefore = _sib;

            // Delete the old graph, will be regenerated below including the new entity
            _candDiv.remove();
            this.graphs.splice(this.graphs.indexOf(_cand), 1);
            this._releaseGraph(_cand);

        } else {
            _graphIndex = this._newGraphIndex(before);
            this._freeColorIn(this.groupCurves(groupId), _pcEntry, _ownFill);
        }
        for( let e of entities ) e.graphIndex = _graphIndex;

        // entityOptions.groupId was frozen before the combine block resolved the final
        // groupId (e.g. adopting the target graph's groupId when it was null) — resync it
        // here so the graph object built below gets the correct, final groupId. _pcEntry
        // is g.entities[0] itself (no separate copy), so it must be kept in step too.
        entityOptions.groupId = groupId;
        _pcEntry.groupId = groupId;

        // Y axis bounds: the graph's own options first, else the first entity of the graph
        // that sets them (on its YAML entry), else entityOptions — taken from every entity
        // of the graph, not only the one being added.
        for( const _k of GRAPH_SCOPE_KEYS ) {
            if( _graphProps[_k] !== undefined ) continue;
            const _fromEntity = entities.map(e => e[_k]).find(v => v !== undefined && v !== null);
            if( _fromEntity !== undefined ) entityOptions[_k] = _fromEntity;
        }

        // The graph's own type: 'bar' as soon as it holds a bar entity (its line entities
        // then drawn as curves over the bars), otherwise the entities' type
        if( isCurveType(type) )
            type = entities.some(e => e.type === 'bar') ? 'bar' : 'line';
        const _mixed = type === 'bar' && entities.some(e => e.type !== 'bar');
        entityOptions._mixed = _mixed;
        // The bar interval of the graph: the one asked for, else the one saved with its
        // entities (any of them — a line entity rebuilt last must not reset it), else the
        // configured one. Needed before the graph is built: it decides how bar entities
        // are drawn (bars, or raw curves for interval 4).
        const _graphInterval = interval ?? entities.map(e => e.interval).find(v => v !== undefined && v !== null)
            ?? entityOptions?.interval ?? this.resolveOption(null, 'interval');
        entityOptions._graphInterval = _graphInterval;

        const h = this.calcGraphHeight(type, entities.length, entityOptions);

        const e = this._graphElement(type, h, _graphIndex, _graphInterval);

        this._placeGraphElement(e, before, _combineGl, _combineInsertBefore);

        // For bar graphs, the interval button opens the interval menu (as the range's)
        if( type == 'bar' && !this.ui.hideInterval )
            this.listenMenuButton(this.byId(`bd-${this.g_id}`), 'interval', this.g_id);

        // The graph, its chart built once the operation knows all its curves (buildingGraphs)
        const _g = this.addGraphToCanvas(this.newGraphId(), type, entities, entityOptions, isStatic);
        this.updateGraphHeader(_g); this._showPlot(_g);
        if( interval !== null && interval !== undefined ) {
            _g.interval = interval;
            this.showBarInterval(_g);
        }
    }

    // fn run as one operation on the graphs: the graphs it adds given all their curves first,
    // then each one's chart built once, at its end — never a chart built for a graph a curve
    // joins next (an operation within another: the outer one's end) → what fn returns
    buildingGraphs(fn)
    {
        this._buildingGraphs = ( this._buildingGraphs ?? 0 ) + 1;
        try { return fn(); }
        finally { if( --this._buildingGraphs === 0 ) this._buildPendingCharts(); }
    }

    // The charts of the graphs added without one yet built (see buildingGraphs): each with its Y
    // axes' lock, its interval selector in its top row; then the controls their number and
    // groups give every graph (its move handle, the chain icons)
    _buildPendingCharts()
    {
        const _new = this.graphs.filter(g => !g.chart);
        for( const g of _new ) {
            this.buildChart(g);
            this.restoreYAxisLock(g);
        }
        if( !_new.length ) return;
        this._updateMoVisibility();
        this._updateGroupLinkMarkers();
    }

    // Graph g let go — taken off the page, or made again —: its chart destroyed (Chart.js lets
    // go of it, of its events and of what it shows over the page), no longer watched (see
    // _watchShown)
    _releaseGraph(g)
    {
        this._shownObserver?.unobserve(g.canvas);
        this._offscreen?.delete(g); this._staleGraphs?.delete(g);
        g.chart?.destroy();
        g.chart = null;
    }

    // Graph g's Y axes locked again as its curves keep them (yAxisLock — see keepYAxisLock),
    // when they all keep the same ranges (a curve come from another graph keeps that one's:
    // then none); its curves given what it shows
    restoreYAxisLock(g)
    {
        const _v = g.entities.map(e => JSON.stringify(e.yAxisLock ?? null));
        const _ranges = _v.every(v => v === _v[0]) ? g.entities[0]?.yAxisLock : undefined;
        for( const e of g.entities ) e.yAxisLock = _ranges ?? undefined;
        if( _ranges ) g.chart.hecSetYAxisLocked(true, _ranges);
    }

    // A new graph's element e put in the page: where the graph it was combined from was (its
    // parent combineGl, before combineNext), else right before graph `before`, else last
    _placeGraphElement(e, before, combineGl, combineNext)
    {
        const gl = this.byId('graphlist');
        const _tgtDiv = ( before && before.canvas?.parentNode ) ? this.graphDiv(before) : null;
        if( combineNext && (combineGl ?? gl).contains(combineNext) ) {
            (combineGl ?? gl).insertBefore(e, combineNext);
        } else if( _tgtDiv && _tgtDiv.parentNode ) {
            // Insert right before `before` — "the graph this one belongs right before".
            // `before` null (or no longer valid) falls through to the last-position
            // fallback below, same as "nothing after it, insert last".
            _tgtDiv.parentNode.insertBefore(e, _tgtDiv);
        } else {
            const _footer = this._footerAnchor(gl);
            if( _footer ) gl.insertBefore(e, _footer); else gl.appendChild(e);
        }
    }

    // An entity's options in the graph at place ({ groupId, graphId } — an entry's): from the
    // lowest priority to the highest, the card's defaults, entityOptions, its group's (YAML
    // group:) options, its graph's own (YAML) options
    _optionsInGraph(entity_id, place)
    {
        const { groupId = null, graphId } = place ?? {};
        const graphProps = this.graphConfig(place) ?? {};
        // Only keys a level actually sets: a plain spread would let every graph-level key
        // left unset in YAML (stored as undefined) wipe the matching entityOptions value.
        const _defined = o => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined));
        const _definedGraphProps = { ..._defined(this.groupConfig(place)), ..._defined(graphProps) };
        // (the card's for every entity — CARD_ENTITY_KEYS — and every graph — those of its
        // scope —, under their defaults)
        const _card = Object.fromEntries([...CARD_ENTITY_KEYS, ...GRAPH_SCOPE_KEYS].map(k => [k, this.pconfig.cardOptions[k]]).filter(([, v]) => v !== undefined));
        return { graphProps: _definedGraphProps, options: { ...GRAPH_DEFAULTS, ..._card, ...this.getEntityOptions(entity_id), ..._definedGraphProps, groupId, graphId } };
    }

    // The options of a curve the levels above its own line give it — its graph's,
    // entityOptions', the card's (options: _optionsInGraph's; the others as card-config.js
    // resolves them for entity id at place — { groupId, graphId }, an entry's), else their defaults —, by its entry's
    // fields: copied onto the entry when it's added (_applyEntityDefaults), its own from then
    // on — a curve moved to another graph keeps them, as its color. Not the graph's
    // properties (yAxis, showState, showStats, showStateFor, showStatsFor): an exception agreed
    // by the user (CLAUDE.md, STANDARD) — they belong to the graph, resolved from it when drawn
    // (resolveYAxis, _resolveShow)
    _levelFields(id, place, keys = CURVE_LEVEL_KEYS)
    {
        const at = { entity: id, groupId: place?.groupId ?? null, graphId: place?.graphId };
        return Object.fromEntries(keys.map(k => [CURVE_FIELD_OF[k] ?? k, this.resolveOption(at, k)]));
    }

    // Series id as an entry with what its values are worked out and written by (CURVE_VALUE_KEYS), as
    // the card and entityOptions set them: a series not in a graph (the entity selector's)
    valueEntryOf(id)
    {
        return { entity: id, ...this._levelFields(id, null, CURVE_VALUE_KEYS) };
    }

    // The names of curve e's options copied onto it (_levelFields: their YAML names) — what's
    // a curve's, as the YAML export writes it
    curveOptionNames(e)
    {
        const _yaml = Object.fromEntries(Object.entries(CURVE_FIELD_OF).map(([k, f]) => [f, k]));
        return Object.keys(this._levelFields(e.entity, e)).map(f => _yaml[f] ?? f);
    }

    // A YAML entry as the entity gets it from every level of the YAML — its own line, then
    // its graph's, entityOptions', the card's (its type, color and fill as they set them, the
    // others _levelFields'): what the YAML says of it, wherever it says it — a change at any
    // level is the YAML speaking, option by option (card-storage.js _resolveEntity, the last
    // one to speak)
    yamlEntryOf(e)
    {
        const o = this._optionsInGraph(e.entity, e).options;
        const L = { type: o.type, color: o.color, fill: o.fill, ...this._levelFields(e.entity, e) }, out = { ...e };
        for( const k in L ) if( out[k] === undefined && L[k] !== undefined ) out[k] = L[k];
        return out;
    }

    // An entry's display settings it doesn't set itself: the color asked for (color, fill),
    // else the configuration's (colorSet), else the palette's; then each option from
    // entityOptions or the card's defaults. Returns the entry's own fill, as it was before
    // (an explicit per-entity fill always wins over the defaults and the palette's fill).
    _applyEntityDefaults(e, type, entityOptions, { color, fill, hidden })
    {
        const _ownFill = e.fill;
        // (a fill given — its own, asked for, a level's —, else the default: a bar's, solid)
        const _fillGiven = _ownFill !== undefined || fill != null || entityOptions?.fill !== undefined;
        // (lineColor — a color by place in a graph, its place: the YAML's, else where it's added —:
        // its graph's above its graph's color, the card's above the card's color, below
        // entityOptions' — each level's the more precise of its own, below the levels above it)
        const _gid = entityOptions?.groupId ?? null, _graphId = entityOptions?.graphId;
        e.linePlace ??= this.graphs.find(g => g.groupId === _gid && g.graphId === _graphId)?.entities.length ?? 0;
        if( color == null ) {
            const _lc = this._lineColorAt(e.entity, entityOptions, e.linePlace);
            if( _lc !== undefined ) { color = _lc; e.colorSet = true; }
        }

        e.fill = e.fill ?? "#00000000";

        // (for every type — a timeline doesn't draw them, but they must round-trip through
        // drag, uncombine and type changes)
        if( color ) {
            e.color = color;
            // (its own fill, else the default one — the card's, its graph's or entityOptions')
            e.fill = fill ?? entityOptions?.fill ?? NO_FILL;
        } else if( entityOptions?.color ) {
            e.color = entityOptions?.color;
            e.fill = _ownFill ?? entityOptions?.fill ?? NO_FILL;
            e.colorSet = true;
        } else if( e.color == null ) {
            // (none yet — a black chosen is a color like any other —, automatic: its class's color — the graph it joins gives it another one of its
            // class if that one's taken in its group, see _freeColorIn —, else the palette's)
            e.color = this.autoColor(e, []);
            e.fill = _ownFill ?? entityOptions?.fill ?? 'light';
        }
        e.fill = fillKept(e.fill);
        // A color that isn't a constant (an entity's, thresholds) or isn't valid: the
        // palette's where none applies (see entityColor)
        if( !colorSpec(e.color)?.color )
            e.paletteColor = e.paletteColor ?? this.getNextDefaultColor().color;

        // (every option of the curve the levels give it: its own from now on — see _levelFields)
        const L = this._levelFields(e.entity, entityOptions);
        for( const k in L ) e[k] = e[k] ?? L[k];
        e.hidden     = hidden !== undefined ? hidden : (e.hidden ?? entityOptions?.hidden);

        // (a bar's and a timeline's default fill: solid, its color defined or not)
        if( ( type == 'bar' || type == 'timeline' ) && !_fillGiven ) e.fill = 'solid';
        if( type == 'bar' ) e.lineMode = e.lineMode ?? entityOptions?.lineMode ?? this.defaultLineModeOf(type);

        return _ownFill;
    }

    // Can curves (entities) be shown in one graph — never more than two multiples of one SI
    // unit imposed there, each on its own Y axis (axesFit, axisCurveOf)
    fitsAxes(entities)
    {
        return axesFit(entities.map(x => this.axisCurveOf(x)));
    }

    // The graph an entry joins, if any:
    // - With an explicit groupId (static YAML graph, or any graph being rebuilt): the
    //   graph of that same group showing the same sub-graph (graphKey — see
    //   splitCurve) with a compatible type. Units are deliberately NOT checked here:
    //   the entities of one group are shown together by definition (a YAML graph is the
    //   author's explicit choice, a curve dropped there the user's), on two Y axes or one
    //   (see _assignYAxes). Only the type keeps them apart (a timeline or an arrowline
    //   can't share a chart) — those become linked graphs of the same group instead,
    //   re-combinable later.
    // - Dynamic with no groupId (brand-new entity from the UI): only the last graph is
    //   considered, joined if it has the same type and, for curves, compatible units
    //   (combine: combineSameUnits, or a graph rebuilt)
    // Never a graph already showing its series (a curve once per graph) — but in its own
    // group, one already showing another curve of it (a copy: the same series several times
    // in a YAML graph, mini-graph-card's way — see keyOf)
    _combineTarget(e, type, groupId, combine)
    {
        const _free = g => !g.entities.some(x => x.entity === e.entity);
        const _freeOfCurve = g => !g.entities.some(x => keyOf(x) === keyOf(e));
        // (set by the user: never two multiples of one SI unit on one axis — more than two in a
        // graph, imposed by siConversionFactor: the curve in another graph of its group, axesFit)
        const _fits = g => this.fitsAxes([...g.entities, e]);
        if( groupId !== null )
            return this.graphs.filter(g => g.groupId === groupId && _freeOfCurve(g) && typesCompatible(g.type, type) && g.entities[0]?.graphKey === e.graphKey && this._sameSavedGraph(g.entities[0], e) && _fits(g)).pop() ?? null;

        const _last = this.graphs[this.graphs.length - 1];
        return _last && _free(_last) && _last.type === type && _fits(_last) &&
               ( type == 'timeline' || combine && areSICompatible(this.valueUnitOf(e), this.valueUnitOf(_last.entities[0])) )
            ? _last : null;
    }

    // An entry with a color another of curves has (groupCurves: its group's — set by the user:
    // no two alike in a group of linked graphs): a free color instead — the next one of its
    // class (classColors), else the palette's — only for a color the card picked: one the
    // configuration sets (colorSet) is kept. (Checked against the real target, whether or not
    // the caller knew it — e.g. a brand-new entity created from the curve menu.)
    _freeColorIn(curves, e, ownFill)
    {
        if( e.color === undefined || e.colorSet ) return;
        const _usedColors = curves.filter(x => x !== e).map(x => x.color);
        if( !_usedColors.includes(e.color) ) return;
        const _free = this.autoColor(e, _usedColors);
        if( _free ) {
            e.color = _free;
            if( ownFill !== undefined ) e.fill = fillKept(ownFill);
        }
    }

    // lineColor's color for entity at place (linePlace) in the graph at graphPlace ({ groupId,
    // graphId } — an entry's): its graph's, else the card's when neither its graph nor
    // entityOptions set a color (undefined: none)
    _lineColorAt(entity, graphPlace, place)
    {
        const _g = this._optionsInGraph(entity, graphPlace).graphProps;
        return _g?.lineColor?.[place]
            ?? ( _g?.color === undefined && this.getEntityOptions(entity)?.color === undefined ? this.pconfig.cardOptions.lineColor?.[place] : undefined );
    }

    // The color the configuration gives curve e, as when it's made (_applyEntityDefaults):
    // its YAML line's, else lineColor's, else its graph's, entityOptions', the card's
    // (undefined: none — its color automatic, autoColor)
    configuredColor(e)
    {
        return this.yamlOwnOptionOf(e, 'color') ?? this._lineColorAt(e.entity, e, e.linePlace) ?? this._optionsInGraph(e.entity, e).options.color;
    }

    // The colors of what curve e measures, in order: its class's (CLASS_COLORS) — its entity's
    // device class, else its unit's (UNIT_CLASSES); an attribute: its unit's —, none for a
    // curve of no class
    classColors(e)
    {
        const { entity, attribute } = seriesOf(e.entity);
        const _dc = attribute ? undefined : this.stateOf(entity)?.attributes?.device_class;
        const _cls = CLASS_COLORS[_dc] ? _dc : UNIT_CLASSES[this.valueUnitOf(e)];
        return CLASS_COLORS[_cls] ?? [];
    }

    // Curve e's automatic color, the colors used taken aside (used: its group's other curves' — groupCurves
    // — none when it's made, its graph given after: _freeColorIn): the first of its class's
    // free, else the palette's next (the card's turn), else its first free (null: every one
    // taken)
    autoColor(e, used)
    {
        const _c = this.classColors(e).find(c => !used.includes(c));
        if( _c ) return _c;
        const _next = this.getNextDefaultColor().color;
        if( !used.includes(_next) ) return _next;
        return defaultColors.find(c => !used.includes(c.color))?.color ?? null;
    }

    // Each graph's graphIndex its place in the display order, 1 for the topmost — what a
    // load's rebuild gives them (buildGraphsFromStore): saved so, a device that only loads
    // the card finds them as they were saved, with nothing to save again (a new graph's
    // index is meanwhile an average — _newGraphIndex)
    renumberGraphs()
    {
        this.graphsInDisplayOrder().forEach((g, i) => g.entities.forEach(e => { e.graphIndex = i + 1; }));
    }

    // graphIndex of a new graph: a real number giving each graph's display order (1 =
    // topmost page-wide), tracked per entity (all entities of one displayed graph share the
    // same value) since there's no separate per-graph persisted structure. A new graph is
    // placed right before `before` (see addGraph's insertion) — its index is the average of
    // `before`'s index and its true on-screen previous neighbor's (0 if none, i.e. inserting
    // at the very top). `before` null means nothing follows: index is the last on-screen
    // graph's, rounded up, + 1 (or 1 if there are no graphs yet).
    _newGraphIndex(before)
    {
        if( before?.entities?.[0]?.graphIndex !== undefined ) {
            const _prevG = this.previousGraph(before);
            const _beforeIdx = _prevG?.entities?.[0]?.graphIndex ?? 0;
            return (_beforeIdx + before.entities[0].graphIndex) / 2;
        }
        const _all = this.graphsInDisplayOrder();
        const _lastIdx = _all[_all.length - 1]?.entities?.[0]?.graphIndex;
        return _lastIdx !== undefined ? Math.ceil(_lastIdx) + 1 : 1;
    }

    // Graph g's plot shown unless none of its curves is drawn (showGraph: false on each —
    // mini-graph-card's show.graph: false): its header and its values over it only
    _showPlot(g)
    {
        const _box = g.canvas?.parentNode;
        if( _box ) _box.style.display = g.entities.some(e => this.resolveOption(e, 'showGraph')) ? '' : 'none';
    }

    // The element of a new graph (its header, canvas, interval selector),
    // not yet in the page
    _graphElement(type, h, graphIndex, graphInterval)
    {
        let html = '';
        // Spacing between graphs: a margin-top on this graph's own container unless it's
        // the very first one on the page — found by comparing its own graphIndex to the
        // current first graph's (this graph doesn't exist in this.graphs yet). Not by this.graphs.length (a transient
        // count during construction that doesn't reflect final display order — e.g.
        // rebuilding a graph in the middle of the page still finds this.graphs empty at
        // that moment). Also skipped if the previous graph has showTimeLabels === false.
        // A margin (not a <br> sibling) is structurally part of this graph's own div, so
        // it can never end up misplaced relative to it — same reasoning as the toolbar.
        const _currentFirst = this._firstGraph();
        const _isFirstOnPage = !_currentFirst || graphIndex <= (_currentFirst.entities?.[0]?.graphIndex ?? Infinity);
        const _prevG = _isFirstOnPage ? null : this.graphsInDisplayOrder().filter(g => (g.entities?.[0]?.graphIndex ?? Infinity) < graphIndex).pop();
        const _prevShowTimeLabels = _prevG ? _prevG.showTimeLabels : true;
        const _graphMarginTop = (!_isFirstOnPage && _prevShowTimeLabels) ? 8 : 0;
        // Its header: its title, or its name and its icon (filled by updateGraphHeader)
        html += `<div class='hec-graph-header'></div>`;
        html += `<div style='height:${h}px;margin-top:${_graphMarginTop}px;position:relative'>`;
        html += `<canvas id="graph${this.g_id}" height="${h}px"></canvas>`;
        if( type == 'bar' && !this.ui.hideInterval )
            html += this.createIntervalSelectorHtml(this.g_id, graphInterval);
        html += `</div>`;

        const e = document.createElement('div');
        e.innerHTML = html;
        return e;
    }

    // --------------------------------------------------------------------------------------
    // Rebuilding a graph
    // --------------------------------------------------------------------------------------

    // Builds one graph of group groupId from entities (in that order), right before graph
    // nextG (null: at the end) — combined into one graph whatever their units, each with its
    // persisted entry of that group, its color and fill. options: more addGraph options for
    // each (e.g. the graph's interval)
    rebuildGraph(entities, groupId, nextG, options = {})
    {
        this.buildingGraphs(() => entities.forEach((en, i) => {
            const _pe = this.store.inGroup(keyOf(en), groupId);
            this.addGraph(en.entity, { noAutoGroup: i === 0, combine: true, color: en.color, fill: en.fill, before: nextG, groupId, entry: _pe ?? en, ...options });
        }));
    }

    getNextDefaultColor()
    {
        let i = this.pconfig.nextDefaultColor++;
        this.pconfig.nextDefaultColor = this.pconfig.nextDefaultColor % defaultColors.length;
        return defaultColors[i];
    }

    // Builds every graph (static and dynamic) from the entity list (pconfig.entities), in
    // its order, then saves the result — at first display, and when the card goes back to
    // the YAML (initialConfiguration)
    buildGraphsFromStore()
    {
        // (the default colors given from the palette's start)
        this.pconfig.nextDefaultColor = 0;
        // Group by groupId, preserving first-occurrence order
        const _groupMap = new Map();
        const _groupOrder = [];
        for( let e of this.store.list ) {
            const _groupId = typeof e === 'object' ? e.groupId : undefined;
            const _key = _groupId ?? Symbol();
            if( !_groupMap.has(_key) ) {
                _groupMap.set(_key, { groupId: _groupId, entities: [] });
                _groupOrder.push(_key);
            }
            _groupMap.get(_key).entities.push(e);
        }
        // Sort each group's entities by their initial graphIndex — captured here,
        // before any recomputation — so a solid block of several linked graphs
        // (same groupId, different graphIndex) gets rebuilt in the order it was
        // actually displayed in, not pconfig.entities' array order (which must stay
        // untouched below for re-combine to keep working when a type becomes
        // compatible again). Stable sort: entities that already share one
        // graphIndex (one graph) keep their relative order.
        for( let _group of _groupMap.values() )
            _group.entities.sort((a, b) => (a.graphIndex ?? 0) - (b.graphIndex ?? 0));
        // Physically regroup the persisted list the same way — never interleaved
        // again, so its order stays the single source of truth for display order
        // everywhere else (neighbor lookups, graphIndex averaging).
        this.store.regroup();

        // Rebuild: call addGraph one entity at a time
        // (each in its group: _combineTarget)
        // The graphIndex each entity had when last saved, captured before addGraph
        // recomputes it: within a group, only entities that were shown in the same
        // graph are combined again (see addGraph). Statics never persist graphIndex,
        // so for them this is always undefined === undefined — graphKey decides.
        this._rebuildGraphIndex = new Map(this.store.list.map(e => [e, e.graphIndex]));
        this.buildingGraphs(() => { for( let _key of _groupOrder ) {
            const _group = _groupMap.get(_key);
            // _group.entities is sorted by graphIndex above — walk it in that order
            // and always pass no `before`: addGraph's own combine logic
            // (matched by groupId) merges compatible entities regardless, and any
            // entity that can't combine simply becomes a new graph appended after
            // whatever's been built so far — correct precisely because we're
            // walking the group in its true display order already.
            _group.entities.forEach((_e) => {
                const _eid = entityIdOf(_e);
                this.addGraph(_eid, { color: _e.color, fill: _e.fill, hidden: _e.hidden, isStatic: _e.isStatic, interval: _e.interval, groupId: _group.groupId, entry: _e });
            });
        } });
        this._rebuildGraphIndex = null;
        // The rebuild just recomputed graphIndex (and default colors, etc.) fresh
        // from scratch — persist that result now rather than leaving storage stale
        // until some unrelated later action happens to call writeLocalState.
        this.writeLocalState();
    }

    // A graph whose Y axis lists entities (one row each), not values
    isRowGraph(g)
    {
        return isRowType(g.type);
    }

    // Flags graphs — those already showing an entity being added again: an orange outline
    // (Chart.hecUi.outline, 'notice'), cleared FLAG_SEEN_MS after it's been seen — right away
    // if the graph is on screen, else once it scrolls into view, at the latest after
    // FLAG_LATEST_MS.
    flagGraphs(graphs)
    {
        for( const g of graphs ) {
            const _w = g?.canvas?.parentNode;
            if( !_w ) continue;
            Chart.hecUi.outline(_w, 'notice');
            const _clearSoon = () => setTimeout(() => Chart.hecUi.clearOutline(_w), FLAG_SEEN_MS);
            const _r = _w.getBoundingClientRect();
            const _s = Chart.hecUi.shownRect();
            if( _r.top >= _s.top && _r.bottom <= _s.bottom ) { _clearSoon(); continue; }
            const _obs = new IntersectionObserver((entries) => {
                if( !entries[0].isIntersecting ) return;
                _obs.disconnect();
                clearTimeout(_late);
                _clearSoon();
            }, { threshold: 0.1 });
            const _late = setTimeout(() => { _obs.disconnect(); Chart.hecUi.clearOutline(_w); }, FLAG_LATEST_MS);
            _obs.observe(_w);
        }
    }

    // During the initial rebuild only: were these two entities shown in the same graph when
    // last saved (same saved graphIndex)? Keeps apart graphs of one group that were apart —
    // e.g. dynamic entities that ended up sharing a group through an old migration bug
    // (null groupId renumbered to 1000), each in its own graph. Outside the rebuild,
    // always true: live operations only re-add entities that belong together.
    _sameSavedGraph(a, b)
    {
        // (static entities: graphKey alone decides — their graphIndex may be persisted for
        // some entities of a graph and not others, per-entity persistence options)
        if( !this._rebuildGraphIndex || a.isStatic || b.isStatic ) return true;
        return this._rebuildGraphIndex.get(a) === this._rebuildGraphIndex.get(b);
    }
}
