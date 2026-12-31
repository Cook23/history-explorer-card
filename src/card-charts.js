// One graph for Chart.js — the card's side of its contract (deps/Chart Custom.js.md): its
// chart made (options, axes, legend, tooltip), its datasets made from its entities (two Y
// axes, SI conversion) and changed (line mode, interpolation, points, hidden, the legend's
// value), its text and controls sized as the card's width says. Part of HistoryCardState
// (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { stateLabel, OPTION_DEFAULTS, DASH_MODES, minMaxBand, minMaxValue, allPointsShown, configWarning, CURVE_FIELD_OF, Y_AXIS_SIDES, Y_AXIS_AUTO, isCurveType, isRowType, sameValue } from "./history-options.js";
import { numberOf, siUnitOf, axisUnit, imposedUnit, yAxisSides, unitsLabel, localNumber, groupSeparator, withUnit, isNumber, MEASURE_DIGITS } from "./history-units.js";
import { TICK_LABEL_GAP_PX } from "./card-timerange.js";
import { chooseYAxis, shownRange, hourly, drawnAs, drawnHour, axisValue, zoneOf } from "./card-yscale.js";
import { msOf, seriesOf, seriesOfGraphs, domainOf, HOUR_MS, DAY_MS } from "./history-series.js";
import { heldValues, wrap } from "./history-stats.js";
import { REDRAW_CAUSES } from "./card-perf.js";
import { minOf, maxOf, indicesOf, entryOf } from "./history-arrays.js";
import { keyOf } from "./history-entity-store.js";
import { TRANSPARENT, parseColor, stateColors, colorIn, nightColor } from "./history-default-colors.js";

// (a graph's canvas watched each fiftieth of it that comes on the screen or goes — see _watchShown)
const SHOWN_THRESHOLDS = Array.from({ length: 51 }, (_, k) => k / 50);
const Chart = window.HXLocal_Chart;
const moment = window.HXLocal_moment;

// (a group of curves — entities, in any order — by name: see _noteGraduations)
const groupKey = entities => entities.map(keyOf).sort().join();

// The Y axes of a line or bar graph: on the left (Chart.js's own first Y axis), and on the
// right for a second group of units (see _assignYAxes)
const LEFT_Y_AXIS = 'y-axis-0';
const RIGHT_Y_AXIS = 'y-axis-1';
// Is a dataset on Y axis id? (the left one when none is said)
const onAxis = id => d => ( d.yAxisID ?? LEFT_Y_AXIS ) === id;
// A card narrower than this (px) is narrow: its graphs' Y labels inside their plot (see
// yLabelsPlace), their text a little smaller (NARROW_FONT_PX)
const NARROW_CARD_PX = 300;
// A card at least this wide (px), a computer's screen, has room to spare: its graphs' plots
// lined up on both sides, the same time in line (alignment: auto — set by the user)
const WIDE_CARD_PX = 1000;

// A card narrower than this (px) has little room: its curves' tooltip follows
// smallChartTooltip, else largeChartTooltip (see tooltipBehaviorOf)
const SMALL_CHART_PX = 600;
// A window narrower than this (px) is a small screen: its curves' tooltip follows
// smallScreenTooltip, else largeScreenTooltip — about a card SMALL_CHART_PX wide when it's
// the only one across the screen, Home Assistant's margins around it (an order of size, not
// every layout's exact width). The info panel is always small by its room, its screen's
// as any card's
const SMALL_SCREEN_PX = 640;
// Every graph's side margin, the toolbars' too (edgeRoom), px: what is drawn at an edge — the
// units, the controls' symbols, a plot without an axis there — starts at it. Just clear of the
// card's border — Home Assistant's views have their own margin around the card —, up to a card
// EDGE_WIDER_PX wide; then growing with the room to spare (EDGE_GROWTH of it), up to the
// title's own margin at 1400 px: in line with it (set by the user; 8 px on a tablet in portrait)
const EDGE_PX = 4, EDGE_WIDER_PX = 560, EDGE_GROWTH = 1 / 70, TITLE_EDGE_PX = 16;
// The Y labels' column, by where they are drawn (yLabelsPlace; labelAreaWidth: auto), px: beside the
// plot, their unit along them; beside it, their unit above. Room for '-9 999' (a value's
// largest number, but in a unit without multiples: on several lines — Chart.js hecGroupSeparator)
const LABEL_AREA_PX = { outside: 49, above: 35, inside: 0 };
// The smallest range an automatic Y axis shows without a yrange, in the unit its labels are written
// in (set by the user: nothing smaller means anything in a house)
const MIN_RANGE = 0.01;
// The row of the units above a plot, that of a timeline's or arrowline's name above its band (px)
const LABELS_ABOVE_PX = 16;
// Between a row's band and the next row's name (px): the name nearer its own band
const ROW_GAP_PX = 4;
// A Y axis' marks, from the plot to its labels (px)
const Y_TICK_PX = 4;
// The graphs' text, in px: Chart.js's own (12), a timeline's states (13); on a narrow card,
// a little smaller; the Y labels drawn inside the plot at mini-graph-card's size, its
// labels' calc(.15em + 8.5px) of its 14 px — see textSizes
const FONT_PX = 12, TIMELINE_FONT_PX = 13, NARROW_FONT_PX = 11, INSIDE_Y_LABEL_FONT_PX = 10.5;

// Has a tooltip's element p a time to show — its own (x), or the one it covers (columnFrom)?
const hasTime = p => !!p && typeof p === 'object' && ( p.x !== undefined || p.columnFrom != null );

export class CardCharts
{

    // A curve's legend label, as distinct parts Chart.js lays out (legend.labels): its name
    // (dataset.label — what's shortened, struck through when hidden, clicked to hide it),
    // its value now ('(400 W)', showCurrentValues: its own, else its graph's… — clicked to
    // open its entity's dialog) — on a graph with two Y axes, the side of its own is marked
    // by Chart.js' legend (hecMark)
    _legendParts(d)
    {
        return { label: d.name, hecLegendValue: d.showCurrentValue !== false ? this._legendValue(d) : '',
                 hecLegendHidden: !!d.legendHidden };
    }

    // Curve d's legend label written again, as it is now (a timeline's has none)
    _writeLegend(d)
    {
        if( 'label' in d ) Object.assign(d, this._legendParts(d));
    }

    // Curve d's entity's value now, as the legend shows it after its name: '(400 W)' — with a
    // stateMap, its state's label; '' when it isn't a number. In its Y axis' unit when that's its
    // unit's multiple (axisUnit: siHarmonizeMultiple's, a siConversionFactor's — set by the user:
    // the values beside the labels homogeneous, their multiples never mixed), else written for a
    // person (humanText)
    _legendValue(d)
    {
        const v = d.valueNow();
        if( d.stateMap?.length ? stateLabel(d.stateMap, v) === undefined : !isNumber(v) ) return '';
        const _own = siUnitOf(d.unit), _axis = siUnitOf(d.axisUnit);
        const h = _own && _axis && _own.base === _axis.base ? this.valueText(d, numberOf(v) * _own.factor / _axis.factor, { unit: d.axisUnit, choose: false }) : this.valueText(d, v);
        return '(' + withUnit(h.text, h.unit) + ')';
    }

    // Graph g's whole Chart.js configuration, from its curves (datasets: _graphDatasets) and
    // what the card says of it now — its data's datasets, its scales, its legend, its floating
    // icons (close button, move handle, chain, top control) — → { type, data, options, auto: its
    // Y axes' automatic sides }. The one way a chart is configured: built (buildChart) or
    // given its curves' new look in place (restyleGraph)
    _chartConfig(g, datasets)
    {
        const { type: graphtype, canvas, isStatic, graphConfig: config } = g;
        // Any dataset drawn as a curve / as bars (a bar graph can hold both)
        const _hasCurves = ( graphtype == 'line' ) || ( graphtype == 'bar' && datasets.some(d => d.kind === 'line') );
        const _hasBars   = graphtype == 'bar' && datasets.some(d => d.kind === 'bar');
        const _fit = this._chartFit(config), _colors = this.graphColors(config);

        // (each Y axis, and how its automatic sides are worked out — redrawChart)
        const _auto = new Map();
        const _yAxis = id => this._chartYAxis(id, graphtype, datasets, config, _hasCurves && !_hasBars, _auto);

        return {

            type: graphtype,

            auto: _auto,

            data: this._chartData(graphtype, datasets, config),

            options: {
                // (a graph added from the card: its close button, Chart.js' floating icon — a
                // click on it removes the graph, _onGraphClick)
                closeButtonVisible: !isStatic,
                closeButtonTitle: i18n('ui.menu.graph_delete'),
                // (its move handle shown when the card has other graphs — see _updateMoVisibility)
                moveHandleVisible: this.graphs.length > 1,
                // (its top control — Chart.js hecTopControl: its bar interval selector, placed by
                // its chart in its top row, between the handle and the close button; none: null)
                hecTopControl: this.byId(`bd-${g.id}`) ?? null,
                // (the chain icon, and what is shown above it — linkOptions)
                ...this.linkOptions(g),
                // Static (YAML) graphs have draggable legend/timeline labels too: their
                // curves can be split (double-click) and dropped onto another graph — see
                // curveMoveRefusal.
                // Chart.js's floating tooltips stay within the card (see Chart.hecUi.clampToViewport)
                floatingBoundsSelector: '#maincard',
                // A drag only reaches this card's own graphs (Chart.js dragScope), not those
                // of another card on the same page
                dragScope: this._dragScope ??= 'hec-' + Math.random().toString(36).slice(2),
                // Gestures (deps/Chart Custom.js.md): Chart.js detects them all and says
                // where they happen; the card decides what they mean. The time axis, shared
                // by every graph, is moved through panX/zoomX; everything else — labels,
                // graphs, menus — arrives as customEvent gestures (onGesture).
                panX: (info) => this.onTimePan(info),
                zoomX: (info) => this.onTimeZoom(info),
                zoomSelectMode: this.state.zoomMode,
                // (what the elastic box zooms: the magnifier's mode — setZoomBoxMode)
                zoomBoxAxes: this.state.zoomBox,
                // ylock: the Y axis can't be moved nor zoomed by hand (the padlock still works)
                yAxisPanEnabled: !config.ylock,
                zoomYEnabled: !config.ylock,
                // (the Y axes locked or released, their locked ranges: kept — keepYAxisLock)
                yAxisLockChanged: ranges => this.keepYAxisLock(canvas, ranges),
                customEvent: (info) => this.onGesture(info),
                scales: {
                    xAxes: [this._chartTimeAxis(graphtype, config, _hasBars)],
                    yAxes: [_yAxis(LEFT_Y_AXIS), ...( datasets.some(d => d.yAxisID === RIGHT_Y_AXIS) ? [_yAxis(RIGHT_Y_AXIS)] : [] )],
                },
                topClipMargin : 4,
                bottomClipMargin: 4,
                ..._fit.chart,
                tooltips: { ...this._chartTooltips(graphtype, config), ..._fit.tooltips },
                hover: {
                    // The tooltip opens on a contact (click, tap) on the plot area; a hover
                    // move — mouse, or a pen above the screen — then moves it, until the
                    // pointer leaves the plot area or the canvas (activateOnContact, see
                    // Chart.Controller.handleEvent in Chart.js). The hit-test only ever
                    // re-runs on a real contact or on a pointer move of at least 4px since
                    // the last one that found something, never as a side effect of the
                    // chart's own data refreshing under a still pointer.
                    hoverEnabled: true,
                    activateOnContact: true,
                    // (outside the tooltip mode, a hover on a value shows its dot)
                    dotOnHover: true
                },
                // (a timeline's or arrowline's rows moved down when they fill the graph: rowsTopRoom)
                layout: { padding: { ..._fit.padding, ...( isRowType(graphtype) ? { top: this.rowsTopPadding(graphtype, datasets.length, config) } : {} ) } },
                legend: {
                    // (its labels — legendVisible, each curve's: false, none; auto, the graph's or the
                    // card's: only for several labels in it)
                    display: isCurveType(graphtype) &&
                             datasets.filter(d => !d.legendHidden).length > ( this.graphOption(config, 'legendVisible') === 'auto' ? 1 : 0 ),
                    // (over the plot, or in a column left of the Y labels — legendPosition)
                    hecPosition: config.legendPosition,
                    labels: {
                        fontColor: _colors.labels,
                        // (the room around each label: as little as keeps them apart — the
                        // curves keep the rest)
                        padding: 6,
                        ..._fit.texts,
                        // (a label wider than the legend: shortened, its value kept)
                        hecShortNames: datasets => this.shortNameForms(datasets)
                    },
                },
                elements: {
                    textFunction: (text, datasets, index) =>
                        datasets[index].stateTextMode === 'hide' ? '' : this._blockText(datasets[index], text, datasets[index].stateTextMode),
                    colorFunction: (text, data, datasets, index) => {
                        // * check device_class.state first (if it exists)
                        // * if not found, then check domain.state
                        // * if not found, check global state
                        const d = datasets[index];
                        return this.getStateColor(d.domain, d.device_class, d.entity_id, data[2], d);
                    },
                    ..._fit.rows,
                    textPadding: 4
                },
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    // The cursor line and the tooltips across graphs: the graph's own (see
                    // cursorLineOf)
                    hecCursorLine: this.cursorLineOf(g)
                }
            }

        };
    }

    // Graph g drawn again (Chart.js' update, duration: its own), its Y axes' automatic sides
    // given first — the values they hold, ticks.dataMin / dataMax (_autoYAxis), worked out from
    // what it shows: every drawing the card asks goes through here. ifRescaled: only when its
    // axes' values or their unit changed
    redrawChart(g, duration, ifRescaled = false)
    {
        // (its curves' Y axes decided from the values in a window the user set: given them
        // when they changed — restyleGraphs)
        if( isCurveType(g.type) && this._decideYAxes(g) ) return;
        // (its legend's values written again once the cache changed: their prefix from what the
        // curves usually take — card-values.js humanText, card-history.js knownRange)
        if( g.legendCache !== this.cacheVersion() ) {
            g.legendCache = this.cacheVersion();
            for( const d of g.chart.data.datasets ) this._writeLegend(d);
        }
        // (the multiple its axes are written in: what the card knows of its curves decides it —
        // while they load too: a graph's last values may come well before the others')
        const _written = !this.state.drag && this._writeAxisUnits(g), _rescaled = this._autoYAxes(g);
        if( ifRescaled && !_written && !_rescaled ) return;
        g.chart.update(duration);
        this._noteGraduations(g);
    }

    // Graph g's automatic Y axes given the values they hold now (_autoYAxis) → whether one changed
    _autoYAxes(g)
    {
        const _auto = this._yAxesAuto?.get(g.chart);
        let _changed = false;
        if( _auto ) for( const ax of g.chart.options.scales?.yAxes ?? [] ) {
            const a = _auto.get(ax.id), { dataMin, dataMax } = ax.ticks;
            if( !a ) continue;
            this._autoYAxis(g.chart, ax, a);
            if( ax.ticks.dataMin !== dataMin || ax.ticks.dataMax !== dataMax ) _changed = true;
        }
        return _changed;
    }

    // The values around the window of the series ids just come: the graphs whose automatic Y
    // axes they change, or the unit those are written in, drawn again, and those only
    rescaleGraphs(ids)
    {
        for( const g of this.graphs ) if( isCurveType(g.type) && g.entities.some(e => ids.has(e.entity)) ) this.redrawChart(g, 0, true);
    }

    // The datasets of a chart: a line or bar graph's curves and bars (each drawn on its Y
    // axis, stacked per axis), a timeline's or arrowline's rows
    _chartData(graphtype, datasets, config)
    {
        if( isCurveType(graphtype) )
            return { datasets: datasets.map(d => this._curveDataset(d, graphtype, config)) };

        return {
            labels: datasets.map(d => config.labelsVisible ? d.name : ''),
            datasets: datasets.map(d => ({
                ...this._entityParts(d),
                arrowColor: d.bColor,
                arrowBackground: d.fillColor,
                // (a fill fading out: its color, the band fading out downwards)
                arrowFade: d.fillFade ? d.bColor : undefined,
                blockFill: d.blockFill,
                arrowPeriod: d.arrowPeriod,
                // (its entity's circular period — its means circular —, null: not circular)
                circularPeriod: d.circular ?? null,
                // (its row's tooltip, as a curve's: Chart.js hecTooltip)
                hecTooltip: d.tooltip,
                data: [ ]
            }))
        };
    }

    // What a dataset, a curve's or a row's, says of its entity d: its name, and what its values are
    // written by (valueOptionsOf)
    _entityParts(d)
    {
        return { name: d.name, domain: d.domain, device_class: d.device_class, entity_id: d.entity_id, unit: d.unit,
                 toInternal: d.toInternal, valueNow: d.valueNow, imposedAs: d.imposedAs, total: d.total, rounding: d.rounding,
                 stateTextMode: d.stateTextMode, tooltipStateTextMode: d.tooltipStateTextMode, stateColors: d.stateColors, stateColorSeed: d.stateColorSeed };
    }

    // The diameter of a curve's dots by default — sizePoints' — for a line width: 2 px more
    dotDiameterOf(width)
    {
        return (+width || 0) + 2;
    }

    // The samples' dots of a curve of line width `width`: their diameter — size (sizePoints),
    // else the line width + 2 px —, every dot of the curve that size (Alt's and the hover's
    // guide too, see deps/chart-hec.js: hecDotDiameter), the one the tooltip shows 2 px wider;
    // the entity's showPoints, else the graph's — true: all shown; hover (the default): only
    // the hovered one; false: none, not even the hovered one
    _pointRadii(show, width, size)
    {
        const _d = +size > 0 ? +size : this.dotDiameterOf(width);
        if( show === false ) return { pointRadius: 0, pointHoverRadius: 0, hecDotDiameter: _d };
        return { pointRadius: allPointsShown(show) ? _d / 2 : 0, pointHoverRadius: _d / 2 + 1, hecDotDiameter: _d };
    }

    // The diameter of curve e's dots, for a line width `width`: its sizePoints as the levels
    // give it, else — the YAML's showPoints a number, a radius (its former form; read from the
    // YAML, never lost to a choice made since) — twice it, else the width's default
    pointsDiameterOf(e, width)
    {
        // (a YAML whose sizePoints is under its line width: said — configWarning —, kept)
        const _ySize = this.yamlOptionOf(e, 'sizePoints'), _yWidth = this.yamlOptionOf(e, CURVE_FIELD_OF.lineWidth) ?? this.resolveOption(null, 'lineWidth');
        if( _ySize > 0 && _ySize < _yWidth ) configWarning('sizePoints', _ySize, `smaller than the line width (${_yWidth}) of ${e.entity}: its points are hidden by its line`);
        const _size = this.resolveOption(e, 'sizePoints');
        if( _size > 0 ) return _size;
        const _radius = this.yamlOptionOf(e, 'showPoints');
        return typeof _radius === 'number' && _radius > 0 ? 2 * _radius : this.dotDiameterOf(width);
    }

    // Whether entity i of graph g is drawn as a curve (not a bar, not a timeline's row)
    isCurve(g, i)
    {
        const _ds = g.chart.data.datasets[i];
        return !!_ds && !this.isRowGraph(g) && ( g.type === 'line' || _ds.type === 'line' );
    }

    // Those of entities (of graph g) drawn as curves
    curvesAmong(g, entities)
    {
        return entities.filter(e => this.isCurve(g, g.entities.indexOf(e)));
    }

    // Entity idx of graph g shown or hidden, the other way round (its dataset's hidden);
    // → whether it's hidden now
    toggleDatasetHidden(g, idx)
    {
        const _ds = g.chart.data.datasets[idx];
        _ds.hidden = !_ds.hidden;
        this.redrawChart(g);
        return _ds.hidden;
    }

    // Graph g's values now to be brought up to date, a state of its entities changed: once for all
    // the states that come before the browser's next frame, a graph off the screen as it comes on
    // it (_watchShown)
    refreshCurrentValues(g)
    {
        ( this._valuesToRefresh ??= new Set() ).add(g);
        if( this.isWaiting('values') ) return;
        this.onFrame('values', () => {
            for( const x of this._valuesToRefresh ) {
                if( this._offscreen?.has(x) ) continue;
                this._valuesToRefresh.delete(x);
                if( this.graphs.includes(x) && x !== this._frozenChart ) this._showCurrentValues(x);
            }
        });
    }

    // Graph g's values now, shown: its legend labels' ('(400 W)') — the graph redrawn as it is when
    // one changed, its curves not worked out again (the refresh does, paced: scheduleAutoRefresh) —
    // and the values over it (showValues)
    _showCurrentValues(g)
    {
        let _changed = false;
        for( const d of g.chart.data.datasets ) {
            const _was = d.hecLegendValue;
            this._writeLegend(d);
            if( d.hecLegendValue !== _was ) _changed = true;
        }
        if( _changed ) this.redrawChart(g);
        this.showValues(g);
    }

    // The curves' names worked out again — the card shown again (card-history.js shownAgain):
    // an entity renamed in Home Assistant, nameMode auto's names alike among the card's curves
    // now — each graph's legend labels, rows and header set again where one changed, the graph
    // redrawn as it is
    refreshCurveNames()
    {
        const counts = this.nameCounts();
        for( const g of this.graphs ) {
            const c = g.chart;
            if( !c ) continue;
            let _changed = false;
            g.entities.forEach((e, j) => {
                const d = c.data.datasets[j], n = e.name ?? this.nameOf(e.entity, e, undefined, counts);
                if( !d || d.name === n ) return;
                d.name = n;
                this._writeLegend(d);
                if( c.data.labels && j < c.data.labels.length && g.graphConfig.labelsVisible ) c.data.labels[j] = n;
                _changed = true;
            });
            if( !_changed ) continue;
            this.redrawChart(g);
            this.updateGraphHeader(g);
        }
    }

    // Curve e of graph g for Chart.js (a dataset for each of its entities, in their order)
    _datasetOf(g, e)
    {
        return g.chart.data.datasets[g.entities.indexOf(e)];
    }

    // How a curve drawn in line mode `mode` bends
    _lineModeStyle(mode)
    {
        return { steppedLine: mode === 'stepped', lineTension: ( mode === 'lines' || mode === 'stepped' ) ? 0 : 0.1 };
    }

    // Entities indices of graph g drawn in lineMode, their type unchanged (their entries
    // keep it: the menu marks it next time, and it's saved with them)
    setLineMode(g, indices, lineMode)
    {
        for( const i of indices ) {
            Object.assign(g.chart.data.datasets[i], this._lineModeStyle(lineMode));
            g.entities[i].lineMode = lineMode;
        }
        this.redrawChart(g);
    }

    // Entities of graph g drawn with the interpolation algorithm algo
    setCurvesInterpolation(g, entities, algo)
    {
        for( const e of entities ) this._datasetOf(g, e).hecInterpolation = algo;
        this.redrawChart(g);
    }

    // The samples' dots of entities (curves) of graph g shown (show) or hidden
    showCurvePoints(g, entities, show)
    {
        for( const e of entities ) {
            const _ds = this._datasetOf(g, e);
            Object.assign(_ds, this._pointRadii(show, _ds.borderWidth, this.pointsDiameterOf(e, _ds.borderWidth)));
        }
        this.redrawChart(g);
    }

    _curveDataset(d, graphtype, config)
    {
        // (without its line: its points, unless they're asked for otherwise)
        const _points = !d.showLine && d.showPoints === 'hover' ? true : d.showPoints;
        const { pointRadius: _pointRadius, pointHoverRadius: _pointHoverRadius, hecDotDiameter: _dot } = this._pointRadii(_points, d.width, d.sizePoints);
        return {
            // A curve in a bar graph (mixed bar/line): drawn as a line, never stacked
            type: ( graphtype == 'bar' && d.kind === 'line' ) ? 'line' : undefined,
            hecNoStack: graphtype == 'bar' && d.kind === 'line',
            circularPeriod: d.circular,
            hecTooltip: d.tooltip,
            borderColor: d.bColor,
            backgroundColor: d.fillColor,
            // (fill: fade — its own color fading out downwards, see deps/chart-hec.js)
            hecFillFade: d.fillFade && isCurveType(d.kind),
            borderWidth: d.width,
            // (dashMode: a style's name, or its dashes and gaps)
            borderDash: Array.isArray(d.dashMode) ? d.dashMode : DASH_MODES[d.dashMode],
            pointRadius: _pointRadius,
            pointBackgroundColor: d.bColor,
            pointHoverRadius: _pointHoverRadius,
            hecDotDiameter: _dot,
            hitRadius: 5,
            showLine: d.showLine,
            stateMap: d.stateMap,
            showCurrentValue: d.showCurrentValue,
            ...this._legendParts(d),
            yAxisID: d.yAxisID,
            // (stacked bars: those of each Y axis in their own column — stacking
            // values of two scales on each other would mean nothing; not stacked, the default:
            // each its own column, side by side — a stack given would stack them)
            stack: config.stacked ? d.yAxisID : undefined,
            ...this._entityParts(d),
            cubicInterpolationMode: 'monotone',
            // (the curve interpolation algorithm, curves and smart modes — see deps/chart-hec.js)
            hecInterpolation: d.interpolation,
            ...this._lineModeStyle(d.mode),
            // (not drawn — showGraph: false —: hidden, out of the legend, its value kept over
            // the graph: see showValues)
            hidden: d.hidden || d.notDrawn,
            notDrawn: d.notDrawn,
            legendHidden: d.legendHidden,
            showMinMax: !!minMaxBand(d.showMinMax),
            // (the unit its Y axis is written in, and the factor from its values' unit to the
            // axis': see _axisUnits)
            axisUnit: d.axisUnit,
            hecAxisFactor: d.hecAxisFactor,
            borderJoinStyle: 'round',
            borderCapStyle: 'round',
            data: { }
        };
    }

    // The time axis of a chart (graphtype, its graph's options config; _hasBars: bars to
    // show)
    _chartTimeAxis(graphtype, config, _hasBars)
    {
        const _colors = this.graphColors(config);
        return {
            type: isCurveType(graphtype) ? 'time' : 'timeline',
            // (half a bar of margin at both ends only when there are bars to show)
            offset: ( graphtype == 'bar' ) ? _hasBars : undefined,
            // (barSpacing — mini-graph-card's bar_spacing: the room between two
            // bars, in px; Chart.js hecBarSpacing)
            ...( graphtype == 'bar' && config.barSpacing !== undefined ? { hecBarSpacing: config.barSpacing } : {} ),
            time: {
                // (the time window from the start: without it, the axis would
                // span the data first, ticked every few minutes — thousands of
                // labels over each other until the window is set)
                min: this.startTime,
                max: this.endTime,
                ...this.timeTicksAsked(config),
                // (the step Chart.js drew it with: the one asked, else a longer one its labels
                // fit with — see timeTickStep)
                hecTicksApplied: ({ unit, stepSize }) => { this._timeTicksApplied.set(config, { unit, stepSize }); },
                displayFormats: { 'minute': this.i18n.styleTimeTicks, 'hour': this.i18n.styleTimeTicks, 'day': this.dateStyle(config), 'month': 'MMM' },
                tooltipFormat: this.dateTimeStyle(config),
            },
            ticks: {
                // (hidden: out of the layout — the plot taking their room, below and on its
                // sides —, never only painted transparent)
                display: !!config.showTimeLabels,
                fontColor: _colors.labels,
                ...this._chartFit(config).texts,
                major: {
                    enabled: true,
                    unit: 'day',
                    fontStyle: 'bold',
                    unitStepSize: 1,
                    displayFormats: { 'day': this.dateStyle(config) },
                },
                // (the year of the window's left end, in the margin left of the
                // plot where there's room — Chart.js hecLeftLabel)
                ...( config.showTimeLabels ? { hecLeftLabel: t => moment(t).format('YYYY') } : {} ),
                // (the room between two labels: a longer step where they don't fit — time.hecStepRoom)
                autoSkipPadding: TICK_LABEL_GAP_PX
            },
            gridLines: {
                color: config.showGrid ? _colors.gridLines : TRANSPARENT,
                drawTicks: !!config.showTimeLabels
            },
            stacked: config.stacked
        };
    }

    // A Y axis' automatic sides (freeLo, freeHi; ax: its options, of chart — id): what is
    // shown first, a steady scale second, as steady says (yScaleSteadiness, in %) — see
    // card-yscale.js —, from the points of its curves and bars shown (their band, the sums
    // when stacked; on a logarithmic axis, in decades) and the hours around them, a fixed
    // side's bound reached too (fixedLo, fixedHi). The values they hold only — never
    // rounded, its ticks are Chart.js' —: its parameters ticks.dataMin, ticks.dataMax (its soft
    // bounds, its smallest range, its margins: Chart.js', Chart Custom.js.md §1). The values
    // chosen are kept for the chart: the next update starts from them; while a gesture moves
    // the time window (state.drag), they narrow a step at a time
    _autoYAxis(chart, ax, { id, freeLo, freeHi, fixedLo, fixedHi, steady, log })
    {
        const _indices = indicesOf(chart.data.datasets, onAxis(id));
        const shown = this._axisValues(chart, _indices, { stacked: !!ax.stacked, log, fixedLo: freeLo ? undefined : fixedLo, fixedHi: freeHi ? undefined : fixedHi });
        // (the axes chosen, by graph — its curves, each with what changes its values drawn
        // (scale, valueFactor, bars or not, process, stateMap, its band) —, never its id, which a
        // graph built again changes: the same graph built again, the page loaded again, keeps them;
        // two graphs — of two cards of the same name — whose curves are drawn otherwise, each
        // its own —, kept on this device: see card-storage.js keptYAxes)
        this._yAxesKept ??= this.keptYAxes();
        const _g = this.graphOfChart(chart);
        const _key = _g ? _g.entities.map((e, i) => [e.entity, this.scaleOf(e), chart.data.datasets[i]?.hecAxisFactor ?? 1, this._isBars(chart, chart.data.datasets[i]), e.process ?? '', JSON.stringify(this.resolveOption(e, 'stateMap')), minMaxValue(e.showMinMax) || ''].join('~')).join() : '';
        const _kept = this._yAxesKept[_key] ?? {};
        const a = this._graduation(_kept[id], shown, steady, log);
        if( !a ) return;
        // (written only when it changes, never while a gesture moves the window: its end writes it; one
        // worked out at rest from a window still loading: drawn, never kept — a part of its values alone,
        // it would hold the axis too high once they're all there)
        if( a !== _kept[id] && _key && ( this.state.drag || !this.state.loading ) ) {
            delete this._yAxesKept[_key];
            this._yAxesKept[_key] = { ..._kept, [id]: a };
            this._yAxesChanged = true;
        }
        if( this._yAxesChanged && !this.state.drag ) { this._yAxesChanged = false; this.keepYAxes(this._yAxesKept); }
        const t = ax.ticks;
        t.dataMin = freeLo ? ( log ? Math.pow(10, a.min) : a.min ) : undefined;
        t.dataMax = freeHi ? ( log ? Math.pow(10, a.max) : a.max ) : undefined;
    }

    // Is dataset ds of chart drawn as bars?
    _isBars(chart, ds)
    {
        return ( ds?.type ?? chart.config.type ) === 'bar';
    }

    // The bounds an automatic Y axis takes for the window (chooseYAxis: the scale's mechanism) —
    // prev: the ones it was given last (null: fresh), shown: what it looks at (_axisValues),
    // steady: its yScaleSteadiness (in %), log: a logarithmic axis — → { min, max }, null for
    // nothing to show: the one way an axis' graduation is worked out (_autoYAxis, _axisGain)
    _graduation(prev, { view, around }, steady, log)
    {
        return chooseYAxis(prev, view, around, ...this.windowTimes(),
                           { steady: this.steadyOf(steady), moving: !!this.state.drag, zero: !log });
    }

    // What an automatic Y axis holding the curves indices of a chart (shown ones only) looks at:
    // { view: { lo, hi } of the points of its curves and bars shown in the window (their band,
    // the sums when stacked; on a logarithmic axis, in decades), a fixed side's bound reached
    // too (fixedLo, fixedHi), null for none; around: the hours of its curves around it
    // (_hoursAround), none when stacked } — see _autoYAxis, _axisGain
    _axisValues(chart, indices, { stacked, log, fixedLo, fixedHi })
    {
        const _v = y => axisValue(y, log);
        // (each curve's entries — stacked: one, the sums)
        const _points = new Map(), curves = [];
        chart.data.datasets.forEach((ds, i) => {
            if( !chart.isDatasetVisible(i) || !indices.includes(i) || !Array.isArray(ds.data) ) return;
            // (in the axis' unit: Chart.js hecOnAxis)
            const entries = [], f = ds.hecAxisFactor ?? 1;
            // (a bar stands from 0 to its value: 0 on its axis with it)
            const _from0 = this._isBars(chart, ds) ? [0] : [];
            curves.push(entries);
            for( const p of ds.data ) {
                const x = typeof p?.x === 'number' ? p.x : +p?.x, y = Number(p?.y) * f;
                if( p?.y === null || p?.y === undefined || isNaN(x) || isNaN(y) ) continue;
                if( stacked ) {
                    // (stacked: the sums above and below 0 at each time)
                    const s = _points.get(x) ?? { pos: 0, neg: 0 };
                    if( y < 0 ) s.neg += y; else s.pos += y;
                    _points.set(x, s);
                    continue;
                }
                const lo = _v(Math.min(y, ( p.yMin ?? p.y ) * f, ..._from0)), hi = _v(Math.max(y, ( p.yMax ?? p.y ) * f, ..._from0));
                if( !isNaN(lo) && !isNaN(hi) ) entries.push({ x, lo, hi });
            }
        });
        if( stacked ) curves.splice(0, curves.length, [..._points].map(([x, s]) => ({ x, lo: _v(s.neg), hi: _v(s.pos) })).filter(e => !isNaN(e.lo) && !isNaN(e.hi)));
        const r = shownRange(curves, ...this.windowTimes());
        // (what the axis always reaches: a side fixed)
        const _keep = [fixedLo, fixedHi].map(k => k === undefined ? NaN : _v(k)).filter(k => !isNaN(k));
        return { view: r && _keep.length ? { lo: Math.min(r.lo, minOf(_keep)), hi: Math.max(r.hi, maxOf(_keep)) } : r,
                 around: stacked ? [] : this._hoursAround(chart, indices, log) };
    }

    // The hours around the time window an automatic Y axis holding the curves indices of a chart
    // looks at (see _axisValues): [{ from, to, mean, lo, hi }] (card-yscale.js hourly) as its curves
    // draw them (drawnHour) and the axis counts them (log: in decades), of each of its curves shown — not
    // bars (as drawn: by group), an angle (unwrapped around the window), a fixed value
    _hoursAround(chart, indices, log)
    {
        const g = this.graphOfChart(chart), sides = this.yScaleSides();
        if( !g || !sides.length ) return [];
        return indices.flatMap(j => {
            const e = g.entities[j], ds = chart.data.datasets[j];
            // (a curve without its points yet: nothing of it shown)
            if( !e || !Array.isArray(ds?.data) || !chart.isDatasetVisible(j) ) return [];
            if( this.entityKind(g, e) !== 'line' || this.circularPeriodOf(e) || this.resolveOption(e, 'fixedValue') ) return [];
            // (another aggregateFunc than a mean: its real min and max)
            const _as = drawnAs(( this.resolveAggregation(e).func ?? 'avg' ) === 'avg' ? ds.data : [], minMaxBand(e.showMinMax));
            return this._curveHours(chart, e, j, ds.hecAxisFactor ?? 1, sides).map(h => {
                const d = drawnHour(h, _as), [lo, mean, hi] = [d.lo, d.mean, d.hi].map(y => axisValue(y, log));
                return { ...d, lo, mean, hi };
            });
        });
    }

    // The hours of curve e (dataset j of chart) over sides (yScaleSides), times f —
    // its values as drawn (process, scale), from the cache: its hourly statistics, its history where
    // there's none (hourlyLayers). Read again only when the sides change, or an answer gave some of
    // them (hoursStamp)
    _curveHours(chart, e, j, f, sides)
    {
        const _all = entryOf(this._hoursRead ??= new WeakMap(), chart, () => []);
        const key = [...sides.flat(), e.entity, f, this.hoursStamp(e.entity)].join();
        if( _all[j]?.key === key ) return _all[j].hours;
        const _layers = this.hourlyLayers(e.entity);
        // (each side's own values, none lasting past its end)
        const _hoursOf = ([a, b]) => {
            const _until = Math.min(b, this.askNow());
            return hourly(heldValues(this.internalRows(e, this.cachedHistory(e.entity, a, b, _layers), true), _until).values.filter(v => v.t < _until), _until);
        };
        const hours = sides.flatMap(_hoursOf).map(h => {
            const [lo, mean, hi] = [h.lo, h.mean, h.hi].map(y => y * f).sort((a, b) => a - b);
            return { ...h, lo, mean, hi };
        });
        _all[j] = { key, hours };
        return hours;
    }

    // An axis' steadiness, from 0 to 1 — steady: its yScaleSteadiness (in %), its default when it sets none
    steadyOf(steady)
    {
        return ( steady ?? OPTION_DEFAULTS.yScaleSteadiness ) / 100;
    }

    // How far on each side of a window r ms long the card's automatic scales look, the steadiest
    // one's (card-yscale.js zoneOf) — an arrowline's arrows' too (card-datasets.js
    // arrowLengthMax) —: 0, none does
    yScaleZone(r)
    {
        return zoneOf(r, maxOf([0, ...this.graphs.flatMap(g => isCurveType(g.type) ? [false, true].map(right => this.steadyOf(this._axisSettings(g.graphConfig, right).steady))
                                                          : g.type === 'arrowline' ? [this.steadyOf()] : [])]));
    }

    // The smallest range a Y axis shows, in its own unit: yrange, else MIN_RANGE of the unit its
    // labels are written in (multiple: how many of its own it is)
    _minRange(range, multiple)
    {
        return range ?? MIN_RANGE * ( multiple ?? 1 );
    }

    // A Y axis' bounds as graph config sets them — the right axis' own (yminRight, ymaxRight,
    // yrangeRight, yScaleSteadinessRight), else the graph's: lo, hi (ymin, ymax: a number fixed,
    // { soft } a bound unless the values go past it), range (yrange: the smallest it shows),
    // steady (yScaleSteadiness, in %: what is shown first (0), a steady scale first (100) — see
    // _autoYAxis), fixedLo, fixedHi (the bounds fixed)
    _axisSettings(config, right)
    {
        const _own = k => right ? ( config[k + 'Right'] ?? config[k] ) : config[k];
        const lo = _own('ymin'), hi = _own('ymax');
        return { lo, hi, range: _own('yrange'), steady: _own('yScaleSteadiness'),
                 fixedLo: typeof lo === 'number' ? lo : undefined, fixedHi: typeof hi === 'number' ? hi : undefined };
    }

    // What an axis holding curves (as _graphDatasets gives them) counts: period, all circular, of
    // the same one; map, all of the same state_map; log, a logarithmic one — curves only, else
    _axisKind(curves, graphtype, config)
    {
        const _first = curves[0], P = _first?.circular;
        const period = P && curves.every(d => d.circular === P && ( d.hecAxisFactor ?? 1 ) === 1) ? P : undefined;
        const map = _first?.stateMap?.length && curves.every(d => sameValue(d.stateMap, _first.stateMap)) ? _first.stateMap : null;
        return { period, map, log: !!config.logarithmic && graphtype === 'line' && !period && !map };
    }

    // A Y axis, left or right (the right one only for a line or bar graph with a second
    // group of units — see _assignYAxes): the same bounds and step (ymin, ymax, ystepSize)
    // for both, its own unit and circular labels; the grid is the left axis' — the right one's
    // ticks are tied to the left one's, grid shown or not (set by the user: the left never changes
    // for it, the right adapts; Chart.js ticks.hecGridOf).
    // curvesOnly: a margin may be added below and above (axisAddMarginMin / Max)
    _chartYAxis(id, graphtype, datasets, config, curvesOnly, auto)
    {
        // The curves of the axis (see _assignYAxes)
        const _list = datasets.filter(onAxis(id));
        // Its units, as they're written (_axisUnits), each once, separated by " / " (unitsLabel)
        const _unit = isCurveType(graphtype)
            ? unitsLabel(_list.map(d => d.axisUnit ?? d.unit))
            : undefined;
        // (circular: its labels show the real values, in [0, period) — Chart.js ticks.period)
        const { period: _period, map: _map, log: _log } = this._axisKind(_list, graphtype, config);
        const _right = id === RIGHT_Y_AXIS;
        // Its bounds (_axisSettings)
        const { lo: _lo, hi: _hi, range: _range, steady: _steady, fixedLo: _fixedLo, fixedHi: _fixedHi } = this._axisSettings(config, _right);
        // (its labels — labelsLeft / labelsRight, mini-graph-card's show.labels and show.labels_secondary):
        // false, none, the plot taking their room; hover, shown while the pointer is over the
        // graph — Chart.js ticks.hecShowOnHover; a timeline's or an arrowline's rows' names:
        // labelsVisible)
        const _shown = isCurveType(graphtype) ? config[_right ? 'labelsRight' : 'labelsLeft'] : !!config.labelsVisible;
        // (what the card's width gives it; labelUnit, labelsShown: what fitToCardWidth reads)
        const _fit = this._yAxisFit(config, _shown, _unit, graphtype), _colors = this.graphColors(config);
        // (the values its automatic sides hold — those without a fixed bound —: ticks.dataMin,
        // ticks.dataMax, given before each drawing — a curve's or a bar's axis: redrawChart)
        if( ( _fixedLo === undefined || _fixedHi === undefined ) && isCurveType(graphtype) && !_map )
            auto?.set(id, { id, freeLo: _fixedLo === undefined, freeHi: _fixedHi === undefined, fixedLo: _fixedLo, fixedHi: _fixedHi, steady: _steady, log: _log });
        return {
            id,
            ...( _log ? { type: 'logarithmic' } : {} ),
            position: _right ? 'right' : 'left',
            labelUnit: _unit,
            labelsShown: _shown,
            // (its labels' column — labelAreaWidth —, and the height of what is above: _yAxisRoom)
            ..._fit.axis,
            // Its parameters (Chart Custom.js.md §1): a fixed bound, ticks.min / max; a soft one,
            // ticks.min / max with the values (dataMin / dataMax) — Chart.js goes past it where
            // they do —; its smallest range (yrange); a step more where a value is near the end
            // (axisAddMarginMin / Max, curves only); its step (ystepSize)
            ticks: {
                fontColor: _colors.labels,
                min: _fixedLo ?? _lo?.soft,
                max: _fixedHi ?? _hi?.soft,
                hecMinRange: this._minRange(_range, _list[0]?.axisMultiple),
                hecMarginMin: !!( config.axisAddMarginMin && curvesOnly ),
                hecMarginMax: !!( config.axisAddMarginMax && curvesOnly ),
                stepSize: _map ? 1 : config.ystepSize ?? undefined,
                // (the step Chart.js drew the axis with: ystepSize unless its labels overlap — a
                // state_map's 1 is its own)
                ...( _map ? {} : { hecTicksApplied: ({ step }) => this._stepApplied(config, step) } ),
                period: _period,
                // (its labels written in a multiple of its unit: see _axisUnits)
                hecMultiple: _list[0]?.axisMultiple,
                ...( _right && !_map ? { hecGridOf: LEFT_Y_AXIS } : {} ),
                // (its numbers as the user writes them: 12 345,6 — history-units.js localNumber)
                hecFormat: (v, decimals) => localNumber(v, this.numberLocale(), decimals, true),
                hecDigits: MEASURE_DIGITS,
                // (a state_map's labels, at their places; nothing between them — else numbers, one
                // too wide cut between its thousands)
                ...( _map ? { callback: v => Number.isInteger(v) ? ( _map[v]?.label ?? '' ) : '' } : { hecGroupSeparator: groupSeparator(this.numberLocale()) } ),
                ..._fit.ticks,
                display: _shown !== false,
                hecShowOnHover: _shown === 'hover'
            },
            gridLines: {
                color: ( config.showGrid && ( isCurveType(graphtype) || datasets.length > 1 ) ) ? _colors.gridLines : TRANSPARENT,
                drawOnChartArea: !_right,
                tickMarkLength: Y_TICK_PX
            },
            scaleLabel: {
                ..._fit.scaleLabel,
                labelString: _unit,
                fontColor: _colors.labels
            },
            barThickness: config.timelineBarHeight - 4,
            stacked: config.stacked
        };
    }

    // The step Chart.js drew a Y axis with (ticks.hecTicksApplied): not the graph's ystepSize —
    // its labels would overlap at the graph's height, Chart.js' own taken —, a warning, once
    // for the graph and that value
    _stepApplied(config, step)
    {
        const want = config.ystepSize;
        if( !( want > 0 ) || Math.abs(step - want) <= want * 1e-9 ) return;
        this._stepWarned ??= new WeakMap();
        const _done = this._stepWarned.get(config) ?? new Set();
        if( _done.has(want) ) return;
        _done.add(want);
        this._stepWarned.set(config, _done);
        configWarning('ystepSize', want, `ignored on graph '${config.title ?? config.type ?? '?'}' — its labels would overlap (step applied: ${step})`);
    }

    // Where a graph's Y labels are drawn: yLabels — outside, beside the plot, their unit along
    // them; above, beside it, their unit above; inside, in the plot. auto, the card's three
    // formats: outside on a large screen; above on a small one (a window narrower than
    // SMALL_SCREEN_PX), the plot wider for a little height; inside on a card narrower than
    // NARROW_CARD_PX, the plot as wide as the card. A timeline's or arrowline's labels are its
    // rows' names: above their row, whole, whatever the format — the room between two rows is
    // enough —, beside it with outside
    yLabelsPlace(yLabels, graphtype)
    {
        if( !isCurveType(graphtype) ) return yLabels === 'outside' ? 'outside' : 'above';
        return yLabels in LABEL_AREA_PX ? yLabels : this.narrowCard() ? 'inside' : this.smallScreen() ? 'above' : 'outside';
    }

    // The card's width (px): what every choice made from it reads — narrow (NARROW_CARD_PX),
    // little room (SMALL_CHART_PX), the toolbar's forms, the time labels, a menu's room;
    // 0 before it's laid out
    cardWidth()
    {
        return this.byId('maincard')?.clientWidth || 0;
    }

    // Whether the card is narrower than NARROW_CARD_PX
    narrowCard()
    {
        return ( this.cardWidth() || Infinity ) < NARROW_CARD_PX;
    }

    // Whether the card is at least WIDE_CARD_PX wide
    wideCard()
    {
        return this.cardWidth() >= WIDE_CARD_PX;
    }

    // Whether the screen — the browser's window — is narrower than SMALL_SCREEN_PX
    smallScreen()
    {
        return window.innerWidth < SMALL_SCREEN_PX;
    }

    // The side margins at the card's width (px): see EDGE_PX
    edgeRoom()
    {
        return Math.round(Math.min(TITLE_EDGE_PX, EDGE_PX + EDGE_GROWTH * Math.max(0, this.cardWidth() - EDGE_WIDER_PX)));
    }

    // The options the curves' tooltip follows where the card is now: by its room — the info
    // panel, or a card narrower than SMALL_CHART_PX: smallChartTooltip, else largeChartTooltip
    // —, by the screen — a window narrower than SMALL_SCREEN_PX: smallScreenTooltip, else
    // largeScreenTooltip
    tooltipFields()
    {
        return { chart: this._smallChart() ? 'smallChartTooltip' : 'largeChartTooltip',
                 screen: this.smallScreen() ? 'smallScreenTooltip' : 'largeScreenTooltip' };
    }

    // How entity e's curve enters its graph's tooltip where the card is now (tooltipFields):
    // the behavior set for its room when there's one — the more precise —, else the one for the
    // screen (resolveTooltipOption): 'selected' — once a click on it selected it —,
    // 'nearest' — while it's the curve nearest the pointer —, 'mixed' — either —, 'all' — whenever
    // a curve is that near (Chart.js hecTooltip)
    tooltipBehaviorOf(e)
    {
        return this.resolveTooltipOption(e, this.tooltipFields());
    }

    // Graph g's curves given their tooltip behavior as it is now (tooltipBehaviorOf) — each graph's
    // when g is null: the card changed screens
    applyTooltipBehaviors(g = null)
    {
        for( const _g of g ? [g] : this.graphs ) {
            _g.chart.data.datasets.forEach((ds, i) => { if( _g.entities[i] ) ds.hecTooltip = this.tooltipBehaviorOf(_g.entities[i]); });
            _g.chart.hecEndTooltip();
        }
    }

    // The cursor line of graph g, of its first entity — the graph's options, as its
    // alignment (resolveOption: the entity's, its graph's, entityOptions', the card's, the
    // default): cursor.mode — hide: none; auto: on this graph, while the pointer is over it;
    // all: with every graph in all, at the same time — the pointer over any of them whose type
    // cursor.types lists (all: every type), drawing it on all of them; tooltip.mode all, with
    // cursor.mode all: its tooltip opened at that time too, the pointer over another graph
    // (Chart.js hecCursorLine)
    cursorLineOf(g)
    {
        const { type, entities: [e], graphConfig } = g;
        const _mode = this.resolveOption(e, 'cursorMode'), _types = this.resolveOption(e, 'cursorTypes');
        return { show: _mode !== 'hide' && ( _types.includes('all') || _types.includes(type) ), shared: _mode === 'all',
                 tooltips: _mode === 'all' && this.resolveOption(e, 'tooltipMode') === 'all', color: this.graphColors(graphConfig).cursorLine };
    }

    // The size of the graphs' text, as the card's width says: text (the legend, the time
    // labels, a timeline's names), timeline (its states, a canvas font), yLabels(inside)
    textSizes()
    {
        const _narrow = this.narrowCard();
        const _text = _narrow ? NARROW_FONT_PX : FONT_PX;
        return { text: _text,
                 timeline: `normal ${_narrow ? NARROW_FONT_PX : TIMELINE_FONT_PX}px "Helvetica Neue", Helvetica, Arial, sans-serif`,
                 yLabels: inside => inside ? INSIDE_Y_LABEL_FONT_PX : _text };
    }

    // The room of a Y axis' labels drawn at place (yLabelsPlace), px: their column (Chart.js
    // hecWidth) — width: labelAreaWidth, auto LABEL_AREA_PX —, none when they're inside the plot, not
    // shown, or names above their rows; the height above them (hecLabelsAbove) — the unit's row,
    // each name's
    _yAxisRoom(place, shown, graphtype, width)
    {
        const _above = place === 'above' && shown !== false, _names = _above && !isCurveType(graphtype);
        return { hecWidth: place === 'inside' || shown === false || _names ? 0 : width === 'auto' ? LABEL_AREA_PX[place] : width,
                 hecLabelsAbove: _above ? LABELS_ABOVE_PX : 0 };
    }

    // The height added to a graph for what is above its Y labels (px): a curve's or a bar's
    // graph, its units' row — its plot keeps its own height
    unitsRowHeight(graphtype, config)
    {
        return isCurveType(graphtype) && this.yLabelsPlace(config.yLabels, graphtype) === 'above' ? LABELS_ABOVE_PX : 0;
    }

    // The least height of a timeline's or arrowline's row (px): its band — bandHeight —, its name above, the gap
    rowMinHeight(bandHeight, graphtype, config)
    {
        return config.labelsVisible && this.yLabelsPlace(config.yLabels, graphtype) === 'above' ? bandHeight + LABELS_ABOVE_PX + ROW_GAP_PX : 0;
    }

    // The Y labels' ticks options, inside the plot — just above their grid line, so that the
    // lowest one keeps clear of the time labels, each in a box (Chart.js ticks.hecBackdrop:
    // its color and opacity are Chart.js's) — or beside it
    _yLabelTicks(inside)
    {
        return { mirror: inside, padding: inside ? -6 : 0, labelOffset: inside ? -7 : 0, fontSize: this.textSizes().yLabels(inside),
                 hecBackdrop: inside };
    }

    // What the card's width and the window's give a chart's options — as it's built (_chartConfig) and as
    // the card is resized (fitToCardWidth) —, by the part of them it goes in: the chart's own, its layout's
    // padding, its tooltips', its texts' size (the time axis', the legend's), its rows' font (config: its
    // graph's options)
    _chartFit(config)
    {
        const _sizes = this.textSizes(), _edge = this.edgeRoom();
        // (the icons' boxes over a narrow card's graphs as opaque as the Y labels', else half
        // see-through: Chart.js hecControlsBackdrop)
        return { chart: { hecControlsBackdrop: this.narrowCard() }, padding: { left: _edge, right: _edge }, tooltips: { hecFirstOnly: this.tooltipSize(config) === 'slim' },
                 texts: { fontSize: _sizes.text }, rows: { font: _sizes.timeline } };
    }

    // The same for a Y axis — config: its graph's options, shown: labelsShown, unit: its unit, as
    // written —: the axis' own (its room), its ticks', its title's (never beside labels inside the plot)
    _yAxisFit(config, shown, unit, graphtype)
    {
        const _place = this.yLabelsPlace(config.yLabels, graphtype), _inside = _place === 'inside';
        return { axis: this._yAxisRoom(_place, shown, graphtype, config.labelAreaWidth), ticks: this._yLabelTicks(_inside),
                 scaleLabel: { display: !_inside && shown !== false && unit !== undefined && unit !== '' } };
    }

    // Each graph's Y labels placed, its text sized, its controls laid out and its tooltip
    // sized as the card's width and the window's now say (yLabelsPlace, textSizes, narrowCard,
    // tooltipSize) — when the card crosses NARROW_CARD_PX or SMALL_CHART_PX, the window
    // SMALL_SCREEN_PX —, its height with them
    fitToCardWidth()
    {
        for( const g of this.graphs ) {
            const o = g.chart.options, _fit = this._chartFit(g.graphConfig);
            let _changed = false;
            // (values set on an options object where they differ)
            const _set = (obj, values) => {
                if( obj ) for( const [k, v] of Object.entries(values) )
                    if( !sameValue(obj[k], v) ) { obj[k] = v; _changed = true; }
            };
            for( const ax of o.scales?.yAxes ?? [] ) {
                const _axis = this._yAxisFit(g.graphConfig, ax.labelsShown, ax.labelUnit, g.type);
                _set(ax, _axis.axis);
                _set(ax.ticks, _axis.ticks);
                _set(ax.scaleLabel, _axis.scaleLabel);
            }
            for( const ax of o.scales?.xAxes ?? [] ) _set(ax.ticks, _fit.texts);
            _set(o, _fit.chart);
            _set(o.layout.padding, _fit.padding);
            _set(o.tooltips, _fit.tooltips);
            _set(o.legend?.labels, _fit.texts);
            _set(o.elements, _fit.rows);
            if( this.fitGraphHeight(g) ) _changed = true;
            else if( _changed ) this.redrawChart(g, 0);
            // (the values over it laid out for that width too — see showValues)
            if( _changed && g.valueSamples ) this.showValues(g);
        }
        // (the room of the Y axes with their labels: every graph's time axis given it again)
        this.applyTimeAxes();
    }

    // The size of the tooltips of a graph of options config (tooltip.size): 'full', 'compact' or 'slim' — 'auto' as the
    // card's width now says: full with room (SMALL_CHART_PX), compact with little
    // (and in the info panel), slim on a narrow card (NARROW_CARD_PX)
    tooltipSize(config)
    {
        const s = config.tooltipSize;
        if( s === 'full' || s === 'compact' || s === 'slim' ) return s;
        return this.narrowCard() ? 'slim' : this._smallChart() ? 'compact' : 'full';
    }

    // Have the graphs little room: in the info panel, or on a card narrower than SMALL_CHART_PX
    _smallChart()
    {
        return this.infoPanel || ( this.cardWidth() || Infinity ) < SMALL_CHART_PX;
    }

    // The tooltip of a chart — every type alike, as a curve's —, as its size says
    // (tooltipSize, read each time it's shown):
    //   full — its title: where its first element comes from and its time (_tooltipTitle);
    //     a line per element shown, its series' name (tooltip.showLabel) and its value
    //     (_tooltipValue);
    //   compact — its title: the time alone; a line per element, its series' name at its
    //     shortest (the legend's shortened forms — src/legend-names.js —, the last one) and
    //     its value;
    //   slim — no title; its first element alone (Chart.js tooltips.hecFirstOnly, see
    //     fitToCardWidth), on one line: its time — without its date when the X axis shows
    //     the days (_tooltipDated) — and its value.
    // Colors: a timeline's as tooltip.showColorsTimeline says, every other's as
    // tooltip.showColorsLine (config: the graph's options)
    _chartTooltips(graphtype, config)
    {
        const _point = (data, item) => data.datasets[item.datasetIndex]?.data[item.index];
        return {
            callbacks: {
                label: (item, data) => {
                    const _ds = data.datasets[item.datasetIndex], _value = this._tooltipValue(graphtype, _ds, item);
                    const _size = this.tooltipSize(config);
                    if( _size === 'slim' ) return `${this._tooltipTime(_point(data, item), item.xLabel, config, this._tooltipDated(config))}\u00a0\u00a0${_value}`;
                    const _name = !config.tooltipShowLabel ? '' :
                                  _size === 'compact' ? this.shortNameForms(data.datasets)[item.datasetIndex]?.[3] ?? _ds.name : _ds.name;
                    return ( _name ? _name + ': ' : '' ) + _value;
                },
                title: (items, data) => {
                    const _size = this.tooltipSize(config);
                    if( !items.length || _size === 'slim' ) return '';
                    const p = _point(data, items[0]);
                    return _size === 'compact' ? this._tooltipTime(p, items[0].xLabel, config) : this._tooltipTitle(p, items[0].xLabel, config);
                }
            },
            yAlign: isCurveType(graphtype) ? undefined : 'nocenter',
            caretPadding: 8,
            displayColors: graphtype == 'timeline' ? config.showTooltipColorsTimeline : config.showTooltipColorsLine
        };
    }

    // Whether a slim tooltip's time shows its date: not when the window is a single day,
    // nor when the X axis shows each day (its ticks in minutes or hours: every midnight
    // ticked, its day labelled — see generate in deps/Chart.js)
    _tooltipDated(config)
    {
        const _oneDay = moment(this.startTime).isSame(moment(this.endTime).subtract(1, 'ms'), 'day');
        return !_oneDay && !['minute', 'hour'].includes(this.timeTickStep(config).unit);
    }

    // The dates of a graph of options config, under it and in its tooltip (timeTicks.dateFormat):
    // short, the day's number alone
    dateStyle(config)
    {
        return config.timeTickDateFormat === 'short' ? 'D' : this.i18n.styleDateTicks;
    }

    dateTimeStyle(config)
    {
        return this.dateStyle(config) + ', ' + this.i18n.styleTimeTooltip;
    }

    // An element's value in its tooltip: a curve's or a bar's in its unit (circular ones in
    // [0, period); a column of values: their min / mean / max — see _lineSamples), a
    // timeline's state (named as Home Assistant names it: tooltip.stateTextMode auto), an
    // arrowline's value in its unit — and its arrows' length's, when a series or thresholds
    // give it —, a column of values: their min / mean / max, as a curve's (see
    // card-datasets.js _arrowColumns)
    _tooltipValue(graphtype, ds, item)
    {
        // (a column's min / mean / max — only when they differ as shown, rounded: else its mean)
        const _span = ([m, lo = m, hi = m]) => lo === m && hi === m ? m : `${lo} / ${m} / ${hi}`;
        // (a curve's or a bar's values, written for a person in one unit: the curve's, see humanText)
        const _human = (vs, at, unit = ds.unit) => {
            const h = this.valueText(ds, vs.map(at), { unit });
            return withUnit(_span(h.texts), h.unit);
        };
        if( graphtype == 'arrowline' ) {
            // (a circular entity: its values in [0, period))
            const r = ds.data[item.index], x = r[4], P = ds.circularPeriod;
            const _dir = _human([r[2], r[2] + x.lo, r[2] + x.hi], v => P ? wrap(v, P) : v);
            // (its arrows' length: in its unit, signed)
            if( ds.arrowLength?.unit === undefined || r[3] === undefined ) return _dir;
            return _dir + ' · ' + _human([r[3], x.lenMin, x.lenMax], v => v, ds.arrowLength.unit);
        }
        if( graphtype == 'timeline' ) return this._blockText(ds, ds.data[item.index][2], ds.tooltipStateTextMode);
        // (a circular curve's: in [0, period))
        const _real = y => ds.circularPeriod ? wrap(y, ds.circularPeriod) : y;
        const _p = ds.data[item.index], _values = _p?.columnMin == null ? [item.yLabel] : [item.yLabel, _p.columnMin, _p.columnMax];
        return _human(_values, _real);
    }

    // A timeline's state as its block and its tooltip write it (valueText), named but with mode raw
    _blockText(d, state, mode)
    {
        const h = this.valueText(d, state, { named: mode !== 'raw' });
        return withUnit(h.text, h.unit);
    }

    // A tooltip's title: where its first element comes from (history-stats.js sourceOf) — live, the
    // history, or the statistics and their period (5 min, 1 h, 1 d) — and its time (_tooltipTime)
    _tooltipTitle(p, xLabel, config)
    {
        const _time = this._tooltipTime(p, xLabel, config);
        // (a timeline's or arrowline's row, [start, end, state…]: its source with it)
        if( Array.isArray(p) ) p = { x: p[0], ...p[4] };
        if( !hasTime(p) ) return _time;
        const _source = p.live ? i18n('ui.label.source_live') : this.sourceLabel(p.statistics ? p.statisticsPeriod : null);
        return `${_source}${i18n('ui.label.source_separator')}${_time}`;
    }

    // Where values come from, as the tooltip says it: History, or Statistics and their period
    // (ms: 5 min, 1 h, 1 d — 0: none said) — the tooltip's, an export file's name's
    sourceLabel(periodMs)
    {
        if( periodMs === null || periodMs === undefined ) return i18n('ui.label.source_history');
        const ms = periodMs, _p = ms < HOUR_MS ? `${Math.round(ms / 60e3)} min` : ms < DAY_MS ? `${Math.round(ms / HOUR_MS)} h` : `${Math.round(ms / DAY_MS)} ${i18n('ui.label.day_unit')}`;
        return i18n('ui.label.source_statistics') + ( ms ? ' ' + _p : '' );
    }

    // An element's time in its tooltip: a value's own (xLabel); the time a column of values, a bar, a timeline's or
    // arrowline's state covers — from when it began, before the window too, its duration after it with
    // tooltip.showDuration (config: its graph's options) —; '< ' before a time: earlier, Home Assistant doesn't say when (undated:
    // BRANCH.md, Workarounds). With its date (dated), else its time of day alone — a span over
    // several days keeps its dates; its end's date only when it's another day
    _tooltipTime(p, xLabel, config, dated = true)
    {
        const _state = Array.isArray(p);
        if( _state ) p = { ...p[4], columnFrom: p[4]?.since ?? msOf(p[0]), columnTo: msOf(p[1]) };
        if( !hasTime(p) ) return xLabel;
        const _fmt = this.dateTimeStyle(config), _hour = this.i18n.styleTimeTooltip, _before = p.undated ? '< ' : '';
        if( p.columnFrom == null ) return _before + ( dated ? xLabel : moment(p.x).format(_hour) );
        const _from = moment(p.columnFrom), _to = moment(p.columnTo), _sameDay = _from.isSame(_to, 'day');
        const _duration = _state && config.tooltipShowDuration ? ` (${this._durationText(p.columnTo - p.columnFrom)})` : '';
        return `${_before}${_from.format(dated || !_sameDay ? _fmt : _hour)} – ${_to.format(_sameDay ? _hour : _fmt)}${_duration}`;
    }

    // A duration as a tooltip shows it: its days (1 day, 2 days…), then hh:mm:ss
    _durationText(ms)
    {
        const _days = Math.floor(ms / DAY_MS);
        const _rest = moment.utc(ms - _days * DAY_MS).format('HH:mm:ss');
        return _days ? `${_days > 1 ? i18n('ui.ranges.n_days', _days) : i18n('ui.ranges.day')}, ${_rest}` : _rest;
    }

    // How many points graph g draws, all its datasets together (the performance test)
    pointsShown(g)
    {
        return g.chart.data.datasets.reduce((a, d) => a + ( d.data?.length ?? 0 ), 0);
    }

    // Each curve's Y axis (line and bar graphs): its own side (yAxis: left, right — its entry's,
    // the menu's —, else its graph's, entityOptions', the card's: see resolveYAxis), else the
    // one decided by yAxisSides from what the curves usually take (_decideYAxes) — the sides decided
    // kept for the session (_yAxisSides, by curve), the side it was on until then
    _assignYAxes(datasets, entities)
    {
        const _sides = yAxisSides(datasets.map((d, i) => ({ ...this.axisCurveOf(entities[i]), ...this._yAxisChoice(entities[i]) })));
        datasets.forEach((d, i) => { d.yAxisID = _sides[i] === 'right' ? RIGHT_Y_AXIS : LEFT_Y_AXIS; });
    }

    // Curve e's Y axis (resolveYAxis), for yAxisSides → { own: a side of its own (left, right), mode:
    // an automatic one's (Y_AXIS_AUTO), side: the one decided for it until now }
    _yAxisChoice(e)
    {
        const s = this.resolveYAxis(e);
        return { own: Y_AXIS_SIDES.includes(s) ? s : undefined, mode: Y_AXIS_AUTO.includes(s) ? s : undefined, side: this._yAxisSides?.get(keyOf(e)) };
    }

    // The side of the Y axis curve e of graph g is drawn on: 'left' or 'right'
    yAxisSideOf(g, e)
    {
        return this._datasetOf(g, e)?.yAxisID === RIGHT_Y_AXIS ? 'right' : 'left';
    }

    // The Y axes of the graphs not decided yet for the window set, decided (_decideYAxes) — those
    // off the screen left to draw: as they're drawn
    decideYAxes()
    {
        for( const g of this.graphs ) if( isCurveType(g.type) && !this._staleGraphs?.has(g) ) this._decideYAxes(g);
    }

    // Graph g's Y axes decided again (yAxisSides, its sides — a curve moved to the second axis by
    // what it would gain there, measured on the graduations: _axisGain; the groups of units by
    // what their curves usually take: _usualRange —; the multiple an axis is written in:
    // _writeAxisUnits) — set by the user: only once a window the user sets
    // (windowSets) is shown, its values loaded, no drag under way: never while the window
    // follows the present, nor during a gesture, nor while its Y axes are locked —, kept for the
    // session (_yAxisSides), the graph given them when they changed (restyleGraphs: in place, or
    // built again for a side added or gone) → whether it is
    _decideYAxes(g)
    {
        if( g.axesWindow === this.windowSets() || this.state.loading || this.state.drag ) return false;
        const _sets = g.chart.data.datasets;
        if( !_sets.every(ds => Array.isArray(ds.data)) ) return false;
        g.axesWindow = this.windowSets();
        // (its Y axes locked — the padlock —: no side changed — set by the user: the
        // ranges locked are the user's)
        if( g.chart.hecYAxisLocked() ) return false;
        // (each curve's usual values: all the card knows of it, whatever the window — a value near
        // 0 in it splits no axis)
        const _ranges = g.entities.map(e => this._usualRange(e));
        const _sides = yAxisSides(g.entities.map((e, i) => ({ ...this.axisCurveOf(e), ...this._yAxisChoice(e),
                                                              lo: _ranges[i]?.lo, hi: _ranges[i]?.hi })),
                                  (i, main) => this._axisGain(g, i, main));
        this._yAxisSides ??= new Map();
        g.entities.forEach((e, i) => this._yAxisSides.set(keyOf(e), _sides[i]));
        const _changed = g.entities.some((e, i) => _sides[i] !== this.yAxisSideOf(g, e));
        if( _changed ) setTimeout(() => { if( this.graphs.includes(g) ) this.restyleGraphs([g]); });
        return _changed;
    }

    // The unit graph g's Y axes and its legend are written in, as _axisUnits says it now — the
    // displayed values only: the internal ones, the axes' graduations and their bounds never change
    // with it → whether it did
    _writeAxisUnits(g)
    {
        if( !isCurveType(g.type) ) return false;
        const _sets = g.chart.data.datasets;
        let _changed = false;
        for( const ax of g.chart.options.scales.yAxes ) {
            const _idx = indicesOf(_sets, onAxis(ax.id ?? LEFT_Y_AXIS));
            const a = this._axisUnits(_idx.map(i => g.entities[i]));
            if( _idx.every((i, k) => _sets[i].axisUnit === a.units[k]) ) continue;
            _changed = true;
            _idx.forEach((i, k) => { _sets[i].axisUnit = a.units[k]; this._writeLegend(_sets[i]); });
            ax.ticks.hecMultiple = a.multiple;
            ax.ticks.hecMinRange = this._minRange(this._axisSettings(g.graphConfig, ax.id === RIGHT_Y_AXIS).range, a.multiple);
            ax.scaleLabel.labelString = unitsLabel(a.units);
        }
        return _changed;
    }

    // Graph g just drawn: how far its axes are graduated kept for the curves sharing a multiple
    // there (_graduatedTo: by _multipleGroup, in their SI base, the furthest of the session), a
    // part of what their multiple is chosen from (_usualOf) — set by the user: 8 500 W on an axis
    // up to 10 000 is written in kW too —, then, when it's further than before, the graphs whose
    // multiple it changes, its linked ones too, written in it: never back for a smaller window.
    // Not during a gesture
    _noteGraduations(g)
    {
        if( !isCurveType(g.type) || this.state.drag ) return;
        const _to = this._graduatedTo ??= new Map(), _sets = g.chart.data.datasets;
        let _further = false;
        for( const id of [LEFT_Y_AXIS, RIGHT_Y_AXIS] ) {
            const _on = g.entities.filter((e, i) => onAxis(id)(_sets[i])), f = this._axisUnits(_on).toBase;
            if( !f ) continue;
            // (the curves of the largest one there: what it's graduated for)
            const e = _on.reduce((a, b) => this._usualOf([b]) > this._usualOf([a]) ? b : a);
            const k = groupKey(this._multipleGroup(e)), _top = g.chart.hecFurthestTick(id) * f;
            if( _top > ( _to.get(k) ?? 0 ) ) { _to.set(k, _top); _further = true; }
        }
        if( _further ) for( const x of this.linkedBlock(g) ) if( this._writeAxisUnits(x) ) this.redrawChart(x, 0);
    }

    // How many times higher curve i of graph g would be shown on the second Y axis than on the
    // one it would share with curve main (yAxisSides) — set by the user: measured on the
    // graduations the axes would take, the same mechanism as the scale's (_axisValues,
    // chooseYAxis, each axis' own settings — _axisSettings —, fresh: no bounds kept), its
    // height on each its amplitude in the window over the axis' span: 0 for a curve flat in the
    // window, or hidden — nothing shown higher
    _axisGain(g, i, main)
    {
        const chart = g.chart, config = g.graphConfig, _sets = chart.data.datasets.map(d => ({ circular: d.circularPeriod, stateMap: d.stateMap, hecAxisFactor: d.hecAxisFactor }));
        // (the part of the axis' height curve i takes, on an axis holding curves indices)
        const _share = (indices, right) => {
            const { log } = this._axisKind(indices.map(k => _sets[k]), g.type, config), _v = y => axisValue(y, log);
            const s = this._axisSettings(config, right), own = this._axisValues(chart, [i], { log }).view;
            const a = this._graduation(null, this._axisValues(chart, indices, { stacked: !!config.stacked, log, fixedLo: s.fixedLo, fixedHi: s.fixedHi }), s.steady, log);
            if( !own || !a ) return 0;
            const lo = s.fixedLo !== undefined ? _v(s.fixedLo) : a.min, hi = s.fixedHi !== undefined ? _v(s.fixedHi) : a.max;
            return ( own.hi - own.lo ) / Math.max(hi - lo, !log && typeof s.range === 'number' ? s.range : 0);
        };
        const L = _share([main, i], false), R = _share([i], true);
        return R > 0 && L > 0 ? R / L : 0;
    }

    // What curve e usually takes, as drawn on its axis, in its unit's SI
    // base (its scale kept): its least and most (card-history.js knownRange: all the card knows
    // of it) → { lo, hi }, none known: undefined
    _usualRange(e)
    {
        const r = this.internalRange(e.entity, x => this.internalValue(e, x)), f = this._siUnit(e)?.factor ?? 1;
        return r ? { lo: r.lo * f, hi: r.hi * f } : undefined;
    }

    // The largest value (absolute) the curves of an axis usually take — ranges: theirs
    // (_usualRange) —, none known: undefined
    usualMost(ranges)
    {
        const l = ranges.filter(Boolean);
        return l.length ? maxOf(l.flatMap(r => [Math.abs(r.lo), Math.abs(r.hi)])) : undefined;
    }

    // The unit of curve e's points: its values' (valueUnitOf) — none for places in its stateMap
    curveUnitOf(e)
    {
        return this.resolveOption(e, 'stateMap')?.length ? undefined : this.valueUnitOf(e);
    }

    // The SI unit of curve e's own, undefined without one
    _siUnit(e)
    {
        return siUnitOf(this.valueUnitOf(e));
    }

    // The unit curve e's siConversionFactor imposes its values be written in, everywhere, and how
    // many of its own unit (valueUnitOf) one of them is — undefined without one
    _imposedAs(e)
    {
        const f = e.siConversionFactor;
        return f === undefined || f === null ? undefined : { unit: imposedUnit(this.valueUnitOf(e), f), multiple: 1 / f };
    }

    // Curve e as a Y axis takes it (axisCompatible): the unit it's written in there, how many of its
    // own unit (valueUnitOf) one of them is, and whether it's imposed — its siConversionFactor's
    // multiple (however absurd — set by the user: ugly, but right); siHarmonizeMultiple none, its
    // own best multiple for what it usually takes (_usualOf); else its own unit, written as its
    // axis' (_axisUnits)
    axisCurveOf(e)
    {
        const u = this.curveUnitOf(e), _as = u === undefined ? undefined : this._imposedAs(e), si = siUnitOf(u);
        if( _as ) return { ..._as, imposed: true };
        if( si && !this.isMeter(e) && this.resolveOption(e, 'siHarmonizeMultiple') === 'none' ) {
            const a = axisUnit([u], this._usualOf([e]));
            return { unit: a.unit, multiple: a.factor / si.factor, imposed: true };
        }
        return { unit: u, multiple: 1, imposed: false };
    }

    // Is curve e a meter's (a total: its state class) — written in its unit, never a multiple of it
    isMeter(e)
    {
        return /^total/.test(this.getStateClass(e.entity) ?? '');
    }

    // The largest number (absolute) the curves sharing a multiple (entities: a _multipleGroup) are
    // usually shown with, in their SI base: the largest value they take (_usualRange; nothing
    // known yet: their values now), and the furthest graduation of their Y axes (_noteGraduations)
    _usualOf(entities)
    {
        const _values = this.usualMost(entities.map(e => this._usualRange(e)))
            ?? maxOf(entities.map(e => Math.abs(numberOf(this.valueNow(e)) || 0) * ( this._siUnit(e)?.factor ?? 1 )));
        return Math.max(_values, this._graduatedTo?.get(groupKey(entities)) ?? 0);
    }

    // The Y axis curves (entities) are on: its unit — its first curve's (valueUnitOf) —, the one
    // it's graduated in, and its bounds' (ymin, ymax…: the YAML's, the lock's); and the multiple of
    // it it's written in (its labels, its title, the legend: one source) — set by the user: the
    // displayed values' only, the internal ones never change with it; never two multiples of one SI
    // unit on it → { factors: from each curve's unit to the axis' (W and kW: placed there, their
    // values as they are), units: the one each curve is written in, multiple: how many of the axis'
    // unit one of them is, toBase: from the axis' unit to its SI base, 0 for another unit, or
    // several }. The multiple:
    // - one imposed (axisCurveOf), else a meter's unit (isMeter);
    // - else the one written for a person from what they're usually shown with — the curves sharing
    //   it in its graph and its linked graphs (_multipleGroup; _usualOf, axisUnit);
    // - several units on the axis (°C and W: a label is a number of each): each as it is
    _axisUnits(entities)
    {
        const _in = entities.map(e => this.curveUnitOf(e)), _si = _in.map(siUnitOf), _quantity = _in.map((u, i) => _si[i]?.base ?? u);
        const _first = i => _quantity.indexOf(_quantity[i]);
        const factors = _in.map((u, i) => _si[i] ? _si[i].factor / _si[_first(i)].factor : 1);
        if( !_in.length || _quantity.some(q => q !== _quantity[0]) ) return { factors, units: _in.map((u, i) => _in[_first(i)]), multiple: 1, toBase: 0 };
        const _c = entities.map(e => this.axisCurveOf(e)), toBase = _si[0]?.factor ?? 0;
        const _as = (unit, multiple) => ({ factors, units: _in.map(() => unit), multiple, toBase });
        const k = _c.findIndex(c => c.imposed), g = entities.findIndex(e => this.isMeter(e));
        if( k >= 0 ) return _as(_c[k].unit, _c[k].multiple * factors[k]);
        if( g >= 0 || !toBase ) return _as(_in[Math.max(g, 0)], factors[Math.max(g, 0)]);
        const a = axisUnit(_in, this._usualOf(this._multipleGroup(entities[0])));
        return _as(a.unit, a.factor / toBase);
    }

    // The curves sharing curve e's SI multiple, e with them: those of its SI base in its graph and
    // its linked graphs (linkedBlock) — neither imposed (axisCurveOf) nor keeping their unit
    // (isMeter) —; e imposed, or keeping its own: alone
    _multipleGroup(e)
    {
        const b = this._siUnit(e)?.base, _shares = x => this._siUnit(x)?.base === b && !this.isMeter(x) && !this.axisCurveOf(x).imposed;
        const g = this.graphOf(e);
        return g && b && _shares(e) ? this.linkedBlock(g).flatMap(x => x.entities).filter(_shares) : [e];
    }

    // Graph gid of type with its curves (entities) and options (config), on its canvas, added
    // to the card's — its chart built at the end of the operation adding it, once it knows all
    // its curves (buildingGraphs, buildChart) → the graph
    addGraphToCanvas(gid, type, entities, config, isStatic, h)
    {
        const canvas = this.byId(`graph${gid}`);
        const g = { "id": gid, "type": type, "canvas": canvas, "graphHeight": h, "chart": null, "entities": entities, "interval": config._graphInterval, "isStatic": isStatic, "groupId": config.groupId ?? null, "graphId": config.graphId,
                    "graphConfig": config };
        this.graphs.push(g);
        return g;
    }

    // What entity e's values are written by, wherever they are (card-values.js valueText): its unit
    // (valueUnitOf), from a state of Home Assistant's to its internal value, its state now as one, its
    // siConversionFactor's unit and multiple, whether it's a total — a meter —, its rounding, what
    // names a state, how it's written — in a block, in the tooltip — and its colors
    valueOptionsOf(e)
    {
        return { unit: this.valueUnitOf(e), toInternal: raw => this.internalValue(e, raw), valueNow: () => this.valueNow(e), imposedAs: this._imposedAs(e),
                 total: this.isMeter(e), rounding: this.resolveOption(e, 'rounding'), domain: domainOf(e.entity), device_class: this.getDeviceClass(e.entity), entity_id: e.entity, ...this._stateOptionsOf(e) };
    }

    // How entity e's states are shown: their text in a timeline's blocks, in the tooltip (its own, else
    // the blocks'), the YAML's colors, the seed of those made from their names
    _stateOptionsOf(e)
    {
        return { stateTextMode: this.resolveOption(e, 'stateTextMode'),
                 tooltipStateTextMode: this.resolveOption(e, this.firstSet(e, 'tooltipStateTextMode', 'stateTextMode')),
                 stateColors: Object.fromEntries(Object.entries(this.resolveOption(e, 'stateColors')).map(([k, c]) => [k, parseColor(c)])),
                 stateColorSeed: this.resolveOption(e, 'stateColorSeed') };
    }

    // Graph g's curves as its chart draws them (_chartConfig): each one's look and values'
    // options from its entity, on its Y axis, converted to that axis' SI unit
    _graphDatasets(g)
    {
        const { type, entities, interval } = g;

        let datasets = [];
        for( let d of entities ) {
            const _kind = this.entityKind({ type, interval }, d), _fill = this.entityFill(d, _kind);
            datasets.push({
                "kind": _kind,
                "name": d.name ?? this.nameOf(d.entity, d),
                "bColor": this.shownColor(d, _kind),
                "fillColor": this.fillAsColor(_fill),
                // (a timeline's blocks: their fill — each block's when it's read indirectly, see
                // _timelineFills)
                "blockFill": d.type === 'timeline' ? this.blockFillOf(this.fillRead(d) ? undefined : d.fill) : undefined,
                // (its steps, when it varies: _applyPointColors)
                "fillFade": d.fill === 'fade' && _fill !== undefined,
                "dashMode": d.dashMode,
                "mode": this.lineModeOf(d),
                "interpolation": this.resolveOption(d, 'interpolation'),
                "width": this.resolveOption(d, 'lineWidth'),
                "showPoints": this.resolveOption(d, 'showPoints'),
                "sizePoints": this.pointsDiameterOf(d, this.resolveOption(d, 'lineWidth')),
                "showMinMax": d.showMinMax,
                "tooltip": this.tooltipBehaviorOf(d),
                // (its turn, in its unit — a circular entity's, else null)
                "circular": _kind === 'timeline' ? null : this.circularPeriodOf(d),
                // (an arrowline's values are angles: a full turn is the entity's circular
                // period, else the default one)
                "arrowPeriod": ( _kind === 'arrowline' ) ? ( this.circularPeriodOf(d) ?? OPTION_DEFAULTS.arrowlinePeriod ) : undefined,
                ...this.valueOptionsOf(d),
                ...( _kind === 'line' ? { "unit": this.curveUnitOf(d) } : {} ),
                // (mini-graph-card's state_map: each state drawn at its place in the list, its
                // label shown — see valueFunctionOf)
                "stateMap": ( _kind === 'line' ) ? this.resolveOption(d, 'stateMap') : undefined,
                // (show_line: false — its points only)
                "showLine": this.resolveOption(d, 'showLine'),
                // (show_graph: false — not drawn)
                "notDrawn": !this.resolveOption(d, 'showGraph'),
                // (legendVisible: false — no label in the legend; nor when not drawn)
                "legendHidden": !this.resolveOption(d, 'legendVisible') || !this.resolveOption(d, 'showGraph'),
                // (its value now after its name in the legend: see showsCurrentValue)
                "showCurrentValue": this.showsCurrentValue(d),
                "hidden": d.hidden,
            });
        }

        // The Y axes, each one's unit and the multiple it's written in
        if( isCurveType(type) ) {
            this._assignYAxes(datasets, entities);
            for( const id of [LEFT_Y_AXIS, RIGHT_Y_AXIS] ) {
                const _idx = indicesOf(datasets, onAxis(id)), a = this._axisUnits(_idx.map(i => entities[i]));
                _idx.forEach((i, k) => Object.assign(datasets[i], { axisUnit: a.units[k], hecAxisFactor: a.factors[k], axisMultiple: a.multiple }));
            }
        }

        return datasets;
    }

    // Graph g's chart built (see addGraphToCanvas), configured from its curves (_chartConfig);
    // whether it's on the screen known at once (_watchShown)
    buildChart(g)
    {
        const c = this._chartConfig(g, this._graphDatasets(g));
        g.chart = new Chart(g.canvas, { type: c.type, data: c.data, options: c.options });
        ( this._yAxesAuto ??= new WeakMap() ).set(g.chart, c.auto);
        this._watchShown(g);
    }

    // Graph g's chart given its curves as they are now (their look, their Y axes, their units),
    // in place — its datasets' options and the chart's, as building it gives them
    // (_chartConfig), its data, its Y axes' lock kept: what it shows worked out after (its
    // caller). The same chart only for the same structure — the same datasets, of the same
    // kinds, on the same Y axes —: false otherwise, the graph to be built again
    restyleGraph(g)
    {
        const ch = g.chart, c = this._chartConfig(g, this._graphDatasets(g));
        // (its scales by their ids — those Chart.js gives a scale without one, as when it builds
        // the chart (ensureScalesHaveIDs): the same scales, each given its new options)
        const _opts = Chart.helpers.configMerge(Chart.defaults.global, Chart.defaults[c.type], c.options);
        const _scales = o => [...( o.scales?.xAxes ?? [] ).map((a, k) => a.id || 'x-axis-' + k), ...( o.scales?.yAxes ?? [] ).map((a, k) => a.id || 'y-axis-' + k)].sort().join();
        const _was = ch.data.datasets, _now = c.data.datasets;
        if( c.type !== ch.config.type || _now.length !== _was.length || _scales(_opts) !== Object.keys(ch.scales ?? {}).sort().join()
            || _now.some((d, i) => d.type !== _was[i].type || d.yAxisID !== _was[i].yAxisID) ) return false;
        _now.forEach((d, i) => { const { data, ...look } = d; Object.assign(_was[i], look); });
        if( c.data.labels ) ch.data.labels = c.data.labels;
        ch.options = ch.config.options = _opts;
        ch.ensureScalesHaveIDs();
        this._yAxesAuto.set(ch, c.auto);
        this.restoreYAxisLock(g);
        return true;
    }

    // Whether graph g is on the screen — its plot area, the curves', at least in part in the
    // part of the page shown (see _watchShown); not told yet: on it
    graphShown(g)
    {
        return !this._offscreen?.has(g);
    }

    // The series of the graphs on the screen (graphShown), and their entities (an
    // attribute's, whose history is its entity's)
    shownSeries()
    {
        const s = new Set();
        for( const g of this.graphs ) if( this.graphShown(g) ) for( const e of g.entities ) { s.add(e.entity); s.add(seriesOf(e.entity).entity); }
        return s;
    }

    // Graph g watched (IntersectionObserver, its canvas — told again each fiftieth of it that
    // comes or goes): on the screen when its plot area (Chart.js hecPlotRect) is, at least in
    // part, in what the page shows of its canvas (_plotShown); one that isn't, drawn after those
    // that are — marked to be drawn (_staleGraphs), one at a time when the page is free
    // (card-history.js _drawStaleSoon) —, at once if it comes on the screen first. Known at once,
    // its chart just built (the screen's rectangle: the observer's, the viewport) — never taken
    // for on the screen until the observer tells, a graph built again off it drawn at once for
    // nothing; the observer then tells what its ancestors hide of it
    _watchShown(g)
    {
        if( typeof IntersectionObserver === 'undefined' ) return;
        this._shownObserver ??= new IntersectionObserver(entries => {
            for( const en of entries ) {
                const x = this.graphs.find(y => y.canvas === en.target);
                if( !x ) continue;
                const _shown = en.isIntersecting && this._plotShown(x, en.boundingClientRect, en.intersectionRect);
                // (come on the screen or gone: the lines its legend no longer needs released)
                if( _shown !== this.graphShown(x) && x.chart.hecReleaseLegend() ) this.redrawChart(x, 0);
                if( !_shown ) { ( this._offscreen ??= new Set() ).add(x); continue; }
                this._offscreen?.delete(x);
                if( this._staleGraphs?.delete(x) ) this.generateGraphDataFromCache(REDRAW_CAUSES.shown, new Set(seriesOfGraphs([x])));
                if( this._valuesToRefresh?.has(x) ) this.refreshCurrentValues(x);
            }
        }, { threshold: SHOWN_THRESHOLDS });
        this._shownObserver.observe(g.canvas);
        const b = g.canvas.getBoundingClientRect();
        const r = { left: Math.max(b.left, 0), top: Math.max(b.top, 0), right: Math.min(b.right, window.innerWidth), bottom: Math.min(b.bottom, window.innerHeight) };
        if( !this._plotShown(g, b, r) ) ( this._offscreen ??= new Set() ).add(g);
    }

    // Graph g's plot area in what is shown of its canvas (b: its canvas' rectangle; r: the part of
    // it shown — both in the viewport's coordinates)
    _plotShown(g, b, r)
    {
        const p = g.chart.hecPlotRect();
        return r.right > r.left && r.bottom > r.top && r.bottom > b.top + p.top && r.top < b.top + p.bottom && r.right > b.left + p.left && r.left < b.left + p.right;
    }

    // No graph watched any more (see _watchShown): the card let go
    stopWatchingShown()
    {
        this._shownObserver?.disconnect();
        this._shownObserver = null;
    }

    // (stateColors, stateColorSeed: its curve's — _stateOptionsOf)
    getStateColor(domain, device_class, entity_id, value, { stateColors: _own, stateColorSeed } = this._stateOptionsOf({ entity: entity_id }))
    {
        // the YAML's (stateColors): the entity's, its device class', its domain's — the state's
        // first, else theirs for every state —, then the state's anywhere; then the defaults:
        // the device class', the domain's, the state's
        const _of = x => x + '.' + value;
        const _given = l => l.filter(Boolean);
        let c;
        for( const x of _given([entity_id, device_class, domain]) ) c ||= _own[_of(x)] || _own[x];
        c ||= _own[value];
        if( c ) return c;
        for( const x of _given([device_class, domain]) ) c ||= stateColors[_of(x)];
        // (a state without a color anywhere: the one its text gives — 'Jour rouge', 🔴 —, else one made
        // from its name, by its MD5 hash)
        c ||= stateColors[value] || colorIn(value) || entryOf(this.colorMap, stateColorSeed + ' ' + value, () => {
            const [a, b] = md5hx(value).map(x => x & 0x7FFFFFFF), _part = b % 255 / 255;
            return `hsl(${a * stateColorSeed % 359},${Math.ceil(45 + 30 * _part)}%,${Math.ceil(55 + 10 * _part)}%)`;
        });
        return this.ui.darkMode ? nightColor(c) : c;
    }

    getLocalizedState(state, domain, device_class, entity)
    {
        const s = entity + state;

        return entryOf(this.stateTexts, s, () => {
            const _text = path => this._hass.localize(`component.${domain}.${path}.${state}`);
            return ( device_class && _text(`entity_component.${device_class}.state`) ) || _text('entity_component._.state')
                || ( device_class && _text(`state.${device_class}`) ) || _text('state._') || state;
        });
    }
}
