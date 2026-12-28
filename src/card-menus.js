// The card's menus: the curve menu of an entity — the same menu for a graph — and the options
// menu, with their keyboard navigation. The sections of the curves (what they're shown as,
// how they look, how they're interpolated, how they behave) are the same in each, for the
// curves the menu acts on: an entity's, a graph's, the card's. Every menu and submenu is one
// model: what it shows is a list of lines, always written by fillMenuItems from what is true
// now — when it opens, when a submenu opens, after a choice made in it. Part of
// HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { typesCompatible, INTERPOLATIONS, INTERPOLATION_LABELS, ZOOM_BOX_MODES, STATS_EXPORT_PERIODS, DASH_MODES, TOOLTIP_BEHAVIORS, MIN_MAX_VALUES, minMaxValue, POINTS_VALUES, allPointsShown, FILL_VALUES, LINE_WIDTHS, Y_AXIS_SIDES, LINE_MODES, LINE_MODE_LABELS, ALIGNMENTS, SI_HARMONIZE_VALUES, TIME_RANGES, BAR_INTERVALS, CURVE_TOOLTIP_FIELDS, GRAPH_BLOCK_FIELDS, isRowType } from "./history-options.js";
import { CARD_TESTS, openCardTest } from "./card-tests.js";
import { GESTURE_SETTINGS } from "./gesture-settings.js";
import { localGestures, infoPanelEnabled } from "./card-storage.js";
import { keyOf, PLACEMENT_FIELDS } from "./history-entity-store.js";
import { seriesOfGraphs, seriesOf, seriesId } from "./history-series.js";
import { isColorSeries, colorSpec, hasRules, isBlendable, TRANSPARENT } from "./history-default-colors.js";
import { maxOf, entryOf, sharedOf } from "./history-arrays.js";
import { MENU_SELECTOR } from "./card-selector.js";
import { isNumber, numberOf } from "./history-units.js";
// What a text's width depends on in an element's style (textWidths) — each property, never the
// font shorthand: Firefox gives it empty
const _FONT_PROPS = ['fontStyle', 'fontVariant', 'fontWeight', 'fontStretch', 'fontSize', 'fontFamily', 'letterSpacing'];
// The fonts' generation: one more each time the page's fonts finish loading — a text measured
// before in a web font not loaded yet was measured in another (fontKey)
let _fontsLoaded = 0;
document.fonts?.addEventListener('loadingdone', () => { _fontsLoaded++; });
const Chart = window.HXLocal_Chart;

// The display types of the curve menu (et_N_<index>), in the order it shows them: a line in
// each line mode (LINE_MODES), a bar, direction arrows, a timeline
const _CURVE_MENU_DEFS = [
    ...LINE_MODES.map(lineMode => ({ type: 'line', lineMode, label: 'ui.menu.' + LINE_MODE_LABELS[lineMode] })),
    { type: 'bar',  lineMode: null,      label: 'ui.menu.type_bar' },
    { type: 'arrowline', lineMode: null, label: 'ui.menu.type_arrowline' },
    { type: 'timeline',  lineMode: null, label: 'ui.menu.type_timeline' },
];
// A menu line's style
// (one height for every line of every menu, its line-height set: neither ▸ nor a symbol makes it higher;
// all its sizes in em — set by the user: derived from the text's, whatever the theme's font)
export const LINE_PAD_EM = 0.3125;
const _LINE_BOX = `padding:0.25em ${LINE_PAD_EM}em;line-height:1.25`;
// The size of el's text (px): what an em is there
export const emOf = el => parseFloat(getComputedStyle(el).fontSize);
export const MENU_LINE_STYLE = `display:block;${_LINE_BOX};text-decoration:none;color:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap`;

// The sections of the menus acting on curves — an entity's curve menu, a graph's, the card's
// options menu (every graph of the card) —, each a line opening its submenu over the menu,
// right-aligned, level with it: what the curves are shown as (open when an entity's or a
// graph's menu opens), how they look, how they are interpolated, how they behave (the
// tooltip, the Y axis lock, their place in the card). The same submenus whatever the menu:
// what they show and what a choice in them does are for the curves the menu acts on
// (_scopeOf)
const _SECTIONS = { rep: 'ui.menu.type_representation', appearance: 'ui.menu.type_appearance', interp: 'ui.menu.type_interpolation',
                    behavior: 'ui.menu.type_behavior' };
// The curve menu's lines: the sections, its exports (its curve's, its graph's), and a graph's
// resets (its group's — see _RESET_ACTIONS)
const _CURVE_SUBMENUS = { ..._SECTIONS, export: 'ui.menu.options_export', reset: 'ui.menu.options_reset' };
// The behavior submenu's lines (<prefix>_<key>): the tooltip (▸: its modes, in a submenu over
// it), the Y axis (▸: its sides, its lock), and the curves' place in the card —
// for an entity: separate, merge back, cut, delete; for a graph: merge back, cut, delete it
const _BEHAVIOR_ENTRIES = { tooltip: 'ui.menu.tooltip', cursor: 'ui.menu.cursor', yaxis: 'ui.menu.yaxis', splitlinked: 'ui.menu.entity_split_linked',
                            split: 'ui.menu.entity_split', merge: 'ui.menu.entity_merge', link: 'ui.menu.graph_link', unlink: 'ui.menu.graph_unlink',
                            extract: 'ui.menu.graph_extract', cut: 'ui.menu.entity_cut',
                            delete: 'ui.menu.entity_delete', gdelete: 'ui.menu.graph_delete' };
// The tooltip's behaviors, as the curves show it (see tooltipBehaviorOf): the curves selected (a click
// on one), the one nearest the pointer, both, every one
const _TOOLTIP_BEHAVIORS = TOOLTIP_BEHAVIORS.map(v => [v, 'ui.menu.tooltip_' + v]);
// The cursor submenu's choices — only those that go together (a graph's cursor.mode,
// tooltip.mode — see card-charts.js cursorLineOf): none; on the graph pointed at; on every graph
// in all at once; and their tooltips opened at that time too (never tooltips opened on
// other graphs without the line there). Each: its options (a choice made, for the graph
// whatever its type: cursor.types all), its name
const _CURSOR_CHOICES = {
    hide:     { cursorMode: 'hide', tooltipMode: 'auto' },
    graph:    { cursorMode: 'auto', tooltipMode: 'auto' },
    all:      { cursorMode: 'all', tooltipMode: 'auto' },
    tooltips: { cursorMode: 'all', tooltipMode: 'all' },
};
// The appearance submenu: the curve's color (the browser's color picker), and five lists,
// each opened in the submenu itself, over it (← or Escape: back) — its points (none, the
// hovered one, all), its extremes (its min/max band: none, where, which sides), its fill,
// its line's width, its line's style. Each line: the entry's field
// it sets (also: the other fields it sets — a color's thresholds, their transition; a width,
// the dots' size not hidden by it), its name, the menus it's in when not all (kinds: a graph's,
// the card's — what concerns graphs, set on all their curves); a list's values: the value
// set, its name
const _APPEARANCE = {
    color:  { field: 'color', also: ['colorTransition'], label: 'ui.menu.look_color' },
    points: { field: 'showPoints', label: 'ui.menu.look_points', values: POINTS_VALUES.map(v => [v, 'ui.menu.points_' + v]) },
    minmax: { field: 'showMinMax', label: 'ui.menu.look_minmax', values: MIN_MAX_VALUES.map(v => [v, 'ui.menu.minmax_' + v]) },
    fill:   { field: 'fill', label: 'ui.menu.look_fill', values: Object.entries(FILL_VALUES).map(([k, v]) => [v, 'ui.menu.fill_' + k]) },
    width:  { field: 'width', also: ['sizePoints'], label: 'ui.menu.look_width', values: LINE_WIDTHS.map(w => [w, `${w} px`]) },
    dash:   { field: 'dashMode', label: 'ui.menu.look_dash',
              values: Object.keys(DASH_MODES).map(k => [k, 'ui.menu.dash_' + k]) },
    length: { field: 'arrowLength', label: 'ui.menu.look_length' },
    alignment: { field: 'alignment', kinds: ['graph', 'card'], label: 'ui.menu.look_alignment', values: ALIGNMENTS.map(v => [v, 'ui.menu.alignment_' + v]) },
    harmonize: { field: 'siHarmonizeMultiple', kinds: ['graph', 'card'], label: 'ui.menu.look_harmonize', values: SI_HARMONIZE_VALUES.map(v => [v, 'ui.menu.harmonize_' + v]) },
};
// The appearance lists also set from an entity (Entity ▸): as it is (Value), or by thresholds
// on its value (Thresholds ▸) — the options read indirectly (INDIRECT_OPTIONS)
const _INDIRECT_LOOK = ['color', 'fill', 'length'];
// (a part of a line's id made of an entity_id or an attribute's name: a CSS identifier)

// The options menu's lines (the card's toolbar), each opening its submenu: the sections, for
// every curve of the card; what the card exports, what concerns this card (the entities
// added from it), and what concerns every card of the page and every device (the info
// panel — a switch, ei_N —, the gesture thresholds — entered in the submenu itself, kept
// within their bounds) — last, for its submenu to be as wide as it —, then, set apart, the
// tests a user can run to report what their browser or app gives the card (card-tests.js; the
// card's menu only, not the info panel's)
const _OPTIONS_SUBMENUS = { ..._SECTIONS, export: 'ui.menu.options_export', reset: 'ui.menu.options_reset', all: 'ui.menu.options_all', tests: 'ui.menu.options_tests' };
// The Reset submenu's actions — the options menu's on the whole card, a graph's on its group —,
// each confirmed first in a submenu over it (Confirm / Cancel — Cancel marked, so that Enter
// changes nothing), then shown, kept only if the user says so (askKeepShown): what's the YAML's
// back to it, what the user made kept (keepAdditions); everything back to the YAML
// (initialConfiguration)
const _RESET_ACTIONS = { additions: { label: 'ui.menu.reset_additions', run: 'keepAdditions' },
                         initial: { label: 'ui.menu.reset_initial', run: 'initialConfiguration' } };

// The parameters the menus set — a curve's entry's fields, section by section (_SECTIONS: the
// same in every menu acting on curves; the others set none of a curve's): what the display
// types' table sets; the appearance table's fields; the interpolation; the behavior's — the
// tooltip's behaviors, the cursor's choices (cursor.mode, cursor.types, tooltip.mode), the Y
// axis' side and lock, the curves' places. What the card can set is kept, the rest is the
// YAML's (card-storage.js settableFields): A LINE ADDED TO A MENU THAT SETS A PARAMETER
// DECLARES IT — in its table (field, also), else here —, or the YAML takes it back at the next
// load
const _MENU_FIELDS = {
    rep: [...new Set(_CURVE_MENU_DEFS.flatMap(d => Object.keys(d).filter(k => k !== 'label')))],
    appearance: Object.values(_APPEARANCE).flatMap(d => [d.field, ...( d.also ?? [] )]),
    interp: ['interpolation'],
    behavior: [...CURVE_TOOLTIP_FIELDS, ...GRAPH_BLOCK_FIELDS, 'yAxis', 'yAxisLock', ...PLACEMENT_FIELDS],
};

// The symbols before the Export lines' names: what is saved to a file (a floppy disk: its
// shutter at the top, its label at the bottom), what goes to the clipboard (a clipboard) —
// in the text's color
const _LEAD_SIZE = 1.0625, _LEAD_GAP = 0.375;
// The gap a line's measure keeps after its whole text (em — _lineTextWidth)
export const LINE_TEXT_GAP_EM = 0.5;
// The room a symbol (lead) takes before a line's name (em)
export const LEAD_EM = _LEAD_SIZE + _LEAD_GAP;
const _LEAD = drawn => `<svg viewBox="0 0 24 24" aria-hidden="true" style="width:${_LEAD_SIZE}em;height:${_LEAD_SIZE}em;vertical-align:middle;margin:-0.25em ${_LEAD_GAP}em -0.25em 0">${drawn}</svg>`;
const _STROKE = (d, color = 'currentColor') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const _FILE_ICON = _LEAD(_STROKE('M4 3h13l4 4v14H4z M8 3v5h8V3 M7 21v-7h10v7'));
const _CLIPBOARD_ICON = _LEAD(_STROKE('M9 4H6v18h12V4h-3 M9 2h6v4H9z'));
// An entity's source: a database, Home Assistant records it; a curve on its axes, it doesn't — an
// entity's in the selector's list, and which ones it lists (the button before its field)
const _SOURCE = recorded => recorded
    ? '<path fill="currentColor" d="M12,3C7.58,3 4,4.79 4,7C4,9.21 7.58,11 12,11C16.42,11 20,9.21 20,7C20,4.79 16.42,3 12,3M4,9V12C4,14.21 7.58,16 12,16C16.42,16 20,14.21 20,12V9C20,11.21 16.42,13 12,13C7.58,13 4,11.21 4,9M4,14V17C4,19.21 7.58,21 12,21C16.42,21 20,19.21 20,17V14C20,16.21 16.42,18 12,18C7.58,18 4,16.21 4,14Z"/>'
    : _STROKE('M4,3V20H21M8,15C10.5,15 10.5,7 13.5,7C16.5,7 16.5,12 20,12');
export const sourceSvg = recorded => `<svg width="18" height="18" viewBox="0 0 24 24" style="vertical-align:middle;">${_SOURCE(recorded)}</svg>`;
// The info panel's button opening the curve menu: a cog
export const COG_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" style="vertical-align:middle;"><path fill="currentColor" d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z"/></svg>';
// The symbols before a series an Add menu offers (addStatus): added as a new curve (a plus in a
// circle), as a second curve of one shown (an equals sign in a circle), refused here — the
// graph shows it already, or can't (that equals sign struck out) — each in its color, its frame's too
const _ADD_LOOKS = {
    add:     { d: 'M12 3a9 9 0 1 0 0.01 0z M12 8v8 M8 12h8', color: 'var(--primary-color,#03a9f4)' },
    second:  { d: 'M12 3a9 9 0 1 0 0.01 0z M8 10h8 M8 14h8', color: 'var(--warning-color,#ffa600)' },
    refused: { d: 'M12 3a9 9 0 1 0 0.01 0z M8 10h8 M8 14h8 M6 18L18 6', color: 'var(--error-color,#f44336)' },
};
// The widths a cascade of menus needs, flattened (set by the user — the same for every menu,
// the entity selector's too): each path through it, its boxes one after the other — in each box
// it opens a submenu from, its widest line (all of them show beside the submenu), then the box
// it ends in, whole — its title shown as a band over the cascade's first submenu (_showBand):
// that submenu, holding the boxes opened over it, at least as wide — node: a box, { own: its width as a path's end (null: none
// ends there), band: its title's width (none: no band), lines: [{ w: its widest line, sub: the
// submenu a line of it opens }] }
// → { most: what 90 % of its paths need, all: what every one needs } (px)
export function flatWidths(node)
{
    const _paths = [];
    const walk = (n, ws) => {
        if( n.own !== null && n.own !== undefined ) {
            // (its band over the first submenu: as wide as that one, which holds the boxes
            // opened over it — the menu's lines beside it, then the wider of them and the band)
            const [first = 0, ...rest] = ws.length ? ws : [0];
            const _after = rest.reduce((a, b) => a + b, 0) + n.own;
            _paths.push(first + Math.max(_after, n.band ?? 0));
        }
        for( const l of n.lines ) walk(l.sub, [...ws, l.w]);
    };
    walk(node, []);
    if( !_paths.length ) return { most: 0, all: 0 };
    _paths.sort((a, b) => a - b);
    return { most: _paths[Math.min(_paths.length - 1, Math.ceil(0.9 * _paths.length) - 1)], all: _paths[_paths.length - 1] };
}

// The frame of an Add menu's display submenu's title (its band — _showBand): a new curve, a
// second one — drawn inside it (an outline within its padding: its size and its text untouched)
const _ADD_FRAME = status => `outline:2px solid ${_ADD_LOOKS[status].color};outline-offset:-2px`;

// Wide enough for the curve menu's names with a submenu open beside them, over the menu
const _CURVE_MENU_MIN_WIDTH = 260;
// The highest a menu or a submenu opens, in % of the window — taller, its lines scroll
// (_fitMenuHeight); the room kept under the card in Home Assistant's card editor (see
// history-explorer-card.js _keepEditorRoom)
export const MENU_MAX_HEIGHT_VH = 50;

// The layer of every menu and submenu, over everything else of the card — its controls too
// (a magnifier grown over its neighbours: z-index 2): a menu's boxes, one over the other, from
// it (menuBoxesHtml, cascadeBox, the entity selector's lists). Over the menus: the messages and
// the entity selector's tooltip (Chart.hecUi.showMessage, 9999). Not a curve's tooltip: it's
// placed in its graph, isolated (deps/chart-hec.js: its 9999 counts within the graph only) — a
// menu open over a graph covers it (seen, left as it is)
export const MENU_Z = 10;

const _BOX_BORDER = '1px solid #444', _BOX_RADIUS = '4px';
export const MENU_BOX_STYLE = `display:none;position:absolute;text-align:left;border:${_BOX_BORDER};border-radius:${_BOX_RADIUS};box-shadow:0px 8px 16px 0px rgba(0,0,0,0.2);color:var(--primary-text-color);background-color:var(--card-background-color);outline:none`;

// A menu line's highlight, as Home Assistant's lists: a veil of the text's color — the line
// chosen with the keyboard (menuKeyDown), the line under a pointer, lighter
const _LINE_KEYBOARD_TINT = 'color-mix(in srgb, var(--primary-text-color) 12%, transparent)';
const _LINE_HOVER_TINT = 'linear-gradient(color-mix(in srgb, var(--primary-text-color) 7%, transparent), color-mix(in srgb, var(--primary-text-color) 7%, transparent))';
// A menu box's opening: unfolded from its top, faded in (none where the device asks for less
// motion) — clip-path and opacity only, never its place or its size, which the menus measure
const _UNFOLD_MS = 120;
// A menu's title line
const _TITLE_STYLE = `${_LINE_BOX};margin:0.0625em;padding:0.1875em 0.25em;font-weight:600;background-color:var(--secondary-background-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;

// A menu box (id), empty — filled when it opens (fillMenuItems) — and its submenus' boxes
// (`${id}_${key}_sub`, its siblings: the same positioned parent), each a line wide at least;
// attrs: the menu box's own attributes
function menuBoxesHtml(id, keys, minWidth, z, attrs = '')
{
    const box = (bid, width, zi, a = '') => `<div id="${bid}"${a} tabindex="0" style="${MENU_BOX_STYLE};min-width:${width}px;z-index:${MENU_Z + zi}"></div>`;
    return box(id, minWidth, z, attrs) + keys.map(k => box(`${id}_${k}_sub`, 110, z + 1)).join('');
}

// Where Home Assistant's header ends, from the top of the page (CSS): its height, and the room
// above it — the phone's status bar, when the page goes under it (the companion app) — as Home
// Assistant places its views below it (hui-root.ts: --header-height + --safe-area-inset-top)
export const HEADER_BOTTOM = 'calc(var(--header-height, 0px) + var(--safe-area-inset-top, 0px))';

// The curve menu et_N and its submenus — the card's (full: marked so, data-card — what only
// the card's offers: Info, the curves' place) and the info panel's
export function curveMenuHtml(i, full)
{
    return menuBoxesHtml(`et_${i}`, Object.keys(_CURVE_SUBMENUS), _CURVE_MENU_MIN_WIDTH, 2, full ? ' data-card' : '');
}

// The options menu eo_N and its submenus
export function optionsMenuHtml(i)
{
    return menuBoxesHtml(`eo_${i}`, Object.keys(_OPTIONS_SUBMENUS), 150, 1);
}

// The symbol of each magnifier's mode (ZOOM_BOX_MODES) in its glass: the time (↔), the Y axes
// (↕), both (⤢) — and the zoom buttons' beside the range selector: out (−), in (+)
// (the symbol within the glass's hole, clear of its ring — its stroke and outline included —:
// the glass grey, the symbol in the text's color)
// (each arrowhead one line through its tip: a sharp point there — the stroke's joins, mitred)
const _ZOOM_BOX_SYMBOLS = { x: 'M5.24,9.5H13.76M7,7.74L5.24,9.5L7,11.26M12,7.74L13.76,9.5L12,11.26',
                            y: 'M9.5,5.24V13.76M7.74,7L9.5,5.24L11.26,7M7.74,12L9.5,13.76L11.26,12',
                            xy: 'M6.24,12.76L12.76,6.24M10.51,6.24H12.76V8.49M8.49,12.76H6.24V10.51',
                            out: 'M5.24,9.5H13.76', in: 'M5.24,9.5H13.76M9.5,5.24V13.76' };
// A magnifier's colors: its glass grey, its symbol in the text's color — or both in color —,
// outlined in the background's (--hec-mag-bg: the toolbar's, opaque — see _paintMagnifiers)
const _GLASS = 'var(--secondary-text-color)', _SYMBOL = 'var(--primary-text-color)';
const _OUTLINE = 'var(--hec-mag-bg, var(--card-background-color))';
// The symbol's stroke and its outline's (the stroke and a border on each side), each a whole
// number of the screen's pixels: in the 24 units of a magnifier size px wide
function _magnifierStrokes(size)
{
    const dpr = window.devicePixelRatio || 1, units = px => px / dpr * 24 / size;
    // (the stroke about a CSS pixel, as the toolbar's '<' and '>')
    const _line = Math.max(1, Math.round(dpr)), _border = Math.max(1, Math.round(3 / 4 * dpr));
    return { line: units(_line), outline: units(_line + 2 * _border) };
}

// A magnifier (magnifierSvg) shown in another mode or color (none: its own colors), its
// elements kept (a click and the next one on the same element: a double-click)
export function paintMagnifier(svg, mode, color)
{
    const [_glass, _outline, _symbol] = svg.querySelectorAll('path');
    _glass.setAttribute('fill', color ?? _GLASS);
    _symbol.setAttribute('stroke', color ?? _SYMBOL);
    for( const p of [_outline, _symbol] ) p.setAttribute('d', _ZOOM_BOX_SYMBOLS[mode] ?? _ZOOM_BOX_SYMBOLS.xy);
}

// The magnifier of mode (ZOOM_BOX_MODES, or 'out', 'in'), size px wide: its glass and handle
// grey, its mode's symbol over the glass in the text's color — or both in color —, outlined;
// drawn 2 px lower and 1 px to the right in its box (the drawing in the top left of its 24
// units: centred, about)
export function magnifierSvg(mode, color, size = 24)
{
    const _d = _ZOOM_BOX_SYMBOLS[mode] ?? _ZOOM_BOX_SYMBOLS.xy, _w = _magnifierStrokes(size);
    return `<svg data-mag-size="${size}" width="${size}" height="${size}" viewBox="${-24 / size} ${-2 * 24 / size} 24 24" style="vertical-align:middle;">` +
        `<path fill="${color ?? _GLASS}" d="M15.9,14.27L19.22,17.6L17.6,19.22L14.27,15.9ZM9.5,1A8.5,8.5 0 1,1 9.5,18A8.5,8.5 0 1,1 9.5,1ZM9.5,3A6.5,6.5 0 1,0 9.5,16A6.5,6.5 0 1,0 9.5,3Z" />` +
        `<path fill="none" stroke="${_OUTLINE}" stroke-width="${_w.outline}" stroke-linecap="round" d="${_d}" />` +
        `<path fill="none" stroke="${color ?? _SYMBOL}" stroke-width="${_w.line}" stroke-linecap="round" d="${_d}" /></svg>`;
}

// The magnifiers in root (magnifierSvg) given their strokes again, for the screen's density now —
// each a whole number of its pixels (see _magnifierStrokes)
export function repaintMagnifierStrokes(root)
{
    for( const svg of root?.querySelectorAll('svg[data-mag-size]') ?? [] ) {
        const _w = _magnifierStrokes(+svg.dataset.magSize), [, _outline, _symbol] = svg.querySelectorAll('path');
        _outline?.setAttribute('stroke-width', _w.outline);
        _symbol?.setAttribute('stroke-width', _w.line);
    }
}

// changed() called each time the screen's density changes (devicePixelRatio: a zoom, another
// screen, a web view telling its own only once started) — as the browser tells it (a media
// query on it), or seen at a resize of the window → a function stopping it
export function watchDensity(changed)
{
    let _mq, _last = window.devicePixelRatio;
    const _check = () => {
        if( window.devicePixelRatio === _last ) return;
        _last = window.devicePixelRatio;
        _arm();
        changed();
    };
    const _arm = () => {
        _mq?.removeEventListener('change', _check);
        _mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        _mq.addEventListener('change', _check);
    };
    _arm();
    window.addEventListener('resize', _check);
    return () => { _mq.removeEventListener('change', _check); window.removeEventListener('resize', _check); };
}

// Real time's mark (under the toolbar's '>', see card-toolbar.js timeButtonsHtml): three
// quarters of the magnifier's ring — its size at size px, its stroke, its color —, turning
export function realTimeSvg(size = 24)
{
    const r = 7.5, _arc = 0.75 * 2 * Math.PI * r;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block">` +
        `<circle cx="12" cy="12" r="${r}" fill="none" stroke="${_GLASS}" stroke-width="2" stroke-dasharray="${_arc} ${2 * Math.PI * r}" /></svg>`;
}

// The magnifier's menu ez_N: its modes
export function zoomMenuHtml(i)
{
    return menuBoxesHtml(`ez_${i}`, [], 0, 2);
}

// The menu of the ranges, under the range's button (by_N)
export function rangeMenuHtml(i)
{
    return menuBoxesHtml(`ey_${i}`, [], 0, 2);
}

// The menu of a bar graph's intervals (eb_N), under the graph's interval button (bd-<graph id>)
// — beside the curve menu, as the graph menu
export function intervalMenuHtml(i)
{
    return menuBoxesHtml(`eb_${i}`, [], 0, 2);
}

// A menu line with a switch — a choice on or off: its name, then the switch on its right, in
// Home Assistant's shape (a thin track, a larger knob over it), red while off and green while
// on (the theme's colors, as the padlock's) — see setSwitch. Its name in its [data-label]
const SWITCH_LINE_HTML = `<a href="#" role="switch" aria-checked="false" style="${MENU_LINE_STYLE}">` +
    `<span style="display:flex;align-items:center;justify-content:space-between"><span data-label></span>` +
    `<span data-switch style="position:relative;display:inline-block;flex:none;width:2.125em;height:0.875em;margin-left:0.875em">` +
    `<span style="position:absolute;left:0;top:0;width:100%;height:100%;border-radius:0.4375em;opacity:0.45"></span>` +
    `<span style="position:absolute;top:-0.1875em;width:1.25em;height:1.25em;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,0.4)"></span>` +
    `</span></span></a>`;

// A switch line shown on or off
function setSwitch(line, on)
{
    line.setAttribute('aria-checked', on ? 'true' : 'false');
    const [_track, _knob] = line.querySelector('[data-switch]').children;
    const _c = on ? 'var(--success-color, #4caf50)' : 'var(--error-color, #db4437)';
    _track.style.background = _c;
    _knob.style.background = _c;
    _knob.style.left = on ? '1em' : '-0.125em';
}

// How long a menu stays open after a choice that changed what it shows (a type, an
// interpolation, a switch…): long enough to see the new state, then it closes (see
// _closeMenuSoon)
const MENU_CLOSE_DELAY_MS = 500;

// About the size of a browser's color picker opened under its field (Chrome's), to center it
const PICKER_SIZE = { width: 240, height: 320 };

// How long a closed menu remembers the submenu it had open (see _submenuToOpen)
const SUBMENU_MEMORY_MS = 10000;

// The curves of a list by graph ([{ g, curves }]), one by one: [{ g, e }]
const curvesOf = byGraph => byGraph.flatMap(({ g, curves }) => curves.map(e => ({ g, e })));

export class CardMenus
{
    // The parameters this card's menus set (_MENU_FIELDS) — none when it shows none of them
    // (menusReachable)
    menuFields()
    {
        return this.menusReachable() ? Object.values(_MENU_FIELDS).flat() : [];
    }

    // Can a menu acting on curves be opened on this card, as its YAML sets it: the options
    // menu (its toolbar's ▾, with the entity selector), a graph's (a long-press on its handle,
    // shown when there are several graphs), a curve's (a long-press on its legend label, on a
    // row's name — a timeline's, an arrowline's)
    menusReachable()
    {
        if( !this.ui.hideSelector || Object.keys(this.pconfig.graphs).length > 1 ) return true;
        const _statics = this.store.statics();
        return _statics.some(e => {
            const _y = this.yamlEntryOf(e), _type = _y.type || this.baseTypeOf(e.entity);
            if( isRowType(_type) ) return true;
            // (a label shown — legendVisible auto: when its graph holds several curves)
            const _legend = this.resolveOption(e, 'legendVisible');
            return _legend === true || ( _legend === 'auto' && _statics.filter(x => x.groupId === e.groupId && x.graphId === e.graphId).length > 1 );
        });
    }

    // --------------------------------------------------------------------------------------
    // A menu, whichever it is — an entity's curve menu, a graph's, the options menu: its box
    // (prefix), what it shows — lines(): its own lines; sub(path): a submenu's, path the
    // keys of the lines that lead to it (['appearance', 'fill']) —, how it closes (close)
    // and the kind of menu its open submenu is remembered under (kind). Every one is
    // filled, opened, refreshed after a choice, listened to and closed by the same
    // functions below; its submenus open in a cascade (openInCascade), the selector's too
    // --------------------------------------------------------------------------------------

    _menuOf(prefix, spec)
    {
        this._menus ??= {};
        return this._menus[prefix] ??= { prefix, el: () => this.byId(prefix), ...spec };
    }

    // A line opening submenu path of menu m (▸)
    _submenuLine(m, id, label, path, style)
    {
        return { id, label: label + ' ▸', style, path, choose: line => this._openSubmenu(m, path, line) };
    }

    // Menu m as it is now: its lines, the open submenus' (each closed when the line it
    // opened from is gone, the line in bold otherwise), and the boxes one level ahead of
    // them (_fillBox)
    _fillMenu(m)
    {
        const _el = m.el();
        const _open = _el._cascade?.slice(1) ?? [];
        this._fillBox(m, _el, m.lines());
        for( const _box of _open ) {
            const _line = this.byId(_box.id.slice(0, -4));
            if( !_line || _line.parentNode !== _box._parentBox ) { this.closeCascade(_el, _el._cascade.indexOf(_box)); break; }
            this._fillBox(m, _box, m.sub(_box._path));
            _box._line = _box._from = _line;
            this._markOpener(_line, true);
        }
    }

    // Box of menu m filled with items — and the boxes of the submenus its lines open, closed,
    // made the first time (`${their line's id}_sub`) and filled, theirs too, at any depth: a
    // box is fitted to the submenus over it when it opens (_fitMenuToSubmenus), and each of
    // them to its own — a submenu that opens its own is as wide as it needs from the start
    _fillBox(m, box, items)
    {
        this.fillMenuItems(box, items);
        // (a lazy line's submenu filled only when it's opened: one of many — an entity found)
        for( const it of items.filter(it => it.path && !it.lazy) ) {
            const _sub = this.byId(`${it.id}_sub`) ?? this.cascadeBox(box, `${it.id}_sub`);
            if( _sub.style.display === 'none' ) this._fillBox(m, _sub, m.sub(it.path));
        }
    }

    // Submenu path of menu m, opened from line — over the box of its line, level with it
    // (openInCascade); its box the line's id and '_sub'. → whether the line is there, shown
    // (a line of a menu closed meanwhile opens nothing)
    _openSubmenu(m, path, line)
    {
        if( !line?.offsetParent ) return false;
        const _box = this.byId(`${line.id}_sub`) ?? this.cascadeBox(line.parentNode, `${line.id}_sub`);
        this.listenCascadeBox(m.el(), _box);
        _box._path = path;
        _box._parentBox = line.parentNode;
        this._fillBox(m, _box, m.sub(path));
        if( line.parentNode === m.el() ) this._rememberSubmenu(m.kind(), path[0]);
        this.openInCascade(line.parentNode, line, _box);
        return true;
    }

    // Menu m's first submenu key opened (_openSubmenu) → whether the menu has its line
    _openFirstSubmenu(m, key)
    {
        return this._openSubmenu(m, [key], this.byId(`${m.prefix}_${key}`));
    }

    // The boxes of menu i's entity selector shown (its list, its series submenus)
    _menuSelectorBoxes(i)
    {
        const _list = this.byId(`es_${MENU_SELECTOR + i}`);
        return _list ? ( _list._cascade ?? [_list] ) : [];
    }

    // Menu m closed: its submenu remembered, its submenus and itself hidden — its entity
    // selector's lists too
    _closeMenu(m)
    {
        const _el = m.el();
        if( !_el ) return;
        if( this.byId(`es_${MENU_SELECTOR + m.index}`) ) { this.hideSeriesMenu(MENU_SELECTOR + m.index); this.hideSelectorList(MENU_SELECTOR + m.index); }
        this._cancelMenuClose(m.prefix);
        this._menuClosed(m.kind());
        this.closeCascade(_el);
        _el.style.display = 'none';
    }

    // A choice made in menu m, applied: m as it is now (_fillMenu), then closed
    // MENU_CLOSE_DELAY_MS later, the new state seen
    _menuChosen(m)
    {
        if( !m.el() || m.el().style.display === 'none' ) return;
        this._fillMenu(m);
        this._closeMenuSoon(m.prefix, m.close);
    }

    // Menu m opened — whichever it is: its planned close cancelled, its submenus closed, filled
    // as it is now (_fillMenu), opened from `from` (openMenu — y: the point pressed on it, null:
    // from it whole) at the page's x, aligned there (align), kept on it as the page scrolls
    // (followAnchor: closed once out — m.close), given the keyboard. Placed relative to its
    // positioned parent (menuParent: #tb_N) read directly — not m.el().offsetParent, always
    // null while it's still hidden, as it is here (openMenu shows it)
    _openMenuAt(m, x, align, from, y = null)
    {
        const _el = m.el();
        this._cancelMenuClose(m.prefix);
        this.closeCascade(_el);
        this._fillMenu(m);
        this.openMenu(_el, x, align, undefined, from, y);
        this.followAnchor(_el, from, () => m.close());
        _el.focus();
        this._throughOneChoice(_el);
    }

    // Menu m listened to: the arrows, Enter or → on a line (its submenu), Escape (closed);
    // closed once the focus has left it and its submenus open. Its submenus: see listenCascadeBox
    _listenMenu(m)
    {
        const _el = m.el();
        if( !_el ) return;
        _el.addEventListener('keydown', (e) => this.menuKeyDown(e, _el, { onClose: () => m.close() }));
        // (its entity selector's lists — Entity ▸ — are its own too)
        _el._whenLeft = this.whenFocusLeaves(() => [...( _el._cascade ?? [_el] ), ...this._menuSelectorBoxes(m.index)], () => m.close());
        _el.addEventListener('focusout', _el._whenLeft);
        for( const k of m.keys ) {
            const _box = this.byId(`${m.prefix}_${k}_sub`);
            if( _box ) this.listenCascadeBox(_el, _box);
        }
    }

    // --------------------------------------------------------------------------------------
    // The cascade: a menu and the submenus open over it, each opened from a line of the one
    // before — over it, right-aligned on it, level with the line (openSubmenu): narrower,
    // so the start of its lines still shows and another one can be picked, unless opened
    // from its last line. Never a submenu replacing a menu's lines
    // --------------------------------------------------------------------------------------

    // The line whose submenu is open (on), or was: in bold — a line marked, the value in use, stays so —
    // and framed as the submenu's box is, the cascade followed however wide its menus (the frame within
    // the line: its size untouched)
    _markOpener(line, on)
    {
        Object.assign(line.style, { fontWeight: on || line.dataset.marked ? 'bold' : '', outline: on ? _BOX_BORDER : '', outlineOffset: on ? '-1px' : '', borderRadius: on ? _BOX_RADIUS : '' });
    }

    // Submenu box opened over parent — a menu, or a submenu of the same cascade — level with
    // its line: the submenus open after parent closed first; the line in bold while box is
    // open; box given the keyboard
    openInCascade(parent, line, box)
    {
        const _root = parent._root ?? parent;
        _root._cascade ??= [_root];
        this.closeCascade(_root, _root._cascade.indexOf(parent) + 1);
        box._root = _root;
        box._line = line;
        _root._cascade.push(box);
        this._markOpener(line, true);
        this.openSubmenu(box, line);
        // (its width as opened — its own —, the one the cascade's fit starts from)
        box._base = { minWidth: box.style.minWidth, maxWidth: box.style.maxWidth, width: box.style.width };
        if( line.dataset.lazy ) this._refitMenu(_root);
        this.fitCascade(box);
        // (where it stands from its line: kept so, its menu scrolled — see followAnchor)
        box._fromLine = box.getBoundingClientRect().top - line.getBoundingClientRect().top;
        box.focus();
        this._throughOneChoice(box);
    }

    // Menu box el just opened by Enter — see menuKeyDown —, a menu or a submenu: its one line,
    // when it opens a submenu (data-opens), opened at once, the chain going on through what it
    // opens (within that click); several lines, or one that acts: the chain stops there — set by
    // the user: an action is never taken unseen, only by an Enter (a click) on it. Once a line
    // opened, the chain is over: a box opened after it — a submenu its menu opens again, as
    // remembered — opens nothing
    _throughOneChoice(el)
    {
        const _line = this._throughOne ? this._onlyLine(el) : null;
        if( !_line?.dataset.opens ) return;
        try { _line.click(); } finally { this._throughOne = false; }
    }

    // The cascade box belongs to fitted, the boxes opened one over the other (the menu, its
    // submenus, the entity selector's list of an Entity ▸ and its own submenus), all
    // right-aligned: the menu stays as it is; each box opened after it takes its own width,
    // one after the other — the room the last one lacks taken from the boxes over it, the
    // farthest one first (the menu's lines shown beside the box over it reduced to their
    // first three characters, _menuStrip), then the next one, and so on down; only once all of
    // them show no more than that, the last one's lines cut ('…', an entity's name shortened).
    // Room to spare — the menu wider than what every box needs (each box over another, its
    // lines' text, all of them, those out of view too; the last one, its own width) —: shared
    // equally between the boxes. Their widths never rounded down: a line cut by a part of a px.
    // (A box holding a field — Add ▸, Entity ▸ — and the list under it are one menu: the list
    // opens as wide as its field's box, its own submenus a cascade within it)
    fitCascade(box)
    {
        const _root = box?._root ?? box;
        if( !_root ) return;
        const _chain = [...( _root._cascade ?? [_root] )];
        // (each back to its width as opened)
        for( const b of _chain.slice(1) ) if( b._base ) Object.assign(b.style, b._base);
        if( _chain.length < 2 ) return;
        const R = _chain[0].getBoundingClientRect().right;
        const _natural = _chain.map(b => this._boxNaturalWidth(b));
        const _strip = _chain.map(b => this._menuStrip(b));
        const L = [_chain[0].getBoundingClientRect().left], n = _chain.length;
        const _readable = _chain.slice(0, -1).map(b => this._readableWidth(b));
        const _free = R - L[0] - _readable.reduce((a, b) => a + b, 0) - _natural[n - 1];
        // (room to spare: each box its share — what it shows beside the next one, its lines'
        // text and its share; the last one, its own width and its share)
        if( _free >= 0 ) for( let k = 1; k < n; k++ ) L[k] = L[k - 1] + _readable[k - 1] + _free / n;
        else for( let k = 1; k < n; k++ ) {
            // (what each box over it shows of its lines: up to the next box; the one under
            // it, its lines' text)
            const _shown = L.map((x, j) => j < k - 1 ? L[j + 1] - x : _readable[j]);
            let _lack = _natural[k] - ( R - L[k - 1] - _shown[k - 1] );
            if( _lack <= 0 ) { L[k] = R - _natural[k]; continue; }
            const _cut = _shown.map((v, j) => { const t = Math.max(0, Math.min(_lack, v - _strip[j])); _lack -= t; return t; });
            for( let j = 1; j <= k; j++ ) L[j] = L[j - 1] + _shown[j - 1] - _cut[j - 1];
        }
        for( let k = 1; k < _chain.length; k++ ) {
            const b = _chain[k], w = Math.max(0, R - L[k]) + 'px';
            b.style.boxSizing = 'border-box';
            Object.assign(b.style, { minWidth: w, maxWidth: w });
            // (its right edge back on the menu's: opened at its own width, it may have been
            // moved to stay within the screen — clampToViewport)
            const _dx = R - b.getBoundingClientRect().right;
            if( Math.abs(_dx) > 0.5 ) b.style.left = ( parseFloat(b.style.left) || 0 ) + _dx + 'px';
        }
    }

    // Selector idx's field's text where its list's lines' text starts: its left padding from
    // its border's end to there — the list's left edge (a toolbar's: the field's; a menu's: its
    // field's box's, see openSelectorList), its border, its lines' padding
    alignFieldText(idx)
    {
        const input = this.byId(`b7_${idx}`), list = this.byId(`es_${idx}`);
        if( !input?.isConnected || !list ) return;
        const _left = ( idx >= MENU_SELECTOR ? input.closest('[id$="_sub"]') : input ).getBoundingClientRect().left;
        const _textAt = _left + ( parseFloat(getComputedStyle(list).borderLeftWidth) || 0 ) + LINE_PAD_EM * emOf(list);
        input.style.paddingLeft = Math.max(0, _textAt - input.getBoundingClientRect().left - ( parseFloat(getComputedStyle(input).borderLeftWidth) || 0 )) + 'px';
    }

    // The key of a text's width measured in element el: its font (_FONT_PROPS) and the fonts
    // loaded
    fontKey(el)
    {
        const cs = getComputedStyle(el);
        return _fontsLoaded + '|' + _FONT_PROPS.map(k => cs[k]).join('|');
    }

    // A box's lines' text, its widest — what it shows of them beside a box over it
    _readableWidth(box)
    {
        return this._measuredOnce(box, '_readable', () => Math.max(0, maxOf(this._stripLines(box).map(a => this._lineTextWidth(a)))));
    }

    // fn() — a measure of box's lines — worked out once for what box shows (its lines, their
    // text, those hidden — a filter —: a key read without a layout), kept on it under key: a
    // long list measured line by line at each opening of a box over it, or each closing
    _measuredOnce(box, key, fn)
    {
        const _hidden = [...box.children].map(a => a.style.display === 'none' ? 1 : 0).join('');
        const _what = this.fontKey(box) + '\n' + _hidden + '\n' + box.textContent;
        if( box[key]?.what !== _what ) box[key] = { what: _what, value: fn() };
        return box[key].value;
    }

    // Menu menuEl, opened from anchorEl, kept on it while it's open — watched each frame
    // (a scroll anywhere, the page's, a dialog's, a menu's, in any shadow tree, is seen):
    // - it follows anchorEl, its submenus with it, as their own parent doesn't (a sticky
    //   toolbar); each submenu follows its line (its menu scrolled);
    // - what goes past its display zone is masked — the page's (_zoneOf) for menuEl; for a
    //   submenu, its menu's top above, the page's bottom below (it may go below its menu);
    // - it closes once its own first line is wholly out of that zone — the page's for
    //   menuEl (close: how), its menu's box for a submenu: a line of margin, so that a
    //   submenu opened from its menu's first or last line isn't closed by the least scroll
    followAnchor(menuEl, anchorEl, close)
    {
        cancelAnimationFrame(menuEl._followRaf);
        if( !anchorEl ) return;
        const _parent = menuEl.parentNode;
        // (its zone: its cascade's — the one openMenu placed it in, _fitMenuHeight)
        const _zone = this._zoneOf(menuEl._zoneEl ?? anchorEl);
        // (where they were when the menu was last placed or shifted — _placeMenu's too)
        menuEl._followed = () => { menuEl._last = { a: anchorEl.getBoundingClientRect(), p: _parent.getBoundingClientRect() }; };
        menuEl._followed();
        const _watch = () => {
            if( menuEl.style.display === 'none' || !anchorEl.isConnected ) return;
            const _a = anchorEl.getBoundingClientRect(), _p = _parent.getBoundingClientRect();
            const _dx = ( _a.left - menuEl._last.a.left ) - ( _p.left - menuEl._last.p.left ), _dy = ( _a.top - menuEl._last.a.top ) - ( _p.top - menuEl._last.p.top );
            menuEl._last = { a: _a, p: _p };
            const _boxes = menuEl._cascade ?? [menuEl];
            if( _dx || _dy ) for( const _box of _boxes ) this._shiftBox(_box, _dx, _dy);
            // (a submenu where it stands from its line, its menu scrolled)
            for( const _box of _boxes.slice(1) ) {
                const _off = _box.getBoundingClientRect().top - _box._line.getBoundingClientRect().top - _box._fromLine;
                if( Math.abs(_off) > 0.5 ) this._shiftBox(_box, 0, -_off);
            }
            const _page = _zone();
            for( let k = 0; k < _boxes.length; k++ ) {
                if( !this._firstLineOut(_boxes[k], k ? _boxes[k - 1].getBoundingClientRect() : _page) ) continue;
                if( !k ) return close();
                this.closeCascade(menuEl, k);
                break;
            }
            const _open = menuEl._cascade ?? [menuEl];
            _open.forEach((_box, k) => {
                const _r = _box.getBoundingClientRect();
                const _top = k ? Math.max(_page.top, _open[k - 1].getBoundingClientRect().top) : _page.top;
                const _cutTop = Math.max(0, _top - _r.top), _cutBottom = Math.max(0, _r.bottom - _page.bottom);
                _box.style.clipPath = _cutTop || _cutBottom ? `inset(${_cutTop}px 0 ${_cutBottom}px 0)` : '';
                _box._maskBelow = Chart.hecUi.shownRect().bottom - _page.bottom;
            });
            this._placeBands(_open);
            menuEl._followRaf = requestAnimationFrame(_watch);
        };
        menuEl._followRaf = requestAnimationFrame(_watch);
    }

    // Is box's first line — at its top, as high as its first line shown — wholly out of zone?
    _firstLineOut(box, zone)
    {
        const _top = box.getBoundingClientRect().top;
        const _bottom = _top + ( [...box.children].find(c => c.offsetHeight > 0)?.offsetHeight ?? 0 );
        return _bottom <= zone.top || _top >= zone.bottom;
    }

    // A function giving the page's display zone around anchorEl now (its top and bottom): the
    // screen, within every box scrolling anchorEl (a dialog, a panel, in any shadow tree — a
    // menu's box aside),
    // less what covers it — Home Assistant's header (HEADER_BOTTOM) and the card's sticky
    // toolbars (data-sticky) that don't hold anchorEl
    _zoneOf(anchorEl)
    {
        const _clips = [], _sticky = [...this._this.querySelectorAll('[data-sticky]')].filter(s => !s.contains(anchorEl));
        for( let el = anchorEl.parentNode; el && el !== document; el = el.parentNode ?? el.host ) {
            if( el.nodeType !== 1 ) { el = el.host ?? null; if( !el ) break; }
            // (a menu's box scrolls its own lines: never a zone of the page — data-card-menu, _containScroll)
            if( el.dataset?.cardMenu === undefined && /(auto|scroll)/.test(getComputedStyle(el).overflowY) ) _clips.push(el);
        }
        // (the header's bottom as the page has it there, in px: a box that high measured)
        const _probe = document.createElement('div');
        _probe.style.cssText = `position:absolute;visibility:hidden;width:0;height:${HEADER_BOTTOM}`;
        anchorEl.parentNode.appendChild(_probe);
        const _header = _probe.offsetHeight;
        _probe.remove();
        return () => {
            const z = { top: _header, bottom: Chart.hecUi.shownRect().bottom };
            for( const el of _clips ) {
                const r = el.getBoundingClientRect();
                z.top = Math.max(z.top, r.top);
                z.bottom = Math.min(z.bottom, r.bottom);
            }
            for( const el of _sticky ) {
                const r = el.getBoundingClientRect();
                if( el.dataset.sticky === 'top' ) z.top = Math.max(z.top, r.bottom);
                else z.bottom = Math.min(z.bottom, r.top);
            }
            return z;
        };
    }

    // A menu box moved by (dx, dy) px — placed by its top, or by its bottom (a menu opened above)
    _shiftBox(box, dx, dy)
    {
        if( dx ) box.style.left = ( ( parseFloat(box.style.left) || 0 ) + dx ) + 'px';
        if( !dy ) return;
        if( box.style.bottom !== '' && box.style.top === '' ) box.style.bottom = ( ( parseFloat(box.style.bottom) || 0 ) - dy ) + 'px';
        else box.style.top = ( ( parseFloat(box.style.top) || 0 ) + dy ) + 'px';
    }

    // The submenus of root's cascade from depth on closed (1: all of them), the lines they
    // were opened from no longer in bold
    closeCascade(root, depth = 1)
    {
        const _closed = ( root._cascade ?? [] ).splice(Math.max(depth, 1));
        // (the focus in a box closed — a submenu out of its menu's box, its menu scrolled —: to
        // the last box left, never lost: the focus leaving the cascade closes it all, whenFocusLeaves)
        const _focused = _closed.some(b => b.contains(b.getRootNode().activeElement));
        for( const _box of _closed ) {
            _box.style.display = 'none';
            if( _box._band ) _box._band.style.display = 'none';
            if( _box._line ) this._markOpener(_box._line, false);
        }
        if( _focused ) ( root._cascade?.[root._cascade.length - 1] ?? root ).focus({ preventScroll: true });
        // (a lazy line's submenu closed: the menu back to its width without it, _refitMenu)
        if( _closed.some(b => b._line?.dataset.lazy) ) this._refitMenu(root);
        // (the boxes left back to the width they take without them)
        if( _closed.length ) this.fitCascade(root);
    }

    // Box's title shown as a band over the first submenu of its cascade — set by the user: a
    // display submenu's (the series added), its width that submenu's, never added at the
    // cascade's end —, in a menu title's look, framed (frame: its border); closed with box
    // (closeCascade), kept on its submenu (_placeBands)
    _showBand(box, title, frame)
    {
        const _root = box._root ?? box, _first = _root._cascade?.[1] ?? box;
        const _band = this.byId(`${_first.id}_band`) ?? _first.parentNode.appendChild(this.menuTitle('', `${_first.id}_band`));
        _band.textContent = title;
        // (a section title's look and height — set by the user: it fits where a title stands, over
        // a section's first line —, its frame inside it)
        _band.style.cssText = `${_TITLE_STYLE};position:absolute;margin:0;${frame};z-index:${_first.style.zIndex}`;
        box._band = _band;
        this._placeBands(_root._cascade ?? [box]);
    }

    // The bands of boxes (_showBand) on the first submenu of their cascade: its edges theirs, just
    // over it
    _placeBands(boxes)
    {
        const _first = boxes[1] ?? boxes[0];
        for( const b of boxes ) {
            if( !b._band || b.style.display === 'none' ) continue;
            // (its edges on the submenu's: no width of its own)
            const _r = _first.getBoundingClientRect(), _p = this._placedIn(b._band);
            Object.assign(b._band.style, { display: 'block', left: ( _r.left - _p.left ) + 'px', right: ( _p.right - _r.right ) + 'px' });
            b._band.style.top = ( _r.top - _p.top - b._band.offsetHeight ) + 'px';
        }
    }

    // Menu root's width worked out again (_fitMenuToSubmenus), a lazy line's submenu opened or
    // closed — set by the user: widened to its ideal while it's in use, within the room there
    // is, then back —, kept within the screen
    _refitMenu(root)
    {
        if( !root?.isConnected || root.style.display === 'none' ) return;
        this._fitMenuToSubmenus(root);
        this._placeMenu(root);
    }

    // Submenu box closed — the ones over it too —, the keyboard back to the box before (or to
    // what that one gives it: _focusTarget)
    _backInCascade(box)
    {
        const _root = box._root ?? box;
        const _stack = _root._cascade ?? [];
        const _before = _stack[_stack.indexOf(box) - 1] ?? _root;
        this.closeCascade(_root, _stack.indexOf(box));
        ( _before._focusTarget ?? _before ).focus();
    }

    // A submenu box made beside box after (the same positioned parent, over it), as it is
    // (its style; id: the card's name for it), empty
    cascadeBox(after, id)
    {
        const _t = document.createElement('template');
        _t.innerHTML = `<div id="${id}" tabindex="0"></div>`;
        const _box = _t.content.firstChild;
        _box.style.cssText = after.style.cssText;
        // (its look as after's, never its widths — after's fitted to its own lines: its own
        // taken from what it shows, see openInCascade)
        Object.assign(_box.style, { display: 'none', width: '', minWidth: '110px', maxWidth: '', zIndex: ( +after.style.zIndex || MENU_Z ) + 1 });
        after.parentNode.appendChild(_box);
        return _box;
    }

    // A submenu box of root's cascade listened to, once: its lines' keys — an input keeps
    // its own, Escape aside —, ← or Escape closing it (_backInCascade); root's focus check
    // when the focus leaves it
    listenCascadeBox(root, box)
    {
        if( box._listened ) return;
        box._listened = true;
        box.addEventListener('keydown', (e) => {
            const _inInput = e.target.tagName === 'INPUT';
            if( e.key === 'Escape' || ( e.key === 'ArrowLeft' && !_inInput ) ) {
                e.preventDefault();
                e.stopPropagation();
                this._backInCascade(box);
                return;
            }
            // (a line highlighted: what the box shows of it, if anything — box._onHighlight)
            if( !_inInput ) this.menuKeyDown(e, box, { onHighlight: el => box._onHighlight?.(el) });
        });
        box.addEventListener('focusout', e => root._whenLeft?.(e));
    }

    // A function to call when the focus moves: close() runs once it has left every one of
    // boxes() — checked a moment later, once it has landed (moving between a menu and its
    // submenus keeps it open). The focused element is read from the boxes' own tree: inside
    // Home Assistant's shadow roots, document.activeElement is only their host. Every box
    // focusable (tabindex): a click in it gives it the focus — Safari never gives it to the
    // line clicked (a link), only to the nearest focusable box around it
    // The same close() runs too once a pointer is put down out of them all, whatever the
    // focus (_closeWhenPointedOut): back in the app, the focus a menu had may not be given back
    // — a click elsewhere then took nothing from it, and nothing closed it. The focus taken by the
    // browser with the long press that opened the menu (Chart.hecUi.ofActedPress) isn't leaving it
    whenFocusLeaves(boxes, close)
    {
        this._closeWhenPointedOut(boxes, close);
        return e => {
            if( e && Chart.hecUi.ofActedPress(e) ) return;
            setTimeout(() => {
                const _boxes = boxes().filter(b => b);
                const _a = _boxes[0]?.getRootNode()?.activeElement;
                const _in = el => el.contains(document.activeElement) || ( _a && el.contains(_a) );
                if( !_boxes.some(_in) ) close();
            }, 150);
        };
    }

    // Every menu open (its boxes(): the first, the menu itself) closed — close() — once a
    // pointer is put down out of its boxes, checked as the focus leaving them is (a moment
    // later; the menu opened again meanwhile — its button clicked —: left open). One listener
    // for the card, every menu registered once (by its first box)
    _closeWhenPointedOut(boxes, close)
    {
        const _menu = boxes().find(b => b);
        if( !_menu ) return;
        this._pointedOut ??= new Map();
        this._pointedOut.set(_menu, { boxes, close });
        if( this._pointedOutListener ) return;
        this._pointedOutListener = e => {
            const _path = e.composedPath(), _at = performance.now();
            for( const [menu, { boxes, close }] of this._pointedOut ) {
                if( !menu.isConnected ) { this._pointedOut.delete(menu); continue; }
                if( menu.style.display === 'none' || boxes().some(b => b && _path.includes(b)) ) continue;
                setTimeout(() => { if( menu.style.display !== 'none' && !( menu._openedAt > _at ) ) close(); }, 150);
            }
        };
        document.addEventListener('pointerdown', this._pointedOutListener, true);
    }

    // The card let go: no menu of it closed any more by a pointer put down (_closeWhenPointedOut)
    stopClosingPointedOut()
    {
        if( this._pointedOutListener ) document.removeEventListener('pointerdown', this._pointedOutListener, true);
        this._pointedOutListener = null;
        this._pointedOut?.clear();
    }

    // A menu closed MENU_CLOSE_DELAY_MS from now (key: which one; close: how) — after a choice
    // made in it, for its new state to be seen. Another choice meanwhile starts the delay
    // again; the menu closed any other way, or opened again, first cancels it
    _closeMenuSoon(key, close)
    {
        this._menuCloseTimers ??= {};
        clearTimeout(this._menuCloseTimers[key]);
        this._menuCloseTimers[key] = setTimeout(() => { delete this._menuCloseTimers[key]; close(); }, MENU_CLOSE_DELAY_MS);
    }

    _cancelMenuClose(key)
    {
        if( !this._menuCloseTimers?.[key] ) return;
        clearTimeout(this._menuCloseTimers[key]);
        delete this._menuCloseTimers[key];
    }

    // A choice clicked in a menu, line its line: shown at once — its switch moved, or the
    // line in bold among its box's —, then made (choose) once that's on screen. Every choice
    // shows the same way, whatever it costs: one that takes a while (a graph built again)
    // never holds back what the menu shows
    _choiceMade(line, choose)
    {
        if( line.getAttribute('role') === 'switch' ) setSwitch(line, line.getAttribute('aria-checked') !== 'true');
        else for( const _a of line.parentNode.querySelectorAll('a') ) _a.style.fontWeight = _a === line ? 'bold' : '';
        requestAnimationFrame(() => setTimeout(choose));
    }

    // A menu's title line (label; id: the card's own name for it): a line of its own, not
    // picked — every menu's (fillMenuItems: a title); its dataset.title set
    menuTitle(label, id)
    {
        const _tpl = document.createElement('template');
        _tpl.innerHTML = `<div${id ? ` id="${id}"` : ''}></div>`;
        const _t = _tpl.content.firstChild;
        _t.style.cssText = _TITLE_STYLE;
        _t.dataset.title = '';
        _t.textContent = label;
        return _t;
    }

    // A menu's lines written in menuEl — { id, label, lead, style, title, marked, markedItalic,
    // strong, disabled, on, final, input, opens, choose(line) } (opens, or a path: a line opening a
    // submenu — data-opens): a title (a line of its own, not picked); an input (a number entered
    // there: its GESTURE_SETTINGS bounds, value, labelId, change(value) → the value kept); a
    // line — the marked one in bold (in italic: markedItalic) and pre-selected (Enter takes
    // it, the first arrow highlights it), a strong one in bold, a disabled one greyed (nothing
    // to do there: a click does nothing), one with on (true or false) a switch line showing it, a final one (a
    // choice, not a way to something else) shown chosen at once (_choiceMade). The focus on
    // one of its lines — the one just clicked — is kept in the box: a line taken away with
    // the focus on it would leave it nowhere, and the menu, seeing the focus gone, would
    // close. → the lines
    fillMenuItems(menuEl, items)
    {
        const _focused = menuEl.contains(menuEl.getRootNode().activeElement);
        menuEl.innerHTML = '';
        const _lines = items.map(it => {
            // (its id — the card's own name for it — and an input's name's)
            const _id = it.id ? ` id="${it.id}"` : '';
            const _t = document.createElement('template');
            _t.innerHTML = it.title ? ''
                : it.input ? `<label${it.lineId ? ` id="${it.lineId}"` : ''} style="display:flex;align-items:center;justify-content:space-between;gap:0.5em;${_LINE_BOX};white-space:nowrap"><span${it.labelId ? ` id="${it.labelId}"` : ''} style="overflow:hidden;text-overflow:ellipsis;min-width:0"></span>` +
                             `<input${_id} type="${it.input.text ? 'text' : 'number'}" style="${it.input.text ? 'flex:1 1 10em;width:10em' : 'flex:0 1 auto;width:5em'};min-width:3em;font-size:0.83em;line-height:normal;color:inherit;background:transparent;border:1px solid #888"></label>`
                : it.on !== undefined ? SWITCH_LINE_HTML.replace('<a ', `<a${_id} `)
                : `<a${_id} href="#" style="${MENU_LINE_STYLE}"></a>`;
            const _line = it.title ? this.menuTitle(it.label, it.id) : _t.content.firstChild;
            if( it.title ) {
                _line.style.cssText += it.style ?? '';
            } else if( it.input ) {
                const [_name, _in] = _line.children;
                _name.textContent = it.label;
                // (a field without a name — the entity selector's —: the field alone, its line's
                // width — its text placed as its list's lines', see openSelectorList)
                if( !it.label ) { _name.remove(); _line.style.paddingLeft = _line.style.paddingRight = '0'; }
                Object.assign(_in, { min: it.input.min, max: it.input.max, step: it.input.step, value: it.value ?? '' });
                if( it.input.placeholder ) _in.placeholder = it.input.placeholder;
                // (a text searched: each change at once — live —; a value: once entered)
                if( it.change ) _in.addEventListener(it.input.live ? 'input' : 'change', () => { const v = it.change(_in.value); if( !it.input.live ) _in.value = v; });
                // (a field another part of the card listens to: the entity selector's)
                if( it.bind ) it.bind(_in);
            } else {
                // (a line shown by a symbol — an icon of the card's own: its markup)
                if( it.icon ) _line.innerHTML = it.icon;
                else ( _line.querySelector('[data-label]') ?? _line ).textContent = it.label;
                // (a symbol before its name: lead's markup)
                if( it.lead ) _line.insertAdjacentHTML('afterbegin', it.lead);
                // (a line opening a submenu — Enter goes on through it, → opens it: menuKeyDown); one
                // filled only when opened — counted in its menu's width while open, _cascadeNode)
                if( it.path || it.opens ) _line.dataset.opens = '1';
                if( it.lazy ) _line.dataset.lazy = '1';
                if( it.icon ) _line.title = it.label;
                if( it.on !== undefined ) setSwitch(_line, it.on);
                if( it.style ) _line.style.cssText += it.style;
                if( it.marked ) { _line.style[it.markedItalic ? 'fontStyle' : 'fontWeight'] = it.markedItalic ? 'italic' : 'bold'; _line.dataset.selected = '1'; if( !it.markedItalic ) _line.dataset.marked = '1'; }
                if( it.strong ) { _line.style.fontWeight = 'bold'; _line.dataset.marked = '1'; }
                if( it.disabled ) { _line.style.color = 'color-mix(in srgb, currentColor 45%, transparent)'; _line.setAttribute('aria-disabled', 'true'); }
                // (a long press — or a right click — on the line: longPress, its click then nothing)
                if( it.longPress ) Chart.hecUi.longPress(_line, () => it.longPress(_line));
                _line.addEventListener('click', (e) => {
                    e.preventDefault();
                    if( it.disabled ) return;
                    // (a click on a line closes the submenus its menu's other lines opened —
                    // a line with a submenu then opens its own)
                    const _box = _line.parentNode, _root = _box?._root ?? _box;
                    if( _root?._cascade ) this.closeCascade(_root, _root._cascade.indexOf(_box) + 1);
                    // (a switch acts by a click on the switch itself — or the keyboard: a click
                    // with no pointer, detail 0 —, never by one on its line's name)
                    if( it.on !== undefined && e.detail !== 0 && !e.target.closest?.('[data-switch]') ) return;
                    if( it.final ) this._choiceMade(_line, () => it.choose(_line)); else it.choose(_line);
                }, true);
            }
            menuEl.appendChild(_line);
            return _line;
        });
        if( _focused ) menuEl.focus();
        return _lines;
    }

    // --------------------------------------------------------------------------------------
    // The curve menu: Display ▸, Appearance ▸, Interpolation ▸, Behavior ▸, Info, Tests ▸ —
    // for a graph, the same sections over all its curves, Behavior ▸ holding its Y axis
    // lock, merge back, cut and delete
    // --------------------------------------------------------------------------------------

    _curveMenu(i)
    {
        return this._menuOf(`et_${i}`, {
            index: i,
            keys: Object.keys(_CURVE_SUBMENUS),
            kind: () => this._curveMenuKind(i),
            lines: () => this._typeLines(i),
            sub: path => this._typeSubmenuLines(i, path),
            close: () => this.hideEntityCurveMenu(i),
        });
    }

    // The graph the curve menu acts on: the one it was opened on — else, rebuilt since by a
    // choice made in it (a type, a look), the one showing its curve now; null: none shows it
    _menuGraph(input_idx)
    {
        const _menu = this.byId(`et_${input_idx}`);
        if( !_menu?._menuKey ) return null;
        const _holds = g => g.entities.some(e => keyOf(e) === _menu._menuKey);
        const g = this.graphs.find(g => g.id === _menu._menuGraphId && _holds(g)) ?? this.graphs.find(_holds) ?? null;
        if( g ) _menu._menuGraphId = g.id;
        return g;
    }

    // The entities the curve menu acts on — the graph's (a graph's menu), or the one entity —
    // and their graph
    _menuTargets(input_idx)
    {
        const _menu = this.byId(`et_${input_idx}`);
        const g = this._menuGraph(input_idx);
        if( !g ) return { g: null, entities: [] };
        return { g, entities: _menu._menuForGraph ? g.entities : g.entities.filter(e => keyOf(e) === _menu._menuKey) };
    }

    // What menu m acts on: its kind — an entity's curve menu ('entity'), a graph's ('graph'), the options menu ('card') — and each graph with the
    // entities of it it acts on (the card's: every graph, all their entities), as they are now
    _scopeOf(m)
    {
        if( m.prefix.startsWith('eo_') ) return { kind: 'card', pairs: this.graphs.map(g => ({ g, curves: g.entities })) };
        const { g, entities } = this._menuTargets(m.index);
        return { kind: this._curveMenuKind(m.index), pairs: g ? [{ g, curves: entities }] : [] };
    }

    // Is entity e of graph g shown as the curve menu's entry def? (its own type — a bar
    // graph can also hold line entities)
    _isShownAs(e, g, def)
    {
        return ( e.type ?? g.type ) === def.type && ( def.lineMode === null || this.lineModeOf(e) === def.lineMode );
    }

    // The curve menu for an entity shown in graph — from a long-press on its label ('label',
    // at clientX, clientY), from the info panel's Type ('panel', under it, align). Opens with
    // its representation submenu. (An entity being added: an Add menu's display submenu —
    // openAddDisplay)
    showEntityCurveMenu(input_idx, entity_id, graph, { from, clientX = null, clientY = null, align = 'left' })
    {
        if( !this.byId(`et_${input_idx}`) ) return;
        // Where it opens: at the point pressed on the label, else from the field it belongs to (align)
        const _input = this.ui.inputField[input_idx];
        const _r = from === 'label' ? null : _input?.getBoundingClientRect();
        const _x = _r ? ( align === 'center' ? _r.left + _r.width / 2 : align === 'right' ? _r.right : _r.left + 30 ) : clientX;
        this._openCurveMenu(input_idx, {
            entityId: entity_id, graphId: graph ? graph.id : null,
            key: graph ? keyOf(graph.entities.find(e => e.entity === entity_id) ?? entity_id) : null,
            forGraph: false, from, anchor: { clientX, clientY },
        }, _x, align, from === 'label' ? graph?.canvas?.parentNode : _input, from === 'label' ? clientY : null, 'rep');
    }

    // The same menu for a graph — from a long-press (or a right click) on its lock+handle
    // zone at (clientX, clientY): what all its entities are shown as (the types that fit
    // every one of them, the one they share marked), how its curves look, how all its
    // interpolated curves are interpolated, how they behave (their tooltip, the graph's Y
    // axis lock, merge back, cut, delete). Opens with its representation submenu.
    showGraphMenu(input_idx, graph, clientX, clientY)
    {
        // (the info panel's menu has no graph menu: its one graph is its entity's)
        if( !this.byId(`et_${input_idx}`) || !this._cardsCurveMenu(`et_${input_idx}`) ) return;
        this._openCurveMenu(input_idx, {
            entityId: null, graphId: graph.id, key: keyOf(graph.entities[0]),
            forGraph: true, from: 'graph', anchor: { clientX, clientY },
        }, clientX, 'left', graph.canvas?.parentNode, clientY,
           graph.entities.every(e => this.isNumericEntity(e.entity)) ? 'rep' : 'behavior');
    }

    // Curve menu input_idx opened for ctx (what its choices act on), from `from` (y: the point
    // pressed on it — _openMenuAt) at the page's x, its submenu `sub` opened if remembered
    _openCurveMenu(input_idx, ctx, x, align, from, y, sub)
    {
        const _menu = this.byId(`et_${input_idx}`);
        _menu._menuEntityId = ctx.entityId;
        _menu._menuGraphId  = ctx.graphId;
        _menu._menuKey      = ctx.key;
        _menu._menuForGraph = ctx.forGraph;
        _menu._menuFrom     = ctx.from;
        _menu._menuAnchor   = ctx.anchor;
        this._openMenuAt(this._curveMenu(input_idx), x, align, from, y);
        this._openRememberedSubmenu(input_idx, sub);
    }

    // Is the curve menu id the card's — not the info panel's (curveMenuHtml full: data-card)?
    _cardsCurveMenu(id)
    {
        return !!this.byId(id)?.hasAttribute('data-card');
    }

    // The curve menu's lines, as its entity — or its graph — is now: its title, then each
    // section that applies (▸), Info (the card's menu, from a long-press on a label), a graph's
    // exports
    _typeLines(i)
    {
        const m = this._curveMenu(i);
        const _menu = m.el();
        const { g, entities } = this._menuTargets(i);
        const _e = entities[0];
        const _label = _menu._menuFrom === 'label' && !!_e;
        const _full = this._cardsCurveMenu(`et_${i}`);
        // (a graph's, in the card: Add ▸ first — an entity added to that graph)
        const _add = _full && _menu._menuForGraph && g ? [{ ...this._submenuLine(m, `et_${i}_add`, i18n('ui.label.add'), ['add']), lazy: true }] : [];
        const _lines = [this._typeTitle(i), ..._add, ...this._sectionLines(m)];
        // (Info: its entity's dialog — Info ▸, the entities the curve stands for: infoTargets)
        if( _full && _label )
            _lines.push(this.infoTargets(_e.entity) ? this._submenuLine(m, `et_${i}_info`, i18n('ui.menu.entity_info'), ['info'])
                : { id: `et_${i}_info`, label: i18n('ui.menu.entity_info'), choose: () => { this.hideEntityCurveMenu(i); this.openEntityInfo(_e, g); } });
        // (its exports: its curve's, its graph's — as the options menu's, every curve's)
        if( entities.length ) _lines.push(this._submenuLine(m, `et_${i}_export`, i18n(_CURVE_SUBMENUS.export), ['export']));
        // (a graph's, in the card: Reset ▸ last — its group's)
        if( _full && _menu._menuForGraph && g ) _lines.push(this._submenuLine(m, `et_${i}_reset`, i18n(_CURVE_SUBMENUS.reset), ['reset']));
        return _lines;
    }

    // The curve menu's title: the entity, or the graph's name, its line under it
    _typeTitle(i)
    {
        const _menu = this.byId(`et_${i}`);
        const { g } = this._menuTargets(i);
        return { title: true, id: `et_${i}_title`, style: 'border-bottom:1px solid #444',
                 label: _menu._menuForGraph ? ( g ? this._graphMenuTitle(g) : '' ) : _menu._menuEntityId };
    }

    // A type submenu's lines (path: see _menuOf): a section's, Info's (infoTargets), or the graph's exports
    _typeSubmenuLines(i, path)
    {
        if( path[0] === 'add' ) return this._graphAddItems(this._curveMenu(i));
        if( path[0] === 'info' ) {
            // (each entity's dialog — the curve's own marked, shown as it looks here; another, its
            // own look: it isn't this curve)
            const { g, entities } = this._menuTargets(i), _e = entities[0];
            return ( this.infoTargets(_e?.entity) ?? [] ).map(x => ({ id: `et_${i}_info_${x.key}`, label: i18n(`ui.menu.entity_info_${x.key}`), marked: x.current,
                choose: () => { this.hideEntityCurveMenu(i); this.openEntityInfo(x.current ? _e : { entity: x.entity }, x.current ? g : null); } }));
        }
        if( path[0] === 'reset' ) return this._resetLines(this._curveMenu(i), path[1] ?? null, this._menuTargets(i).g?.groupId, () => this.hideEntityCurveMenu(i));
        if( path[0] === 'export' ) {
            const { g, entities } = this._menuTargets(i);
            const _scope = this.byId(`et_${i}`)._menuForGraph ? { kind: 'graph', g } : { kind: 'curve', g, e: entities[0] };
            return this._exportLines(this._curveMenu(i), path[1] ?? null, entities.map(e => e.entity), _scope);
        }
        return this._sectionItems(this._curveMenu(i), path);
    }

    // --------------------------------------------------------------------------------------
    // The sections (_SECTIONS), whichever menu shows them — for the curves it acts on
    // (_scopeOf): one entity, a graph's, the card's
    // --------------------------------------------------------------------------------------

    // The lines of menu m opening the sections that apply to what it acts on: what they're
    // shown as — an entity's, a graph's or the card's all numeric —, how they look — curves —,
    // how they're interpolated — interpolated curves —, how they behave — an entity shown
    // (from its label, or the info panel), a graph, the card
    _sectionLines(m)
    {
        const { kind, pairs } = this._scopeOf(m);
        const _menu = m.el();
        const _all = curvesOf(pairs);
        const _shows = {
            rep: kind === 'entity' || ( _all.length > 0 && _all.every(({ e }) => this.isNumericEntity(e.entity)) ),
            appearance: this._appearanceLines(m).length > 0,
            interp: _all.some(({ g, e }) => this.isInterpolated(e, g)),
            behavior: kind === 'graph' || ( kind === 'card' && _all.length > 0 ) || ( kind === 'entity' && _all.length > 0 && ['label', 'panel'].includes(_menu._menuFrom) ),
        };
        return Object.keys(_SECTIONS).filter(k => _shows[k]).map(k => this._submenuLine(m, `${m.prefix}_${k}`, i18n(_SECTIONS[k]), [k]));
    }

    // A section's lines in menu m (path: see _menuOf)
    _sectionItems(m, path)
    {
        const [key, list] = path;
        return { rep: () => this._representationLines(m), appearance: () => this._appearanceItems(m, path.slice(1)),
                 interp: () => this._interpolationLines(m), behavior: () => this._behaviorItems(m, list ?? null) }[key]();
    }

    // The display types — only Timeline for an entity that isn't numeric —, the one in use
    // in bold: an entity's, the one all a graph's — or the card's — entities share
    _representationLines(m)
    {
        const _menu = m.el();
        const { kind, pairs } = this._scopeOf(m);
        const _e = pairs[0]?.curves[0], _g = pairs[0]?.g;
        const _choose = (type, lineMode) => this._typeChosen(m, type, lineMode);
        if( kind === 'graph' || kind === 'card' )
            return this._displayTypeLines(m.prefix, { numeric: pairs.every(({ g }) => g.entities.every(e => this.isNumericEntity(e.entity))),
                active: d => pairs.length > 0 && pairs.every(({ g }) => g.entities.every(e => this._isShownAs(e, g, d))) }, _choose);
        return this._displayTypeLines(m.prefix, { numeric: this.isNumericEntity(_menu._menuEntityId), active: d => !!_e && this._isShownAs(_e, _g, d) }, _choose);
    }

    // The display types of series ids being added — to graph into (null: a new graph), only the
    // types it takes —, the most fitting one in bold (what addGraph would pick — added to a
    // graph: as it would show it, shownIn); several (a wildcard's): "Default" first, in bold
    // (each its own), unless none is numeric; choose(type, lineMode)
    _addTypeLines(prefix, ids, into, choose)
    {
        if( ids.length > 1 ) {
            const _numeric = ids.some(id => this.isNumericEntity(id));
            return this._displayTypeLines(prefix, { numeric: _numeric, withDefault: _numeric, active: d => !_numeric && d.type === 'timeline', into }, choose);
        }
        const _numeric = this.isNumericEntity(ids[0]);
        let _detected = _numeric ? this.detectDefaultType(ids[0]) : { type: 'timeline', lineMode: null };
        if( into ) _detected = this.shownIn(ids[0], _detected.type, _detected.lineMode, into) ?? _detected;
        return this._displayTypeLines(prefix, { numeric: _numeric, into,
            active: d => d.type === _detected.type && ( d.lineMode === null || d.lineMode === _detected.lineMode ) }, choose);
    }

    // The display types offered — only Timeline when none is numeric, only those graph into
    // takes (none: all) —, active(d)'s in bold; withDefault: "Default" first, in bold (each its
    // own); one chosen: choose(type, lineMode) — prefix: their lines' ids
    _displayTypeLines(prefix, { numeric, active, into = null, withDefault = false }, choose)
    {
        const _lines = withDefault ? [{ id: `${prefix}_default`, label: i18n('ui.menu.type_default'), marked: true, final: true, choose: () => choose('default', null) }] : [];
        for( const [k, d] of _CURVE_MENU_DEFS.entries() ) {
            if( !numeric && d.type !== 'timeline' ) continue;
            if( into && !typesCompatible(d.type, into.type) ) continue;
            _lines.push({ id: `${prefix}_${k}`, label: i18n(d.label), marked: !withDefault && active(d), final: true, choose: () => choose(d.type, d.lineMode) });
        }
        return _lines;
    }

    // The interpolation algorithms, the one in use in bold — for a graph or the card, the one
    // all their interpolated curves share, if they do
    _interpolationLines(m)
    {
        const { pairs } = this._scopeOf(m);
        const _cur = sharedOf(curvesOf(pairs).filter(({ g, e }) => this.isInterpolated(e, g)).map(({ e }) => this.resolveInterpolation(e)));
        return INTERPOLATIONS.map(k => ({ id: `${m.prefix}_algo_${k}`, label: INTERPOLATION_LABELS[k], marked: k === _cur, final: true,
                                         choose: () => this._interpolationChosen(m, k) }));
    }

    // The behavior submenu (list null): the tooltip (▸, for curves), the cursor (▸, for a graph
    // or the card: its choices, _CURSOR_CHOICES — the one all their graphs have in bold), the Y axis (▸: for curves,
    // left, right — the one they all are on in bold —; when a graph has a lock — an entity's:
    // its graph's —, the lock, a switch on when all are locked), and in the card's menu (not the info panel's) the curves' place — for an entity from
    // its label: separate, merge back, cut, delete; for a graph: merge back, cut, delete (one
    // added from the card) — or the tooltip's behaviors, the one all the curves have in bold
    _behaviorItems(m, list)
    {
        const { kind, pairs } = this._scopeOf(m);
        const _curves = this._menuCurves(m);
        if( list === 'tooltip' ) {
            const _cur = sharedOf(_curves.map(({ e }) => this.tooltipBehaviorOf(e)));
            return _TOOLTIP_BEHAVIORS.map(([v, label]) => ({ id: `${m.prefix}_tooltip_${v}`, label: i18n(label), marked: v === _cur, final: true,
                                                         choose: () => this._behaviorChosen(m, 'tooltip', v) }));
        }
        if( list === 'cursor' ) {
            const _cur = sharedOf(pairs.map(({ g }) => this._cursorChoiceOf(g)));
            return Object.keys(_CURSOR_CHOICES).map(v => ({ id: `${m.prefix}_cursor_${v}`, label: i18n('ui.menu.cursor_' + v), marked: v === _cur, final: true,
                                                           choose: () => this._behaviorChosen(m, 'cursor', v) }));
        }
        if( list === 'yaxis' ) {
            const _cur = sharedOf(_curves.map(({ g, e }) => this.yAxisSideOf(g, e)));
            const _locks = this._yLocks(m);
            return [
                ...( _curves.length ? Y_AXIS_SIDES.map(v => ({ id: `${m.prefix}_yaxis_${v}`, label: i18n('ui.menu.yaxis_' + v), marked: v === _cur, final: true,
                                                               choose: () => this._behaviorChosen(m, 'yaxis', v) })) : [] ),
                ...( _locks.length ? [{ id: `${m.prefix}_ylock`, label: i18n('ui.menu.ylocked'), on: _locks.every(l => l), final: true,
                                        choose: () => this._behaviorChosen(m, 'ylock') }] : [] ),
            ];
        }
        const _menu = m.el();
        const _full = m.prefix.startsWith('eo_') || this._cardsCurveMenu(m.prefix);
        // (a graph's menu, a curve's opened from its label: those moving it, cutting it…)
        const _ofGraph = _full && kind === 'graph', _ofLabel = _full && kind === 'entity' && _menu._menuFrom === 'label';
        const _g = pairs[0]?.g;
        const _locks = this._yLocks(m);
        const _shown = {
            tooltip: _curves.length > 0,
            cursor: ( kind === 'graph' || kind === 'card' ) && pairs.length > 0,
            yaxis: _curves.length > 0 || _locks.length > 0,
            splitlinked: _ofLabel && this.canSplitCurve(_g),
            split: _ofLabel && this.canSplitCurve(_g),
            merge: ( _ofGraph || _ofLabel ) && this.canMergeGraphUp(_g),
            link: _ofGraph && this.canLinkGraphUp(_g),
            unlink: _ofGraph && this.canUnlinkGraphUp(_g),
            extract: _ofGraph && this.canExtractGraph(_g),
            cut: _ofGraph || _ofLabel,
            delete: _ofLabel,
            gdelete: _ofGraph && !_g.isStatic,
        };
        return Object.keys(_BEHAVIOR_ENTRIES).filter(k => _shown[k]).map(k => {
            const _label = i18n(_BEHAVIOR_ENTRIES[k]);
            if( k === 'tooltip' || k === 'cursor' || k === 'yaxis' ) return this._submenuLine(m, `${m.prefix}_behavior_${k}`, _label, ['behavior', k]);
            return { id: `${m.prefix}_${k}`, label: _label, choose: () => this._behaviorChosen(m, k) };
        });
    }

    // Graph g's choice of the cursor submenu (_CURSOR_CHOICES), as its options draw it now
    // (cursorLineOf): none, on it, on every graph in all, and their tooltips too
    _cursorChoiceOf(g)
    {
        const c = this.cursorLineOf(g.type, g.entities[0]);
        return c.tooltips ? 'tooltips' : c.shared ? 'all' : c.show ? 'graph' : 'hide';
    }

    // --------------------------------------------------------------------------------------
    // A menu reopened soon after it was closed opens the submenu it had open, rather than
    // its default one: each kind of menu (an entity's curve menu, a graph's, the options
    // menu) remembers its last open submenu, for SUBMENU_MEMORY_MS once closed. A new
    // entity's curve menu always opens on its display types: it's there to pick one
    // --------------------------------------------------------------------------------------

    // The kind of curve menu input_idx is showing now
    _curveMenuKind(input_idx)
    {
        const _menu = this.byId(`et_${input_idx}`);
        return _menu?._menuForGraph ? 'graph' : 'entity';
    }

    // The submenu a menu of this kind should open with: the one it had open, if it was
    // closed less than SUBMENU_MEMORY_MS ago, else def
    _submenuToOpen(kind, def)
    {
        const _m = this._menuMemory?.[kind];
        return _m?.key && _m.closedAt && performance.now() - _m.closedAt < SUBMENU_MEMORY_MS ? _m.key : def;
    }

    _rememberSubmenu(kind, key)
    {
        this._menuMemory ??= {};
        this._menuMemory[kind] = { key, closedAt: null };
    }

    // (a menu closed: from then on, its open submenu is remembered for SUBMENU_MEMORY_MS —
    // called again once closed, it changes nothing)
    _menuClosed(kind)
    {
        const _m = this._menuMemory?.[kind];
        if( _m && !_m.closedAt ) _m.closedAt = performance.now();
    }

    // Opens the curve menu's remembered submenu — else def — once the menu is open (a
    // remembered submenu this menu doesn't show: def)
    _openRememberedSubmenu(input_idx, def)
    {
        // (no room for the menu and a submenu beside its lines: the menu alone, read first —
        // with the keyboard, so that Escape, or the focus leaving it, closes it)
        const _menu = this.byId(`et_${input_idx}`);
        if( _menu?.dataset.cramped ) { _menu.focus(); return; }
        if( !this.showCurveSubmenu(input_idx, this._submenuToOpen(this._curveMenuKind(input_idx), def)) ) this.showCurveSubmenu(input_idx, def);
    }

    // A graph's name at the top of its menu: its title, else the start of its curves' names
    // — up to their second word (Chart.hecUi.isWord), '...' when cut — each start once
    _graphMenuTitle(graph)
    {
        const _title = this.graphConfig(graph)?.title;
        if( _title ) return _title;
        const _starts = graph.entities.map(e => {
            // (words as Chart.hecUi.isWord counts them: an attribute's ':' between its
            // entity's name and its own is kept, not counted — "salon : Current...")
            const _words = String(e.name ?? this.nameOf(e.entity, e)).trim().split(/\s+/);
            const _counted = _words.map((w, i) => _words.slice(0, i + 1).filter(Chart.hecUi.isWord).length);
            const _n = _counted.indexOf(2) + 1 || _words.length;
            return _words.slice(0, _n).join(' ') + ( _n < _words.length ? '...' : '' );
        });
        return [...new Set(_starts)].join(', ');
    }

    hideEntityCurveMenu(input_idx)
    {
        if( !this.byId(`et_${input_idx}`) ) return;
        this._closeMenu(this._curveMenu(input_idx));
        this.resetEntityInput(this.ui.inputField[input_idx]);
    }

    // Opens the curve menu's submenu key (see _openSubmenu) → whether the menu has it
    showCurveSubmenu(input_idx, key)
    {
        return this._openFirstSubmenu(this._curveMenu(input_idx), key);
    }

    // Listeners of the curve menu et_N and its submenus, and of the interval menu beside it —
    // the card's and the info panel's
    initEntityCurveMenu(_ii)
    {
        this._listenMenu(this._curveMenu(_ii));
        this._listenMenu(this._intervalMenu(_ii));
    }

    // --------------------------------------------------------------------------------------
    // The appearance submenu: the color, the points, the extremes, the fill, the line's width
    // and style of the menu's curves (see _APPEARANCE)
    // --------------------------------------------------------------------------------------

    // Each graph of menu m with the curves it acts on there: its entities drawn as curves
    _curvesByGraph(m)
    {
        return this._scopeOf(m).pairs.map(({ g, curves }) => ({ g, curves: this.curvesAmong(g, curves) }))
            .filter(({ curves }) => curves.length);
    }

    // What the appearance list key acts on, graph by graph: its color and its fill, all but a
    // timeline's rows (their colors are their states'; they draw no fill) — curves, bars, an
    // arrowline's rows (its arrows, the band under them); its length, an arrowline's rows; the
    // others, the curves
    _lookByGraph(m, key)
    {
        const _takes = (g, e) => key === 'fill' || key === 'alignment' ? true : key === 'color' ? g.type !== 'timeline' : key === 'length' ? g.type === 'arrowline'
            : key === 'minmax' && g.type === 'arrowline' ? true : this.isCurve(g, g.entities.indexOf(e));
        return this._scopeOf(m).pairs.map(({ g, curves }) => ({ g, curves: curves.filter(e => _takes(g, e)) }))
            .filter(({ curves }) => curves.length);
    }

    // The same curves one by one, each with its graph
    _menuCurves(m)
    {
        return curvesOf(this._curvesByGraph(m));
    }

    // The Y axis lock of each graph menu m acts on that has one (Chart.js hecYAxisLocked)
    _yLocks(m)
    {
        return this._scopeOf(m).pairs.map(({ g }) => g.chart.hecYAxisLocked()).filter(l => l !== undefined);
    }

    // The appearance submenu's lines that apply to what menu m acts on: the color, for one
    // entity — a curve, a bar or an arrowline's row (not a timeline's: its colors are its
    // states') — or for arrowline rows only (each on a row of its own: one color for them all
    // still tells them apart); the fill, for all; the length, for arrowline rows; the extremes,
    // for curves and arrowline rows; the others, for curves
    _appearanceLines(m)
    {
        const { kind, pairs } = this._scopeOf(m);
        const _one = kind === 'entity' && pairs.length === 1 && pairs[0].curves.length > 0 && pairs[0].g.type !== 'timeline';
        const _arrowsOnly = pairs.length > 0 && pairs.every(({ g }) => g.type === 'arrowline');
        return Object.keys(_APPEARANCE).filter(k => k === 'color' ? ( _one || _arrowsOnly ) && this._lookByGraph(m, k).length > 0
            : ( _APPEARANCE[k].kinds ?? [kind] ).includes(kind) && this._lookByGraph(m, k).length > 0);
    }

    // Curve e's value of appearance list key — its points (POINTS_VALUES); its extremes
    // (MIN_MAX_VALUES, none: false); the others, their option's; its
    // fill: none (false), its color, light (true), fading out ('fade'); its width; its style
    // ('solid' when it has none)
    _lookValue(e, key)
    {
        if( key === 'fill' ) {
            // (its value: none, fade, light, solid — a color of its own, or read indirectly:
            // none of the list's)
            if( e.fill === TRANSPARENT || e.fill === false ) return false;
            return Object.values(FILL_VALUES).includes(e.fill) ? e.fill : undefined;
        }
        if( key === 'width' ) return e.width;
        if( key === 'minmax' ) return minMaxValue(e.showMinMax) ?? false;
        if( key === 'points' ) { const v = this.resolveOption(e, 'showPoints'); return allPointsShown(v) ? true : v; }
        return this.resolveOption(e, _APPEARANCE[key].field);
    }

    // The appearance submenu (list null): the color (▸: it opens the browser's picker), the
    // points, the extremes, the fill, the width and the style lists (▸, each a submenu over it) — or one list's values, the
    // one all the curves have in bold; a choice applied at once, saved (see setCurvesLook)
    _appearanceItems(m, [level = null, ...rest])
    {
        const _chosen = () => this._menuChosen(m);
        if( level === null )
            return this._appearanceLines(m).map(k => this._submenuLine(m, `${m.prefix}_appearance_${k}`, i18n(_APPEARANCE[k].label), ['appearance', k]));
        if( rest[0] === 'entity' ) return this._indirectItems(m, level, rest.slice(1));
        const _byGraph = this._lookByGraph(m, level);
        const _curves = curvesOf(_byGraph);
        const _d = _APPEARANCE[level];
        const _cur = sharedOf(_curves.map(({ e }) => this._lookValue(e, level)));
        // (the color: Automatic — the configuration's, else the class's: in bold when the curves
        // have it —, the browser's picker; the others, their list's values)
        const _lines = level === 'color' ? [
                { id: `${m.prefix}_appearance_color_auto`, label: i18n('ui.menu.look_auto'), final: true, marked: _curves.length > 0 && _curves.every(({ e }) => { const c = this.configuredColor(e); return c !== undefined ? JSON.stringify(c) === JSON.stringify(e.color) : !e.colorSet; }),
                  choose: () => { this.setCurvesAutoColor(_byGraph); _chosen(); } },
                { id: `${m.prefix}_appearance_color_pick`, label: i18n('ui.menu.look_pick'), choose: () => this._pickCurveColor(m.index) }]
            : ( _d.values ?? [] ).map(([v, label]) => ({ label: label.startsWith('ui.') ? i18n(label) : label, marked: v === _cur, final: true,
                choose: () => { this.setCurvesLook(_byGraph, _d.field, v); _chosen(); } }));
        // (from an entity — the one in use in bold)
        if( _INDIRECT_LOOK.includes(level) )
            // (lazy: its box — the entity selector's field, one per menu — filled only when opened)
            _lines.push({ ...this._submenuLine(m, `${m.prefix}_appearance_${level}_entity`, i18n('ui.menu.look_entity'), ['appearance', level, 'entity']), lazy: true,
                          marked: _curves.length > 0 && this._sharedIndirect(_curves, _d.field) !== null });
        return _lines;
    }

    // --------------------------------------------------------------------------------------
    // A look from an entity (Entity ▸ of Color, Fill, Length): the entity searched, then its
    // value or one of its attributes, then Value (the option is that series) or Thresholds ▸
    // (thresholds on its value give the option: each threshold, its value and what it gives;
    // Default; + Add; Blend — a color's number thresholds on the curve's own value)
    // --------------------------------------------------------------------------------------

    // What the curves (of { g, e }) read option field from, if they all read it from the same
    // series the same way: { sid, how: 'value' | 'thresholds', spec } — a curve's own
    // thresholds (no entity) on its own series —; else null
    _sharedIndirect(curves, field)
    {
        const _of = e => {
            const v = e[field];
            if( typeof v === 'string' && isColorSeries(v) ) return { sid: v.trim(), how: 'value' };
            if( v && typeof v === 'object' && Array.isArray(v.thresholds) )
                return { sid: v.entity !== undefined ? seriesId(v.entity, v.attribute) : e.entity, how: 'thresholds', spec: v };
            return null;
        };
        const _all = curves.map(({ e }) => _of(e));
        const _first = _all[0];
        return _first && _all.every(x => x && x.sid === _first.sid && x.how === _first.how && JSON.stringify(x.spec) === JSON.stringify(_first.spec)) ? _first : null;
    }

    // Entity ▸'s lines of list key (path: what is chosen after it — the entity, its series, …)
    _indirectItems(m, key, path)
    {
        const _base = ['appearance', key, 'entity'];
        const _id = `${m.prefix}_appearance_${key}_entity`;
        const _field = _APPEARANCE[key].field;
        const _curves = curvesOf(this._lookByGraph(m, key));
        const _cur = this._sharedIndirect(_curves, _field);
        const [eid, sid, th, item] = path;
        // The entity: the entity selector's field, the series chosen going on with what is done
        // with it (menuSeriesChosen)
        if( eid === undefined ) return this._selectorField(m, `${_id}_field`, { key });
        // (its lines' ids the card's own names, never the series': one series chosen at a time)
        const _sid = `${_id}_series`;
        // What is done with the series: its value as it is, or thresholds on it
        if( th === undefined )
            return [{ id: `${_sid}_value`, label: i18n('ui.menu.series_value'), marked: _cur?.sid === sid && _cur.how === 'value', final: true,
                      choose: () => { this._setIndirect(m, key, () => sid); this._menuChosen(m); } },
                    { ...this._submenuLine(m, `${_sid}_th`, i18n('ui.menu.look_thresholds'), [..._base, eid, sid, 'th']),
                      marked: _cur?.sid === sid && _cur.how === 'thresholds' }];
        return this._thresholdItems(m, key, sid, `${_sid}_th`, [..._base, eid, sid, 'th'], item, _cur);
    }

    // Series sid chosen in menu i's entity selector (Entity ▸ of list key): what is done with
    // it opened over the field — Value, Thresholds ▸
    menuSeriesChosen(i, sid)
    {
        const { m, key } = this._menuSource ?? {};
        const _line = m && this.byId(`${m.prefix}_appearance_${key}_entity_field`);
        if( _line ) this._openSubmenu(m, ['appearance', key, 'entity', seriesOf(sid).entity, sid], _line);
    }

    // --------------------------------------------------------------------------------------
    // An Add menu — the card's entity selector, a graph's Add ▸: each series it offers marked
    // by how it would be added (addStatus, its symbol: selectorLead), its display types in a
    // submenu over it (openAddDisplay); a graph's Add ▸ takes it as a curve dragged onto it
    // (shownIn): refused when it shows it already or can't show it
    // --------------------------------------------------------------------------------------

    // Add ▸'s lines: the entity selector's field, as Entity ▸'s
    _graphAddItems(m)
    {
        return this._selectorField(m, `${m.prefix}_add_field`, { add: true });
    }

    // The line of menu m with the entity selector's field — the menu's own, MENU_SELECTOR + its
    // index: the same list, filtered as it's typed, its attributes ▸ —, its id lineId; source:
    // what a series chosen is for, { key } (Entity ▸ of a look) or { add: true } (Add ▸)
    _selectorField(m, lineId, source)
    {
        const k = this.menuSelector(m.index);
        // (one field a menu: the others' — another list's, opened before — emptied, so the
        // selector reads this one — see openSelectorList, #b7_k)
        for( const key of _INDIRECT_LOOK ) if( key !== source.key ) this.byId(`${m.prefix}_appearance_${key}_entity_sub`)?.replaceChildren();
        if( !source.add ) this.byId(`${m.prefix}_add_sub`)?.replaceChildren();
        this._menuSource = { m, ...source };
        return [{ id: `b7_${k}`, lineId, label: '', input: { text: true, placeholder: this.listFieldText() }, value: '',
                  bind: el => {
                      this.bindEntitySelector(k, el);
                      // (its box as wide as the list under it needs, its names whole — the list as
                      // wide as the box, see openSelectorList and fitCascade)
                      el._wantWidth = () => Math.ceil(this.entityLineWidths(!!source.add).all);
                  } }];
    }

    // Is selector idx the field of a graph's Add ▸? (its Enter as the card's: a wildcard
    // takes every entity it shows — see card-selector.js)
    addsToGraph(idx)
    {
        const s = this._menuSource;
        return idx >= MENU_SELECTOR && !!s?.add && s.m.index === idx - MENU_SELECTOR;
    }

    // The graph selector idx adds to: a graph's Add ▸'s — null: the card's selector, a new graph
    _addingGraph(idx)
    {
        return this.addsToGraph(idx) ? this._menuTargets(this._menuSource.m.index).g ?? null : null;
    }

    // Why series id can't be added from selector idx — a graph's Add ▸, as a curve dragged
    // onto its graph (curveMoveRefusal's words): its graph shows it already, or can't (a state
    // that isn't a number elsewhere than on a timeline) —, null when it can
    addRefusal(idx, id)
    {
        const g = this._addingGraph(idx);
        // (asked as a timeline, what any series can be: a number is then shown another way)
        return g ? this.seriesRefusal(id, 'timeline', null, g) : null;
    }

    // How series id would be added from selector idx: 'add' (a new curve), 'second' (a second
    // curve of one shown), 'refused' (addRefusal)
    addStatus(idx, id)
    {
        if( this.addRefusal(idx, id) ) return 'refused';
        return this.store.curvesOf(id).length ? 'second' : 'add';
    }

    // The symbol before a line of the entity selector, in the color of how the series would be added
    // (status: its addStatus; none where nothing is added: the text's color) — an entity's: its source
    // (recorded), struck out in red when it is refused, as grey as its line; an attribute's or a
    // value's (recorded: undefined): _ADD_LOOKS'
    selectorLead(recorded, status)
    {
        const { d, color } = _ADD_LOOKS[status] ?? {};
        return _LEAD(recorded === undefined ? _STROKE(d, color) : status === 'refused' ? _SOURCE(recorded) + _STROKE('M3 21L21 3', color)
            : `<g color="${color ?? 'currentColor'}">${_SOURCE(recorded)}</g>`);
    }

    // The names of the display types a series being added may take (numeric: all of them, else
    // Timeline only) — as its display submenu lists them (_displayTypeLines)
    addTypeLabels(numeric)
    {
        return _CURVE_MENU_DEFS.filter(d => numeric || d.type === 'timeline').map(d => i18n(d.label));
    }

    // The display types of series ids being added from selector idx (status: their addStatus),
    // in box, opened over parent from line, its title — title, framed as status says — a band
    // (_showBand); the types (those its graph takes, from a graph's Add ▸); one chosen: added so, the
    // menu closed, their names shown a moment in the card's field (showAdded)
    openAddDisplay(idx, parent, line, box, ids, title, status)
    {
        const g = this._addingGraph(idx);
        this.fillMenuItems(box, this._addTypeLines(box.id, ids, g, (type, lineMode) => this._addChosen(idx, ids, type, lineMode)));
        this.openInCascade(parent, line, box);
        this._showBand(box, title, _ADD_FRAME(status));
    }

    // Series ids added from selector idx as type (lineMode): to its graph (a graph's Add ▸, its
    // menu closed), else as the card adds them (addCurves, the selector closed)
    _addChosen(idx, ids, type, lineMode)
    {
        const g = this._addingGraph(idx);
        if( g ) {
            const { m } = this._menuSource;
            m.close();
            return this.showAdded(m.index, this.addCurvesTo(g, ids, type, lineMode));
        }
        this.closeSelector(idx);
        this.showAdded(idx, this.addCurves(ids, type, lineMode));
    }

    // The thresholds being chosen for list key on series sid: the curves' own when they read
    // it so (cur), else the ones being written (m._draft), else none yet
    _thresholdsOf(m, key, sid, cur)
    {
        if( cur?.sid === sid && cur.how === 'thresholds' ) return cur.spec;
        const d = m._draft;
        return d?.key === key && d.sid === sid ? d.spec : { thresholds: [], states: {}, default: undefined };
    }

    // Thresholds ▸ (item undefined): each threshold — `≥ value`, a state `= state` — and what it
    // gives (▸: its own submenu; a long press deletes it), Default ▸, + Add ▸, Blend (a
    // color's number thresholds on the curve's own value: colorTransition smooth); a
    // threshold's submenu (item: 't' and its index, 's' and its state's, 'd' the default, 'add')
    _thresholdItems(m, key, sid, id, path, item, cur)
    {
        const spec = this._thresholdsOf(m, key, sid, cur);
        const _states = Object.keys(spec.states ?? {});
        const _write = s => this._writeThresholds(m, key, sid, s);
        const _copy = () => ({ thresholds: spec.thresholds.map(t => [...t]), states: { ...spec.states }, default: spec.default });
        // (a result set for what's typed: a number a threshold, in its order, a text a state)
        const _put = (s, typed, result) => {
            const x = String(typed).trim();
            if( x === '' ) return;
            if( !isNumber(x) ) s.states[x] = result;
            else { s.thresholds.push([numberOf(x), result]); s.thresholds.sort((a, b) => a[0] - b[0]); }
        };
        if( item === undefined ) {
            const _line = (k, label, v) => { const _t = this._resultText(key, v); return { ...this._submenuLine(m, `${id}_${k}`, _t ? `${label}  ${_t}` : label, [...path, k]), lead: this._resultSwatch(key, v) }; };
            const _lines = [
                ...spec.thresholds.map(([t, v], i) => ({ ..._line('t' + i, `≥ ${t}`, v),
                    longPress: () => { const s = _copy(); s.thresholds.splice(i, 1); _write(s); } })),
                ..._states.map((st, i) => ({ ..._line('s' + i, `= ${st}`, spec.states[st]),
                    longPress: () => { const s = _copy(); delete s.states[st]; _write(s); } })),
                _line('d', i18n('ui.menu.look_default'), spec.default),
                this._submenuLine(m, `${id}_add`, i18n('ui.menu.look_add'), [...path, 'add']),
            ];
            const _own = { ...spec, entity: undefined };
            if( key === 'color' && isBlendable(_own) && !spec.entity ) {
                const _curves = curvesOf(this._lookByGraph(m, key));
                const _on = _curves.length > 0 && _curves.every(({ e }) => this.blendsColor(e));
                _lines.push({ id: `${id}_blend`, label: i18n('ui.menu.look_blend'), on: _on,
                    choose: () => { this.setCurvesLook(this._lookByGraph(m, key), 'colorTransition', _on ? 'hard' : 'smooth'); this._fillMenu(m); } });
            }
            return _lines;
        }
        // + Add: a value typed (a number: a threshold; a text: a state), or one of the series'
        // known states — what it gives, the curve's own for now (changed in its own submenu)
        if( item === 'add' ) {
            const _add = v => {
                const _typed = String(v ?? '').trim();
                if( _typed === '' ) return;
                const s = _copy();
                s.thresholds = s.thresholds.filter(t => t[0] !== Number(_typed));
                _put(s, _typed, this._newResult(m, key));
                _write(s);
            };
            return [{ id: `${id}_add_value`, label: i18n('ui.menu.series_value'), input: { text: true }, value: '', change: v => { _add(v); return ''; } },
                    ...this._knownStates(sid).filter(st => !( st in ( spec.states ?? {} ) )).map((st, i) => ({ id: `${id}_add_${i}`, label: st, final: true, choose: () => _add(st) }))];
        }
        // A threshold's own submenu: its value (not the default's), what it gives
        const _t = item[0] === 't' ? spec.thresholds[Number(item.slice(1))] : null;
        const _st = item[0] === 's' ? _states[Number(item.slice(1))] : null;
        const _v = _t ? _t[1] : _st !== null ? spec.states[_st] : spec.default;
        const _set = r => {
            const s = _copy();
            if( _t ) s.thresholds[Number(item.slice(1))][1] = r; else if( _st !== null ) s.states[_st] = r; else s.default = r;
            _write(s);
        };
        const _lines = [];
        if( _t || _st !== null ) _lines.push({ id: `${id}_${item}_value`, label: i18n('ui.menu.series_value'), input: { text: true }, value: _t ? String(_t[0]) : _st,
            change: v => {
                const s = _copy();
                if( _t ) s.thresholds.splice(Number(item.slice(1)), 1); else delete s.states[_st];
                _put(s, v, _v);
                _write(s); return v; } });
        return [..._lines, ...this._resultLines(m, key, `${id}_${item}`, _v, _set)];
    }

    // What a threshold of list key gives, its lines: a color, the picker; a fill, its list's
    // values and the picker; a length, a number from 0 to 100
    _resultLines(m, key, id, v, set)
    {
        const _pick = { id: `${id}_pick`, label: i18n('ui.menu.look_pick'), choose: () => this._pickColor(m.index, typeof v === 'string' ? v : null, c => set(c)) };
        if( key === 'color' ) return [_pick];
        if( key === 'fill' ) return [...Object.entries(FILL_VALUES).map(([k, f]) => ({ id: `${id}_${k}`, label: i18n('ui.menu.fill_' + k), marked: v === f, final: true, choose: () => set(f) })), _pick];
        return [{ id: `${id}_length`, label: i18n('ui.menu.look_length'), input: { min: 0, max: 100, step: 1 }, value: v ?? '',
                  change: x => { const n = Math.min(100, Math.max(0, Number(x))); if( isFinite(n) ) set(n); return n; } }];
    }

    // What a threshold gives, as a line shows it: a length in %, a fill's name; a color: none
    // (its swatch, _resultSwatch); nothing given: —
    _resultText(key, v)
    {
        if( v === undefined ) return '—';
        if( key === 'length' ) return `${v} %`;
        if( key === 'fill' ) { const k = Object.keys(FILL_VALUES).find(k => FILL_VALUES[k] === v); if( k ) return i18n('ui.menu.fill_' + k); }
        return '';
    }

    // A threshold's color, as a swatch before its line (a color or a fill's color)
    _resultSwatch(key, v)
    {
        const c = key !== 'length' && typeof v === 'string' && !Object.values(FILL_VALUES).includes(v) ? colorSpec(v)?.color : null;
        return c ? `<span style="display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:2px;border:1px solid #888;background:${c}"></span>` : '';
    }

    // What a new threshold of list key gives at first: the curves' color, a light fill, the
    // whole length
    _newResult(m, key)
    {
        const _e = this._lookByGraph(m, key)[0]?.curves[0];
        return key === 'color' ? ( colorSpec(this.entityColor(_e))?.color ?? '#000000' ) : key === 'fill' ? 'light' : 100;
    }

    // The states series sid is known to take: its options (a select's), else its state now
    _knownStates(sid)
    {
        const { entity, attribute } = seriesOf(sid);
        const _s = this.stateOf(entity);
        const _now = attribute ? _s?.attributes?.[attribute] : _s?.state;
        const _opts = !attribute && Array.isArray(_s?.attributes?.options) ? _s.attributes.options : [];
        return [...new Set([..._opts, _now].filter(x => typeof x === 'string' && x !== '' && !isNumber(x)))];
    }

    // Thresholds s on series sid written for list key of menu m's curves — on each its own
    // series, without an entity; on another, with it —, the menu showing them at once; none yet
    // (no threshold, no default): kept being written (m._draft) until there is one
    _writeThresholds(m, key, sid, s)
    {
        m._draft = { key, sid, spec: s };
        if( hasRules(s) ) {
            const { entity, attribute } = seriesOf(sid);
            this._setIndirect(m, key, e => e.entity === sid ? { ...s } : { entity, ...( attribute ? { attribute } : {} ), ...s });
        }
        this._fillMenu(m);
    }

    // List key of menu m's curves set to what valueOf(curve) gives (the curves given the same
    // value together, in every graph: one change each)
    _setIndirect(m, key, valueOf)
    {
        const _field = _APPEARANCE[key].field, _by = new Map();
        for( const { g, curves } of this._lookByGraph(m, key) ) for( const e of curves ) {
            const v = valueOf(e), k = JSON.stringify(v);
            entryOf(entryOf(_by, k, () => ({ v, pairs: new Map() })).pairs, g).push(e);
        }
        for( const { v, pairs } of _by.values() ) this.setCurvesLook([...pairs].map(([g, curves]) => ({ g, curves })), _field, v);
    }

    // The menu's curve colored as chosen in the browser's color picker — the menu closed (the
    // picker takes over), the curve's color preselected. A browser opening its picker under
    // its field (Chrome, Edge, Safari) opens it in the middle of the screen: the field there,
    // half a picker (PICKER_SIZE) up and left; one opening the system's own (Firefox on
    // Windows) places it as the system does
    _pickCurveColor(input_idx)
    {
        const { entities } = this._menuTargets(input_idx);
        if( !entities.length ) return;
        // (every entity the menu acts on: one, or a graph's arrowline rows)
        const _keys = entities.map(keyOf);
        this._pickColor(input_idx, this.entityColor(entities[0]), v => {
            this.setCurvesLook(this.graphs.map(g => ({ g, curves: g.entities.filter(e => _keys.includes(keyOf(e))) })).filter(p => p.curves.length), 'color', v);
        });
    }

    // A color chosen in the browser's picker, opened from menu input_idx (closed: the picker
    // takes over) on color (null: black) — then apply(it)
    _pickColor(input_idx, color, apply)
    {
        const _tb = this.menuParent(input_idx);
        const _p = _tb.getBoundingClientRect();
        const _c = Chart.helpers.color(color ?? '#000000');
        this.hideEntityCurveMenu(input_idx);
        // (centred in the part of the screen the page is shown on — shownRect)
        const _s = Chart.hecUi.shownRect();
        const _left = _s.left + Math.max(0, ( _s.right - _s.left - PICKER_SIZE.width ) / 2) - _p.left;
        const _top = _s.top + Math.max(0, ( _s.bottom - _s.top - PICKER_SIZE.height ) / 2) - _p.top;
        this.openNativePicker(_tb, 'color', _left, _top, _c.valid ? _c.hexString() : '#000000', apply);
    }

    // --------------------------------------------------------------------------------------
    // The choices made in the sections — for the curves the menu acts on
    // --------------------------------------------------------------------------------------

    // The interpolation algo for menu m's curves — those interpolated
    _interpolationChosen(m, algo)
    {
        this.setInterpolation(this._scopeOf(m).pairs, algo);
        this._menuChosen(m);
    }

    // Behavior: the tooltip's behavior of the curves (value), the graphs' cursor (a choice of
    // _CURSOR_CHOICES), or the Y axes locked or released
    // (a switch, as a click on the padlock: all the graphs locked, unless they all are) — the
    // menu showing it a moment —; the entity taken out into its own graph (as a double-click
    // on its label), its linked graph merged back into the one above (as a double-click on
    // the chain icon), the entity — or the graph — cut to be put elsewhere (as a drag, see
    // startCut), the entity or the graph deleted — the menu closed at once
    _behaviorChosen(m, action, value)
    {
        const _menu = m.el();
        if( !_menu ) return;
        const { kind, pairs } = this._scopeOf(m);
        if( action === 'tooltip' ) {
            this.setCurvesTooltip(this._curvesByGraph(m), value);
            return this._menuChosen(m);
        }
        if( action === 'cursor' ) {
            this.setGraphsCursor(pairs.map(p => p.g), { ..._CURSOR_CHOICES[value], cursorTypes: value === 'hide' ? undefined : ['all'] });
            return this._menuChosen(m);
        }
        if( action === 'yaxis' ) {
            this.setCurvesLook(this._curvesByGraph(m), 'yAxis', value);
            return this._menuChosen(m);
        }
        if( action === 'ylock' ) {
            const _lock = !this._yLocks(m).every(l => l);
            for( const { g } of pairs ) g.chart.hecSetYAxisLocked(_lock);
            return this._menuChosen(m);
        }
        const _g = pairs[0]?.g, _e = pairs[0]?.curves[0];
        const _idx = _g && _e ? _g.entities.indexOf(_e) : -1;
        const _anchor = _menu._menuAnchor;
        m.close();
        if( !_g || ( kind !== 'graph' && _idx < 0 ) ) return;
        if( action === 'merge' ) this.sayRefused(this.mergeGraphUp(_g), _anchor, _g);
        else if( action === 'cut' ) this.startCut(_g, kind === 'graph' ? null : _idx);
        else if( action === 'gdelete' ) this.removeGraph(_g);
        else if( action === 'splitlinked' ) this.splitCurve(_g, _idx);
        else if( action === 'split' ) this.splitCurve(_g, _idx, false);
        else if( action === 'link' ) this.linkGraphUp(_g);
        else if( action === 'unlink' ) this.unlinkGraphUp(_g);
        else if( action === 'extract' ) this.extractGraph(_g);
        else this.deleteCurve(_g, _idx);
    }

    // A display type chosen: menu m's entity — or its graph's, the card's — shown so, the
    // menu showing it a moment
    _typeChosen(m, type, lineMode)
    {
        if( !m.el() ) return;
        const { kind, pairs } = this._scopeOf(m);
        if( kind === 'graph' || kind === 'card' ) this.setGraphsType(pairs.map(p => p.g), type, lineMode);
        else if( pairs.length && pairs[0].curves.length ) this.setCurveType(pairs[0].g, pairs[0].g.entities.indexOf(pairs[0].curves[0]), type, lineMode);
        this._menuChosen(m);
    }

    // --------------------------------------------------------------------------------------
    // The options menu (eo_N)
    // --------------------------------------------------------------------------------------

    _optionsMenu(i)
    {
        return this._menuOf(`eo_${i}`, {
            index: i,
            keys: Object.keys(_OPTIONS_SUBMENUS),
            kind: () => 'options',
            lines: () => {
                const m = this._optionsMenu(i);
                return [...this._sectionLines(m), ...['export', 'reset', 'all'].map(k => this._submenuLine(m, `eo_${i}_${k}`, i18n(_OPTIONS_SUBMENUS[k]), [k])),
                        ...( this.infoPanel ? [] : [this._submenuLine(m, `eo_${i}_tests`, i18n(_OPTIONS_SUBMENUS.tests), ['tests'], ';box-shadow:inset 0 1px #444')] )];
            },
            sub: path => this._optionsSubmenuLines(i, path),
            close: () => this.menuSetVisibility(i, false),
        });
    }

    // An options submenu's lines (path: see _menuOf): a section's, for every curve of the
    // card; the exports (the statistics ▸ their periods); the tests; the card's actions
    // (▸: each confirmed first in a submenu over it — Confirm or Cancel, Cancel marked); the
    // info panel's switch and the gesture thresholds, as they are
    _optionsSubmenuLines(i, path)
    {
        const [key, level = null] = path;
        const m = this._optionsMenu(i);
        if( _SECTIONS[key] ) return this._sectionItems(m, path);
        if( key === 'export' ) return this._exportLines(m, level, seriesOfGraphs(this.graphs), { kind: 'card' });
        if( key === 'tests' ) return Object.keys(CARD_TESTS).map(k => ({ id: `eo_${i}_test_${k}`, label: i18n(CARD_TESTS[k].label),
                                                                         choose: () => { this.menuSetVisibility(i, false); openCardTest(k, this); } }));
        if( key === 'reset' ) return this._resetLines(m, level, undefined, () => this.menuSetVisibility(i, false));
        const _v = localGestures();
        return [{ id: `ei_${i}`, label: i18n('ui.menu.native_history'), on: infoPanelEnabled, final: true,
                  choose: () => { this.toggleInfoPanel(); this._menuChosen(m); } },
                ...Object.keys(GESTURE_SETTINGS).map(k => ({ input: GESTURE_SETTINGS[k], id: `eo_${i}_g_${k}`, labelId: `eo_${i}_gl_${k}`,
                    label: i18n(GESTURE_SETTINGS[k].label), value: _v[k], change: v => { this.setGesture(k, v); return localGestures()[k]; } }))];
    }

    // The Reset submenu of menu m — the options menu's (groupId undefined: the whole card), a
    // graph's (its group's): level null, its actions (▸); an action's level, its confirmation
    // (Confirm, Cancel marked). Confirmed: menu m closed (close), the card's YAML saved to a file
    // (backupYaml), the action shown, the user asked whether it's kept (askKeepShown)
    _resetLines(m, level, groupId, close)
    {
        const p = m.prefix;
        if( level === null )
            return Object.keys(_RESET_ACTIONS).map(k => this._submenuLine(m, `${p}_${k}`, i18n(_RESET_ACTIONS[k].label), ['reset', k]));
        return [{ id: `${p}_${level}_ok`, label: i18n('ui.menu.confirm_ok'), choose: () => { close(); this.backupYaml(); this[_RESET_ACTIONS[level].run](groupId); this.askKeepShown(); } },
                { id: `${p}_${level}_cancel`, label: i18n('ui.menu.confirm_cancel'), marked: true, choose: line => this._backInCascade(line.parentNode) }];
    }

    // A reset or an import shown, never saved yet: a window over the page asks whether to keep it — Confirm:
    // saved (keepShown); Cancel, selected (in bold, Enter): the card shown again as it is saved
    // (undoShown) — as a confirmation's Cancel, marked (_resetLines). Unanswered,
    // nothing is saved — a change made meanwhile neither. In the card (gone with it, back
    // with it), fixed over the page, the page under it out of reach
    askKeepShown()
    {
        this.byId('hec_keep_shown')?.remove();
        const _wrap = document.createElement('div');
        _wrap.innerHTML = `<div id="hec_keep_shown" style="position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.4)">
            <div role="dialog" aria-modal="true" tabindex="-1" style="${MENU_BOX_STYLE.replace('display:none;position:absolute;', '')};padding:16px 20px;border-radius:8px;max-width:calc(100vw - 32px)">
            <div style="margin-bottom:14px;font-weight:600;text-align:center"></div>
            <div style="display:flex;gap:12px;justify-content:center">
                <button type="button"></button><button type="button"></button>
            </div></div></div>`;
        const _box = _wrap.firstElementChild;
        const [_ok, _cancel] = _box.querySelectorAll('button');
        _box.querySelector('[role=dialog] > div').textContent = i18n('ui.menu.keep_configuration');
        _ok.textContent = i18n('ui.menu.confirm_ok');
        _cancel.textContent = i18n('ui.menu.confirm_cancel');
        _cancel.style.fontWeight = 'bold';
        const _answer = keep => { _box.remove(); if( keep ) this.keepShown(); else this.undoShown(); };
        _ok.addEventListener('click', () => _answer(true));
        _cancel.addEventListener('click', () => _answer(false));
        this._this.appendChild(_box);
        _cancel.focus();
    }

    // The Export submenu of menu m — the options menu's (every curve), a graph's, a curve's: ids,
    // their series; scope, what its YAML is (see CardYaml.yamlText) —, level null: its history
    // and ▸ its statistics — files (_FILE_ICON) —, ▸ its YAML
    // (copied: _CLIPBOARD_ICON); level 'stats': their periods — each exported for ids, over the
    // window shown; level 'yaml': simplified, complete — the message saying it's copied where
    // the line was. Each file line says how many of them have data there, at least in part
    // (greyed, certain that none has: see exportAvailability); a period the cache holds over the whole window in
    // bold, the one chosen last time in italic. Then the list of their entities — the card's:
    // of every entity the selector lists too — a file (exportEntities), how many said
    _exportLines(m, level, ids, scope)
    {
        const a = this.exportAvailability(ids), _n = (label, n) => `${label} (${n})`;
        // (where the line was: a message about its export there, the menu closed)
        const _at = line => { const r = line.getBoundingClientRect(); m.close(); return { clientX: r.left, clientY: r.top + r.height / 2 }; };
        if( level === 'stats' )
            return STATS_EXPORT_PERIODS.map(p => ({ id: `${m.prefix}_stats_${p.period}`, label: _n(i18n(`ui.interval.${p.label}`), a.periods[p.period]),
                                                    marked: p.period === this.exportStatsPeriod(), markedItalic: true, strong: a.cached[p.period], disabled: !a.periods[p.period],
                                                    choose: line => this.exportStatistics(p.period, ids, _at(line)) }));
        if( level === 'yaml' )
            return [['simple', false], ['full', true]].map(([k, full]) => ({ id: `${m.prefix}_yaml_${k}`, label: i18n(`ui.menu.export_yaml_${k}`),
                choose: line => this.exportYaml(scope, full, _at(line)) }));
        // (the entities' lists: its own — the card's: every one the selector lists too)
        const _lists = [['export_entities', [...new Set(ids.map(id => seriesOf(id).entity))]],
                        ...( scope.kind === 'card' ? [['export_all_entities', this.listedEntities()]] : [] )];
        return [{ id: `${m.prefix}_csv`, lead: _FILE_ICON, label: _n(i18n('ui.menu.export_csv'), a.history), disabled: !a.history, choose: line => this.exportFile(ids, _at(line)) },
                { ...this._submenuLine(m, `${m.prefix}_stats`, _n(i18n('ui.menu.export_stats'), a.statistics), ['export', 'stats']), lead: _FILE_ICON, disabled: !a.statistics },
                ..._lists.map(([k, l]) => ({ id: `${m.prefix}_${k}`, lead: _FILE_ICON, label: _n(i18n(`ui.menu.${k}`), l.length), disabled: !l.length,
                                             choose: () => { m.close(); this.exportEntities(l); } })),
                // (its YAML: to a file and to the clipboard, both)
                { ...this._submenuLine(m, `${m.prefix}_yaml`, i18n('ui.menu.export_yaml'), ['export', 'yaml']), lead: _FILE_ICON + _CLIPBOARD_ICON },
                // (the card's: a YAML file imported, last — its curves added to the card's)
                ...( scope.kind === 'card' ? [{ id: `${m.prefix}_import`, lead: _FILE_ICON, label: i18n('ui.menu.import_yaml'),
                    choose: line => this.importYaml(_at(line)) }] : [] )];
    }

    // The options menus open, as they are now (the info panel switched on another device)
    refreshOptionsMenus()
    {
        for( const i of [0, 1] ) {
            const _el = this.byId(`eo_${i}`);
            if( _el && _el.style.display !== 'none' ) this._fillMenu(this._optionsMenu(i));
        }
    }

    // Opens the options menu's submenu key (see _openSubmenu)
    showOptionsSubmenu(i, key)
    {
        return this._openFirstSubmenu(this._optionsMenu(i), key);
    }

    // --------------------------------------------------------------------------------------
    // The menus a button opens to choose one of several: the magnifier's modes, the ranges, a
    // bar graph's intervals
    // --------------------------------------------------------------------------------------

    // A menu of choices — choices(): [{ key, label, icon, marked, choose }], the one it's at
    // marked —, one chosen: done, the menu closed after (_menuChosen); id: its box, i its toolbar,
    // kind: _buttonMenu's, of: what it's open for there (i by default)
    _choiceMenu(id, i, kind, choices, of = () => i)
    {
        const m = this._menuOf(id, {
            index: i,
            keys: [],
            kind: () => kind,
            lines: () => choices().map(({ key, choose, ...c }) => ({ id: `${id}_${key}`, ...c, final: true, choose: () => { choose(); this._menuChosen(m); } })),
            sub: () => [],
            close: () => this.openButtonMenu(kind, of(m), false),
        });
        return m;
    }

    // The magnifier's (ez_N): its modes, each its symbol
    _zoomMenu(i)
    {
        return this._choiceMenu(`ez_${i}`, i, 'zoom', () => ZOOM_BOX_MODES.map(mode => ({ key: mode, icon: magnifierSvg(mode), label: i18n(`ui.menu.zoom_${mode}`),
            marked: this.state.zoomBox === mode, choose: () => this.setZoomBoxMode(mode) })));
    }

    // The ranges' (ey_N): those a menu offers (TIME_RANGES, menu); one chosen: the window at
    // that range (rangeChosen)
    _rangeMenu(i)
    {
        return this._choiceMenu(`ey_${i}`, i, 'range', () => TIME_RANGES.filter(r => r.menu !== false).map(r => ({ key: r.hours, label: this.rangeLabel(r),
            marked: this.activeRange.minutes === 60 * r.hours, choose: () => this.rangeChosen(r.hours) })));
    }

    // A bar graph's intervals' (eb_N, the graph it was opened for: its box's _graphId):
    // BAR_INTERVALS; one chosen: the graph shown by it (setBarInterval), its button telling it
    // (showBarInterval)
    _intervalMenu(i)
    {
        const _of = m => m.el()?._graphId;
        return this._choiceMenu(`eb_${i}`, i, 'interval', () => {
            const g = this.graphs.find(g => g.id === _of(this._intervalMenu(i)));
            return g ? BAR_INTERVALS.map(b => ({ key: b.code, label: i18n('ui.interval.' + b.label), marked: g.interval == b.code,
                choose: () => { this.setBarInterval(g, b.code); this.showBarInterval(g); } })) : [];
        }, _of);
    }

    // The options menus of both toolbars closed
    closeOptionsMenus()
    {
        for( const i of [0, 1] ) this.menuSetVisibility(i, false);
    }

    menuSetVisibility(idx, show)
    {
        const dropdown = this.byId(`eo_${idx}`);
        if( !dropdown ) return;
        // (under its button, from a little left of it — _showButtonMenu, as the others)
        if( !this._showButtonMenu(this._optionsMenu(idx), this.byId(`bo_${idx}`), show, r => ({ x: r.left - 30, y: r.bottom }), 'left') ) return;
        // (reopened soon after it was closed: with the submenu it had open)
        // (no room for the menu and a submenu beside its lines: the menu alone, read first)
        const _key = this._submenuToOpen('options', null);
        if( _key && !dropdown.dataset.cramped ) this.showOptionsSubmenu(idx, _key);
    }

    // Menu m of button opened under it — at: where, from the button's box (its middle, by
    // default), align: how — or closed, a chevron turned over while it's open (_turnChevron):
    // every menu a button opens (listenMenuButton) → whether it's open
    _showButtonMenu(m, button, show, at = r => ({ x: r.left + r.width / 2, y: r.bottom }), align = 'center')
    {
        if( !m.el() || !button ) return false;
        this._turnChevron(button, show);
        if( !show ) { this._closeMenu(m); return false; }
        this._openMenuAt(m, at(button.getBoundingClientRect()).x, align, button);
        return true;
    }

    // Is menu m open?
    menuOpen(m)
    {
        const el = m.el();
        return !!el && el.style.display !== 'none';
    }

    // The menu of toolbar i a button opens — kind: 'options', 'range', 'zoom' (the magnifier's),
    // 'interval' (i: a bar graph's id — one menu for every graph, in toolbar 0's place) → { m: the
    // menu, button: its button, isOpen(): is it open for that button }
    _buttonMenu(kind, i)
    {
        const _of = (m, button) => ({ m, button: this.byId(button), isOpen: () => this.menuOpen(m) });
        switch( kind ) {
            case 'options': return _of(this._optionsMenu(i), `bo_${i}`);
            case 'range':   return _of(this._rangeMenu(i), `by_${i}`);
            case 'zoom':    return _of(this._zoomMenu(i), `bz_${i}`);
            case 'interval': { const m = this._intervalMenu(0); return { ..._of(m, `bd-${i}`), isOpen: () => this.menuOpen(m) && m.el()._graphId === i }; }
        }
    }

    // The menu of kind of toolbar i (_buttonMenu) opened, or closed: under its button
    // (_showButtonMenu)
    openButtonMenu(kind, i, show = true)
    {
        if( kind === 'options' ) return this.menuSetVisibility(i, show);
        const { m, button } = this._buttonMenu(kind, i);
        if( kind === 'interval' && m.el() && show ) m.el()._graphId = i;
        this._showButtonMenu(m, button, show);
    }

    // Listeners of the menus of toolbar i's buttons and their submenus
    initButtonMenus(i)
    {
        for( const kind of ['options', 'range', 'zoom'] ) this._listenMenu(this._buttonMenu(kind, i).m);
    }

    // The menu of kind of toolbar i (_buttonMenu) opened and closed by its button (the options'
    // chevron, the range's, the magnifier): one way for them all, bistable. Its gesture opens
    // it, or closes it if it was open as the button was pressed (read then: the menu, losing the
    // focus to the button, closes on its own before the gesture is known, whenFocusLeaves). The
    // gesture — how: a click (double: what a double-click does, Chart.hecUi.clicks — none: the
    // click acts at once), or a long press ('long': Chart.hecUi.longPress — the button's click its own)
    listenMenuButton(button, kind, i, { double, long } = {})
    {
        if( !button ) return;
        const isOpen = () => this._buttonMenu(kind, i).isOpen();
        button.addEventListener('pointerdown', () => { button._menuWasOpen = isOpen(); });
        const _toggle = () => { const _was = button._menuWasOpen ?? isOpen(); button._menuWasOpen = undefined; this.openButtonMenu(kind, i, !_was); };
        if( long ) Chart.hecUi.longPress(button, _toggle);
        else if( double ) Chart.hecUi.clicks(button, _toggle, double);
        else button.addEventListener('click', _toggle, false);
    }

    // A menu button's chevron (svg.hec-chevron — none: nothing) turned over while its menu is
    // open (listenMenuButton)
    _turnChevron(button, open)
    {
        const _chevron = button?.querySelector('svg.hec-chevron');
        if( _chevron ) _chevron.style.transform = open ? 'scale(1,-1)' : 'scale(1,1)';
    }

    // --------------------------------------------------------------------------------------
    // Keyboard navigation in the menus
    // --------------------------------------------------------------------------------------

    // Shared keyboard navigation for any open floating menu (entity selector dropdown,
    // entity curve menu, options menu) — Escape closes, ArrowUp/ArrowDown move the highlight,
    // → opens the highlighted line's submenu (never an action), Enter activates the
    // highlighted item (or a menu's only one) and goes on through the menus of one line that
    // opens a submenu (_throughOneChoice). This is purely menu
    // navigation, the same regardless of what the menu actually contains — any
    // menu-specific business logic (e.g. the entity selector's wildcard/multi-select/
    // already-selected handling, or the entity curve menu's default/active-type bolding)
    // stays with the caller, hooked in via the optional callbacks rather than living inside
    // this function. Never touches fontWeight anywhere — that's business state, not
    // navigation state.
    //   menuEl        — the menu container to read visible <a> items from
    //   onClose()     — called after Escape closes+clears the menu; caller does its own
    //                   extra cleanup on top (e.g. clearing the selector's text field)
    //   onEnter(sel)  — called instead of the default sel.click() if provided; return true
    //                   to signal "handled, don't also click" (used by the entity selector
    //                   for a wildcard), or false/undefined to let
    //                   the default click still happen
    //   onHighlight(el) — called with the newly highlighted item after ArrowUp/ArrowDown,
    //                   whether it just appeared (first press) or moved. This is still
    //                   generic menu behavior — the menu already knows which item is
    //                   highlighted — only the entity selector currently uses it, to preview
    //                   what an ambiguous friendly name actually resolves to before the user
    //                   commits, but nothing here is specific to that use.
    menuKeyDown(event, menuEl, { onClose, onEnter, onHighlight } = {}) {
        if( !['ArrowDown', 'ArrowUp', 'ArrowRight', 'Enter', 'Escape'].includes(event.key) ) return;
        if( !menuEl || menuEl.style.display === 'none' ) return;

        if( event.key === 'Escape' ) {
            event.preventDefault();
            // Clears the keyboard-navigation highlight only (background + selected
            // marker) — never fontWeight, which is menu-specific business state (e.g. the
            // entity curve menu's "bold = currently active type") set by the caller, not by
            // this generic navigation logic, and must survive closing/reopening the menu.
            for( let _a of menuEl.getElementsByTagName('a') ) {
                _a.style.background = '';
                delete _a.dataset.selected;
            }
            menuEl.style.display = 'none';
            onClose?.();
            return;
        }

        const _visible = this.shownLines(menuEl);
        if( !_visible.length ) return;

        if( event.key === 'Enter' ) {
            event.preventDefault();
            // (a menu of one choice: Enter takes it, no arrow needed — see _onlyLine)
            const _sel = menuEl.querySelector('a[data-selected]') ?? this._onlyLine(menuEl);
            if( !_sel ) return;
            if( onEnter?.(_sel) ) return;
            // (on through every submenu it opens holding one line that opens another, down to
            // one that acts or offers several — _throughOneChoice: set by the user, what's wanted
            // nearly always, ← going back)
            this._throughOne = true;
            try { _sel.click(); } finally { this._throughOne = false; }
            return;
        }

        // → : the submenu of the line highlighted opened, one level — never an action (set by
        // the user: the arrows move in the cascade, only Enter acts)
        if( event.key === 'ArrowRight' ) {
            const _sel = menuEl.querySelector('a[data-selected]');
            if( _sel?.dataset.opens && _sel.style.background ) { event.preventDefault(); _sel.click(); }
            return;
        }

        // ArrowDown / ArrowUp
        event.preventDefault();
        const _next = this._navigateMenuArrowKey(_visible, event.key);
        // (a line under the mask at the page's bottom — see followAnchor — scrolled above it)
        _next.style.scrollMarginBottom = ( menuEl._maskBelow ?? 0 ) + 'px';
        _next.scrollIntoView({ block: 'nearest' });
        onHighlight?.(_next);
    }

    // --------------------------------------------------------------------------------------
    // Menu navigation and the entities they act on
    // --------------------------------------------------------------------------------------

    // Generic menu-opening action, shared by the menus (entity selector dropdown, entity
    // curve menu, options menu): makes the menu visible, applies the position its caller
    // already computed (each menu's own placement logic — above/below, anchored to a
    // button or an input, or at pointer coordinates — stays with the caller, since that
    // part genuinely differs), clears any leftover navigation highlight (background only)
    // from a previous use of this same menu, and clamps the result to the viewport. Never
    // touches selected — that's entirely business logic: each menu's own caller decides
    // whether to pre-select an option (and mark it selected) as part of populating the
    // menu's content, before this function is even called.
    //   align — 'left' (default), 'center', or 'right': the caller passes `left` as the
    //           point to align against (the anchor's left edge, center, or right edge,
    //           whichever makes sense for it) — center/right shift the menu natively via
    //           CSS transform, same mechanism already used for showMessage, so there's
    //           no need to measure the menu's rendered width and recompute afterward.
    // The positioned parent of the menus of toolbar i: the toolbar, or on a card without any
    // entity selector, their own (menusOnlyHtml)
    // The box el is placed in (CSS: its nearest positioned ancestor's — read whether el is
    // shown or not, as its offsetParent can't be while it's hidden), else the page's
    _placedIn(el)
    {
        for( let p = el?.parentElement; p; p = p.parentElement )
            if( getComputedStyle(p).position !== 'static' ) return p.getBoundingClientRect();
        return { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    }

    menuParent(i)
    {
        return this.byId(`tb_${i}`) ?? this.byId(`hm_${i}`);
    }

    // A menu shown. x: where on the page its side align goes (null: where it is);
    // width: the menu's set (px) — a field's list: as wide as its field, the field's width
    // its list's lines' (see CardToolbar's layout, the field's _wantWidth) —; none: its own.
    // from: what opened it — a field, a button, a line of a menu (a submenu), an element pressed
    // at y (a curve's label, a graph's handle: a long press) —, its place: see _fitMenuHeight
    openMenu(menuEl, x, align = 'left', width, from = null, y = null) {
        // (when: a pointer put down out of it before, not closing it — _closeWhenPointedOut)
        menuEl._openedAt = performance.now();
        // (unfolded only as it opens — a menu already open, shown again — its field's focus then
        // its click, a key typed in it, a choice shown —, never unfolded a second time)
        const _opening = menuEl.style.display !== 'block';
        if( width !== undefined ) Object.assign(menuEl.style, { boxSizing: 'border-box', width: width + 'px' });
        // (a curve's tooltip closes: a menu opened is never under it)
        for( const g of this.graphs ?? [] ) g.chart?.hecEndTooltip();
        menuEl.style.display = 'block';
        menuEl.style.clipPath = '';
        menuEl.style.transform = align === 'center' ? 'translateX(-50%)' : align === 'right' ? 'translateX(-100%)' : '';
        for( let _a of menuEl.getElementsByTagName('a') ) { _a.style.background = ''; _a.style.backgroundImage = ''; }
        this._hoverLines(menuEl);
        this._fitMenuToSubmenus(menuEl);
        this._containScroll(menuEl);
        // (what opened it, its place from it — the point pressed on it, too —, kept as it moves: _placeMenu;
        // and the menu it's in)
        const _box = from?.closest('[data-card-menu]');
        menuEl._from = from;
        menuEl._fromX = x == null ? null : x - ( from?.getBoundingClientRect().left ?? 0 );
        menuEl._fromY = y === null || !from ? null : y - from.getBoundingClientRect().top;
        menuEl._fromMenu = _box ?? null;
        menuEl._zoneEl = _box?._zoneEl ?? from ?? menuEl;
        this._placeMenu(menuEl);
        if( _opening ) this._unfold(menuEl);
    }

    // Every menu open placed again — the display changed: the card laid out again (CardToolbar
    // resize: a tablet turned, a window resized), the window's height alone (watchLayout)
    // — by the way it opened: its width (an entity
    // selector's list: its field's, as it opens — openSelectorList), its place (_placeMenu), then
    // its submenus', in the order of its cascade (fitCascade)
    placeOpenMenus()
    {
        for( const root of this._this.querySelectorAll('[data-card-menu]') ) {
            if( root.style.display !== 'block' || root._root ) continue;
            const _list = /^es_(\d+)$/.exec(root.id);
            if( _list ) this.openSelectorList(+_list[1]);
            else { this._fitMenuToSubmenus(root); this._placeMenu(root); }
            for( const box of ( root._cascade ?? [] ).slice(1) ) this._placeMenu(box);
            if( root._cascade?.length > 1 ) this.fitCascade(root);
        }
    }

    // The card laid out again (resize) whenever what its layout is measured from changes: its size,
    // the window's (a large or a small screen; its height alone, for the menus open), its text's — a font
    // of the theme changed, one loaded: the width of a text nobody sees (one of the moments of
    // ARCHITECTURE.md, *What is done seldom*). → stops watching
    watchLayout()
    {
        const _main = this.byId('maincard'), _text = document.createElement('span');
        _text.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;pointer-events:none';
        _text.textContent = 'Mmmmmiiiii0123456789';
        _main.appendChild(_text);
        const _seen = new ResizeObserver(() => this.resize());
        for( const el of [_main, _text] ) _seen.observe(el);
        let _raf = null;
        const _again = () => { cancelAnimationFrame(_raf); _raf = requestAnimationFrame(() => this.resize()); };
        window.addEventListener('resize', _again);
        document.fonts?.addEventListener('loadingdone', _again);
        return () => {
            cancelAnimationFrame(_raf);
            _seen.disconnect();
            _text.remove();
            window.removeEventListener('resize', _again);
            document.fonts?.removeEventListener('loadingdone', _again);
        };
    }

    // A menu placed (openMenu, and again when its width changes: _refitMenu) — the one way: kept
    // on the screen sideways (clampToViewport), its side and height (_fitMenuHeight)
    _placeMenu(menuEl)
    {
        if( menuEl._fromX !== null ) menuEl.style.left = ( menuEl._from?.getBoundingClientRect().left ?? 0 ) + menuEl._fromX - this._placedIn(menuEl).left + 'px';
        Chart.hecUi.clampToViewport(menuEl, this.byId('maincard'));
        this._fitMenuHeight(menuEl);
        menuEl._followed?.();
    }

    // A menu's side and height — set by the user: every menu and submenu alike, the entity
    // selector's lists the model. It opens from what opened it (openMenu: from) — under it or
    // over it: a field, a button; at the point pressed on it (y); a submenu, from its line of a
    // menu, level with it: down from its top or up to its bottom —, over when there's less room
    // under it than it needs and than over it; never above the menu it's opened from, never
    // taller than the room on its side of its zone — its cascade's, the zone of what opened the
    // first menu (_zoneEl, the one followAnchor keeps it in: the screen shown less what covers
    // it, a sticky toolbar not holding that) —, nor than MENU_MAX_HEIGHT_VH of the window: its
    // lines scroll past that, natively, the page kept still (_containScroll). Opened over, it's
    // placed by its bottom: its lines filtered, it stays on what opened it
    _fitMenuHeight(menuEl)
    {
        Object.assign(menuEl.style, { boxSizing: 'border-box', maxHeight: '', overflowY: 'auto' });
        const from = menuEl._from, z = this._zoneOf(menuEl._zoneEl)(), r = menuEl.getBoundingClientRect();
        if( menuEl._fromMenu ) z.top = Math.max(z.top, menuEl._fromMenu.getBoundingClientRect().top);
        const f = from?.getBoundingClientRect() ?? r;
        const _y = menuEl._fromY === null ? null : f.top + menuEl._fromY, _line = !!menuEl._fromMenu && menuEl._fromMenu !== from;
        const _down = _y ?? ( _line ? f.top : f.bottom ), _up = _y ?? ( _line ? f.bottom : f.top );
        const _need = Math.min(menuEl.scrollHeight + r.height - menuEl.clientHeight, window.innerHeight * MENU_MAX_HEIGHT_VH / 100);
        const _roomDown = z.bottom - _down, _roomUp = _up - z.top;
        const _below = _roomDown >= _need || _roomDown >= _roomUp;
        menuEl.style.maxHeight = Math.max(0, Math.min(_need, _below ? _roomDown : _roomUp)) + 'px';
        const p = this._placedIn(menuEl);
        if( _below ) Object.assign(menuEl.style, { bottom: '', top: ( _down - p.top ) + 'px' });
        else Object.assign(menuEl.style, { top: '', bottom: ( p.bottom - _up ) + 'px' });
    }

    // Menu box el unfolded as it opens (_UNFOLD_MS): from its top, faded in — its clip-path
    // reached as it is then (the part past its zone masked: followAnchor), never its place
    _unfold(el)
    {
        if( !el.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ) return;
        el.animate([{ clipPath: 'inset(0 0 100% 0)', opacity: 0 }, { opacity: 1 }], { duration: _UNFOLD_MS, easing: 'ease-out' });
    }

    // The lines of menu box el highlighted under a pointer (Chart.hecUi.hover: a mouse, a pen,
    // a finger), lighter than the keyboard's (_LINE_HOVER_TINT) — its own lines, never a
    // submenu's over it — once per box
    _hoverLines(el)
    {
        if( el._hoverListened ) return;
        el._hoverListened = true;
        const _set = a => {
            if( el._hovered === a ) return;
            if( el._hovered ) el._hovered.style.backgroundImage = '';
            el._hovered = a;
            if( a ) a.style.backgroundImage = _LINE_HOVER_TINT;
        };
        Chart.hecUi.hover(el, () => {}, () => _set(null), e => {
            const _a = e.target.closest?.('a');
            _set(_a && _a.closest('[tabindex]') === el ? _a : null);
        });
    }

    // A menu's box (menuEl) never scrolls the page: a wheel or a finger moving over it scrolls its
    // list as far as it goes, never past it — the page scrolled would carry the menu's opener
    // away, and the menu, following it, close (followAnchor). Every menu and submenu, once.
    // (A finger's move is its touch event's: a pointer event can't keep the page still)
    _containScroll(menuEl)
    {
        if( menuEl._scrollContained ) return;
        menuEl._scrollContained = true;
        menuEl.dataset.cardMenu = '';
        menuEl.style.overscrollBehavior = 'contain';
        // (its list at its end that way — dy > 0: down —, an event of a box of its own (a
        // submenu inside it) left to that box)
        const _mine = e => e.target?.closest?.('[data-card-menu]') === menuEl;
        const _atEnd = dy => dy < 0 ? menuEl.scrollTop <= 0 : menuEl.scrollTop + menuEl.clientHeight >= menuEl.scrollHeight - 1;
        menuEl.addEventListener('wheel', e => { if( _mine(e) && _atEnd(e.deltaY) ) e.preventDefault(); }, { passive: false });
        let _y = null;
        menuEl.addEventListener('touchstart', e => { _y = e.touches[0]?.clientY ?? null; }, { passive: true });
        menuEl.addEventListener('touchmove', e => {
            const y = e.touches[0]?.clientY;
            if( !_mine(e) || _y === null || y === undefined ) return;
            const dy = _y - y;
            _y = y;
            if( _atEnd(dy) && e.cancelable ) e.preventDefault();
        }, { passive: false });
    }

    // A menu's width: its ideal one — what its cascade flattened needs for every path through
    // it (flatWidths, _cascadeNode: the lines it opens submenus from, then the box a path ends
    // in) —, within the room there is. Set when the menu opens (with what it shows then), so it keeps its width. With
    // no room for that (a small card or screen: menuEl.dataset.cramped), the menu takes
    // the room there is, opens with no submenu (its lines read first), and a submenu opened
    // leaves a strip of its lines (_menuStrip). A menu's lines open the submenus
    // `${line id}_sub`, its siblings
    _fitMenuToSubmenus(menuEl)
    {
        // (a menu without submenus, not one itself: as built)
        const _hasSubs = this._menuLines(menuEl).some(a => this._submenuOf(a));
        if( !_hasSubs && !menuEl.dataset.room ) return;
        menuEl.dataset.minWidth ??= parseFloat(menuEl.style.minWidth) || 0;
        // (its widths with its border: never wider than the room, border included)
        menuEl.style.boxSizing = 'border-box';
        const _room = Math.min(this._menuRoom(), +menuEl.dataset.room || Infinity);
        const _need = Math.max(+menuEl.dataset.minWidth, _hasSubs ? flatWidths(this._cascadeNode(menuEl)).all : 0);
        // (never rounded down: a line cut by a part of a px)
        menuEl.style.maxWidth = _room + 'px';
        menuEl.style.minWidth = Math.min(_need, _room) + 'px';
        menuEl.dataset.cramped = _need > _room ? '1' : '';
    }

    // The room a menu has: the card's width, within the screen's
    _menuRoom()
    {
        return Math.min(this.cardWidth() || Infinity, document.documentElement.clientWidth || Infinity);
    }

    // A box's width as it would be on its own (_ownWidth); one holding a field — Add ▸, Entity ▸
    // —: as wide as its list's names whole, the field's _wantWidth
    _boxNaturalWidth(box)
    {
        return Math.max(this._ownWidth(box), [...box.querySelectorAll('input')].reduce((w, i) => Math.max(w, i._wantWidth?.() ?? 0), 0));
    }

    // The cascade of menuEl, as flatWidths reads it: each box its width (_boxNaturalWidth) when it
    // holds a line that opens nothing (a path ends there), and its lines opening a submenu, each
    // with that submenu's, beside the box's widest line — at any depth. A lazy line's submenu
    // (data-lazy — Add ▸, Entity ▸: filled when it opens) counted only while it's open — set by
    // the user: the menu as wide as its other lines, widened while it's in use (_refitMenu)
    _cascadeNode(menuEl)
    {
        return this._laidOut(menuEl, () => {
            const _lines = this._menuLines(menuEl);
            const _subs = _lines.filter(a => this._submenuOf(a) && ( !a.dataset.lazy || this._submenuOf(a).style.display !== 'none' ));
            const _widest = maxOf(_lines.map(a => this._lineTextWidth(a)));
            // (a path ends here: a line opening nothing — or none opening anything, a box of a
            // field only)
            const _counted = _lines.filter(a => !a.dataset.lazy || this._submenuOf(a)?.style.display !== 'none');
            return { own: !_subs.length || _subs.length < _counted.length ? this._boxNaturalWidth(menuEl) : null,
                     lines: _subs.map(a => ({ w: _widest, sub: this._cascadeNode(this._submenuOf(a)) })) };
        });
    }

    // What a submenu leaves of its menu's lines, at least: the start of their text, the width
    // of two wide characters ('MM', in the line's font) — in a proportional font, two of them
    // at least, two and a half or three most often; a field's: of its input (a box without
    // lines: nothing)
    _menuStrip(menuEl)
    {
        return this._measuredOnce(menuEl, '_strip', () => Math.max(0, maxOf(this._stripLines(menuEl).map(a => this._lineStart(a) + this._wideChars(a, 2)))));
    }

    // Where a line's text starts, from the line's left edge: after its left padding and a
    // symbol (lead) — a field's: its input's text
    _lineStart(line)
    {
        const _in = line.querySelector('input');
        if( _in ) return _in.getBoundingClientRect().left - line.getBoundingClientRect().left + ( parseFloat(getComputedStyle(_in).paddingLeft) || 0 );
        const _text = document.createTreeWalker(line, NodeFilter.SHOW_TEXT).nextNode();
        if( !_text ) return 0;
        const _range = document.createRange();
        _range.setStart(_text, 0);
        _range.setEnd(_text, 0);
        return _range.getBoundingClientRect().left - line.getBoundingClientRect().left;
    }

    // The width of n wide characters ('M') in line's font — its input's for a field —, measured
    // once per font, fonts loaded (a menu's lines share theirs: measured for each, line after line, the page
    // laid out again each time — seconds for a list of thousands)
    _wideChars(line, n)
    {
        const _el = line.querySelector('input') ?? line, _key = `${n}|${this.fontKey(_el)}`;
        const _known = ( this._wideCharsByFont ??= new Map() ).get(_key);
        if( _known !== undefined ) return _known;
        const _w = this.textWidths(['M'.repeat(n)], _el)[0];
        this._wideCharsByFont.set(_key, _w);
        return _w;
    }

    // The widths of texts (px), written as in element of (its font, its letter spacing; none: the
    // card's), each on one line — every text measured in one layout. The card's one way to
    // measure a text. (In a box of no size that hides what goes past it: the texts — a list of
    // thousands, as wide as the widest, as tall as all of them — never make the card nor the
    // page larger, even for the time of the measure: Safari on iOS kept the page that large)
    textWidths(texts, of = null)
    {
        const _host = this.byId('maincard');
        if( !_host ) return texts.map(() => 0);
        const _box = document.createElement('div'), m = document.createElement('div');
        _box.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:0;height:0;overflow:hidden';
        m.style.cssText = 'position:absolute;left:0;top:0;width:max-content;white-space:nowrap';
        if( of ) { const cs = getComputedStyle(of); for( const k of _FONT_PROPS ) m.style[k] = cs[k]; }
        for( const t of texts ) { const d = document.createElement('div'); d.style.width = 'max-content'; d.textContent = t; m.appendChild(d); }
        _box.appendChild(m);
        _host.appendChild(_box);
        // (as laid out: never as shown at the moment — a dialog growing as it opens, scaled)
        const _w = [...m.children].map(d => Math.ceil(parseFloat(getComputedStyle(d).width) || 0));
        _box.remove();
        return _w;
    }

    // A menu's lines shown, and the submenu a line opens
    _menuLines(menuEl)
    {
        return [...menuEl.children].filter(a => a.tagName === 'A' && a.style.display !== 'none');
    }
    // (and its fields' lines: what a box over it leaves of each, see _menuStrip)
    _stripLines(menuEl)
    {
        return [...menuEl.children].filter(a => ( a.tagName === 'A' || a.tagName === 'LABEL' ) && a.style.display !== 'none');
    }
    _submenuOf(line)
    {
        return line.id ? line.parentNode?.parentNode?.querySelector(`#${line.id}_sub`) : null;
    }

    // A line's width up to its text's end (its first n characters) — what's before the text
    // with it: its left padding, a symbol (lead) —, and a gap after its whole text
    _lineTextWidth(line, n = Infinity)
    {
        // (a field's line: its strip, whatever n — a box over it covers what's typed but its start)
        if( line.querySelector('input') ) return this._lineStart(line) + this._wideChars(line, 2);
        const _text = document.createTreeWalker(line, NodeFilter.SHOW_TEXT).nextNode();
        if( !_text ) return 0;
        // (its whole text, a line opening a submenu: as it shows while it's open — in bold, wider;
        // see openInCascade)
        const _weight = line.style.fontWeight, _bold = n === Infinity && !!this._submenuOf(line);
        if( _bold ) line.style.fontWeight = 'bold';
        try {
            const _range = document.createRange();
            _range.setStart(_text, 0);
            _range.setEnd(_text, Math.min(n, _text.length));
            // (its first characters: no more — a box over it starts right after; its whole text: a gap)
            return _range.getBoundingClientRect().right - line.getBoundingClientRect().left + ( n === Infinity ? LINE_TEXT_GAP_EM * emOf(line) : 0 );
        } finally { if( _bold ) line.style.fontWeight = _weight; }
    }

    // A menu's or a submenu's own width (px): its lines whole (max-content), its minimum width as
    // built — never the width the browser gave it where it is (its room cut by the edge it's
    // right-aligned on, its lines then wrapped or cut). The one measure of every menu's width
    _ownWidth(el)
    {
        return this._laidOut(el, () => {
            const _s = el.style, _w = _s.width;
            _s.width = 'max-content';
            try { return el.getBoundingClientRect().width; } finally { _s.width = _w; }
        });
    }

    // fn() run with el laid out at its own width — shown (hidden from sight) if it isn't,
    // its own minimum width (as built) rather than the one a fit gave it — then put back
    _laidOut(el, fn)
    {
        const _s = el.style;
        el.dataset.minWidth ??= parseFloat(_s.minWidth) || 0;
        const _saved = { display: _s.display, visibility: _s.visibility, left: _s.left, transform: _s.transform, minWidth: _s.minWidth, maxWidth: _s.maxWidth };
        if( _s.display === 'none' ) Object.assign(_s, { visibility: 'hidden', display: 'block', left: '0px', transform: '' });
        Object.assign(_s, { minWidth: el.dataset.minWidth + 'px', maxWidth: '' });
        try { return fn(); } finally { Object.assign(_s, _saved); }
    }

    // Opens a submenu over its menu, level with the item that opens it, its right edge on the
    // menu's right edge — so it takes no room beside the menu — and, like every menu
    // (openMenu), kept within the card and the viewport. The submenu must share the menu's
    // positioned parent (both are its children).
    // Its own width; the cascade then fitted (fitCascade): the room it lacks taken from the
    // boxes over it, its lines cut ('…') only when they can give no more
    openSubmenu(subEl, itemEl)
    {
        const _menu = itemEl.offsetParent;
        // (its own width — the cascade fitted after, fitCascade)
        subEl.dataset.room = this._menuRoom();
        // (from its line: level with it, down or up — _fitMenuHeight)
        this.openMenu(subEl, _menu.getBoundingClientRect().right, 'right', undefined, itemEl);
    }

    // The lines shown in menu box menuEl, its lists' included
    shownLines(menuEl)
    {
        return Array.from(menuEl.getElementsByTagName('a')).filter(a => a.style.display !== 'none');
    }

    // The one line of menu box menuEl that can be chosen — shown, not greyed —, else null (none,
    // or several: the arrows choose)
    _onlyLine(menuEl)
    {
        const _lines = this.shownLines(menuEl).filter(a => a.getAttribute('aria-disabled') !== 'true');
        return _lines.length === 1 ? _lines[0] : null;
    }

    _navigateMenuArrowKey(visible, key)
    {
        // Shared ArrowUp/ArrowDown wraparound highlight logic for the entity curve menu
        // (et_N), the entity selector dropdown (es_N), and the options menu (eo_N) — moves
        // the highlighted <a> to the next/previous visible item, wrapping at either end.
        // Only ever touches the navigation highlight (background + selected marker) —
        // never fontWeight, which is menu-specific business state (e.g. the entity type
        // menu's "bold = default/currently active type", or the selector's wildcard-match
        // bolding) set by the caller, not by this generic navigation logic.
        const _cur = visible.find(a => a.dataset.selected);
        // The entity curve menu marks its default/active option with selected right when
        // the menu opens (see showEntityCurveMenu), before any key is pressed — no blue
        // highlight is shown yet at that point. So selected alone doesn't mean "there's
        // already a highlight to move from" — check the highlight itself (background) too.
        // The very first arrow key press makes the highlight appear at that starting
        // position instead of moving away from it; only once it's actually showing does a
        // further press move it to the next/previous item.
        let _next;
        if( !_cur || !_cur.style.background ) {
            _next = _cur || (key === 'ArrowDown' ? visible[0] : visible[visible.length - 1]);
        } else {
            const _i = visible.indexOf(_cur);
            _next = key === 'ArrowDown' ? (visible[_i + 1] || visible[0]) : (visible[_i - 1] || visible[visible.length - 1]);
            _cur.style.background = '';
            delete _cur.dataset.selected;
        }
        _next.style.background = _LINE_KEYBOARD_TINT;
        _next.dataset.selected = '1';
        return _next;
    }

}
