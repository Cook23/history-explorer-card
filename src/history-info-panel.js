
import { defaultGood, defaultInactiveLight, defaultInactiveDark, stateColors, stateColorsDark, buttonsColor } from "./history-default-colors";
import { HistoryCardState } from "./history-explorer-card";
import { domainOf } from "./history-series.js";
import { getDeviceClassPure, isNumericPure } from "./card-config.js";
import { curveMenuHtml, intervalMenuHtml } from "./card-menus.js";
import { timeButtonsHtml, rangeControlsHtml } from "./card-toolbar.js";
import { i18n } from "./languages.js";
import { infoPanelData, fetchInfoPanelData, takeInfoLook } from "./card-storage.js";

// The room between the graph's right edge and the dialog's (#341): never past it — a negative
// margin cut the graph on an iPad —, never right on it — clear of the edge on Safari, set back
// a little from the toolbar's blue box; small, added to Home Assistant's own
const PANEL_GRAPH_RIGHT_MARGIN_PX = 2;

// --------------------------------------------------------------------------------------
// Clone of lit html(), don't want to pull in the entire framework
// --------------------------------------------------------------------------------------

const litHtml = (g) => {
    return (s, ...v) => {
        return {
            _$litType$ : g,
            strings : s,
            values: v
        };
    }
};

const html = litHtml(1);


// --------------------------------------------------------------------------------------
// HA history more info panel override
//
// The history of Home Assistant's entity dialog (ha-more-info-history) is hooked as soon as
// this file runs — by a dashboard showing a card, or earlier on any page through
// `frontend: extra_module_url` — and stays hooked: whether the panel replaces Home
// Assistant's own history is decided at each render, from what the card saves
// (card-storage.js infoPanelData: present = on, with the panel's config), or, on a browser
// where the card never ran, from the same data in Home Assistant's user data
// (fetchInfoPanelData).
// --------------------------------------------------------------------------------------

let hec_panel = {};
    hec_panel.config = null;
    hec_panel.show = undefined;
    hec_panel.entity = null;

// Is the panel on? Its config read along (hec_panel.config)
function panelEnabled()
{
    const data = infoPanelData();
    if( data ) hec_panel.config = data.config;
    return !!data;
}

// Nothing saved in this browser: what Home Assistant's user data says, asked once per page
// (whichever copy of this file asks); on, it's saved here and the dialog rendered again
function fetchPanelState(el)
{
    fetchInfoPanelData(el.hass, () => el.requestUpdate?.());
}

function hxHookInfoPanel()
{
    let __fn = customElements.get("ha-more-info-history");
    // (hooked once: another copy of this file — loaded from another URL — leaves it as it is;
    // hooking it twice would make _oldUpdated call itself)
    if( !__fn || __fn.prototype._hxInfoPanelHooked ) return;
    __fn.prototype._hxInfoPanelHooked = true;

    __fn.prototype._databaseCallback = function(valid)
    {
        if( hec_panel.show === undefined ) {

            hec_panel.show = valid;

            if( !valid ) {
                let selector = this.shadowRoot.querySelector('#maincard');
                if( selector )
                    selector.style.display = 'none';
            }

        }
    }

    __fn.prototype._setEntityOptions = function(instance)
    {
        const entity_id = this.entityId;

        const entityOptions = instance.getEntityOptions(entity_id);

        // Opened from a card's curve: shown as it looks there — its type, its color, its fill,
        // its line, its points, its extremes (keepInfoLook) —, else as the panel's options say
        const _look = takeInfoLook(entity_id) ?? {};

        // Make sure the panel always starts with the same default graph color
        instance.pconfig.nextDefaultColor = 0;

        // Unified pipeline — static graph = dynamic graph with isStatic:true
        instance.pconfig.graphs = {};
        instance.pconfig.groups = {};
        instance.pconfig.graphs[instance.g_id] = {
            title          : undefined,
            showTimeLabels : entityOptions?.showTimeLabels,
            height         : entityOptions?.height,
            stacked        : entityOptions?.stacked,
            ylock          : entityOptions?.ylock,
        };

        // Not persisted (this panel has nothing to save) — same pconfig.entities shape as
        // history-explorer-card, just never written to storage. addGraph computes color,
        // fill, lineMode, scale, process, etc. itself (via its own getEntityOptions call)
        // and writes them into this same entry — the single source for entity
        // data, no separate copy. Its width: the curve's look, else entityOptions', else the
        // panel's default (1.001, given to applyConfig — the card's is 2.0).
        const _pcEntry = {
            entity   : entity_id,
            groupId  : instance.g_id,
            graphId  : instance.g_id,
            type     : _look.type,
            lineMode : _look.lineMode,
            interpolation : _look.interpolation,
            dashMode : _look.dashMode,
            showPoints : _look.showPoints,
            showMinMax : _look.showMinMax,
            width    : _look.width ?? entityOptions?.lineWidth,
            interval : entityOptions?.interval ?? null,
            isStatic : true,
        };
        instance.store.reset([_pcEntry]);

        instance.graphs = [];
        instance.addGraph(entity_id, { noAutoGroup: true, color: _look.color ?? entityOptions?.color, fill: _look.fill ?? entityOptions?.fill, isStatic: true,
                                       interval: entityOptions?.interval, groupId: instance.g_id, entry: _pcEntry });
    }

    __fn.prototype._injectHistoryExplorer = function(instance)
    {
        instance.initLocalization();

        // (always small by its room: its curve's tooltip as smallChartTooltip says, else its screen's)
        instance.infoPanel = true;

        // (the toolbar's buttons and range selector: the card's markup)
        const _dl = instance.byId('dl_0'), _dr = instance.byId('dr_0');
        if( _dl ) _dl.innerHTML = timeButtonsHtml(0);
        if( _dr ) _dr.innerHTML = rangeControlsHtml(0, hec_panel?.config?.uiLayout?.invertZoom === true);

        instance.insertUIHtmlText(0);

        instance.wireToolbar(0);

        const config = hec_panel.config ?? {};

        instance.g_id = 0;

        instance.stateColors = { ...stateColors };
        instance.stateColorsDark = { ...stateColorsDark };

        instance.stateColors['off']                      = defaultGood;
        instance.stateColors['binary_sensor.multiple']   = '#e5ad23';
        instance.stateColors['battery_charging.off']     = defaultInactiveLight;
        instance.stateColors['plug.off']                 = defaultInactiveLight;
        instance.stateColors['running.off']              = defaultInactiveLight;
        instance.stateColors['update.on']                = defaultInactiveLight;
        instance.stateColorsDark['battery_charging.off'] = defaultInactiveDark;
        instance.stateColorsDark['plug.off']             = defaultInactiveDark;
        instance.stateColorsDark['running.off']          = defaultInactiveDark;
        instance.stateColorsDark['update.on']            = defaultInactiveDark;

        // The configuration, read as the card reads its own — with the panel's own defaults,
        // and what the panel decides whatever its configuration says
        instance.applyConfig(config, {
            defaults: { cursorMode: 'hide', cursorTypes: ['all'], tooltipShowDuration: true, lineMode: 'lines', lineWidth: 1.001 },
            fixed: { labelsVisible: false, legendVisible: false, showCurrentValues: false, recordedEntitiesOnly: false,
                     filterEntities: null, excludeFilterEntities: null, combineSameUnits: false, timelineBarSpacing: 40,
                     // (no refresh.interval: the panel only lives while its dialog is open)
                     refreshInterval: undefined },
        });
        instance.statistics.force = undefined;

        instance.applyTheme();

        this._setEntityOptions(instance);

        // The curve menu — the "Curve ▾" link opens the same menu as the main card's,
        // conditioned identically (numeric entity state → full menu, otherwise not rendered)
        const _tf0 = instance.byId('tf_0');
        if( _tf0 ) {
            instance.ui.inputField[0] = _tf0;
            // (the card's menu markup, without what only the card offers)
            const _etw = instance.byId('etw_0');
            if( _etw ) _etw.innerHTML = curveMenuHtml(0, false) + intervalMenuHtml(0);
            instance.initEntityCurveMenu(0);
            _tf0.addEventListener('click', () => {
                const _g = instance.graphs[0];
                if( _g ) instance.showEntityCurveMenu(0, _g.entities[0].entity, _g, { from: 'panel', align: 'center' });
            });
        }

        instance.contentValid = true;

        instance.databaseCallback = this._databaseCallback.bind(this);

        instance.setTimeRangeFromString(instance.pconfig.defaultTimeRange);
        instance.setZoomBoxMode(instance.pconfig.defaultMagnifierMode, false);

        instance.today(false);

        // Apply correct toolbar layout (always layout C in info-panel — no selector)
        instance.resizeSelector();

        // (laid out again as the card is: its format follows the panel's width)
        let ro = new ResizeObserver(() => { instance.resize(); });
        ro.observe(instance.byId('maincard'));
    };

    function isExcluded(hass, entity_id)
    {
        if( hec_panel?.config?.exclude ) {
            return hec_panel.config.exclude[entity_id] ||
                   hec_panel.config.exclude[domainOf(entity_id)] ||
                   hec_panel.config.exclude[getDeviceClassPure(hass, entity_id)];
        }
        return false;
    }

    __fn.prototype._hxUpdated = function(changedProps)
    {
        if( !panelEnabled() ) return this._oldUpdated(changedProps);

        if( !this.hec_instance ) {

            hec_panel.show = undefined;

            this.hec_instance = new HistoryCardState();

            this.hec_instance._this = this.shadowRoot;
            this.hec_instance._hass = this.hass;
            // (Home Assistant's clock, as for the card: see card-history.js noteHaClock)
            this.hec_instance.noteHaClock(this.hass);

            this.hec_instance.version = this.hass.config.version.split('.').map(Number);

            if( isExcluded(this.hass, this.entityId) ) {
                return this._oldUpdated(changedProps);
            }

            this._injectHistoryExplorer(this.hec_instance);


        } else {

            // If the entity changed without reopening the popup, then create a new graph with new settings
            if( this._recreate ) {
                this._recreate = false;
                this._setEntityOptions(this.hec_instance);
                this.hec_instance.updateHistory();
            }

            // New states, as for the card
            this.hec_instance._hass = this.hass;
            this.hec_instance.noteHaClock(this.hass);
            // (Home Assistant's theme switched, dark ↔ light: its colors, the graph built again
            // in them — as the card's, see followTheme)
            this.hec_instance.followTheme();
            this.hec_instance.onStatesChanged();

        }
    };

    __fn.prototype._hxRender = function()
    {
        if( !panelEnabled() ) {
            fetchPanelState(this);
            return this._oldRender();
        }

        const entity_id = this.entityId;

        if( isExcluded(this.hass, entity_id) ) {
            return this._oldRender();
        }

        // (the curve menu offered as the card offers it — the rule of an entity's type: a state
        // class, a unit, or a number — see card-config.js isNumericEntity —; its place always there:
        // known a number once its history is read, its state telling nothing now)
        const _isNumeric = isNumericPure(this.hass, entity_id, this.hec_instance?.lastUsableState(entity_id));

        const bgcol = buttonsColor(hec_panel?.config?.uiColors);
        const tools = hec_panel?.config?.uiLayout?.toolbar != 'hide';

        if( hec_panel.entity !== this.entityId ) {
            hec_panel.entity = this.entityId;
            hec_panel.show = undefined;
            if( this.hec_instance ) this._recreate = true;
        }

        const i = 0;

        // The toolbar: the card's (its time buttons and zoom controls filled in by
        // _injectHistoryExplorer — this template renders no HTML string)
        if( tools ) {

            return html`
                <div id="maincard" style="display:${(hec_panel.show === false) ? 'none' : 'block'};margin-bottom: 16px">
                <div id="tb_${i}" style="position:relative;margin-left:0px;width:100%;min-height:30px;margin-bottom:10px;display:grid;grid-template-columns:auto 1fr auto;grid-template-areas:'dl sl dr';align-items:center;line-height:normal;">
                    <div id="dl_${i}" style="background-color:${bgcol};padding-left:5px;padding-right:5px;grid-area:dl;justify-self:start;"></div>
                    <div id="sl_${i}" style="text-align:center;grid-area:sl;justify-self:center;min-width:0;">
                        <span id="tf_${i}" style="display:${_isNumeric ? 'inline' : 'none'};cursor:pointer;text-decoration:underline;color:var(--primary-text-color);">${i18n('ui.menu.curve_label')}</span>
                        <div id="etw_${i}" style="display:contents"></div>
                    </div>
                    <div id="dr_${i}" style="background-color:${bgcol};padding-left:5px;padding-right:5px;grid-area:dr;justify-self:end;"></div>
                </div>
                <div id='graphlist' style='margin-right:${PANEL_GRAPH_RIGHT_MARGIN_PX}px'>
                </div>
                </div>
                `;

        } else {

            return html`
                <div id="maincard" style="display:${(hec_panel.show === false) ? 'none' : 'block'};margin-bottom: 16px">
                <div id='graphlist' style='margin-right:${PANEL_GRAPH_RIGHT_MARGIN_PX}px'>
                </div>
                </div>
                `;

        }
    };

    __fn.prototype._oldUpdated = __fn.prototype.updated;
    __fn.prototype._oldRender = __fn.prototype.render;
    __fn.prototype.updated = __fn.prototype._hxUpdated;
    __fn.prototype.render = __fn.prototype._hxRender;
}

customElements.whenDefined('ha-more-info-history').then(hxHookInfoPanel);

