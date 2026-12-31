// The card's options: the curve interpolation algorithms, the synonyms of the option
// names, and which options can be set at which level (card, entityOptions, graph, entity).

import { normalizeColor, normalizeFill, normalizeIndirect, isColorSeries } from "./history-default-colors.js";
import { numberOf } from "./history-units.js";
import { asList } from "./history-arrays.js";

// The domains whose entities are on / off only — the entity selector's binary types — and those
// of a list of choices — never a number, an option a digit or not (isTimelineState) — set by
// the user
export const BINARY_DOMAINS = ['binary_sensor', 'switch', 'input_boolean', 'light', 'fan', 'remote', 'siren'];
export const CHOICE_DOMAINS = ['select', 'input_select'];

// Curve interpolation algorithms (the `interpolation` option, for the curves and smart
// line modes), each as the Interpolation submenu names it (not translated) — the first one is
// the default; see hecSplineTangents in deps/chart-hec.js, and helpers.canvas.lineTo in
// deps/Chart.js for bspline
export const INTERPOLATION_LABELS = { monotone: 'Monotone', steffen: 'Steffen', makima: 'Makima', catmullrom: 'Catmull-Rom', bspline: 'B-spline' };
export const INTERPOLATIONS = Object.keys(INTERPOLATION_LABELS);

// The magnifier's modes (what the elastic box zooms — Chart.js zoomBoxAxes): the time (x),
// the Y axes (y), both (xy)
export const ZOOM_BOX_MODES = ['x', 'y', 'xy'];

// A warning about the configuration, in the console, always in this form: the option (or
// what's wrong is in), what it's written with, what's wrong — each said once (a configuration
// is read again and again). The YAML is free (CLAUDE.md): a warning, never a correction
const _warned = new Set();
export function configWarning(option, value, problem)
{
    const t = `history-explorer-card: ${option}: ${JSON.stringify(value)} — ${problem}`;
    if( _warned.has(t) ) return;
    _warned.add(t);
    console.warn(t);
}

// (the key a value of a list is found by: a text whatever its case and spaces, anything else
// itself)
const _listKey = v => typeof v === 'string' ? v.replace(/\s+/g, '').toLowerCase() : v;

// An option whose values form a list (values; a function: read when first used), each with
// its other names maybe (synonyms: { value: [names] }): its parser — v in its one form, its
// case and spaces ignored; else what other(v) makes of it (a value outside the list: a color,
// a number…); else not set (the option's default), with a warning (expected: what it says is
// expected, the values by default)
function oneOf(option, values, { synonyms = {}, other, expected } = {})
{
    let _map = null;
    return v => {
        if( v === undefined || v === null ) return undefined;
        if( !_map ) {
            _map = new Map();
            for( const x of typeof values === 'function' ? values() : values ) _map.set(_listKey(x), x);
            // (a synonym's value by its name — true, false: a value that isn't a string)
            for( const [x, names] of Object.entries(synonyms) ) for( const n of names ) _map.set(_listKey(n), [..._map.values()].find(y => String(y) === x) ?? _map.get(_listKey(x)));
        }
        const k = _listKey(v);
        if( _map.has(k) ) return _map.get(k);
        const o = other?.(v);
        if( o !== undefined ) return o;
        configWarning(option, v, `unknown value, ignored — expected ${expected ?? [...new Set(_map.values())].map(String).join(', ')}`);
        return undefined;
    };
}
// An option whose value is a list of values of a list (one, or several): each read by
// oneOf(option, values, o), the unknown ones left out
export function listOf(option, values, o)
{
    return eachOf(oneOf(option, values, o));
}
// An option whose value is one or several: each read by fn, those it leaves out (undefined) gone
const eachOf = fn => v => asList(v).map(x => fn(x)).filter(x => x !== undefined);

// The line modes (lineMode), in the order the Display submenu shows them, each with the label
// it gives it (ui.menu.*): smart (curves while the source reports, flat dashed plateaus over
// its silences — see history-stats.js silencesOf), curves, lines (straight), stepped; the singular
// aliases accepted, and mini-graph-card's `smoothing` (an alias of lineMode): true curves,
// false lines
export const LINE_MODE_LABELS = { smart: 'type_line_smart', curves: 'type_line_curves', lines: 'type_line_straight', stepped: 'type_line_stepped' };
export const LINE_MODES = Object.keys(LINE_MODE_LABELS);
const normalizeLineMode = oneOf('lineMode', LINE_MODES, { synonyms: { lines: ['line', false], curves: ['curve', true], stepped: ['step'] } });

// A Y axis as the card knows it: left, right, or automatic (Y_AXIS_AUTO) — mini-graph-card's
// primary and secondary are aliases of left and right
const normalizeYAxis = oneOf('yAxis', () => [...Y_AXIS_SIDES, ...Y_AXIS_AUTO], { synonyms: { left: ['primary'], right: ['secondary'] } });

// A graph's type: of curves or bars, on Y axes; of rows, one for each entity
export const isCurveType = type => type === 'line' || type === 'bar';
export const isRowType = type => type === 'timeline' || type === 'arrowline';

// Can entities of types a and b share one graph? Lines and bars can (curves drawn over the
// bars); a timeline or an arrowline only ever holds its own type
export function typesCompatible(a, b)
{
    return a === b || ( isCurveType(a) && isCurveType(b) );
}

// (an interpolation by its names: akima is makima; Catmull-Rom and B-spline as the
// Interpolation submenu writes them)
const normalizeInterpolation = oneOf('interpolation', INTERPOLATIONS,
    { synonyms: { makima: ['akima'], catmullrom: ['catmull-rom', 'catmull_rom'], bspline: ['b-spline', 'b_spline'] } });

// Options spelled differently depending on the level they were first offered at, or in
// mini-graph-card's syntax: each spelling is accepted at every level (card, entityOptions,
// graph, entity) — the first name is the one used internally, the others are its synonyms,
// each meaning the same (an option set under both names: the first name wins)
const OPTION_SYNONYMS = {
    lineWidth        : ['width', 'line_width'],
    showPoints       : ['showSamples', 'show_points'],
    ystepSize        : ['ystepsize'],
    showState        : ['show_state'],
    legendVisible    : ['show_legend'],
    labelsLeft       : ['show_labels'],
    defaultTimeRange : ['hours_to_show'],
    realTimeStep     : ['defaultTimeOffset'],
    rounding         : ['decimals'],
    lineMode         : ['smoothing'],
    dashMode         : ['line_style'],
    yAxis            : ['y_axis'],
    ymin             : ['lower_bound'],
    yScaleSteadiness : ['yScaleSteadinessLeft'],
    ymax             : ['upper_bound'],
    fill             : ['show_fill'],
    color            : ['color_thresholds'],
    type             : ['graph'],
    tapAction        : ['tap_action'],
    pointsPerHour    : ['points_per_hour'],
    aggregateFunc    : ['aggregate_func'],
    groupBy          : ['group_by'],
    yminRight        : ['lower_bound_secondary'],
    ymaxRight        : ['upper_bound_secondary'],
    yrange           : ['min_bound_range'],
    yrangeRight      : ['min_bound_range_secondary'],
    labelsRight      : ['show_labels_secondary'],
    valueFactor      : ['value_factor'],
    stateMap         : ['state_map'],
    lineColor        : ['line_color'],
    colorTransition  : ['color_thresholds_transition'],
    showLine         : ['show_line'],
    showName         : ['show_name'],
    showIcon         : ['show_icon'],
    iconImage        : ['icon_image'],
    alignHeader      : ['align_header'],
    alignIcon        : ['align_icon'],
    alignState       : ['align_state'],
    fontSize         : ['font_size'],
    fontSizeHeader   : ['font_size_header'],
    nameAdaptiveColor: ['show_name_adaptive_color'],
    iconAdaptiveColor: ['show_icon_adaptive_color'],
    showIndicator    : ['show_indicator'],
    showCurrentValues: ['show_legend_state'],
    showGraph        : ['show_graph'],
    barSpacing       : ['bar_spacing'],
    fixedValue       : ['fixed_value'],
    stateAdaptiveColor: ['state_adaptive_color'],
    largeScreenTooltip: ['large_screen_tooltip'],
    smallScreenTooltip: ['small_screen_tooltip'],
    largeChartTooltip: ['large_chart_tooltip'],
    smallChartTooltip: ['small_chart_tooltip'],
    tooltipBehavior  : ['tooltip_behavior'],
    enablePersistence : ['enable_persistence'],
    enableMultidevicePersistence : ['enable_multidevice_persistence'],
};

// The options grouped in a block (tooltip:, timeTicks:, uiColors:): each one's other
// spellings — written flat, or under another name in its block — put in the block, under
// its one name (see normalizeOptions)
const BLOCK_SYNONYMS = {
    tooltip  : { size: ['tooltipSize'], showDuration: ['tooltipShowDuration'], showColorsLine: ['showTooltipColorsLine'],
                 showColorsTimeline: ['showTooltipColorsTimeline'] },
    timeTicks: { density: ['timeTickDensity'] },
};
const BLOCK_KEY_SYNONYMS = { uiColors: { cursorLine: ['cursorline'], gridLines: ['gridlines'] }, timeTicks: { density: ['densityOverride'] } };
// A curve's tooltip options (tooltip.largeScreen, smallScreen, largeChart, smallChart,
// behavior — at every level): the names the card keeps them under (a curve's
// largeScreenTooltip, smallScreenTooltip, largeChartTooltip, smallChartTooltip: what's saved
// of it)
const CURVE_TOOLTIP_KEYS = { largeScreen: 'largeScreenTooltip', smallScreen: 'smallScreenTooltip', largeChart: 'largeChartTooltip',
                             smallChart: 'smallChartTooltip', behavior: 'tooltipBehavior' };
// (the ones saved: tooltipBehavior is folded into them — see normalizeOptions)
export const CURVE_TOOLTIP_FIELDS = Object.values(CURVE_TOOLTIP_KEYS).filter(k => k !== 'tooltipBehavior');
// The options of a block set at every level — a graph's (its cursor line, its tooltips, its
// colors, its interval selector) and a curve's (how its states are written, where its data
// come from) —: the names the card keeps them under, read through the one chain
// (CardConfig.resolveOption) as any other
const CURSOR_KEYS = { cursor: { mode: 'cursorMode', types: 'cursorTypes' }, tooltip: { mode: 'tooltipMode' } };
export const BLOCK_KEYS = {
    ...CURSOR_KEYS,
    tooltip   : { ...CURSOR_KEYS.tooltip, size: 'tooltipSize', showLabel: 'tooltipShowLabel', showDuration: 'tooltipShowDuration',
                  showColorsLine: 'showTooltipColorsLine', showColorsTimeline: 'showTooltipColorsTimeline', stateTextMode: 'tooltipStateTextMode' },
    uiLayout  : { interval: 'intervalSelector' },
    uiColors  : { gridLines: 'gridLinesColor', cursorLine: 'cursorLineColor', labels: 'labelsColor', closeButton: 'closeButtonColor' },
    statistics: { enabled: 'statisticsEnabled', force: 'statisticsForce', period: 'statisticsPeriod' },
    timeTicks : { density: 'timeTickDensity', dateFormat: 'timeTickDateFormat' },
    csv       : { exportAttributes: 'exportAttributes' },
};
// The heights of a graph of curves and of one of bars, which `height` gives both
export const HEIGHT_KEYS = ['lineGraphHeight', 'barGraphHeight'];
// Options r (or a saved entry's) with their `height` under those names, unless they set their own → r
export function splitHeight(r)
{
    if( r.height !== undefined ) { for( const k of HEIGHT_KEYS ) r[k] ??= r.height; delete r.height; }
    return r;
}
const _namesIn = blocks => Object.values(blocks).flatMap(b => Object.values(b));
export const BLOCK_FIELDS = _namesIn(BLOCK_KEYS);
// (the graph's cursor line and tooltips across graphs, which the cursor submenu sets: see
// card-charts.js cursorLineOf)
export const CURSOR_FIELDS = _namesIn(CURSOR_KEYS);
// (a block of options: an object, not a list)
export const isBlock = v => !!v && typeof v === 'object' && !Array.isArray(v);

// Two settings the same, whatever the order their blocks' keys are written in — a key undefined,
// or a setting null, as one not set: the one comparison
const _canon = v => JSON.stringify(v ?? null, (k, x) => isBlock(x) ? Object.fromEntries(Object.keys(x).sort().filter(n => x[n] !== undefined).map(n => [n, x[n]])) : x);
export const sameValue = (a, b) => a === b || _canon(a) === _canon(b);

// How a group of values gives its point (aggregateFunc, see history-stats.js groupOf),
// and how values are grouped (groupBy) — mini-graph-card's
const AGGREGATE_FUNCS = ['avg', 'median', 'min', 'max', 'first', 'last', 'sum', 'delta', 'diff'];
const GROUP_BY = ['interval', 'hour', 'date'];

// The values of the options grouped in a block whose values form a list: the tooltip's sizes,
// the states' texts (as Home Assistant names them, raw, none — stateTextMode too, on the
// card), the cursor line's modes and the graphs showing it (by type, or all), the time
// labels' densities and date formats, Home Assistant's statistics periods (statistics,
// the statistics export's) and the statistics drawn (accepted, without effect: the mean, the
// band its extremes), where the toolbar and the selector are (or which one is sticky), the
// bar interval selector shown or hidden
const STATE_TEXT_MODES = ['auto', 'raw', 'hide'];
// The names a series is shown with (nameMode): full, Home Assistant's friendly name (its device's
// name and its entity's); entity, its entity's alone; device, its device's; auto, its entity's
// alone unless another series has the same — then the full one (see card-config.js nameOf)
const NAME_MODES = ['full', 'entity', 'device', 'auto'];
const GRAPH_TYPES = ['line', 'bar', 'timeline', 'arrowline'];
// (a density's level: the steps it allows between two time labels, the most first — auto: by the
// card's width, see card-timerange.js computeTickDensity; a place's sides: 1 top, 2 bottom — see
// history-explorer-card.js)
export const TICK_DENSITIES = { low: 4, medium: 3, high: 2, higher: 1, highest: 0 };
// The statistics export's periods, in the order its menu shows them: Home Assistant's period
// (its 5-minute statistics, short-term; the others, long-term), its label (ui.interval.*)
export const STATS_EXPORT_PERIODS = [
    { period: '5minute', label: '_5m' },
    { period: 'hour',    label: 'hourly' },
    { period: 'day',     label: 'daily' },
    { period: 'week',    label: 'weekly' },
    { period: 'month',   label: 'monthly' },
];
export const HA_PERIODS = STATS_EXPORT_PERIODS.map(p => p.period);
export const UI_PLACES = { hide: 0, top: 1, bottom: 2, both: 3 };
// (the two toolbars' indexes: over the graphs, under them)
export const TOOLBARS = [0, 1];
const BLOCK_VALUES = {
    tooltip   : { size: oneOf('tooltip.size', ['full', 'compact', 'slim', 'auto']), stateTextMode: oneOf('tooltip.stateTextMode', STATE_TEXT_MODES),
                  mode: oneOf('tooltip.mode', ['auto', 'all']) },
    cursor    : { mode: oneOf('cursor.mode', ['auto', 'all', 'hide']), types: listOf('cursor.types', [...GRAPH_TYPES, 'all']) },
    timeTicks : { density: oneOf('timeTicks.density', ['auto', ...Object.keys(TICK_DENSITIES)]),
                  dateFormat: oneOf('timeTicks.dateFormat', ['normal', 'short']) },
    statistics: { period: oneOf('statistics.period', HA_PERIODS), mode: oneOf('statistics.mode', ['mean', 'min', 'max']) },
    csv       : { statisticsPeriod: oneOf('csv.statisticsPeriod', HA_PERIODS) },
    uiLayout  : { ...Object.fromEntries(['toolbar', 'selector', 'sticky'].map(k => [k, oneOf(`uiLayout.${k}`, Object.keys(UI_PLACES))])),
                  interval: oneOf('uiLayout.interval', ['show', 'hide']) },
};

// The statistics a curve can show over its graph (showStats), in the order they're shown
const STATS = ['min', 'average', 'max'];

// The line styles a dashMode names, in the order the Appearance menu shows them: their dashes
// and gaps (px; solid: none)
export const DASH_MODES = { solid: undefined, points: [1, 5], shortlines: [5, 5], longlines: [10, 8], pointline: [15, 3, 3, 3] };

// A dashMode written as CSS writes dashes and gaps ('10,10', '10 5'): as a list
const _dashList = v => ( typeof v === 'string' && /^[\d.\s,]+$/.test(v) && /\d/.test(v) ) ? v.trim().split(/[\s,]+/).map(Number) : v;

// A number an option gives, for which ok(n) — the one way to read one: a number, or its text; true,
// false, '' or any other text isn't one: not set
export function optionNumber(v, ok = () => true)
{
    const n = typeof v === 'boolean' ? NaN : numberOf(v);
    return Number.isFinite(n) && ok(n) ? n : undefined;
}

// A Y axis bound: a number — fixed —, or '~' and a number — soft: the bound, unless the
// values go past it ({ soft }); else not set
function _yBound(v)
{
    if( typeof v === 'string' && v.trim().startsWith('~') ) {
        const n = optionNumber(v.trim().slice(1));
        return n === undefined ? undefined : { soft: n };
    }
    if( v && typeof v === 'object' && isFinite(v.soft) ) return v;
    return optionNumber(v);
}

// A bound as its YAML writes it: soft ({ soft }), '~' and its value; else as it is
export function boundText(v)
{
    return v && typeof v === 'object' && v.soft !== undefined ? `~${v.soft}` : v;
}

// An arrows' length itself: a number — a part of their whole length, in %, kept within 0 to
// 100 (a warning outside) —, or undefined
function _lengthLeaf(v)
{
    const n = optionNumber(v);
    if( n === undefined ) return undefined;
    if( n < 0 || n > 100 ) configWarning('arrowLength', v, 'out of 0 to 100, kept within');
    return Math.min(100, Math.max(0, n));
}

// An arrowline's arrows' length (arrowLength): a length (see _lengthLeaf), a series — an
// entity_id, or one of its attributes after it — whose value gives it, or thresholds on the
// value or on a series' value giving one (as color's: see normalizeIndirect); else not set,
// with a warning
function _arrowLength(v)
{
    const L = isColorSeries(v) ? v.trim() : v && typeof v === 'object' || typeof v === 'string' && v.trim().startsWith('{') ? normalizeIndirect(v, _lengthLeaf) : _lengthLeaf(v);
    if( L === undefined ) configWarning('arrowLength', v, 'unknown value, ignored — expected a number from 0 to 100, an entity or thresholds');
    return L;
}

// A state a stateMap doesn't list, once mapped (see card-history.js valueFunctionOf): no value — a
// gap in the curve with showMissingState, else the curve goes over it
export const STATE_NOT_LISTED = '\u0000not listed';

// The label of a state of a stateMap (mini-graph-card's state_map — see normalizeOptions):
// a whole number, the one at that place in the list (the value drawn); else the one of that
// state; undefined when there's none
export function stateLabel(map, v)
{
    if( !map?.length || v === undefined || v === null ) return undefined;
    if( typeof v === 'number' ) return map[v]?.label;
    return map.find(m => m.value === String(v))?.label;
}

// An axis' labels: shown (true), hidden (false) or shown on a hover ('hover')
const _labelsShown = name => oneOf(name, [true, false, 'hover']);

// A graph's header's alignments (alignHeader): how its content is spread (CSS
// justify-content — see card-graphs.js updateGraphHeader)
export const HEADER_ALIGNS = { default: 'space-between', left: 'flex-start', right: 'flex-end', center: 'center' };

// The tooltip's behavior of a curve (see card-charts.js tooltipBehaviorOf): selected, nearest, mixed
// or all
export const TOOLTIP_BEHAVIORS = ['selected', 'nearest', 'mixed', 'all'];
// showStateFor / showStatsFor: the values over a graph for every curve, or for the first one
const SHOWN_FOR = ['all', 'first'];
const _tooltipBehavior = name => oneOf(name, TOOLTIP_BEHAVIORS);

// A number > 0, else not set
const _positive = v => optionNumber(v, n => n > 0);
// A percentage from 0 to 100 — a number, or a string with or without its '%' —, else not set
const _percent = v => optionNumber(typeof v === 'string' ? v.trim().replace(/%$/, '') : v, n => n >= 0 && n <= 100);

// (showStats' names: avg is average; a bar interval's YAML names)
const _shownStats = listOf('showStats', STATS, { synonyms: { average: ['avg'] } });
const _intervalName = oneOf('interval', () => BAR_INTERVALS.map(i => i.yaml));
const _dashName = oneOf('dashMode', Object.keys(DASH_MODES), { expected: `${Object.keys(DASH_MODES).join(', ')} or its dashes and gaps` });

// The alignments of a graph's plot (alignment): auto — justified on a wide card, else none (the curves'
// room first) —, none, its left side, both
export const ALIGNMENTS = ['auto', 'none', 'left', 'justified'];
// How the curves of one SI unit choose their multiple on a Y axis (siHarmonizeMultiple — see
// card-charts.js axisCurveOf): graph — the curves of a graph and of its linked graphs set so, a
// common one, the best for the largest of their values; none — each its own best one (an
// automatic siConversionFactor)
export const SI_HARMONIZE_VALUES = ['graph', 'none'];

// Each option's value in its one form, whatever the user wrote — the rest of the card only
// ever sees that form
const OPTION_VALUES = {
    // (a curve's samples' dots: hover, true, false — a number, a radius in its former form:
    // see card-charts.js pointsDiameterOf —; their diameter, in pixels)
    showPoints    : oneOf('showPoints', () => POINTS_VALUES, { other: _positive,
                                                              expected: 'false, hover, true or a diameter > 0' }),
    sizePoints    : _positive,
    ymin          : _yBound,
    ymax          : _yBound,
    // (an arrowline's arrows' length: a part of their whole length, in % — kept within 0 to
    // 100, with a warning —, or the series whose value gives it, see card-datasets.js
    // _arrowLengths; the value giving the whole length, as ymax)
    arrowLength   : _arrowLength,
    arrowMax      : _yBound,
    // (an arrowline's arrows' direction over their zone: weighted by their length, by its time only)
    arrowWeighting : oneOf('arrowWeighting', ['length', 'none']),
    yminRight     : _yBound,
    ymaxRight     : _yBound,
    yrange        : _positive,
    yrangeRight   : _positive,
    // (the automatic Y axis' priority, in %: 0, what is shown first; 100, a steady scale
    // first — see card-yscale.js)
    yScaleSteadiness      : _percent,
    yScaleSteadinessRight : _percent,
    // (an axis' labels: false hides them, hover shows them while the pointer is over the
    // graph — see card-charts.js _chartYAxis)
    // (where a graph's Y labels are drawn: auto — beside the plot; their unit above them on a
    // small screen; inside it on a narrow card —, inside, above, outside — card-charts.js
    // yLabelsPlace)
    yLabels       : oneOf('yLabels', ['auto', 'inside', 'above', 'outside']),
    labelsLeft    : _labelsShown('labelsLeft'),
    labelsRight   : _labelsShown('labelsRight'),
    // (how a graph's plot lines up with the others of its level — the blocks and graphs alone
    // of the card, the graphs of a block —: none, as its own Y axes leave it; left, its left
    // side with theirs; justified, both sides; auto, justified on a wide card, else none —
    // card-timerange.js _axisRoom)
    alignment     : oneOf('alignment', ALIGNMENTS, { synonyms: { justified: ['justify'] } }),
    siHarmonizeMultiple : oneOf('siHarmonizeMultiple', SI_HARMONIZE_VALUES),
    // (auto: the legend only when the graph has several labels in it)
    legendVisible : oneOf('legendVisible', [true, false, 'auto']),
    // (top: the legend over the plot; left: in a column, in the room left of the left Y
    // axis' labels — deps/chart-hec.js Chart.hecDrawLegendColumn)
    legendPosition: oneOf('legendPosition', ['top', 'left']),
    logarithmic   : v => v === true,
    // (a power of ten: an integer)
    valueFactor   : v => optionNumber(v, Number.isInteger),
    // (each state, a text or { value, label }: its value's place in the list is the value
    // drawn, its label the one shown — the value itself without one)
    stateMap      : v => Array.isArray(v) ? v.map(x => ( x && typeof x === 'object' ) ? { value: String(x.value), label: String(x.label ?? x.value) }
                                                                                       : { value: String(x), label: String(x) }) : undefined,
    // (a color, or a list of them: the entities' colors, in their order)
    lineColor     : eachOf(normalizeColor),
    colorTransition : oneOf('colorTransition', ['smooth', 'hard']),
    showLine      : v => v !== false,
    hour24        : v => v === true || v === false ? v : undefined,
    defaultMagnifierMode : oneOf('defaultMagnifierMode', ZOOM_BOX_MODES),
    // (a graph's header — its name and its icon — and its values: see card-graphs.js
    // updateGraphHeader, card-values.js showValues)
    showName      : v => v !== false,
    showIcon      : v => v === true,
    alignHeader   : oneOf('alignHeader', Object.keys(HEADER_ALIGNS)),
    alignIcon     : oneOf('alignIcon', ['left', 'right', 'state']),
    alignState    : oneOf('alignState', ['left', 'right', 'center']),
    fontSize      : _positive,
    fontSizeHeader: _positive,
    nameAdaptiveColor : v => v === true,
    iconAdaptiveColor : v => v === true,
    showIndicator : v => v === true,
    showCurrentValues : v => v !== false,
    // (false: not drawn — its value kept over the graph; a graph none of whose curves is
    // drawn shows no plot: see card-graphs.js _showPlot. mini-graph-card's show.graph: bar
    // or line is the graph's type: drawn)
    showGraph     : v => v !== false,
    // (the room between two bars, in px)
    barSpacing    : v => optionNumber(v, n => n >= 0),
    // (its last value drawn flat over the whole window — see card-datasets.js _lineSamples)
    fixedValue    : v => v === true,
    // (the values over a graph: for every curve, or for the first one and those setting their
    // own showState / showStats — mini-graph-card's; in their curve's color, or the text's —
    // see card-values.js showValues)
    showStateFor  : oneOf('showStateFor', SHOWN_FOR),
    showStatsFor  : oneOf('showStatsFor', SHOWN_FOR),
    stateAdaptiveColor : v => v !== false,
    lineMode      : normalizeLineMode,
    interpolation : normalizeInterpolation,
    yAxis         : normalizeYAxis,
    // (a style's name, or its dashes and gaps)
    dashMode      : v => Array.isArray(_dashList(v)) ? _dashList(v) : _dashName(v),
    color         : normalizeColor,
    // (a color, or fade, true — the curve's color, light — or false)
    fill          : oneOf('fill', [], { other: normalizeFill, expected: 'false, fade, light (alias true), solid, a color, thresholds or an entity' }),
    // (the decimals: a whole number ≥ 0, else not set)
    rounding      : v => optionNumber(v, n => Number.isInteger(n) && n >= 0),
    // (an action's name alone stands for it)
    tapAction     : v => typeof v === 'string' ? { action: v } : ( v && typeof v === 'object' ) ? v : undefined,
    // (true: all of them; a name or a list of names — avg for average —, in STATS' order)
    showStats     : v => v === true ? STATS : v === false ? [] : STATS.filter(x => _shownStats(v).includes(x)),
    // (a bar interval's YAML name: its code — see BAR_INTERVALS)
    interval      : v => typeof v === 'number' ? v : BAR_INTERVALS.find(i => i.yaml === _intervalName(v))?.code,
    // (a number and its unit — m, h, d, w, o, y; a number alone is in hours: 24 is 24h)
    defaultTimeRange : v => {
        const t = String(v).replace(/\s+/g, '');
        return /^\d+(\.\d+)?$/.test(t) ? t + 'h' : t;
    },
    // (true: everywhere; states is history)
    showMinMax    : v => minMaxValue(v),
    // (a number of points an hour > 0, else not set)
    pointsPerHour : _positive,
    aggregateFunc : oneOf('aggregateFunc', AGGREGATE_FUNCS),
    groupBy       : oneOf('groupBy', GROUP_BY),
    largeScreenTooltip : _tooltipBehavior('largeScreenTooltip'),
    smallScreenTooltip : _tooltipBehavior('smallScreenTooltip'),
    largeChartTooltip  : _tooltipBehavior('largeChartTooltip'),
    smallChartTooltip  : _tooltipBehavior('smallChartTooltip'),
    // (a tooltip behavior, or auto — each screen's own default)
    tooltipBehavior    : oneOf('tooltipBehavior', [...TOOLTIP_BEHAVIORS, 'auto']),
    stateTextMode : oneOf('stateTextMode', STATE_TEXT_MODES),
    stateColors   : v => isBlock(v) ? v : undefined,
    height            : _positive,
    lineGraphHeight   : _positive,
    barGraphHeight    : _positive,
    timelineBarHeight : _positive,
    timelineBarSpacing: _positive,
    combineSameUnits  : v => v === true,
    nameMode      : oneOf('nameMode', NAME_MODES),
    look          : oneOf('look', () => Object.keys(LOOKS)),
    // (same values as lowpass_dt: none — or absent — auto-detects, false never, a number or
    // numeric text the period, 2pi 2π; anything else, or a period ≤ 0, off with a warning)
    circular      : v => {
        if( v === false ) return false;
        const t = String(v).replace(/\s+/g, '').toLowerCase();
        if( t === 'none' ) return undefined;
        const P = t === '2pi' ? 2 * Math.PI : optionNumber(t, n => n > 0);
        if( P !== undefined ) return P;
        configWarning('circular', v, "expected false, none, a period > 0 or '2pi' — circular display disabled");
        return false;
    },
};

// Options as the user wrote them, in their one form: every name as the card's own (its
// synonyms resolved, mini-graph-card's `show:` read as its options — show: { points: true }
// is show_points: true, an option set directly winning), every value too (OPTION_VALUES).
// Called where the options are read (card-config.js), never later: the rest of the card
// only knows these forms
export const normalizeOptions = o => _withLook(writtenOptions(o));

// The same, without its look's
function writtenOptions(o)
{
    if( !o || typeof o !== 'object' || Array.isArray(o) ) return o;
    const r = { ...o };
    if( isBlock(r.show) )
        for( const [k, v] of Object.entries(r.show) ) if( r['show_' + k] === undefined ) r['show_' + k] = v;
    // (mini-graph-card's show.extrema and show.average: the statistics shown — min and max,
    // the average)
    if( r.showStats === undefined && ( r.show_extrema !== undefined || r.show_average !== undefined ) ) {
        const _l = [...( r.show_extrema === true ? ['min', 'max'] : [] ), ...( r.show_average === true ? ['average'] : [] )];
        r.showStats = _l.length ? _l : false;
    }
    for( const [name, aliases] of Object.entries(OPTION_SYNONYMS) ) {
        if( r[name] !== undefined ) continue;
        for( const a of aliases ) if( r[a] !== undefined ) { r[name] = r[a]; break; }
    }
    // (the blocks: each option's other spellings under its one name — the block's own
    // winning; a curve's tooltip options under the names the card keeps them)
    for( const [block, keys] of Object.entries(BLOCK_SYNONYMS) )
        for( const [k, flats] of Object.entries(keys) ) {
            if( isBlock(r[block]) && r[block][k] !== undefined ) continue;
            const f = flats.find(f => r[f] !== undefined);
            if( f ) r[block] = { ...( isBlock(r[block]) ? r[block] : {} ), [k]: r[f] };
        }
    for( const [block, keys] of Object.entries(BLOCK_KEY_SYNONYMS) )
        for( const [k, others] of Object.entries(keys) ) {
            if( !isBlock(r[block]) || r[block][k] !== undefined ) continue;
            const a = others.find(a => r[block][a] !== undefined);
            if( a ) r[block] = { ...r[block], [k]: r[block][a] };
        }
    if( isBlock(r.tooltip) )
        for( const [k, name] of Object.entries(CURVE_TOOLTIP_KEYS) ) if( r.tooltip[k] !== undefined ) r[name] = r.tooltip[k];
    // (grouped by day or by hour: a bar graph's interval too, unless set — as mini-graph-card
    // draws its bars)
    if( r.interval === undefined && ( r.groupBy === 'date' || r.groupBy === 'hour' ) ) r.interval = r.groupBy === 'date' ? 'daily' : 'hourly';
    // (o's values given, each read by its name's function)
    const _read = (o, readers) => { for( const [k, fn] of Object.entries(readers) ) if( o[k] !== undefined && o[k] !== null ) o[k] = fn(o[k]); return o; };
    _read(r, OPTION_VALUES);
    for( const [block, keys] of Object.entries(BLOCK_VALUES) ) if( isBlock(r[block]) ) r[block] = _read({ ...r[block] }, keys);
    for( const [block, keys] of Object.entries(BLOCK_KEYS) )
        if( isBlock(r[block]) ) for( const [k, name] of Object.entries(keys) ) if( k in r[block] ) r[name] = r[block][k] ?? undefined;
    splitHeight(r);
    // (tooltipBehavior: the default of largeScreenTooltip and smallScreenTooltip — auto, theirs)
    if( r.tooltipBehavior && r.tooltipBehavior !== 'auto' ) { r.largeScreenTooltip ??= r.tooltipBehavior; r.smallScreenTooltip ??= r.tooltipBehavior; }
    return r;
}

// The options' fixed defaults (ARCHITECTURE.md, rule 8): applied by card-config.js, where
// the options are read and resolved — never where they're used. An option whose absence the
// card handles by its own rules has none (lineMode from the type, circular detected, hour24
// from the language, a curve's color from the palette): it stays undefined
export const OPTION_DEFAULTS = {
    // (a curve's — CardConfig.resolveOption)
    largeScreenTooltip: 'mixed', smallScreenTooltip: 'selected', showPoints: 'hover', dashMode: 'solid', netBars: false,
    showLine: true, showGraph: true, fixedValue: false, stateAdaptiveColor: true, showIndicator: false, valueFactor: 0,
    showUnavailable: false, showMissingState: false,
    // (a graph's — card-graphs.js _optionsInGraph; those of a block: with the card's blocks, below)
    legendVisible: true, showGrid: true, showTimeLabels: true, stacked: false, logarithmic: false, ylock: false, labelsLeft: true, labelsRight: true, yScaleSteadiness: 50,
    alignment: 'auto', legendPosition: 'top', yLabels: 'auto', siHarmonizeMultiple: 'graph',
    // (a graph's header)
    showIcon: false, alignHeader: 'center',
    // (a bar graph's interval — CardConfig.applyConfig)
    interval: 1,
    labelAreaWidth: 'auto', labelsVisible: true, lineGraphHeight: 250, barGraphHeight: 150, timelineBarHeight: 24, timelineBarSpacing: 40,
    // (the card's — CardConfig.applyConfig; the info panel gives some its own, see
    // history-info-panel.js)
    stateColors: {}, stateColorSeed: 137, stateTextMode: 'auto', nameMode: 'auto',
    interpolation: 'monotone', lineWidth: 2.0,
    showCurrentValues: true, axisAddMarginMin: false, axisAddMarginMax: false, recordedEntitiesOnly: false,
    defaultTimeRange: '24h', defaultMagnifierMode: 'xy',
    // (a graph's cursor line: on the graph pointed at, for timelines; the tooltip on the graph
    // pointed at only — see card-charts.js cursorLineOf)
    cursor: { mode: 'auto', types: ['timeline'] },
    tooltip: { mode: 'auto', showColorsLine: true, showColorsTimeline: true, size: 'auto', showDuration: false, showLabel: true },
    timeTicks: { density: 'auto', dateFormat: 'normal' },
    refresh: { automatic: true },
    csv: { separator: ',', timeFormat: 'YYYY-MM-DD HH:mm:ss', statisticsPeriod: 'hour' },
    statistics: { enabled: true, period: 'hour' },
    // (the toolbar's and the selector's places — history-explorer-card.js setConfig)
    uiLayout: { toolbar: 'top', selector: 'top', sticky: 'hide' },
    // (an arrowline's full turn, when its entity has no circular period — card-charts.js)
    arrowlinePeriod: 360,
    // (an arrowline's arrows' direction: weighted by their length, when a series gives it —
    // card-datasets.js _arrowColumns)
    arrowWeighting: 'length',
    // (a curve's Y axis side — CardConfig.resolveYAxis —, what a click on its value does)
    yAxis: 'auto-unit', tapAction: { action: 'more-info' },
};
// (those of the blocks, under the names the card keeps them too: BLOCK_KEYS)
for( const [block, keys] of Object.entries(BLOCK_KEYS) )
    for( const [k, name] of Object.entries(keys) ) if( OPTION_DEFAULTS[block]?.[k] !== undefined ) OPTION_DEFAULTS[name] = OPTION_DEFAULTS[block][k];

// An entity's own options, kept on its entry — set on the entity, else its graph, entityOptions,
// the card (the one chain: CardConfig.resolveOption), but those only an entity sets
// (ENTITY_ONLY_KEYS)
export const ENTITY_OPTION_KEYS = ['color', 'hidden', 'name', 'scale', 'siConversionFactor', 'type', 'unit', 'process', 'circular', 'legendVisible', 'fixedValue'];
// The options of an entity no level above it sets — exceptions agreed by the user (CLAUDE.md,
// STANDARD), each for its reason: `type` on the card is Home Assistant's (the card's type), on a
// graph the graph's own (written apart: `type:` beside its `entities:`); `name` on the card is
// mini-graph-card's (its graph's title), on a graph it would name every curve alike (its `title`
// names the graph); siConversionFactor is an entity's own factor (the multiple it's written in on
// its Y axis, rarely set: the card chooses the best — card-charts.js _axisUnits)
export const ENTITY_ONLY_KEYS = ['type', 'name', 'siConversionFactor'];
// The options of every curve the card can set (CardConfig.resolveOption: the entity's, else
// its graph's, else entityOptions', else the card's, else OPTION_DEFAULTS)
const CURVE_OPTION_KEYS = ['valueFactor', 'stateMap', 'showUnavailable', 'showMissingState', 'colorTransition', 'showLine', 'showIndicator', 'showGraph', 'fixedValue', 'stateAdaptiveColor', 'nameMode',
    'largeScreenTooltip', 'smallScreenTooltip', 'largeChartTooltip', 'smallChartTooltip', 'sizePoints', 'siHarmonizeMultiple',
    // (its aggregation — mini-graph-card's: a property of the curve, it follows it — see resolveAggregation)
    'pointsPerHour', 'aggregateFunc', 'groupBy',
    // (its states' colors and texts; where its data come from, what its export holds)
    'stateColors', 'stateColorSeed', 'stateTextMode', 'tooltipStateTextMode', 'statisticsEnabled', 'statisticsForce', 'statisticsPeriod', 'exportAttributes'];
// A curve's options resolved from its graph when it's drawn, never copied onto it (an
// exception agreed by the user, CLAUDE.md: its axes and what's shown over it)
export const CURVE_GRAPH_KEYS = ['yAxis', 'showState', 'showStats', 'showStateFor', 'showStatsFor'];
// The options copied onto a curve when it's added, from the levels above it (card-graphs.js
// _levelFields — resolveOption): its own from then on, kept when it's moved to another graph
export const CURVE_LEVEL_KEYS = ['dashMode', 'lineWidth', 'lineMode', 'interpolation', 'scale', 'netBars', 'showPoints', 'showMinMax', 'name', 'arrowLength', 'arrowMax', 'arrowWeighting',
    'siConversionFactor', 'unit', 'process', 'circular', 'rounding', 'tapAction', 'showCurrentValues', ...CURVE_OPTION_KEYS];
// (those its values are worked out and written by)
export const CURVE_VALUE_KEYS = ['scale', 'valueFactor', 'process', 'unit', 'siConversionFactor', 'circular', 'rounding', 'stateMap'];
// A curve's options given when it's added besides the levels' (card-graphs.js
// _giveColor: the palette's when none is set)
export const CURVE_LOOK_KEYS = ['type', 'color', 'fill'];
// The options that are bounds (a number, or soft — '~' and a number: see _yBound)
export const BOUND_OPTIONS = Object.keys(OPTION_VALUES).filter(k => OPTION_VALUES[k] === _yBound);
// The options a curve reads directly or indirectly — a value, thresholds on the value shown
// or on another series' value, or a series whose state holds the value (see
// history-default-colors.js normalizeIndirect, card-datasets.js optionSeriesOf): its color, its
// fill, an arrowline's arrows' length
export const INDIRECT_OPTIONS = ['color', 'fill', 'arrowLength'];
// A curve's option kept on its entry under another name: YAML name → the entry's field
export const CURVE_FIELD_OF = { lineWidth: 'width' };
// The names an option's field on an entry is given by in the YAML: its option's, and that one's
// synonyms → [name, …] (without the field's own)
export function namesOfField(field)
{
    const _name = Object.keys(CURVE_FIELD_OF).find(k => CURVE_FIELD_OF[k] === field) ?? field;
    return [_name, ...( OPTION_SYNONYMS[_name] ?? [] )].filter(n => n !== field);
}
// An entity's options the card sets for every entity (its look's too: fill)
export const CARD_ENTITY_KEYS = [...ENTITY_OPTION_KEYS, 'fill'].filter(k => !ENTITY_ONLY_KEYS.includes(k));
// The persistence options' categories (enablePersistence, enableMultidevicePersistence)
export const PERSISTENCE_CATEGORIES = ['range', 'entities', 'order'];

// The settings chosen on the card itself, each the state's field it's kept in: its option, which
// gives its default, and its setter (value, save) — all saved and restored as the time range is
// (card-storage.js _resolveCardSettings) — but one kept on this device only, always (local); yaml:
// what the YAML says of it, its option by default
export const CARD_SETTINGS = {
    zoomBox:      { option: 'defaultMagnifierMode', set: 'setZoomBoxMode' },
    recordedOnly: { option: 'recordedEntitiesOnly', set: 'setRecordedOnly' },
    // (the statistics export menu's period: nothing another device would use)
    exportStatsPeriod: { option: 'exportStatsPeriod', set: 'setExportStatsPeriod', local: true, yaml: c => c.csv?.statisticsPeriod },
};

// The options that choose among a graph's curves — its colors by place, the curves whose values
// are shown —: the graph's, its group's or the card's, never an entity's
export const GRAPH_ONLY_KEYS = ['lineColor', 'showStateFor', 'showStatsFor'];
// The persistence options: an entity's (its fields saved — card-storage.js _persistedFieldSets),
// else its graph's, its group's, entityOptions'; the card's, its own categories (PERSISTENCE_CATEGORIES)
export const PERSISTENCE_KEYS = ['enablePersistence', 'enableMultidevicePersistence'];
// Options of the graph an entity is shown in (its Y axis, its size...) that can also be set
// on the card (for every graph), in entityOptions or on an entity (for the graph it's in) —
// its header and its values too (see card-graphs.js updateGraphHeader)
export const GRAPH_SCOPE_KEYS = ['ymin', 'ymax', 'ystepSize', 'ylock', 'stacked', ...HEIGHT_KEYS, 'showTimeLabels', 'showGrid', 'yLabels',
    'yminRight', 'ymaxRight', 'yrange', 'yrangeRight', 'yScaleSteadiness', 'yScaleSteadinessRight', 'axisAddMarginMin', 'axisAddMarginMax', 'logarithmic', 'labelsLeft', 'labelsRight', 'alignment', 'legendPosition', ...CURSOR_FIELDS, 'barSpacing',
    'showName', 'showIcon', 'icon', 'iconImage', 'alignHeader', 'alignIcon', 'alignState', 'fontSize', 'fontSizeHeader', 'nameAdaptiveColor', 'iconAdaptiveColor',
    'labelsVisible', 'labelAreaWidth', 'timelineBarHeight', 'timelineBarSpacing', 'intervalSelector', 'gridLinesColor', 'cursorLineColor', 'labelsColor', 'closeButtonColor',
    'tooltipSize', 'tooltipShowLabel', 'tooltipShowDuration', 'showTooltipColorsLine', 'showTooltipColorsTimeline', 'timeTickDensity', 'timeTickDateFormat', 'combineSameUnits'];
// (those with a default, given to every graph under the card's own)
export const GRAPH_DEFAULTS = Object.fromEntries(GRAPH_SCOPE_KEYS.filter(k => OPTION_DEFAULTS[k] !== undefined).map(k => [k, OPTION_DEFAULTS[k]]));

// Options that can be set at the graph level: every curve's and every entity's (but those only an
// entity sets), the graph's own, its curves' colors by place. Those kept on the
// graph (CardConfig.pconfig.graphs) and on its entities, then all of them — under the graph's
// `options:`, or directly on the graph next to `type:` / `entities:` (`options:` wins when both
// are set) —: with those consumed while the graph is read, interval (its entities'), exclude (its
// wildcards'), tooltipBehavior and height (folded into the tooltips and the two heights by normalizeOptions), its entities'
// persistence (PERSISTENCE_KEYS), and their synonyms
export const GRAPH_STORED_KEYS = [...new Set([...CARD_ENTITY_KEYS, ...CURVE_LEVEL_KEYS, ...CURVE_GRAPH_KEYS, ...GRAPH_SCOPE_KEYS, ...GRAPH_ONLY_KEYS])]
    .filter(k => !ENTITY_ONLY_KEYS.includes(k));
const _GRAPH_OPTIONS = [...GRAPH_STORED_KEYS, ...PERSISTENCE_KEYS, 'interval', 'exclude', 'tooltipBehavior', 'height'];
export const GRAPH_OPTION_KEYS = [...new Set([..._GRAPH_OPTIONS, ..._GRAPH_OPTIONS.flatMap(k => OPTION_SYNONYMS[k] ?? []), 'show', ...Object.keys(BLOCK_KEYS)])];

// The options the card sets for its curves and its graphs: a graph's, the
// bars' interval, the wildcards' exclusions — kept in one place (CardConfig.pconfig.cardOptions), read through one chain —
// the entity's, its graph's, entityOptions', the card's, the default (CardConfig.resolveOption)
export const CARD_LEVEL_KEYS = [...GRAPH_STORED_KEYS, 'interval', 'exclude'];

// The options an entry of the card's entity list may hold, under its fields' names
// (CURVE_FIELD_OF) — every option of an entity, a curve, its graph, the card's for every
// entity. On a YAML curve in its YAML group, those the card can't set (card-storage.js
// settableEntry) are never saved nor read back: the YAML gives them, always
export const ENTRY_OPTION_KEYS = [...ENTITY_ONLY_KEYS, ...GRAPH_STORED_KEYS, 'interval'];
export const ENTRY_OPTION_FIELDS = [...new Set(ENTRY_OPTION_KEYS.map(k => CURVE_FIELD_OF[k] ?? k))];

// A bar graph's intervals, in the order its selector shows them: the code saved for each
// (one added gets the next one: the codes saved before keep their meaning), its
// YAML name, its label (ui.interval.*), and its length and start (moment) — raw: no
// interval (no length), the bar entities drawn as curves
export const BAR_INTERVALS = [
    { code: 0, yaml: '10m',     label: '_10m',    length: [10, 'minute'], start: 'hour' },
    { code: 6, yaml: '30m',     label: '_30m',    length: [30, 'minute'], start: 'hour' },
    { code: 1, yaml: 'hourly',  label: 'hourly',  length: [1, 'hour'],    start: 'hour' },
    { code: 2, yaml: 'daily',   label: 'daily',   length: [1, 'day'],     start: 'day' },
    { code: 5, yaml: 'weekly',  label: 'weekly',  length: [1, 'week'],    start: 'isoWeek' },
    { code: 3, yaml: 'monthly', label: 'monthly', length: [1, 'month'],   start: 'month' },
    { code: 4, yaml: 'raw',     label: 'rawline' },
];
export const RAW_INTERVAL = 4;
// A year's hours (365 days), and the longest time range, in years
export const YEAR_HOURS = 365 * 24;
export const MAX_RANGE_YEARS = 10;

// The time ranges, from the shortest: their hours, their label (ui.ranges.*, with its count
// n), whether the range selector lists them (menu: false — still taken when the window is set
// so) and whether the magnifier's zoom steps through them (step: false)
export const TIME_RANGES = [
    { hours: 0, label: 'l_hour', menu: false, step: false }, { hours: 1, label: 'hour' },
    ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => ({ hours: n, label: 'n_hours', n, menu: [2, 6, 12].includes(n), step: [2, 6, 12].includes(n) })),
    { hours: 24, label: 'day' },
    ...[2, 3, 4, 5, 6].map(n => ({ hours: 24 * n, label: 'n_days', n, menu: n <= 3 })),
    { hours: 168, label: 'week' },
    ...[2, 3].map(n => ({ hours: 168 * n, label: 'n_weeks', n })),
    { hours: 720, label: 'month' },
    { hours: 2184, label: 'n_months', n: 3 }, { hours: 4368, label: 'n_months', n: 6 },
    { hours: YEAR_HOURS, label: 'year' },
    ...Array.from({ length: MAX_RANGE_YEARS - 1 }, (_, k) => k + 2).map(n => ({ hours: YEAR_HOURS * n, label: 'n_years', n, menu: [2, 5, MAX_RANGE_YEARS].includes(n) })),
];

const barInterval = code => BAR_INTERVALS.find(i => i.code == code);

// The columns of a bar graph: its interval, hourly when it has none of a set length
export const barColumns = g => barInterval(g.interval)?.length ? barInterval(g.interval) : barInterval(1);

// How the graphs of a block of linked graphs line up with each other, unless a graph of a YAML
// group: sets its own alignment (card-timerange.js _axisRoom) — an exception agreed by the
// user (CLAUDE.md, STANDARD): an alignment lines up the elements of one level only, a block
// behaving as one graph
export const GROUP_ALIGNMENT = 'justified';

// Looks: a set of default options given at once with `look:` — the card's own options
// still win, whatever their spelling (a look only gives defaults: it never changes what an
// option means).
// mini: mini-graph-card's look — no header, toolbar, selector nor bar interval selector,
// the first curve's value now and statistics (the others' only when they set their own), in
// the text's color, no time labels nor grid, the Y labels inside the plot, thick smooth lines with a fill
// fading out, a small graph, colors of thresholds blended from one to the next; a header
// with the name on the left and the icon on the right; the legend's names without their
// values, and only for several curves; the Y labels shown on a hover
const LOOKS = {
    mini: { header: 'hide', uiLayout: { toolbar: 'hide', selector: 'hide', interval: 'hide' }, showState: true,
            showStateFor: 'first', showStatsFor: 'first', stateAdaptiveColor: false,
            showTimeLabels: false, showGrid: false, yLabels: 'inside', fill: 'fade', height: 150, lineWidth: 5, lineMode: 'curves',
            interpolation: 'bspline', colorTransition: 'smooth', showName: true, showIcon: true, alignHeader: 'default', fontSizeHeader: 14,
            showCurrentValues: false, legendVisible: 'auto', labelsLeft: 'hover', labelsRight: 'hover', alignment: 'none' },
};

// Options c, in their one form, with their look's under them — at any level: the card's, a graph's…
function _withLook(c)
{
    const _look = writtenOptions(LOOKS[c?.look]);
    return _look ? { ..._look, ...c, uiLayout: { ..._look.uiLayout, ...c.uiLayout } } : c;
}

// The line widths the Width submenu offers (lineWidth), in px
export const LINE_WIDTHS = [1, 2, 3, 4, 5];

// The Y axis sides a curve can be put on (yAxis, the Behavior submenu)
export const Y_AXIS_SIDES = ['left', 'right'];
// The automatic Y axes (yAxis) — set by the user: what decides a second axis — auto-unit, several
// groups of units; auto-scale, a curve shown ten times higher on its own axis; auto, either —,
// the curves then shared between the axes by one rule (history-units.js yAxisSides)
export const Y_AXIS_AUTO = ['auto-unit', 'auto-scale', 'auto'];

// A curve's samples' dots (showPoints), in the order the Points submenu shows them: none
// (not even the hovered one), the hovered one only, all
export const POINTS_VALUES = [false, 'hover', true];
// Whether showPoints v shows all the points: true — a number too, a radius (its former form,
// accepted in the YAML: see card-charts.js pointsDiameterOf)
export function allPointsShown(v)
{
    return v === true || ( typeof v === 'number' && v > 0 );
}

// The min/max band's values (showMinMax), in the order the Extremes submenu shows them: none,
// both sides everywhere, only above the curve, only below it — everywhere —, both sides
// where the curve comes from the statistics only, from the history only
export const MIN_MAX_VALUES = [false, 'all', 'max', 'min', 'statistics', 'history'];
// showMinMax in its one form (MIN_MAX_VALUES) — whatever the name it's written with: all is
// true, both too; history, states —, undefined for an unknown one
export const minMaxValue = oneOf('showMinMax', MIN_MAX_VALUES, { synonyms: { all: [true, 'both'], history: ['states'] } });

// Where and which sides of a curve's min/max band are drawn (showMinMax, any of its names):
// { where: 'all' | 'statistics' | 'history', min: below the curve, max: above it }; null: none
export function minMaxBand(v)
{
    const m = minMaxValue(v);
    if( !m ) return null;
    if( m === 'min' || m === 'max' ) return { where: 'all', min: m === 'min', max: m === 'max' };
    return { where: m, min: true, max: true };
}

// A card's configuration in its one form as it's written (raw), the options its look gives
// (look: none for no look, or an unknown one), and both (card)
export function lookParts(config)
{
    const raw = writtenOptions(config ?? {});
    return { raw, look: writtenOptions(LOOKS[raw.look] ?? {}), card: _withLook(raw) };
}
