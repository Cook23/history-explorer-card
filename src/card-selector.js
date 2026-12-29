// The entity selector: its dropdown (the entities listed, filtered, navigated with the
// keyboard) and what it adds — one entity or every match of a wildcard, through the type
// menu — or removes. Part of HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { unitOfState, isMissingState, withUnit } from "./history-units.js";
import { seriesAttributes, isAttributeGroup, seriesId, attributeLabel, readableName, seriesOfGraphs, seriesOf, domainOf } from "./history-series.js";
import { configWarning, BINARY_DOMAINS, sameValue, TOOLBARS } from "./history-options.js";
import { UNIT_CLASSES } from "./history-default-colors.js";
import { foldText } from "./legend-names.js";
import { maxOf, naturalOrder } from "./history-arrays.js";
import { LEAD_EM, LINE_TEXT_GAP_EM, LINE_PAD_EM, emOf, flatWidths, MENU_Z, elementOf } from "./card-menus.js";
import { unrecordedEntities } from "./card-storage.js";
import { listenStates } from "./live-states.js";
import { askHa, askWithoutPause } from "./ha-requests.js";

// The names of entities just added, shown in bold in the selector's field that long (ms): a
// visual confirmation the add was taken — nothing to read, they were shown before
const ADDED_CONFIRM_MS = 500;

// The domains never offered by the entity selector (nothing to draw)
const UNLISTED_DOMAINS = ['automation', 'script', 'zone', 'camera', 'persistent_notification', 'timer', 'update'];
const moment = window.HXLocal_moment;
const Chart = window.HXLocal_Chart;

// What follows the name of a line opening a submenu
const _SUB_MARK = ' ▸';
// The room between a line and the tooltip over it (px: showMessage puts a message's top 16 px
// over its point, its bottom a few px under it)
const _TIP_GAP = 10;
// How much higher than its field's top a tooltip over the field is put (px — its shadow kept off
// the field)
const _TIP_RAISE = 2;

// The selectors: the toolbars' fields (0, 1: the top one's, the bottom one's) and, from
// MENU_SELECTOR on, a menu's (Entity ▸ — the curve menu of toolbar i: MENU_SELECTOR + i), the
// same in every way but what a choice does (a series chosen, not added: see _selectSeries)
export const MENU_SELECTOR = 2;
const _SELECTORS = [...TOOLBARS, ...TOOLBARS.map(i => MENU_SELECTOR + i)];

// The titles of the blocks of a selector's list (_orderSelectorLines: its line's _block) —
// set by the user: the types of the card's curves, the other measures', the other binary
// sensors', the rest
const _BLOCK_TITLES = ['selector_used', 'selector_measures', 'selector_binaries', 'selector_misc'];
// What an entity selector's field says while it's empty, by its list's state (_listState): none
// yet, asked; there; there, but couldn't be made again the last time; none, it couldn't be got
const _LIST_TEXTS = { loading: 'ui.label.loading', ready: 'ui.label.type_to_search', outdated: 'ui.label.list_outdated', unavailable: 'ui.label.list_unavailable' };

const _isMenuSelector = idx => idx >= MENU_SELECTOR;

export class CardSelector
{
    // --------------------------------------------------------------------------------------
    // The entity selector
    // --------------------------------------------------------------------------------------

    // Selector i's field (input) listened to — its focus, its text, its keys — and its list's
    // lines previewed under a pointer (a toolbar's: what adding it would do)
    bindEntitySelector(i, input)
    {
        if( !input ) return;
        // (its text placed as its list's lines', once it's laid out)
        requestAnimationFrame(() => this.alignFieldText(i));
        input.addEventListener('focusin', () => this.entitySelectorFocus(i), true);
        input.addEventListener('click', () => this.entitySelectorFocus(i), true);
        input.addEventListener('focusout', () => this._closeSelectorIfLeft(i), true);
        input.addEventListener('input', () => this.entitySelectorEntered(i), true);
        input.addEventListener('keydown', e => this.entitySelectorKeyDown(i, e), true);
    }

    // The lines items of selector idx in box — a device's entities, or an entity's value and its
    // attributes —, each its series (name) in its dataset, and its look (seriesLook, in the item: its
    // symbol, its title over the cascade, its tooltip), where it has a symbol
    _fillSeries(idx, box, items)
    {
        this.fillMenuItems(box, items).forEach((a, i) => {
            const it = items[i];
            if( it.name ) a.dataset.series = it.name;
            if( it.lead ) a._look = it;
        });
        this._listenPreview(idx, box);
    }

    // A box of series of selector i (_fillSeries) listened to once: the entry a pointer is over
    // previewed at the pointer — once per entry —, the one highlighted with the keyboard over it; the pointer's on a
    // sign that a pointer is there: a move — a mouse's or a pen's hover, a finger dragged along
    // the list —, or a contact; never on an entry the list's scrolling brings under a pointer
    // still or gone. Choosing still happens on the entry's own click. Delegated on the box, so
    // it survives its entries made again. (Its hover through Chart.hecUi.hover, as every hover
    // of the card: a pen silent for a while, gone, ends it as a leaving does)
    _listenPreview(i, box)
    {
        if( box._previewListened ) return;
        box._previewListened = true;
        let _previewed = null;
        const _preview = (e) => {
            // (a line that adds only: never an entity opening its attributes, nor a look's Entity ▸)
            const _l = e.target.closest('a'), _a = _l?._look?.said ? _l : null;
            // (where the pointer came on the line, just over the line — never on it: kept there
            // while it stays on it)
            if( _a && _a !== _previewed ) { _previewed = _a; this._sayAdding(_a._look, i, { x: e.clientX, y: _a.getBoundingClientRect().top - _TIP_GAP, el: _a }); }
            else if( !_a ) _gone();
        };
        // (no line under the pointer — between them, on a title, out of the box —: the tooltip
        // fades out at once (Chart.hecUi.FADE), never left for its reading time)
        const _gone = () => { if( _previewed ) Chart.hecUi.closeMessage(_previewed); _previewed = null; };
        Chart.hecUi.hover(box, () => {}, _gone, _preview);
        // (a line highlighted with the keyboard: over it)
        box._onHighlight = a => { if( a._look?.said ) { const r = a.getBoundingClientRect(); this._sayAdding(a._look, i, { x: r.left + r.width / 2, y: r.top - _TIP_GAP, el: a }); } };
    }

    // The box selector idx's lists are placed in: a toolbar's (#tb_N), a menu's toolbar's
    _selectorBar(idx)
    {
        return _isMenuSelector(idx) ? this.menuParent(idx - MENU_SELECTOR) : this.byId(`tb_${idx}`);
    }

    // Menu i's selector (MENU_SELECTOR + i): its list and its series submenu made the first
    // time, as a toolbar's (the same lines), in the menu's toolbar → its index
    menuSelector(i)
    {
        const k = MENU_SELECTOR + i;
        if( !this.byId(`es_${k}`) ) {
            const _bar = this._selectorBar(k), _ref = this.byId('es_0') ?? this.byId('es_1');
            for( const [part, ref] of [['', _ref], ['_series', this.byId(`${_ref?.id}_series`)]] ) {
                const d = elementOf(`<div id="es_${k}${part}"></div>`);
                d.style.cssText = ref?.style.cssText ?? 'display:none;position:absolute;';
                // (its look as the toolbar's, never the widths that one was fitted to: its own
                // from what it shows — its least width the toolbar's as built, see _fitMenuToSubmenus)
                Object.assign(d.style, { width: '', maxWidth: '', minWidth: ref?.dataset.minWidth !== undefined ? ref.dataset.minWidth + 'px' : d.style.minWidth });
                d.style.display = 'none';
                d.style.zIndex = String(MENU_Z + 4);
                if( ref?.hasAttribute('tabindex') ) d.tabIndex = 0;
                _bar?.appendChild(d);
            }
            this._fillSelectorLines(k, this._entityList?.groups ?? []);
        }
        return k;
    }

    // Selector input_idx's list shown — ordered, its lines fitted, placed and opened (openMenu)
    // whole, its blocks titled — its height all its lines', whatever its field holds —, then
    // filtered by its field's text (_filterSelectorLines); one open: laid out again (its lines made again — see
    // refreshEntityList)
    openSelectorList(input_idx)
    {
        let input = this.byId(`b7_${input_idx}`);
        let dropdown = this.byId(`es_${input_idx}`);
        if( !input || !dropdown ) return;
        // (a toolbar's: as wide as the field — the room its submenus open in, over it (the
        // devices, the entities: the cascade, fitCascade) —, its lines fitted to it,
        // fitEntityLines; a menu's: see below)
        this._orderSelectorLines(input_idx);
        this._filterSelectorLines(input_idx, '');
        if( !_isMenuSelector(input_idx) ) this.fitEntityLines(input_idx, input.getBoundingClientRect().width);
        // Position relative to input: below if top selector (idx=0), above if bottom selector (idx=1)
        const inputRect = input.getBoundingClientRect();
        // (opened from its field — below it, or above it: openMenu, as every menu)
        // (a menu's — Entity ▸ —: a submenu of the cascade under its field's box, as wide —
        // both right-aligned, so left-aligned too —, its lines fitted again only when that
        // width changes)
        if( _isMenuSelector(input_idx) ) {
            const _sub = input.closest('[id$="_sub"]'), _box = _sub.getBoundingClientRect(), _w = _box.width;
            if( dropdown._fitted !== _w ) { dropdown._fitted = _w; this.fitEntityLines(input_idx, _w); }
            this.openMenu(dropdown, _box.right, 'right', _w, _sub);
        } else this.openMenu(dropdown, inputRect.left, 'left', inputRect.width, input);
        this.alignFieldText(input_idx);
        // (kept on its field — see followAnchor)
        this.followAnchor(dropdown, input, () => this.closeSelector(input_idx));
        if( input.value ) this._filterSelectorLines(input_idx);
    }

    // Selector idx's list hidden
    hideSelectorList(idx)
    {
        const dropdown = this.byId(`es_${idx}`);
        if( dropdown ) dropdown.style.display = 'none';
    }

    // Selector idx's list filtered by text (its field's; none: every line) — at its opening,
    // at each change of its field's text (never laid out again for it: entitySelectorEntered)
    _filterSelectorLines(idx, filter = this.byId(`b7_${idx}`)?.value)
    {
        const dropdown = this.byId(`es_${idx}`);
        if( filter === undefined || !dropdown ) return;
        const isWildcard = filter.indexOf('*') >= 0;
        const _matches = this.entityMatcher(filter);
        // (a group's line — a device, or an integration's entities without one — shown when
        // one of its entities matches, as an entity's line did before: its label and its
        // entity folded once, at its first search — the list is built anew when they change:
        // each keystroke compares only; the entities matching kept for its submenu)
        for( let i of dropdown.getElementsByTagName('a') ) {
            i._folded ??= i._entities.map(id => [id, foldText(this._selectorLabel(id)), foldText(id)]);
            i._matched = i._folded.filter(([, l, e]) => _matches(l, e)).map(([id]) => id);
            const match = i._matched.length > 0;
            i.style.display = match ? 'block' : 'none';
            i.style.fontWeight = (match && isWildcard) ? 'bold' : 'normal';
        }
        this._lineSeparators(dropdown);
    }

    entitySelectorFocus(idx)
    {
        // (the list couldn't be got, or be made again: asked again — set by the user)
        if( ['outdated', 'unavailable'].includes(this._listState) ) { askWithoutPause(); this._collectEntities(); }
        // (opened once: a click in a field without the focus gives its focus, then its click —
        // the click there to open a list closed while its field has the focus: after Escape, an add)
        this.hideSelectorList(idx ^ 1);
        if( this.selectorListOpen(idx) ) return;
        this.openSelectorList(idx);
    }

    // The dropdown of selector idx (and its series submenus) closed, unless the focus is
    // still in it, in a submenu or in the input field — checked once the focus has moved
    // (whenFocusLeaves, as every menu)
    _closeSelectorIfLeft(idx)
    {
        const q = id => this.byId(id);
        const _dropdown = q(`es_${idx}`);
        this.whenFocusLeaves(() => [...( _dropdown._cascade ?? [_dropdown] ), q(`b7_${idx}`)], () => this.closeSelector(idx))();
    }

    // Selector idx closed: its dropdown and the submenus over it
    closeSelector(idx)
    {
        this.hideSeriesMenu(idx);
        this.hideSelectorList(idx);
    }

    entitySelectorEntered(idx)
    {
        const dropdown = this.byId(`es_${idx}`), input = this.byId(`b7_${idx}`);

        // Refilter if already open (typing, paste, voice input, autofill, or a script
        // setting .value and firing this same event to keep the dropdown in sync). Only
        // reopen a closed dropdown if the field genuinely has focus — a synthetic 'input'
        // fired by resetEntityInput after the user has already moved away from the field
        // must not pop the dropdown back open.
        const _open = this.selectorListOpen(idx);
        if( !_open && input.getRootNode().activeElement !== input ) return;
        if( _open ) this._filterSelectorLines(idx);
        else this.openSelectorList(idx);

        // Clear keyboard highlight on text change
        this.clearHighlight(dropdown);
    }

    entitySelectorKeyDown(idx, event)
    {
        const dropdown = this.byId(`es_${idx}`);
        const input    = this.byId(`b7_${idx}`);

        this.menuKeyDown(event, dropdown, {
            onClose: () => {
                input.value = '';
                input.style.fontWeight = '';
            },
            onEnter: () => {
                // Entity selector-specific: a wildcard pattern takes every entity the list
                // shows at once, instead of activating a single item (a menu's selector
                // chooses one series: never) — their display types over the list
                if( this._adds(idx) && input.value.indexOf('*') >= 0 ) {
                    const ids = this.shownLines(dropdown).flatMap(a => a._matched ?? []);
                    this._openWildcardDisplay(idx, ids, input.value);
                    return true; // handled — don't also click _sel
                }
                return false; // let the default click on _sel happen
            },
        });
    }

    // Series id chosen in the selector idx of a menu that doesn't add (an entity, or one of its
    // attributes — Entity ▸ of a look), shown as label in its field: the menu goes on with it
    _selectSeries(idx, id, label)
    {
        this.byId(`b7_${idx}`).value = label;
        this.closeSelector(idx);
        this.menuSeriesChosen(idx - MENU_SELECTOR, id);
    }

    // Does selector idx add what it offers? (the card's, a graph's Add ▸ — not a menu's
    // Entity ▸ of a look)
    _adds(idx)
    {
        return !_isMenuSelector(idx) || this.addsToGraph(idx);
    }

    // The name of an entity's own value, the first line of its attributes' menu
    _valueName()
    {
        return i18n('ui.menu.series_value');
    }

    // A series line of selector idx in box: label — one that adds, its symbol before it
    // (addStatus, seriesLook) and its display types ▸ over box (refused: greyed, not taken) —
    // else chosen at once (_selectSeries); recorded: an entity's line, whether it is recorded
    _seriesItem(idx, box, id, label, recorded = undefined)
    {
        if( !this._adds(idx) ) return { label, name: id, ...this.seriesLook(id, { recorded }), choose: () => this._selectSeries(idx, id, this.nameByMode(id, 'full')) };
        const _how = this.addStatus(idx, id);
        return { label: this._opening(label), ...this.seriesLook(id, { recorded, ..._how }), disabled: !!_how.why, opens: true,
                 choose: line => this._openSeriesDisplay(idx, box, line, id, _how.status) };
    }

    // The first submenu of selector idx over its list: ← or Escape from it, back to the field;
    // the focus leaving them all, the selector closed
    _listenOver(idx, dropdown, box)
    {
        dropdown._focusTarget = this.byId(`b7_${idx}`);
        dropdown._whenLeft = () => this._closeSelectorIfLeft(idx);
        this.listenCascadeBox(dropdown, box);
    }

    // The box a line of box opens over it, further in the cascade (made at its first use)
    _moreBox(box)
    {
        const _next = this.byId(`${box.id}_more`) ?? this.cascadeBox(box, `${box.id}_more`);
        this.listenCascadeBox(box._root ?? box, _next);
        return _next;
    }

    // Whether the entity selector idx's list is open
    selectorListOpen(idx)
    {
        return this.byId(`es_${idx}`)?.style.display === 'block';
    }

    // The graphs showing one of series ids
    _graphsShowing(ids)
    {
        return this.graphs.filter(g => g.entities.some(e => ids.includes(e.entity)));
    }

    // The display types of series id (status: addStatus') in a submenu over box, from its
    // line — its band says what it is (no tooltip: set by the user); one shown already: its
    // graphs flagged. Its one type taken at once by Enter (the submenu never seen): said over
    // the field, as the card's tooltip says it
    _openSeriesDisplay(idx, box, line, id, status)
    {
        const _next = this._moreBox(box);
        const _shownIn = this._graphsShowing([id]);
        if( status === 'second' ) this.flagGraphs(_shownIn);
        this.openAddDisplay(idx, box, line, _next, [id]);
        if( _next.style.display === 'none' ) this._sayAdding(line._look, idx, null, _shownIn[0]);
    }

    // A wildcard pattern's entities ids in selector idx: those it would add as new curves
    // (addStatus) — their display types over its list, titled by the pattern —, the others
    // left out, said, their graphs flagged
    _openWildcardDisplay(idx, ids, pattern)
    {
        const _new = ids.filter(id => this.addStatus(idx, id).status === 'add');
        const _out = ids.filter(id => !_new.includes(id));
        if( _out.length ) {
            this._sayAdding(this.seriesLook(_out.join('; '), { status: 'refused', why: i18n('ui.label.already_exists') }), idx);
            this.flagGraphs(this._graphsShowing(_out));
        }
        const _dropdown = this.byId(`es_${idx}`);
        const _line = this.shownLines(_dropdown)[0];
        const _box = this.byId(`es_${idx}_series`);
        if( !_new.length || !_line || !_box ) return;
        this._listenOver(idx, _dropdown, _box);
        this.openAddDisplay(idx, _dropdown, _line, _box, _new, this.seriesLook(pattern, { status: 'add' }));
    }

    // The submenu of selector idx for the type of dropdown line typeLine — the devices of its
    // entities the filter keeps (selectorGroups), each ▸ opening its entities in a submenu over
    // this one (_openEntities) — one only too: set by the user, an entity is never added
    // without its name seen in the menu. As every submenu: over the
    // dropdown, level with its line (the cascade, see openInCascade); ← or Escape back to the
    // dropdown's field
    showGroupMenu(idx, typeLine)
    {
        const _dropdown = this.byId(`es_${idx}`);
        const _sub = this.byId(`es_${idx}_series`);
        if( !_dropdown || !_sub ) return;
        this._listenOver(idx, _dropdown, _sub);
        const _devices = this.selectorGroups(typeLine._matched ?? typeLine._entities);
        const _items = _devices.map(d => ({ label: this._opening(d.name), opens: true, choose: line => {
            this._openEntities(idx, _sub, line, this._moreBox(_sub), d.entities);
        } }));
        // (each device's line its entities, as a type's line holds its own)
        this.fillMenuItems(_sub, _items).forEach((a, i) => { a._entities = _devices[i].entities; });
        this.openInCascade(_dropdown, typeLine, _sub);
    }

    // The entities ids of a device, in box opened over parent from line: each by its own name,
    // its source before it (seriesLook); one with attributes that can be shown marked ▸, opening them
    // in a submenu over this one
    // (its value first, then them — see _openSeries), the other ones chosen at once, with their
    // value — set by the user: a value shown in the cascade's last menu only, the one it's chosen in
    _openEntities(idx, parent, line, box, ids)
    {
        const _items = ids.map(id => this._hasAttributes(id)
            ? { label: this._entityLabel(id), ...this.seriesLook(id, { recorded: this._recorded.has(id) }), opens: true, choose: l => {
                this._openSeries(idx, box, l, this._moreBox(box), id, null);
            } }
            : this._seriesItem(idx, box, id, this._entityLabel(id), this._recorded.has(id)));
        this._fillSeries(idx, box, _items);
        this.openInCascade(parent, line, box);
    }

    // A line's name when it opens a submenu: ▸ after it
    _opening(name)
    {
        return name + _SUB_MARK;
    }

    // The series lines of entity_id at path (null: its value, then its attributes; else the
    // sub-attributes of the dictionary or the list at path), as the cascade writes them — the
    // menu (_openSeries) and its measure (_cascadeWidths) alike → [{ key: the attribute (null:
    // the value), sid: the series (null: a group of sub-attributes, ▸), text }]
    _seriesLines(entity_id, path)
    {
        const _state = this._hass.states[entity_id];
        const _name = k => attributeLabel(path === null ? k : k.slice(path.length + 1));
        return [ ...( path === null ? [{ key: null, sid: entity_id, text: this._withValue(this._valueName(), entity_id) }] : [] ),
                 ...seriesAttributes(_state, path).map(k => isAttributeGroup(_state, k) ? { key: k, sid: null, text: this._opening(_name(k)) }
                                                                                        : { key: k, sid: seriesId(entity_id, k), text: this._withValue(_name(k), seriesId(entity_id, k)) }) ];
    }

    // Does entity id have attributes the selector offers? (its line ▸, opening them)
    _hasAttributes(id)
    {
        return seriesAttributes(this.stateOf(id)).length > 0;
    }

    // An entity's line in the selector's cascade: its own name — ▸ when it has attributes, else
    // with its value (the cascade's last menu: see _openEntities)
    _entityLabel(id)
    {
        return this._hasAttributes(id) ? this._opening(this.nameByMode(id, 'entity')) : this._withValue(this.nameByMode(id, 'entity'), id);
    }

    // A name as the selector writes it with series id's value after it (_valueText): 'name
    // (value)', none: the name alone
    _withValue(name, id)
    {
        const v = this._valueText(id);
        return v ? `${name} (${v})` : name;
    }

    // The series of entity_id at path (null: its value and its attributes; else the
    // sub-attributes of the dictionary or the list at path), each with its current value, in
    // box, opened over parent from line; one holding sub-attributes (isAttributeGroup) marked
    // ▸, opening them in a submenu over this one — the cascade, at any depth
    _openSeries(idx, parent, line, box, entity_id, path)
    {
        const _group = (k, text) => ({ label: text, opens: true,
            choose: groupLine => {
                this._openSeries(idx, box, groupLine, this._moreBox(box), entity_id, k);
            } });
        const _items = this._seriesLines(entity_id, path).map(x => x.sid ? this._seriesItem(idx, box, x.sid, x.text) : _group(x.key, x.text));
        if( _items.length ) _items[0].marked = true;
        this._fillSeries(idx, box, _items);
        this.openInCascade(parent, line, box);
    }

    hideSeriesMenu(idx)
    {
        const _dropdown = this.byId(`es_${idx}`);
        if( _dropdown ) this.closeCascade(_dropdown);
    }

    // --------------------------------------------------------------------------------------
    // The entities listed: filters and collection
    // --------------------------------------------------------------------------------------

    // Normalizes a YAML entity-pattern option into a list of compiled regexes. Accepts, for
    // each element (or the value itself, if not an array): a plain string pattern, or an
    // object with an 'entity' string field (the older `- entity: ...` form still used by
    // per-entity `exclude:`). Anything else is logged and skipped rather than thrown —
    // one malformed element never prevents the valid ones around it from working.
    // Used for both the global filterEntities/excludeFilterEntities options and the
    // per-entity exclude option, so both accept the same set of formats.
    buildFilterRegexList(filterValue)
    {
        let regex = [];
        if( filterValue ) {
            const _list = Array.isArray(filterValue) ? filterValue : [filterValue];
            for( let j of _list ) {
                if( !j ) continue;
                const _pattern = (typeof j === 'object') ? j.entity : j;
                if( typeof _pattern !== 'string' || _pattern === '' ) {
                    configWarning('filterEntities / excludeFilterEntities', j, 'not an entity pattern (a text, or { entity: text }) — ignored');
                    continue;
                }
                const _regex = this.matchWildcardPattern(_pattern);
                if( _regex ) regex.push(_regex);
            }
        }
        return regex;
    }

    matchRegexList(regex, v)
    {
        return !regex.length || regex.some(j => j.test(v));
    }

    // Distinct from matchRegexList: an empty exclude list must mean "exclude nothing", not
    // "matches everything" (which is matchRegexList's behavior for an empty include list —
    // reusing it directly here would have excluded every entity for anyone who hasn't set
    // excludeFilterEntities at all).
    matchExcludeRegexList(regex, v)
    {
        return regex.some(j => j.test(v));
    }

    // The list asked (ask: _collectEntities) answered: the recorded entities' ids, or none — it failed, what
    // was there is kept (the list, or none), asked again by a focus or a click on a field
    // (entitySelectorFocus) and by the card itself later (readAgainLater). Another one asked
    // since: ignored
    _listAnswered(ask, ids, error)
    {
        if( ask !== this._listAsked ) return;
        this._listAsked = null;
        if( ids ) {
            this._listState = 'ready';
            this._keepRecorded(ids);
            return void this._fillEntitySelectors();
        }
        console.error('history-explorer-card: the recorded entities could not be listed', error);
        this.readAgainLater();
        this._showListState(this.entityListReady() ? 'outdated' : 'unavailable');
    }

    // The entities Home Assistant records: their source in the list — the card's others listened to
    _keepRecorded(ids)
    {
        this._recorded = new Set(ids);
        this.listenUnrecorded();
    }

    // The card's entities Home Assistant doesn't record, listened to for the page (live-states.js),
    // with the other cards': once what it records is known, and as the card's entities change
    listenUnrecorded()
    {
        if( !this._recorded ) return;
        this.keepUnrecorded(this.shownEntities().filter(id => !this._recorded.has(id)));
        listenStates(this._hass.connection, unrecordedEntities());
    }

    // What an entity selector's field says while it's empty: the list's state (_LIST_TEXTS)
    listFieldText()
    {
        return i18n(_LIST_TEXTS[this._listState ?? 'loading']);
    }

    // The list's state (state: a new one) said by every selector's field, the toolbars' sized for it
    _showListState(state = this._listState)
    {
        this._listState = state;
        for( const i of _SELECTORS ) this.showFieldText(i);
        this.resizeSelector();
    }

    // Selector i's field saying where its list stands (listFieldText)
    showFieldText(i)
    {
        const _in = this.byId(`b7_${i}`);
        if( _in ) _in.placeholder = this.listFieldText();
    }

    // The types of data the entity selector lists entities by, its first level — set by the
    // user: what an entity is (_selectorType), each named in the user's language, Home
    // Assistant's → [{ key, name, entities }]: the measures' first, then the on / off ones',
    // the others' (their domains'), Other (by its unit) last — set by the user —, each in
    // natural order by name; under each, its devices (selectorGroups)
    selectorTypes(ids)
    {
        this._typeAliases = this._typeAliasesOf(ids);
        return this._selectorLines(ids, id => this._selectorType(id));
    }

    // Two types of ids of the same name (Home Assistant's: a binary sensor's class named as a
    // domain or another class — Opening, Plug…), set by the user: one of binary sensors only
    // told apart — its name followed by the binary sensors' domain's ('Opening (Binary
    // sensor)') —; the others of a name still the same, one type → Map(key → { key, name })
    _typeAliasesOf(ids)
    {
        const _types = new Map();
        for( const id of ids ) {
            const t = this._typeOfEntity(id), _e = _types.get(t.key) ?? _types.set(t.key, { ...t, binary: true }).get(t.key);
            _e.binary &&= domainOf(id) === 'binary_sensor';
        }
        const _byName = list => { const m = new Map(); for( const t of list ) m.set(t.name, [...( m.get(t.name) ?? [] ), t]); return [...m.values()]; };
        const _aliases = new Map();
        for( const same of _byName([..._types.values()]) ) if( same.length > 1 )
            for( const t of same ) if( t.binary ) _aliases.set(t.key, { key: t.key, name: `${t.name} (${this.integrationName('binary_sensor')})` });
        const _named = [..._types.values()].map(t => ({ ...t, ..._aliases.get(t.key) }));
        for( const same of _byName(_named) ) if( same.length > 1 )
            for( const t of same ) _aliases.set(t.key, { key: same[0].key, name: same[0].name });
        return _aliases;
    }

    // The type entity id is listed under: its own (_typeOfEntity), as told apart from another
    // of the same name, or one with it (_typeAliasesOf)
    _selectorType(id)
    {
        const t = this._typeOfEntity(id);
        return { ...t, ...this._typeAliases?.get(t.key) };
    }

    // Entities ids grouped as the selector lists them — groupOf(id): { key, name, rank } →
    // [{ key, name, rank, entities }] in order of rank, then natural order by name (2 before 10),
    // each its entities in the order given (a group's rank: its entities' lowest)
    _selectorLines(ids, groupOf)
    {
        const _groups = new Map();
        for( const id of ids ) {
            const g = groupOf(id), _g = _groups.get(g.key) ?? _groups.set(g.key, { ...g, entities: [] }).get(g.key);
            _g.rank = Math.min(_g.rank, g.rank);
            _g.entities.push(id);
        }
        return [..._groups.values()].sort((a, b) => a.rank - b.rank || naturalOrder(a.name, b.name) || naturalOrder(a.key, b.key));
    }

    // The type of data entity id is, alone (selectorTypes: _selectorType) → { key, name, rank } — by
    // what it is, never by its state now (set by the user): an entity on / off only (its domain:
    // BINARY_DOMAINS), its device class's, else its domain's (Home Assistant's name: Switch,
    // Light…); a number (the card's one rule, isNumericEntity — a list of choices never is one),
    // its device class's, else its unit's (UNIT_CLASSES), else without a unit: Number — a unit of
    // no class, or of several: Other, by its unit ('Other (%)'); anything else (a list of
    // choices, a text, a cover…): its domain's
    _typeOfEntity(id)
    {
        const st = this.stateOf(id), _domain = domainOf(id);
        const _dc = st?.attributes?.device_class;
        // (a domain's type, its key a class's: a class of its name — a switch's — the same type)
        const _ofDomain = rank => ({ key: 't:' + _domain, name: this.integrationName(_domain), rank });
        if( BINARY_DOMAINS.includes(_domain) ) return _dc ? { key: 't:' + _dc, name: this._className(_dc, _domain), rank: 1 } : _ofDomain(1);
        if( !this.isNumericEntity(id) ) return _ofDomain(2);
        const _unit = unitOfState(st), cls = _dc ?? UNIT_CLASSES[_unit];
        if( cls ) return { key: 't:' + cls, name: this._className(cls, _domain), rank: 0 };
        if( !_unit ) return { key: 't:number', name: i18n('ui.menu.selector_number'), rank: 0 };
        return { key: 't:u:' + _unit, name: `${i18n('ui.menu.selector_other')} (${_unit})`, rank: 3 };
    }

    // A device class's name (cls, of an entity of domain): Home Assistant's, in the user's
    // language, else the class, words apart, the first one capitalized
    _className(cls, domain)
    {
        return this._hass?.localize?.(`component.${domain}.entity_component.${cls}.name`) || this._hass?.localize?.(`component.sensor.entity_component.${cls}.name`) || readableName(cls);
    }

    // The groups the entity selector lists entities in: a device's (its name), or, an entity
    // without one, its integration's (Home Assistant's name for it — else its own —, none
    // known: Other) → [{ key, name, entities }]: the devices first, then the integrations,
    // Other last, each in natural order (2 before 10) by name, its entities by their own names
    selectorGroups(ids)
    {
        const _list = this._selectorLines(ids, id => {
            const _dev = this.deviceNameOf(id), _p = this._hass?.entities?.[id]?.platform;
            return _dev ? { key: 'd:' + this._hass.entities[id].device_id, name: _dev, rank: 0 }
                : _p ? { key: 'p:' + _p, name: this.integrationName(_p), rank: 1 } : { key: 'p:', name: i18n('ui.menu.selector_other'), rank: 2 };
        });
        for( const g of _list ) g.entities.sort((a, b) => naturalOrder(this.nameByMode(a, 'entity'), this.nameByMode(b, 'entity')) || naturalOrder(a, b));
        return _list;
    }

    // The entities ids as the entity list exports them (exportEntities): a line each, as Home
    // Assistant gives it — set by the user: every export raw — its device's name, its friendly
    // name, its entity_id, its integration (its domain), its device class, its state class, its
    // unit, its state now; then the type the selector lists it under (_selectorType), as the
    // menu shows it: a term of the card's own
    entityRows(ids)
    {
        return ids.map(id => {
            const st = this.stateOf(id), a = st?.attributes ?? {};
            return [this.deviceNameOf(id) ?? '', a.friendly_name ?? '', id, this._hass?.entities?.[id]?.platform ?? '',
                    a.device_class ?? '', a.state_class ?? '', unitOfState(st) ?? '', st?.state ?? '', this._selectorType(id).name];
        });
    }

    // Every entity the selector lists (its types' entities)
    listedEntities()
    {
        return ( this._entityList?.groups ?? [] ).flatMap(g => g.entities);
    }

    // An integration's name (platform: its domain): Home Assistant's, in the user's language,
    // when the frontend has it, else its domain, words apart, the first one capitalized
    integrationName(platform)
    {
        return ( this._titles ?? this._hass?.localize )?.(`component.${platform}.title`) || readableName(platform);
    }

    // An entity as the filter reads it: its full name and its value — what its line showed
    _selectorLabel(id)
    {
        return this._withValue(this.nameByMode(id, 'full'), id);
    }

    // What a search text (filter) matches, as the entity selector filters its list: a line's
    // label (its name and value) or its entity_id containing it — with `*`, a wildcard pattern
    // on the label, the entity_id or its object id; empty, everything. Case, accents, ligatures
    // and exponents aside: the filter folded here, the label and the entity_id given folded
    // (foldText — folded once per line by its caller). → (label, entity) → bool
    entityMatcher(filter)
    {
        filter = foldText(filter);
        if( !filter ) return () => true;
        if( filter.indexOf('*') < 0 ) return (label, entity) => label.includes(filter) || entity.includes(filter);
        const wc = this.matchWildcardPattern(filter);
        return (label, entity) => wc.test(label) || wc.test(entity) || wc.test(entity.split('.')[1] || '');
    }

    // The entities of ids the selector may list: those the filters take (filterEntities,
    // excludeFilterEntities), never a domain with nothing to draw — UNLISTED_DOMAINS —, the
    // recorder's list as Home Assistant's states
    _listable(ids)
    {
        const _in = this.buildFilterRegexList(this.pconfig.filterEntities), _out = this.buildFilterRegexList(this.pconfig.excludeFilterEntities);
        return ids.filter(e => !UNLISTED_DOMAINS.includes(domainOf(e)) && this.matchRegexList(_in, e) && !this.matchExcludeRegexList(_out, e));
    }

    _fillEntitySelectors()
    {
        // (the names of the integrations and the domains — Home Assistant's, in the user's
        // language: loaded on demand (the translations' 'title') — asked once, the list built
        // again with them)
        if( this._titles === undefined && this._hass?.loadBackendTranslation ) {
            this._titles = null;
            this._hass.loadBackendTranslation('title').then(l => { this._titles = l; }, () => {}).finally(() => { if( this.entityListReady() ) this._fillEntitySelectors(); });
        }
        const _ids = this._listable(Object.keys(this._hass.states));
        this._allTypes = { ids: _ids.join(), types: this.selectorTypes(_ids) };
        this._listEntities();
    }

    // The lists' lines made: every entity's types (_fillEntitySelectors), or their recorded ones only
    // (listOthers)
    _listEntities()
    {
        const groups = !this.state.recordedOnly ? this._allTypes.types
            : this._allTypes.types.map(t => ({ ...t, entities: t.entities.filter(id => this._recorded.has(id)) })).filter(t => t.entities.length);
        for( const i of _SELECTORS ) this._fillSelectorLines(i, groups);

        // (the selector sized from its lines — measured once, kept on this device for
        // the next time the card is shown, before its list is built)
        this._entityList = { groups, forms: null };
        const _w = this.entityLineWidths();
        if( _w.all ) this.keepSelectorWidths(_w);
        this._showListState();
        // (a list open while it was made again — the card shown again: shown as when it opens,
        // the one way — ordered, its lines fitted, filtered, its blocks titled —, the submenus
        // open over its former lines closed)
        for( const i of _SELECTORS ) if( this.selectorListOpen(i) ) {
            this.hideSeriesMenu(i);
            this.openSelectorList(i);
        }
        this._prepareEntityForms();
    }

    // Selector i's list ordered as it opens — set by the user: the types of the card's curves
    // first, then the others as listed (the measures', the on / off ones', the others') —
    // each line's block kept (_block, see _lineSeparators). Its lines moved, never made again nor
    // measured
    _orderSelectorLines(i)
    {
        const datalist = this.byId(`es_${i}`);
        if( !datalist?.childElementCount ) return;
        const _shown = new Set(seriesOfGraphs(this.graphs).map(id => this._selectorType(seriesOf(id).entity).key));
        for( const a of this.linesOf(datalist) ) a._block = _shown.has(a.dataset.group) ? 0 : 1 + Math.min(a._rank, 2);
        const _lines = this.linesOf(datalist).sort((a, b) => a._block - b._block || a._order - b._order);
        for( const a of _lines ) datalist.appendChild(a);
    }

    // Each block of selector i's list (_orderSelectorLines) under its title (_BLOCK_TITLES, a
    // menu's title line, menuTitle), of the lines shown only — a block the filter hid: none
    _lineSeparators(datalist)
    {
        for( const t of [...datalist.children].filter(a => a.dataset.title !== undefined) ) t.remove();
        let _prev = null;
        for( const a of this.linesOf(datalist) ) {
            if( a.style.display === 'none' ) continue;
            if( !_prev || _prev._block !== a._block ) datalist.insertBefore(this.menuTitle(i18n('ui.menu.' + _BLOCK_TITLES[a._block])), a);
            _prev = a;
        }
    }

    // Selector i's list (#es_i): a line for each of groups — its name, ▸: its entities in a
    // submenu (showGroupMenu) —, chosen by a click
    _fillSelectorLines(i, groups)
    {
        const datalist = this.byId(`es_${i}`);
        if( !datalist ) return;
        // (its lines new: fitted again — see openSelectorList)
        datalist._fitted = undefined;
        const _items = groups.map(g => ({ label: this._opening(g.name), opens: true, choose: line => this.showGroupMenu(i, line) }));
        this.fillMenuItems(datalist, _items).forEach((a, k) => {
            const g = groups[k];
            // (its group in dataset, never as its id: an id is the card's own name; its name, the
            // part shortened when the line is too long for the field, and ▸ after it, always shown)
            Object.assign(a.dataset, { group: g.key, name: g.name, tail: this._opening('') });
            // (its entities, its kind, its place in the list — the lines ordered as it opens: _orderSelectorLines)
            Object.assign(a, { _entities: g.entities, _rank: g.rank, _order: k });
        });
    }

    // The lines' shorter forms (fitEntityLines) prepared out of the way, once the list is
    // built, before the menu opens: those kept on this device for the same names used at
    // once (savedEntityForms), then computed again (shortNameForms) and kept — the menu's
    // lines fitted again if it's open and they changed
    _prepareEntityForms()
    {
        const L = this._entityList, _es = this.byId('es_0'), _lines = _es ? this.linesOf(_es) : [];
        if( !_lines.length ) return;
        const _later = f => setTimeout(() => { if( L === this._entityList ) f(); }, 0);
        const _refit = () => {
            for( const i of TOOLBARS ) {
                const _in = this.byId(`b7_${i}`);
                if( _in && this.selectorListOpen(i) ) this.fitEntityLines(i, _in.getBoundingClientRect().width);
            }
        };
        const _saved = this.savedEntityForms() ?? {};
        const _restored = _lines.map(a => _saved[a.dataset.group]?.name === a.dataset.name ? _saved[a.dataset.group].forms : null);
        const _now = () => _later(() => {
            const _forms = this._computeEntityForms(_lines);
            if( !L.forms || !sameValue(_forms, _restored) ) { L.forms = null; if( this._setEntityForms(_lines, _forms) ) _refit(); }
        });
        if( _restored.every(Boolean) ) _later(() => { if( !L.forms && this._setEntityForms(_lines, _restored) ) _refit(); _now(); });
        else _now();
    }

    // The shorter forms of the lines' names (shortNameForms), kept on this device
    // (keepEntityForms) with the names they're for
    _computeEntityForms(_lines)
    {
        const _forms = this.shortNameForms(_lines.map(a => ({ name: a.dataset.name, entity_id: null })));
        this.keepEntityForms(Object.fromEntries(_lines.map((a, k) => [a.dataset.group, { name: a.dataset.name, forms: _forms[k] }])));
        return _forms;
    }

    // Each line's forms — its name, then its shorter forms, each with what follows it (its
    // value, ▸) — and their widths (px): the list's forms, by line's group (the lists' lines
    // ordered each as it opens, _orderSelectorLines); false when nothing can be measured yet
    // (not shown)
    _setEntityForms(_lines, forms)
    {
        const _all = _lines.map((a, k) => [a.dataset.name, ...forms[k]].map(n => n + a.dataset.tail));
        const _w = this.textWidths(_all.flat());
        if( !_w.some(x => x > 0) ) return false;
        let _n = 0;
        this._entityList.formsFont = this.fontKey(this.byId('maincard'));
        this._entityList.forms = new Map(_all.map((f, k) => [_lines[k].dataset.group, f.map(text => ({ text, width: _w[_n++] }))]));
        return true;
    }

    // Is the entity list ready — its menu filled? (what its field reads: listFieldText)
    entityListReady()
    {
        return !!this._entityList;
    }

    // The widths selector's cascade needs (px, the list's border and scrollbar included) — adds:
    // an Add menu's (the card's field, a graph's Add ▸), else a menu's Entity ▸: { most: 90 % of
    // its series, all: every one } (_cascadeWidths) — measured once, see below; until the list is built, as measured the last time on this device
    // (savedSelectorWidths)
    entityLineWidths(adds = true)
    {
        if( !this.entityListReady() ) return this.savedSelectorWidths() ?? { most: 0, all: 0 };
        const _main = this.byId('maincard');
        if( !_main ) return { most: 0, all: 0 };
        // (both lists' — every entity, the recorded ones — measured at once, thousands of texts, in the
        // card's font: again only when the entities, those recorded, their names or that font change; not
        // laid out: nothing kept)
        const _of = [this.fontKey(_main), this._allTypes.ids, this._recorded, this._hass.entities, this._hass.devices, this._titles], _key = adds ? 'add' : 'pick';
        if( !this._lineWidths || _of.some((x, k) => x !== this._lineWidths.of[k]) ) this._lineWidths = { of: _of };
        const _w = this._lineWidths[_key] ?? this._cascadeWidths(adds);
        if( _w.every.all ) this._lineWidths[_key] = _w;
        return this.state.recordedOnly ? _w.recorded : _w.every;
    }

    // The widths the selector's cascade needs, flattened as every menu's (flatWidths): its
    // lines as the cascade writes them — the types', the devices', the entities', their
    // attributes' (▸ when they open a submenu) —, each entity its symbol (LEAD_EM), adds:
    // each series too, and
    // ▸, and its display submenu (its types: addTypeLabels) the box its path ends in, its title
    // (the series) a band over the first submenu; else the box of its
    // series. Sub-attributes left at their first level (their line, opening nothing more) →
    // { every: { most, all }, recorded: the same } (px, the list's border and scrollbar included): every
    // entity listed, the recorded ones only
    _cascadeWidths(adds)
    {
        const _texts = new Set(), _types = [true, false].map(n => this.addTypeLabels(n));
        // (the display submenus' titles: the series)
        _types.flat().forEach(t => _texts.add(t));
        // (the cascade, its texts first: measured at once)
        const _tree = this._allTypes.types.map(t => ({ text: this._opening(t.name), devices: this.selectorGroups(t.entities).map(d => ({ text: this._opening(d.name),
            entities: d.entities.map(id => ({ id, text: this._entityLabel(id), series: this._hasAttributes(id) ? this._seriesLines(id, null) : null })) })) }));
        // (a series' text with its ▸ too: an Add menu's)
        const _both = text => { _texts.add(text); _texts.add(this._opening(text)); };
        for( const t of _tree ) { _texts.add(t.text); for( const d of t.devices ) { _texts.add(d.text); for( const e of d.entities ) { _both(e.text); _texts.add(e.id); for( const x of e.series ?? [] ) { _both(x.text); if( x.sid ) _texts.add(x.sid); } } } }
        const _list = [..._texts], _w = new Map(this.textWidths(_list).map((w, k) => [_list[k], w]));
        if( !maxOf([..._w.values()]) ) return { every: { most: 0, all: 0 }, recorded: { most: 0, all: 0 } };
        // (a line: its padding, its text, a gap after it — as a menu's line is measured; a box's
        // own width: its widest line)
        const _em = emOf(this.byId('maincard')), _pad = LINE_PAD_EM * _em, _lead = LEAD_EM * _em;
        const line = (text, lead = 0) => _pad + lead + _w.get(text) + LINE_TEXT_GAP_EM * _em;
        const box = lines => ({ own: lines.length ? maxOf(lines) + _pad : null, lines: [] });
        // (a box's lines: [width, the submenu it opens or null] — each opening one beside the
        // box's widest line, as flatWidths reads it; the box a path's end when one opens nothing)
        const node = lines => {
            const _widest = maxOf(lines.map(([w]) => w));
            return { own: lines.some(([, sub]) => !sub) ? _widest + _pad : null, lines: lines.filter(([, sub]) => sub).map(([, sub]) => ({ w: _widest, sub })) };
        };
        // (a display submenu: its types; its title — the series — a band over the first submenu)
        const _display = sid => ({ ...box(_types[this.isNumericEntity(sid) ? 0 : 1].map(t => line(t))), band: line(sid) });
        // (a series: in an Add menu, its symbol, ▸ and its display types; else a line its box
        // ends with — a group of sub-attributes ▸, opening nothing more here)
        const _seriesLine = x => adds && x.sid ? [line(this._opening(x.text), _lead), _display(x.sid)] : [line(x.text, x.lead), x.sid ? null : box([])];
        const _entityBox = entities => node(entities.map(e => e.series ? [line(e.text, _lead), node(e.series.map(_seriesLine))] : _seriesLine({ sid: e.id, text: e.text, lead: _lead })));
        const _border = 2 + this._scrollbarWidth();
        const _listing = test => {
            const _of = (list, key, keep) => list.map(x => ({ ...x, [key]: keep(x[key]) })).filter(x => x[key].length);
            const _kept = _of(_tree, 'devices', l => _of(l, 'entities', es => es.filter(test)));
            const r = flatWidths(node(_kept.map(t => [line(t.text), node(t.devices.map(d => [line(d.text), _entityBox(d.entities)]))])));
            return { most: r.most + _border, all: r.all + _border };
        };
        return { every: _listing(() => true), recorded: _listing(e => this._recorded.has(e.id)) };
    }

    // The lines of selector i fitted to its field, width px: each line too long shortened — its
    // name only, at the first step that fits (legend-names.js, the legend's steps), never
    // two lines the same; a line still too long goes on two lines
    fitEntityLines(i, width)
    {
        const L = this._entityList;
        if( !L ) return;
        const _room = width - 2 * LINE_PAD_EM * emOf(this.byId('maincard')) - 2 - this._scrollbarWidth();
        const _es = this.byId(`es_${i}`), _lines = _es ? this.linesOf(_es) : [];
        if( !_lines.length ) return;
        // (each line's forms, and their widths, measured once per font — the two lists hold the same
        // lines; prepared out of the way once the list is built, see _prepareEntityForms;
        // the menu opened before: here)
        if( ( !L.forms || L.formsFont !== this.fontKey(this.byId('maincard')) ) && !this._setEntityForms(_lines, this._computeEntityForms(_lines)) ) return;
        // (the first form that fits; then, two lines the same, the more shortened one back
        // a step, until none are)
        const F = _lines.map(a => L.forms.get(a.dataset.group));
        if( F.some(f => !f) ) return;
        const _step = F.map(f => { const k = f.findIndex(x => x.width <= _room); return k < 0 ? f.length - 1 : k; });
        for( let _changed = true; _changed; ) {
            _changed = false;
            const _seen = new Map();
            F.forEach((f, k) => { const t = f[_step[k]].text; _seen.set(t, [...( _seen.get(t) ?? [] ), k]); });
            for( const ks of _seen.values() ) if( ks.length > 1 )
                for( const k of ks ) if( _step[k] > 0 ) { _step[k]--; _changed = true; }
        }
        _lines.forEach((a, k) => { a.textContent = F[k][_step[k]].text; });
    }

    // The width of a scrollbar on this device (0 where it's drawn over the content)
    _scrollbarWidth()
    {
        if( this._sbw === undefined ) {
            const d = document.createElement('div');
            d.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:50px;overflow:scroll';
            ( this.byId('maincard') ?? document.body ).appendChild(d);
            this._sbw = d.offsetWidth - d.clientWidth;
            d.remove();
        }
        return this._sbw;
    }

    // Series id's value now as the selector shows it, as everywhere (valueText): scale, process, unit,
    // siConversionFactor, rounding as the card and entityOptions set them — no multiple chosen (set by
    // the user: a value alone, no curve nor axis to choose it by) —; a state's name, a time as its
    // hour; '' when there's none
    _valueText(id)
    {
        const _state = this.stateOf(id)?.state;
        if( isMissingState(_state) ) return '';
        // (a time as Home Assistant writes one, 2026-11-14T10:00:00…: its hour, as the card's clock
        // writes it)
        if( /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(_state) ) return moment(_state).format(this.i18n.styleTimeTicks);
        const e = this.valueEntryOf(id), h = this.valueText({ ...this.valueOptionsOf(e), stateMap: e.stateMap }, this.valueNow(e), { prefix: false });
        return withUnit(h.text, h.unit);
    }

    requestEntityCollection()
    {
        if( this.entitiesPopulated ) return;

        this.entitiesPopulated = true;

        // Entity curve menu listeners (its gestures open it, with or without a selector)
        for( const i of TOOLBARS ) this.initEntityCurveMenu(i);

        // (no selector shown, no list: only which of the card's entities are recorded)
        if( this.ui.hideSelector ) return this._askShownRecorded();

        for( const i of TOOLBARS ) this.ui.inputField[i] = this.byId(`b7_${i}`);

        this._collectEntities();
    }

    // The entity selectors' list made again from Home Assistant — the card shown again (see
    // card-history.js shownAgain): an entity created since listed
    refreshEntityList()
    {
        if( !this.entitiesPopulated ) return;
        if( this.ui.hideSelector ) this._askShownRecorded(); else this._collectEntities();
    }

    // Which of the card's entities are recorded asked, unless known already
    _askShownRecorded()
    {
        const _ids = this.shownEntities();
        if( this._recordedOf !== _ids.join() ) this.askRecorded(_ids).then(ids => this._keepRecorded(ids), () => this.readAgainLater());
    }

    // The selectors list other entities (card-operations.js setRecordedOnly): their button says it,
    // their list made again
    listOthers()
    {
        this.paintListedButtons();
        if( !this.entityListReady() ) return;
        for( const i of _SELECTORS ) this.closeSelector(i);
        this._listEntities();
    }

    // Those of the entities ids that Home Assistant records — a value in the last hour, the one
    // it had at its start included — → a promise of their ids. Home Assistant still starting
    // (config.state): its recorder may not have written them yet — asked again later
    askRecorded(ids)
    {
        const _started = ( this._hass.config?.state ?? 'RUNNING' ) === 'RUNNING';
        if( !_started ) this.readAgainLater();
        return askHa(this._hass, this.historyRequest(ids, moment(this.askNow()).subtract(1, 'hour'))).then(r => {
            this._recordedOf = _started ? ids.join() : null;
            return Object.keys(r);
        });
    }

    // The entities Home Assistant records (askRecorded) asked, whatever the selectors
    // list — all of them, or those only: each one's source is shown —; never asked twice at once, nor
    // again while its entities are the same (shown again: what is recorded changes with Home
    // Assistant's configuration only, once it is restarted) — their list made again, no more
    _collectEntities()
    {
        if( this._listAsked ) return;
        const _ids = [...new Set([...this._listable(Object.keys(this._hass.states)), ...this.shownEntities()])], _of = _ids.join();
        if( this._listState === 'ready' && this._recordedOf === _of ) return this._fillEntitySelectors();
        const _ask = this._listAsked = this.askRecorded(_ids);
        _ask.then(ids => this._listAnswered(_ask, ids), e => this._listAnswered(_ask, null, e));
    }

    // --------------------------------------------------------------------------------------
    // Dynamic entity adding
    // --------------------------------------------------------------------------------------

    // The one reading of an entity pattern — every pattern of the YAML (an entity's, filterEntities,
    // excludeFilterEntities, entityOptions' match) and the entity selector's `*`: Home Assistant's
    // globs (fnmatch) — `*` any characters, `?` one, `[abc]` one of them, `[!abc]` none of them —,
    // the case ignored (an entity_id is lowercase: Sensor.* is sensor.*). → a RegExp, or null
    matchWildcardPattern(s)
    {
        if( typeof s !== 'string' || s === '' ) {
            configWarning('entity', s, 'not an entity pattern (a non-empty text) — ignored');
            return null;
        }
        let re = '';
        for( let i = 0; i < s.length; i++ ) {
            const c = s[i], j = c === '[' ? s.indexOf(']', i + 2) : -1;
            if( c === '*' ) re += '.*';
            else if( c === '?' ) re += '.';
            else if( j > 0 ) { const set = s.slice(i + 1, j), not = set[0] === '!'; re += '[' + ( not ? '^' : '' ) + ( not ? set.slice(1) : set ).replace(/[\\\]^]/g, '\\$&') + ']'; i = j; }
            else re += c.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&');
        }
        return new RegExp('^' + re + '$', 'i');
    }

    // What a line that adds would do (its look: seriesLook) said as its symbol says — a verb, what it
    // does, framed blue or orange; a name, why it's refused, in red —, nothing done: an ambiguous or
    // duplicate name told apart by its series before choosing it. Over a point (at: the pointer, a line
    // highlighted — { x, y, el }), else over entity selector ii (centered above its input field), else
    // over graph g, else at the top of the window
    _sayAdding({ said, how }, ii, at = null, g = null)
    {
        // (at a point — the pointer, a line highlighted: { x, y, el } —, over it: placed in the
        // box its list is placed in, as its menus, over all of them — never in a menu's box, under
        // the submenus opened over it and cut by its scrolling)
        const _list = this.byId(`es_${ii}`);
        if( at ) return this.showMessage(said, at.x, at.y, 'center', _list?.offsetParent ? _list : at.el, how);
        const _ir = this.ui.inputField[ii]?.getBoundingClientRect();
        // (over graph g: centered on it by Chart.hecUi — no coordinates)
        if( !_ir && g ) return this.showMessage(said, null, null, 'center', g.canvas, how);
        this.showMessage(said, _ir ? _ir.left + _ir.width / 2 : window.innerWidth / 2, _ir ? _ir.top - _TIP_RAISE : 0, 'center', this.ui.inputField[ii] ?? document.body, how);
    }

    // The names of entities just added, shown in the selector's field ii, in bold, a moment
    // (ADDED_CONFIRM_MS)
    showAdded(ii, names)
    {
        const _fi = this.ui.inputField[ii];
        if( !names.length || !_fi ) return;
        _fi.value = names.join('; ');
        _fi.style.fontWeight = 'bold';
        setTimeout(() => { this.resetEntityInput(_fi); }, ADDED_CONFIRM_MS);
    }

    resetEntityInput(fi)
    {
        // Clears an entity-selector input field back to its placeholder state
        // after an add/duplicate/error, cancelling any pending "just added" bold highlight
        if( !fi ) return;
        fi.value = '';
        fi.style.fontWeight = '';
        // Programmatically setting .value doesn't fire 'input' on its own — dispatch it so
        // the dropdown (if open) refilters/re-populates against the now-empty field, exactly
        // as it would for the user clearing the field by hand.
        fi.dispatchEvent(new Event('input', { bubbles: true }));
    }

}
