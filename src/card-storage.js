// What the card keeps between sessions and devices: its local state, Home Assistant's
// user data and the YAML configuration, merged by the "last one to speak wins" rules
// (readLocalState / writeLocalState). Part of HistoryCardState (added to it in
// history-explorer-card.js).

import { i18n } from "./languages.js";
import { keyOf, inYamlGroup, takeField, PLACEMENT_FIELDS, copiesOf } from "./history-entity-store.js";
import { GESTURE_SETTINGS, clampGesture, gestureSettings, applyGestures } from "./gesture-settings.js";
import { DAY_MS } from "./history-series.js";
import { askHa, TRY_AGAIN_MS } from "./ha-requests.js";
import { PERSISTENCE_CATEGORIES, CARD_SETTINGS, ENTRY_OPTION_FIELDS, CURVE_TOOLTIP_FIELDS, listOf, namesOfField, sameValue, splitHeight } from "./history-options.js";
import { Version } from "./version.js";

// --------------------------------------------------------------------------------------
// What is kept for the whole page — every card and the info panel, read before any card
// exists: the gesture settings, the info panel's switch and its config. On this device
// (localStorage) and in Home Assistant's user data (every device).
// --------------------------------------------------------------------------------------

const GESTURES_KEY = 'history-explorer-gestures';
// (the info panel's config, { enabled, config }: none when it's off)
const INFO_PANEL_KEY = 'history-explorer-info-panel';
// (Home Assistant only: the switch { enabled }, and the options for all the cards each one sets)
const INFO_PANEL_SWITCH_KEY = 'history-explorer-infopanel-enabled';

// The images this device keeps of Home Assistant's user data (saved as ha_*): the card's — its
// entities, its time range, its settings —, the info panel's switch, the gesture settings
const _HA_CARD_KEYS = ['entities', 'timeRangeHours', 'timeRangeMinutes', ...Object.keys(CARD_SETTINGS).filter(k => !CARD_SETTINGS[k].local)], _HA_KEYS = [..._HA_CARD_KEYS, 'infoPanelEnabled', 'gestures'];
const _pick = (keys, of) => Object.fromEntries(keys.map(k => [k, typeof of === 'function' ? of(k) : of[k]]));
// The card's settings (CARD_SETTINGS) under the names they're saved by — of (key, option): the
// name, get (key, option): the value
const _settingsAs = (of, get) => Object.fromEntries(Object.entries(CARD_SETTINGS).map(([k, { option }]) => [of(k, option), get(k, option)]));

const _readLocal = key => { try { return JSON.parse(window.localStorage.getItem(key)); } catch(e) { return null; } };
// A value kept on this device (nothing done when the browser refuses it: its room full, a private page)
const _writeLocal = (key, value) => { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch(e) {} };
const _removeLocal = key => { try { window.localStorage.removeItem(key); } catch(e) {} };
// A value of the user's data in Home Assistant, read, and written
const _readHa = (hass, key) => askHa(hass, { type: 'frontend/get_user_data', key }).then(r => r?.value);
const _writeHa = (hass, key, value) => askHa(hass, { type: 'frontend/set_user_data', key, value });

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
const PROBES_KEY = 'history-explorer_probes', PROBES_KEPT_MS = DAY_MS;
// The automatic Y axes (see card-charts.js _autoYAxis), the entity selector's widths and its
// lines' shorter forms on this device's screen, by card
const AXES_KEY = 'history-explorer_yaxes_', SELECTOR_KEY = 'history-explorer_selector_', FORMS_KEY = 'history-explorer_selector_forms_';
// The entities of each card that Home Assistant doesn't record (see live-states.js), by card
const UNRECORDED_KEY = 'history-explorer_unrecorded_';
const KEPT_KEYS = [CARD_KEY, GESTURES_KEY, INFO_PANEL_KEY, INFO_PANEL_SWITCH_KEY, VERSION_KEY];
const DERIVED_KEYS = [PROBES_KEY, AXES_KEY, SELECTOR_KEY, FORMS_KEY, UNRECORDED_KEY];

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
    if( _changed ) _writeLocal(GESTURES_KEY, _v);
    applyGestures(_v);
    return _changed;
}

// The entities Home Assistant doesn't record of every card shown on this device (keepUnrecorded)
export function unrecordedEntities()
{
    try { return [...new Set(Object.keys(window.localStorage).filter(k => k.startsWith(UNRECORDED_KEY)).flatMap(k => _readLocal(k) ?? []))]; } catch(e) { return []; }
}

// The states heard of those entities (live-states.js) kept on this device: the browser's own
// database, STATES_DB — as many as localStorage couldn't hold —, a state by its entity and its time.
// Refused by the browser (a private page, its room full): none kept
const STATES_DB = 'history-explorer', STATES_STORE = 'states', STATE_KEY_PATH = ['entity_id', 'last_updated'];
let _statesDb = null;
// (run(store): a request on the states, its transaction mode; → a promise of its answer)
const _inStates = (mode, run) => ( _statesDb ??= new Promise((res, rej) => {
    const q = window.indexedDB.open(STATES_DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STATES_STORE, { keyPath: STATE_KEY_PATH });
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
}) ).then(db => new Promise((res, rej) => {
    const q = run(db.transaction(STATES_STORE, mode).objectStore(STATES_STORE));
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
}));
// → a promise of those kept, each entity's in time order
export const keptStates = () => _inStates('readonly', s => s.getAll()).catch(() => []);
export const keepState = st => _inStates('readwrite', s => s.put(st)).catch(() => {});
export const dropStates = l => _inStates('readwrite', s => l.map(st => s.delete(STATE_KEY_PATH.map(k => st[k]))).at(-1)).catch(() => {});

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
    _readHa(hass, INFO_PANEL_KEY).then(v => {
        if( !v || _readLocal(INFO_PANEL_KEY) ) return;
        _writeLocal(INFO_PANEL_KEY, v);
        onKept?.();
    }, () => { window.__hxInfoPanelFetched = false; });
}

// Is the info panel on (on this device)?
export let infoPanelEnabled = !!infoPanelData();

// The look of curve e an entity's dialog was opened from (a click on its value, its menu's
// Info) — INFO_LOOK_FIELDS —, for the info panel to show it the same way. Taken once, by that
// entity's panel (takeInfoLook)
const INFO_LOOK_FIELDS = ['type', 'lineMode', 'interpolation', 'color', 'fill', 'width', 'dashMode', 'showPoints', 'showMinMax'];
let infoLook = null;
export function keepInfoLook(entityId, e)
{
    infoLook = { entityId, look: Object.fromEntries(INFO_LOOK_FIELDS.map(k => [k, e[k]])) };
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

// The last one to speak wins (CLAUDE.md), for one value of the card: where it's taken from —
// 'yaml' when the YAML spoke (its value now not its image: set, changed or removed — removed,
// its default back), winning if both did; else 'ha' when Home Assistant's spoke (multi: synced
// across devices); else 'local', this device's as it is. Neither kept (multi, local): the YAML's
function lastToSpeak({ yaml, yamlImage, ha, haImage, multi = true, local = true })
{
    if( !multi && !local ) return 'yaml';
    if( !sameValue(yaml, yamlImage) ) return 'yaml';
    if( multi && ha !== undefined && !sameValue(ha, haImage) ) return 'ha';
    return 'local';
}

// The fields a source spoke of — those its entry now says otherwise than its image (what it
// said last), option by option (sameValue: an entry written again in another order hasn't spoken). From
// another device (devices), never a field kept on each device (LOCAL_ONLY_FIELDS)
function spokenFields(now, image, devices)
{
    return [...new Set([...Object.keys(now ?? {}), ...Object.keys(image ?? {})])].filter(f => !sameValue(now?.[f], image?.[f]) && !( devices && LOCAL_ONLY_FIELDS.includes(f) ));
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
        const _from = this.askNow() - PROBES_KEPT_MS;
        return Object.entries(_readLocal(PROBES_KEY) ?? {}).filter(([, v]) => v?.at > _from).map(([id, v]) => [id, { fine: !!v.fine, hour: !!v.hour, at: v.at }]);
    }

    // Probes' verdicts (verdicts: [[id, { fine, hour }]]) kept, now — the older ones dropped
    keepProbes(verdicts)
    {
        _writeLocal(PROBES_KEY, Object.fromEntries([...this.keptProbes(), ...verdicts.map(([id, v]) => [id, { fine: v.fine, hour: v.hour, at: this.askNow() }])]));
    }

    // The entities of this card that Home Assistant doesn't record kept
    keepUnrecorded(ids)
    {
        _writeLocal(UNRECORDED_KEY + this.id, ids);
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
        _writeLocal(AXES_KEY + this.id, Object.fromEntries(Object.entries(axes).slice(-AXES_KEPT)));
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
            await _writeHa(this._hass, CARD_KEY + this.id, data);
            this._noteHa(_pick(_HA_CARD_KEYS, data));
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

    // The entities as the YAML gives them, before what was saved is applied
    _startFromYaml()
    {
        this.store.reset(copiesOf(this._pureYamlEntities ?? []));
    }

    // The state saved on this device — what it last wrote, its images of the YAML and of Home
    // Assistant with it — merged again with the YAML (the last one to speak) and applied, as
    // at a load: what's shown built from it by the caller (undoShown). Saving released: what
    // was saved is what's shown
    savedApplied()
    {
        this.releaseSaving();
        const _ls = this._readLocalSaved();
        this._startFromYaml();
        if( this._restoreSaved(_ls, _ls ? this._haAsLastSeen(_ls) : {}) ) this.applyInfoPanelState();
    }

    // What this device saves (_savedNow) written on this device (localStorage — the source
    // of truth for change detection: it holds the sources' images) → what was written
    _keepLocal()
    {
        const data = this._savedNow();
        _writeLocal(CARD_KEY + this.id, data);
        this.listenUnrecorded();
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
            // (the time range: its hours, or its minutes under an hour)
            timeRangeHours      : this.rangeHours(),
            timeRangeMinutes    : this.activeRange.minutes < 60 ? this.activeRange.minutes : 0,
            ..._settingsAs(k => k, k => this.state[k]),
            // YAML mirrors (last YAML value seen — detect YAML change across restarts)
            yaml_defaultTimeRange  : this.pconfig.yamlDefaultTimeRange,
            ..._settingsAs((k, o) => 'yaml_' + o, (k, o) => this.pconfig.yamlSettings?.[o]),
            yaml_defaultInfoPanel  : this.pconfig.defaultInfoPanel,
            yaml_gestures          : this.pconfig.gestures,
            yaml_entities          : this._yamlSeenEntities ?? this.store.statics().map(e => this.yamlEntryOf(e)),
            // HA user mirrors (last HA user value seen on this device — detect inter-device changes)
            ...Object.fromEntries(_HA_KEYS.map(k => ['ha_' + k, this._lastHa?.[k]])),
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
        if( inYamlGroup(e, yaml) !== true ) return e;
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
        if( !_ls ) {
            const _infoPanelChanged = this._restoreSaved(null, await _haRead);
            this._registerOptionsForAll();
            await this.writeLocalState();
            if( _infoPanelChanged ) this.applyInfoPanelState();
            return;
        }
        this._haSavedRead = _haRead.then(ha => {
            const _list = this.store.list, _now = this._savedNow();
            // (merged again from the YAML as it is, not from what the first merge made of it;
            // what it gives compared with the same merge of Home Assistant as last seen: the
            // same — nothing from it changed what's shown)
            // (decided only — _decideSaved: nothing shown changes until one is applied)
            const _merged = h => {
                this._startFromYaml();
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
        this._haSavedRead.then(() => { this._haSavedRead = null; this.writeLocalState(); this._registerOptionsForAll(); });
        const _infoPanelChanged = this._restoreSaved(_ls, this._haAsLastSeen(_ls));
        if( _infoPanelChanged ) this.applyInfoPanelState();
    }

    // Home Assistant's user data as this device last saw it (its images on this device)
    _haAsLastSeen(_ls)
    {
        const _ha = _pick(_HA_KEYS, k => _ls['ha_' + k]);
        return {
            haCard: _ha.entities === undefined && _ha.timeRangeHours === undefined ? null : _pick(_HA_CARD_KEYS, _ha),
            haInfoEnabled: _ha.infoPanelEnabled ?? undefined,
            haGestures: _ha.gestures ?? undefined,
        };
    }

    // This device's images of Home Assistant's user data (ha, else as _ls had them), for
    // the next writeLocalState
    _keepHaImages(_ls, { haCard, haInfoEnabled, haGestures })
    {
        const _ha = { ...haCard, infoPanelEnabled: haInfoEnabled, gestures: haGestures };
        this._lastHa = _pick(_HA_KEYS, k => _ha[k] ?? _ls?.['ha_' + k] ?? null);
    }

    // What Home Assistant's user data holds now (values, by _HA_KEYS): its image on this device
    _noteHa(values)
    {
        this._lastHa = { ...this._lastHa, ...values };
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
    // none spoke), settings (the card's: CARD_SETTINGS), infoPanel (null: as it is), gestures, images }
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
                 settings: this._resolveCardSettings(_ls, _haCard, _yamlImage, _noStatics),
                 infoPanel: this._resolveInfoPanel(_ls, _haInfoEnabled, _yamlImage),
                 gestures: this._resolveGestures(_ls, _haGestures, _yamlImage),
                 images: [_ls, { haCard: _haCard, haInfoEnabled: _haInfoEnabled, haGestures: _haGestures }] };
    }

    // What _decideSaved decided (d), applied — each change and its source's image together,
    // synchronous: nothing in between can stop one without the other. → whether the info
    // panel's switch changed (applyInfoPanelState: the caller's, after)
    _applySaved(d)
    {
        if( d.range ) this.setRange(d.range);
        this.applyCardSettings(d.settings);
        keepGestures(d.gestures);
        const _infoPanelChanged = d.infoPanel !== null && d.infoPanel.on !== infoPanelEnabled;
        if( _infoPanelChanged ) infoPanelEnabled = d.infoPanel.on;
        // (the YAML's: Home Assistant's too, once merged — see _registerOptionsForAll)
        if( d.infoPanel?.fromYaml ) this._infoPanelFromYaml = true;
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
        _writeLocal(SELECTOR_KEY + this.id, { most: w.most, all: w.all });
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
        _writeLocal(FORMS_KEY + this.id, forms);
    }

    // What was saved on this device (localStorage — the source of truth for change
    // detection, it holds all the mirrors), or null — nothing saved, or unreadable: as a new device
    _readLocalSaved()
    {
        return _readLocal(CARD_KEY + this.id);
    }

    // What Home Assistant's user data holds (may come from another device): the card's, the
    // info panel's switch, the gesture thresholds — read together. Failed: asked again until it's
    // read — taken as nothing saved, this device's state would be written over it. The card let go
    // meanwhile (letGo): never given, nothing more is made of it — the one made again reads its own
    async _readHaSaved()
    {
        let _saved;
        while( !( _saved = await Promise.all([CARD_KEY + this.id, INFO_PANEL_SWITCH_KEY, GESTURES_KEY].map(k => _readHa(this._hass, k))).catch(() => null) ) && this.contentValid )
            await new Promise(r => setTimeout(r, TRY_AGAIN_MS));
        if( !this.contentValid ) return new Promise(() => {});
        const [_card, _ipe, _g] = _saved;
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
        const _on = raw => this._resolvePersistenceDefault(raw, defaultAll).has(category);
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
        // (a YAML curve in its YAML group: only what the card can set — settableEntry: the rest
        // is the YAML's, whatever was saved)
        const _yamlEntities = this.store.statics();
        const _unsettable = this.unsettableFields();
        const _read = list => ( list ?? [] ).map(e => this.settableEntry(splitHeight(typeof e === 'string' ? { entity: e } : { ...e }), _yamlEntities, _unsettable));
        const _lsEntities   = _read(_ls?.entities);
        const _haEntities   = _read(_haCard?.entities);
        // The YAML's entries as they are (pure, pre-merge, a copy: the entries themselves go
        // on living in the card) — what the card goes back to, see initialConfiguration
        this._pureYamlEntities = copiesOf(_yamlEntities);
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
        this._yamlSeenEntities = copiesOf(_yamlSeen);
        const _haMirror     = _read(_ls?.ha_entities);
        const _ids = (list, isStatic) => list.filter(e => !!e.isStatic === isStatic).map(keyOf);

        // Union of entity ids to resolve: current YAML statics, always. A genuinely dynamic
        // entity (isStatic falsy, known only from localStorage or HA) has no YAML entry to
        // fall back to, so — unlike static entities — it defaults to full persistence
        // ('all') when the card-level option isn't configured at all; an explicit
        // `enable_multidevice_persistence: none` (or `enable_persistence: none`) opts back out. A
        // static entity removed from YAML is dropped either way — never resurrected from a stale
        // local/HA snapshot.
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

        // (the next free dynamic group id)
        this.store.setNextGroupId();
    }

    // Option k of curve e as the YAML gives it — its own YAML line (as written, before what the
    // card or another device made of it), else its graph's, entityOptions', the card's (see
    // yamlEntryOf); a curve added from the card: what the levels give it
    yamlOptionOf(e, k)
    {
        const _own = this._yamlLineOf(e) ?? { entity: e.entity, groupId: e.groupId };
        return this.yamlEntryOf(_own)[k];
    }

    // The YAML's own line of curve e (undefined: a curve added from the card)
    _yamlLineOf(e)
    {
        return this._pureYamlEntities?.find(m => keyOf(m) === keyOf(e));
    }

    // Option k of curve e as its own YAML line writes it (undefined: not there, or a curve
    // added from the card)
    yamlOwnOptionOf(e, k)
    {
        return this._yamlLineOf(e)?.[k];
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
        const _e = _yamlE ?? { entity: _localE.entity }, _placement = this._persistedFieldSets(_e, false);
        const _keySrc = ( _placement.multi.has('groupId') && _haSpoke.some(f => PLACEMENT_FIELDS.includes(f)) ) ? _haE :
                        ( _placement.multi.has('groupId') || _placement.local.has('groupId') ? _localE : null );
        const _placed = _yamlSpoke.some(f => PLACEMENT_FIELDS.includes(f));
        const _atYamlHome = !!_yamlE && ( _placed || !_keySrc || inYamlGroup(_keySrc, [_yamlE]) === true );
        const { multi: _multiFields, local: _localFields } = this._persistedFieldSets(_e, _atYamlHome);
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
        for( const _f of _enabledFields )
            if( _localE ) takeField(_result, _localE, _f);
        for( const _f of _multiFields )
            if( _haSpoke.includes(_f) ) takeField(_result, _haE, _f);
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
            takeField(_result, _yamlE ?? {}, _f);
        }
        if( _keySrc ) for( const _f of PLACEMENT_FIELDS ) takeField(_result, _keySrc, _f);
        // The options the YAML changed: its own — the entity's line's, else none, its levels
        // applied when it's built (see yamlEntryOf) —; its placement changed, the whole
        // placement its (the fields of PLACEMENT_FIELDS go together) — an orphan's: none, no YAML
        // speaks for it
        for( const _f of _atYamlHome ? new Set([..._yamlSpoke, ...( _placed ? PLACEMENT_FIELDS : [] )]) : [] ) {
            takeField(_result, _yamlE, _f);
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
        return this.rangeAtLeast(60 * ( _from?.timeRangeHours || 0 ) + ( _from?.timeRangeMinutes || 0 )) || null;
    }

    // --- Last one to speak wins — the card's settings (CARD_SETTINGS) ---
    // Each resolved as the time range is (_cardPersists('range')) — a local one kept on this device,
    // whatever the persistence options —, its YAML being its option.
    // → by its field, undefined: its option's
    _resolveCardSettings(_ls, _haCard, _yamlImage, noStatics)
    {
        return _settingsAs(k => k, (k, option) => {
            const _who = lastToSpeak({ yaml: this.pconfig.yamlSettings?.[option], yamlImage: _yamlImage?.['yaml_' + option],
                                       ha: _haCard?.[k], haImage: _ls?.['ha_' + k], ...( CARD_SETTINGS[k].local ? { multi: false } : this._cardPersists('range', noStatics) ) });
            return _who === 'yaml' ? undefined : _who === 'ha' ? _haCard[k] : _ls?.[k];
        });
    }

    // --- Last one to speak wins — the info panel's switch ---
    // Synced on every device of the user, whatever the persistence options (an exception
    // agreed by the user, CLAUDE.md), its YAML being defaultInfoPanel (removed: off, its
    // default). → { on, fromYaml: the YAML spoke }, null when neither spoke (it stays as read
    // from localStorage when the module loaded)
    _resolveInfoPanel(_ls, _haInfoEnabled, _yamlImage)
    {
        const _who = lastToSpeak({ yaml: this.pconfig.defaultInfoPanel, yamlImage: _yamlImage?.yaml_defaultInfoPanel, ha: _haInfoEnabled, haImage: _ls?.ha_infoPanelEnabled });
        if( _who === 'local' ) return null;
        return _who === 'yaml' ? { on: !!this.pconfig.defaultInfoPanel, fromYaml: true } : { on: _haInfoEnabled, fromYaml: false };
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
        _writeHa(this._hass, GESTURES_KEY, _v).then(() => { this._noteHa({ gestures: _v }); this._keepLocal(); }, () => {});
    }

    // The options for all the cards this card's YAML sets: { name: value } — infoPanel whole, as the
    // panel takes it from one card (writeInfoPanelConfig); each gesture on its own (_resolveGestures)
    _optionsForAll()
    {
        const P = this.pconfig, _set = { defaultInfoPanel: P.defaultInfoPanel, infoPanel: P.infoPanelConfig, ...Object.fromEntries(Object.entries(P.gestures).map(([k, v]) => [`gestures.${k}`, v])) };
        return Object.fromEntries(Object.entries(_set).filter(([, v]) => v !== undefined && v !== null));
    }

    // Register the options for all the cards (_optionsForAll) with HA user key and detect
    // conflicts across cards: an option two of them set differently, an alert.
    // This re-registers with a fresh timestamp on every load, unconditionally — that's
    // required for cleanup of stale/removed cards to work at all (deleting a card/view
    // generates no HA event, so only surviving cards reasserting themselves can ever
    // detect and clean up a stale entry). Once the saved state is merged: the info panel's switch
    // as the YAML just set it (_infoPanelFromYaml) saved with it, for the user's other devices — as
    // when it's clicked (toggleInfoPanel).
    async _registerOptionsForAll()
    {
        try {
            const { enabled, cards = {} } = await _readHa(this._hass, INFO_PANEL_SWITCH_KEY) || {}, _globalData = { enabled, cards };
            const _mine = this._optionsForAll(), _registered = this.id in cards;
            delete cards[this.id];
            const _differs = c => Object.keys(_mine).filter(k => k in c.options && !sameValue(c.options[k], _mine[k]));
            const _others = Object.entries(cards).filter(([, c]) => _differs(c).length);
            const _registryChanged = _registered || Object.keys(_mine).length > 0;
            if( Object.keys(_mine).length ) cards[this.id] = { options: _mine, ts: this.askNow() };
            if( _others.length ) {
                const _options = [...new Set(_others.flatMap(([, c]) => _differs(c)))];
                alert([i18n('ui.label.options_conflict'), ..._options.flatMap(k => ['', k, ...Object.entries(cards).filter(([, c]) => k in c.options).map(([id, c]) => `  ${id}: ${JSON.stringify(c.options[k])}`)])].join('\n'));
                delete cards[_others.reduce((a, b) => a[1].ts < b[1].ts ? a : b)[0]];
            }

            const _fromYaml = this._infoPanelFromYaml, _on = infoPanelEnabled;
            if( _fromYaml ) _globalData.enabled = _on;
            if( _registryChanged || _fromYaml ) await _writeHa(this._hass, INFO_PANEL_SWITCH_KEY, _globalData);
            // (HA's image: what it holds, once written — see writeLocalState)
            if( _fromYaml ) { this._infoPanelFromYaml = false; this._noteHa({ infoPanelEnabled: _on }); this._keepLocal(); }
        } catch(e) {}
    }

    // The fields of an entity whose value is saved: { multi (synced across devices —
    // enable_multidevice_persistence), local (kept on this device — enable_persistence) } —
    // the enable_* options of entry e — a YAML entity's own, else its graph's, its group's; any's,
    // entityOptions' (resolveOption) —, else the card's 'entities' switch, which defaults to every
    // field for an entity added from the card (no YAML value to fall back to) and to none for a
    // YAML one. A 'local' field (never synced) is
    // never in multi: kept on this device by enable_persistence only. atYamlHome: a YAML curve
    // in its YAML group — a parameter the card can't set (unsettableFields) in neither (see
    // settableEntry)
    _persistedFieldSets(e, atYamlHome)
    {
        const _at = e.isStatic ? e : { entity: e.entity };
        const _resolve = option => {
            const _own = this.resolveOption(_at, option);
            if( _own !== undefined ) return this.resolveEntityPersistenceFields(_own, option);
            const _cardSet = this._resolvePersistenceDefault(this.pconfig[option], !e.isStatic);
            return _cardSet.has('entities') ? new Set(Object.keys(ENTITY_FIELD_SCOPE)) : new Set();
        };
        const _multi = new Set(_resolve('enableMultidevicePersistence'));
        for( const _f of LOCAL_ONLY_FIELDS ) _multi.delete(_f);
        const _local = new Set(_resolve('enablePersistence'));
        if( atYamlHome ) for( const _f of this.unsettableFields() ) { _multi.delete(_f); _local.delete(_f); }
        return { multi: _multi, local: _local };
    }

    // Is what graph g holds — its entities' group — saved? A YAML graph's (one holding a
    // YAML entity) follows that entity's options — not saved, by default; a graph added
    // from the card is
    graphPlacementPersisted(g)
    {
        const { multi, local } = this._persistedFieldSets(g.entities.find(e => e.isStatic) ?? g.entities[0]);
        return multi.has('groupId') || local.has('groupId');
    }

    // The info panel switched on or off (the options menu): on every device, and saved where
    // the panel reads it
    toggleInfoPanel()
    {
        infoPanelEnabled = !infoPanelEnabled;
        // (HA's image: what it holds, once written — see writeLocalState)
        const _v = infoPanelEnabled;
        // (beside it: the options for all the cards each one sets, kept — _registerOptionsForAll)
        _readHa(this._hass, INFO_PANEL_SWITCH_KEY).then(d => _writeHa(this._hass, INFO_PANEL_SWITCH_KEY, { ...d, enabled: _v })).then(() => { this._noteHa({ infoPanelEnabled: _v }); this._keepLocal(); }, () => {});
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
        if( infoPanelEnabled && !this.pconfig.infoPanelConfig && !forceUpdate ) return;
        const _data = infoPanelEnabled ? { enabled: true, config: this.pconfig.infoPanelConfig } : null;
        if( _data ) _writeLocal(INFO_PANEL_KEY, _data); else _removeLocal(INFO_PANEL_KEY);
        try { await _writeHa(this._hass, INFO_PANEL_KEY, _data); } catch(e) {}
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
    // to fall back to) default to 'all' — unless explicitly overridden with 'none' — while static
    // entities and range default to 'none', since they always have a YAML value to fall back to.
    _resolvePersistenceDefault(raw, defaultAll)
    {
        if( raw !== undefined ) return raw;
        return new Set(defaultAll ? PERSISTENCE_CATEGORIES : []);
    }

    // Entity-scope persistence option: a list of specific field names, or 'entities'/'all' as
    // a shorthand for all coverable fields (the whole entity), or 'none' to explicitly cover
    // none of them. Shared by enable_multidevice_persistence and enable_persistence
    // entity-level parsing.
    resolveEntityPersistenceFields(value, option)
    {
        if( value === undefined || value === null ) return undefined;
        // (a field by its option's names — lineWidth: width —, as everywhere in the YAML)
        const _fields = Object.keys(ENTITY_FIELD_SCOPE);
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
