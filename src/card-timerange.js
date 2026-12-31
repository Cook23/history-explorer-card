// The time window shown: its range (from the selector, a string, minutes), its moves (a
// day back or forward, today, zoom steps) and the time axis of each graph (ticks, step size,
// the room kept on the right for linked graphs). Part of HistoryCardState (added to it in
// history-explorer-card.js).

import { maxOf, minOf } from "./history-arrays.js";
import { paintMagnifier } from "./card-menus.js";
import { perf } from "./card-perf.js";
import { i18n } from "./languages.js";
import { HOUR_MS, utcText } from "./history-series.js";
import { ZOOM_BOX_MODES, TICK_DENSITIES, TIME_RANGES, YEAR_HOURS, GROUP_ALIGNMENT, GRAPH_DEFAULTS } from "./history-options.js";
const moment = window.HXLocal_moment;
const Chart = window.HXLocal_Chart;

// The time ranges the magnifier's zoom steps through, in minutes (TIME_RANGES) — as every length of
// the window (activeRange.minutes) —, from an hour
const RANGES = TIME_RANGES.filter(r => r.step !== false).map(r => 60 * r.hours);
// The room Chart.js keeps between two time labels (autoSkipPadding, card-charts.js)
export const TICK_LABEL_GAP_PX = 8;
// A window ending this close to the end (realTimeEnd) ends there (its end is set to the second)
const END_MS = 1000;
// The toolbar's '<' '>' (stepDay): the window moved by STEP_MOST of it at most — less half a
// graduation —, STEP_LEAST at least: 10 % to 20 % of it still shown after
const STEP_MOST = 0.9, STEP_LEAST = 0.8;
// (its start then on a round time: the coarsest of STEP_UNITS — [unit, how many] — the
// window's length allows, STEP_ROUND_FROM — [length under, in hours; the first of
// STEP_UNITS tried]: under 1 h a minute, under 6 h 10 minutes, under 3 days an hour, under
// 2 weeks a day, under 3 months a week (from Monday), longer a month (from the 1st) —, or a
// finer one when none of its round times keeps the move within STEP_LEAST to STEP_MOST)
const STEP_UNITS = [['month', 1], ['isoWeek', 1], ['day', 1], ['hour', 1], ['minute', 10], ['minute', 1]];
const STEP_ROUND_FROM = [[1, 5], [6, 4], [72, 3], [336, 2], [2184, 1], [Infinity, 0]];

// realTimeStep by its letter: that many units after now, or (fromStart) after the start of the
// present hour, day, month or year
const REAL_TIME_STEPS = {
    m: { unit: 'minute' },
    h: { unit: 'hour' },
    d: { unit: 'day' },
    w: { unit: 'week' },
    o: { unit: 'month' },
    y: { unit: 'year' },
    H: { unit: 'hour', fromStart: true },
    D: { unit: 'day', fromStart: true },
    O: { unit: 'month', fromStart: true },
    Y: { unit: 'year', fromStart: true },
};

// The time labels' step — a number and its unit (m: minutes, h: hours, d: days, o: months) —,
// by density (TICK_DENSITIES: from the most labels to the fewest), one per range of TICK_RANGES
// (hours); beyond them, see timeTicksAsked
const _columns = s => s.trim().split(/ +/);
const TICK_RANGES = _columns(
    '  1   2   3   4   5   6   7   8   9  10  11  12  24  48  72 96 120 144 168 336 504 720 2184 4368 8760').map(Number);
const TICK_STEPS = [
    ' 2m  5m  5m  5m  5m 10m 10m 10m 10m 15m 15m 15m 30m  1h  2h 2h  3h  3h  6h 12h 12h  1d   1o   1o   1o',
    ' 2m  5m 10m 10m 10m 15m 15m 20m 20m 30m 30m 30m  1h  2h  3h 3h  6h  6h 12h  1d  1d  1d   1o   1o   1o',
    ' 5m 10m 15m 30m 30m 30m 30m 30m 30m  1h  1h  1h  2h  4h  6h 6h 12h 12h 12h  1d  2d  2d   1o   1o   1o',
    '10m 20m 30m  1h  1h  1h  1h  1h  1h  2h  2h  2h  4h  8h 12h 1d  1d  1d  2d  3d  4d  7d   1o   1o   1o',
    '20m 30m  1h  2h  2h  2h  2h  2h  2h  4h  4h  4h  6h 12h  1d 2d  2d  2d  4d  7d  7d 14d   1o   1o   1o'
].map(_columns);

// Under an hour, by density too: a time label every minute for a window up to every1UpTo
// minutes, every 10 minutes from every10From, every 5 between
const MINUTE_STEPS = [
    { every1UpTo: Infinity, every10From: Infinity },
    { every1UpTo: Infinity, every10From: Infinity },
    { every1UpTo: 20, every10From: Infinity },
    { every1UpTo: 10, every10From: 30 },
    { every1UpTo: 5, every10From: 25 },
];

export class CardTimeRange
{
    // --------------------------------------------------------------------------------------
    // Moving the time window
    // --------------------------------------------------------------------------------------

    // The window back to the end (setEndWindow) — gap: the time kept after it, the real
    // time's (state.realTimeGap: following the end, see updateHistoryAutoRefresh); follow: the
    // window following the present, not one the user sets (see windowSets)
    today(gap = 0, follow = false)
    {
        this.setEndWindow(gap, follow);
        this.updateHistory(true);
    }

    // The end — where the window ends in real time; not the present, now, the time the new
    // values come at —: now, moved by realTimeStep (a time after now: the step the new values
    // fill, the window then moved a step on —, or the end of the hour, the day…; a negative
    // one: a time before now, followed), the window going a time-axis graduation past it at
    // most (_settleWindow) → ms
    realTimeEnd()
    {
        const s = this.pconfig.realTimeStep, _step = s && REAL_TIME_STEPS[s.slice(-1)];
        if( !_step ) return this.askNow();
        // (an hour, a day, a month…: the calendar's)
        const t = moment(this.askNow());
        return ( _step.fromStart ? t.startOf(_step.unit) : t ).add(s.slice(0, -1), _step.unit).valueOf();
    }

    // The time window ending at the end (realTimeEnd), over the active range — real
    // time; set before the graphs are first built, so their time axis has it from the start
    setEndWindow(gap = 0, follow = false)
    {
        const P = this.realTimeEnd(), t1 = Math.floor(( P + gap ) / 1000) * 1000;
        this._setWindow(t1 - this.rangeMs(), t1, P, follow);
    }

    // The window set from t0 to t1 (ms; to the second, UTC: utcText), then settled (_settleWindow)
    // — end: the end (realTimeEnd) it was placed from, read once: read again, the time passed
    // since would count; follow: the window following the present (real time), not one the user
    // sets (see windowSets)
    _setWindow(t0, t1, end = this.realTimeEnd(), follow = false)
    {
        this.startTime = utcText(t0);
        this.endTime = utcText(t1);
        if( !follow ) this._windowSets = this.windowSets() + 1;
        this._settleWindow(end);
    }

    // Until when the window has something to show (ms): its end, or now when that's before it
    shownUntil()
    {
        return Math.min(this.windowTimes()[1], this.askNow());
    }

    // How many windows have been set since the card was made — a range, a zoom, a drag, a day,
    // the present…: every window but the one following the present in real time
    windowSets()
    {
        return this._windowSets ?? 0;
    }

    // Every window set (a range, a zoom, a drag, a day before or after, the calendar, the
    // present): never more than a graduation of the time axis past the end
    // (realTimeEnd) — moved back to end there, whatever asked it: nothing after
    // (state.nothingAfter, '>' greyed) —; real time (state.autoScroll) when the time the new
    // values come to is on screen — from now to the end (realTimeStep: the step filling;
    // none: now; negative: the end, before now) —, the window following them as they
    // come with the time it shows after the end kept (state.realTimeGap); else the
    // history, the window staying where it is. The toolbar shows both (showRealTime)
    _settleWindow(_end)
    {
        const _limit = _end + this.graduationMs(), [_t0, _t1] = this.windowTimes();
        if( _t1 > _limit ) {
            this.startTime = utcText(_t0 - ( _t1 - _limit ));
            this.endTime = utcText(_limit);
        }
        const [t0, t1] = this.windowTimes(), _after = t1 - _end;
        this.state.nothingAfter = t1 - _limit > -END_MS;
        this.state.autoScroll = _after > -END_MS && t0 - Math.min(this.askNow(), _end) <= END_MS;
        this.state.realTimeGap = this.state.autoScroll ? Math.max(0, _after) : 0;
        this.showRealTime();
    }

    // A graduation of the time axis, in ms: its step, as Chart.js drew it (timeTickStep) — the
    // shortest of the graphs' (each its own density: timeTicks.density)
    graduationMs()
    {
        const _steps = ( this.graphs.length ? this.graphs.map(g => g.graphConfig) : [GRAPH_DEFAULTS] ).map(c => this.timeTickStep(c));
        return minOf(_steps.map(s => moment.duration(s.stepSize, s.unit).asMilliseconds())) || 0;
    }

    // The window starting at the start of day (YYYY-MM-DD, the calendar — openCalendar), as
    // the toolbar's date shows it, the range kept; reaching the end, real time
    showDay(day)
    {
        if( !day ) return;
        const t0 = moment(day).startOf('day').valueOf();
        if( t0 + this.rangeMs() >= this.realTimeEnd() ) return this.today();
        this.moveTimeWindow(t0);
        this.applyTimeAxes();
    }

    // Back to the default range (defaultTimeRange) — a double-click on the magnifier; in real
    // time, kept there (setRange)
    defaultRange()
    {
        this.setTimeRangeFromString(this.pconfig.defaultTimeRange, true);
        this.writeLocalState();
    }

    // The toolbar's '<' (dir -1) and '>' (dir 1), the range kept: the window moved by
    // max(min(90 % of it, it less half a graduation of the time axis), 80 % of it) — 10 % to
    // 20 % of what was shown still shown —, its start then on the roundest time nearest it
    // that keeps the move within 80 % to 90 % (_roundStart). The end (realTimeEnd) a stop: '>'
    // passing it, or leaving it less than 20 % of the window ahead, stops with it on the right
    // edge, the next one goes after it (a graduation at most, _settleWindow); '<' from after it
    // comes back with it on the right edge
    stepDay(dir)
    {
        const [t0, t1] = this.windowTimes(), span = t1 - t0, G = this.graduationMs();
        const P = this.realTimeEnd(), step = Math.max(Math.min(STEP_MOST * span, span - G / 2), STEP_LEAST * span);
        // (at the end: the end on screen — real time, state.autoScroll —, as the window was last
        // set — its real time's moves too, see updateHistoryAutoRefresh: never against now, the
        // window's end behind it until the next one —; after it, the time shown after it,
        // state.realTimeGap)
        let end;
        if( dir > 0 && this.state.autoScroll ) end = P + G;
        else if( dir < 0 && this.state.autoScroll && this.state.realTimeGap > END_MS ) end = P;
        else {
            const start = this._roundStart(t0 + dir * step, span, t0, dir);
            // ('>' leaving the end less than what stays shown — 1 - STEP_LEAST of the window — before
            // it: on it, a move too small for another '>')
            end = dir > 0 ? ( P - ( start + span ) < ( 1 - STEP_LEAST ) * span ? P : start + span ) : start + span;
        }
        this._setWindow(end - span, end, P);

        this.updateHistory(true);
    }

    // A window's new start near t (a move from t0, dir: -1 back, 1 forward), span ms long: the
    // round time nearest t whose move from t0 is within STEP_LEAST to STEP_MOST of span — of
    // the coarsest unit that has one (STEP_UNITS, from STEP_ROUND_FROM's) —, else t itself
    _roundStart(t, span, t0, dir)
    {
        const _in = x => { const d = dir * ( x - t0 ); return d >= STEP_LEAST * span && d <= STEP_MOST * span; };
        for( const [unit, n] of STEP_UNITS.slice(STEP_ROUND_FROM.find(([h]) => span < h * HOUR_MS)[1]) ) {
            const m = moment(t).startOf(unit === 'minute' ? 'minute' : unit);
            if( unit === 'minute' ) m.minute(Math.floor(m.minute() / n) * n);
            const a = m.valueOf(), b = a === t ? a : m.add(n, unit === 'isoWeek' ? 'week' : unit).valueOf();
            const fit = [a, b].filter(_in).sort((x, y) => Math.abs(x - t) - Math.abs(y - t));
            if( fit.length ) return fit[0];
        }
        return t;
    }

    // The magnifier — the elastic box's mode: turned on by a click on it, or by a mouse's drag
    // mostly vertical on a graph (Chart.js's zoombox); off by a click on it again,
    // at the end of a gesture on a graph (the box's, or any other — which then goes on as
    // usual), by a press outside the graphs, or Escape. On: every drag on a graph's plot area
    // draws the box, a finger's too (the canvas takes the gesture: Chart.js zoomSelectMode,
    // as the padlock's touch-action), the magnifier green
    toggleZoom()
    {
        if( this.state.zoomMode ) this.endZoomMode(); else this.startZoomMode();
    }

    startZoomMode()
    {
        if( this.state.zoomMode ) return;
        this._setZoomMode(true);
        this._zoomStop = this.listenOutsideGraphs(() => this.endZoomMode(), this.ui.zoomButton);
    }

    endZoomMode()
    {
        if( !this.state.zoomMode ) return;
        this._zoomStop?.();
        this._zoomStop = null;
        this._setZoomMode(false);
    }

    _setZoomMode(on)
    {
        this.state.zoomMode = on;
        this._paintMagnifiers();
        // (redrawn: a finger's drag is the box's in the mode — the canvas' touch-action)
        for( const g of this.graphs )
            if( g.chart ) { g.chart.options.zoomSelectMode = on; g.chart.render({ duration: 0, lazy: true }); }
    }

    // The magnifiers (#bz_N): their mode's symbol (state.zoomBox), green while the elastic
    // box's mode is on; the magnifiers' outlines in the toolbar's background, opaque: its color
    // (faint) over the card's (--hec-mag-bg)
    _paintMagnifiers()
    {
        for( const b of this.ui.zoomButton ) {
            const _box = b?.parentNode;
            if( _box ) _box.style.setProperty('--hec-mag-bg', Chart.hecUi.opaqueBackground(_box));
            const _svg = b?.querySelector('svg');
            if( _svg ) paintMagnifier(_svg, this.state.zoomBox, this.state.zoomMode ? 'var(--success-color, #4caf50)' : null);
        }
    }

    // The magnifier's mode — what the elastic box zooms: 'x' the time, 'y' the Y axes, 'xy'
    // both (Chart.js zoomBoxAxes) —, chosen in its menu (save: kept, as the time range is) or
    // restored (card-storage.js)
    setZoomBoxMode(mode, save = true)
    {
        this.state.zoomBox = ZOOM_BOX_MODES.includes(mode) ? mode : this.pconfig.defaultMagnifierMode;
        this._paintMagnifiers();
        for( const g of this.graphs ) if( g.chart ) g.chart.options.zoomBoxAxes = this.state.zoomBox;
        if( save ) this.writeLocalState();
    }

    // The zoom buttons and the duration menu: where the window goes, setRange's rule
    zoomOut()
    {
        this.zoomOutStep();
        this.writeLocalState();
    }

    zoomIn()
    {
        this.zoomInStep();
        this.writeLocalState();
    }

    // A range chosen in the menu of the ranges (hours)
    rangeChosen(hours)
    {
        this.setRange(60 * hours, true);
        this.writeLocalState();
    }

    // The range shown, in hours; one under an hour: 0
    rangeHours()
    {
        return this.activeRange.minutes < 60 ? 0 : this.activeRange.minutes / 60;
    }

    // The range shown, as its button writes it, ▾ after it: a range of the list (TIME_RANGES)
    // by its name — one under an hour, as 0 —, another by its hours
    rangeText()
    {
        const _h = this.rangeHours();
        return this.rangeLabel(TIME_RANGES.find(x => x.hours === _h) ?? { label: 'n_hours', n: _h });
    }

    // Every range of the list (TIME_RANGES) as its button writes it (rangeText) — the width it
    // keeps is the widest's
    rangeTexts()
    {
        return TIME_RANGES.map(r => this.rangeLabel(r));
    }

    // Range r of the list by its name — its button's, its menu's
    rangeLabel(r)
    {
        return i18n('ui.ranges.' + r.label, r.n);
    }

    // Is the window following the new values (real time) — rather than the history?
    isLive()
    {
        return !!this.state.autoScroll && this.askNow() >= this.windowTimes()[0];
    }

    // Where a range change without a point of its own keeps the window: [time, position
    // along it] — the end in real time: it stays where it is (endAnchor); its middle
    // when looking at the history. The one rule of every range change (setRange): the
    // buttons, the duration menu, the magnifier's default range, a zoom gesture in real time
    // keeping the end (onTimeZoom)
    _rangeAnchor()
    {
        const [t0, t1] = this.windowTimes();
        return this.isLive() ? this.endAnchor() : [( t0 + t1 ) / 2, 0.5];
    }

    // The end (realTimeEnd) and where it is along the window — [time, position, the end: see
    // _setWindow]: on the right, or before the time shown after it (state.realTimeGap)
    endAnchor()
    {
        const [t0, t1] = this.windowTimes(), P = this.realTimeEnd();
        return [P, t1 > t0 ? Math.min(1, Math.max(0, ( P - t0 ) / ( t1 - t0 ))) : 1.0, P];
    }

    // --------------------------------------------------------------------------------------
    // Stepped zooming
    // --------------------------------------------------------------------------------------

    // A longer range: under an hour, twice as long, then the next one (RANGES) — at: the point it
    // keeps in place (setRange's: [time, position], endAnchor), none: _rangeAnchor's
    zoomOutStep(at = [])
    {
        const m = this.activeRange.minutes, _next = 2 * m < 60 ? 2 * m : RANGES.find(r => r > m);
        if( _next ) this.setRange(_next, true, ...at);
    }

    // A shorter one: the one before, half as long from an hour on
    zoomInStep(at = [])
    {
        const m = this.activeRange.minutes;
        this.setRange(RANGES.findLast(r => r < m) ?? m / 2, true, ...at);
    }

    // --------------------------------------------------------------------------------------
    // Time ticks and step size
    // --------------------------------------------------------------------------------------

    // The time labels' density (TICK_DENSITIES' level) on a card width px wide: density
    // (timeTicks.density), auto: by that width — the step it asks for, a longer one where its labels don't fit side by
    // side (Chart.js: see timeTickStep)
    computeTickDensity(width, density)
    {
        const _auto = width < 650 ? 'low' : width < 1100 ? 'medium' : 'high';
        return TICK_DENSITIES[density] ?? TICK_DENSITIES[_auto];
    }

    // The time axes' steps for the range now set, the card as wide as it is: those Chart.js drew
    // the one before with let go (timeTickStep: the ones asked until it draws them, their
    // graduation the window's limit, see _settleWindow)
    setStepSize(update)
    {
        this._timeTicksApplied = new WeakMap();
        if( update ) this.applyTimeAxes();
    }

    // The time axis' step asked for a graph of options config over the range set → { unit, stepSize }
    timeTicksAsked(config)
    {
        const tdensity = this.computeTickDensity(this.cardWidth(), config.timeTickDensity);

        if( this.activeRange.minutes >= 60 ) {

            const range = this.activeRange.minutes / 60;

            // (beyond a year: a tick every few months — 1, 2, 3, 6 or 12 —, about as many per
            // year as a year's own at this density, spread over the years)
            const _perYear = [12, 12, 8, 6, 4][tdensity], _years = range / YEAR_HOURS;
            const _step = TICK_STEPS[tdensity][TICK_RANGES.indexOf(range)] ?? ( [1, 2, 3, 6, 12].find(m => 12 / m * _years <= _perYear * 1.5) ?? 12 ) + 'o';
            return { unit: { m: 'minute', h: 'hour', d: 'day', o: 'month' }[_step.slice(-1)], stepSize: +_step.slice(0, -1) };

        }

        const _minutes = this.activeRange.minutes, { every1UpTo, every10From } = MINUTE_STEPS[tdensity];
        return { unit: 'minute', stepSize: _minutes <= every1UpTo ? 1 : _minutes < every10From ? 5 : 10 };
    }

    // The time labels' step drawn on a graph of options config: Chart.js' — the one asked
    // (timeTicksAsked), unless its labels don't fit side by side along the plot: a longer one
    // (time.hecTicksApplied) —, else the one asked → { unit, stepSize }
    timeTickStep(config)
    {
        return this._timeTicksApplied.get(config) ?? this.timeTicksAsked(config);
    }

    // --------------------------------------------------------------------------------------
    // Activate a given time range
    // --------------------------------------------------------------------------------------

    // The range of minutes at least that long: itself under 12 hours (one the selector holds
    // unlisted), else the shortest of RANGES — the longest at most
    rangeAtLeast(minutes)
    {
        return minutes < 12 * 60 ? minutes : RANGES.find(r => r >= minutes) ?? RANGES[RANGES.length - 1];
    }

    // The time range set, in minutes (one at least, the longest range at most), its buttons showing it
    // (rangeText) — from the toolbar, a gesture, the saved state (card-storage.js),
    // whatever is loading: a change asked is always applied, never dropped (the last one to
    // speak wins; the loading follows the window shown). update: the window changed too — around t_center, at
    // t_position along it (end: the end it was read with, see _setWindow), else where
    // _rangeAnchor keeps it
    setRange(minutes, update, t_center = null, t_position = 0.5, end = undefined)
    {
        if( update && !t_center ) [t_center, t_position, end] = this._rangeAnchor();

        t_position = Math.min(Math.max(t_position, 0.0), 1.0);

        this.activeRange.minutes = Math.min(Math.max(minutes, 1), RANGES[RANGES.length - 1]);

        this.setStepSize(!update);

        for( let i of this.ui.rangeSelector ) if( i ) this.showRangeText(i);

        if( update ) {

            const t1 = t_center + this.rangeMs() * ( 1 - t_position );
            this._setWindow(t1 - this.rangeMs(), t1, end);

            // (each graph's time axis set as it's drawn with its data — applyTimeAxis, from
            // buildChartData —: drawn once, never first with the data it had)
            this.updateHistory();

        }
    }

    // Applies the current time window and tick step to graph g's time axis, and redraws it
    // (draw false: set only, for a drawing about to come — the graph resized) — the only place
    // a graph's time axis is set (a time range set applies it: setStepSize) → whether it changed
    applyTimeAxis(g, draw = true)
    {
        const _o = g.chart.options, _time = _o.scales.xAxes[0].time, _was = JSON.stringify([_o.hecAxisRoom, _time]);
        _o.hecAxisRoom = { left: this._axisRoom(g, 'left'), right: this._axisRoom(g, 'right') };
        Object.assign(_time, this.timeTicksAsked(g.graphConfig));
        _time.min = this.startTime;
        _time.max = this.endTime;
        _time.hecStepRoom = this._timeStepRoom();
        const _changed = JSON.stringify([_o.hecAxisRoom, _time]) !== _was;
        if( !draw ) return _changed;
        const _t = performance.now();
        this.redrawChart(g);
        perf.add('chart', performance.now() - _t, { graph: this.graphs.indexOf(g) });
        return _changed;
    }

    // Graph g's own Y axes' room on side ('left', 'right'), px
    _ownAxisRoom(g, side)
    {
        return Math.max(0, maxOf(g.chart?.options.scales.yAxes.filter(a => a.position === side && a.display !== false).map(a => a.hecWidth ?? 0) ?? []));
    }

    // The room every graph chooses its time labels' step with — Chart.js time.hecStepRoom, px —:
    // their side margins, the widest left Y axes of the card's graphs and the widest right ones.
    // The same number for all: the same step on every graph, whatever its own axes and its
    // alignment (set by the user), each still choosing it on its own, for the narrowest plot there
    // can be — its labels fit on a wider one. A graph's Y axes changed: applyTimeAxes gives it
    // again
    _timeStepRoom()
    {
        return ['left', 'right'].reduce((sum, side) => sum + maxOf([0, ...this.graphs.map(x => this._ownAxisRoom(x, side))]), 2 * this.edgeRoom());
    }

    // The room of the Y axes on side ('left', 'right') of graph g's plot — Chart.js hecAxisRoom,
    // px —: the widest of those of the graphs it lines up with there, its own included. An
    // alignment lines up the elements of one level only (an exception agreed by the user —
    // CLAUDE.md, STANDARD): the graphs of a block with each other (GROUP_ALIGNMENT, unless a
    // graph of a YAML group: sets its own); the elements of the card — the blocks, each as one
    // graph, and the graphs alone — with the others that line up there too: none, neither
    // side; left, the left one; justified, both; auto, justified on a wide card, else none
    _axisRoom(g, side)
    {
        // (auto: both sides — the only way the same time is in line on every graph — where there
        // is room to spare, else the curves' room first)
        const _auto = this.wideCard() ? 'justified' : 'none';
        const _lines = a => { const _a = a === 'auto' ? _auto : a; return _a === 'justified' || ( side === 'left' && _a === 'left' ); };
        const _own = x => this._ownAxisRoom(x, side);
        // (an element: a block — its graphs lined up there, its alignment the group's: its
        // curves' own, else its YAML group's, else the card's —, or a graph alone)
        const _inner = x => this.linkedBlock(x).filter(y => _lines(this.graphConfig(y)?.alignment ?? GROUP_ALIGNMENT));
        const _element = x => {
            const _b = this.linkedBlock(x), e = _b[0].entities[0];
            return _b.length > 1 ? { graphs: _inner(x), alignment: this.resolveOption({ entity: e.entity, alignment: e.alignment, groupId: e.groupId }, 'alignment') }
                                 : { graphs: [x], alignment: this.resolveOption(e, 'alignment') };
        };
        const _block = this.linkedBlock(g);
        if( _block.length > 1 && !_inner(g).includes(g) ) return _own(g);
        const _mine = _element(g);
        const _with = _lines(_mine.alignment)
            ? this.graphs.filter(x => this.linkedBlock(x)[0] === x).map(_element).filter(el => _lines(el.alignment)).flatMap(el => el.graphs)
            : _mine.graphs;
        return maxOf([g, ..._with].map(_own));
    }

    // Every graph's time axis applied (applyTimeAxis): a graph drawn again only when its axis
    // changes
    applyTimeAxes()
    {
        for( let g of this.graphs ) if( this.applyTimeAxis(g, false) ) this.applyTimeAxis(g);
    }

    // The time range `range` in its one form (see normalizeOptions): a number and its unit
    // — m, h, d, w, o (months), y
    setTimeRangeFromString(range, update = false)
    {
        this.setRange(this.rangeFromString(range), update);
    }

    // The time range `range` in its one form (see setTimeRangeFromString) → its minutes: whole
    // hours from an hour on, the shortest range at least that long (rangeAtLeast) — a month 30 days, a year
    // 365
    rangeFromString(range)
    {
        const _unit = { m: 1, h: 60, d: 24*60, w: 7*24*60, o: 30*24*60, y: YEAR_HOURS*60 }[range.slice(-1)[0]] ?? 0;
        const t = Math.max(range.slice(0, -1)*1, 0) * _unit;
        return t < 60 ? t : this.rangeAtLeast(Math.floor(t / 60) * 60);
    }

    // Moves the time window (same length) to start at t0 (ms), then redraws, what it newly shows
    // asked (whatever is loading)
    moveTimeWindow(t0)
    {
        this._setWindow(t0, t0 + this.rangeMs());
        this.updateHistory(true);
    }

    // The time range: how long the window is, in ms
    rangeMs()
    {
        return this.activeRange.minutes * 60e3;
    }

    // The time (ms) at factor f along the time axis
    factorToTimecode(f)
    {
        const [t0, t1] = this.windowTimes();
        return t0 + ( t1 - t0 ) * f;
    }

    // The elastic box's time (the magnifier's, or a mouse's drag mostly
    // vertical), between factor0 and factor1 along the time axis: the time range becomes
    // the first of TIME_RANGES covering it — under an hour, its minutes —, centred on it
    zoomToSelection(_factor0, _factor1)
    {
        let st0 = this.factorToTimecode(_factor0);
        let st1 = this.factorToTimecode(_factor1);
        if( st1 < st0 ) [st1, st0] = [st0, st1];

        const tm = ( st0 + st1 ) / 2, dt = ( st1 - st0 ) / 60e3;

        // (the longest range at most: setRange)
        this.setRange(dt < 60 ? Math.ceil(dt) : 60 * ( TIME_RANGES.find(r => r.hours * 60 >= dt)?.hours ?? Infinity ), true, tm);

        this.writeLocalState();
    }
}
