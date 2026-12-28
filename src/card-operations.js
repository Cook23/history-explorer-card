// The operations on what the card shows — every change of its composition: a curve or a
// row moved (in its graph, to another one), split off, merged back; a graph moved, merged
// with the one above, removed; curves added, one deleted, their type, their line mode,
// their interpolation, their points, a curve shown or hidden; a bar graph's interval; the
// default graphs and display brought back. Each one changes the entity list (the store),
// has the graphs rebuilt from it (card-graphs.js, card-charts.js), saved (card-storage.js)
// and their data asked again (card-history.js). The gestures, the menus, the selector and
// the toolbar only ask for them: none touches the page, a chart or the user's eyes — an
// operation that can't be done returns why (a text), for whoever asked to show it.
// Part of HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { keyOf, inYamlGroup, isGroup, copiesOf } from "./history-entity-store.js";
import { typesCompatible, RAW_INTERVAL, STATS_EXPORT_PERIODS, allPointsShown, CARD_SETTINGS } from "./history-options.js";
import { fillKept } from "./history-default-colors.js";

// The Y axes' locked ranges saved this long after they last changed (keepYAxisLock)
const YAXIS_LOCK_SAVE_MS = 500;

export class CardOperations
{
    // --------------------------------------------------------------------------------------
    // A curve or a timeline's row moved
    // --------------------------------------------------------------------------------------

    // Why entity idx of graph src can't go into graph tgt — null when it can: never into a
    // graph already showing its series (a curve once per graph); otherwise whenever tgt can
    // show it (typeInto) — whatever the units (two groups of units get an axis each, more
    // share one) and whichever graphs, YAML ones included (a move onto a graph whose
    // placement isn't saved isn't saved either: see moveCurve)
    curveMoveRefusal(src, idx, tgt)
    {
        const _e = src.entities[idx];
        return tgt === src ? null : this.seriesRefusal(_e.entity, _e.type ?? src.type, _e.lineMode, tgt);
    }

    // Why series id, shown as type (lineMode), can't go into graph tgt — a curve moved there
    // (curveMoveRefusal), a series added there (card-menus.js addRefusal) —: tgt shows it already, or can't
    // (shownIn); null when it can
    seriesRefusal(id, type, lineMode, tgt)
    {
        if( tgt.entities.some(e => e.entity === id) ) return i18n('ui.label.already_exists');
        return this.shownIn(id, type, lineMode, tgt) ? null : i18n('ui.label.incompatible_type');
    }

    // How entity idx of graph src is shown in graph tgt → { type, lineMode }, null when tgt
    // can't show it: as it is when tgt can — curves and bars together, a timeline row on a
    // timeline, an arrowline row on an arrowline (its own type: a bar graph can also hold
    // line entities) —; else, a number, as tgt shows its entities — its own default
    // (detectDefaultType) when that one fits, else tgt's type (a curve: in its own default
    // line mode); a state that isn't a number only ever on a timeline
    typeInto(src, idx, tgt)
    {
        const _e = src.entities[idx];
        return this.shownIn(_e.entity, _e.type ?? src.type, _e.lineMode, tgt);
    }

    // How series id, as type (lineMode), is shown in graph tgt — the rule of typeInto: as it
    // is when tgt can; else, a number, its own default when that one fits, else tgt's type; a
    // state that isn't a number only on a timeline → { type, lineMode }, null when tgt can't
    shownIn(id, type, lineMode, tgt)
    {
        if( typesCompatible(type, tgt.type) ) return { type, lineMode };
        if( !this.isNumericEntity(id) ) return tgt.type === 'timeline' ? { type: 'timeline', lineMode: null } : null;
        const _det = this.detectDefaultType(id);
        if( typesCompatible(_det.type, tgt.type) ) return _det;
        return { type: tgt.type === 'bar' ? 'line' : tgt.type, lineMode: _det.lineMode };
    }

    // Entity idx of graph src moved to index insertIdx (-1: the end) of graph tgt's — a
    // curve or a row. Within one graph, only the order changes; into another one, it joins
    // that graph's group (and sub-graph), the source rebuilt without it (removed if it was
    // its last) and the target with it. → its refusal (curveMoveRefusal), else null
    moveCurve(src, idx, tgt, insertIdx)
    {
        const _refusal = tgt === src ? null : this.curveMoveRefusal(src, idx, tgt);
        if( _refusal ) return _refusal;
        const _entity = src.entities[idx];
        // (shown another way when tgt can't show it as it is: typeInto)
        const _to = tgt === src ? null : this.typeInto(src, idx, tgt);
        const _into = _to && _to.type !== ( _entity.type ?? src.type ) ? _to : null;
        if( tgt === src ) {
            const _list = src.entities.filter((_, i) => i !== idx);
            // (insertIdx counts the moved entity itself)
            const _at = insertIdx > idx ? insertIdx - 1 : insertIdx;
            _list.splice(_at < 0 ? _list.length : _at, 0, _entity);
            const _groupId = this.store.find(keyOf(_list[0]))?.groupId;
            if( _groupId !== undefined ) this.store.setGraphOrder(_groupId, _list);
            // Rebuilt right where it was, even inside a block of several linked graphs
            const _nextG = this.nextGraph(src);
            this.detachGraph(src);
            this.rebuildGraph(_list, _groupId ?? null, _nextG);
        } else {
            const _sameGroup = this.sameGroup(src, tgt);
            // Each graph is rebuilt right where it was — before its own next graph, not its
            // next group: inside a block of several linked graphs, the block's order would
            // change. (Before the entity changes group: the display order is read from the
            // list's.)
            const _srcNext = this.nextGraph(src);
            const _entry = this.store.find(keyOf(_entity));
            const _tgtGroupId = this.store.find(keyOf(tgt.entities[0]))?.groupId;
            if( typeof _entry === 'object' && _tgtGroupId !== undefined ) {
                // A move is saved only when both graphs' placements are (a YAML graph's isn't,
                // by default): otherwise the entity is saved where it was before
                // (unsavedFrom), so that a reload puts everything back as it was — no
                // duplicate, nothing lost. Moved back to its own group, it's saved there.
                const _saved = ( this.graphPlacementPersisted(src) && this.graphPlacementPersisted(tgt) ) || _tgtGroupId === _entry.unsavedFrom?.groupId;
                if( _saved ) delete _entry.unsavedFrom;
                else _entry.unsavedFrom ??= this.store.placementOf(_entry);
                // Every other persisted field (hidden...) stays — its type and line mode too,
                // unless tgt shows it another way
                if( _into ) { _entry.type = _into.type; _entry.lineMode = _into.lineMode; }
                this.store.moveToGroup(_entry, _tgtGroupId);
                // Joins the target's own sub-graph of that group (see splitCurve), and its options' graph
                this.store.setGraphOf(_entry, tgt.entities[0]);
                _entry.color = _entity.color;
                _entry.fill = _entity.fill;
            }
            this.detachAndRebuildRemaining(src, idx, _srcNext);
            if( _into ) { _entity.type = _into.type; _entity.lineMode = _into.lineMode; }
            const _tgtNext = this.nextGraph(tgt);
            this.detachGraph(tgt);
            const _list = [...tgt.entities];
            _list.splice(insertIdx < 0 || insertIdx > _list.length ? _list.length : insertIdx, 0, _entity);
            this.rebuildGraph(_list, tgt.groupId, _tgtNext);
            if( _sameGroup ) this._syncGroupOrder(tgt.groupId);
        }
        // Saved after the rebuild: the graphIndex addGraph computed is saved
        this.writeLocalState();
        this.updateHistoryOf(tgt === src ? [src] : [src, tgt]);
        return null;
    }

    // --------------------------------------------------------------------------------------
    // Linked graphs: a curve split off, a graph merged with the one above
    // --------------------------------------------------------------------------------------

    // A curve of graph g can be split off: it has another one
    canSplitCurve(g)
    {
        return g.entities.length > 1;
    }

    // Entity idx of graph g taken out into a graph of its own — of any type, shown (hidden
    // forced off: what one wants of a curve taken out is to see it): linked, in g's group
    // (a double-click on its label), else a group of its own
    splitCurve(g, idx, linked = true)
    {
        const _entity = g.entities[idx];
        if( linked ) {
            // The curve moves into its own graph right below, in the same group (linked, chain
            // icon) — only its sub-graph key changes. Put back later by a drag onto a graph of
            // the group, or a click on the chain icon (mergeGraphUp).
            this.store.setGraphKey(_entity, this.store.newGraphKey());
            _entity.hidden = undefined;
            const _nextG = this.nextGraph(g);
            this.detachAndRebuildRemaining(g, idx, _nextG);
            this.addGraph(_entity.entity, { noAutoGroup: true, color: _entity.color, fill: _entity.fill, before: _nextG, hidden: false, isStatic: g.isStatic, groupId: g.groupId, entry: _entity });
            this._syncGroupOrder(g.groupId);
        } else {
            // Every other saved field (type, lineMode, interval...) kept; its group, its
            // sub-graph, its colors and hidden change
            const _newGroupId = this.store.newGroupId();
            const _entry = this.store.find(keyOf(_entity));
            if( _entry ) {
                // (_entity is that same entry, changed in place)
                _entry.groupId = _newGroupId;
                this.store.setGraphKey(_entry, undefined);
                _entry.color = _entity.color;
                _entry.fill = _entity.fill;
                _entry.hidden = undefined;
                // (its groupId just changed, at its old place in the list: regrouped before
                // anything reads the list's order — the next graph below)
                this.store.regroup();
            }
            const _nextG = this.nextGroup(g);
            this.detachAndRebuildRemaining(g, idx, _nextG);
            // (right after the remaining entities' graph just rebuilt)
            this.addGraph(_entity.entity, { noAutoGroup: true, color: _entity.color, fill: _entity.fill, before: _nextG, hidden: false, groupId: _newGroupId, entry: _entry ?? _entity });
        }
        // Saved after the rebuild: the graphIndex addGraph computed is saved
        this.writeLocalState();
        this.updateHistoryOf([g]);
    }

    // Graph g can be merged into the graph right above it: both of one group (linked), of
    // types one chart can hold together, whatever the units (see mergeGraphUp)
    canMergeGraphUp(g)
    {
        const _upper = this.previousGraph(g);
        return !!_upper && this.sameGroup(_upper, g) && typesCompatible(_upper.type, g.type);
    }

    // Graph g merged into the graph right above it, when both are of one group — the reverse
    // of a split or of a type change. → why not, when their types can't share a chart, else null
    mergeGraphUp(g)
    {
        const _upper = this.previousGraph(g);
        if( !_upper || !this.sameGroup(_upper, g) ) return null;
        if( !typesCompatible(_upper.type, g.type) ) return i18n('ui.label.incompatible_type');
        const _all = [..._upper.entities, ...g.entities];
        _all.forEach(en => this.store.setGraphOf(en, _upper.entities[0]));
        const _groupId = _upper.groupId;
        const _nextG = this.nextGraph(g);
        this.detachGraph(_upper);
        this.detachGraph(g);
        this.rebuildGraph(_all, _groupId, _nextG);
        this._syncGroupOrder(_groupId);
        this.writeLocalState();
        this.updateHistoryOf([_upper, g]);
        return null;
    }

    // Graph g can be linked to the graph right above it: there is one, of another group
    canLinkGraphUp(g)
    {
        const _upper = this.previousGraph(g);
        return !!_upper && !this.sameGroup(_upper, g);
    }

    // Graph g linked to the graph right above it: g's whole block joins the group above,
    // below its graphs — the reverse of unlinkGraphUp
    linkGraphUp(g)
    {
        if( !this.canLinkGraphUp(g) ) return;
        const _upper = this.previousGraph(g);
        const _above = this.linkedBlock(_upper);
        this._regroupGraphs(this.linkedBlock(g), _upper.groupId, _above);
    }

    // Graph g linked to the graph right above it (canLinkGraphUp's reverse)
    canUnlinkGraphUp(g)
    {
        const _upper = this.previousGraph(g);
        return !!_upper && this.sameGroup(_upper, g);
    }

    // Graph g's link to the graph right above it broken (a double-click on the chain icon):
    // g and the graphs of its block below it, a block of their own
    unlinkGraphUp(g)
    {
        if( !this.canUnlinkGraphUp(g) ) return;
        const _block = this.linkedBlock(g), _i = _block.indexOf(g);
        this._regroupGraphs(_block.slice(_i), this.store.newGroupId(), _block.slice(0, _i));
    }

    // Graph g is in a block of several linked graphs
    canExtractGraph(g)
    {
        return this.linkedBlock(g).length > 1;
    }

    // Graph g taken out of its block (a double-click on its handle): a block of its own, right
    // below its former one — the others of it linked as they were
    extractGraph(g)
    {
        if( !this.canExtractGraph(g) ) return;
        this._regroupGraphs([g], this.store.newGroupId(), this.linkedBlock(g).filter(h => h !== g));
    }

    // Graphs gs (in display order) put in group groupId right below graphs above (in display
    // order, the last one's block's): in the list and on the page, then in that group
    // (_joinGroup) — those of above in groupId, and gs, its graphs in that order
    _regroupGraphs(gs, groupId, above)
    {
        const _last = above[above.length - 1];
        this.store.moveBefore(new Set(gs.flatMap(g => g.entities.map(keyOf))), new Set(above.flatMap(g => g.entities.map(keyOf))), false);
        this.placeGraphs(gs, _last, false);
        this._joinGroup(gs, groupId, [...above.filter(g => g.groupId === groupId), ...gs]);
    }

    // Graphs gs — where they are to be shown already, in the list and on the page — put in
    // group groupId, each a sub-graph of its own there (linked to the others, never combined
    // with one), rebuilt in that group where they are; the graphs of the group then in the
    // order `order` (its graphs, gs included, as they were before)
    _joinGroup(gs, groupId, order)
    {
        const _next = this.nextGraph(gs[gs.length - 1]);
        for( const h of gs ) {
            const _key = this.store.newGraphKey();
            for( const e of h.entities ) {
                const _pe = this.store.find(keyOf(e)) ?? e;
                _pe.groupId = groupId;
                this.store.setGraphKey(_pe, _key);
            }
        }
        for( const h of gs ) this.detachGraph(h);
        this.buildingGraphs(() => { for( const h of gs ) this.rebuildGraph(h.entities, groupId, _next); });
        // (the entries are the graphs': the order of the group's graphs, by graphIndex)
        order.forEach((h, k) => { for( const e of h.entities ) e.graphIndex = k + 1; });
        this._syncGroupOrder(groupId);
        this.refreshGraphControls();
        this.writeLocalState();
        this.updateHistoryOf(gs);
    }

    // --------------------------------------------------------------------------------------
    // A graph moved, removed
    // --------------------------------------------------------------------------------------

    // Where graph src dropped at f along graph tgt's height (0 its top, 1 its bottom) goes —
    // { before: before tgt, else after it, linked: into tgt's group, else beside its block }:
    // tgt alone, by quarters — out before, in before, in after, out after —; first or last of
    // its block, by thirds — out on its free side, in before, in after —; inside it, by
    // halves — in before, in after
    graphDropPlace(src, tgt, f)
    {
        const _block = this.linkedBlock(tgt), _i = _block.indexOf(tgt), _n = _block.length;
        const _zones = _n === 1 ? [[true, false], [true, true], [false, true], [false, false]]
            : _i === 0 ? [[true, false], [true, true], [false, true]]
            : _i === _n - 1 ? [[true, true], [false, true], [false, false]]
            : [[true, true], [false, true]];
        const [before, linked] = _zones[Math.min(_zones.length - 1, Math.floor(f * _zones.length))];
        return { before, linked };
    }

    // Graph src moved right before (before) or after graph tgt: linked, into tgt's group;
    // else beside tgt's whole block — a graph of that block leaving it, a group of its own.
    // With its whole block when it comes from another one.
    moveGraph(src, tgt, before, linked = false)
    {
        const _block = this.linkedBlock(tgt), _own = _block.includes(src);
        const _moved = _own ? [src] : this.linkedBlock(src);
        const _at = linked ? tgt : before ? _block[0] : _block[_block.length - 1];
        if( _moved.includes(_at) ) return;
        if( !this.placeGraphs(_moved, _at, before) ) return;
        // The same move in the saved list — never derived from this.graphs, only right for
        // the pair just moved. Before graphIndex below, which reads the list's order.
        this.store.moveBefore(new Set(_moved.flatMap(g => g.entities.map(keyOf))), new Set(_at.entities.map(keyOf)), before);
        // (into tgt's group, or out of it: their group changed)
        const _groupId = linked ? tgt.groupId : _own ? this.store.newGroupId() : src.groupId;
        if( _groupId !== src.groupId ) {
            const _order = linked ? _block.filter(g => !_moved.includes(g)) : [];
            if( linked ) _order.splice(_order.indexOf(tgt) + ( before ? 0 : 1 ), 0, ..._moved);
            this._joinGroup(_moved, _groupId, linked ? _order : _moved);
            return;
        }
        // graphIndex: as addGraph's — from the insertion point (_at, before), not from src's
        // own neighbors (they'd give back the place it already had)
        const _prevG = before ? this.previousGraph(_at) : _at;
        const _nextG = before ? _at : this.nextGraph(_at);
        const _prevIdx = _prevG?.entities?.[0]?.graphIndex ?? 0;
        const _nextIdx = _nextG?.entities?.[0]?.graphIndex;
        const _index = _nextIdx !== undefined ? ( _prevIdx + _nextIdx ) / 2 : _prevIdx + 1;
        // (a whole block moved: its graphs keep their own order, strictly increasing from
        // there within half the gap — graphIndex only decides the order inside a group,
        // the groups follow the list's order)
        const _step = ( _nextIdx !== undefined ? Math.abs(_nextIdx - _prevIdx) || 1 : 1 ) / ( 2 * ( _moved.length + 1 ) );
        _moved.forEach((g, k) => { for( const e of g.entities ) e.graphIndex = _index + k * _step; });
        this._syncGroupOrder(src.groupId);
        this.refreshGraphControls();
        this.writeLocalState();
    }

    // A graph added from the card removed, with its entities
    removeGraph(g)
    {
        for( const e of g.entities ) this.store.remove(e, true);
        this.removeGraphs([g]);
        this.refreshGraphControls();
        this.applyTimeAxes();
        this.writeLocalState();
    }

    // --------------------------------------------------------------------------------------
    // Curves added, deleted
    // --------------------------------------------------------------------------------------

    // Brand-new curves of series ids (a second curve of one already shown: in another
    // graph — see keyOf), as type (lineMode) — 'default': each one's own; a series that
    // isn't a number, always a timeline. → their names
    addCurves(ids, type, lineMode)
    {
        const _added = this.buildingGraphs(() => ids.map(id => {
            const _numeric = this.isNumericEntity(id);
            const _det = _numeric && type === 'default' ? this.detectDefaultType(id) : null;
            return this._addCurve(id, !_numeric ? 'timeline' : _det ? _det.type : type, !_numeric ? null : _det ? _det.lineMode : lineMode);
        }));
        const _names = _added.map(a => a.name);
        // (the graphs showing them: a graph they joined — rebuilt — or a new one)
        this.updateHistoryOf(this.graphs.filter(g => _added.some(a => a.g === g)));
        this.writeLocalState();
        return _names;
    }

    // Brand-new curves of series ids added to graph g (its menu's Add): as type (lineMode) —
    // 'default', each one's own —, shown as g can show them (shownIn, as a curve dragged onto
    // it); one g can't show, or g shows already, not added → their names
    addCurvesTo(g, ids, type, lineMode)
    {
        const _names = [];
        this.buildingGraphs(() => { for( const id of ids ) {
            if( g.entities.some(e => e.entity === id) ) continue;
            const _numeric = this.isNumericEntity(id);
            const _asked = !_numeric ? { type: 'timeline', lineMode: null } : type === 'default' ? this.detectDefaultType(id) : { type, lineMode };
            const _to = this.shownIn(id, _asked.type, _asked.lineMode, g);
            if( !_to ) continue;
            // (g rebuilt by each one added: the next one into it as it now is)
            const _added = this._addCurve(id, _to.type, _to.lineMode, g);
            _names.push(_added.name);
            if( _added.g ) g = _added.g;
        } });
        this.updateHistoryOf([g]);
        this.writeLocalState();
        return _names;
    }

    // One brand-new curve of series id, as type (lineMode) — into graph `into`, else where
    // addGraph puts it; → { name, g: the graph showing it }. (addGraph registers its entry
    // itself, adopting the group of the graph it joins, if any)
    _addCurve(id, type, lineMode, into = null)
    {
        const _entry = { type, lineMode };
        const _copy = this.store.newCopy(id);
        if( _copy ) _entry.copy = _copy;
        this.addGraph(id, { entry: _entry, into });
        const _g = this.graphs.find(g => g.entities.includes(_entry));
        if( _g && !isGroup(_g.groupId) ) {
            // (a brand-new graph: a group of its own)
            const _gid = this.store.newGroupId();
            _g.groupId = _gid;
            _g.entities.forEach(e => { e.groupId = _gid; });
        }
        return { name: this.nameOf(id), g: _g ?? null };
    }

    // Entity idx of graph g deleted for good — its graph rebuilt with the others (removed
    // with its last one), its entry removed (not split off: splitCurve)
    deleteCurve(g, idx)
    {
        const _entity = this.detachAndRebuildRemaining(g, idx);
        this.store.remove(_entity);
        this.refreshGraphControls();
        this.writeLocalState();
        this.updateHistoryOf([g]);
    }

    // --------------------------------------------------------------------------------------
    // How curves are shown: their type, their line mode, their interpolation, their points,
    // a curve shown or hidden
    // --------------------------------------------------------------------------------------

    // Entity idx of graph g shown as type (lineMode), saved so: the same type, only its line
    // mode changes; another one, it leaves its graph for a graph of its own type in its
    // group (joining one there when it can), the others rebuilt in place
    setCurveType(g, idx, type, lineMode)
    {
        const _entity = g.entities[idx];
        const _entry = this.store.find(keyOf(_entity));
        const _oldType = _entity.type ?? g.type;
        this._keepType([_entry], type, lineMode);
        if( _oldType === type ) {
            this.setLineMode(g, [idx], lineMode);
            this.updateHistoryOf([g]);
        } else {
            const _others = g.entities.filter((_, i) => i !== idx);
            // (its group kept: it may join a graph of its new type there again)
            const _groupId = g.groupId;
            const _nextG = this.nextGroup(g);
            this.detachGraph(g);
            // (each keeps its own fill across a type change: back to its former type, it has it again)
            this.buildingGraphs(() => {
                this.rebuildGraph(_others, _groupId, _nextG);
                this.addGraph(_entity.entity, { color: _entry?.color ?? _entity.color, fill: _entry?.fill ?? _entity.fill, before: _nextG, interval: _entity.interval, groupId: _groupId, entry: _entry ?? _entity });
            });
            this._keepFill([_entity]);
            this.refreshGraphControls();
            this.updateHistoryOf([g]);
        }
        this.writeLocalState();
    }

    // Every entity of graphs gs shown as type (lineMode), saved so once for them all — a graph
    // whose types change rebuilt in its place (once for them all, see rebuildGraphs), the others
    // given the line mode as they are; what they show worked out once
    setGraphsType(gs, type, lineMode)
    {
        const _rebuilt = [];
        for( const g of gs ) {
            const _sameType = g.entities.every(e => ( e.type ?? g.type ) === type);
            // (a graph shown so already: as it is)
            if( _sameType && g.entities.every(e => this.resolveOption(e, 'lineMode') === lineMode || lineMode === undefined) ) continue;
            this._keepType(g.entities.map(e => this.store.find(keyOf(e))), type, lineMode);
            if( _sameType ) this.setLineMode(g, g.entities.map((e, i) => i), lineMode);
            else { g.entities.forEach(e => { e.type = type; e.lineMode = lineMode; }); _rebuilt.push(g); }
        }
        if( _rebuilt.length ) { this.rebuildGraphs(_rebuilt); this._keepFill(_rebuilt.flatMap(g => g.entities)); }
        else this.updateHistoryOf(gs);
        this.writeLocalState();
    }

    // (the type and line mode saved in entries)
    _keepType(entries, type, lineMode)
    {
        for( const e of entries ) if( e ) { e.type = type; e.lineMode = lineMode; }
    }

    // (the fill each of entities was given for its new type — rebuilt — saved in its entry,
    // as the next rebuild reads it)
    _keepFill(entities)
    {
        for( const e of entities ) {
            const _entry = this.store.find(keyOf(e));
            const _shown = this.graphs.flatMap(g => g.entities).find(x => keyOf(x) === keyOf(e));
            if( _entry && _shown ) _entry.fill = _shown.fill;
        }
    }

    // The entities of pairs ([{ g, curves }]: some of a graph's) drawn with the interpolation
    // algorithm algo — those it applies to (see isInterpolated) — saved so, once for them all
    setInterpolation(pairs, algo)
    {
        for( const { g, curves } of pairs ) {
            // (a graph drawn again only when it changes there)
            const _apply = curves.filter(e => this.isInterpolated(e, g) && e.interpolation !== algo);
            if( !_apply.length ) continue;
            // (g.entities' are the store's own entries: saved with them)
            for( const e of _apply ) e.interpolation = algo;
            this.setCurvesInterpolation(g, _apply, algo);
        }
        this.writeLocalState();
    }

    // Graphs gs built again in their places, each from its entities (options: see
    // rebuildGraph) — then the graphs' controls, what they lack asked, and what they show
    // worked out once for them all: theirs only (the series they show — every graph showing one)
    rebuildGraphs(gs, options = {})
    {
        this._rebuildCharts(gs, options);
        this.updateHistoryOf(gs);
    }

    // Graphs gs built again in their places (see rebuildGraphs), what they show not worked out
    _rebuildCharts(gs, options = {})
    {
        this.buildingGraphs(() => { for( const g of gs ) {
            const _nextG = this.nextGraph(g);
            this.detachGraph(g);
            this.rebuildGraph(g.entities, g.groupId, _nextG, options);
        } });
        this.refreshGraphControls();
    }

    // Graphs gs given their curves as they are now — their look, their Y axes and units, the
    // theme's colors —: each chart in place (restyleGraph), one whose structure changed (its
    // datasets, its Y axes) built again in its place; then what they show worked out once for
    // them all. A graph is built again for a change of its structure only: never for a look —
    // its curves no longer fitting in one graph (fitsAxes: more multiples of a unit imposed than
    // its axes hold), built again into its group's graphs
    restyleGraphs(gs)
    {
        const _built = gs.filter(g => !this.fitsAxes(g.entities) || !this.restyleGraph(g));
        if( _built.length ) this._rebuildCharts(_built);
        this.updateHistoryOf(gs);
    }

    // The curves of pairs ([{ g, curves }]: the curves among a graph's entities) given their
    // default color back: the one the configuration gives them (configuredColor), else each its
    // class's first free in its group of linked graphs (groupCurves), else the palette's (autoColor) — saved so, each graph
    // given them in place (restyleGraphs), once for them all
    setCurvesAutoColor(pairs)
    {
        for( const { g, curves } of pairs ) for( const e of curves ) {
            const _conf = this.configuredColor(e);
            const _used = this.groupCurves(g.groupId, g).filter(x => x !== e).map(x => x.color);
            e.color = _conf ?? this.autoColor(e, _used) ?? this.getNextDefaultColor().color;
            e.colorSet = _conf !== undefined || undefined;
        }
        this.restyleGraphs(pairs.map(p => p.g));
        this.writeLocalState();
    }

    // The look of the curves of pairs ([{ g, curves }]: the curves among a graph's entities) —
    // field (color, fill, width, dashMode, showMinMax, showPoints, alignment, yAxis — its side,
    // the Behavior submenu's) set to value on each, saved once for them all — each graph given
    // them in place (restyleGraphs), what they show worked out once. Nor that: the points (shown on the
    // graph as they are, see showCurvePoints), an alignment (the time axes only: see
    // applyTimeAxis). A width: a sizePoints the YAML sets, the larger of it and its dots' default
    // (dotDiameterOf). A fill: none (false), light (true its alias: the curve's color, light —
    // following it), solid, or fading out downwards ('fade'); a color chosen: kept as the curve's
    // own (colorSet)
    setCurvesLook(pairs, field, value)
    {
        // (an alignment: a block's, as one graph — every graph of the block of each graph given)
        if( field === 'alignment' ) pairs = [...new Set(pairs.flatMap(p => this.linkedBlock(p.g)))].map(g => ({ g, curves: g.entities }));
        // (only the graphs it changes something in: the others as they are)
        const _kept = field === 'fill' ? fillKept(value) : value, _same = e => field === 'color' ? e.colorSet && e.color === value : JSON.stringify(e[field]) === JSON.stringify(_kept);
        pairs = pairs.filter(p => p.curves.some(e => !_same(e)));
        if( !pairs.length ) return;
        for( const { curves } of pairs ) for( const e of curves ) {
            if( field === 'color' ) {
                e.color = value;
                e.colorSet = true;
            } else
                e[field] = _kept;
            // (a width: a sizePoints the YAML sets, the larger of it and the dots' default for
            // that width — never a dot hidden by its own line; back to the YAML's for a thinner one)
            const _yamlSize = field === 'width' ? this.yamlOptionOf(e, 'sizePoints') : undefined;
            if( _yamlSize !== undefined ) e.sizePoints = Math.max(_yamlSize, this.dotDiameterOf(value));
        }
        // (the points: only their size changes — the curves in the tooltip mode, the tooltip
        // open, the point hovered kept)
        if( field === 'showPoints' ) for( const { g, curves } of pairs ) this.showCurvePoints(g, curves, value);
        else if( field !== 'alignment' ) this.restyleGraphs(pairs.map(p => p.g));
        // (an alignment, a Y axis' side — a right one now, or none: the right room of every
        // graph worked out again — see applyTimeAxis)
        if( field === 'alignment' || field === 'yAxis' ) this.applyTimeAxes();
        this.writeLocalState();
    }

    // The cursor line and tooltips across graphs of graphs gs (options: cursorMode,
    // cursorTypes, tooltipMode — see cursorLineOf) set on each of their entities, as an
    // alignment — given to each chart as it is (nothing drawn again: the line is drawn by
    // Chart.js as the pointer moves), saved once for them all
    setGraphsCursor(gs, options)
    {
        for( const g of gs ) {
            for( const e of g.entities ) Object.assign(e, options);
            Object.assign(g.chart.options.plugins.hecCursorLine, this.cursorLineOf(g.type, g.entities[0]));
        }
        this.writeLocalState();
    }

    // The samples' dots of the curves among entities of graph g all shown (showPoints: true)
    // — back to the hovered one only (hover) when they all are (a long-press: none, false, only
    // from the Points submenu)
    toggleCurvePoints(g, entities)
    {
        const _curves = this.curvesAmong(g, entities);
        if( _curves.length ) this.setCurvesLook([{ g, curves: _curves }], 'showPoints', _curves.every(e => allPointsShown(this.resolveOption(e, 'showPoints'))) ? 'hover' : true);
    }

    // The tooltip's behavior of the curves of pairs ([{ g, curves }]: see tooltipBehaviorOf) —
    // for where the card is now, in the option giving each one's behavior (tooltipFieldOf): its
    // room's when set, else its screen's; saved so, on this device only, once for them all
    setCurvesTooltip(pairs, behavior)
    {
        const _f = this.tooltipFields();
        for( const { g, curves } of pairs ) {
            // (a graph given it again only when it changes there)
            const _set = this.curvesAmong(g, curves).filter(e => this.tooltipBehaviorOf(e) !== behavior);
            if( !_set.length ) continue;
            for( const e of _set ) e[this.tooltipFieldOf(e, _f)] = behavior;
            this.applyTooltipBehaviors(g);
        }
        this.writeLocalState();
    }

    // The card's settings (CARD_SETTINGS) as given, by their fields — one not given: its option's —,
    // not saved
    applyCardSettings(values = {})
    {
        for( const [k, { option, set }] of Object.entries(CARD_SETTINGS) ) this[set](values[k] ?? this.pconfig[option], false);
    }

    // The entities the selectors list: those Home Assistant records only (on), or all of them —
    // recordedEntitiesOnly, changed by the button before their field (save: kept, as the time
    // range is) or restored (card-storage.js)
    setRecordedOnly(on, save = true)
    {
        const _changed = on !== this.state.recordedOnly;
        this.state.recordedOnly = on;
        if( _changed ) this.listOthers();
        if( save ) this.writeLocalState();
    }

    // The statistics export menu's period set — chosen there (save: kept on this device, as a
    // curve's tooltip behavior) or restored (card-storage.js); null, or one it doesn't offer: the
    // YAML's
    setExportStatsPeriod(period, save = true)
    {
        this.state.exportStatsPeriod = STATS_EXPORT_PERIODS.some(p => p.period === period) ? period : null;
        if( save ) this.writeLocalState();
    }

    // The Y axes of the graph on canvas locked on ranges (Chart.js yAxisLockChanged), or
    // released (null): kept on its entities (yAxisLock — on this device, as a hidden curve),
    // saved once they stop changing (a drag of a Y axis changes them at each move)
    keepYAxisLock(canvas, ranges)
    {
        const g = this.graphs.find(x => x.canvas === canvas);
        const v = ranges ?? undefined;
        if( !g || g.entities.every(e => JSON.stringify(e.yAxisLock) === JSON.stringify(v)) ) return;
        for( const e of g.entities ) e.yAxisLock = v;
        clearTimeout(this._yAxisLockSaveTid);
        this._yAxisLockSaveTid = setTimeout(() => this.writeLocalState(), YAXIS_LOCK_SAVE_MS);
    }

    // Entity idx of graph g shown or hidden, the other way round — saved so
    toggleCurveHidden(g, idx)
    {
        const _hidden = this.toggleDatasetHidden(g, idx);
        const _e = this.store.find(keyOf(g.entities[idx]));
        if( _e ) _e.hidden = _hidden || undefined;
        this.showValues(g);
        this.writeLocalState();
    }

    // --------------------------------------------------------------------------------------
    // A bar graph's interval
    // --------------------------------------------------------------------------------------

    // Bar graph g shown by interval (BAR_INTERVALS' code; RAW_INTERVAL: its values as they
    // are), saved on every entity of it — whichever is rebuilt first carries it. Their types
    // stay: raw only changes how bar entities are drawn, so an interval again makes them bars
    setBarInterval(g, interval)
    {
        const _wasRaw = g.interval == RAW_INTERVAL;
        g.interval = interval;
        for( const en of g.entities ) {
            const _e = this.store.find(keyOf(en));
            if( _e ) _e.interval = interval;
        }
        // (bars <-> raw curves: rebuilt in place, each bar entity's dataset changing kind)
        if( _wasRaw !== ( interval == RAW_INTERVAL ) ) this.rebuildGraphs([g], { interval });
        else this.updateHistoryOf([g]);
        this.writeLocalState();
    }

    // --------------------------------------------------------------------------------------
    // Back to the YAML
    // --------------------------------------------------------------------------------------

    // A reset — Reset ▸ in the options menu (the whole card) or in a graph's menu (its group:
    // groupId) — or an import is shown, never saved: nothing written, on this device or in Home
    // Assistant, until the user keeps it (keepShown) or not (undoShown), asked as soon as it's
    // shown (the menu's askKeepShown). A change made meanwhile is kept or lost with it.

    // "Keep my additions" on group groupId (undefined: every group): what's the YAML's back as
    // the YAML declares it, what the user made kept — the YAML's curves of the group in it
    // (inYamlGroup), and those deleted from it, as the YAML declares them, at their YAML places;
    // every other curve there — added from the card, or a YAML one moved to another group — as
    // it is, but for what the card can't set (unsettableFields): let go, the levels give it
    // again at its place. The groups made from the card, the time range, the magnifier: as they are
    keepAdditions(groupId = undefined)
    {
        const _yaml = this._pureYamlEntities ?? [];
        const _here = e => groupId === undefined || e.groupId === groupId;
        this._showUnsaved(() => {
            const _back = _yaml.filter(y => _here(y) && inYamlGroup(this.store.find(keyOf(y)), _yaml) !== false);
            const _keys = new Set(_back.map(keyOf)), _unsettable = this.unsettableFields();
            for( const e of this.store.list.filter(e => _here(e) && !_keys.has(keyOf(e))) ) this.store.withoutFields(e, _unsettable);
            this.store.backToYaml(copiesOf(_back), _yaml);
        });
    }

    // "Initial configuration" on group groupId (undefined: the whole card): back to the YAML —
    // the curves added from the card removed, the group as the YAML declares it (every change
    // made from the card forgotten: their order, types, colors, splits, hidden curves,
    // points…), its YAML curves away in another group back in it, a YAML curve away from
    // its own group back there; the whole card's: the YAML's time range and settings
    // (CARD_SETTINGS) too
    initialConfiguration(groupId = undefined)
    {
        const _yaml = this._pureYamlEntities ?? [];
        const _here = e => groupId === undefined || e.groupId === groupId;
        this._showUnsaved(() => {
            const _inGroup = new Set(this.store.list.filter(e => e.isStatic && _here(e)).map(keyOf));
            this.store.removeDynamic(groupId);
            this.store.backToYaml(copiesOf(_yaml.filter(y => _here(y) || _inGroup.has(keyOf(y)))), _yaml);
            if( groupId !== undefined ) return;
            this.setTimeRangeFromString(this.pconfig.defaultTimeRange);
            this.applyCardSettings();
            this.setEndWindow();
        });
    }

    // Curves imported (card-config.js importedCurves: a list per graph) added after the groups
    // shown, each graph a group made from the card; a series already shown, a second curve of
    // it. Shown, never saved (as a reset)
    importCurves(lists)
    {
        this._showUnsaved(() => {
            for( const list of lists ) {
                const _groupId = this.store.newGroupId();
                for( const e of list ) {
                    const _copy = this.store.newCopy(e.entity);
                    this.store.add({ ...e, groupId: _groupId, ...( _copy ? { copy: _copy } : {} ) });
                }
            }
        });
    }

    // A reset or an import shown: saving held (holdSaving), every graph built again from the
    // store as apply leaves it
    _showUnsaved(apply)
    {
        this.holdSaving();
        this._rebuildShown(apply);
    }

    // What's shown kept (a reset, an import): saved as any change, the last one to speak — it reaches the other
    // devices for what they share
    keepShown()
    {
        this.releaseSaving();
        this.writeLocalState();
    }

    // What's shown not kept (a reset, an import): the card shown again as it is saved
    undoShown()
    {
        this._rebuildShown(() => this.savedApplied());
    }

    // Every graph built again from the store as apply leaves it, their data asked again (ask)
    _rebuildShown(apply, ask = () => this.updateHistory())
    {
        this.removeGraphs([...this.graphs]);
        apply();
        this.refreshOptionsMenus();
        this.buildGraphsFromStore();
        this.refreshGraphControls();
        ask();
    }

    // What's shown taken again from the saved state as it now is — another device spoke,
    // Home Assistant's user data read after the card was shown (see readLocalState): its
    // graphs, its time window, its history loaded again (whatever was loading). apply: what
    // was decided applied (its time range…) once the graphs shown are gone, before they're
    // built again — never to graphs of the list as it was (as initialConfiguration)
    showSaved(apply)
    {
        this._rebuildShown(() => { apply(); this.setEndWindow(); }, () => this.reloadHistory());
    }

    // --------------------------------------------------------------------------------------

    // The entries of one group put in the order they're displayed in (graph by graph down
    // the block, then legend order), at the group's place. That order carries the layout
    // of a block of linked graphs across reloads and devices — graphIndex is only a live,
    // per-device position (see readLocalState).
    _syncGroupOrder(groupId)
    {
        if( !isGroup(groupId) ) return;
        this.store.syncGroupOrder(groupId, this.graphsInDisplayOrder().filter(g => g.groupId === groupId).flatMap(g => g.entities.map(keyOf)));
    }
}
