// What the card keeps between sessions and devices: its local state, Home Assistant's
// user data and the YAML configuration, merged by the "last one to speak wins" rules
// (readLocalState / writeLocalState). Part of HistoryCardState (added to it in
// history-explorer-card.js).

import { i18n } from "./languages.js";
import { keyOf, repairedGroupIds, inYamlGroup, PLACEMENT_FIELDS } from "./history-entity-store.js";
import { GESTURE_SETTINGS, clampGesture, gestureSettings, applyGestures } from "./gesture-settings.js";
import { PERSISTENCE_CATEGORIES, ENTRY_OPTION_FIELDS, CURVE_TOOLTIP_FIELDS, listOf, namesOfField } from "./history-options.js";
import { Version } from "./version.js";

// --------------------------------------------------------------------------------------
// What is kept for the whole page — every card and the info panel, read before any card
// exists: the gesture settings, the info panel's switch and its config. On this device
// (localStorage) and in Home Assistant's user data (every device).
// --------------------------------------------------------------------------------------

const GESTURES_KEY = 'history-explorer-gestures';
// (the info panel's config, { enabled, config }: none when it's off)
const INFO_PANEL_KEY = 'history-explorer-info-panel';
// (Home Assistant only: the switch { enabled }, and the registry of the cards' defaultInfoPanel)
const INFO_PANEL_SWITCH_KEY = 'history-explorer-infopanel-enabled';

const _readLocal = key => { try { return JSON.parse(window.localStorage.getItem(key)); } catch(e) { return null; } };

// --------------------------------------------------------------------------------------
// What the card keeps on this device is of two kinds — every key of it in one of the two
// lists (checked: tests/architecture.cjs stored-keys); a key ending with '_', one per card
// (its id after it):
// - KEPT_KEYS: the user's choices, and the card's version — never let go by the card;
// - DERIVED_KEYS: what the card worked out and keeps so as not to work it out again — never
//   a choice —, let go when the card's version changes: a rule, a font, a text may have
//   changed what it would work out now (see versionIsNew)
// --------------------------------------------------------------------------------------
const CARD_KEY = 'history-explorer_card_', VERSION_KEY = 'history-explorer-version';
// The statistics probes' verdicts kept on this device (see card-history.js SENSOR_GAPS), by
// entity: { fine, hour, at } — a day: a page loaded again (the app sent to the background,
// its page dropped) doesn't probe again what it probed less than PROBES_KEPT_MS ago
const PROBES_KEY = 'history-explorer_probes', PROBES_KEPT_MS = 24 * 3600e3;
// The automatic Y axes (see card-charts.js _autoYAxis), the entity selector's widths and its
// lines' shorter forms on this device's screen, by card
const AXES_KEY = 'history-explorer_yaxes_', SELECTOR_KEY = 'history-explorer_selector_', FORMS_KEY = 'history-explorer_selector_forms_';
const KEPT_KEYS = [CARD_KEY, GESTURES_KEY, INFO_PANEL_KEY, INFO_PANEL_SWITCH_KEY, VERSION_KEY];
const DERIVED_KEYS = [PROBES_KEY, AXES_KEY, SELECTOR_KEY, FORMS_KEY];

// Whether this device runs this version of the card for the first time (or the card at all):
// what another version worked out let go (DERIVED_KEYS), this version kept (VERSION_KEY) —
// once a page, before any card is made; the card's title says so (see history-explorer-card.js)
export const versionIsNew = (() => {
    try {
        if( window.localStorage.getItem(VERSION_KEY) === Version ) return false;
        const _is = (k, l) => l.some(d => d.endsWith('_') ? k.startsWith(d) : k === d);
        for( const k of Object.keys(window.localStorage) ) if( _is(k, DERIVED_KEYS) && !_is(k, KEPT_KEYS) ) window.localStorage.removeItem(k);
        window.localStorage.setItem(VERSION_KEY, Version);
        return true;
    } catch(e) { return false; }
})();

// The gesture settings in force on this device: { name: value } for each of them
export function localGestures()
{
    return gestureSettings(_readLocal(GESTURES_KEY));
}

// Some gesture settings set on this device (saved, and given to Chart.js); returns whether
// any changed
function keepGestures(values)
{
    const _v = localGestures();
    let _changed = false;
    for( const k in values ) {
        const _c = clampGesture(k, values[k]);
        if( _c !== undefined && _c !== _v[k] ) { _v[k] = _c; _changed = true; }
    }
    if( _changed ) window.localStorage.setItem(GESTURES_KEY, JSON.stringify(_v));
    applyGestures(_v);
    return _changed;
}

// The info panel's config on this device ({ enabled, config }), null when it's off
export function infoPanelData()
{
    return _readLocal(INFO_PANEL_KEY);
}

// Nothing saved on this device: what Home Assistant's user data says, asked once per page;
// on, kept here, then onKept()
export function fetchInfoPanelData(hass, onKept)
{
    if( window.__hxInfoPanelFetched || !hass?.callWS ) return;
    window.__hxInfoPanelFetched = true;
    hass.callWS({ type: 'frontend/get_user_data', key: INFO_PANEL_KEY }).then(r => {
        if( !r?.value || window.localStorage.getItem(INFO_PANEL_KEY) ) return;
        window.localStorage.setItem(INFO_PANEL_KEY, JSON.stringify(r.value));
        onKept?.();
    }, () => {});
}

// Is the info panel on (on this device)?
export let infoPanelEnabled = !!infoPanelData();

// The look of the curve an entity's dialog was opened from (a click on its value, its menu's
// Info): its type, its line mode, its interpolation, its color, its fill, its line's width
// and style, its points and its extremes — for the info panel to show it the same way. Taken
// once, by that entity's panel (takeInfoLook)
let infoLook = null;
export function keepInfoLook(entityId, look)
{
    infoLook = { entityId, look };
}
export function takeInfoLook(entityId)
{
    const _look = infoLook?.entityId === entityId ? infoLook.look : null;
    infoLook = null;
    return _look;
}

// --------------------------------------------------------------------------------------
// Where each field of an entity that can be saved goes — the one place to change it. Three
// cases only:
//   an option of the curve — its entity's, intrinsic (ENTRY_OPTION_FIELDS: every option a curve
//               holds, its graph's and the card's copied onto it when it's added), and its group
//               (groupId): 'devices' — the user finds it on every device (Home Assistant's user
//               data: one user, so the last one to speak wins, with no conflict between people);
//   what isn't an entity's (the time range, the order, the magnifier…): not here, saved on its own;
//   the exception, documented (CLAUDE.md, Persistence — set by the user): the comfort of viewing,
//               on this device, at this moment — a curve hidden, its points, its tooltips, its
//               graph's Y axes locked (their ranges: the padlock, a gesture on a Y axis): 'local',
//               on this device only (it suits one screen and clutters another).
// Whether a field is saved at all is set by the persistence options; this only says how far
// it goes once saved. The two options never mean the same thing:
//   enable_persistence             — kept on this device (localStorage);
//   enable_multidevice_persistence — SYNCED across devices, nothing else. Syncing a value not
//               kept on this device makes no sense: for a 'devices' field it covers, it implies
//               enable_persistence.
// A 'local' field, never synced, is kept on this device by enable_persistence ONLY, never
// taken from another device.
// --------------------------------------------------------------------------------------
const _VIEWING_COMFORT = ['hidden', 'showPoints', ...CURVE_TOOLTIP_FIELDS, 'yAxisLock'];
const ENTITY_FIELD_SCOPE = Object.fromEntries([...ENTRY_OPTION_FIELDS, 'groupId', 'yAxisLock'].map(f => [f, _VIEWING_COMFORT.includes(f) ? 'local' : 'devices']));
export const LOCAL_ONLY_FIELDS = Object.keys(ENTITY_FIELD_SCOPE).filter(f => ENTITY_FIELD_SCOPE[f] === 'local');

// Two saved entries of one entity the same — what they say, not how it's written: whatever
// the order of their fields, a field undefined as one absent (as saved); from another device
// (devices), the fields kept on each device (LOCAL_ONLY_FIELDS) left out — never taken from
// there. A source changed only when it says something else (the last one to speak: an entry
// written again in another order hasn't spoken)
function sameEntry(a, b, devices)
{
    const _canon = e => e && typeof e === 'object'
        ? JSON.stringify(Object.keys(e).filter(k => e[k] !== undefined && ( !devices || !LOCAL_ONLY_FIELDS.includes(k) )).sort().map(k => [k, e[k]]))
        : JSON.stringify(e ?? null);
    return _canon(a) === _canon(b);
}

// The last one to speak wins (CLAUDE.md), for one value of the card: where it's taken from —
// 'yaml' when the YAML spoke (its value now not its image: set, changed or removed — removed,
// its default back), winning if both did; else 'ha' when Home Assistant's spoke (multi: synced
// across devices); else 'local', this device's as it is. Neither kept (multi, local): the YAML's
function lastToSpeak({ yaml, yamlImage, ha, haImage, multi = true, local = true })
{
    const _same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if( !multi && !local ) return 'yaml';
    if( !_same(yaml, yamlImage) ) return 'yaml';
    if( multi && ha !== undefined && !_same(ha, haImage) ) return 'ha';
    return 'local';
}

// The fields a source spoke of — those its entry now says otherwise than its image (what it
// said last), option by option; none when the entry says the same (sameEntry, at once). From
// another device (devices), never a field kept on each device (LOCAL_ONLY_FIELDS)
function spokenFields(now, image, devices)
{
    if( sameEntry(now, image, devices) ) return [];
    const _same = f => JSON.stringify(now?.[f] ?? null) === JSON.stringify(image?.[f] ?? null);
    return [...new Set([...Object.keys(now ?? {}), ...Object.keys(image ?? {})])].filter(f => !_same(f) && !( devices && LOCAL_ONLY_FIELDS.includes(f) ));
}

// The automatic Y axes kept on this device, by card (see card-charts.js _autoYAxis): at most
// AXES_KEPT graphs' — the last ones drawn
const AXES_KEPT = 50;

export class CardStorage
{
    // --------------------------------------------------------------------------------------
    // What the card worked out, kept on this device: its probes' verdicts, its Y axes
    // --------------------------------------------------------------------------------------

    // The probes' verdicts kept, less than PROBES_KEPT_MS old → [[id, { fine, hour, at }]]
    keptProbes()
    {
        const _kept = _readLocal(PROBES_KEY) ?? {}, _from = Date.now() - PROBES_KEPT_MS;
        return Object.entries(_kept).filter(([, v]) => v?.at > _from).map(([id, v]) => [id, { fine: !!v.fine, hour: !!v.hour, at: v.at }]);
    }

    // Probes' verdicts (verdicts: [[id, { fine, hour }]]) kept, now — the older ones dropped
    keepProbes(verdicts)
    {
        try {
            const _from = Date.now() - PROBES_KEPT_MS;
            const _kept = Object.fromEntries(Object.entries(_readLocal(PROBES_KEY) ?? {}).filter(([, v]) => v?.at > _from));
            for( const [id, v] of verdicts ) _kept[id] = { fine: v.fine, hour: v.hour, at: Date.now() };
            window.localStorage.setItem(PROBES_KEY, JSON.stringify(_kept));
        } catch(e) {}
    }

    // The automatic Y axes kept for this card → { graph's key: { axis id: axis } }
    keptYAxes()
    {
        return _readLocal(AXES_KEY + this.id) ?? {};
    }

    // The automatic Y axes of this card kept (axes: as keptYAxes gives them, in the order
    // they were last drawn — the AXES_KEPT last ones)
    keepYAxes(axes)
    {
        try {
            const _l = Object.entries(axes);
            window.localStorage.setItem(AXES_KEY + this.id, JSON.stringify(Object.fromEntries(_l.slice(Math.max(0, _l.length - AXES_KEPT)))));
        } catch(e) {}
    }


    // --------------------------------------------------------------------------------------
    // Dynamic data storage
    // --------------------------------------------------------------------------------------

    async writeLocalState()
    {
        // (never before Home Assistant's user data is read: what this device writes would
        // overwrite what another device saved there and this one hasn't seen yet — see
        // readLocalState)
        if( this._haSavedRead ) await this._haSavedRead;
        // (nothing while saving is held: a reset or an import shown, not kept yet — see holdSaving)
        if( this._savingHeld ) return;
        // (the graphs' places saved as a load rebuilds them: see renumberGraphs)
        this.renumberGraphs();
        const data = this._keepLocal();

        // Write to HA user storage (persists across devices for same user). HA's image (ha_*)
        // is what HA holds: the value written once the write succeeded — this device's own
        // write never comes back as another device's change, and a newer change made here
        // meanwhile isn't undone by it. A write that failed leaves it as it was.
        try {
            await this._hass.callWS({ type: 'frontend/set_user_data', key: CARD_KEY + this.id, value: data });
            this._lastHaEntities         = data.entities;
            this._lastHaTimeRangeHours   = data.timeRangeHours;
            this._lastHaTimeRangeMinutes = data.timeRangeMinutes;
            this._lastHaZoomBox          = data.zoomBox;
            this._keepLocal();
        } catch(e) {}
    }

    // Saving held: nothing written — on this device, in Home Assistant — until it's released
    // (a reset or an import shown, until the user keeps it or not: card-operations.js keepShown,
    // undoShown)
    holdSaving()
    {
        this._savingHeld = true;
    }

    releaseSaving()
    {
        this._savingHeld = false;
    }

    // The state saved on this device — what it last wrote, its images of the YAML and of Home
    // Assistant with it — merged again with the YAML (the last one to speak) and applied, as
    // at a load: what's shown built from it by the caller (undoShown). Saving released: what
    // was saved is what's shown
    savedApplied()
    {
        this.releaseSaving();
        const _ls = this._readLocalSaved();
        this.store.reset(JSON.parse(JSON.stringify(this._pureYamlEntities ?? [])));
        if( this._restoreSaved(_ls, _ls ? this._haAsLastSeen(_ls) : {}) ) this.applyInfoPanelState();
    }

    // What this device saves (_savedNow) written on this device (localStorage — the source
    // of truth for change detection: it holds the sources' images) → what was written
    _keepLocal()
    {
        const data = this._savedNow();
        window.localStorage.removeItem('history-explorer-card');
        window.localStorage.setItem(CARD_KEY + this.id, JSON.stringify(data));
        return data;
    }
    // What this device saves (writeLocalState): its state as shown, and its images of the
    // sources — the YAML's and Home Assistant's, as last seen
    _savedNow()
    {
        return {
            // Active values
            // (an entity dropped where its placement isn't saved: saved where it was — see
            // moveCurve)
            entities            : this.store.savedList().map(e => this.settableEntry(e, this._pureYamlEntities ?? [])),
            timeRangeHours      : this.activeRange.timeRangeHours,
            timeRangeMinutes    : this.activeRange.timeRangeMinutes,
            // (the magnifier's mode: kept as the time range is — _resolveZoomBox)
            zoomBox             : this.state.zoomBox,
            // (the statistics export's period: kept on this device only, always —
            // _resolveExportStatsPeriod)
            exportStatsPeriod   : this.state.exportStatsPeriod,
            // YAML mirrors (last YAML value seen — detect YAML change across restarts)
            yaml_defaultTimeRange  : this.pconfig.yamlDefaultTimeRange,
            yaml_defaultMagnifierMode : this.pconfig.yamlDefaultMagnifierMode,
            yaml_exportStatsPeriod : this.pconfig.yamlExportStatsPeriod,
            yaml_defaultInfoPanel  : this.pconfig.defaultInfoPanel,
            yaml_gestures          : this.pconfig.gestures,
            yaml_entities          : this._yamlSeenEntities ?? this.store.statics().map(e => this.yamlEntryOf(e)),
            // HA user mirrors (last HA user value seen on this device — detect inter-device changes)
            ha_entities         : this._lastHaEntities,
            ha_timeRangeHours   : this._lastHaTimeRangeHours,
            ha_timeRangeMinutes : this._lastHaTimeRangeMinutes,
            ha_zoomBox          : this._lastHaZoomBox,
            ha_infoPanelEnabled : this._lastHaInfoEnabled,
            ha_gestures         : this._lastHaGestures,
        };
    }

    // --- A YAML curve in its YAML group: only what the card can set is kept ---
    // A curve the YAML declares, in the group it declares it in (inYamlGroup — split into
    // several graphs of that group or not): a parameter the card can set — a menu's, a
    // gesture's, a control's, those this card shows — follows the persistence options (the
    // last one to speak wins); one it can't set is the YAML's, always: never saved, never read
    // back from what was saved. What was saved of it (an older version's, a bug's, a menu since
    // gone) is let go at the next load and never written again. Any other curve — added from
    // the card, or a YAML one moved to another group (an orphan of its YAML: no YAML speaks for
    // it there) — keeps every option, as the persistence options say
    settableFields()
    {
        return new Set([...this.menuFields(), ...this.gestureFields(), ...this.controlFields()]);
    }

    // The fields of an entry the card can't set (ENTRY_OPTION_FIELDS, settableFields)
    unsettableFields()
    {
        const _settable = this.settableFields();
        return ENTRY_OPTION_FIELDS.filter(f => !_settable.has(f));
    }

    // Entry e as it's saved, or read back from what was saved (yaml: the YAML's entries, as it
    // declares them): a YAML curve in its YAML group without the parameters the card can't set
    // (unsettableFields); any other, as it is
    settableEntry(e, yaml, unsettable = this.unsettableFields())
    {
        if( typeof e !== 'object' || e === null || inYamlGroup(e, yaml) !== true ) return e;
        const _out = { ...e };
        for( const f of unsettable ) delete _out[f];
        return _out;
    }

    // The saved state merged with the YAML, by the "last one to speak wins" rules: the
    // entities (each field, and the display order), the time range, the info panel's
    // switch, the gesture thresholds — each source compared with its own image, a change
    // (a front) applied and its image updated together (_restoreSaved, synchronous: one
    // never without the other). This device's own state first, shown at once: Home
    // Assistant's user data is read meanwhile, then merged the same way with the images as
    // they now are — only its own front can show there; what's shown is taken again from it
    // only when that changed it (showSaved). Nothing is written before it's read. A new
    // device (nothing saved here) waits for it.
    async readLocalState()
    {
        const _ls = this._readLocalSaved();
        const _haRead = this._readHaSaved();
        // (on its own, meanwhile — see there)
        this._registerInfoPanelDefault();
        if( !_ls ) {
            const _infoPanelChanged = this._restoreSaved(null, await _haRead);
            await this.writeLocalState();
            if( _infoPanelChanged ) this.applyInfoPanelState();
            return false;
        }
        this._haSavedRead = _haRead.then(ha => {
            const _list = this.store.list, _now = this._savedNow();
            // (merged again from the YAML as it is, not from what the first merge made of it;
            // what it gives compared with the same merge of Home Assistant as last seen: the
            // same — nothing from it changed what's shown)
            // (decided only — _decideSaved: nothing shown changes until one is applied)
            const _merged = h => {
                this.store.reset(JSON.parse(JSON.stringify(this._pureYamlEntities ?? [])));
                const d = this._decideSaved(_now, h);
                return { d, shown: JSON.stringify([this.store.savedList(), d.range]) };
            };
            const _seen = _merged(this._haAsLastSeen(_now)), _read = _merged(ha);
            const _changed = _read.shown !== _seen.shown;
            // (nothing changed: the entries the graphs hold kept — the same values —, the
            // range as it is)
            let _infoPanel;
            if( _changed ) this.showSaved(() => { _infoPanel = this._applySaved(_read.d); });
            else { this.store.reset(_list); _infoPanel = this._applySaved({ ..._read.d, range: null }); }
            if( _infoPanel ) this.applyInfoPanelState();
        });
        // (then saved — writeLocalState waited for it until here)
        this._haSavedRead.then(() => { this._haSavedRead = null; this.writeLocalState(); });
        const _infoPanelChanged = this._restoreSaved(_ls, this._haAsLastSeen(_ls));
        if( _infoPanelChanged ) this.applyInfoPanelState();
        return false;
    }

    // Home Assistant's user data as this device last saw it (its images on this device)
    _haAsLastSeen(_ls)
    {
        return {
            haCard: _ls.ha_entities === undefined && _ls.ha_timeRangeHours === undefined ? null
                : { entities: _ls.ha_entities, timeRangeHours: _ls.ha_timeRangeHours, timeRangeMinutes: _ls.ha_timeRangeMinutes, zoomBox: _ls.ha_zoomBox },
            haInfoEnabled: _ls.ha_infoPanelEnabled ?? undefined,
            haGestures: _ls.ha_gestures ?? undefined,
        };
    }

    // This device's images of Home Assistant's user data (ha, else as _ls had them), for
    // the next writeLocalState
    _keepHaImages(_ls, { haCard: _haCard, haInfoEnabled: _haInfoEnabled, haGestures: _haGestures })
    {
        this._lastHaEntities         = _haCard?.entities        ?? _ls?.ha_entities        ?? null;
        this._lastHaTimeRangeHours   = _haCard?.timeRangeHours  ?? _ls?.ha_timeRangeHours  ?? null;
        this._lastHaTimeRangeMinutes = _haCard?.timeRangeMinutes?? _ls?.ha_timeRangeMinutes?? null;
        this._lastHaZoomBox          = _haCard?.zoomBox         ?? _ls?.ha_zoomBox         ?? null;
        this._lastHaInfoEnabled      = _haInfoEnabled            ?? _ls?.ha_infoPanelEnabled ?? null;
        this._lastHaGestures         = _haGestures               ?? _ls?.ha_gestures        ?? null;
    }

    // The saved state (_ls: this device's, with its images of the sources; ha: Home
    // Assistant's user data) merged with the YAML (_decideSaved), then applied (_applySaved).
    // → whether the info panel's switch changed (applyInfoPanelState: the caller's, after)
    _restoreSaved(_ls, ha)
    {
        return this._applySaved(this._decideSaved(_ls, ha));
    }

    // What the saved state (_ls, ha: as _restoreSaved's) merged with the YAML decides — the last
    // one to speak winning, source by source —: the entity list put in the store (data: what's
    // shown is built from it by the caller), the rest returned, never applied here — a merge
    // only compared with another one changes nothing shown (readLocalState). → { range (null:
    // none spoke), zoomBox, exportStatsPeriod, infoPanel (null: as it is), gestures, images }
    _decideSaved(_ls, { haCard: _haCard, haInfoEnabled: _haInfoEnabled, haGestures: _haGestures })
    {
        // The YAML as last seen — by this device, else (a new device: nothing stored here yet)
        // by the device that last saved to HA, which stored the same image: without it, a
        // new device would take the YAML as changed and let it win over everything saved.
        // Each source is only ever compared with its own image (its mirror): YAML with what
        // YAML said last time on this device, HA with what this device last knew of HA. On
        // this device's first load the YAML image is empty, so YAML has spoken here — it
        // wins, then reaches HA (and the other devices) like any other YAML change.
        const _yamlImage = _ls ?? _haCard;

        // A card with no static entities at all has nothing fixed to anchor to: its range
        // and its order default to persisted ('all') instead of the usual 'none' — same
        // reasoning as dynamic entities defaulting to 'all'
        const _noStatics = this.store.statics().length === 0;

        this._resolveEntities(_ls, _haCard, _yamlImage, _noStatics);
        return { range: this._resolveTimeRange(_ls, _haCard, _yamlImage, _noStatics),
                 zoomBox: this._resolveZoomBox(_ls, _haCard, _yamlImage, _noStatics),
                 exportStatsPeriod: this._resolveExportStatsPeriod(_ls, _yamlImage),
                 infoPanel: this._resolveInfoPanel(_ls, _haInfoEnabled, _yamlImage),
                 gestures: this._resolveGestures(_ls, _haGestures, _yamlImage),
                 images: [_ls, { haCard: _haCard, haInfoEnabled: _haInfoEnabled, haGestures: _haGestures }] };
    }

    // What _decideSaved decided (d), applied — each change and its source's image together,
    // synchronous: nothing in between can stop one without the other. → whether the info
    // panel's switch changed (applyInfoPanelState: the caller's, after)
    _applySaved(d)
    {
        if( d.range ) this.setTimeRange(d.range);
        this.setZoomBoxMode(d.zoomBox, false);
        this.setExportStatsPeriod(d.exportStatsPeriod, false);
        keepGestures(d.gestures);
        const _infoPanelChanged = d.infoPanel !== null && d.infoPanel !== infoPanelEnabled;
        if( _infoPanelChanged ) infoPanelEnabled = d.infoPanel;
        // (HA's images, for the next writeLocalState)
        this._keepHaImages(...d.images);
        return _infoPanelChanged;
    }

    // The widths the entity selector's lines needed the last time its list was built on this
    // device ({ most, all } — see entityLineWidths), or null: the toolbar laid out with them
    // before the list is built again. On this device only (its fonts)
    savedSelectorWidths()
    {
        return _readLocal(SELECTOR_KEY + this.id);
    }

    keepSelectorWidths(w)
    {
        try { window.localStorage.setItem(SELECTOR_KEY + this.id, JSON.stringify({ most: w.most, all: w.all })); } catch(e) {}
    }

    // The shorter forms of the entity selector's lines (shortNameForms), as computed the
    // last time on this device — { entity_id: { name, forms } }, or null: used at once,
    // before they're computed again. On this device only
    savedEntityForms()
    {
        return _readLocal(FORMS_KEY + this.id);
    }

    keepEntityForms(forms)
    {
        try { window.localStorage.setItem(FORMS_KEY + this.id, JSON.stringify(forms)); } catch(e) {}
    }

    // What was saved on this device (localStorage — the source of truth for change
    // detection, it holds all the mirrors), or null
    _readLocalSaved()
    {
        const _lsRaw = window.localStorage.getItem(CARD_KEY + this.id);
        return _lsRaw ? JSON.parse(_lsRaw) : null;
    }

    // What Home Assistant's user data holds (may come from another device): the card's, the
    // info panel's switch, the gesture thresholds — read together
    async _readHaSaved()
    {
        const _get = key => this._hass.callWS({ type: 'frontend/get_user_data', key }).then(r => r?.value, () => undefined);
        const [_card, _ipe, _g] = await Promise.all([_get(CARD_KEY + this.id), _get(INFO_PANEL_SWITCH_KEY), _get(GESTURES_KEY)]);
        return {
            haCard: _card || null,
            haInfoEnabled: _ipe?.enabled !== undefined ? !!_ipe.enabled : undefined,
            haGestures: _g || undefined,
        };
    }

    // Is persistence category (range, entities, order) on, by the card's options —
    // { multi: on every device, local: on this device }, each defaulting to on when
    // defaultAll and the option isn't set (see _resolvePersistenceDefault)
    _cardPersists(category, defaultAll)
    {
        const _on = raw => this._resolvePersistenceDefault(raw, PERSISTENCE_CATEGORIES, defaultAll).has(category);
        return { multi: _on(this.pconfig.enableMultidevicePersistence), local: _on(this.pconfig.enablePersistence) };
    }

    // --- Last one to speak wins — entities, resolved per entity (per curve: an entity's
    // second curve in another graph — see keyOf — is resolved on its own) ---
    // YAML source: static entities from pconfig (initialized from YAML before this call).
    //              Always wins for a given entity when changed — never blocked.
    // HA user source: compared to ha_entities mirror in localStorage — may come from
    //              another device. Taken only for the fields enable_multidevice_persistence
    //              syncs (the entity's own option, else the card's — see _persistedFieldSets);
    //              never for a 'local' field (ENTITY_FIELD_SCOPE), never synced.
    // UI source: localStorage active value — wins if no YAML or (unblocked) HA front.
    _resolveEntities(_ls, _haCard, _yamlImage, _noStaticsDefaultAll)
    {
        // (each saved list repaired as it was read — group ids left wrong by older versions —,
        // before they're merged: see repairedGroupIds)
        const _typeOf = e => e.type ?? this.detectDefaultType(e.entity).type;
        // (a YAML curve in its YAML group: only what the card can set — settableEntry: the rest
        // is the YAML's, whatever was saved)
        const _yamlEntities = this.store.statics();
        const _unsettable = this.unsettableFields();
        const _read = list => repairedGroupIds((list ?? []).map(e => this.settableEntry(typeof e === 'string' ? { entity: e } : e, _yamlEntities, _unsettable)), _typeOf);
        const _lsEntities   = _read(_ls?.entities);
        const _haEntities   = _read(_haCard?.entities);
        // The YAML's entries as they are (pure, pre-merge, a copy: the entries themselves go
        // on living in the card) — what the card goes back to, see initialConfiguration
        this._pureYamlEntities = JSON.parse(JSON.stringify(_yamlEntities));
        // The YAML's image saved by writeLocalState: what each entity gets from every level of
        // the YAML (yamlEntryOf) — a change at any level is the YAML speaking —, only what the
        // YAML says, uncontaminated by whichever fields HA/local ended up winning below: a
        // field overridden once by HA/local baked into the image would mask every later YAML
        // edit of that field
        // (an entity missing from Home Assistant's states — its integration not loaded yet —:
        // what the YAML says of it by its device class can't be worked out; its image as
        // saved — only what could be worked out is compared: the YAML hasn't spoken for that)
        const _yamlMirror   = _yamlImage?.yaml_entities ?? [];
        const _yamlSeen = _yamlEntities.map(e => this.stateOf(e.entity) ? this.yamlEntryOf(e) : _yamlMirror.find(m => keyOf(m) === keyOf(e)) ?? this.yamlEntryOf(e));
        this._yamlSeenEntities = JSON.parse(JSON.stringify(_yamlSeen));
        const _haMirror     = _read(_ls?.ha_entities);
        const _ids = (list, isStatic) => list.filter(e => !!e.isStatic === isStatic).map(keyOf);

        // Union of entity ids to resolve: current YAML statics, always. A genuinely dynamic
        // entity (isStatic falsy, known only from localStorage or HA) has no YAML entry to
        // fall back to, so — unlike static entities — it defaults to full persistence
        // ('all') when the card-level option isn't configured at all, restoring the
        // pre-1.1.32 behavior; an explicit `enable_multidevice_persistence: none` (or
        // `enable_persistence: none`) opts back out. A static entity removed from YAML is
        // dropped either way — never resurrected from a stale local/HA snapshot.
        const _dynamicEntities = this._cardPersists('entities', true);

        // Display order (which id comes before which — not a per-entity field, see 'order'
        // in _resolveOrder) follows the same last-one-to-speak-wins priority as anything
        // else, resolved separately for statics (YAML order as the base, default 'none'
        // unless the card has no statics at all — same rule as range) and dynamics (no YAML
        // order concept, default 'all' like their own field persistence).
        const _dynamicOrder = this._cardPersists('order', true);
        const _staticOrder = this._cardPersists('order', _noStaticsDefaultAll);

        const _yamlIds = _yamlEntities.map(keyOf);
        const _staticIds = this._resolveOrder(
            _yamlIds, _yamlIds, _yamlMirror.map(keyOf),
            _ids(_haEntities, true), _ids(_haMirror, true), _ids(_lsEntities, true), _staticOrder
        );

        // Dynamic entities another device added only reach this device if multi-device
        // persistence covers entities — with enable_persistence alone, this device only
        // ever knows the ones it added itself.
        // Removed on another device (last one to speak): an entity this device had already
        // seen in HA (in its HA mirror) but that's gone from HA now was deleted elsewhere —
        // dropped here too. One missing from both is a local addition not synced yet — kept.
        const _haIdsNow    = new Set(_haEntities.map(keyOf));
        const _haIdsMirror = new Set(_haMirror.map(keyOf));
        const _removedElsewhere = id => _dynamicEntities.multi && _haCard !== null && _haIdsMirror.has(id) && !_haIdsNow.has(id);
        const _dynamicCandidates = [...new Set([
            ..._ids(_lsEntities, false).filter(id => !_removedElsewhere(id)),
            ...( _dynamicEntities.multi ? _ids(_haEntities, false) : [] ),
        ])];
        const _dynamicIds = this._resolveOrder(
            _dynamicCandidates, null, null,
            _ids(_haEntities, false), _ids(_haMirror, false), _ids(_lsEntities, false), _dynamicOrder
        );

        const _entityIds = new Set([
            ..._staticIds,
            ...(( _dynamicEntities.multi || _dynamicEntities.local ) ? _dynamicIds : []),
        ]);

        const _find = (arr, key) => arr.find(e => keyOf(e) === key);
        this.store.reset([..._entityIds].map(id => this._resolveEntity(
            _find(_yamlEntities, id), _find(_yamlSeen, id), _find(_yamlMirror, id), _find(_haEntities, id), _find(_haMirror, id), _find(_lsEntities, id))));

        // (the next free dynamic group id — the saved lists repaired above, never the merge)
        this.store.setNextGroupId();
    }

    // Option k of curve e as the YAML gives it — its own YAML line (as written, before what the
    // card or another device made of it), else its graph's, entityOptions', the card's (see
    // yamlEntryOf); a curve added from the card: what the levels give it
    yamlOptionOf(e, k)
    {
        const _own = this._pureYamlEntities?.find(m => keyOf(m) === keyOf(e)) ?? { entity: e.entity, groupId: e.groupId };
        return this.yamlEntryOf(_own)[k];
    }

    // Option k of curve e as its own YAML line writes it (undefined: not there, or a curve
    // added from the card)
    yamlOwnOptionOf(e, k)
    {
        return this._pureYamlEntities?.find(m => keyOf(m) === keyOf(e))?.[k];
    }

    // One entity's entry, from its YAML entry — and as every level of the YAML gives it
    // (_yamlSeenE, see yamlEntryOf) — and its image, its HA entry and its image, and its
    // entry on this device
    _resolveEntity(_yamlE, _yamlSeenE, _yamlImageE, _haE, _haImageE, _lsE)
    {
        // YAML front — option by option: what every level of the YAML gives the entity
        // compared with its image (the whole entry first: nothing changed, nothing to compare);
        // an option it changed wins, unaffected by the enable flags, over whatever the other
        // sources say of it (applied last, below)
        const _yamlSpoke = _yamlE ? spokenFields(_yamlSeenE, _yamlImageE) : [];

        // Resolve which fields have persistence enabled at all — entity-level first,
        // falling back to the card-level 'entities' switch, itself defaulting to 'all'
        // for a dynamic entity (no YAML to fall back to) or 'none' for a static one (see
        // _resolvePersistenceDefault) when the card-level option isn't configured at all.
        // enable_multidevice_persistence means SYNCED across devices: it lets the HA front
        // win for its fields (_multiFields) — and, since a synced field is kept on this
        // device too, they're enabled here as well (_enabledFields: either option).
        // enable_persistence keeps a field on this device only (_localFields). A 'local'
        // field (ENTITY_FIELD_SCOPE), never synced, is never in _multiFields: it's kept on
        // this device by enable_persistence only.
        // (Home Assistant's front: option by option too — the fields another device changed)
        const _haSpoke = _haE ? spokenFields(_haE, _haImageE, true) : [];
        const _localE = _lsE ?? _yamlE ?? _haE;
        // (its placement — PLACEMENT_FIELDS, a whole: any of them another device changed, all
        // of its —; the YAML changed it: the YAML's, below. In its YAML group, a YAML curve keeps
        // only what the card can set — see settableEntry)
        const _placement = this._persistedFieldSets(_yamlE, false);
        const _keySrc = ( _placement.multi.has('groupId') && _haSpoke.some(f => PLACEMENT_FIELDS.includes(f)) ) ? _haE :
                        ( _placement.multi.has('groupId') || _placement.local.has('groupId') ? _localE : null );
        const _placed = _yamlSpoke.some(f => PLACEMENT_FIELDS.includes(f));
        const _atYamlHome = !!_yamlE && ( _placed || !_keySrc || inYamlGroup(_keySrc, [_yamlE]) === true );
        const { multi: _multiFields, local: _localFields } = this._persistedFieldSets(_yamlE, _atYamlHome);
        const _enabledFields = new Set([..._multiFields, ..._localFields]);

        // Base: the YAML value for every field — nothing persists unless explicitly
        // enabled. Then layer in the local value for fields with some persistence
        // enabled, then further layer in the HA value for the multidevice-enabled subset
        // if it actually changed. A dynamic entity has no YAML value; its base is the
        // local/HA snapshot instead — it only exists here at all because persistence was
        // enabled for it (see _resolveEntities), so there's always something to base on. A
        // YAML entity moved to another group — an orphan of its YAML, a copy with all its
        // options: no YAML speaks for it there —, the same: its base, its saved entry where its
        // placement comes from
        const _result = _atYamlHome || !_yamlE ? { ...( _yamlE ?? _localE ) } : { ..._keySrc };
        // A field missing from a stored entry is a field that was cleared (e.g. hidden
        // back to visible drops 'hidden' from the saved JSON) — taken over as cleared
        // too, not skipped: skipping it would silently lose that source's change.
        const _take = (_src, _f) => {
            if( _src[_f] === undefined ) delete _result[_f];
            else _result[_f] = _src[_f];
        };
        for( const _f of _enabledFields )
            if( _localE ) _take(_localE, _f);
        for( const _f of _multiFields )
            if( _haSpoke.includes(_f) ) _take(_haE, _f);
        // graphKey (which linked graph of its group the entity is shown in — see
        // splitCurve) and graphIndex (which graph of its group: the rebuild only combines
        // again the entities saved with one graphIndex — see buildGraphsFromStore) aren't
        // fields of their own: they're part of the grouping, so they follow whichever
        // source won groupId above. Home Assistant's group with this device's graphIndex
        // would put an entity grouped again elsewhere in a graph of its own, which this
        // device would then save as if it had split it. (The order inside a block is
        // carried by the entities' order — resolved as a whole, see 'order' — and kept in
        // step with the display by _syncGroupOrder.)
        // A field kept on this device only: this device's own value when saved here, else
        // the YAML's — never one that came from another device
        for( const _f of LOCAL_ONLY_FIELDS ) {
            if( _lsE && _localFields.has(_f) ) continue;
            if( _yamlE?.[_f] !== undefined ) _result[_f] = _yamlE[_f];
            else delete _result[_f];
        }
        if( _keySrc ) {
            for( const _f of PLACEMENT_FIELDS ) {
                if( _keySrc[_f] !== undefined ) _result[_f] = _keySrc[_f];
                else delete _result[_f];
            }
        }
        // The options the YAML changed: its own — the entity's line's, else none, its levels
        // applied when it's built (see yamlEntryOf) —; its placement changed, the whole
        // placement its (the fields of PLACEMENT_FIELDS go together) — an orphan's: none, no YAML
        // speaks for it
        for( const _f of _atYamlHome ? new Set([..._yamlSpoke, ...( _placed ? PLACEMENT_FIELDS : [] )]) : [] ) {
            if( _yamlE[_f] !== undefined ) _result[_f] = _yamlE[_f];
            else delete _result[_f];
        }
        return _result;
    }

    // --- Last one to speak wins — the time range ---
    // Persisted by default only on a card without static entities (noStatics)
    _resolveTimeRange(_ls, _haCard, _yamlImage, noStatics)
    {
        const _range = ( h, m ) => ( { h, m } );
        const _who = lastToSpeak({ yaml: this.pconfig.yamlDefaultTimeRange, yamlImage: _yamlImage?.yaml_defaultTimeRange,
                                   ha: _haCard?.timeRangeHours !== undefined ? _range(_haCard.timeRangeHours, _haCard.timeRangeMinutes) : undefined,
                                   haImage: _range(_ls?.ha_timeRangeHours, _ls?.ha_timeRangeMinutes), ...this._cardPersists('range', noStatics) });
        if( _who === 'yaml' ) return this.rangeFromString(this.pconfig.defaultTimeRange);
        const _from = _who === 'ha' ? _haCard : _ls;
        if( _from?.timeRangeHours > 0 ) return { hours: this.validateRange(_from.timeRangeHours), minutes: 0 };
        if( _from?.timeRangeMinutes > 0 ) return { hours: 0, minutes: _from.timeRangeMinutes };
        return null;
    }

    // --- Last one to speak wins — the magnifier's mode ---
    // Resolved as the time range is (_cardPersists('range')), its YAML being
    // defaultMagnifierMode
    _resolveZoomBox(_ls, _haCard, _yamlImage, noStatics)
    {
        const _who = lastToSpeak({ yaml: this.pconfig.yamlDefaultMagnifierMode, yamlImage: _yamlImage?.yaml_defaultMagnifierMode,
                                   ha: _haCard?.zoomBox, haImage: _ls?.ha_zoomBox, ...this._cardPersists('range', noStatics) });
        const _mode = _who === 'yaml' ? undefined : _who === 'ha' ? _haCard.zoomBox : _ls?.zoomBox;
        return _mode ?? this.pconfig.defaultMagnifierMode;
    }

    // --- Last one to speak wins — the statistics export's period ---
    // Kept on this device only, whatever the persistence options (as a curve's tooltip behavior:
    // nothing another device would use); its YAML being csv.statisticsPeriod: the YAML's when
    // it spoke, else this device's
    _resolveExportStatsPeriod(_ls, _yamlImage)
    {
        const _who = lastToSpeak({ yaml: this.pconfig.yamlExportStatsPeriod, yamlImage: _yamlImage?.yaml_exportStatsPeriod, multi: false });
        return _who === 'yaml' ? null : _ls?.exportStatsPeriod ?? null;
    }

    // --- Last one to speak wins — the info panel's switch ---
    // Synced on every device of the user, whatever the persistence options (an exception
    // agreed by the user, CLAUDE.md), its YAML being defaultInfoPanel (removed: off, its
    // default). → the switch, null when neither spoke (it stays as read from localStorage when
    // the module loaded)
    _resolveInfoPanel(_ls, _haInfoEnabled, _yamlImage)
    {
        const _who = lastToSpeak({ yaml: this.pconfig.defaultInfoPanel, yamlImage: _yamlImage?.yaml_defaultInfoPanel, ha: _haInfoEnabled, haImage: _ls?.ha_infoPanelEnabled });
        if( _who === 'local' ) return null;
        return _who === 'yaml' ? !!this.pconfig.defaultInfoPanel : _haInfoEnabled;
    }

    // --- Last one to speak wins — the gesture thresholds (super-global) ---
    // Each of them on its own, synced on every device of the user whatever the persistence
    // options (an exception agreed by the user, CLAUDE.md): its YAML value (gestures:;
    // removed, its default) and its HA value (set from the options menu, on any device, by
    // any card); else it stays as this device has it
    _resolveGestures(_ls, _haGestures, _yamlImage)
    {
        const _set = {};
        for( const k in GESTURE_SETTINGS ) {
            const _who = lastToSpeak({ yaml: this.pconfig.gestures?.[k], yamlImage: _yamlImage?.yaml_gestures?.[k], ha: _haGestures?.[k], haImage: _ls?.ha_gestures?.[k] });
            if( _who === 'yaml' ) _set[k] = this.pconfig.gestures?.[k] ?? GESTURE_SETTINGS[k].def;
            else if( _who === 'ha' ) _set[k] = _haGestures[k];
        }
        return _set;
    }

    // A gesture threshold set from the options menu: on this device, and in Home
    // Assistant's user data for every other device (and card)
    setGesture(name, value)
    {
        keepGestures({ [name]: value });
        // (HA's image: what it holds, once written — see writeLocalState)
        const _v = localGestures();
        this._hass.callWS({ type: 'frontend/set_user_data', key: GESTURES_KEY, value: _v })
            .then(() => { this._lastHaGestures = _v; this._keepLocal(); }, () => {});
    }

    // Register defaultInfoPanel with HA user key and detect conflicts across cards.
    // This re-registers with a fresh timestamp on every load, unconditionally — that's
    // required for cleanup of stale/removed cards to work at all (deleting a card/view
    // generates no HA event, so only surviving cards reasserting themselves can ever
    // detect and clean up a stale entry). Independent of _resolveInfoPanel.
    async _registerInfoPanelDefault()
    {
        try {
            const _ipe2 = await this._hass.callWS({ type: 'frontend/get_user_data', key: INFO_PANEL_SWITCH_KEY });
            const _globalData = _ipe2?.value || {};
            if( !_globalData.registry ) _globalData.registry = {};

            const _yamlActiveVal = this.pconfig.defaultInfoPanel;
            let _registryChanged = false;

            if( _yamlActiveVal === undefined ) {
                if( this.id in _globalData.registry ) {
                    delete _globalData.registry[this.id];
                    _registryChanged = true;
                }
            } else {
                _globalData.registry[this.id] = { value: _yamlActiveVal, ts: Date.now() };
                _registryChanged = true;

                const _entries = Object.entries(_globalData.registry);
                const _vals = _entries.map(([, e]) => e.value);
                const _hasConflict = _vals.some(v => v !== _vals[0]);
                if( _hasConflict ) {
                    const _conflictList = _entries.map(([id, e]) => id + ': ' + e.value).join('\n');
                    alert(i18n('ui.label.infopanel_conflict') + '\n' + _conflictList);
                    const _conflicting = _entries.filter(([id, e]) => id !== this.id && e.value !== _yamlActiveVal);
                    if( _conflicting.length ) {
                        const _oldest = _conflicting.reduce((a, b) => a[1].ts < b[1].ts ? a : b);
                        delete _globalData.registry[_oldest[0]];
                    }
                }
            }

            if( _registryChanged ) {
                await this._hass.callWS({ type: 'frontend/set_user_data', key: INFO_PANEL_SWITCH_KEY, value: _globalData });
            }
        } catch(e) {}
    }
    // The fields of an entity whose value is saved: { multi (synced across devices —
    // enable_multidevice_persistence), local (kept on this device — enable_persistence) } —
    // the YAML entity's own enable_* options (staticEntry), else the card's 'entities'
    // switch, which defaults to every field for an entity added from the card (no YAML
    // value to fall back to) and to none for a YAML one. A 'local' field (never synced) is
    // never in multi: kept on this device by enable_persistence only. atYamlHome: a YAML curve
    // in its YAML group — a parameter the card can't set (unsettableFields) in neither (see
    // settableEntry)
    _persistedFieldSets(staticEntry, atYamlHome)
    {
        const _resolve = (_entityFields, _cardRaw) => {
            if( _entityFields !== undefined ) return _entityFields;
            const _cardSet = this._resolvePersistenceDefault(_cardRaw, PERSISTENCE_CATEGORIES, !staticEntry);
            return _cardSet.has('entities') ? new Set(this._entityPersistenceFields()) : new Set();
        };
        // (a 'local' field — see ENTITY_FIELD_SCOPE: never synced, never in multi; kept on
        // this device by enable_persistence only)
        const _multi = new Set(_resolve(staticEntry?.enableMultidevicePersistence, this.pconfig.enableMultidevicePersistence));
        for( const _f of LOCAL_ONLY_FIELDS ) _multi.delete(_f);
        const _local = new Set(_resolve(staticEntry?.enablePersistence, this.pconfig.enablePersistence));
        // (a YAML curve in its YAML group: never a parameter the card can't set — the YAML's)
        if( atYamlHome ) for( const _f of this.unsettableFields() ) { _multi.delete(_f); _local.delete(_f); }
        return { multi: _multi, local: _local };
    }

    // Is what graph g holds — its entities' group — saved? A YAML graph's (one holding a
    // YAML entity) follows that entity's options — not saved, by default; a graph added
    // from the card is
    graphPlacementPersisted(g)
    {
        const _e = g.entities.find(e => e.isStatic);
        const { multi, local } = this._persistedFieldSets(_e ?? null);
        return multi.has('groupId') || local.has('groupId');
    }

    // The info panel switched on or off (the options menu): on every device, and saved where
    // the panel reads it
    toggleInfoPanel()
    {
        infoPanelEnabled = !infoPanelEnabled;
        // (HA's image: what it holds, once written — see writeLocalState)
        const _v = infoPanelEnabled;
        this._hass.callWS({ type: 'frontend/set_user_data', key: INFO_PANEL_SWITCH_KEY, value: { enabled: _v } })
            .then(() => { this._lastHaInfoEnabled = _v; this._keepLocal(); }, () => {});
        this.applyInfoPanelState();
    }

    // The panel switched on or off (here, or on another device): saved where the panel reads
    // it at each render — it applies the next time an entity's dialog shows its history,
    // without reloading the page
    applyInfoPanelState()
    {
        if( infoPanelEnabled !== !!infoPanelData() ) this.writeInfoPanelConfig(true);
    }

    // The info panel's config (the card's infoPanelConfig) saved where the panel reads it —
    // removed when it's off
    async writeInfoPanelConfig(forceUpdate = false)
    {
        if( !infoPanelEnabled ) {
            window.localStorage.removeItem(INFO_PANEL_KEY);
            try { await this._hass.callWS({ type: 'frontend/set_user_data', key: INFO_PANEL_KEY, value: null }); } catch(e) {}
        } else if( infoPanelEnabled && (this.pconfig.infoPanelConfig || forceUpdate) ) {
            let _data = {};
            _data.enabled = true;
            _data.config = this.pconfig.infoPanelConfig;
            window.localStorage.setItem(INFO_PANEL_KEY, JSON.stringify(_data));
            try { await this._hass.callWS({ type: 'frontend/set_user_data', key: INFO_PANEL_KEY, value: _data }); } catch(e) {}
        }
    }

    // --------------------------------------------------------------------------------------
    // Persistence scopes
    // --------------------------------------------------------------------------------------

    // Normalizes a persistence-scope YAML value (string, array, or undefined) into a Set of
    // categories. 'all' expands to every category valid for the given scope; 'none' resolves
    // to an explicitly empty Set — distinct from returning undefined for an unset value, so
    // callers can tell "explicitly disabled" apart from "not configured, use the contextual
    // default" (see _resolvePersistenceDefault). Each value read as every list's (listOf,
    // option: the option's name): its case and spaces ignored, an unknown one left out with
    // a warning.
    normalizePersistenceCategories(value, allCategories, option)
    {
        if( value === undefined || value === null ) return undefined;
        const _arr = listOf(option, [...allCategories, 'all', 'none'])(value);
        if( _arr.includes('none') ) return new Set();
        return new Set(_arr.includes('all') ? allCategories : _arr.filter(c => allCategories.includes(c)));
    }

    // Resolves the effective category Set for a card-level persistence option, applying the
    // contextual default only when the option was never configured at all (raw === undefined
    // — an explicit 'none' already normalizes to an empty Set, which is left as-is here).
    // The default differs by context: dynamic entities (added through the UI, no YAML entry
    // to fall back to) default to 'all' — restoring the pre-1.1.32 behavior unless explicitly
    // overridden with 'none' — while static entities and range default to 'none', since they
    // always have a YAML value to fall back to.
    _resolvePersistenceDefault(raw, allCategories, defaultAll)
    {
        if( raw !== undefined ) return raw;
        return defaultAll ? new Set(allCategories) : new Set();
    }

    // Fields of a static entity that enable_persistence/enable_multidevice_persistence can
    // individually cover via a per-entity field list.
    _entityPersistenceFields()
    {
        return Object.keys(ENTITY_FIELD_SCOPE);
    }

    // Entity-scope persistence option: a list of specific field names, or 'entities'/'all' as
    // a shorthand for all coverable fields (the whole entity), or 'none' to explicitly cover
    // none of them. Shared by enable_multidevice_persistence and enable_persistence
    // entity-level parsing.
    resolveEntityPersistenceFields(value, option)
    {
        if( value === undefined || value === null ) return undefined;
        // (a field by its option's names — lineWidth: width —, as everywhere in the YAML)
        const _fields = this._entityPersistenceFields();
        const _arr = listOf(option, [..._fields, 'all', 'none'], { synonyms: { all: ['entities'], ...Object.fromEntries(_fields.map(f => [f, namesOfField(f)])) } })(value);
        return this.normalizePersistenceCategories(_arr, _fields, option);
    }

    // Resolves the display order of a set of entity ids — static or dynamic — following the
    // exact same "last one to speak wins" priority as any other persisted property, expressed
    // as the same three independent, sequential steps used for a field's own value: YAML
    // wins unconditionally on change; if nothing is enabled, the order stays at its base
    // (YAML's own order for static entities); otherwise HA wins if multidevice is enabled and
    // its order changed since its own mirror, else local wins. `yamlIds` is null for dynamic
    // entities, which have no YAML order concept — steps 1 and the YAML half of step 2 are
    // skipped for them. Ids present in `candidateIds` but missing from the resolved order
    // (e.g. a newly-added entity) are appended at the end; ids in the resolved order but no
    // longer in `candidateIds` (e.g. an entity removed from YAML) are dropped.
    // Order is card-only (see the 'order' category, alongside 'range'/'entities') — not a
    // per-entity field: a position only means something relative to every other entity, so
    // there's no coherent way to persist one entity's position independently of the rest.
    // persisted: { multi, local } — _cardPersists('order'); one choice, lastToSpeak.
    _resolveOrder(candidateIds, yamlIds, yamlIdsMirror, haIds, haIdsMirror, lsIds, persisted)
    {
        // (nothing kept, or the YAML spoke: its order — a dynamic entity's, none: this device's)
        const _who = lastToSpeak({ yaml: yamlIds, yamlImage: yamlIdsMirror, ha: haIds, haImage: haIdsMirror, ...persisted });
        return this._finishOrder(_who === 'yaml' ? yamlIds ?? lsIds : _who === 'ha' ? haIds : lsIds, candidateIds);
    }

    // Shared tail for _resolveOrder: drops ids no longer present in candidateIds (e.g. an
    // entity removed from YAML), then appends any candidate missing from the chosen order
    // (e.g. a newly-added entity) at the end.
    _finishOrder(order, candidateIds)
    {
        const _known = new Set(candidateIds);
        const _result = order.filter(id => _known.has(id));
        for( const id of candidateIds ) if( !_result.includes(id) ) _result.push(id);
        return _result;
    }
}
