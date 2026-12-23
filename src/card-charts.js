// One graph for Chart.js — the card's side of its contract (deps/Chart Custom.js.md): its
// chart made (options, axes, legend, tooltip), its datasets made from its entities (two Y
// axes, SI conversion) and changed (line mode, interpolation, points, hidden, the legend's
// value), its text and controls sized as the card's width says. Part of HistoryCardState
// (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { stateLabel, OPTION_DEFAULTS, DASH_MODES, minMaxBand, allPointsShown, configWarning, CURVE_FIELD_OF, Y_AXIS_SIDES, Y_AXIS_AUTO } from "./history-options.js";
import { siUnitOf, axisUnit, imposedUnit, yAxisSides, unitsLabel, localNumber, withUnit } from "./history-units.js";
import { fillValue } from "./history-default-colors.js";
import { optionSeriesOf } from "./card-datasets.js";
import { TICK_LABEL_GAP_PX } from "./card-timerange.js";
import { chooseYAxis, rangeIndex, axisValue } from "./card-yscale.js";
import { msOf, seriesOf } from "./history-series.js";
import { REDRAW_CAUSES } from "./card-perf.js";
import { appendAll, minOf, maxOf } from "./history-arrays.js";
import { keyOf } from "./history-entity-store.js";

// (a graph's canvas watched each fiftieth of it that comes on the screen or goes — see _watchShown)
const SHOWN_THRESHOLDS = Array.from({ length: 51 }, (_, k) => k / 50);
const Chart = window.HXLocal_Chart;
const moment = window.HXLocal_moment;

// The Y axes of a line or bar graph: on the left (Chart.js's own first Y axis), and on the
// right for a second group of units (see _assignYAxes)
const LEFT_Y_AXIS = 'y-axis-0';
export const RIGHT_Y_AXIS = 'y-axis-1';
// A card narrower than this (px) is narrow: its graphs' Y labels inside their plot (see
// _yLabelsInside), their text a little smaller (NARROW_FONT_PX)
export const NARROW_CARD_PX = 300;

// A card narrower than this (px) has little room: its curves' tooltip follows
// smallChartTooltip, else largeChartTooltip (see tooltipBehaviorOf)
const SMALL_CHART_PX = 600;
// A window narrower than this (px) is a small screen: its curves' tooltip follows
// smallScreenTooltip, else largeScreenTooltip — about a card SMALL_CHART_PX wide when it's
// the only one across the screen, Home Assistant's margins around it (an order of size, not
// every layout's exact width). The info panel is always small by its room, its screen's
// as any card's
const SMALL_SCREEN_PX = 640;
// Where a bar graph's interval selector is: this far from the graph's right edge (px)
// The graphs' text, in px: Chart.js's own (12), a timeline's states (13); on a narrow card,
// a little smaller; the Y labels drawn inside the plot at mini-graph-card's size, its
// labels' calc(.15em + 8.5px) of its 14 px — see _textSizes
const FONT_PX = 12, TIMELINE_FONT_PX = 13, NARROW_FONT_PX = 11, INSIDE_Y_LABEL_FONT_PX = 10.5;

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

    // Curve d's entity's value now, as the legend shows it after its name: '(400 W)' — with a
    // stateMap, its state's label; '' when it isn't a number. In its Y axis' unit when that's its
    // unit's multiple (axisUnit: siHarmonizeMultiple's, a siConversionFactor's — set by the user:
    // the values beside the labels homogeneous, their multiples never mixed), else written for a
    // person (humanText)
    _legendValue(d)
    {
        if( d.stateMap?.length ) { const _l = stateLabel(d.stateMap, this.stateOf(d.entity_id)?.state); return _l === undefined ? '' : '(' + _l + ')'; }
        const v = Number(this.stateOf(d.entity_id)?.state) * ( d.shownScale ?? 1 );
        if( isNaN(v) ) return '';
        const _own = siUnitOf(d.unit), _axis = siUnitOf(d.axisUnit);
        const h = _own && _axis && _own.base === _axis.base ? this.humanText(d, v * _own.factor / _axis.factor, d.axisUnit) : this.humanText(d, v);
        return '(' + withUnit(h.text, h.unit) + ')';
    }

    // Graph g's whole Chart.js configuration, from its curves (datasets: _graphDatasets) and
    // what the card says of it now — its data's datasets, its scales, its legend, its floating
    // icons (close button, move handle, chain, top control) — → { type, data, options, auto: its
    // Y axes' automatic sides }. The one way a chart is configured: built (buildChart) or
    // given its curves' new look in place (restyleGraph)
    _chartConfig(g, datasets)
    {
        const { type: graphtype, canvas, isStatic, graphConfig: config } = g, first = g.entities[0];
        // Any dataset drawn as a curve / as bars (a bar graph can hold both)
        const _hasCurves = ( graphtype == 'line' ) || ( graphtype == 'bar' && datasets.some(d => d.kind === 'line') );
        const _hasBars   = graphtype == 'bar' && datasets.some(d => d.kind === 'bar');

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
                hecTopControl: this._this.querySelector(`#bd-${g.id}`) ?? null,
                // (the chain icon, and what is shown above it — linkOptions)
                ...this.linkOptions(g),
                // Static (YAML) graphs have draggable legend/timeline labels too: their
                // curves can be split (double-click) and dropped onto another graph — see
                // curveMoveRefusal.
                cursorEnabled: true,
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
                legendClickEnabled: false,
                // ylock: the Y axis can't be moved nor zoomed by hand (the padlock still works)
                yAxisPanEnabled: !config?.ylock,
                zoomYEnabled: !config?.ylock,
                // (the Y axes locked or released, their locked ranges: kept — keepYAxisLock)
                yAxisLockChanged: ranges => this.keepYAxisLock(canvas, ranges),
                customEvent: (info) => this.onGesture(info),
                scales: {
                    xAxes: [this._chartTimeAxis(graphtype, config, _hasBars)],
                    yAxes: [_yAxis(LEFT_Y_AXIS), ...( datasets.some(d => d.yAxisID === RIGHT_Y_AXIS) ? [_yAxis(RIGHT_Y_AXIS)] : [] )],
                },
                topClipMargin : 4,
                bottomClipMargin: 4,
                hecControlsBackdrop: this._controlsBackdrop(),
                animation: {
                    duration: 0
                },
                tooltips: this._chartTooltips(graphtype),
                hover: {
                    // (mixed bar/line graph: see the hecMixed mode in deps/Chart.js)
                    mode: ( _hasCurves && _hasBars ) ? 'hecMixed' : 'nearest',
                    intersect: !_hasCurves,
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
                    dotOnHover: true,
                    // No delay (Chart.js's default is 400ms): handleEvent's move-threshold is
                    // what prevents flicker, a delay would only add latency. Also governs hover
                    // style updates (point/line highlighting), not just the tooltip.
                    animationDuration: 0
                },
                // (a timeline's or arrowline's rows moved down when they fill the graph: rowsTopRoom)
                ...( graphtype == 'timeline' || graphtype == 'arrowline' ? { layout: { padding: { top: this.rowsTopPadding(datasets.length) } } } : {} ),
                legend: {
                    // (its labels — legendVisible, each curve's: false, none; auto, the graph's or the
                    // card's: only for several labels in it)
                    display: ( graphtype == 'line' || graphtype == 'bar' ) &&
                             datasets.filter(d => !d.legendHidden).length > ( this.graphOption(config, 'legendVisible') === 'auto' ? 1 : 0 ),
                    // (over the plot, or in a column left of the Y labels — legendPosition)
                    hecPosition: this.graphOption(config, 'legendPosition'),
                    labels: {
                        fontColor: this.pconfig.graphLabelColor,
                        usePointStyle: ( graphtype == 'line' || graphtype == 'bar' ),
                        boxWidth: 0,
                        // (the room around each label: as little as keeps them apart — the
                        // curves keep the rest)
                        padding: 6,
                        fontSize: this.textSizes().text,
                        // (a label wider than the legend: shortened, its value kept)
                        hecShortNames: datasets => this.shortNameForms(datasets)
                    },
                },
                elements: {
                    textFunction: (text, datasets, index) =>
                        this.pconfig.stateTextMode == 'hide' ? '' : this._stateText(text, datasets[index], this.pconfig.stateTextMode),
                    colorFunction: (text, data, datasets, index) => {
                        // * check device_class.state first (if it exists)
                        // * if not found, then check domain.state
                        // * if not found, check global state
                        return this.getStateColor(datasets[index].domain, datasets[index].device_class, datasets[index].entity_id, data[2]);
                    },
                    showText: true,
                    font: this.textSizes().timeline,
                    textPadding: 4
                },
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    // The cursor line and the tooltips across graphs: the graph's own, from
                    // its first entity (see cursorLineOf)
                    hecCursorLine: this.cursorLineOf(graphtype, first)
                }
            }

        };
    }

    // Graph g drawn again (Chart.js' update, duration: its own), its Y axes' automatic sides
    // given first — the values they hold, ticks.dataMin / dataMax (_autoYAxis), worked out from
    // what it shows: every drawing the card asks goes through here
    redrawChart(g, duration)
    {
        // (its curves' Y axes decided from the values in a window the user set: given them
        // when they changed — restyleGraphs)
        if( ( g.type === 'line' || g.type === 'bar' ) && this._decideYAxes(g) ) return;
        // (its legend's values written again once the cache changed: their prefix from what the
        // curves usually take — card-values.js humanText, card-history.js knownRange)
        if( g.legendCache !== this.cacheVersion() ) {
            g.legendCache = this.cacheVersion();
            for( const d of g.chart.data.datasets ) if( 'label' in d ) Object.assign(d, this._legendParts(d));
        }
        const _auto = this._yAxesAuto?.get(g.chart);
        if( _auto ) for( const ax of g.chart.options.scales?.yAxes ?? [] ) { const a = _auto.get(ax.id); if( a ) this._autoYAxis(g.chart, ax, a); }
        g.chart.update(duration);
    }

    // The datasets of a chart: a line or bar graph's curves and bars (each drawn on its Y
    // axis, stacked per axis), a timeline's or arrowline's rows
    _chartData(graphtype, datasets, config)
    {
        if( graphtype == 'line' || graphtype == 'bar' )
            return { datasets: datasets.map(d => this._curveDataset(d, graphtype, config)) };

        return {
            labels: datasets.map(d => this.pconfig.labelsVisible ? d.name : ''),
            datasets: datasets.map(d => ({
                domain: d.domain,
                device_class: d.device_class,
                entity_id: d.entity_id,
                unit: d.unit,
                asGiven: d.asGiven,
                total: d.total,
                rounding: d.rounding,
                name: d.name,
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
    _pointRadii(own, graph, width, size)
    {
        const _v = own !== undefined ? own : graph;
        const _d = +size > 0 ? +size : this.dotDiameterOf(width);
        if( _v === false ) return { pointRadius: 0, pointHoverRadius: 0, hecDotDiameter: _d };
        return { pointRadius: allPointsShown(_v) ? _d / 2 : 0, pointHoverRadius: _d / 2 + 1, hecDotDiameter: _d };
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

    // Entity idx of graph g shown or hidden, the other way round (its dataset's hidden);
    // → whether it's hidden now
    toggleDatasetHidden(g, idx)
    {
        const _ds = g.chart.data.datasets[idx];
        _ds.hidden = !_ds.hidden;
        this.redrawChart(g);
        return _ds.hidden;
    }

    // Graph g's values now brought up to date after its entities `indices` changed: their
    // legend labels' ('(400 W)') and the values over the graph (showValues) — the graph
    // redrawn as it is, its curves not worked out again (the refresh does, paced:
    // scheduleAutoRefresh)
    refreshCurrentValues(g, indices)
    {
        for( const i of indices ) {
            const d = g.chart.data.datasets[i];
            if( d ) Object.assign(d, this._legendParts(d));
        }
        this.redrawChart(g);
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
                if( 'label' in d ) Object.assign(d, this._legendParts(d));
                if( c.data.labels && j < c.data.labels.length && this.pconfig.labelsVisible ) c.data.labels[j] = n;
                _changed = true;
            });
            if( !_changed ) continue;
            this.redrawChart(g);
            this.updateGraphHeader(g);
        }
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
            const _ds = g.chart.data.datasets[i];
            if( _ds ) Object.assign(_ds, this._lineModeStyle(lineMode));
            if( g.entities[i] ) g.entities[i].lineMode = lineMode;
        }
        this.redrawChart(g);
    }

    // Entities of graph g drawn with the interpolation algorithm algo
    setCurvesInterpolation(g, entities, algo)
    {
        for( const e of entities ) {
            const _ds = g.chart.data.datasets[g.entities.indexOf(e)];
            if( _ds ) _ds.hecInterpolation = algo;
        }
        this.redrawChart(g);
    }

    // The samples' dots of entities (curves) of graph g shown (show) or hidden
    showCurvePoints(g, entities, show)
    {
        for( const e of entities ) {
            const _ds = g.chart.data.datasets[g.entities.indexOf(e)];
            if( _ds ) Object.assign(_ds, this._pointRadii(show, undefined, _ds.borderWidth, this.pointsDiameterOf(e, _ds.borderWidth)));
        }
        this.redrawChart(g);
    }

    _curveDataset(d, graphtype, config)
    {
        // (without its line: its points, unless they're asked for otherwise)
        const _points = !d.showLine && d.pointsMode === 'hover' ? true : d.showPoints;
        const { pointRadius: _pointRadius, pointHoverRadius: _pointHoverRadius, hecDotDiameter: _dot } = this._pointRadii(_points, config?.showPoints, d.width, d.sizePoints);
        return {
            // A curve in a bar graph (mixed bar/line): drawn as a line, never stacked
            type: ( graphtype == 'bar' && d.kind === 'line' ) ? 'line' : undefined,
            hecNoStack: graphtype == 'bar' && d.kind === 'line',
            circularPeriod: d.circular,
            hecTooltip: d.tooltip,
            borderColor: d.bColor,
            backgroundColor: d.fillColor,
            // (fill: fade — its own color fading out downwards, see deps/chart-hec.js)
            hecFillFade: d.fillFade && d.kind === 'line',
            borderWidth: d.width,
            // (dashMode: a style's name, or its dashes and gaps)
            borderDash: Array.isArray(d.dashMode) ? d.dashMode : DASH_MODES[d.dashMode],
            pointRadius: _pointRadius,
            pointStyle: 'circle',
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
            name: d.name,
            cubicInterpolationMode: 'monotone',
            // (the curve interpolation algorithm, curves and smart modes — see deps/chart-hec.js)
            hecInterpolation: d.interpolation,
            ...this._lineModeStyle(d.mode),
            domain: d.domain,
            entity_id: d.entity_id,
            unit: d.unit,
            asGiven: d.asGiven,
            total: d.total,
            rounding: d.rounding,
            shownScale: d.shownScale,
            textFactor: d.shownScale / d.drawScale,
            // (not drawn — showGraph: false —: hidden, out of the legend, its value kept over
            // the graph: see showValues)
            hidden: d.hidden || d.notDrawn,
            notDrawn: d.notDrawn,
            legendHidden: d.legendHidden,
            showMinMax: !!minMaxBand(d.showMinMax),
            siConversionFactor: d.siConversionFactor,
            // (the unit its Y axis shows: see _applySIConversion)
            axisUnit: d.axisUnit,
            borderJoinStyle: 'round',
            borderCapStyle: 'round',
            data: { }
        };
    }

    // The time axis of a chart (graphtype, its graph's options config; _hasBars: bars to
    // show)
    _chartTimeAxis(graphtype, config, _hasBars)
    {
        return {
            type: ( graphtype == 'line' || graphtype == 'bar' ) ? 'time' : ( graphtype == 'arrowline' ) ? 'arrowline' : 'timeline',
            // (half a bar of margin at both ends only when there are bars to show)
            offset: ( graphtype == 'bar' ) ? _hasBars : undefined,
            // (barSpacing — mini-graph-card's bar_spacing: the room between two
            // bars, in px; Chart.js hecBarSpacing)
            ...( graphtype == 'bar' && config?.barSpacing !== undefined ? { hecBarSpacing: config.barSpacing } : {} ),
            time: {
                // (the time window from the start: without it, the axis would
                // span the data first, ticked every few minutes — thousands of
                // labels over each other until the window is set)
                min: this.startTime,
                max: this.endTime,
                unit: this.activeRange.tickStepUnit,
                stepSize: this.activeRange.tickStepSize,
                // (the step Chart.js drew it with: the one asked, else a longer one its labels
                // fit with — see timeTickStep)
                hecTicksApplied: ({ unit, stepSize }) => { this._timeTickApplied = { unit, stepSize }; },
                displayFormats: { 'minute': this.i18n.styleTimeTicks, 'hour': this.i18n.styleTimeTicks, 'day': this.i18n.styleDateTicks, 'month': 'MMM' },
                tooltipFormat: this.i18n.styleDateTimeTooltip,
            },
            ticks: {
                // (hidden: out of the layout — the plot taking their room, below and on its
                // sides —, never only painted transparent)
                display: !!config.showTimeLabels,
                fontColor: this.pconfig.graphLabelColor,
                fontSize: this.textSizes().text,
                major: {
                    enabled: true,
                    unit: 'day',
                    fontStyle: 'bold',
                    unitStepSize: 1,
                    displayFormats: { 'day': this.i18n.styleDateTicks },
                },
                maxRotation: 0,
                // (the year of the window's left end, in the margin left of the
                // plot where there's room — Chart.js hecLeftLabel)
                ...( config.showTimeLabels ? { hecLeftLabel: t => moment(t).format('YYYY') } : {} ),
                // (labels that don't fit side by side — a narrow plot — skipped,
                // never drawn over each other)
                autoSkip: true,
                autoSkipPadding: TICK_LABEL_GAP_PX
            },
            gridLines: {
                color: config.showGrid ? this.pconfig.graphGridColor : 'rgba(0,0,0,0)',
                drawTicks: !!config.showTimeLabels
            },
            stacked: config?.stacked
        };
    }

    // A Y axis' automatic sides (freeLo, freeHi; ax: its options, of chart — id): what is
    // shown first, a steady scale second, as steady says (yScaleSteadiness, in %) — see
    // card-yscale.js —, from the points of its curves and bars shown (their band, the sums
    // when stacked; on a logarithmic axis, in decades) and the values around them, a fixed
    // side's bound reached too (fixedLo, fixedHi). The values they hold only — never
    // rounded, its ticks are Chart.js' —: its parameters ticks.dataMin, ticks.dataMax (its soft
    // bounds, its smallest range, its margins: Chart.js', Chart Custom.js.md §1). The values
    // chosen are kept for the chart: the next update starts from them; while a gesture moves
    // the time window (state.drag), they narrow a step at a time
    _autoYAxis(chart, ax, { id, freeLo, freeHi, fixedLo, fixedHi, steady, log })
    {
        const _indices = chart.data.datasets.map((ds, i) => ( ds.yAxisID ?? LEFT_Y_AXIS ) === id ? i : -1).filter(i => i >= 0);
        const rangeOf = this._axisRangeOf(chart, _indices, { stacked: !!ax.stacked, log, fixedLo: freeLo ? undefined : fixedLo, fixedHi: freeHi ? undefined : fixedHi });
        // (the axes chosen, by graph — its curves, each with what changes its values drawn
        // (scale, valueFactor, SI conversion, process, stateMap) —, never its id, which a graph
        // built again changes: the same graph built again, the page loaded again, keeps them;
        // two graphs — of two cards of the same name — whose curves are drawn otherwise, each
        // its own —, kept on this device: see card-storage.js keptYAxes)
        this._yAxesKept ??= this.keptYAxes();
        const _g = this.graphs.find(g => g.chart === chart);
        const _key = _g ? _g.entities.map(e => [e.entity, this.drawScaleOf(e), this.siFactorOf(e), e.process ?? '', JSON.stringify(this.resolveOption(e, 'stateMap'))].join('~')).join() : '';
        const _kept = this._yAxesKept[_key] ?? {};
        const a = this._graduation(_kept[id], rangeOf, steady, log);
        if( !a ) return;
        // (written only when it changes, never while a gesture moves the window: its end writes it)
        if( a !== _kept[id] && _key ) {
            delete this._yAxesKept[_key];
            this._yAxesKept[_key] = { ..._kept, [id]: a };
            this._yAxesChanged = true;
        }
        if( this._yAxesChanged && !this.state.drag ) { this._yAxesChanged = false; this.keepYAxes(this._yAxesKept); }
        const t = ax.ticks;
        t.dataMin = freeLo ? ( log ? Math.pow(10, a.min) : a.min ) : undefined;
        t.dataMax = freeHi ? ( log ? Math.pow(10, a.max) : a.max ) : undefined;
    }

    // The bounds an automatic Y axis takes for the window (chooseYAxis: the scale's mechanism) —
    // prev: the ones it was given last (null: fresh), rangeOf: what it looks at (_axisRangeOf),
    // steady: its yScaleSteadiness (in %), log: a logarithmic axis — → { min, max }, null for
    // nothing to show: the one way an axis' graduation is worked out (_autoYAxis, _axisGain)
    _graduation(prev, rangeOf, steady, log)
    {
        return chooseYAxis(prev, rangeOf, msOf(this.startTime), msOf(this.endTime),
                           { steady: ( steady ?? OPTION_DEFAULTS.yScaleSteadiness ) / 100, moving: !!this.state.drag, zero: !log });
    }

    // What an automatic Y axis holding the curves indices of a chart (shown ones only) looks at:
    // rangeOf(t0, t1) → { lo, hi } — from the points of its curves and bars shown (their band,
    // the sums when stacked; on a logarithmic axis, in decades), the values around them
    // (_yScaleNeighbours), a fixed side's bound reached too (fixedLo, fixedHi) — see _autoYAxis,
    // _axisGain
    _axisRangeOf(chart, indices, { stacked = false, log = false, fixedLo, fixedHi } = {})
    {
        const _v = y => axisValue(y, log);
        const _stacked = stacked;
        // (each curve's entries — stacked: one, the sums —, its values around added)
        const _points = new Map(), curves = new Map(), _ok = e => !isNaN(e.lo) && !isNaN(e.hi);
        chart.data.datasets.forEach((ds, i) => {
            if( !chart.isDatasetVisible(i) || !indices.includes(i) || !Array.isArray(ds.data) ) return;
            const entries = [];
            curves.set(i, entries);
            for( const p of ds.data ) {
                const x = typeof p?.x === 'number' ? p.x : +p?.x, y = Number(p?.y);
                if( p?.y === null || p?.y === undefined || isNaN(x) || isNaN(y) ) continue;
                if( _stacked ) {
                    // (stacked: the sums above and below 0 at each time)
                    const s = _points.get(x) ?? { pos: 0, neg: 0 };
                    if( y < 0 ) s.neg += y; else s.pos += y;
                    _points.set(x, s);
                    continue;
                }
                const lo = _v(Math.min(y, p.yMin ?? y)), hi = _v(Math.max(y, p.yMax ?? y));
                if( !isNaN(lo) && !isNaN(hi) ) entries.push({ x, lo, hi });
            }
            // (an angle: its points in the window only, with the nearest on each side — outside,
            // unwrapped from the window, they're in other turns than they'd be shown in)
            if( ds.circularPeriod ) {
                const t0 = msOf(this.startTime), t1 = msOf(this.endTime), _in = entries.filter(e => e.x >= t0 && e.x <= t1);
                const _before = entries.filter(e => e.x < t0).pop(), _after = entries.find(e => e.x > t1);
                const _kept = [...( _before ? [_before] : [] ), ..._in, ...( _after ? [_after] : [] )];
                entries.length = 0; appendAll(entries, _kept);
            }
        });
        if( _stacked ) { curves.clear(); curves.set(0, [..._points].map(([x, s]) => ({ x, lo: _v(s.neg), hi: _v(s.pos) }))); }
        // (and around them, the values the cache has of each curve — see _yScaleNeighbours)
        else for( const [j, a] of this._yScaleNeighbours(chart, indices, log) ) { const c = curves.get(j); if( c ) appendAll(c, a); }
        for( const a of curves.values() ) a.sort((p, q) => p.x - q.x);
        // (what the axis always reaches: a side fixed)
        const _keep = [fixedLo, fixedHi].map(k => k === undefined ? NaN : _v(k)).filter(k => !isNaN(k));
        const _index = rangeIndex([...curves.values()].map(a => a.filter(_ok)));
        return (t0, t1) => {
            const r = _index(t0, t1);
            return r && _keep.length ? { lo: Math.min(r.lo, minOf(_keep)), hi: Math.max(r.hi, maxOf(_keep)) } : r;
        };
    }

    // The values around the time window an automatic Y axis holding the curves indices of a
    // chart looks at (see _axisRangeOf), by curve (its index): entries { x, lo, hi } — each value
    // as the axis counts it (log: in decades): from the cache
    // over the time around the window (yScaleRange: the statistics asked for it, or anything
    // loaded there), of each of its curves shown — not an angle (unwrapped around the window),
    // not a fixed value —, outside the points drawn: its values as drawn (process, scale),
    // its statistics' min and max with its band (showMinMax). Read again only when the slots
    // or the cache change (cacheVersion)
    _yScaleNeighbours(chart, indices, log)
    {
        const v = y => axisValue(y, log);
        const g = this.graphs.find(g => g.chart === chart), R = this.yScaleRange();
        if( !g || !R ) return new Map();
        // (each curve of the axis, and the time its points drawn cover)
        const _curves = [];
        g.entities.forEach((e, j) => {
            const ds = chart.data.datasets[j];
            if( !ds || !Array.isArray(ds.data) || !chart.isDatasetVisible(j) || !indices.includes(j) ) return;
            if( this.entityKind(g, e) !== 'line' || this.circularPeriodOf(e) || this.resolveOption(e, 'fixedValue') ) return;
            const _x = p => typeof p?.x === 'number' ? p.x : +p?.x;
            const _first = ds.data.find(p => !isNaN(_x(p))), _last = ds.data.findLast(p => !isNaN(_x(p)));
            _curves.push({ e, j, x0: _first ? _x(_first) : Infinity, x1: _last ? _x(_last) : -Infinity });
        });
        const id = indices.join('-') + ( log ? 'log' : '' );
        const key = [...R, this.cacheVersion(), id, ..._curves.flatMap(c => [c.e.entity, c.x0, c.x1])].join();
        this._yNeighbours ??= new WeakMap();
        const _k = this._yNeighbours.get(chart)?.[id];
        if( _k?.key === key ) return _k.entries;
        const entries = new Map();
        for( const { e, j, x0, x1 } of _curves ) {
            const a = [];
            entries.set(j, a);
            const proc = this.processOf(e), scale = this.drawScaleOf(e) * this.siFactorOf(e);
            const _num = s => { const x = Number(this.process(s, proc)); return Number.isFinite(x) ? v(x * scale) : NaN; };
            for( const row of this.cachedHistory(e.entity, ...R) ) {
                const t = msOf(row.last_changed);
                if( t >= x0 && t <= x1 ) continue;
                let lo = _num(row.state), hi = lo;
                const _band = row.statistics ? this.bandWanted(e, true) : null;
                if( _band?.min ) lo = Math.min(lo, _num(row.statistics.min));
                if( _band?.max ) hi = Math.max(hi, _num(row.statistics.max));
                if( !isNaN(lo) && !isNaN(hi) ) a.push({ x: t, lo: Math.min(lo, hi), hi: Math.max(lo, hi) });
            }
        }
        if( !this._yNeighbours.has(chart) ) this._yNeighbours.set(chart, {});
        this._yNeighbours.get(chart)[id] = { key, entries };
        return entries;
    }

    // A Y axis' bounds as graph config sets them — the right axis' own (yminRight, ymaxRight,
    // yrangeRight, yScaleSteadinessRight), else the graph's: lo, hi (ymin, ymax: a number fixed,
    // { soft } a bound unless the values go past it), range (yrange: the smallest it shows),
    // steady (yScaleSteadiness, in %: what is shown first (0), a steady scale first (100) — see
    // _autoYAxis), fixedLo, fixedHi (the bounds fixed)
    _axisSettings(config, right)
    {
        const _own = k => right ? ( config?.[k + 'Right'] ?? config?.[k] ) : config?.[k];
        const lo = _own('ymin'), hi = _own('ymax');
        return { lo, hi, range: _own('yrange'), steady: _own('yScaleSteadiness'),
                 fixedLo: typeof lo === 'number' ? lo : undefined, fixedHi: typeof hi === 'number' ? hi : undefined };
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
        const _list = datasets.filter(d => ( d.yAxisID ?? LEFT_Y_AXIS ) === id);
        // Its units: its curves' (each group of compatible units converted to one SI unit: see
        // _applySIConversion), each once, separated by " / " (unitsLabel)
        const _unit = ( graphtype == 'line' || graphtype == 'bar' )
            ? unitsLabel(_list.map(d => d.axisUnit ?? d.unit))
            : undefined;
        // An axis of circular curves only, all of the same period: its labels show the real
        // values, in [0, period) (Chart.js ticks.period)
        const _p0 = _list[0]?.circular;
        const _period = ( _p0 && _list.every(d => d.circular === _p0 && ( d.siConversionFactor ?? 1 ) === 1) ) ? _p0 : undefined;
        const _right = id === RIGHT_Y_AXIS;
        // (the labels drawn inside the plot, which then takes the whole width: yLabels: inside,
        // or a narrow card — see _yLabelsInside; yLabelsMode, labelUnit: what fitToCardWidth reads)
        const _inside = this._yLabelsInside(config?.yLabels, graphtype);
        // Its bounds (_axisSettings)
        const { lo: _lo, hi: _hi, range: _range, steady: _steady, fixedLo: _fixedLo, fixedHi: _fixedHi } = this._axisSettings(config, _right);
        // (a state_map's curves only, all with the same one: its labels, at their places)
        const _map = _list.length && _list.every(d => d.stateMap?.length && JSON.stringify(d.stateMap) === JSON.stringify(_list[0].stateMap)) ? _list[0].stateMap : null;
        // (a logarithmic axis: curves only)
        const _log = config.logarithmic && graphtype == 'line' && !_period && !_map;
        // (its labels — labelsLeft / labelsRight, mini-graph-card's show.labels(_secondary):
        // false, none, the plot taking their room; hover, shown while the pointer is over the
        // graph — Chart.js ticks.hecShowOnHover; a timeline's or an arrowline's rows' names:
        // labelsVisible)
        const _shown = ( graphtype == 'line' || graphtype == 'bar' ) ? config?.[_right ? 'labelsRight' : 'labelsLeft'] : !!this.pconfig.labelsVisible;
        // (the values its automatic sides hold — those without a fixed bound —: ticks.dataMin,
        // ticks.dataMax, given before each drawing — a curve's or a bar's axis: redrawChart)
        if( ( _fixedLo === undefined || _fixedHi === undefined ) && ( graphtype == 'line' || graphtype == 'bar' ) && !_map )
            auto?.set(id, { id, freeLo: _fixedLo === undefined, freeHi: _fixedHi === undefined, fixedLo: _fixedLo, fixedHi: _fixedHi, steady: _steady, log: _log });
        return {
            id,
            ...( _log ? { type: 'logarithmic' } : {} ),
            position: _right ? 'right' : 'left',
            yLabelsMode: config?.yLabels,
            labelUnit: _unit,
            labelsShown: _shown,
            // (its labels' column: labelAreaWidth, none when they're inside or not shown)
            hecWidth: this._yAxisWidth(_inside, _shown),
            // Its parameters (Chart Custom.js.md §1): a fixed bound, ticks.min / max; a soft one,
            // ticks.min / max with the values (dataMin / dataMax) — Chart.js goes past it where
            // they do —; its smallest range (yrange); a step more where a value is near the end
            // (axisAddMarginMin / Max, curves only); its step (ystepSize)
            ticks: {
                fontColor: this.pconfig.graphLabelColor,
                min: _fixedLo ?? _lo?.soft,
                max: _fixedHi ?? _hi?.soft,
                hecMinRange: _range,
                hecMarginMin: !!( this.pconfig.axisAddMarginMin && curvesOnly ),
                hecMarginMax: !!( this.pconfig.axisAddMarginMax && curvesOnly ),
                stepSize: _map ? 1 : config?.ystepSize ?? undefined,
                // (the step Chart.js drew the axis with: ystepSize unless its labels overlap — a
                // state_map's 1 is its own)
                ...( _map ? {} : { hecTicksApplied: ({ step }) => this._stepApplied(config, step) } ),
                period: _period,
                ...( _right && !_map ? { hecGridOf: LEFT_Y_AXIS } : {} ),
                // (its numbers as the user writes them: 12 345,6 — history-units.js localNumber)
                hecFormat: (v, decimals) => localNumber(v, this.numberLocale(), decimals, true),
                // (a state_map's labels, at their places; nothing between them)
                ...( _map ? { callback: v => Number.isInteger(v) ? ( _map[v]?.label ?? '' ) : '' } : {} ),
                ...this._yLabelTicks(_inside),
                display: _shown !== false,
                hecShowOnHover: _shown === 'hover'
            },
            gridLines: {
                color: ( config.showGrid && ( graphtype == 'line' || graphtype == 'bar' || datasets.length > 1 ) ) ? this.pconfig.graphGridColor : 'rgba(0,0,0,0)',
                drawOnChartArea: !_right
            },
            scaleLabel: {
                display: !_inside && _shown !== false && _unit !== undefined && _unit !== '',
                labelString: _unit,
                fontColor: this.pconfig.graphLabelColor
            },
            barThickness: this.pconfig.timelineBarHeight - 4,
            stacked: config?.stacked
        };
    }

    // The step Chart.js drew a Y axis with (ticks.hecTicksApplied): not the graph's ystepSize —
    // its labels would overlap at the graph's height, Chart.js' own taken —, a warning, once
    // for the graph and that value
    _stepApplied(config, step)
    {
        const want = config?.ystepSize;
        if( !( want > 0 ) || Math.abs(step - want) <= want * 1e-9 ) return;
        this._stepWarned ??= new WeakMap();
        const _done = this._stepWarned.get(config) ?? new Set();
        if( _done.has(want) ) return;
        _done.add(want);
        this._stepWarned.set(config, _done);
        configWarning('ystepSize', want, `ignored on graph '${config.title ?? config.type ?? '?'}' — its labels would overlap (step applied: ${step})`);
    }

    // Whether a graph's Y labels are drawn inside its plot: yLabels: inside; auto, on a card
    // narrower than NARROW_CARD_PX — the plot keeps its width there —; outside, never. A
    // curve's or a bar's axis only (a timeline's labels are its rows' names)
    _yLabelsInside(yLabels, graphtype)
    {
        if( yLabels === 'inside' ) return true;
        if( yLabels === 'outside' || !( graphtype == 'line' || graphtype == 'bar' ) ) return false;
        return this.narrowCard();
    }

    // The card's width (px): what every choice made from it reads — narrow (NARROW_CARD_PX),
    // little room (SMALL_CHART_PX), the toolbar's forms, the time labels, a menu's room;
    // 0 before it's laid out
    cardWidth()
    {
        return this._this?.querySelector('#maincard')?.clientWidth || 0;
    }

    // Whether the card is narrower than NARROW_CARD_PX
    narrowCard()
    {
        return ( this.cardWidth() || Infinity ) < NARROW_CARD_PX;
    }

    // The options the curves' tooltip follows where the card is now: by its room — the info
    // panel, or a card narrower than SMALL_CHART_PX: smallChartTooltip, else largeChartTooltip
    // —, by the screen — a window narrower than SMALL_SCREEN_PX: smallScreenTooltip, else
    // largeScreenTooltip
    tooltipFields()
    {
        const _w = this.cardWidth() || Infinity;
        return { chart: this.infoPanel || _w < SMALL_CHART_PX ? 'smallChartTooltip' : 'largeChartTooltip',
                 screen: window.innerWidth < SMALL_SCREEN_PX ? 'smallScreenTooltip' : 'largeScreenTooltip' };
    }

    // How entity e's curve enters its graph's tooltip where the card is now (tooltipFields):
    // the behavior set for its room when there's one — the more precise —, else the one for the
    // screen (resolveTooltipOption): 'selected' — once a click on it selected it —,
    // 'nearest' — while it's the curve nearest the pointer —, 'mixed' — either —, 'all' — whenever a curve is that near (Chart.js hecTooltip)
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

    // The cursor line of a graph of type whose first entity is e — the graph's options, as its
    // alignment (resolveOption: the entity's, its graph's, entityOptions', the card's, the
    // default): cursor.mode — hide: none; auto: on this graph, while the pointer is over it;
    // all: with every graph in all, at the same time — the pointer over any of them whose type
    // cursor.types lists (all: every type), drawing it on all of them; tooltip.mode all, with
    // cursor.mode all: its tooltip opened at that time too, the pointer over another graph
    // (Chart.js hecCursorLine)
    cursorLineOf(type, e)
    {
        const _mode = this.resolveOption(e, 'cursorMode'), _types = this.resolveOption(e, 'cursorTypes');
        return { show: _mode !== 'hide' && ( _types.includes('all') || _types.includes(type) ), shared: _mode === 'all',
                 tooltips: _mode === 'all' && this.resolveOption(e, 'tooltipMode') === 'all', color: this.pconfig.cursorLineColor };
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

    // A Y axis' width, its labels' column (Chart.js hecWidth): labelAreaWidth — the graphs'
    // plots aligned —, none when its labels are inside the plot or not shown
    _yAxisWidth(inside, shown)
    {
        return inside || shown === false ? 0 : this.pconfig.labelAreaWidth;
    }

    // The Y labels' ticks options, inside the plot — just above their grid line, so that the
    // lowest one keeps clear of the time labels, each in a box (Chart.js ticks.hecBackdrop:
    // its color and opacity are Chart.js's) — or beside it
    _yLabelTicks(inside)
    {
        return { mirror: inside, padding: inside ? -6 : 0, labelOffset: inside ? -7 : 0, fontSize: this.textSizes().yLabels(inside),
                 hecBackdrop: inside };
    }

    // The controls at a graph's top left (the handle, the padlock, the chain icon) on a
    // narrow card: their boxes as opaque as the Y labels', over the legend or the rows
    // (Chart.js hecControlsBackdrop) — else false: half see-through, dimming what is under
    // them (a timeline's first row, the Y labels), beside the legend's first line when it
    // fits there. No room of their own over curves; over a timeline's or arrowline's rows
    // filling the graph, a minimal one, less than half their height — the rows moved down
    // (rowsTopRoom)
    _controlsBackdrop()
    {
        return this.narrowCard();
    }

    // Each graph's Y labels placed, its text sized, its controls laid out and its tooltip
    // sized as the card's width now says (_yLabelsInside, _textSizes, _controlsBackdrop,
    // tooltipSize) — when the card crosses NARROW_CARD_PX or SMALL_CHART_PX
    fitToCardWidth()
    {
        const _sizes = this.textSizes();
        for( const g of this.graphs ) {
            const o = g.chart.options;
            let _changed = false;
            // (values set on an options object where they differ)
            const _set = (obj, values) => {
                if( obj ) for( const [k, v] of Object.entries(values) )
                    if( JSON.stringify(obj[k]) !== JSON.stringify(v) ) { obj[k] = v; _changed = true; }
            };
            for( const ax of o.scales?.yAxes ?? [] ) {
                const _inside = this._yLabelsInside(ax.yLabelsMode, g.chart.config.type);
                _set(ax.ticks, this._yLabelTicks(_inside));
                _set(ax, { hecWidth: this._yAxisWidth(_inside, ax.labelsShown) });
                _set(ax.scaleLabel, { display: !_inside && ax.labelsShown !== false && ax.labelUnit !== undefined && ax.labelUnit !== '' });
            }
            for( const ax of o.scales?.xAxes ?? [] ) _set(ax.ticks, { fontSize: _sizes.text });
            _set(o, { hecControlsBackdrop: this._controlsBackdrop() });
            _set(o.tooltips, { hecFirstOnly: this.tooltipSize() === 'slim' });
            _set(o.legend?.labels, { fontSize: _sizes.text });
            _set(o.elements, { font: _sizes.timeline });
            if( _changed ) this.redrawChart(g, 0);
            // (the values over it laid out for that width too — see showValues)
            if( _changed && g.valueSamples ) this.showValues(g);
        }
    }

    // The size of the tooltips (tooltip.size): 'full', 'compact' or 'slim' — 'auto' as the
    // card's width now says: full with room (SMALL_CHART_PX), compact with little
    // (and in the info panel), slim on a narrow card (NARROW_CARD_PX)
    tooltipSize()
    {
        const s = this.pconfig.tooltipSize;
        if( s === 'full' || s === 'compact' || s === 'slim' ) return s;
        const _w = this.cardWidth() || Infinity;
        return _w < NARROW_CARD_PX ? 'slim' : this.infoPanel || _w < SMALL_CHART_PX ? 'compact' : 'full';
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
    // tooltip.showColorsLine
    _chartTooltips(graphtype)
    {
        const _point = (data, item) => data.datasets[item.datasetIndex]?.data[item.index];
        return {
            callbacks: {
                label: (item, data) => {
                    const _ds = data.datasets[item.datasetIndex], _value = this._tooltipValue(graphtype, _ds, item);
                    const _size = this.tooltipSize();
                    if( _size === 'slim' ) return `${this._tooltipTime(_point(data, item), item.xLabel, this._tooltipDated())}\u00a0\u00a0${_value}`;
                    const _name = !this.pconfig.tooltipShowLabel ? '' :
                                  _size === 'compact' ? this.shortNameForms(data.datasets)[item.datasetIndex]?.[3] ?? _ds.name : _ds.name;
                    return ( _name ? _name + ': ' : '' ) + _value;
                },
                title: (items, data) => {
                    const _size = this.tooltipSize();
                    if( !items.length || _size === 'slim' ) return '';
                    const p = _point(data, items[0]);
                    return _size === 'compact' ? this._tooltipTime(p, items[0].xLabel) : this._tooltipTitle(p, items[0].xLabel);
                }
            },
            hecFirstOnly: this.tooltipSize() === 'slim',
            yAlign: ( graphtype == 'line' || graphtype == 'bar' ) ? undefined : 'nocenter',
            caretPadding: 8,
            displayColors: this.pconfig.showTooltipColors[graphtype == 'timeline' ? 1 : 0]
        };
    }

    // Whether a slim tooltip's time shows its date: not when the window is a single day,
    // nor when the X axis shows each day (its ticks in minutes or hours: every midnight
    // ticked, its day labelled — see generate in deps/Chart.js)
    _tooltipDated()
    {
        const _oneDay = moment(this.startTime).isSame(moment(this.endTime).subtract(1, 'ms'), 'day');
        return !_oneDay && !['minute', 'hour'].includes(this.timeTickStep()[1]);
    }

    // The time axis' step Chart.js drew with let go: the one asked until it draws again
    // (timeTickStep — a range set, see setStepSize)
    timeTicksAsked()
    {
        this._timeTickApplied = undefined;
    }

    // An element's value in its tooltip: a curve's or a bar's in its unit (circular ones in
    // [0, period); a column of values: their min / mean / max — see _lineSamples), a
    // timeline's state (named as Home Assistant names it: tooltip.stateTextMode auto), an
    // arrowline's value in its unit — and its arrows' length's, when a series or thresholds
    // give it —, a column of values: their min / mean / max, as a curve's (see
    // card-datasets.js _arrowColumns)
    _tooltipValue(graphtype, ds, item)
    {
        const _unit = ' ' + ( ds.unit || '' );
        // (a column's min / mean / max — only when they differ as shown, rounded: else its mean)
        const _span = (min, mean, max, shown) => {
            const _m = shown(mean), _lo = shown(min), _hi = shown(max);
            return _lo === _m && _hi === _m ? _m : `${_lo} / ${_m} / ${_hi}`;
        };
        // (a curve's or a bar's values, written for a person in one unit: the curve's, see humanText)
        const _human = (vs, at, unit = ds.unit) => {
            const h = this.humanText(ds, vs.map(at), unit);
            const [_m, _lo = _m, _hi = _m] = h.texts;
            return withUnit(_lo === _m && _hi === _m ? _m : `${_lo} / ${_m} / ${_hi}`, h.unit);
        };
        if( graphtype == 'arrowline' ) {
            // (a circular entity: its values in [0, period))
            const r = ds.data[item.index], x = r[4], P = ds.circularPeriod;
            const _dir = _human([r[2], r[2] + x.lo, r[2] + x.hi], v => P ? Chart.hecCircular.wrap(v, P) : v);
            // (its arrows' length: in its unit, signed)
            if( ds.arrowLength?.unit === undefined || r[3] === undefined ) return _dir;
            return _dir + ' · ' + _human([r[3], x.lenMin, x.lenMax], v => v, ds.arrowLength.unit);
        }
        if( graphtype == 'timeline' ) return this._stateText(ds.data[item.index][2], ds, this.pconfig.tooltipStateTextMode);
        const _siFactor = ds.siConversionFactor ?? 1;
        // (from the value drawn back to the value shown: see shownScale)
        const _tf = ds.textFactor ?? 1;
        const _circQ = ds.circularPeriod;
        // (from the value drawn to the value shown — a circular curve's real value, in [0, period))
        const _real = y => { const v = y / _siFactor * _tf; return _circQ ? Chart.hecCircular.wrap(v, _circQ * Math.abs(_tf)) : v; };
        const _p = ds.data[item.index];
        if( ds.stateMap?.length ) {
            const _label = y => stateLabel(ds.stateMap, Math.round(y)) ?? '';
            return _p?.columnMin == null ? _label(item.yLabel) + _unit : _span(_p.columnMin, item.yLabel, _p.columnMax, _label) + _unit;
        }
        return _human(_p?.columnMin == null ? [item.yLabel] : [item.yLabel, _p.columnMin, _p.columnMax], _real);
    }

    // A timeline's state as it is shown (its segment, its tooltip): named as Home Assistant
    // names it with mode auto (getLocalizedState), else as it is; a number in its unit
    _stateText(state, ds, mode)
    {
        const _text = mode == 'auto' ? this.getLocalizedState(state, ds.domain, ds.device_class, ds.entity_id) : state;
        const _numeric = state !== null && state !== '' && isFinite(Number(state));
        return _numeric && ds.unit ? `${_text} ${ds.unit}` : _text;
    }

    // A tooltip's title: where its first element comes from — the history, or the statistics
    // and their period (5 min, 1 h, 1 d) — and its time (_tooltipTime)
    _tooltipTitle(p, xLabel)
    {
        const _time = this._tooltipTime(p, xLabel);
        // (a timeline's or arrowline's row, [start, end, state…]: from the history — an
        // arrowline's, unless its row says statistics are in it, see card-datasets.js _arrowColumns)
        if( Array.isArray(p) ) p = { x: p[0], statistics: p[4]?.statistics, statisticsPeriod: p[4]?.statisticsPeriod };
        if( !p || typeof p !== 'object' || ( p.x === undefined && p.columnFrom == null ) ) return _time;
        // (statistics: their period too — 5 min, 1 h, 1 d)
        const _ms = p.statisticsPeriod, _source = this.sourceLabel(p.statistics ? ( _ms > 0 ? _ms : 0 ) : null);
        return `${_source}${i18n('ui.label.source_separator')}${_time}`;
    }

    // Where values come from, as the tooltip says it: History, or Statistics and their period
    // (ms: 5 min, 1 h, 1 d — 0: none said) — the tooltip's, an export file's name's
    sourceLabel(periodMs)
    {
        if( periodMs === null || periodMs === undefined ) return i18n('ui.label.source_history');
        const ms = periodMs, _p = ms < 3600e3 ? `${Math.round(ms / 60e3)} min` : ms < 86400e3 ? `${Math.round(ms / 3600e3)} h` : `${Math.round(ms / 86400e3)} ${i18n('ui.label.day_unit')}`;
        return i18n('ui.label.source_statistics') + ( ms ? ' ' + _p : '' );
    }

    // An element's time in its tooltip: a value's own (xLabel); the time a column of values,
    // a bar, a timeline's or arrowline's state covers — a state's duration after it with
    // tooltip.showDuration. With its date (dated), else its time of day alone — a span over
    // several days keeps its dates; its end's date only when it's another day
    _tooltipTime(p, xLabel, dated = true)
    {
        const _state = Array.isArray(p);
        if( _state ) p = { columnFrom: moment(p[0]).valueOf(), columnTo: moment(p[1]).valueOf() };
        if( !p || typeof p !== 'object' || ( p.x === undefined && p.columnFrom == null ) ) return xLabel;
        const _fmt = this.i18n.styleDateTimeTooltip, _hour = this.i18n.styleTimeTooltip;
        if( p.columnFrom == null ) return dated ? xLabel : moment(p.x).format(_hour);
        const _from = moment(p.columnFrom), _to = moment(p.columnTo), _sameDay = _from.isSame(_to, 'day');
        const _duration = _state && this.pconfig.tooltipShowDuration ? ` (${this._durationText(p.columnTo - p.columnFrom)})` : '';
        return `${_from.format(dated || !_sameDay ? _fmt : _hour)} – ${_to.format(_sameDay ? _hour : _fmt)}${_duration}`;
    }

    // A duration as a tooltip shows it: its days (1 day, 2 days…), then hh:mm:ss
    _durationText(ms)
    {
        const _days = Math.floor(ms / 86400e3);
        const _rest = moment.utc(ms - _days * 86400e3).format('HH:mm:ss');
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
        const _decided = this._yAxisSides ??= new Map();
        const _sides = yAxisSides(datasets.map((d, i) => ({ ...this.axisCurveOf(entities[i]), own: this._ownYAxis(entities[i]), mode: this._yAxisMode(entities[i]), side: _decided.get(keyOf(entities[i])) })));
        datasets.forEach((d, i) => { d.yAxisID = _sides[i] === 'right' ? RIGHT_Y_AXIS : LEFT_Y_AXIS; });
    }

    // Curve e's own Y axis side (resolveYAxis: left, right) — automatic: undefined
    _ownYAxis(e)
    {
        const s = this.resolveYAxis(e);
        return Y_AXIS_SIDES.includes(s) ? s : undefined;
    }

    // Curve e's automatic Y axis mode (resolveYAxis: Y_AXIS_AUTO) — a side of its own: undefined
    _yAxisMode(e)
    {
        const s = this.resolveYAxis(e);
        return Y_AXIS_AUTO.includes(s) ? s : undefined;
    }

    // The side of the Y axis curve e of graph g is drawn on: 'left' or 'right'
    yAxisSideOf(g, e)
    {
        return g.chart.data.datasets[g.entities.indexOf(e)]?.yAxisID === RIGHT_Y_AXIS ? 'right' : 'left';
    }

    // Graph g's Y axes decided again (yAxisSides, its sides — a curve moved to the second axis by
    // what it would gain there, measured on the graduations: _axisGain; the groups of units by
    // what their curves usually take: _usualRange —; axisUnit, each axis' unit) — set by the user: only once a window the user sets
    // (windowSets) is shown, its values loaded, no drag under way: never while the window
    // follows the present, nor during a gesture, nor while its Y axes are locked —, kept for the session (_yAxisSides,
    // _axisPrefixes), the graph given them when they changed (restyleGraphs: in place, or built
    // again for a side added or gone) → whether it is
    _decideYAxes(g)
    {
        if( g.axesWindow === this.windowSets() || this.state.loading || this.state.drag ) return false;
        const _sets = g.chart.data.datasets;
        if( !_sets.every(ds => Array.isArray(ds.data)) ) return false;
        g.axesWindow = this.windowSets();
        // (its Y axes locked — the padlock —: nothing changed, neither a side nor a unit — set by
        // the user: the ranges locked are the user's, in the axes' units)
        if( g.chart.hecYAxisLocked() ) return false;
        // (each curve's usual values: all the card knows of it, whatever the window — a value near
        // 0 in it splits no axis)
        const _ranges = g.entities.map(e => this._usualRange(e));
        const _decided = this._yAxisSides ??= new Map();
        const _sides = yAxisSides(g.entities.map((e, i) => ({ ...this.axisCurveOf(e), own: this._ownYAxis(e), mode: this._yAxisMode(e), side: _decided.get(keyOf(e)),
                                                              lo: _ranges[i]?.lo, hi: _ranges[i]?.hi })),
                                  (i, main) => this._axisGain(g, i, main));
        g.entities.forEach((e, i) => _decided.set(keyOf(e), _sides[i]));
        // (changed: a curve's side, or the unit a curve is drawn in — _axisUnits, as the graph
        // restyled would)
        const _on = side => _sides.map((s, i) => s === side ? i : -1).filter(i => i >= 0);
        const _changed = g.entities.some((e, i) => _sides[i] !== this.yAxisSideOf(g, e))
            || ['left', 'right'].some(side => { const _idx = _on(side);
                return this._axisUnits(_idx.map(i => _sets[i]), _idx.map(i => g.entities[i])).some((u, k) => u.unit !== ( _sets[_idx[k]].axisUnit ?? _sets[_idx[k]].unit )); });
        if( _changed ) setTimeout(() => { if( this.graphs.includes(g) ) this.restyleGraphs([g]); });
        return !!_changed;
    }

    // How many times higher curve i of graph g would be shown on the second Y axis than on the
    // one it would share with curve main (yAxisSides) — set by the user: measured on the
    // graduations the axes would take, the same mechanism as the scale's (_axisRangeOf,
    // chooseYAxis, each axis' own settings — _axisSettings —, fresh: no bounds kept), its
    // height on each its amplitude in the window over the axis' span: 0 for a curve flat in the
    // window, or hidden — nothing shown higher
    _axisGain(g, i, main)
    {
        const chart = g.chart, config = g.graphConfig, log = !!config?.logarithmic && g.type === 'line';
        const t0 = msOf(this.startTime), t1 = msOf(this.endTime), _v = y => axisValue(y, log);
        const own = this._axisRangeOf(chart, [i], { log })(t0, t1);
        if( !own || !( own.hi - own.lo > 0 ) ) return 0;
        const _span = (indices, right) => {
            const s = this._axisSettings(config, right);
            const a = this._graduation(null, this._axisRangeOf(chart, indices, { stacked: !!config?.stacked, log, fixedLo: s.fixedLo, fixedHi: s.fixedHi }), s.steady, log);
            if( !a ) return NaN;
            const lo = s.fixedLo !== undefined ? _v(s.fixedLo) : a.min, hi = s.fixedHi !== undefined ? _v(s.fixedHi) : a.max;
            return Math.max(hi - lo, !log && typeof s.range === 'number' ? s.range : 0);
        };
        const L = _span([main, i], false), R = _span([i], true);
        return R > 0 && L > 0 ? L / R : 0;
    }

    // What curve d (a dataset; e: its entity) usually takes, as drawn on its axis, in its unit's SI
    // base (its scale kept): its least and most (card-history.js knownRange: all the card knows
    // of it) → { lo, hi }, none known: undefined
    _usualRange(e)
    {
        const r = this.knownRange(e.entity);
        if( !r ) return undefined;
        const f = ( siUnitOf(this.getUnitOfMeasure(e.entity, e.unit))?.factor ?? 1 ) * this.drawScaleOf(e);
        return { lo: Math.min(r.lo * f, r.hi * f), hi: Math.max(r.lo * f, r.hi * f) };
    }

    // The largest value (absolute) the curves of an axis usually take — ranges: theirs
    // (_usualRange) —, none known: undefined
    _axisUsual(ranges)
    {
        const l = ranges.filter(Boolean);
        return l.length ? maxOf(l.flatMap(r => [Math.abs(r.lo), Math.abs(r.hi)])) : undefined;
    }

    // The factor curve e's values are drawn with, into its Y axis' unit: its own (its YAML's
    // siConversionFactor — the YAML wins), else the one the card worked out for its axis
    // (_applySIConversion: never kept on the curve, never saved nor exported), else 1
    siFactorOf(e)
    {
        return e.siConversionFactor ?? this._siFactors?.get(e) ?? 1;
    }

    // Curve e as a Y axis takes it (axisCompatible): the unit its values are in — the one its
    // siConversionFactor imposes (imposedUnit: its own unit converted, however absurd — set by
    // the user: ugly, but right); else, siHarmonizeMultiple none, its own best multiple for
    // what it usually takes (_usualOf: an automatic siConversionFactor — set by the user); else
    // its own, harmonized on its axis (_axisUnits) — whether it's imposed, and the factor from
    // its own unit to the one imposed
    axisCurveOf(e)
    {
        const u = this.getUnitOfMeasure(e.entity, e.unit), f = e.siConversionFactor, si = siUnitOf(u);
        if( f !== undefined && f !== null ) return { unit: imposedUnit(u, f), factor: f, imposed: true };
        if( si && !this.keepsUnit(e) && this.resolveOption(e, 'siHarmonizeMultiple') === 'none' ) {
            const a = axisUnit([u], this._usualOf([e]));
            return { unit: a.unit, factor: si.factor / a.factor, imposed: true };
        }
        return { unit: u, imposed: false };
    }

    // Is curve e shown in the unit its options give (unitAsGiven), or a meter's (isMeter) —
    // never another multiple of it
    keepsUnit(e)
    {
        return this.unitAsGiven(e) || this.isMeter(e);
    }

    // Does curve e's unit come from its options (unit, a factor shown — scale)
    unitAsGiven(e)
    {
        return e.unit !== undefined || this.shownScaleOf(e) !== 1;
    }

    // Is curve e a meter's (a total: its state class)
    isMeter(e)
    {
        return /^total/.test(this.getStateClass(e.entity) ?? '');
    }

    // The largest value (absolute) curves (entities) usually take, in their SI base (_usualRange),
    // nothing known yet: their values now
    _usualOf(entities)
    {
        return this._axisUsual(entities.map(e => this._usualRange(e)))
            ?? maxOf(entities.map(e => Math.abs(parseFloat(this.stateOf(e.entity)?.state) || 0) * ( siUnitOf(this.getUnitOfMeasure(e.entity, e.unit))?.factor ?? 1 )));
    }

    // The unit each curve of one Y axis (list: their datasets; entities: theirs) is drawn in, and
    // the factor from its own unit to it → [{ unit, factor }] — set by the user: the axis
    // graduated in these units, its title showing them (one source, unitsLabel); never two
    // multiples of one SI unit on it:
    // - a curve whose unit is imposed (axisCurveOf: its siConversionFactor, its own best multiple
    //   — siHarmonizeMultiple none): that unit, that factor;
    // - each other curve of an SI unit: its base's unit on the axis — one imposed there; else the
    //   unit a curve's options give or a meter's (keepsUnit); else the one written for a person
    //   from what they usually take — the curves of that base harmonized in its graph and its
    //   linked graphs (_harmonizedWith; _usualOf, axisUnit: one multiple for them all) —, its
    //   factor from its own unit to it;
    // - a curve of another unit: as it is.
    // The one rule — the graph built (_applySIConversion), its axes decided again (_decideYAxes)
    _axisUnits(list, entities)
    {
        const _c = entities.map(e => this.axisCurveOf(e));
        const out = list.map((d, i) => _c[i].imposed ? { unit: _c[i].unit, factor: _c[i].factor } : null);
        const _baseOf = u => siUnitOf(u)?.base;
        for( const b of new Set(list.map(d => _baseOf(d.unit)).filter(Boolean)) ) {
            const _idx = list.map((d, i) => !out[i] && _baseOf(d.unit) === b ? i : -1).filter(i => i >= 0);
            if( !_idx.length ) continue;
            const _imposed = out.find(o => o && _baseOf(o.unit) === b)?.unit, _given = _idx.find(i => this.keepsUnit(entities[i]));
            const u = _imposed ?? ( _given !== undefined ? list[_given].unit
                : axisUnit(_idx.map(i => list[i].unit), this._usualOf(this._harmonizedWith(_idx.map(i => entities[i]), b))).unit );
            for( const i of _idx ) out[i] = { unit: u, factor: siUnitOf(list[i].unit).factor / siUnitOf(u).factor };
        }
        return list.map((d, i) => out[i] ?? { unit: d.unit, factor: 1 });
    }

    // The curves of SI base b harmonized with curves (entities, of one Y axis): them, and those
    // of their graph and its linked graphs (linkedBlock) of that base given a multiple with
    // them — neither imposed (axisCurveOf) nor keeping their unit (keepsUnit)
    _harmonizedWith(entities, b)
    {
        const g = this.graphs.find(x => x.entities.includes(entities[0]));
        const _peers = ( g ? this.linkedBlock(g).flatMap(x => x.entities) : [] ).filter(e => !entities.includes(e)
            && siUnitOf(this.getUnitOfMeasure(e.entity, e.unit))?.base === b && !this.keepsUnit(e) && !this.axisCurveOf(e).imposed);
        return [...entities, ..._peers];
    }

    // The curves of one Y axis (list, their entities) shown in its units (_axisUnits): each one
    // its unit there (axisUnit — its title's), and its factor (siFactorOf: a curve's own, else
    // the one worked out here — never kept on the curve)
    _applySIConversion(list, entities)
    {
        const _factors = this._siFactors ??= new WeakMap();
        this._axisUnits(list, entities).forEach((u, i) => {
            if( u.factor === 1 ) _factors.delete(entities[i]);
            else _factors.set(entities[i], u.factor);
            list[i].axisUnit = u.unit;
        });
    }

    // Graph gid of type with its curves (entities) and options (config), on its canvas, added
    // to the card's — its chart built at the end of the operation adding it, once it knows all
    // its curves (buildingGraphs, buildChart) → the graph
    addGraphToCanvas(gid, type, entities, config, isStatic = false)
    {
        const canvas = this._this.querySelector(`#graph${gid}`);
        const h = config?._mixed ? this.calcGraphHeight('line', entities.length, config?.height) + 24 : this.calcGraphHeight(type, entities.length, config?.height);
        const g = { "id": gid, "type": type, "canvas": canvas, "graphHeight": h, "chart": null, "entities": entities, "interval": config._graphInterval, "ylock": config.ylock, "showTimeLabels": config.showTimeLabels, "isStatic": isStatic, "groupId": config?.groupId ?? null, "graphId": config?.graphId,
                    "graphConfig": config };
        this.graphs.push(g);
        return g;
    }

    // Graph g's curves as its chart draws them (_chartConfig): each one's look and values'
    // options from its entity, on its Y axis, converted to that axis' SI unit
    _graphDatasets(g)
    {
        const { type, entities, interval } = g;

        let datasets = [];
        for( let d of entities ) {
            const _kind = this.entityKind({ type, interval }, d);
            datasets.push({
                "kind": _kind,
                "name": d.name ?? this.nameOf(d.entity, d),
                "bColor": this.entityColor(d),
                // (a bar entity shown as a raw curve — interval 4 — isn't filled like a bar;
                // a bar, a curve, an arrowline's band: its fill — solid, its own color)
                "fillColor": ( d.type === 'bar' && _kind === 'line' ) ? 'rgba(0,0,0,0)' : d.type === 'arrowline' && d.fill === 'solid' ? fillValue(this.arrowFillOf(d, d.fill), this.entityColor(d)) : ( d.fill === 'solid' || d.fill === d.color ) ? this.entityColor(d) : d.fill === 'fade' ? fillValue(true, this.entityColor(d))
                    // (read indirectly: its fill now — its steps, when it varies, see _applyPointColors)
                    : typeof d.fill === 'object' || optionSeriesOf(d, 'fill') ? this.fillAsColor(this.entityFill(d)) : fillValue(d.fill, this.entityColor(d)),
                // (a timeline's blocks: their fill — each block's when it's read indirectly, see
                // _timelineFills)
                "blockFill": d.type === 'timeline' ? this.blockFillOf(typeof d.fill === 'object' || optionSeriesOf(d, 'fill') ? undefined : d.fill) : undefined,
                "fillFade": d.fill === 'fade',
                "dashMode": d.dashMode,
                "mode": this.lineModeOf(d),
                "interpolation": this.resolveInterpolation(d),
                "width": this.resolveOption(d, 'lineWidth'),
                "showPoints": d.showPoints,
                // (its points as resolved — hover, the default: only the one hovered)
                "pointsMode": this.resolveOption(d, 'showPoints'),
                "sizePoints": this.pointsDiameterOf(d, this.resolveOption(d, 'lineWidth')),
                "showMinMax": d.showMinMax,
                "tooltip": this.tooltipBehaviorOf(d),
                // (period of a circular entity in the units shown, before SI conversion)
                // (an arrowline's: its entity's own, as it is — its means circular, see _arrowColumns)
                "circular": ( _kind === 'line' || _kind === 'bar' ) ? ( this.circularPeriodOf(d) ?? 0 ) * Math.abs(this.drawScaleOf(d)) || null : _kind === 'arrowline' ? this.circularPeriodOf(d) : null,
                // (an arrowline's values are angles: a full turn is the entity's circular
                // period, else the default one)
                "arrowPeriod": ( _kind === 'arrowline' ) ? ( this.circularPeriodOf(d) ?? OPTION_DEFAULTS.arrowlinePeriod ) : undefined,
                "unit": this.getUnitOfMeasure(d.entity, d.unit),
                // (a value shown as the curve's options give it — their unit, or a factor shown
                // (scale with a unit, valueFactor) —: as it is, never another prefix — see humanText)
                "asGiven": this.unitAsGiven(d),
                // (a total — a meter —: more significant digits, see humanText)
                "total": this.isMeter(d),
                "rounding": this.roundingOf(d),
                // (the factor between the entity's value and the value shown in the legend and
                // tooltip: with its own `unit`, `scale` is a conversion and the converted value
                // is shown; without, it only changes how the curve is drawn and the entity's
                // real value is shown)
                "shownScale": this.shownScaleOf(d),
                "drawScale": this.drawScaleOf(d) || 1,
                // (mini-graph-card's state_map: each state drawn at its place in the list, its
                // label shown — see processOf)
                "stateMap": ( _kind === 'line' ) ? this.resolveOption(d, 'stateMap') : undefined,
                // (show_line: false — its points only)
                "showLine": this.resolveOption(d, 'showLine'),
                // (show_graph: false — not drawn)
                "notDrawn": !this.resolveOption(d, 'showGraph'),
                // (legendVisible: false — no label in the legend; nor when not drawn)
                "legendHidden": !this.resolveOption(d, 'legendVisible') || !this.resolveOption(d, 'showGraph'),
                // (its value now after its name in the legend: see showsCurrentValue)
                "showCurrentValue": this.showsCurrentValue(d),
                "domain": this.getDomainForEntity(d.entity),
                "device_class": this.getDeviceClass(d.entity),
                "hidden": d.hidden,
                "entity_id" : d.entity
            });
        }

        // The Y axes, and on each one, its curves converted to one SI unit
        if( type === 'line' || type === 'bar' ) {
            this._assignYAxes(datasets, entities);
            for( const id of [LEFT_Y_AXIS, RIGHT_Y_AXIS] ) {
                const _idx = datasets.map((d, i) => d.yAxisID === id ? i : -1).filter(i => i >= 0);
                this._applySIConversion(_idx.map(i => datasets[i]), _idx.map(i => entities[i]));
            }
            datasets.forEach((d, i) => { d.siConversionFactor = this.siFactorOf(entities[i]); });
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
                if( !( en.isIntersecting && this._plotShown(x, en.boundingClientRect, en.intersectionRect) ) ) { ( this._offscreen ??= new Set() ).add(x); continue; }
                this._offscreen?.delete(x);
                if( this._staleGraphs?.delete(x) ) this.generateGraphDataFromCache(REDRAW_CAUSES.shown, new Set(x.entities.map(e => e.entity)));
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

    getStateColor(domain, device_class, entity_id, value)
    {
        let c;

        if( value === undefined || value === null || value === '' ) value = 'unknown';

        // entity_id.state override
        if( entity_id ) {
            const v = entity_id + '.' + value;
            c = this.pconfig.customStateColors?.[v];
            if( !c ) c = this.pconfig.customStateColors?.[entity_id];
        }

        // device_class.state override
        if( !c && device_class ) {
            const v = device_class + '.' + value;
            c = this.pconfig.customStateColors?.[v];
            if( !c ) c = this.pconfig.customStateColors?.[device_class];
        }

        // domain.state override
        if( !c && domain ) {
            const v = domain + '.' + value;
            c = this.pconfig.customStateColors?.[v];
            if( !c ) c = this.pconfig.customStateColors?.[domain];
        }

        // global state override
        if( !c ) {
            c = this.pconfig.customStateColors?.[value];
        }

        // device_class.state defaults
        if( !c && device_class ) {
            const v = device_class + '.' + value;
            c = (( this.ui.darkMode && this.stateColorsDark[v] ) ? this.stateColorsDark[v] : this.stateColors[v]);
        }

        // domain.state defaults
        if( !c && domain ) {
            const v = domain + '.' + value;
            c = (( this.ui.darkMode && this.stateColorsDark[v] ) ? this.stateColorsDark[v] : this.stateColors[v]);
        }

        // global state defaults
        if( !c ) {
            c = (( this.ui.darkMode && this.stateColorsDark[value] ) ? this.stateColorsDark[value] : this.stateColors[value]);
        }

        // general fallback if state color is not defined anywhere, generate color from the MD5 hash of the state name
        if( !c ) {
            if( !this.colorMap.has(value) ) {
                const md = md5hx(value);
                const h = ((md[0] & 0x7FFFFFFF) * this.pconfig.colorSeed) % 359;
                const s = Math.ceil(45.0 + (30.0 * (((md[1] & 0x7FFFFFFF) % 255) / 255.0))) - (this.ui.darkMode ? 13 : 0);
                const l = Math.ceil(55.0 + (10.0 * (((md[1] & 0x7FFFFFFF) % 255) / 255.0))) - (this.ui.darkMode ? 5 : 0);
                c = 'hsl(' + h +',' + s + '%,' + l + '%)';
                this.colorMap.set(value, c);
            } else
               c = this.colorMap.get(value);
        }

        return c;
    }

    getLocalizedState(state, domain, device_class, entity)
    {
        const s = entity + state;

        let v = this.stateTexts.get(s);
        if( !v ) {
            v = ( device_class && this._hass.localize(`component.${domain}.entity_component.${device_class}.state.${state}`) ) ||
                  this._hass.localize(`component.${domain}.entity_component._.state.${state}`) ||
                ( device_class && this._hass.localize(`component.${domain}.state.${device_class}.${state}`) ) ||
                  this._hass.localize(`component.${domain}.state._.${state}`) ||
                  state;
            this.stateTexts.set(s, v);
        }

        return v;
    }
}
