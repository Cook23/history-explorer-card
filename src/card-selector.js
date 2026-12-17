// The entity selector: its dropdown (the entities listed, filtered, navigated with the
// keyboard) and what it adds — one entity or every match of a wildcard, through the type
// menu — or removes. Part of HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { formatNumber, unitOfState, isMissingState, withUnit } from "./history-units.js";
import { seriesAttributes, isAttributeGroup, seriesId, attributeLabel, seriesOfGraphs, seriesOf } from "./history-series.js";
import { configWarning, BINARY_DOMAINS } from "./history-options.js";
import { UNIT_CLASSES } from "./history-default-colors.js";
import { foldText } from "./legend-names.js";
import { maxOf } from "./history-arrays.js";
import { LEAD_WIDTH, LINE_TEXT_GAP, flatWidths } from "./card-menus.js";

// The names of entities just added, shown in bold in the selector's field that long (ms): a
// visual confirmation the add was taken — nothing to read, they were shown before
const ADDED_CONFIRM_MS = 500;

// The domains never offered by the entity selector (nothing to draw)
const UNLISTED_DOMAINS = ['automation', 'script', 'zone', 'camera', 'persistent_notification', 'timer', 'update'];
// Two names in natural order — 2 before 10, case and accents aside
const _natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
// A name of Home Assistant's (a device class, an integration) when it has none in the user's
// language: its words apart, the first one capitalized
const _prettyName = id => { const _w = id.replace(/_/g, ' '); return _w.charAt(0).toUpperCase() + _w.slice(1); };
const moment = window.HXLocal_moment;
const Chart = window.HXLocal_Chart;

// A line of the entity list: its padding on each side (px)
export const LINE_PAD_X = 5;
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

// The titles of the blocks of a selector's list (_orderSelectorLines: its line's _block) —
// set by the user: the types of the card's curves, the other measures', the other binary
// sensors', the rest
const _BLOCK_TITLES = ['selector_used', 'selector_measures', 'selector_binaries', 'selector_misc'];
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
        input.addEventListener('focusin', this.entitySelectorFocus.bind(this), true);
        input.addEventListener('click', this.entitySelectorFocus.bind(this), true);
        input.addEventListener('focusout', this.entitySelectorFocusOut.bind(this), true);
        input.addEventListener('input', this.entitySelectorEntered.bind(this), true);
        input.addEventListener('keydown', this.entitySelectorKeyDown.bind(this), true);
    }

    // The entities' box of selector i (a device's submenu — the types', the devices' preview
    // nothing) listened to once: the entry a pointer is over previewed at the pointer — once per
    // entry —, the one highlighted with the keyboard over it; the pointer's on a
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
            // (a selector that adds only — the card's, a graph's Add ▸; never a look's Entity ▸)
            const _a = this._adds(i) ? e.target.closest('a[data-entity]') : null;
            // (where the pointer came on the line, just over the line — never on it: kept there
            // while it stays on it)
            if( _a && _a !== _previewed ) { _previewed = _a; this.previewEntityTooltip(_a.dataset.entity, i, { x: e.clientX, y: _a.getBoundingClientRect().top - _TIP_GAP, el: _a }); }
            else if( !_a ) _gone();
        };
        // (no line under the pointer — between them, on a title, out of the box —: the tooltip
        // fades out at once (Chart.hecUi.FADE), never left for its reading time)
        const _gone = () => { if( _previewed ) Chart.hecUi.closeMessage(_previewed); _previewed = null; };
        Chart.hecUi.hover(box, () => {}, _gone, _preview);
        // (a line highlighted with the keyboard: over it)
        box._onHighlight = a => { if( a.dataset.entity && this._adds(i) ) { const r = a.getBoundingClientRect(); this.previewEntityTooltip(a.dataset.entity, i, { x: r.left + r.width / 2, y: r.top - _TIP_GAP, el: a }); } };
    }

    // The box selector idx's lists are placed in: a toolbar's (#tb_N), a menu's toolbar's
    _selectorBar(idx)
    {
        return _isMenuSelector(idx) ? this.menuParent(idx - MENU_SELECTOR) : this._this.querySelector(`#tb_${idx}`);
    }

    // Menu i's selector (MENU_SELECTOR + i): its list and its series submenu made the first
    // time, as a toolbar's (the same lines), in the menu's toolbar → its index
    menuSelector(i)
    {
        const k = MENU_SELECTOR + i;
        if( !this._this.querySelector(`#es_${k}`) ) {
            const _bar = this._selectorBar(k), _ref = this._this.querySelector('#es_0') ?? this._this.querySelector('#es_1');
            for( const [part, ref] of [['', _ref], ['_series', this._this.querySelector(`#${_ref?.id}_series`)]] ) {
                const _t = document.createElement('template');
                _t.innerHTML = `<div id="es_${k}${part}"></div>`;
                const d = _t.content.firstChild;
                d.style.cssText = ref?.style.cssText ?? 'display:none;position:absolute;';
                // (its look as the toolbar's, never the widths that one was fitted to: its own
                // from what it shows — its least width the toolbar's as built, see _fitMenuToSubmenus)
                Object.assign(d.style, { width: '', maxWidth: '', minWidth: ref?.dataset.minWidth !== undefined ? ref.dataset.minWidth + 'px' : d.style.minWidth });
                d.style.display = 'none';
                d.style.zIndex = '4';
                if( ref?.hasAttribute('tabindex') ) d.tabIndex = 0;
                _bar?.appendChild(d);
            }
            if( this._listedGroups ) this._fillSelectorLines(k, this._listedGroups);
        }
        return k;
    }

    // Selector input_idx's list shown — ordered, its lines fitted, placed, opened (openMenu),
    // filtered (_filterSelectorLines); one open: laid out again (its lines made again — see
    // refreshEntityList)
    openSelectorList(input_idx)
    {
        let input = this._this.querySelector(`#b7_${input_idx}`);
        let dropdown = this._this.querySelector(`#es_${input_idx}`);
        if( !input || !dropdown ) return;
        // (a toolbar's: as wide as the field — the room its submenus open in, over it (the
        // devices, the entities: the cascade, fitCascade) —, its lines fitted to it,
        // fitEntityLines; a menu's: see below)
        this._orderSelectorLines(input_idx);
        if( !_isMenuSelector(input_idx) ) this.fitEntityLines(input_idx, input.getBoundingClientRect().width);
        // Position relative to input: below if top selector (idx=0), above if bottom selector (idx=1)
        const inputRect = input.getBoundingClientRect();
        // #tb_N directly, not dropdown.offsetParent — offsetParent of a display:none
        // element is always null, and dropdown still has display:none at this exact
        // point (before openMenu turns it on) on its very first open. #tb_N is already
        // known to be the real positioned ancestor (see its position:relative in the
        // HTML), so there's no need to read it back off an element that isn't shown yet.
        const _tb = this._selectorBar(input_idx);
        const parentRect = _tb ? _tb.getBoundingClientRect() : { top: 0, left: 0 };
        const leftPos = (inputRect.left - parentRect.left) + 'px';
        let topPos;
        if( input_idx !== 1 ) {
            // Top selector: show below
            const maxH = Math.min(window.innerHeight * 0.5, Chart.hecUi.shownRect().bottom - inputRect.bottom);
            topPos = (inputRect.bottom - parentRect.top) + 'px';
            dropdown.style.bottom = '';
            dropdown.style.maxHeight = Math.max(0, maxH) + 'px';
        } else {
            // Bottom selector: show above
            const maxH = Math.min(window.innerHeight * 0.5, inputRect.top - Chart.hecUi.shownRect().top);
            dropdown.style.top = '';
            dropdown.style.bottom = (parentRect.bottom - inputRect.top) + 'px';
            dropdown.style.maxHeight = Math.max(0, maxH) + 'px';
        }
        // (a menu's — Entity ▸ —: a submenu of the cascade under its field's box, as wide —
        // both right-aligned, so left-aligned too —, its lines fitted again only when that
        // width changes)
        if( _isMenuSelector(input_idx) ) {
            const _box = input.closest('[id$="_sub"]').getBoundingClientRect(), _w = _box.width;
            if( dropdown._fitted !== _w ) { dropdown._fitted = _w; this.fitEntityLines(input_idx, _w); }
            dropdown.style.maxHeight = Math.max(0, Math.min(window.innerHeight * 0.5, Chart.hecUi.shownRect().bottom - _box.bottom)) + 'px';
            this.openMenu(dropdown, ( _box.bottom - parentRect.top ) + 'px', ( _box.right - parentRect.left ) + 'px', 'right', _w);
        } else this.openMenu(dropdown, topPos, leftPos, 'left', input.getBoundingClientRect().width);
        this.alignFieldText(input_idx);
        // (kept on its field — see followAnchor)
        this.followAnchor(dropdown, input, () => { this.hideSeriesMenu(input_idx); this.hideSelectorList(input_idx); });
        this._filterSelectorLines(input_idx);
    }

    // Selector idx's list hidden
    hideSelectorList(idx)
    {
        const dropdown = this._this.querySelector(`#es_${idx}`);
        if( dropdown ) dropdown.style.display = 'none';
    }

    // Selector idx's list filtered by its field's text — at its opening, at each change of
    // the text (never laid out again for it: entitySelectorEntered)
    _filterSelectorLines(idx)
    {
        const input = this._this.querySelector(`#b7_${idx}`), dropdown = this._this.querySelector(`#es_${idx}`);
        if( !input || !dropdown ) return;
        const filter = input.value;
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

    entitySelectorFocus(event)
    {
        if( !event.target ) return;

        const idx = event.target.id.substr(3) * 1;

        // (opened once: a click in a field without the focus gives its focus, then its click —
        // the click there to open a list closed while its field has the focus: after Escape, an add)
        this.hideSelectorList(idx ^ 1);
        if( this._this.querySelector(`#es_${idx}`)?.style.display === 'block' ) return;
        this.openSelectorList(idx);
    }

    entitySelectorFocusOut(event)
    {
        if( !event.target ) return;
        const idx = event.target.id.substr(3) * 1;
        this._closeSelectorIfLeft(idx);
    }

    // The dropdown of selector idx (and its series submenus) closed, unless the focus is
    // still in it, in a submenu or in the input field — checked once the focus has moved
    // (whenFocusLeaves, as every menu)
    _closeSelectorIfLeft(idx)
    {
        const q = id => this._this.querySelector(`#${id}`);
        const _dropdown = q(`es_${idx}`);
        this.whenFocusLeaves(() => [...( _dropdown._cascade ?? [_dropdown] ), q(`b7_${idx}`)], () => this.closeSelector(idx))();
    }

    // Selector idx closed: its dropdown and the submenus over it
    closeSelector(idx)
    {
        this.hideSeriesMenu(idx);
        this.hideSelectorList(idx);
    }

    entitySelectorEntered(event)
    {
        if( !event.target ) return;

        const idx = event.target.id.substr(3) * 1;
        const dropdown = this._this.querySelector(`#es_${idx}`);

        // Refilter if already open (typing, paste, voice input, autofill, or a script
        // setting .value and firing this same event to keep the dropdown in sync). Only
        // reopen a closed dropdown if the field genuinely has focus — a synthetic 'input'
        // fired by resetEntityInput after the user has already moved away from the field
        // must not pop the dropdown back open.
        const _open = dropdown.style.display === 'block';
        if( !_open && document.activeElement !== event.target ) return;
        if( _open ) this._filterSelectorLines(idx);
        else this.openSelectorList(idx);

        // Clear keyboard highlight on text change
        const _highlighted = dropdown.querySelector('a[data-selected]');
        if( _highlighted ) {
            _highlighted.style.background = '';
            delete _highlighted.dataset.selected;
        }
    }

    entitySelectorKeyDown(event)
    {
        if( !event.target ) return;

        const idx = event.target.id.substr(3) * 1;
        const dropdown = this._this.querySelector(`#es_${idx}`);
        const input    = this._this.querySelector(`#b7_${idx}`);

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
                    const ids = Array.from(dropdown.getElementsByTagName('a')).filter(a => a.style.display !== 'none').flatMap(a => a._matched ?? []);
                    this._openWildcardDisplay(idx, ids, input.value);
                    return true; // handled — don't also click _sel
                }
                return false; // let the default click on _sel happen
            },
        });
    }

    entitySelectorEntryClicked(event)
    {
        // (a link's navigation not followed: Home Assistant takes a click on a link not
        // prevented for a navigation, and closes its open dialogs first — its card editor's)
        event.preventDefault();
        const _line = event.target.closest('a');
        this.showGroupMenu(_line.href.slice(-1) * 1, _line);
    }

    // Series id chosen in the selector idx of a menu that doesn't add (an entity, or one of its
    // attributes — Entity ▸ of a look), shown as label in its field: the menu goes on with it
    _selectSeries(idx, id, label)
    {
        this._this.querySelector(`#b7_${idx}`).value = label;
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
    // (addStatus, addLead) and its display types ▸ over box (refused: greyed, not taken) —
    // else chosen at once (_selectSeries)
    _seriesItem(idx, box, id, label)
    {
        if( !this._adds(idx) ) return { label, series: id, choose: () => this._selectSeries(idx, id, this.nameByMode(id, 'full')) };
        const _status = this.addStatus(idx, id);
        return { label: this._opening(label), lead: this.addLead(_status), series: id, disabled: _status === 'refused', opens: true,
                 choose: line => this._openSeriesDisplay(idx, box, line, id, _status) };
    }

    // The display types of series id (status: its addStatus) in a submenu over box, from its
    // line — its band says what it is (no tooltip: set by the user); one shown already: its
    // graphs flagged. Its one type taken at once by Enter (the submenu never seen): said over
    // the field, as the card's tooltip says it
    _openSeriesDisplay(idx, box, line, id, status)
    {
        const _next = this._this.querySelector(`#${box.id}_more`) ?? this.cascadeBox(box, `${box.id}_more`);
        this.listenCascadeBox(box._root ?? box, _next);
        const _shownIn = this.graphs.filter(g => g.entities.some(e => e.entity === id));
        if( status === 'second' ) this.flagGraphs(_shownIn);
        this.openAddDisplay(idx, box, line, _next, [id], id, status);
        if( _next.style.display === 'none' ) this._selectorTooltip(idx, i18n(status === 'second' ? 'ui.label.already_exists' : 'ui.label.add') + ': ' + id, _shownIn[0], null, status === 'second' ? 'notice' : true);
    }

    // A wildcard pattern's entities ids in selector idx: those it would add as new curves
    // (addStatus) — their display types over its list, titled by the pattern —, the others
    // left out, said, their graphs flagged
    _openWildcardDisplay(idx, ids, pattern)
    {
        const _new = ids.filter(id => this.addStatus(idx, id) === 'add');
        const _out = ids.filter(id => !_new.includes(id));
        if( _out.length ) {
            this._selectorTooltip(idx, i18n('ui.label.already_exists') + ': ' + _out.join('; '), null, null, false);
            this.flagGraphs(this.graphs.filter(g => g.entities.some(e => _out.includes(e.entity))));
        }
        const _dropdown = this._this.querySelector(`#es_${idx}`);
        const _line = Array.from(_dropdown.getElementsByTagName('a')).find(a => a.style.display !== 'none');
        const _box = this._this.querySelector(`#es_${idx}_series`);
        if( !_new.length || !_line || !_box ) return;
        _dropdown._focusTarget = this._this.querySelector(`#b7_${idx}`);
        _dropdown._whenLeft = () => this._closeSelectorIfLeft(idx);
        this.listenCascadeBox(_dropdown, _box);
        this.openAddDisplay(idx, _dropdown, _line, _box, _new, pattern, 'add');
    }

    // The submenu of selector idx for the type of dropdown line typeLine — the devices of its
    // entities the filter keeps (selectorGroups), each ▸ opening its entities in a submenu over
    // this one (_openEntities) — one only too: set by the user, an entity is never added
    // without its name seen in the menu. As every submenu: over the
    // dropdown, level with its line (the cascade, see openInCascade); ← or Escape back to the
    // dropdown's field
    showGroupMenu(idx, typeLine)
    {
        const _dropdown = this._this.querySelector(`#es_${idx}`);
        const _sub = this._this.querySelector(`#es_${idx}_series`);
        if( !_dropdown || !_sub ) return;
        // (← or Escape from its first submenu: back to the field; the focus leaving them all:
        // the selector closed)
        _dropdown._focusTarget = this._this.querySelector(`#b7_${idx}`);
        _dropdown._whenLeft = () => this._closeSelectorIfLeft(idx);
        this.listenCascadeBox(_dropdown, _sub);
        const _devices = this.selectorGroups(typeLine._matched ?? typeLine._entities);
        const _items = _devices.map(d => ({ label: this._opening(d.name), opens: true, choose: line => {
            const _next = this._this.querySelector(`#${_sub.id}_more`) ?? this.cascadeBox(_sub, `${_sub.id}_more`);
            this.listenCascadeBox(_dropdown, _next);
            this._openEntities(idx, _sub, line, _next, d.entities);
        } }));
        // (each device's line its entities, as a type's line holds its own)
        this.fillMenuItems(_sub, _items).forEach((a, i) => { a._entities = _devices[i].entities; });
        this.openInCascade(_dropdown, typeLine, _sub);
    }

    // The entities ids of a device, in box opened over parent from line: each by its own name;
    // one with attributes that can be shown marked ▸, opening them in a submenu over this one
    // (its value first, then them — see _openSeries), the other ones chosen at once, with their
    // value — set by the user: a value shown in the cascade's last menu only, the one it's chosen in
    _openEntities(idx, parent, line, box, ids)
    {
        const _dropdown = this._this.querySelector(`#es_${idx}`);
        const _items = ids.map(id => this._hasAttributes(id)
            ? { label: this._entityLabel(id), series: id, opens: true, choose: l => {
                const _next = this._this.querySelector(`#${box.id}_more`) ?? this.cascadeBox(box, `${box.id}_more`);
                this.listenCascadeBox(_dropdown, _next);
                this._openSeries(idx, box, l, _next, id, null);
            } }
            : this._seriesItem(idx, box, id, this._entityLabel(id)));
        this.fillMenuItems(box, _items).forEach((a, i) => { a.dataset.entity = _items[i].series; });
        this._listenPreview(idx, box);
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
        return [ ...( path === null ? [{ key: null, sid: entity_id, text: this._withValue(this._valueName(), this.stateOf(entity_id)) }] : [] ),
                 ...seriesAttributes(_state, path).map(k => isAttributeGroup(_state, k) ? { key: k, sid: null, text: this._opening(_name(k)) }
                                                                                        : { key: k, sid: seriesId(entity_id, k), text: this._withValue(_name(k), this.stateOf(seriesId(entity_id, k))) }) ];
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
        return this._hasAttributes(id) ? this._opening(this.nameByMode(id, 'entity')) : this._withValue(this.nameByMode(id, 'entity'), this.stateOf(id));
    }

    // A name as the selector writes it with its state's value after it (_valueText): 'name
    // (value)', none: the name alone
    _withValue(name, state)
    {
        const v = this._valueText(state);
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
                const _next = this._this.querySelector(`#${box.id}_more`) ?? this.cascadeBox(box, `${box.id}_more`);
                this.listenCascadeBox(parent._root ?? parent, _next);
                this._openSeries(idx, box, groupLine, _next, entity_id, k);
            } });
        const _items = this._seriesLines(entity_id, path).map(x => x.sid ? this._seriesItem(idx, box, x.sid, x.text) : _group(x.key, x.text));
        if( _items.length ) _items[0].marked = true;
        this.fillMenuItems(box, _items).forEach((a, i) => { if( _items[i].series ) a.dataset.series = _items[i].series; });
        this.openInCascade(parent, line, box);
    }

    hideSeriesMenu(idx)
    {
        const _dropdown = this._this.querySelector(`#es_${idx}`);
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
        if( !regex.length ) return true;
        for( let j of regex ) if( j.test(v) ) return true;
        return false;
    }

    // Distinct from matchRegexList: an empty exclude list must mean "exclude nothing", not
    // "matches everything" (which is matchRegexList's behavior for an empty include list —
    // reusing it directly here would have excluded every entity for anyone who hasn't set
    // excludeFilterEntities at all).
    matchExcludeRegexList(regex, v)
    {
        if( !regex.length ) return false;
        for( let j of regex ) if( j.test(v) ) return true;
        return false;
    }

    entityCollectorCallback(result)
    {
        this._fillEntitySelectors(Object.keys(result));
    }

    entityCollectorFailed(error)
    {
        console.error('history-explorer-card: the recorded entities could not be listed (all entities offered instead)', error);
        this.entityCollectAll();

        for( let i of this.ui.inputField )
            if( i ) i.placeholder = i18n("ui.label.error_retreiving");
    }

    entityCollectAll()
    {
        this._fillEntitySelectors(Object.keys(this._hass.states));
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
            _e.binary &&= this.getDomainForEntity(id) === 'binary_sensor';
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
        return [..._groups.values()].sort((a, b) => a.rank - b.rank || _natural(a.name, b.name) || _natural(a.key, b.key));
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
        const st = this.stateOf(id), _domain = this.getDomainForEntity(id);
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
        return this._hass?.localize?.(`component.${domain}.entity_component.${cls}.name`) || this._hass?.localize?.(`component.sensor.entity_component.${cls}.name`) || _prettyName(cls);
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
        for( const g of _list ) g.entities.sort((a, b) => _natural(this.nameByMode(a, 'entity'), this.nameByMode(b, 'entity')) || _natural(a, b));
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
        return ( this._listedGroups ?? [] ).flatMap(g => g.entities);
    }

    // An integration's name (platform: its domain): Home Assistant's, in the user's language,
    // when the frontend has it, else its domain, words apart, the first one capitalized
    integrationName(platform)
    {
        return ( this._titles ?? this._hass?.localize )?.(`component.${platform}.title`) || _prettyName(platform);
    }

    // An entity as the filter reads it: its full name and its value — what its line showed
    _selectorLabel(id)
    {
        return this._withValue(this.nameByMode(id, 'full'), this.stateOf(id));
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

    _fillEntitySelectors(candidates)
    {
        // (the names of the integrations and the domains — Home Assistant's, in the user's
        // language: loaded on demand (the translations' 'title') — asked once, the list built
        // again with them)
        if( this._titles === undefined && this._hass?.loadBackendTranslation ) {
            this._titles = null;
            this._hass.loadBackendTranslation('title').then(l => { this._titles = l; }, () => {}).finally(() => this._fillEntitySelectors(candidates));
        }
        const regex = this.buildFilterRegexList(this.pconfig.filterEntities);
        const excludeRegex = this.buildFilterRegexList(this.pconfig.excludeFilterEntities);
        // (never a domain with nothing to draw — UNLISTED_DOMAINS —, the recorder's list as Home
        // Assistant's states)
        const entities = candidates.filter(e => !UNLISTED_DOMAINS.includes(this.getDomainForEntity(e)) && this.matchRegexList(regex, e) && !this.matchExcludeRegexList(excludeRegex, e));

        this._listedGroups = this.selectorTypes(entities);
        for( let i = 0; i < MENU_SELECTOR + 2; ++i ) this._fillSelectorLines(i, this._listedGroups);

        for( let i of this.ui.inputField )
            if( i ) i.placeholder = i18n("ui.label.type_to_search");
        // (ready: the selector sized from its lines — measured once, kept on this device for
        // the next time the card is shown, before its list is built)
        this._entityList = { ready: true, widths: null, forms: null };
        const _w = this.entityLineWidths();
        if( _w.all ) this.keepSelectorWidths(_w);
        this.resizeSelector();
        // (a list open while it was made again — the card shown again: shown as when it opens,
        // the one way — ordered, its lines fitted, filtered, its blocks titled —, the submenus
        // open over its former lines closed)
        for( let i = 0; i < MENU_SELECTOR + 2; ++i ) if( this._this.querySelector(`#es_${i}`)?.style.display === 'block' ) {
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
        const datalist = this._this.querySelector(`#es_${i}`);
        if( !datalist?.childElementCount ) return;
        const _shown = new Set(seriesOfGraphs(this.graphs).map(id => this._selectorType(seriesOf(id).entity).key));
        for( const a of this._listLines(datalist) ) a._block = _shown.has(a.dataset.group) ? 0 : 1 + Math.min(a._rank, 2);
        const _lines = this._listLines(datalist).sort((a, b) => a._block - b._block || a._order - b._order);
        for( const a of _lines ) datalist.appendChild(a);
    }

    // Each block of selector i's list (_orderSelectorLines) under its title (_BLOCK_TITLES, a
    // menu's title line, menuTitle), of the lines shown only — a block the filter hid: none
    _lineSeparators(datalist)
    {
        for( const t of [...datalist.children].filter(a => a.dataset.title !== undefined) ) t.remove();
        let _prev = null;
        for( const a of this._listLines(datalist) ) {
            if( a.style.display === 'none' ) continue;
            if( !_prev || _prev._block !== a._block ) datalist.insertBefore(this.menuTitle(i18n('ui.menu.' + _BLOCK_TITLES[a._block])), a);
            _prev = a;
        }
    }

    // A selector list's lines (its types), its blocks' titles left out (_lineSeparators)
    _listLines(datalist)
    {
        return [...datalist.children].filter(a => a.tagName === 'A');
    }

    // Selector i's list (#es_i): a line for each of groups — its name, ▸: its entities in a
    // submenu (showGroupMenu) —, chosen by a click
    _fillSelectorLines(i, groups)
    {
        const datalist = this._this.querySelector(`#es_${i}`);
        if( !datalist ) return;
        // (its lines new: fitted again — see openSelectorList)
        datalist._fitted = undefined;
        while( datalist.firstChild ) datalist.removeChild(datalist.firstChild);
        for( const g of groups ) {
            const o = document.createElement('a');
            o.href = `#s_${i}`;
            // (its group in dataset, never as its id: an id is the card's own name)
            o.dataset.group = g.key;
            o._entities = g.entities;
            o.style = `display:block;padding:2px ${LINE_PAD_X}px;text-decoration:none;color:inherit;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden`;
            // (its name, the part shortened when the line is too long for the field, and ▸
            // after it, always shown)
            o.dataset.name = g.name;
            o.dataset.tail = this._opening('');
            o.dataset.opens = '1';
            o.textContent = g.name + o.dataset.tail;
            // (its kind, its place in the list — the lines ordered as it opens: _orderSelectorLines)
            o._rank = g.rank;
            o._order = datalist.childElementCount;
            o.addEventListener('click', this.entitySelectorEntryClicked.bind(this), true);
            datalist.appendChild(o);
        }
    }

    // The lines' shorter forms (fitEntityLines) prepared out of the way, once the list is
    // built, before the menu opens: those kept on this device for the same names used at
    // once (savedEntityForms), then computed again (shortNameForms) and kept — the menu's
    // lines fitted again if it's open and they changed
    _prepareEntityForms()
    {
        const L = this._entityList, _es = this._this.querySelector('#es_0'), _lines = _es ? this._listLines(_es) : [];
        if( !_lines.length ) return;
        const _later = f => setTimeout(() => { if( L === this._entityList ) f(); }, 0);
        const _refit = () => {
            for( let i = 0; i < 2; i++ ) {
                const _in = this._this.querySelector(`#b7_${i}`);
                if( _in && this._this.querySelector(`#es_${i}`)?.style.display === 'block' ) this.fitEntityLines(i, _in.getBoundingClientRect().width);
            }
        };
        const _saved = this.savedEntityForms() ?? {};
        const _restored = _lines.map(a => _saved[a.dataset.group]?.name === a.dataset.name ? _saved[a.dataset.group].forms : null);
        const _now = () => _later(() => {
            const _forms = this._computeEntityForms(_lines);
            if( !L.forms || JSON.stringify(_forms) !== JSON.stringify(_restored) ) { L.forms = null; if( this._setEntityForms(_lines, _forms) ) _refit(); }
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
        this._entityList.forms = new Map(_all.map((f, k) => [_lines[k].dataset.group, f.map(text => ({ text, width: _w[_n++] }))]));
        return true;
    }

    // Is the entity list ready — its menu filled? (until then, the field reads "Loading…")
    entityListReady()
    {
        return !!this._entityList?.ready;
    }

    // The widths selector's cascade needs (px, the list's border and scrollbar included) — adds:
    // an Add menu's (the card's field, a graph's Add ▸), else a menu's Entity ▸: { most: 90 % of
    // its series, all: every one } (_cascadeWidths) — measured once, again once the fonts change
    // (fontKey); until the list is built, as measured the last time on this device
    // (savedSelectorWidths)
    entityLineWidths(adds = true)
    {
        const L = this._entityList;
        if( !L?.ready ) return this.savedSelectorWidths() ?? { most: 0, all: 0 };
        const _main = this._this.querySelector('#maincard');
        if( !_main ) return { most: 0, all: 0 };
        // (measured in the card's font — textWidths' without an element)
        const _font = this.fontKey(_main);
        if( !L.widths || L.widthsFont !== _font ) { L.widths = {}; L.widthsFont = _font; }
        return L.widths[adds ? 'add' : 'pick'] ??= this._cascadeWidths(adds);
    }

    // The widths the selector's cascade needs, flattened as every menu's (flatWidths): its
    // lines as the cascade writes them — the types', the devices', the entities', their
    // attributes' (▸ when they open a submenu) —, adds: each series its symbol (LEAD_WIDTH) and
    // ▸, and its display submenu (its types: addTypeLabels) the box its path ends in, its title
    // (the series) a band over the first submenu; else the box of its
    // series. Sub-attributes left at their first level (their line, opening nothing more) →
    // { most, all } (px, the list's border and scrollbar included)
    _cascadeWidths(adds)
    {
        const _texts = new Set(), _types = [true, false].map(n => this.addTypeLabels(n));
        // (the display submenus' titles: the series)
        _types.flat().forEach(t => _texts.add(t));
        // (the cascade, its texts first: measured at once)
        const _tree = ( this._listedGroups ?? [] ).map(t => ({ text: this._opening(t.name), devices: this.selectorGroups(t.entities).map(d => ({ text: this._opening(d.name),
            entities: d.entities.map(id => ({ id, text: this._entityLabel(id), series: this._hasAttributes(id) ? this._seriesLines(id, null) : null })) })) }));
        // (a series' text with its ▸ too: an Add menu's)
        const _both = text => { _texts.add(text); _texts.add(this._opening(text)); };
        for( const t of _tree ) { _texts.add(t.text); for( const d of t.devices ) { _texts.add(d.text); for( const e of d.entities ) { _both(e.text); _texts.add(e.id); for( const x of e.series ?? [] ) { _both(x.text); if( x.sid ) _texts.add(x.sid); } } } }
        const _list = [..._texts], _w = new Map(this.textWidths(_list).map((w, k) => [_list[k], w]));
        if( !maxOf([..._w.values()]) ) return { most: 0, all: 0 };
        // (a line: its padding, its text, a gap after it — as a menu's line is measured; a box's
        // own width: its widest line)
        const line = (text, lead = 0) => LINE_PAD_X + lead + _w.get(text) + LINE_TEXT_GAP;
        const box = lines => ({ own: lines.length ? maxOf(lines) + LINE_PAD_X : null, lines: [] });
        // (a box's lines: [width, the submenu it opens or null] — each opening one beside the
        // box's widest line, as flatWidths reads it; the box a path's end when one opens nothing)
        const node = lines => {
            const _widest = maxOf(lines.map(([w]) => w));
            return { own: lines.some(([, sub]) => !sub) ? _widest + LINE_PAD_X : null, lines: lines.filter(([, sub]) => sub).map(([, sub]) => ({ w: _widest, sub })) };
        };
        // (a display submenu: its types; its title — the series — a band over the first submenu)
        const _display = sid => ({ ...box(_types[this.isNumericEntity(sid) ? 0 : 1].map(t => line(t))), band: line(sid) });
        // (a series: in an Add menu, its symbol, ▸ and its display types; else a line its box
        // ends with — a group of sub-attributes ▸, opening nothing more here)
        const _seriesLine = x => adds && x.sid ? [line(this._opening(x.text), LEAD_WIDTH), _display(x.sid)] : [line(x.text), x.sid ? null : box([])];
        const _entityBox = entities => node(entities.map(e => e.series ? [line(e.text), node(e.series.map(_seriesLine))] : _seriesLine({ sid: e.id, text: e.text })));
        const _root = node(_tree.map(t => [line(t.text), node(t.devices.map(d => [line(d.text), _entityBox(d.entities)]))]));
        const r = flatWidths(_root), _border = 2 + this._scrollbarWidth();
        return { most: r.most + _border, all: r.all + _border };
    }

    // The lines of selector i fitted to its field, width px: each line too long shortened — its
    // name only, at the first step that fits (legend-names.js, the legend's steps), never
    // two lines the same; a line still too long goes on two lines
    fitEntityLines(i, width)
    {
        const L = this._entityList;
        if( !L?.ready ) return;
        const _room = width - 2 * LINE_PAD_X - 2 - this._scrollbarWidth();
        {
            const _es = this._this.querySelector(`#es_${i}`), _lines = _es ? this._listLines(_es) : [];
            if( !_lines.length ) return;
            // (each line's forms, and their widths, measured once — the two lists hold the same
            // lines; prepared out of the way once the list is built, see _prepareEntityForms;
            // the menu opened before: here)
            if( !L.forms && !this._setEntityForms(_lines, this._computeEntityForms(_lines)) ) return;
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
    }

    // The width of a scrollbar on this device (0 where it's drawn over the content)
    _scrollbarWidth()
    {
        if( this._sbw === undefined ) {
            const d = document.createElement('div');
            d.style.cssText = 'position:absolute;visibility:hidden;width:100px;height:50px;overflow:scroll';
            ( this._this.querySelector('#maincard') ?? document.body ).appendChild(d);
            this._sbw = d.offsetWidth - d.clientWidth;
            d.remove();
        }
        return this._sbw;
    }

    // The value of a state as the selector shows it — as Home Assistant gives it, its unit's:
    // nothing known of the values it usually takes, no prefix chosen —, rounded to the card's
    // decimals (rounding); a date as HH:MM; '' when there's none
    _valueText(state)
    {
        const _stateVal = state?.state;
        const _unit = unitOfState(state);
        if( _stateVal === undefined || isMissingState(_stateVal) ) return '';
        const _numVal = Number(_stateVal);
        if( !isNaN(_numVal) ) return withUnit(formatNumber(_numVal, this.resolveOption(null, 'rounding'), this.numberLocale()), _unit);
        // Try to parse as date and show HH:MM
        const _d = new Date(_stateVal);
        return isNaN(_d.getTime()) ? _stateVal : (_d.getHours().toString().padStart(2,'0') + ':' + _d.getMinutes().toString().padStart(2,'0'));
    }

    requestEntityCollection()
    {
        if( this.entitiesPopulated ) return;

        this.entitiesPopulated = true;

        // Entity curve menu listeners (its gestures open it, with or without a selector)
        for( let _ii = 0; _ii < 2; _ii++ ) this.initEntityCurveMenu(_ii);

        // No point populating the datalist if the selector is not visible
        if( this.ui.hideSelector ) return;

        this.ui.inputField[0] = this._this.querySelector(`#b7_0`);
        this.ui.inputField[1] = this._this.querySelector(`#b7_1`);

        this._collectEntities();
    }

    // The entity selectors' list made again from Home Assistant — the card shown again (see
    // card-history.js shownAgain): an entity created since listed
    refreshEntityList()
    {
        if( this.entitiesPopulated && !this.ui.hideSelector ) this._collectEntities();
    }

    // The entities the selectors list, from Home Assistant: those it records (recordedEntitiesOnly
    // — a value in the last hour), else all of them
    _collectEntities()
    {
        if( this.pconfig.recordedEntitiesOnly ) {

            const t0 = moment().subtract(1, "hour");

            const regex = this.buildFilterRegexList(this.pconfig.filterEntities);
            const excludeRegex = this.buildFilterRegexList(this.pconfig.excludeFilterEntities);

            let l = [];
            for( let e in this._hass.states ) {
                if( !this.matchRegexList(regex, e) || this.matchExcludeRegexList(excludeRegex, e) ) continue;
                const d = this.getDomainForEntity(e);
                if( !UNLISTED_DOMAINS.includes(d) ) l.push(e);
            }

            this._hass.callWS(this.historyRequest(l, t0)).then(this.entityCollectorCallback.bind(this), this.entityCollectorFailed.bind(this));

        } else

            this.entityCollectAll();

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

    // Shows the add/already-exists tooltip for a given entity_id, without any of the
    // side effects that come with actually committing to it (no display submenu, no graph
    // highlight) — a preview only (at: where — over the line). Used both on keyboard highlight
    // (an entities' box's _onHighlight) and on pointer hover over an entity's line, so
    // an ambiguous or duplicate friendly name can be resolved to its real entity_id before
    // the user commits to a selection. Wildcard patterns aren't previewed here (only single
    // resolved entity_ids reach this, one per dropdown entry).
    previewEntityTooltip(entity_id, ii, at = null)
    {
        if( this.stateOf(entity_id) === undefined ) return;
        // (as its line's symbol says — addStatus —: framed blue, orange, red with its refusal)
        const _status = this.addStatus(ii, entity_id);
        const _existingG = _status === 'second' ? this.graphs.find(g => g.entities.some(e => e.entity === entity_id)) : null;
        const _what = _status === 'refused' ? this.addRefusal(ii, entity_id) : i18n(_status === 'second' ? 'ui.label.already_exists' : 'ui.label.add');
        this._selectorTooltip(ii, _what + ': ' + entity_id, _existingG, at, { add: true, second: 'notice', refused: false }[_status]);
    }

    // A message over a point (at: the pointer, a line highlighted — { x, y, el }), else over
    // entity selector ii (centered above its input field), else over graph g, else at the top
    // of the window
    _selectorTooltip(ii, text, g = null, at = null, frame = undefined)
    {
        // (at a point — the pointer, a line highlighted: { x, y, el } —, over it: placed in the
        // box its list is placed in, as its menus, over all of them — never in a menu's box, under
        // the submenus opened over it and cut by its scrolling)
        const _list = this._this.querySelector(`#es_${ii}`);
        if( at ) return this.showMessage(text, at.x, at.y, 'center', _list?.offsetParent ? _list : at.el, frame);
        const _ir = this.ui.inputField[ii]?.getBoundingClientRect();
        // (over graph g: centered on it by Chart.hecUi — no coordinates)
        if( !_ir && g ) return this.showMessage(text, null, null, 'center', g.canvas, frame);
        this.showMessage(text, _ir ? _ir.left + _ir.width / 2 : window.innerWidth / 2, _ir ? _ir.top - _TIP_RAISE : 0, 'center', this.ui.inputField[ii] ?? document.body, frame);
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
        delete fi.dataset.entityId;
        // Programmatically setting .value doesn't fire 'input' on its own — dispatch it so
        // the dropdown (if open) refilters/re-populates against the now-empty field, exactly
        // as it would for the user clearing the field by hand.
        fi.dispatchEvent(new Event('input', { bubbles: true }));
    }

}
