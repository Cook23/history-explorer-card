// The entity selector: its dropdown (the entities listed, filtered, navigated with the
// keyboard) and what it adds — one entity or every match of a wildcard, through the type
// menu — or removes. Part of HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { formatNumber, unitOfState, isMissingState, withUnit } from "./history-units.js";
import { seriesAttributes, isAttributeGroup, seriesId, attributeLabel, seriesOfGraphs, seriesOf } from "./history-series.js";
import { configWarning, BINARY_DOMAINS } from "./history-options.js";
import { UNIT_CLASSES } from "./history-default-colors.js";
import { foldText } from "./legend-names.js";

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
    // nothing) listened to once: the entry a pointer is over previewed — once per entry —, on a
    // sign that a pointer is there: a move — a mouse's or a pen's hover, a finger dragged along
    // the list —, or a contact; never on an entry the list's scrolling brings under a pointer
    // still or gone. Choosing still happens on the entry's own click. Delegated on the box, so
    // it survives its entries made again. (Its hover through Chart.hecUi.hover, as every hover
    // of the card: a pen silent for a while, gone, ends it as a leaving does)
    _listenPreview(i, box)
    {
        if( _isMenuSelector(i) || box._previewListened ) return;
        box._previewListened = true;
        let _previewed = null;
        const _preview = (e) => {
            const _a = e.target.closest('a[data-entity]');
            if( _a && _a !== _previewed ) { _previewed = _a; this.previewEntityTooltip(_a.dataset.entity, i); }
        };
        Chart.hecUi.hover(box, () => {}, () => { _previewed = null; }, _preview);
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

    setDropdownVisibility(input_idx, show)
    {
        let input = this._this.querySelector(`#b7_${input_idx}`);
        let dropdown = this._this.querySelector(`#es_${input_idx}`);
        if( !input || !dropdown ) return;
        if( show ) {
            // (a toolbar's: as wide as the field — the room its submenus open in, over it (the
            // devices, the entities: the cascade, fitCascade) —, its lines fitted to it,
            // fitEntityLines; a menu's: see below)
            this._orderSelectorLines(input_idx);
            if( !_isMenuSelector(input_idx) ) {
                dropdown.style.width = input.getBoundingClientRect().width + 'px';
                this.fitEntityLines(input_idx, input.getBoundingClientRect().width);
            }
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
                dropdown.style.boxSizing = 'border-box';
                dropdown.style.width = _w + 'px';
                if( dropdown._fitted !== _w ) { dropdown._fitted = _w; this.fitEntityLines(input_idx, _w); }
                dropdown.style.maxHeight = Math.max(0, Math.min(window.innerHeight * 0.5, Chart.hecUi.shownRect().bottom - _box.bottom)) + 'px';
                this.openMenu(dropdown, ( _box.bottom - parentRect.top ) + 'px', ( _box.right - parentRect.left ) + 'px', 'right');
            } else this.openMenu(dropdown, topPos, leftPos);
            this.alignFieldText(input_idx);
            // (kept on its field — see followAnchor)
            this.followAnchor(dropdown, input, () => { this.hideSeriesMenu(input_idx); this.setDropdownVisibility(input_idx, false); });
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
            // Filtering means user is searching again — reset selection flag
            if( !this._entitySelected ) this._entitySelected = [false, false];
            this._entitySelected[input_idx] = false;
        } else
            dropdown.style.display = 'none';
    }

    entitySelectorFocus(event)
    {
        if( !event.target ) return;

        const idx = event.target.id.substr(3) * 1;

        this.setDropdownVisibility(idx ^ 1, false);
        this.setDropdownVisibility(idx, true);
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
        const _dropdown = q(`es_${idx}`), _choice = q(`es_${idx}_choice`);
        this.whenFocusLeaves(() => [...( _dropdown._cascade ?? [_dropdown] ), _choice, q(`b7_${idx}`)], () => {
            this.hideSeriesMenu(idx);
            if( _choice ) _choice.style.display = 'none';
            this.setDropdownVisibility(idx, false);
        })();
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
        if( dropdown.style.display === 'none' && document.activeElement !== event.target ) return;
        this.setDropdownVisibility(idx, true);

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

        // Entity selector-specific: Enter with an entity already selected triggers add
        // regardless of whether the dropdown happens to be open or closed — checked before
        // the generic menu navigation below, which only acts on an open menu.
        // (a graph's Add ▸ field: the same — into its graph, graphAddEntered)
        if( event.key === 'Enter' && ( !_isMenuSelector(idx) || this.addsToGraph(idx) ) && this._entitySelected?.[idx] ) {
            event.preventDefault();
            if( _isMenuSelector(idx) ) this.graphAddEntered(idx);
            else this.addEntitySelected(idx);
            return;
        }

        this.menuKeyDown(event, dropdown, {
            onClose: () => {
                input.value = '';
                input.style.fontWeight = '';
                delete input.dataset.entityId;
                if( this._entitySelected ) this._entitySelected[idx] = false;
            },
            onEnter: (_sel) => {
                if( !this._entitySelected ) this._entitySelected = [false, false];
                // Entity selector-specific: a wildcard pattern selects every currently
                // visible entity at once, instead of activating a single item (a menu's
                // selector chooses one series: never)
                if( ( !_isMenuSelector(idx) || this.addsToGraph(idx) ) && input.value.indexOf('*') >= 0 ) {
                    const ids   = Array.from(dropdown.getElementsByTagName('a')).filter(a => a.style.display !== 'none').flatMap(a => a._matched ?? []);
                    const names = ids.map(id => this.nameByMode(id, 'full'));
                    input.value = names.join('; ');
                    input.dataset.entityId = ids.join(';');
                    this._entitySelected[idx] = true;
                    dropdown.style.display = 'none';
                    return true; // handled — don't also click _sel
                }
                return false; // let the default click on _sel happen
            },
            onHighlight: (_el) => {
                if( !_isMenuSelector(idx) && _el.dataset.entity ) this.previewEntityTooltip(_el.dataset.entity, idx);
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

    // Series id chosen in selector idx (an entity, or one of its attributes), shown as
    // label in its input field: added, through the curve menu. A choice in the dropdown is
    // unambiguous (unlike a keyboard entry, which may still be a wildcard pattern needing a
    // preview step) — added at once.
    _selectSeries(idx, id, label)
    {
        const input = this._this.querySelector(`#b7_${idx}`);
        input.value = label;
        // (a menu's selector: the series chosen — the menu goes on with it)
        if( _isMenuSelector(idx) ) {
            this.hideSeriesMenu(idx);
            this._this.querySelector(`#es_${idx}`).style.display = 'none';
            return this.menuSeriesChosen(idx - MENU_SELECTOR, id);
        }
        input.dataset.entityId = id;
        if( !this._entitySelected ) this._entitySelected = [false, false];
        this._entitySelected[idx] = true;
        this.hideSeriesMenu(idx);
        this._this.querySelector(`#es_${idx}`).style.display = 'none';
        this.addEntitySelected(idx);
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
        const _items = _devices.map(d => ({ label: d.name + ' ▸', choose: line => {
            const _next = this._this.querySelector(`#${_sub.id}_more`) ?? this.cascadeBox(_sub, `${_sub.id}_more`);
            this.listenCascadeBox(_dropdown, _next);
            this._openEntities(idx, _sub, line, _next, d.entities);
        } }));
        // (each device's line its entities, as a type's line holds its own)
        this.fillMenuItems(_sub, _items).forEach((a, i) => { a._entities = _devices[i].entities; });
        this.openInCascade(_dropdown, typeLine, _sub);
    }

    // The entities ids of a device, in box opened over parent from line: each by its own name
    // with its value; one with attributes that can be shown marked ▸, opening them in a submenu
    // over this one (its value first, then them — see _openSeries), the other ones chosen at once
    _openEntities(idx, parent, line, box, ids)
    {
        const _dropdown = this._this.querySelector(`#es_${idx}`);
        const _items = ids.map(id => seriesAttributes(this.stateOf(id)).length
            ? { label: this._withValue(this.nameByMode(id, 'entity'), this.stateOf(id)) + ' ▸', series: id, choose: l => {
                const _next = this._this.querySelector(`#${box.id}_more`) ?? this.cascadeBox(box, `${box.id}_more`);
                this.listenCascadeBox(_dropdown, _next);
                this._openSeries(idx, box, l, _next, id, null);
            } }
            : { label: this._withValue(this.nameByMode(id, 'entity'), this.stateOf(id)), series: id, choose: () => this._selectSeries(idx, id, this.nameByMode(id, 'full')) });
        this.fillMenuItems(box, _items).forEach((a, i) => { a.dataset.entity = _items[i].series; });
        this._listenPreview(idx, box);
        this.openInCascade(parent, line, box);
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
        const _state = this._hass.states[entity_id];
        const _item = (id, name) => ({ label: this._withValue(name, this.stateOf(id)), series: id,
            choose: () => this._selectSeries(idx, id, this.nameByMode(id, 'full')) });
        const _group = (k, name) => ({ label: name + ' ▸',
            choose: groupLine => {
                const _next = this._this.querySelector(`#${box.id}_more`) ?? this.cascadeBox(box, `${box.id}_more`);
                this.listenCascadeBox(parent._root ?? parent, _next);
                this._openSeries(idx, box, groupLine, _next, entity_id, k);
            } });
        const _name = k => attributeLabel(path === null ? k : k.slice(path.length + 1));
        const _items = [ ...( path === null ? [{ ..._item(entity_id, i18n('ui.menu.series_value')), marked: true }] : [] ),
                         ...seriesAttributes(_state, path).map(k => isAttributeGroup(_state, k) ? _group(k, _name(k)) : _item(seriesId(entity_id, k), _name(k))) ];
        if( path !== null && _items.length ) _items[0].marked = true;
        this.fillMenuItems(box, _items).forEach((a, i) => { if( _items[i].series ) a.dataset.series = _items[i].series; });
        this.openInCascade(parent, line, box);
    }

    hideSeriesMenu(idx)
    {
        const _dropdown = this._this.querySelector(`#es_${idx}`);
        if( _dropdown ) this.closeCascade(_dropdown);
    }

    // Series id already shown (its graphs flagged, its message given): a choice under the
    // input field — cancel, pre-selected (Enter takes it, as Escape), or a second curve of
    // it, in another graph, through the curve menu
    showDuplicateChoice(idx, id)
    {
        const _menu = this._this.querySelector(`#es_${idx}_choice`);
        const _input = this.ui.inputField[idx];
        if( !_menu || !_input ) return;
        const _cancel = () => { _menu.style.display = 'none'; this.resetEntityInput(_input); };
        this.fillMenuItems(_menu, [
            { label: i18n('ui.menu.duplicate_cancel'), marked: true, choose: _cancel },
            { label: i18n('ui.menu.duplicate_create'), choose: () => { _menu.style.display = 'none'; this.showEntityCurveMenu(idx, id, null, { from: 'add' }); } },
        ]);
        // (listened to once — the arrows, Enter; ← or Escape: Cancel — closed with the
        // selector when the focus leaves it)
        if( !_menu._listened ) {
            _menu._listened = true;
            _menu.addEventListener('keydown', (e) => {
                if( e.key === 'ArrowLeft' || e.key === 'Escape' ) { e.preventDefault(); e.stopPropagation(); _cancel(); return; }
                this.menuKeyDown(e, _menu);
            });
            _menu.addEventListener('focusout', () => this._closeSelectorIfLeft(idx));
        }
        // (under the input field, as the curve menu)
        const _tb = this._this.querySelector(`#tb_${idx}`);
        const _parentRect = _tb ? _tb.getBoundingClientRect() : { top: 0, left: 0 };
        const _r = _input.getBoundingClientRect();
        this.openMenu(_menu, (_r.bottom - _parentRect.top) + 'px', (_r.left + 30 - _parentRect.left) + 'px');
        this.followAnchor(_menu, _input, _cancel);
        _menu.focus();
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
        // (its lines new: fitted again — see setDropdownVisibility)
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
            o.dataset.tail = ' ▸';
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

    // The widths the selector's lines need (px, the list's border and scrollbar included):
    // { most: 90 % of them, all: every one } — measured once, on the whole list, again once the
    // fonts change (fontKey); until it's built, as measured the last time on this device
    // (savedSelectorWidths)
    entityLineWidths()
    {
        const L = this._entityList;
        if( !L?.ready ) return this.savedSelectorWidths() ?? { most: 0, all: 0 };
        const _main = this._this.querySelector('#maincard');
        if( !_main ) return { most: 0, all: 0 };
        // (measured in the card's font — textWidths' without an element)
        const _font = this.fontKey(_main);
        if( !L.widths || L.widthsFont !== _font ) {
            // (the entities' lines, as the list showed them before its levels — each one's full
            // name, its value, ▸ with attributes —, set by the user: the field and its menus as
            // wide as they were, never the types' short names)
            const _ids = ( this._listedGroups ?? [] ).flatMap(g => g.entities);
            const _w = this.textWidths(_ids.map(id => this._selectorLabel(id) + ( seriesAttributes(this.stateOf(id)).length ? ' ▸' : '' ))).sort((a, b) => a - b);
            if( !_w.length || !_w[_w.length - 1] ) return { most: 0, all: 0 };
            const _box = 2 * LINE_PAD_X + 2 + this._scrollbarWidth();
            L.widths = { most: _w[Math.min(_w.length - 1, Math.ceil(0.9 * _w.length) - 1)] + _box, all: _w[_w.length - 1] + _box };
            L.widthsFont = _font;
        }
        return L.widths;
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
    // side effects that come with actually committing to it (no curve menu, no graph
    // highlight) — a preview only. Used both on keyboard highlight (see
    // entitySelectorKeyDown's onHighlight) and on pointer hover over a dropdown entry, so
    // an ambiguous or duplicate friendly name can be resolved to its real entity_id before
    // the user commits to a selection. Wildcard patterns aren't previewed here (only single
    // resolved entity_ids reach this, one per dropdown entry).
    previewEntityTooltip(entity_id, ii)
    {
        if( this.stateOf(entity_id) === undefined ) return;
        const _exists = this.store.curvesOf(entity_id).length > 0;
        const _existingG = _exists ? this.graphs.find(g => g.entities.some(e => e.entity === entity_id)) : null;
        this._selectorTooltip(ii, (_exists ? i18n('ui.label.already_exists') : i18n('ui.label.add')) + ': ' + entity_id, _existingG);
    }

    // A message over entity selector ii (centered above its input field), else over graph g,
    // else at the top of the window
    _selectorTooltip(ii, text, g = null)
    {
        const _ir = this.ui.inputField[ii]?.getBoundingClientRect();
        // (over graph g: centered on it by Chart.hecUi — no coordinates)
        if( !_ir && g ) return this.showMessage(text, null, null, 'center', g.canvas);
        this.showMessage(text, _ir ? _ir.left + _ir.width / 2 : window.innerWidth / 2, _ir ? _ir.top : 0, 'center', this.ui.inputField[ii] ?? document.body);
    }

    // The entities a wildcard took in a graph's Add ▸ field idx (Enter again, as the card's —
    // see addEntitySelected): added to its graph (graphAddChosen)
    graphAddEntered(idx)
    {
        const _input = this._this.querySelector(`#b7_${idx}`);
        const ids = ( _input?.dataset.entityId ?? '' ).split(';').map(s => s.trim()).filter(id => id && this.stateOf(id) !== undefined);
        if( _input ) delete _input.dataset.entityId;
        if( this._entitySelected ) this._entitySelected[idx] = false;
        if( ids.length ) this.graphAddChosen(this._menuSource.m, ids);
    }

    addEntitySelected(ii)
    {
        if( ii < 0 || ii === undefined ) return;

        // Resolve entity_id: only if something was actually selected
        const _input = this.ui.inputField[ii];
        const _dropdown = this._this.querySelector(`#es_${ii}`);
        let entity_id;
        if( _input?.dataset.entityId ) {
            entity_id = _input.dataset.entityId;
        } else if( this._entitySelected?.[ii] ) {
            const _firstVisible = _dropdown ? Array.from(_dropdown.getElementsByTagName('a')).find(a => a.style.display !== 'none') : null;
            entity_id = _firstVisible ? _firstVisible.dataset.entity : _input?.value;
        } else {
            return; // Nothing selected, do nothing
        }

        for( let i of this.ui.inputField ) if( i ) { delete i.dataset.entityId; i.style.fontWeight = ''; }
        if( this._entitySelected ) this._entitySelected = [false, false];

        // Multi-entity from wildcard selection (ids separated by ';')
        if( entity_id.indexOf(';') >= 0 ) {
            const ids = entity_id.split(';').map(s => s.trim()).filter(Boolean);
            const _duplicates = [];
            const _duplicateGraphs = new Set();
            const _newIds = [];
            for( let eid of ids ) {
                if( this.stateOf(eid) === undefined ) continue;
                if( this.store.curvesOf(eid).length ) {
                    _duplicates.push(eid);
                    const _existingG = this.graphs.find(g => g.entities.some(e => e.entity === eid));
                    if( _existingG ) _duplicateGraphs.add(_existingG);
                    continue;
                }
                _newIds.push(eid);
            }

            // New entities take priority: defer creation, show the curve menu for them —
            // always, even if none is numeric (reduced to timeline only in that case)
            if( _newIds.length ) {
                this._selectorTooltip(ii, i18n('ui.label.add') + ': ' + _newIds.join('; '));
                this.showEntityCurveMenu(ii, _newIds.length === 1 ? _newIds[0] : _newIds, null, { from: 'add' });
            }

            if( _duplicates.length ) {
                this._selectorTooltip(ii, i18n('ui.label.already_exists') + ': ' + _duplicates.join('; '));
                // Show type-change menu for a duplicate only if no new-entity menu is already
                // shown above (avoid two competing menus for one combined action) — shown
                // even for a non-numeric duplicate (reduced to timeline only, nothing to
                // actually change there, but keeps the process standard/homogeneous)
                const _dupG = Array.from(_duplicateGraphs)[0];
                const _dupEntityId = _dupG?.entities.find(e => _duplicates.includes(e.entity))?.entity;
                if( !_newIds.length && _dupEntityId ) {
                    this.showEntityCurveMenu(ii, _dupEntityId, _dupG, { from: 'duplicate' });
                }
                this.flagGraphs(Array.from(_duplicateGraphs));
            }
            return;
        }

        // Single entity or wildcard pattern ?
        if( entity_id.indexOf('*') >= 0 ) {

            const datalist = this._this.querySelector(`#es_${ii}`);
            if( !datalist ) return;

            // Convert wildcard to regex
            const regex = this.matchWildcardPattern(entity_id);

            // Collect matching, non-duplicate entity ids first — nothing created yet
            const _matchedIds = [];
            for( let e of this._listLines(datalist) ) {
                const _eid = e.dataset.entity;
                if( !regex.test(_eid) ) continue;
                if( this.stateOf(_eid) == undefined ) continue;
                if( this.store.curvesOf(_eid).length ) continue;
                _matchedIds.push(_eid);
            }

            if( _matchedIds.length ) {
                // Show the curve menu (with "Default"), even if none matched is numeric
                // (reduced to timeline only in that case) — deferred creation of the whole
                // batch until the user chooses
                this.showEntityCurveMenu(ii, _matchedIds.length === 1 ? _matchedIds[0] : _matchedIds, null, { from: 'add' });
            }

        } else {

            if( this.stateOf(entity_id) == undefined ) return;
            const _existingGs = this.graphs.filter(g => g.entities.some(e => e.entity === entity_id));
            if( _existingGs.length ) {
                // Already shown — said so, its graphs outlined; then cancel, or a second curve
                // of it in another graph
                this._selectorTooltip(ii, i18n('ui.label.already_exists') + ': ' + entity_id, _existingGs[0]);
                this.flagGraphs(_existingGs);
                this.showDuplicateChoice(ii, entity_id);
                return;
            }

            // Brand-new entity — nothing created yet. Always show the curve menu, even for
            // a non-numeric entity (reduced to timeline only, its one valid representation)
            // — keeps the same two-step add/cancel process homogeneous for every entity.
            this._selectorTooltip(ii, i18n('ui.label.add') + ': ' + entity_id);
            this.showEntityCurveMenu(ii, entity_id, null, { from: 'add' });

        }
        // (nothing added yet: the curve menu adds what's chosen — addCurves)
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
