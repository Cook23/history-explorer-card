
import "../deps/moment.js";
import "../deps/Chart.js";
import "../deps/chart-hec.js";
import "../deps/timeline.js";
import "../deps/md5.js"
import "../deps/FileSaver.js"

import { HistoryCSVExporter, KeptCSVExporter, StatisticsCSVExporter, EntitiesCSVExporter } from "./history-csv-exporter.js";
import { parseColor, buttonsColor, UI_COLOR_DEFAULTS } from "./history-default-colors.js";
import { setLanguage, i18n } from "./languages.js";
import { EntityStore } from "./history-entity-store.js";
import { CardConfig, namesGiven } from "./card-config.js";
import { CardTimeRange } from "./card-timerange.js";
import { CardHistory } from "./card-history.js";
import { CardGraphs } from "./card-graphs.js";
import { CardCharts } from "./card-charts.js";
import { CardOperations } from "./card-operations.js";
import { CardToolbar } from "./card-toolbar.js";
import { CardSelector } from "./card-selector.js";
import { CardDatasets } from "./card-datasets.js";
import { seriesOf, seriesOfGraphs, msOf } from "./history-series.js";
import { entryOf } from "./history-arrays.js";
import { CardGestures } from "./card-gestures.js";
import { CardMenus, watchDensity, repaintMagnifierStrokes, MENU_MAX_HEIGHT_VH } from "./card-menus.js";
import { CardStorage, localGestures, versionIsNew, unrecordedEntities } from "./card-storage.js";
import { CardValues } from "./card-values.js";
import { CardYaml } from "./card-yaml.js";
import { lookParts, OPTION_DEFAULTS, PERSISTENCE_CATEGORIES, UI_PLACES, CARD_SETTINGS, TOOLBARS } from "./history-options.js";
import { GESTURE_SETTINGS, clampGesture, applyGestures } from "./gesture-settings.js";
import "./history-info-panel.js"
import { Version } from "./version.js";
import { perf } from "./card-perf.js";
import { listenStates } from "./live-states.js";
import { shownTimeZone, showTimesIn } from "./time-zone.js";
import { TRY_AGAIN_MS, pauseAfter, askWithoutPause } from "./ha-requests.js";

// --------------------------------------------------------------------------------------
// Internal card representation and instance state
// --------------------------------------------------------------------------------------

export class HistoryCardState {

    constructor()
    {

        this.colorMap = new Map();
        this.stateTexts = new Map();
        this.stateMap = new Map();
        // (by entity, the states given before it's known which ones are recorded — see _seeState)
        this._seen = new Map();

        this.csvExporter = new HistoryCSVExporter();
        this.keptExporter = new KeptCSVExporter();
        this.statsExporter = new StatisticsCSVExporter();
        this.entitiesExporter = new EntitiesCSVExporter();


        this.ui = {};
        this.ui.dateSelector  = [];
        this.ui.rangeSelector = [];
        this.ui.zoomButton    = [];
        this.ui.inputField    = [];
        this.ui.darkMode      = false;
        this.ui.hideHeader    = false;
        this.ui.hideSelector  = false;
        this.ui.stickyTools   = 0;
        this.ui.wideInterval  = false;

        this.i18n = {};
        this.i18n.valid                = false;
        this.i18n.styleTimeTicks       = '';
        this.i18n.styleDateTicks       = '';
        this.i18n.styleTimeTooltip     = '';

        this.pconfig = {};
        this.pconfig.graphs               = {};
        this.pconfig.groups               = {};
        this.pconfig.nextDefaultColor     = 0;
        this.pconfig.entities             = [];
        // Every change to pconfig.entities goes through the store (history-entity-store.js)
        this.store                        = new EntityStore(this.pconfig);
        this.pconfig.infoPanelConfig      = null;
        this.pconfig.defaultInfoPanel     = undefined;
        this.pconfig.gestures             = {};

        this._requests = [];     // the requests to Home Assistant under way (card-history.js _ask)

        this.state = {};
        this.state.drag          = false;
        this.state.updateCanvas  = null;
        this.state.loading       = false;
        this.state.zoomMode      = false;
        // (the magnifier's mode: what the elastic box zooms — 'x' the time, 'y' the Y axes, 'xy' both)
        this.state.zoomBox       = OPTION_DEFAULTS.defaultMagnifierMode;
        // (the entities the selector lists: those Home Assistant records only, or all — see setRecordedOnly)
        this.state.recordedOnly  = OPTION_DEFAULTS.recordedEntitiesOnly;
        // (the statistics export menu's period)
        this.state.exportStatsPeriod = OPTION_DEFAULTS.csv.statisticsPeriod;
        this.state.autoScroll    = false;
        // (see card-timerange.js _settleWindow: nothing after the window — '>' greyed —; the time
        // shown after the present, kept in real time)
        this.state.nothingAfter  = false;
        this.state.realTimeGap   = 0;

        this._drag = null;   // label or graph being dragged (_onDragStart)
        this._lastBuildMs = 0;   // what drawing the graphs again last took (scheduleAutoRefresh)
        this._timers = new Map();   // the timers waiting (see later)

        // (the time range, in minutes; the time labels' step each graph was drawn with, by its options:
        // card-timerange.js)
        this.activeRange = { minutes: 24 * 60 };
        this._timeTicksApplied = new WeakMap();

        this.id = "";

        this.graphs = [];

        this.g_id = 0;

        this.cacheSize = 365 + 1;
        this.cache = null;

        this._hass = null;
        this._this = null;
        this.contentValid = false;
        this.entitiesPopulated = false;
        this.lastWidth = 0;

        this.databaseCallback = null;
    }

    // An element of the card by its id
    byId(id)
    {
        return this._this?.querySelector('#' + id) ?? null;
    }

    // The window shown: its start and its end (ms)
    windowTimes()
    {
        return [msOf(this.startTime), msOf(this.endTime)];
    }

    // --------------------------------------------------------------------------------------
    // Color queries
    // --------------------------------------------------------------------------------------

    // Dark or light: Home Assistant's theme (or a dark background behind the card), unless
    // uimode says
    applyTheme(darkBackground = false)
    {
        this.ui.darkMode = this.themeIsDark(darkBackground);
    }

    // The colors of a graph of options config — its labels', its grid lines', its cursor line's, its
    // interval selector's (uiColors, else dark or light mode's; the cursor line's: the grid lines')
    graphColors(config)
    {
        const _theme = this.ui.darkMode ? 'dark' : 'light';
        const gridLines = parseColor(config.gridLinesColor ?? UI_COLOR_DEFAULTS.gridLines[_theme]);
        return { labels: parseColor(config.labelsColor ?? UI_COLOR_DEFAULTS.labels[_theme]), gridLines, cursorLine: parseColor(config.cursorLineColor) ?? gridLines,
                 closeButton: parseColor(config.closeButtonColor ?? UI_COLOR_DEFAULTS.closeButton) };
    }

    // Dark or not: Home Assistant's theme (or a dark background behind the card), unless
    // uimode says
    themeIsDark(darkBackground = false)
    {
        const P = this.pconfig;
        if( P.uimode === 'dark' ) return true;
        if( P.uimode === 'light' ) return false;
        return !!( this._hass.selectedTheme?.dark || this._hass.themes?.darkMode ) || darkBackground;
    }

    // Is the card's background dark (its mean channel at most 100)? — a dark theme Home
    // Assistant doesn't say is
    _darkBackground()
    {
        const bgcol = getComputedStyle(this.byId('maincard')).backgroundColor.match(/^rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
        return !!( bgcol && bgcol.length == 4 && (((+bgcol[1]) + (+bgcol[2]) + (+bgcol[3])) / 3 <= 100) );
    }

    // Home Assistant's theme switched (dark ↔ light) once the graphs are shown — the card's
    // (darkBackground: its background dark), the info panel's: their colors — labels, grid,
    // cursor line, states — those of the new one, every graph given them in place (restyleGraphs)
    followTheme(darkBackground = false)
    {
        if( this.themeIsDark(darkBackground) === this.ui.darkMode ) return;
        this.applyTheme(darkBackground);
        this.restyleGraphs(this.graphs);
    }

    // --------------------------------------------------------------------------------------
    // Card content
    // --------------------------------------------------------------------------------------

    async createContent()
    {
        // Initialize the content if it's not there yet.
        if( !this.contentValid ) {

            this.contentValid = true;
            // (its steps timed while the performance test records, from when it was made: its
            // width known, its toolbar, its saved state read, its graphs built, drawn)
            let _t = this._madeAt ?? performance.now();
            const _step = step => { const n = performance.now(); perf.add('card', n - _t, { step, card: this.cid }); _t = n; };
            _step('width');

            for( const i of TOOLBARS )
                this.insertUIHtmlText(i);

            this.applyTheme(this._darkBackground());
            // (the card's background changing in a fade when the theme switches — Home
            // Assistant's ha-card: transition all 0.3 s —: read again once at its color, the
            // frame after the switch finding it still dark, see followTheme)
            this.byId('maincard')?.addEventListener('transitionend', e => {
                if( e.target.id === 'maincard' && /background/.test(e.propertyName) && this.contentValid ) this.followTheme(this._darkBackground());
            });

            this.clearGraphs();

            this.resizeSelector();

            for( const i of TOOLBARS ) this.wireToolbar(i);

            _step('toolbar');
            await this.readLocalState();
            _step('saved state');
            // (the info panel's switch as read: the options menu shows it)
            this.refreshOptionsMenus();

            // (the time window known before the graphs are built: their time axis has it
            // from the first drawing — without it, it spans the data, ticked for the
            // window's range: thousands of labels over each other until the window is set)
            this.setEndWindow();

            // Every graph (static and dynamic) built from the entity list
            this.buildGraphsFromStore();
            _step('graphs built');

            // (the entity selector's list built once the card is drawn: until then its field
            // reads "Loading…", sized as the list needed the last time — savedSelectorWidths)
            requestAnimationFrame(() => setTimeout(() => this.requestEntityCollection(), 0));

            this.today();
            _step('drawn');

            // (laid out again with its size, the window's and its text's — the content's own: the one of
            // a content made before stopped, see letGo)
            this._layoutWatch?.();
            this._layoutWatch = this.watchLayout();

            // Update the info panel config in the browser local storage to sync with the YAML
            this.writeInfoPanelConfig();

            // (the magnifiers' strokes a whole number of the screen's pixels: given again when its
            // density changes — the content's own, as above)
            this._densityWatch?.();
            this._densityWatch = watchDensity(() => repaintMagnifierStrokes(this._this));

            // Set auto refresh interval, if any (the content's own, as above)
            if( this.pconfig.refreshInterval ) this.every('refreshInterval', this.pconfig.refreshInterval * 1000, () => this.refresh());

        }
    }

    // The card let go — off the page for good, see HistoryExplorerCard disconnectedCallback —:
    // what its content started stopped (its timers, its modes, its observers), its graphs' charts
    // destroyed — nothing of it left running. What waited to be saved is
    letGo()
    {
        if( this.isWaiting('save') ) this.writeLocalState();
        this.endCut();
        this.endZoomMode();
        for( const name of [...this._timers.keys()] ) this.stopTimer(name);
        this._timers = null;
        this._densityWatch?.(); this._densityWatch = null;
        this._layoutWatch?.(); this._layoutWatch = null;
        this.clearGraphs();
        this.stopWatchingShown();
        this.stopClosingPointedOut();
        this.contentValid = false;
    }

    // --------------------------------------------------------------------------------------
    // The card's timers: started and stopped here only, each by its name — started again, the
    // one waiting under that name replaced —, all stopped by letGo, none started after it
    // --------------------------------------------------------------------------------------

    // fn once, ms from now
    later(name, ms, fn)
    {
        this._startTimer(name, fn, f => { const id = setTimeout(f, ms); return () => clearTimeout(id); });
    }

    // fn once, at the page's next frame
    onFrame(name, fn)
    {
        this._startTimer(name, fn, f => { const id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); });
    }

    // fn once, when the page is free, max ms from now at the latest (a browser that can't tell:
    // a frame later)
    whenFree(name, max, fn)
    {
        if( typeof window.requestIdleCallback !== 'function' ) return this.later(name, 16, fn);
        this._startTimer(name, fn, f => { const id = window.requestIdleCallback(f, { timeout: max }); return () => window.cancelIdleCallback(id); });
    }

    // fn every ms, until stopped
    every(name, ms, fn)
    {
        this.stopTimer(name);
        if( !this._timers ) return;
        const id = setInterval(fn, ms);
        this._timers.set(name, () => clearInterval(id));
    }

    // Let go (letGo): nothing of it runs any more
    isLetGo()
    {
        return !this._timers;
    }

    // Is a timer of that name waiting?
    isWaiting(name)
    {
        return !!this._timers?.has(name);
    }

    stopTimer(name)
    {
        this._timers?.get(name)?.();
        this._timers?.delete(name);
    }

    _startTimer(name, fn, start)
    {
        this.stopTimer(name);
        this._timers?.set(name, start(() => { this._timers.delete(name); fn(); }));
    }

    updateContent()
    {
        if( !this.contentValid ) {
            let width = this.cardWidth();
            if( width > 0 && namesGiven(this._hass) ) {
                this.stopTimer('width');
                // (an error: made again later, never left half made — see buildAgain)
                const _card = this._this;
                this.createContent().then(() => { _card.failures = 0; }, e => {
                    console.error('history-explorer-card createContent error:', e);
                    if( !this.contentValid ) return;
                    _card.failures++;
                    this.later('buildAgain', pauseAfter(_card.failures, TRY_AGAIN_MS), () => _card.buildAgain());
                });
            }
        }
    }

    // --------------------------------------------------------------------------------------
    // Localization
    // --------------------------------------------------------------------------------------

    initLocalization()
    {
        if( this.i18n.valid ) return;

        let locale = this._hass.language || 'en-GB';

        showTimesIn(shownTimeZone(this._hass));
        // (the default title in the user's language: "(new)" translated)
        if( this.ui.defaultTitle && versionIsNew ) this.byId('maincard')?.setAttribute('header', defaultTitle());

        this.ui.wideInterval = ['da', 'nl', 'sv', 'sk', 'ru'].includes(locale);

        const ds = getLocalizedDateString(locale, { dateStyle: 'medium' });
        const dt = ( ds[0] == 'D' ) ? 'D MMM' : 'MMM D';
        this.i18n.styleDateTicks = dt;
        this.i18n._styleDateLong = ds;
        this.i18n._styleDateShort = dt;

        if( this._hass.locale?.time_format === '24' ) locale = 'en-GB';
        if( this._hass.locale?.time_format === '12' ) locale = 'en-US';
        // (mini-graph-card's hour24: the 24-hour clock, or the 12-hour one — not set: Home
        // Assistant's own setting)
        if( this.pconfig.hour24 === true ) locale = 'en-GB';
        if( this.pconfig.hour24 === false ) locale = 'en-US';

        this.i18n.styleTimeTicks = getLocalizedDateString(locale, { timeStyle: 'short' });
        this.i18n.styleTimeTooltip = getLocalizedDateString(locale, { timeStyle: 'medium' });

        this.i18n.valid = true;
    }

    // --------------------------------------------------------------------------------------
    // On demand refresh handling
    // --------------------------------------------------------------------------------------

    // Home Assistant pushed new states: if a shown entity changed, its current value is
    // updated at once (handleChangedEntities) and the recent history refreshed, paced
    // (scheduleAutoRefresh) — for the card and the info panel alike
    onStatesChanged()
    {
        if( !this.contentValid || !this.handleChangedEntities() ) return;
        if( this.pconfig.refreshEnabled )
            this.scheduleAutoRefresh();
    }

    handleChangedEntities()
    {
        let changed = false;

        for( let g of this.graphs ) {
            // (each one looked at: its state a row of its history)
            if( !g.entities.filter(e => this._seeState(e.entity)).length ) continue;
            changed = true;
            // (the values now: in the legend — each entity's own showCurrentValues — and over the graph)
            this.refreshCurrentValues(g);
        }
        // (an entity giving a shown entity its color: looked at as the others — that curve changes too)
        for( const id of this.optionSeriesIds() ) if( this._seeState(id) ) changed = true;

        return changed;
    }

    // The state of series id Home Assistant gives now, looked at: new to the card — a time
    // (last_changed) it hadn't seen —, a row of its history (addLiveState); whether it changed
    // since the card last looked (none yet: no). Not known yet whether its entity is recorded: its
    // state put aside, for the page to keep (card-selector.js listenUnrecorded)
    _seeState(id)
    {
        const _s = this.stateOf(id), lc = _s?.last_changed, _changed = this.stateMap.has(id) && lc != this.stateMap.get(id);
        if( _s && lc != this.stateMap.get(id) ) {
            const { entity } = seriesOf(id);
            if( !this._recorded ) entryOf(this._seen, entity, () => []).push(this._hass.states[entity]);
            this.addLiveState(id, lc, _s.state);
        }
        this.stateMap.set(id, lc);
        return _changed;
    }

    // The states of the shown entities a request asks — those giving a curve its color too —,
    // looked at when it's sent (_seeState): a change after it — one it can't bring — seen as a
    // change
    noteAskedStates(request)
    {
        const _ids = new Set(request.entity_ids ?? request.statistic_ids ?? []);
        for( const id of [...seriesOfGraphs(this.graphs), ...this.optionSeriesIds()] ) if( _ids.has(seriesOf(id).entity) ) this._seeState(id);
    }

}

// HistoryCardState's methods are spread over several files by role (see each file's
// header) — added to it here, as if written in the class itself
for( const part of [CardConfig, CardTimeRange, CardHistory, CardGraphs, CardCharts, CardOperations, CardDatasets, CardToolbar, CardSelector, CardGestures, CardMenus, CardStorage, CardValues, CardYaml] )
    for( const name of Object.getOwnPropertyNames(part.prototype) )
        if( name !== 'constructor' )
            Object.defineProperty(HistoryCardState.prototype, name, Object.getOwnPropertyDescriptor(part.prototype, name));

// --------------------------------------------------------------------------------------
// Get time and date formating strings for a given locale
// --------------------------------------------------------------------------------------

function isSingleSymbol(s)
{
    return s.length == 1 && s[0].toLowerCase() == s[0].toUpperCase();
}

function getLocalizedDateString(locale, style)
{
    let s = new Intl.DateTimeFormat(locale, style).formatToParts();

    return s.map(part => {
        switch( part.type ) {
            case 'year': return 'YYYY';
            case 'month': return 'MMM';
            case 'day': return 'D';
            case 'hour': return ( s.findIndex((e) => e.type == 'dayPeriod') >= 0 ) ? 'h' : 'HH';
            case 'minute': return 'mm';
            case 'second': return 'ss';
            case 'dayPeriod': return 'a';
            default: return ( ['.', ',', '/', '-'].includes(part.value) || !isSingleSymbol(part.value) ) ? ' ' : part.value;
        }
    }).join("");
}

// --------------------------------------------------------------------------------------
// Main card custom HTML element
// --------------------------------------------------------------------------------------

var gcid = 0;

// The cards off the page, drawn, by what they are (pageKey: name and YAML) — [{ el, tid }]: a
// card made again on the page takes back the content of one (see _takeBack), until
// PAGE_CARD_KEPT_MS after it left
const PAGE_CARDS = new Map(), PAGE_CARD_KEPT_MS = 10 * 60e3;

// The card's title, unless the YAML gives one: its version — "(new)" after it the first time
// this device runs it (see card-storage.js versionIsNew), in the user's language once known
const defaultTitle = () => `History explorer v${Version}` + ( versionIsNew ? ` (${i18n('ui.label.new_version')})` : '' );

class HistoryExplorerCard extends HTMLElement
{
    instance = null;
    configSet = false;
    yamlConfig = null;
    // (Home Assistant's theme as the last hass said it — see set hass)
    _theme = undefined;

    // (the card off the page — Home Assistant drawing the dashboard again, another view —, or
    // back on it: its cache kept for a card made again meanwhile, see card-history.js)
    disconnectedCallback()
    {
        document.removeEventListener('visibilitychange', this._onVisible);
        window.removeEventListener('dialog-closed', this._onDialogClosed);
        perf.add('card', 0, { step: 'off the page', card: this.instance?.cid });
        this.instance?.leavePage();
        // (let go PAGE_CARD_KEPT_MS later, unless back on the page or taken back meanwhile — see _letGo)
        clearTimeout(this._letGoTid);
        this._letGoTid = setTimeout(() => this._letGo(), PAGE_CARD_KEPT_MS);
        // (drawn: kept for a card made again on the page with the same name and YAML — it
        // takes this one's content as it is, see InitWithConfig)
        if( !this.instance?.contentValid ) return;
        const k = this.instance.pageKey, l = PAGE_CARDS.get(k) ?? [];
        if( !l.includes(this) ) PAGE_CARDS.set(k, [...l, this]);
    }

    connectedCallback()
    {
        // (its width never given by its content — its graphs' canvases, its field, sized in px —,
        // only by what holds it: in a grid or a flex (a layout card's, custom:grid-layout), an
        // element is no narrower than its content — Home Assistant's card wrapper, hui-card,
        // there, around the card —, so the card would follow a wider screen and never a
        // narrower one; contained in its width, it adds none to what holds it)
        this.style.display = 'block';
        this.style.contain = 'inline-size';
        // (for a browser without that containment: no least width)
        this.style.minWidth = '0';
        this._keepEditorRoom();
        clearTimeout(this._letGoTid);
        // (made off the page: built now — or the card it replaces, off the page by now, taken back)
        this._buildPending();
        perf.add('card', 0, { step: 'on the page', card: this.instance?.cid });
        this.instance?.backOnPage();
        // (the page back in front — the app back from the background —: the card shown again)
        this._onVisible ??= () => { if( document.visibilityState === 'visible' ) { askWithoutPause(); this.instance?.shownAgain(); } };
        document.addEventListener('visibilitychange', this._onVisible);
        // (Home Assistant's entity dialog closed — its frontend's ha-more-info-dialog tells it on
        // window, dialog-closed —: back from it, the card shown again if it opened it, see
        // card-gestures.js entityInfoClosed)
        this._onDialogClosed ??= ev => { if( ev.detail?.dialog === 'ha-more-info-dialog' ) this.instance?.entityInfoClosed(); };
        window.addEventListener('dialog-closed', this._onDialogClosed);
        // (back itself: no longer for a card made again)
        this._leavePageCards();
    }

    // (no longer among the cards off the page a card made again can take back)
    _leavePageCards()
    {
        const k = this.instance?.pageKey, l = PAGE_CARDS.get(k);
        if( !l?.includes(this) ) return;
        if( l.length > 1 ) PAGE_CARDS.set(k, l.filter(y => y !== this)); else PAGE_CARDS.delete(k);
    }

    // The card off the page for good (PAGE_CARD_KEPT_MS): its content let go — nothing of it left
    // running (letGo) —, made again from its YAML should it come back on the page, at once, with the
    // last states it was given (_pendingHass): Home Assistant may give no other for long, its
    // connection lost while the device was asleep
    _letGo()
    {
        this._leavePageCards();
        this._pendingHass = this.instance?._hass ?? this._pendingHass;
        this.instance?.letGo();
        this.instance = null;
        if( this.config ) this.configSet = true;
    }

    // How many times its content failed to be made, one after the other
    failures = 0;

    // The card made again from its YAML, at once
    buildAgain()
    {
        this._letGo();
        this._buildPending();
    }

    // The card built with the states it was given before (_pendingHass), if any
    _buildPending()
    {
        const _hass = this._pendingHass;
        this._pendingHass = null;
        if( _hass ) this.hass = _hass;
    }

    // A card of the same name and YAML (key) off the page, drawn (see disconnectedCallback):
    // its content moved into this one — its graphs as they are, drawn, its cache, its state —,
    // nothing built or drawn again, its width not waited for → whether one was taken
    _takeBack(key)
    {
        const l = PAGE_CARDS.get(key), x = l?.find(y => !y.isConnected && y.instance?.contentValid);
        if( !x ) return false;
        clearTimeout(x._letGoTid);
        x._leavePageCards();
        const _t = performance.now();
        this.instance = x.instance;
        x.instance = null;
        this.replaceChildren(...x.childNodes);
        this.instance._this = this;
        this.instance.backOnPage();
        // (timed while the performance test records: its graphs moved here, then shown — the
        // page's first frame after it)
        const _cid = this.instance.cid;
        perf.add('card', performance.now() - _t, { step: 'taken back', card: _cid });
        if( perf.on ) requestAnimationFrame(() => perf.add('card', performance.now() - _t, { step: 'first frame after it', card: _cid }));
        this._tookBack = true;
        return true;
    }

    // Whether the card is in Home Assistant's card editor's window: one of its parents, through
    // the shadow roots, is it (the preview Home Assistant gives a card isn't enough: true too on
    // the dashboard while it's edited — hui-view.ts, hui-section.ts, hui-panel-view.ts)
    _inCardEditor()
    {
        for( let n = this.parentNode ?? this.getRootNode()?.host; n; n = n.parentNode ?? n.host )
            if( n.localName === 'hui-dialog-edit-card' ) return true;
        return false;
    }

    // The room under the card in the card editor's window, on or off, for its menus and the
    // entity selector's lists to open in: the preview there scrolls, and is no higher than the
    // card when its YAML is short — a menu that doesn't fit in it closes at once (card-menus.js
    // followAnchor); on the dashboard being edited, none: nothing cuts the card there
    _keepEditorRoom()
    {
        const on = this._inCardEditor();
        this.style.paddingBottom = on ? MENU_MAX_HEIGHT_VH + 'vh' : '';
    }

    // Whenever the state changes, a new `hass` object is set. Use this to update your content.
    set hass(hass)
    {
        // (a card made, not on the page yet — Home Assistant makes the new one before it takes
        // the one it replaces off the page —: nothing built until it's put on the page, where
        // it takes the one it replaces back, see connectedCallback)
        if( this.configSet && !this.instance && !this.isConnected ) { this._pendingHass = hass; return; }
        if( this.configSet ) {
            this.configSet = false;
            this.InitWithConfig(hass);
        }

        if( !this.instance ) return;

        this.instance._this = this;
        // (Home Assistant's theme switched, dark ↔ light: followed once its colors are on the
        // page — the next frame)
        const _theme = `${hass.selectedTheme?.dark}|${hass.themes?.darkMode}`;
        if( this._theme !== undefined && _theme !== this._theme ) requestAnimationFrame(() => this.instance?.contentValid && this.instance.followTheme(this.instance._darkBackground()));
        this._theme = _theme;
        // (the time zone of the user's profile changed: made again in it)
        const _tz = shownTimeZone(hass), _was = this._tz;
        this._tz = _tz;
        if( _was !== undefined && _tz !== _was ) { this.instance._hass = hass; return void this.buildAgain(); }
        // (Home Assistant's connection back)
        if( hass.connected && this.instance._hass.connected === false ) askWithoutPause();
        this.instance._hass = hass;
        // (WORKAROUND: Home Assistant's clock told by its states — BRANCH.md, Workarounds)
        this.instance.noteHaClock(hass);
        // (a card taken back: what came while it was off the page asked, as a refresh does —
        // the same one as for the states changed meanwhile, see scheduleAutoRefresh: one refresh)
        if( this._tookBack ) { this._tookBack = false; this.instance.scheduleAutoRefresh(); }

        if( !this.instance.i18n.valid )
            this.instance.initLocalization();

        if( !this.instance.contentValid && !this.instance.isWaiting('width') )
            this.instance.every('width', 100, () => this.instance.updateContent());

        this.instance.onStatesChanged();

    }

    set panel(panel)
    {
        this.setConfig(panel.config);
    }

    // The user supplied configuration. Throw an exception and Lovelace will render an error card.
    setConfig(config)
    {
        // (look: a set of options given at once — see history-options.js)
        this.config = lookParts(config).card;
        // (as written — what the YAML export compares with, see card-yaml.js)
        this.yamlConfig = config;
        this.configSet = true;
    }

    InitWithConfig(hass)
    {
        const config = this.config, _id = config.cardName ?? 'default';
        // (what the card is: its name and its YAML — its cache on the page, see card-history.js initCache)
        const _pageKey = _id + ' ' + JSON.stringify(config);

        // (a card made again — Home Assistant drawing the dashboard again —: the one it
        // replaces taken back, if it was drawn)
        if( !this.instance && this._takeBack(_pageKey) ) return;

        if( !this.instance )
            this.instance = new HistoryCardState();

        this.instance._hass = hass;
        // (before the configuration: a color's name in it is read in the card's language)
        setLanguage(hass.language);

        this.instance.g_id = 0;

        this.instance.pconfig.graphs = {};
        this.instance.pconfig.groups = {};

        this.instance.applyConfig(config);

        const _graphs = this.instance.yamlGraphs(config);
        if( _graphs )
            this.instance.buildGraphListFromConfig(_graphs);

        // (the card's own: what's saved and how, the info panel)
        this.instance.pconfig.yamlDefaultTimeRange =   config.defaultTimeRange;
        this.instance.pconfig.yamlSettings = Object.fromEntries(Object.values(CARD_SETTINGS).map(({ option, yaml }) => [option, yaml ? yaml(config) : config[option]]));
        this.instance.pconfig.enableMultidevicePersistence = this.instance.normalizePersistenceCategories(config.enableMultidevicePersistence, PERSISTENCE_CATEGORIES, 'enableMultidevicePersistence');
        this.instance.pconfig.enablePersistence = this.instance.normalizePersistenceCategories(config.enablePersistence, PERSISTENCE_CATEGORIES, 'enablePersistence');

        this.instance.pconfig.infoPanelConfig = config.infoPanel;
        this.instance.pconfig.defaultInfoPanel = config.defaultInfoPanel;
        // (the gesture thresholds: super-global, see gesture-settings.js)
        this.instance.pconfig.gestures = Object.fromEntries(Object.keys(GESTURE_SETTINGS)
            .map(k => [k, clampGesture(k, config.gestures?.[k])]).filter(([k, v]) => v !== undefined));

        this.instance.id = _id;
        this.instance.pageKey = _pageKey;
        this.instance.cid = gcid++;
        this.instance._madeAt = performance.now();
        perf.add('card', 0, { step: 'made', card: this.instance.cid });

        this.instance.contentValid = false;
        this.instance.entitiesPopulated = false;

        const header = config.header || defaultTitle();
        this.instance.ui.defaultTitle = !config.header;
        const bgcol = buttonsColor(config.uiColors);

        const _layout = k => UI_PLACES[config.uiLayout?.[k]] ?? UI_PLACES[OPTION_DEFAULTS.uiLayout[k]];
        const tools = _layout('toolbar');
        const selector = _layout('selector');
        this.instance.ui.stickyTools = _layout('sticky');
        this.instance.ui.hideSelector = selector === 0;

        const invertZoom = config.uiLayout?.invertZoom === true;

        // (the entity selector in the theme's colors — the browser's own white field glared on
        // a dark theme — or in uiColors.selector)
        const inputStyle = config.uiColors?.selector ? `style="color:var(--primary-text-color);background-color:${config.uiColors.selector};border:1px solid black;"`
                         : `style="color:var(--primary-text-color);background-color:var(--card-background-color);border:1px solid var(--secondary-text-color,#888);border-radius:2px"`;

        this.instance.ui.hideHeader = header === 'hide';

        // Generate card html

        // Header
        // (without a title, what comes first clear of the card's top edge and its rounded corners)
        let html = `
            <ha-card id="maincard" header="${this.instance.ui.hideHeader ? '' : header}">
            <div id='graphlist' class='card-content' style='margin-top:0px;padding:${this.instance.ui.hideHeader ? 8 : 0}px 0 8px;'>
            ${this.instance.addUIHtml(tools & 1, selector & 1, bgcol, inputStyle, invertZoom, 0)}
            ${selector & 1 ? '' : this.instance.menusOnlyHtml()}
        `;

        // Footer
        // Note: graph canvas elements are created dynamically by addGraphToCanvas (static and dynamic unified)
        html += `
            ${this.instance.addUIHtml(tools & 2, selector & 2, bgcol, inputStyle, invertZoom, 1)}
            </div>
            </ha-card>
        `;

        this.innerHTML = html;
    }

    // The height of your card. Home Assistant uses this to automatically distribute all cards over
    // the available columns.
    getCardSize()
    {
        return 3;
    }

    static getStubConfig()
    {
        return { "cardName": "historycard-" + Math.floor(Math.random() * 99999999 + 1) };
    }

}

// This file, told by its URL (the page's resources), asked again as a check (no-cache: not sent when it
// is the same): Home Assistant lets a browser keep it a month — a new version is then there the next
// time the page is loaded, its URL the same (frontend: extra_module_url)
function checkOwnFile()
{
    for( const url of new Set(performance.getEntriesByType('resource').map(e => e.name).filter(u => /\/history-explorer-card\.js(\?|$)/.test(u))) )
        fetch(url, { cache: 'no-cache' }).catch(() => {});
}

// Home Assistant's connection, given by its frontend on window (core.ts) — or not yet, its core and
// this file loaded side by side: then told to hassConnectionReady, its app's own (home-assistant.ts),
// told first → a promise of { conn }
const haConnection = () => window.hassConnection ?? new Promise(res => {
    const _app = window.hassConnectionReady;
    window.hassConnectionReady = c => { _app?.(c); res(c); };
});

// The gesture settings of this device given to Chart.js, before any chart exists
applyGestures(localGestures());

console.info(`%c HISTORY-EXPLORER-CARD %c Version ${Version}`, "color:white;background:blue;font-weight:bold", "color:black;background:white;font-weight:bold");

// (this file may run twice — as a dashboard resource and through frontend: extra_module_url,
// from two URLs: the element is defined once)
if( !customElements.get('history-explorer-card') ) {
    customElements.define('history-explorer-card', HistoryExplorerCard);
    // (the cards' entities not recorded listened to at once, on any page)
    haConnection().then(({ conn }) => listenStates(conn, unrecordedEntities()), () => {});
    checkOwnFile();
}

window.customCards = window.customCards || [];
if( !window.customCards.some(c => c.type === 'history-explorer-card') )
    window.customCards.push({ type: 'history-explorer-card', name: 'History Explorer Card', preview: false, description: 'An interactive history viewer card'});
