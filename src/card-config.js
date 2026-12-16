// The card's configuration: the YAML options applied, what Home Assistant and the entity
// options say of an entity (domain, device class, unit, default type), and the graphs built
// from the YAML. Part of HistoryCardState (added to it in history-explorer-card.js).

import { parseColor } from "./history-default-colors.js";
import { seriesState, seriesId, seriesOf, seriesOfGraphs, attributeSeriesName, slugOf } from "./history-series.js";
import { shortNames, nameKey, foldText } from "./legend-names.js";
import { unitOfState, isMissingState, numberLocale } from "./history-units.js";
import { yamlGraphKey } from "./history-entity-store.js";
import { configWarning, CURVE_FIELD_OF, normalizeOptions, GRAPH_OPTION_KEYS, GRAPH_HEADER_KEYS, GRAPH_STORED_KEYS, ENTITY_OPTION_KEYS, CARD_LEVEL_KEYS, ENTRY_OPTION_KEYS, OPTION_DEFAULTS, STATS_EXPORT_PERIODS, CHOICE_DOMAINS } from "./history-options.js";

// Pure versions of a few HistoryCardState entity-lookup helpers, needed by
// history-info-panel.js before an HistoryCardState instance exists (its very first
// render can happen before its instance is created). HistoryCardState's own methods
// (CardConfig) just delegate to these, so there's one implementation, not two.
export function getDomainForEntityPure(entity)
{
    return entity.substr(0, entity.indexOf("."));
}

export function getDeviceClassPure(hass, entity)
{
    return seriesState(hass, entity)?.attributes?.device_class;
}

// Whether an entity is shown as a timeline when nothing sets its type, by its state: a list
// of choices (CHOICE_DOMAINS: its option a digit or not); else no state class, no unit
// (unitOfState), its state not a number — one that tells nothing (unavailable, unknown)
// isn't one: the two others decide
export function isTimelineState(state)
{
    if( CHOICE_DOMAINS.includes(getDomainForEntityPure(state?.entity_id ?? '')) ) return true;
    const s = state?.state;
    const _number = s !== undefined && s !== null && String(s).trim() !== '' && !isNaN(Number(s));
    return state?.attributes?.state_class == null && unitOfState(state) == null && !_number;
}

// An entity's state to decide its type by: its state now — one that tells nothing
// (isMissingState) the last one that does, usable (the cache's: see
// CardHistory.lastUsableState), if any
function typeState(state, usable)
{
    return state && isMissingState(state.state) && usable !== undefined ? { ...state, state: usable } : state;
}

// The type an entity is shown as when nothing sets it (a YAML entity, the info panel): a
// quantity that only adds up (total_increasing) as bars, a timeline (isTimelineState),
// anything else as a line (entities added from the card: detectDefaultType) — its state
// telling nothing now, by its last one that does (usable), if any
function baseTypePure(hass, entity, usable)
{
    const _state = typeState(seriesState(hass, entity), usable);
    return ( _state?.attributes?.state_class === 'total_increasing' ) ? 'bar' : isTimelineState(_state) ? 'timeline' : 'line';
}

// entityOptions in their one form (see normalizeOptions): each entry's — a list (with
// patterns) or an object keyed by entity id, device class or domain
function normalizeEntityOptions(eo)
{
    if( Array.isArray(eo) ) return eo.map(normalizeOptions);
    if( !eo || typeof eo !== 'object' ) return eo;
    return Object.fromEntries(Object.entries(eo).map(([k, v]) => [k, normalizeOptions(v)]));
}

// A YAML entity's options (CardConfig._makeStaticEntityEntry) that are the graph's
// (GRAPH_STORED_KEYS): its header aside, the graph's only, and lineWidth, kept as width;
// lineColor, a color by place in a graph, the graph's and the card's only
const _ENTITY_GRAPH_KEYS = GRAPH_STORED_KEYS.filter(k => !GRAPH_HEADER_KEYS.includes(k) && k !== 'lineWidth' && k !== 'lineColor');

export class CardConfig
{
    // --------------------------------------------------------------------------------------
    // Configuration
    // --------------------------------------------------------------------------------------

    // Reads the display and behavior options of a configuration — for the card and for the
    // info panel alike. defaults: the host's own default values (used when the configuration
    // doesn't set them); fixed: what the host decides whatever the configuration says.
    applyConfig(config, { defaults = {}, fixed = {} } = {})
    {
        const P = this.pconfig;
        // (the options in their one form, whatever the user wrote — see normalizeOptions)
        const c = normalizeOptions(config);
        const d = (k, v) => k in defaults ? defaults[k] : v, D = OPTION_DEFAULTS;

        P.customStateColors = {};
        for( let i in c.stateColors ?? {} ) P.customStateColors[i] = parseColor(c.stateColors[i]);
        P.entityOptions =          normalizeEntityOptions(c.entityOptions);

        P.labelAreaWidth =         c.labelAreaWidth ?? D.labelAreaWidth;
        P.labelsVisible =          c.labelsVisible ?? D.labelsVisible;
        P.showTooltipColors[0] =   c.tooltip?.showColorsLine ?? D.tooltip.showColorsLine;
        P.showTooltipColors[1] =   c.tooltip?.showColorsTimeline ?? D.tooltip.showColorsTimeline;
        P.tooltipSize =            c.tooltip?.size ?? D.tooltip.size;
        P.tooltipShowDuration =    c.tooltip?.showDuration ?? d('tooltipShowDuration', D.tooltip.showDuration);
        P.tooltipShowLabel =       c.tooltip?.showLabel ?? D.tooltip.showLabel;
        P.tooltipStateTextMode =   c.tooltip?.stateTextMode ?? c.stateTextMode ?? D.stateTextMode;
        P.colorSeed =              c.stateColorSeed ?? D.stateColorSeed;
        P.stateTextMode =          c.stateTextMode ?? D.stateTextMode;
        // (the theme: dark, light or Home Assistant's; the colors of the labels, grid and cursor
        // line — see applyTheme)
        P.uimode =                 c.uimode;
        P.uiColors =               c.uiColors ?? {};

        // The options of every curve and graph the card sets (an entity, its graph or
        // entityOptions can set their own — resolveOption), the host's own defaults under them
        // and what it decides over them (fixed)
        P.cardOptions =            Object.fromEntries(CARD_LEVEL_KEYS.map(k => [k, k in fixed ? fixed[k] : c[k] ?? defaults[k]]).filter(([, v]) => v !== undefined));
        P.hour24 =                 c.hour24;
        // (`height`: the height of every line and bar graph, unless lineGraphHeight /
        // barGraphHeight set their own)
        P.lineGraphHeight =      ( c.lineGraphHeight ?? c.height ?? D.lineGraphHeight ) * 1;
        P.barGraphHeight =       ( c.barGraphHeight ?? c.height ?? D.barGraphHeight ) * 1;
        P.timelineBarHeight =    ( c.timelineBarHeight ?? D.timelineBarHeight ) * 1;
        P.timelineBarSpacing =   ( c.timelineBarSpacing ?? D.timelineBarSpacing ) * 1;

        P.showUnavailable =        c.showUnavailable ?? D.showUnavailable;
        P.showMissingState =       c.showMissingState ?? D.showMissingState;
        P.axisAddMarginMin =       c.axisAddMarginMin ?? D.axisAddMarginMin;
        P.axisAddMarginMax =       c.axisAddMarginMax ?? D.axisAddMarginMax;
        P.recordedEntitiesOnly =   c.recordedEntitiesOnly ?? D.recordedEntitiesOnly;
        P.filterEntities =         c.filterEntities;
        P.excludeFilterEntities =  c.excludeFilterEntities;
        P.combineSameUnits =       c.combineSameUnits === true;
        P.defaultTimeRange =       c.defaultTimeRange ?? D.defaultTimeRange;
        P.realTimeStep =           c.realTimeStep ?? undefined;
        P.defaultMagnifierMode =   c.defaultMagnifierMode ?? D.defaultMagnifierMode;
        P.timeTickDensity =        c.timeTicks?.density ?? D.timeTicks.density;
        P.timeTickOverride =       c.timeTicks?.densityOverride ?? undefined;
        P.timeTickShortDate =      c.timeTicks?.dateFormat === 'short';
        // (on by default since 1.1.49: `automatic: false` turns it off)
        P.refreshEnabled =         c.refresh?.automatic ?? D.refresh.automatic;
        P.refreshInterval =        c.refresh?.interval ?? undefined;
        // (the CSV export — see history-csv-exporter.js)
        P.exportSeparator =        c.csv?.separator ?? D.csv.separator;
        P.exportTimeFormat =       c.csv?.timeFormat ?? D.csv.timeFormat;
        P.exportAttributes =       c.csv?.exportAttributes;
        // (the statistics export menu's period, unless chosen there — one it doesn't offer: the default)
        P.exportStatsPeriod =      STATS_EXPORT_PERIODS.some(p => p.period === c.csv?.statisticsPeriod) ? c.csv.statisticsPeriod : D.csv.statisticsPeriod;
        // (the YAML's own, when it sets one: what speaks against the one saved on this device)
        P.yamlExportStatsPeriod =  c.csv?.statisticsPeriod !== undefined ? P.exportStatsPeriod : undefined;
        P.exportNumberLocale =     c.csv?.numberLocale;

        this.statistics.enabled =   c.statistics?.enabled ?? D.statistics.enabled;
        this.statistics.mode =      c.statistics?.mode ?? D.statistics.mode;
        this.statistics.retention = c.statistics?.retention ?? undefined;
        this.statistics.period =    c.statistics?.period ?? D.statistics.period;
        this.statistics.force =     c.statistics?.force ?? undefined;

        Object.assign(P, Object.fromEntries(Object.entries(fixed).filter(([k]) => !CARD_LEVEL_KEYS.includes(k))));
    }

    // --------------------------------------------------------------------------------------
    // Entity queries
    // --------------------------------------------------------------------------------------

    getDomainForEntity(entity)
    {
        return getDomainForEntityPure(entity);
    }

    // The type entity id is shown as when nothing sets it (baseTypePure), its state telling
    // nothing now: by the last one that does in the cache (lastUsableState)
    baseTypeOf(id)
    {
        return baseTypePure(this._hass, id, this.lastUsableState(id));
    }

    // The state of a series (an entity's, or one of its attributes', see history-series.js)
    stateOf(id)
    {
        return seriesState(this._hass, id);
    }

    // Series id's entity's name alone, as Home Assistant names it — its registry's: the name
    // the user gave it, else its integration's without its device's (formatEntityName, Home
    // Assistant 2026.4 on; before it, the registry's name of an entity named within its
    // device, has_entity_name) —; none — a device's main entity, an entity of no device named
    // by its own name —: the friendly name. An attribute's series: its entity's then its
    // attribute's (attributeSeriesName)
    _entityNameOf(id)
    {
        const H = this._hass, { entity, attribute } = seriesOf(id), st = H?.states?.[entity], reg = H?.entities?.[entity];
        const n = H?.formatEntityName ? ( st ? H.formatEntityName(st, { type: 'entity' }) : '' ) : ( reg?.has_entity_name ? reg.name : '' );
        if( !n ) return this._fullNameOf(id);
        return attribute ? attributeSeriesName(n, attribute) : n;
    }

    // What a curve's Info opens, series id's: Home Assistant's entity dialog — the card's info
    // panel in it, when on — on each entity it stands for → null: Info, a line (an entity's
    // state, not lowpass_dt's); else Info ▸'s lines, [{ key, entity, current }] (key: the
    // line's label, ui.menu.entity_info_<key>; current: the curve's own entity, the line marked):
    // - an attribute: its entity;
    // - a lowpass_dt entity filtering its source's state (its `source` attribute: an entity id):
    //   the entity, its source;
    // - one filtering an attribute of its source (`source`: entity.attribute — a series id): the
    //   entity filtering the source's state, when there is one (its entity_id without
    //   '_' + slugOf(attribute) — lowpass_dt's naming), the entity, the source's entity.
    // An attribute is never offered — the attribute curve's, a source's: the info panel can draw
    // one (it's a card), but it's only ever created inside Home Assistant's dialog, which, given
    // an attribute (no state of its own), shows the entity unavailable and never creates the
    // history the panel takes the place of (Home Assistant's ha-more-info-info.ts) — the panel
    // never gets to show it; Home Assistant's own dialog shows none either. So no line for an
    // attribute: a line exists only for what the dialog can show
    infoTargets(id)
    {
        const H = this._hass, { entity, attribute } = seriesOf(id ?? '');
        if( attribute ) return [{ key: 'entity', entity, current: false }];
        const _source = H?.entities?.[entity]?.platform === 'lowpass_dt' ? H?.states?.[entity]?.attributes?.source : null;
        const s = typeof _source === 'string' ? seriesOf(_source) : null;
        if( !s || !H.states[s.entity] ) return null;
        if( !s.attribute ) return [{ key: 'entity', entity, current: true }, { key: 'source', entity: s.entity, current: false }];
        const _tail = '_' + slugOf(s.attribute), _filtered = entity.endsWith(_tail) ? entity.slice(0, -_tail.length) : null;
        return [...( _filtered && H.states[_filtered] ? [{ key: 'filtered_entity', entity: _filtered, current: false }] : [] ),
                { key: 'filtered_attribute', entity, current: true }, { key: 'source_entity', entity: s.entity, current: false }];
    }

    // How many of series ids have each name — { own: each entity's name alone, full: each
    // friendly name } (by nameKey, legend-names.js: letters and digits, case and accents
    // ignored) — the names nameMode auto may find alike; by default the card's series, each
    // once (a series shown in two graphs is alike with no other)
    nameCounts(ids = seriesOfGraphs(this.graphs))
    {
        const own = new Map(), full = new Map(), _add = (m, s) => { const k = nameKey(s); m.set(k, ( m.get(k) ?? 0 ) + 1); };
        for( const id of ids ) { _add(own, this._entityNameOf(id)); _add(full, this._fullNameOf(id)); }
        return { own, full };
    }

    // Series id's full name: Home Assistant's friendly name, else its id
    _fullNameOf(id)
    {
        return String(this.stateOf(id)?.attributes?.friendly_name || id);
    }

    // The locales the user's numbers are shown in (history-units.js numberLocale: Home
    // Assistant's number format and language) — what the card shows only, never an export
    numberLocale()
    {
        return numberLocale(this._hass?.locale);
    }

    // The name of series id's entity's device (the registry's: the one the user gave it, else
    // its own), null without one
    deviceNameOf(id)
    {
        const _did = this._hass?.entities?.[seriesOf(id ?? '').entity]?.device_id;
        const _d = _did ? this._hass?.devices?.[_did] : null;
        return _d ? ( _d.name_by_user || _d.name || null ) : null;
    }

    // Series id's name by nameMode mode, as it is (never told apart from another): full, Home
    // Assistant's friendly name; device, its device's — an attribute's series, then its
    // attribute's (attributeSeriesName) —, its entity's alone without one; entity and auto,
    // its entity's alone
    nameByMode(id, mode)
    {
        if( mode === 'full' ) return this._fullNameOf(id);
        const _dev = mode === 'device' ? this.deviceNameOf(id) : null;
        if( !_dev ) return this._entityNameOf(id);
        const { attribute } = seriesOf(id);
        return attribute ? attributeSeriesName(_dev, attribute) : _dev;
    }

    // The name series id is shown with, by its nameMode (mode: e's — its curve, else the levels
    // above an entity): full, entity, device, as they are (nameByMode); auto, its entity's alone
    // unless another series has the same (counts: the names it may be alike with — by default
    // the card's curves', nameCounts), then the full one — unless that one is alike too: the
    // full names don't tell them apart, its entity's alone kept
    nameOf(id, e = { entity: id }, mode = this.resolveOption(e, 'nameMode'), counts = null)
    {
        const n = this.nameByMode(id, mode), full = this._fullNameOf(id);
        if( mode !== 'auto' || n === full ) return n;
        counts ??= this.nameCounts();
        if( ( counts.own.get(nameKey(n)) ?? 0 ) <= 1 ) return n;
        return ( counts.full.get(nameKey(full)) ?? 0 ) > 1 ? n : full;
    }

    getDeviceClass(entity)
    {
        return getDeviceClassPure(this._hass, entity);
    }

    getUnitOfMeasure(entity, manualUnit)
    {
        return ( manualUnit === undefined ) ? unitOfState(this.stateOf(entity)) : manualUnit;
    }

    getStateClass(entity)
    {
        return this.stateOf(entity)?.attributes?.state_class;
    }

    getEntityOptions(entity, entityOptions = this.pconfig.entityOptions)
    {
        let c = entityOptions?.[entity];
        if( !c ) {
            const dc = this.getDeviceClass(entity);
            c = dc ? entityOptions?.[dc] : undefined;
            if( !c ) {
                const dm = this.getDomainForEntity(entity);
                c = dm ? entityOptions?.[dm] : undefined;
            }
        }

        // If entityOptions is a list, apply glob matching
        if( Array.isArray(entityOptions) ) {
            let patched = {};
            for( const p of entityOptions ) {
                const key = p.match ?? p.entity;
                if( !key ) continue;
                if( [key].flat().some(p => this.matchWildcardPattern(p)?.test(entity)) ) {
                    const { match, entity: _e, ...opts } = p;
                    for( const k in opts ) {
                        if( !(k in patched) ) patched[k] = opts[k];
                    }
                }
            }
            if( Object.keys(patched).length ) {
                c = Object.assign({}, patched, c ?? {});
            }
        }

        return c ?? undefined;
    }

    // Option k of entity e — the one chain of the levels, for every option (CARD_LEVEL_KEYS):
    // its own (its entry's field — CURVE_FIELD_OF —, copied onto it when it's added:
    // card-graphs.js _levelFields; a curve moved to another graph keeps it), else its graph's,
    // else its group's (YAML group:), else entityOptions', else the card's (P.cardOptions),
    // else its default (OPTION_DEFAULTS).
    // e: { groupId, graphId } alone, a graph's (no entity); null, the card's
    resolveOption(e, k)
    {
        return e?.[CURVE_FIELD_OF[k] ?? k] ?? this.graphConfig(e)?.[k] ?? this.groupConfig(e)?.[k]
            ?? ( e?.entity !== undefined ? this.getEntityOptions(e.entity)?.[k] : undefined )
            ?? this.pconfig.cardOptions?.[k] ?? OPTION_DEFAULTS[k];
    }

    // The YAML options of the graph at place ({ groupId, graphId }: an entry, a graph) — its
    // graphId's (undefined: a graph added from the UI)
    graphConfig(place)
    {
        return this.pconfig.graphs[place?.graphId];
    }

    // The YAML options of the group of linked graphs at place ({ groupId }: an entry, a graph)
    // — a YAML group:'s (undefined: none)
    groupConfig(place)
    {
        return this.pconfig.groups[place?.groupId];
    }

    // The curve interpolation algorithm of an entity (resolveOption)
    resolveInterpolation(e)
    {
        return this.resolveOption(e, 'interpolation');
    }

    // The tooltip's behavior of entity e from fields (card-charts.js tooltipFields): its room's
    // option (fields.chart) when set — the more precise —, else its screen's (fields.screen);
    // each its own, else its graph's, its entityOptions', the card's, else (the screen's only)
    // its default (resolveOption)
    resolveTooltipOption(e, fields)
    {
        return this.resolveOption(e, fields.chart) ?? this.resolveOption(e, fields.screen);
    }

    // The option giving entity e's tooltip behavior from fields (resolveTooltipOption): its room's
    // when set at any level, else its screen's — the one a menu choice changes
    tooltipFieldOf(e, fields)
    {
        return this.resolveOption(e, fields.chart) != null ? fields.chart : fields.screen;
    }

    // Option k of the graph at place ({ groupId, graphId }: a graph, its options) — its header,
    // its values (GRAPH_HEADER_KEYS)…: the graph's, else its group's, else the card's, else its
    // default (resolveOption)
    graphOption(place, k)
    {
        return this.resolveOption({ groupId: place?.groupId ?? null, graphId: place?.graphId }, k);
    }

    // Whether entity e's value now is shown after its name in the legend: its
    // showCurrentValues (mini-graph-card's show_legend_state — resolveOption)
    showsCurrentValue(e)
    {
        return this.resolveOption(e, 'showCurrentValues') !== false;
    }

    // The factor entity e's values are drawn with: its scale, times 10 to the power of its
    // valueFactor (mini-graph-card's value_factor — a factor shown too: see shownScaleOf)
    drawScaleOf(e)
    {
        return ( e?.scale ?? 1 ) * 10 ** this.resolveOption(e, 'valueFactor');
    }

    // The factor between entity e's value and the value shown (legend, tooltip, values over
    // the graph): with its own `unit`, its scale — a conversion —, else 1 (the scale only
    // changes how it's drawn); times 10 to the power of its valueFactor either way
    shownScaleOf(e)
    {
        return ( e?.unit !== undefined ? ( e?.scale ?? 1 ) : 1 ) * 10 ** this.resolveOption(e, 'valueFactor');
    }

    // How an entity's values are grouped into points (mini-graph-card's aggregation):
    // { pointsPerHour, aggregateFunc as func, groupBy, explicit — any of them set } — options
    // of the curve, copied onto it when it's added: it keeps them, moved to another graph
    // (resolveOption). None set: a point per column of pixels, their mean (see
    // card-datasets.js _lineSamples)
    resolveAggregation(e)
    {
        const _of = k => this.resolveOption(e, k);
        const r = { pointsPerHour: _of('pointsPerHour'), func: _of('aggregateFunc'), groupBy: _of('groupBy') };
        r.explicit = !!( r.pointsPerHour || r.func || ( r.groupBy && r.groupBy !== 'interval' ) );
        return r;
    }

    // The Y axis of a line or bar entity: 'left', 'right' or 'auto' (by its unit, see
    // _assignYAxes) — resolveOption. Resolved when drawn, never copied onto the entity: an
    // exception agreed by the user to the rule that a curve's options are its own (CLAUDE.md,
    // STANDARD) — the axes are a property of the graph, not of the curve: a curve moved to
    // another graph takes that graph's.
    resolveYAxis(e)
    {
        return this.resolveOption(e, 'yAxis');
    }

    // The decimals of entity e's values (see formatNumber; resolveOption) — undefined: at
    // most 2
    roundingOf(e)
    {
        return this.resolveOption(e, 'rounding');
    }

    // What a click on entity e's value does (tapAction — Home Assistant's actions: more-info,
    // navigate, url, perform-action / call-service, none; resolveOption) — more-info when none
    // is set
    tapActionOf(e)
    {
        return this.resolveOption(e, 'tapAction');
    }


    // Whether an entity is a number — what the curve menu offers it (line, bar, arrowline,
    // timeline; a state, on / off, a text: a timeline only): the rule of its type
    // (isTimelineState) — a state class, a unit, or a number —, a state that tells nothing now
    // (unavailable) read as the last one that does (typeState)
    isNumericEntity(entity_id)
    {
        return !isTimelineState(typeState(this.stateOf(entity_id), this.lastUsableState(entity_id)));
    }

    // The most fitting way to show an entity added from the UI — preselected (bold) in the
    // curve menu, and what "Default" gives for a wildcard match. An entity's own options
    // (entityOptions type / lineMode) always win; otherwise:
    //   - an angle (circular: unit °, state class measurement_angle) — arrowline
    //   - a quantity that only adds up (energy, gas, water, volume: state class
    //     total_increasing, or total with such a device class or unit) — bar
    //   - no state class, no unit, not a number (a state...) — timeline (isTimelineState)
    //   - any other measurement — line, smart mode (or the card's own lineMode)
    // (YAML graph entities without a type keep addGraph's own simpler rule.)
    detectDefaultType(entity_id)
    {
        const entityOptions = this.getEntityOptions(entity_id);
        const uom = this.getUnitOfMeasure(entity_id);
        const sc = this.getStateClass(entity_id);
        const dc = this.getDeviceClass(entity_id);
        const _cumulative = sc === 'total_increasing' ||
            ( sc === 'total' && ( ['energy', 'gas', 'water', 'volume'].includes(dc) || /^([kMG]?Wh|m³|L|gal|ft³|CCF)$/.test(uom ?? '') ) );
        const type = entityOptions?.type ? entityOptions.type :
                     this.circularPeriodOf({ entity: entity_id, circular: entityOptions?.circular }) ? 'arrowline' :
                     _cumulative ? 'bar' :
                     isTimelineState(typeState(this.stateOf(entity_id), this.lastUsableState(entity_id))) ? 'timeline' : 'line';
        const lineMode = this.resolveOption({ entity: entity_id }, 'lineMode') || 'smart';
        return { type, lineMode };
    }

    // --------------------------------------------------------------------------------------
    // Build initial graph list from YAML
    // --------------------------------------------------------------------------------------

    // A YAML entity's entry — at its place among the graphs: { groupId, graphId, graphKey }
    // (see _buildYamlGraph)
    _makeStaticEntityEntry(entity, { groupId, graphId, graphKey }, ent, interval)
    {
        ent = normalizeOptions(ent);
        return {
            entity            : entity,
            groupId           : groupId,
            graphId           : graphId,
            ...( graphKey !== undefined ? { graphKey } : {} ),
            isStatic          : true,
            // (its own options)
            ...Object.fromEntries(ENTITY_OPTION_KEYS.map(k => [k, ent[k]])),
            colorSet          : ent.color !== undefined || undefined,
            // (the graph's options set on the entity — for its curve, or for the graph it's
            // shown in, see addGraph —: its header aside, the graph's only; its line width
            // kept as width; its interval, else the graph's)
            ...Object.fromEntries(_ENTITY_GRAPH_KEYS.map(k => [k, ent[k]])),
            [CURVE_FIELD_OF.lineWidth] : ent.lineWidth,
            interval          : ent.interval ?? interval,
            enableMultidevicePersistence: this.resolveEntityPersistenceFields(ent.enableMultidevicePersistence, 'enableMultidevicePersistence'),
            enablePersistence: this.resolveEntityPersistenceFields(ent.enablePersistence, 'enablePersistence'),
        };
    }

    // The YAML's graphs: the one the card's own `entities` make, as mini-graph-card writes
    // them — its `name` the graph's title, its `show: graph` the graph's type (line, or
    // bar) — then `graphs` (undefined when there's none)
    yamlGraphs(config)
    {
        // (mini-graph-card's group: on the card, a boolean, accepted without effect; anything
        // else there is a mistake: a group: of items goes in graphs:)
        if( config?.group !== undefined && typeof config.group !== 'boolean' )
            configWarning('group', config.group, 'a group: of items goes in graphs: — ignored');
        if( !Array.isArray(config?.entities) || !config.entities.length ) return config?.graphs;
        const _own = { type: config.show_graph === 'bar' ? 'bar' : 'line', title: config.name, entities: config.entities };
        return [_own, ...( Array.isArray(config.graphs) ? config.graphs : [] )];
    }

    // The graphs of a YAML `graphs:` list, in their order, each { graph (its options by their
    // one name), group (the options of the group: it's in — the same object for every graph of
    // that group —, else null) }. Defensive at every level so a single malformed graph or
    // group is warned about and skipped rather than throwing and losing every graph
    yamlGraphList(graphs)
    {
        if( !Array.isArray(graphs) ) {
            configWarning('graphs', graphs, 'not a list — no graphs loaded');
            return [];
        }
        const out = [];
        for( let item of graphs ) {
            if( !item || typeof item !== 'object' ) {
                configWarning('graphs', item, 'not a graph (an object expected) — skipped');
                continue;
            }
            // (its options by their one name, as every option: graph: its type)
            item = normalizeOptions(item);
            if( item.group === undefined ) { out.push({ graph: item, group: null }); continue; }
            if( !Array.isArray(item.group) ) {
                configWarning('graphs group', item.group, 'not a list of graphs — group skipped');
                continue;
            }
            // (a group of linked graphs, group:: its options beside group: as a graph's beside
            // entities: — see _yamlGraphOptions)
            const _group = this._yamlGraphOptions(item);
            for( const graph of item.group ) {
                if( !graph || typeof graph !== 'object' ) {
                    configWarning('graphs group', graph, 'not a graph (an object expected) — skipped');
                    continue;
                }
                out.push({ graph: normalizeOptions(graph), group: _group });
            }
        }
        return out;
    }

    // Builds the static graph/entity list from the YAML `graphs:` option: a graph alone, a
    // group of its own (the graph's id its group's); a group:, one block of linked graphs,
    // each graph its own id and its own sub-graph in the group (graphKey)
    buildGraphListFromConfig(graphs)
    {
        const _groupIds = new Map();
        for( const { graph, group } of this.yamlGraphList(graphs) ) {
            if( !group ) { const _gid = this.newGraphId(); this._buildYamlGraph(graph, _gid, _gid); continue; }
            if( !_groupIds.has(group) ) { const _id = this.newGraphId(); _groupIds.set(group, _id); this.pconfig.groups[_id] = group; }
            const _gid = this.newGraphId();
            this._buildYamlGraph(graph, _groupIds.get(group), _gid, yamlGraphKey(_gid));
        }
    }

    // A YAML graph's (or group's) options: under `options:`, or directly on it (`options:`
    // wins when both are set), with every synonym accepted
    _yamlGraphOptions(graph)
    {
        const _gopts = graph.options && typeof graph.options === 'object' ? graph.options : {};
        return normalizeOptions({
            ...Object.fromEntries(GRAPH_OPTION_KEYS.filter(k => graph[k] !== undefined).map(k => [k, graph[k]])),
            ..._gopts });
    }

    // One YAML graph's series, in their order — each { id, ent: its options } —, with its
    // options (opts: its own, else its group:'s — group —, interval and exclude as every other):
    // an entity alone, or every one a wildcard matches (its exclude and the graph's applied).
    // A series written again — in another graph, or in this one (mini-graph-card's way: the
    // same sensor's max, min and mean, each its aggregate_func) — listed again. null: no list
    _graphSeries(graph, group)
    {
        if( !Array.isArray(graph.entities) ) {
            if( graph.entities !== undefined )
                configWarning(`graph '${graph.title ?? graph.type ?? '?'}' entities`, graph.entities, 'not a list — graph skipped');
            return null;
        }
        const testEntityExclusionList = function(entity, excludes) { for( let i of excludes ) if( i.test(entity) ) return true; return false; };
        const opts = this._yamlGraphOptions(graph);
        const series = [];
        for( let e of graph.entities ) {
            // (an entity_id alone: that entity)
            if( typeof e === 'string' ) e = { entity: e };
            if( !e || typeof e !== 'object' || typeof e.entity !== 'string' || e.entity === '' ) {
                configWarning(`graph '${graph.title ?? graph.type ?? '?'}' entities`, e, 'not an entity (an entity id, or an object with a non-empty entity) — skipped');
                continue;
            }
            if( /[*?[]/.test(e.entity) ) {
                // the item's exclude (else its group:'s) applies to every wildcard entity in it;
                // combined with (not replacing) this entity's own exclude, same pattern
                // as the other graph-level defaults above.
                const _graphExclude = opts.exclude ?? group?.exclude;
                const _combinedExclude = _graphExclude
                    ? [ ...(Array.isArray(_graphExclude) ? _graphExclude : [_graphExclude]),
                        ...(Array.isArray(e.exclude) ? e.exclude : (e.exclude ? [e.exclude] : [])) ]
                    : e.exclude;
                const regexExcludes = this.buildFilterRegexList(_combinedExclude);
                const regex = this.matchWildcardPattern(e.entity);
                // Collect matches first, then add in natural alphabetical order —
                // HA's state object iterates in entity creation order, which carries
                // no meaningful logic a user could rely on (unlike entity_id/friendly_name,
                // which the user actually names with intent).
                const _matched = [];
                for( let s in this._hass.states )
                    if( regex && regex.test(s) && !testEntityExclusionList(s, regexExcludes) )
                        _matched.push(s);
                _matched.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
                for( let s of _matched ) series.push({ id: seriesId(s, e.attribute), ent: {...e, 'entity': s} });
            } else {
                // (attribute: one of the entity's attributes instead of its state)
                series.push({ id: seriesId(e.entity, e.attribute), ent: e });
            }
        }
        return { opts, interval: opts.interval ?? group?.interval ?? null, series };
    }

    // One YAML graph's entities added to the store — in group groupId, the graph graphId
    // (whose options are pconfig.graphs[graphId]), its sub-graph graphKey in the group
    // (undefined: the group's main graph). A series written again: a second curve of it (its
    // copy number — see keyOf); each entity's place in the graph: its color by lineColor (see
    // card-graphs.js _applyEntityDefaults)
    _buildYamlGraph(graph, groupId, graphId, graphKey = undefined)
    {
        const _g = this._graphSeries(graph, this.groupConfig({ groupId }));
        if( !_g ) return;
        _g.series.forEach(({ id, ent }, place) => {
            const _entry = this._makeStaticEntityEntry(id, { groupId, graphId, graphKey }, ent, _g.interval);
            _entry.linePlace = place;
            const _copy = this.store.newCopy(id);
            if( _copy ) _entry.copy = _copy;
            this.store.add(_entry);
        });
        // Store graph-level properties indexed by graphId — consumed at rebuild, never persisted.
        // (its options act as defaults for its entities — see _optionsInGraph, the same
        // role as entityOptions', for the entities of this graph)
        this.pconfig.graphs[graphId] = {
            type           : graph.type,
            title          : graph.title,
            ...Object.fromEntries(GRAPH_STORED_KEYS.map(k => [k, _g.opts[k]])),
        };
    }

    // The curves of a configuration imported (Export ▸ Import YAML — config: a card's YAML, in
    // this card's syntax or mini-graph-card's), as curves made from the card: a list per graph
    // (its graphs: and its own entities; a group: of linked graphs, a graph each), each curve
    // its options — its own, else its graph's, its group:'s, the import's entityOptions' —
    // written on it, as a curve made from the card holds them (a graph made from the card has
    // nothing else: its title and its links aren't kept). The card's own options of the import:
    // the importing card's, never taken
    importedCurves(config)
    {
        const c = normalizeOptions(config ?? {}) ?? {};
        return this.yamlGraphList(this.yamlGraphs(c) ?? []).map(({ graph, group }) => {
            const _g = this._graphSeries(graph, group);
            return ( _g?.series ?? [] ).map(({ id, ent }, place) => {
                const _ent = normalizeOptions(ent), _eo = this.getEntityOptions(seriesOf(id).entity, c.entityOptions) ?? {};
                const _of = k => _ent[k] ?? _g.opts[k] ?? group?.[k] ?? _eo[k];
                const _e = { entity: id, linePlace: place, interval: _ent.interval ?? _g.interval ?? undefined };
                for( const k of ENTRY_OPTION_KEYS ) { const v = k === 'type' ? _ent.type ?? graph.type : _of(k); if( v !== undefined ) _e[CURVE_FIELD_OF[k] ?? k] = v; }
                if( _e.color !== undefined ) _e.colorSet = true;
                return _e;
            });
        }).filter(l => l.length);
    }

    // The line mode of an entity of type `type` none sets: a bar's lines, else curves
    defaultLineModeOf(type)
    {
        return type === 'bar' ? 'lines' : 'curves';
    }

    // The line mode an entity is drawn with
    lineModeOf(e)
    {
        return this.resolveOption(e, 'lineMode') || 'curves';
    }

    // Is entity e of graph g a curve that's interpolated (curves or smart mode — the only
    // modes interpolation applies to)?
    isInterpolated(e, g)
    {
        const _mode = this.lineModeOf(e);
        return ( e.type ?? g.type ) === 'line' && ( _mode === 'curves' || _mode === 'smart' );
    }

    // The shorter forms of names (legend-names.js) — items: [{ name, entity_id }] — from
    // what Home Assistant knows: each entity's device, and how many entities carry a
    // qualifier. For a legend too narrow for its curves' names, and the entity selector's
    // lines too long for its field
    shortNameForms(items)
    {
        const _hass = this._hass;
        const _device = id => this.deviceNameOf(id);
        // (a qualifier carried by 3 entities or more — found as the entity selector's filter finds a
        // text, foldText —, counted once per states object; each friendly name folded once, kept
        // for the next states objects: a name changes seldom, a state often)
        if( this._qualifierCount?.states !== _hass?.states ) this._qualifierCount = { states: _hass?.states, n: new Map() };
        const _folded = this._foldedNames ??= new Map();
        const _fold = s => { let f = _folded.get(s); if( f === undefined ) _folded.set(s, f = foldText(s)); return f; };
        const _frequent = q => {
            const _n = this._qualifierCount.n;
            if( !_n.has(q) ) { const _q = foldText(q); _n.set(q, Object.values(_hass?.states ?? {}).filter(st => _fold(st.attributes?.friendly_name ?? '').includes(_q)).length); }
            return _n.get(q) >= 3;
        };
        return shortNames(items.map(d => ({ name: d.name, device: _device(d.entity_id) })),
                          { frequent: _frequent, lang: String(_hass?.language ?? 'en').slice(0, 2) });
    }
}
