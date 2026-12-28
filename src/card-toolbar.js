// The card's HTML: its toolbar and menus' entries, the entity selector (with wildcards), the
// interval selector of bar graphs, and their layout as the card resizes. Part of
// HistoryCardState (added to it in history-explorer-card.js).

import { i18n } from "./languages.js";
import { BAR_INTERVALS } from "./history-options.js";
import { MENU_BOX_STYLE, MENU_Z, curveMenuHtml, intervalMenuHtml, optionsMenuHtml, zoomMenuHtml, rangeMenuHtml, magnifierSvg, realTimeSvg, sourceSvg, HEADER_BOTTOM } from "./card-menus.js";
import { perf } from "./card-perf.js";
import { seriesOfGraphs } from "./history-series.js";
import { maxOf } from "./history-arrays.js";
import { saveFile, fileTime } from "./history-csv-exporter.js";
import { copyToClipboard } from "./clipboard.js";
import { fromYaml } from "./history-yaml.js";
const moment = window.HXLocal_moment;
const Chart = window.HXLocal_Chart;

const BUTTON_STYLE = 'margin:0px;border:0px solid black;color:inherit;background-color:#00000000';
// The range's width at most on its button: its whole name, or its short form
const RANGE_WIDTH = { whole: '6.25em', short: '3.75em' };
// The room left between the date and the range (px): for a form of theirs to fit, and to go back
// to a longer one (a hysteresis: no flicker at the edge)
const FORM_ROOM_PX = 10, FORM_BACK_ROOM_PX = 20;
// The room around the entity selector's field (px): the gap to each of its two buttons; the padding
// on each side of the three between the date and the range — none on a line of their own
const FIELD_GAP_PX = 1, FIELD_PAD_PX = 10;
// The chevron of a button opening a menu (the options', the range's): turned over while its
// menu is open (_showButtonMenu)
const CHEVRON_SVG = '<svg class="hec-chevron" width="18" height="18" viewBox="0 0 24 24" style="vertical-align:middle;"><path fill="var(--primary-text-color)" d="M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z" /></svg>';

// How far under a button what it does is said (px — showMessage puts a text 16 px over its point)
const TIP_BELOW_PX = 20;

// The toolbar's time buttons, its left part (#dl_N's content): '<', the date, '>' — the
// card's and the info panel's. (Side by side, '<' and '>' in bold, the date's padding
// narrower: about as far from each other as the zoom controls are — see rangeControlsHtml).
// Under the '>', in real time, its mark turning (rt_N: realTimeSvg, as large as the
// magnifiers — a CSS rotation, the browser's compositor's: no work for the page); the '>'
// over it, greyed alone when there's nothing after (showRealTime)
export function timeButtonsHtml(i)
{
    return `<style>@keyframes hec-turn{to{transform:rotate(360deg)}}</style>` +
        `<button id="b1_${i}" style="${BUTTON_STYLE};height:30px;font-weight:bold"><</button>` +
        `<button id="bx_${i}" style="${BUTTON_STYLE};height:30px;padding:1px 5px">-</button>` +
        `<button id="b2_${i}" style="${BUTTON_STYLE};height:30px;font-weight:bold;position:relative">` +
            `<span id="rt_${i}" style="position:absolute;left:50%;top:50%;width:20px;height:20px;margin:-10px 0 0 -10px;pointer-events:none;display:none;animation:hec-turn 2s linear infinite">${realTimeSvg(20)}</span>` +
            `<span id="ra_${i}" style="position:relative">></span></button>`;
}

// The toolbar's zoom controls, its right part (#dr_N's content): the magnifier (and its
// modes' menu, ez_N), the magnifier −, the range selector, the magnifier + (their actions
// swapped by invertZoom; the three of the same size) — the card's and the info panel's
export function rangeControlsHtml(i, invertZoom)
{
    // (side by side, about 10 px apart as they're seen — as the time buttons are: margins
    // between the magnifiers; the selector's text centred — by the browser
    // left of its arrow, it would look too far right, between the magnifier − and the arrow)
    // (each magnifier twice as large under the pointer — a mouse, a pen above the screen, a
    // finger while it presses —, drawn over its neighbours, the layout unchanged, so as to see
    // what is clicked: hec-big, see wireToolbar)
    return `<style>.hec-mag svg{position:relative;z-index:2;transition:transform .12s}.hec-mag.hec-big svg{transform:scale(2)}</style>` +
        `<button id="bz_${i}" class="hec-mag" style="${BUTTON_STYLE};margin-right:4px;height:30px;padding:0;vertical-align:top">${magnifierSvg('xy', undefined, 20)}</button>${zoomMenuHtml(i)}` +
        `<button id="b${invertZoom ? 5 : 4}_${i}" class="hec-mag" style="${BUTTON_STYLE};margin-right:2px;height:30px;padding:0;vertical-align:top">${magnifierSvg('out', undefined, 20)}</button>` +
        // (the range: a button showing it, its chevron after it, opening and closing the menu of
        // the ranges — ey_N, a menu as the card's others, the chevron as the options': a click
        // confirmed single; a double-click, the default range)
        `<button id="by_${i}" style="${BUTTON_STYLE};height:30px;padding:0 2px;white-space:nowrap;vertical-align:top"><span style="display:inline-block;max-width:${RANGE_WIDTH.whole};overflow:hidden;text-overflow:ellipsis;vertical-align:middle;text-align:center"></span>${CHEVRON_SVG}</button>${rangeMenuHtml(i)}` +
        `<button id="b${invertZoom ? 4 : 5}_${i}" class="hec-mag" style="${BUTTON_STYLE};margin-left:5px;height:30px;padding:0;vertical-align:top">${magnifierSvg('in', undefined, 20)}</button>`;
}

export class CardToolbar
{
    // The parameters the controls over the graphs set — a curve's entry's fields: a bar
    // graph's interval (its selector, see setBarInterval). What the card can set is kept, the
    // rest is the YAML's (card-storage.js settableFields): A CONTROL ADDED THAT SETS A
    // PARAMETER DECLARES IT HERE, or the YAML takes it back at the next load
    controlFields()
    {
        return ['interval'];
    }

    // --------------------------------------------------------------------------------------
    // HTML generation
    // --------------------------------------------------------------------------------------

    // TOOLBAR LAYOUT — CSS Grid, layouts A/B/C/D (its parts shared with the info panel:
    // timeButtonsHtml, rangeControlsHtml)
    // The menus of an entity, of a graph and of a bar graph's intervals on a card without an
    // entity selector in its top toolbar, where they otherwise are: their gestures (a
    // long-press on a label, on the ⠿ zone…) open them the same — #hm_0 is their positioned
    // parent, as #tb_0 is with the selector
    menusOnlyHtml()
    {
        return `<div id="hm_0" style="position:relative;height:0;line-height:normal">${curveMenuHtml(0, true)}${intervalMenuHtml(0)}</div>`;
    }

    addUIHtml(tools, selector, bgcol, inputStyle, invertZoom, i)
    {
        let html = '';

        if( (tools || selector) && (this.ui.stickyTools & (1<<i)) ) {
            // (the top one under Home Assistant's header: HEADER_BOTTOM; the bottom one above the
            // room the device keeps at the bottom — a phone's navigation bar, the page under it)
            const threshold = i ? 'bottom:var(--safe-area-inset-bottom, 0px)' : `top:${HEADER_BOTTOM}`;
            html = `<div data-sticky="${i ? 'bottom' : 'top'}" style="position:sticky;${threshold};padding-top:${this.ui.hideHeader ? 0 : 15}px;padding-bottom:10px;margin:-${this.ui.hideHeader ? 0 : 15}px var(--hec-edge) 0;z-index:1;background-color:var(--card-background-color);line-height:0px;">`;
        } else if( tools || selector ) {
            // Always wrap in a div, sticky or not — _footerAnchor()'s walk-up-to-gl's-
            // direct-child loop already targets this wrapper automatically (same mechanism
            // as the sticky case). The spacing margin lives on the wrapper itself (not a
            // <br> sibling), so it's structurally inseparable from the toolbar — a graph
            // being inserted before this whole block can never end up between them.
            // Bottom toolbar: margin-top (space above it); top toolbar: margin-bottom
            // (space below it). 0 when sticky — the wrapper's own padding already covers it.
            html = `<div style="margin:${i ? 8 : 0}px var(--hec-edge) ${i ? 0 : 8}px;">`;
        }

        if( tools || selector ) html += `<div id="tb_${i}" style="position:relative;margin-left:0px;width:100%;min-height:30px;display:grid;grid-template-columns:1fr auto 1fr;grid-template-areas:'dl sl dr';align-items:center;line-height:normal;">`;

        if( tools ) html += `
            <div id="dl_${i}" style="background-color:${bgcol};padding-left:5px;padding-right:5px;grid-area:dl;white-space:nowrap;justify-self:start;">${timeButtonsHtml(i)}
            </div>`;

        if( selector ) html += `
            <div id='sl_${i}' style="display:none;text-align:center;grid-area:sl;justify-self:center;min-width:0;overflow:hidden;">
                <button id="bd_${i}" style="${BUTTON_STYLE};flex:none;height:30px"></button>
                <input id="b7_${i}" ${inputStyle} autoComplete="off"/>
                <div id="es_${i}" tabindex="0" style="${MENU_BOX_STYLE};box-sizing:border-box;z-index:${MENU_Z + 1}"></div>
                <div id="es_${i}_series" tabindex="0" style="${MENU_BOX_STYLE};min-width:180px;z-index:${MENU_Z + 2}"></div>
                ${curveMenuHtml(i, true)}${intervalMenuHtml(i)}
                <button id="bo_${i}" style="${BUTTON_STYLE};flex:none;height:30px">${CHEVRON_SVG}</button>
                ${optionsMenuHtml(i)}
            </div>`;

        if( tools ) html += `
            <div id="dr_${i}" style="background-color:${bgcol};padding-left:5px;padding-right:5px;grid-area:dr;white-space:nowrap;justify-self:end;">${rangeControlsHtml(i, invertZoom)}
            </div>`;

        if( tools || selector ) html += `</div>`;

        html += `<div id='rf_${i}' style="margin-left:0px;margin-top:10px;margin-bottom:0px;width:100%;text-align:center;display:none;line-height:normal;"></div>`;

        if( tools || selector ) html += `</div>`;

        return html;
    }

    // The toolbars' '>': greyed and inactive when there's nothing after the window (a
    // graduation past the present, see _settleWindow); its mark turning under it in real time
    showRealTime()
    {
        for( let i = 0; i < 2; i++ ) {
            const _b = this.byId(`b2_${i}`);
            if( !_b ) continue;
            const _end = !!this.state.nothingAfter;
            _b.disabled = _end;
            _b.style.cursor = _end ? 'default' : '';
            const _a = this.byId(`ra_${i}`), _rt = this.byId(`rt_${i}`);
            if( _a ) _a.style.opacity = _end ? '0.38' : '';
            if( _rt ) _rt.style.display = this.state.autoScroll ? 'block' : 'none';
        }
    }

    // Wires toolbar i's controls (the card has two toolbars, top and bottom; the info panel
    // one, with fewer controls — those it lacks are skipped)
    wireToolbar(i)
    {
        this.byId(`b1_${i}`)?.addEventListener('click', () => this.stepDay(-1), false);
        this.byId(`b2_${i}`)?.addEventListener('click', () => this.stepDay(1), false);
        this.showRealTime();
        this.byId(`b4_${i}`)?.addEventListener('click', this.zoomOut.bind(this), false);
        this.byId(`b5_${i}`)?.addEventListener('click', this.zoomIn.bind(this), false);
        // (the date: a single click opens the calendar, a double-click goes back to real time —
        // Chart.hecUi.clicks; its link's navigation never followed — see entitySelectorEntryClicked)
        const _date = this.byId(`bx_${i}`);
        if( _date ) {
            _date.addEventListener('click', (e) => e.preventDefault(), false);
            Chart.hecUi.clicks(_date, () => this.openCalendar(i), () => this.todayNoReset());
        }
        // (the range: a single click opens or closes the menu of the ranges, a double-click goes
        // back to the default range — Chart.hecUi.clicks, as the magnifier)
        const _range = this.byId(`by_${i}`);
        // (its chevron: opening and closing the menu — listenMenuButton, as the options')
        this.listenMenuButton(_range, 'range', i, { double: () => this.defaultRange() });

        // (a magnifier under the pointer shown twice as large — every pointer: a CSS hover rule
        // would follow the device's primary pointer only, a tablet's pen left out; a pen still
        // or gone out of range: back to its size, moving again: large again — Chart.hecUi.hover)
        for( const id of ['bz', 'b4', 'b5'] ) {
            const b = this.byId(`${id}_${i}`);
            if( b ) Chart.hecUi.hover(b, () => b.classList.add('hec-big'), () => b.classList.remove('hec-big'));
        }
        // (the magnifier: a click toggles the zoom mode, at once — the default range back is the
        // range's double-click, set by the user)
        this.byId(`bz_${i}`)?.addEventListener('click', () => this.toggleZoom(), false);
        // (the magnifier: a long press — or a right click, a pen's button — opens the menu of its
        // modes, ez_N: what the elastic box zooms; another closes it — listenMenuButton, as the others)
        this.listenMenuButton(this.byId(`bz_${i}`), 'zoom', i, { long: true });
        // (the options' chevron: opening and closing their menu — listenMenuButton, as the range's)
        this.listenMenuButton(this.byId(`bo_${i}`), 'options', i);
        // (the entities the selector lists: a click changes them, at once)
        this.byId(`bd_${i}`)?.addEventListener('click', () => this.setRecordedOnly(!this.state.recordedOnly), false);
        this.paintListedButtons();
        for( const [id, text] of [['bd', 'ui.label.entity_source'], ['bo', 'ui.label.card_settings'], ['tf', 'ui.menu.curve_label']] ) this._listenTip(this.byId(`${id}_${i}`), text);
        // A click on the toolbar beside its small buttons — none under it: the one picked
        // (Chart.hecUi.pick: the nearest, unless about halfway between two)
        this.byId(`tb_${i}`)?.addEventListener('click', (e) => {
            if( ![`tb_${i}`, `dl_${i}`, `dr_${i}`].includes(e.target.id) ) return;
            const _buttons = [...this._this.querySelectorAll(`#dl_${i} button, #dr_${i} button`)].filter(b => b.offsetParent);
            const _k = Chart.hecUi.pick(e.clientX, e.clientY, _buttons, e.pointerType || 'mouse');
            if( _k >= 0 ) _buttons[_k].click();
        }, false);
        this.initButtonMenus(i);

        this.bindEntitySelector(i, this.byId(`b7_${i}`));

        this.ui.dateSelector[i] = this.byId(`bx_${i}`);
        this.ui.rangeSelector[i] = this.byId(`by_${i}`);
        this.ui.zoomButton[i] = this.byId(`bz_${i}`);
    }

    // What button el does (text: its translation), said under it while a mouse or a pen hovers it —
    // never a finger, which has no hover —, until it's pressed
    _listenTip(el, text)
    {
        if( !el ) return;
        // (_shown: it's said; _over: said or pressed — nothing more until the pointer has left)
        let _shown = false, _over = false;
        const _hide = () => { if( _shown ) Chart.hecUi.closeMessage(el); _shown = false; };
        Chart.hecUi.hover(el, () => {}, () => { _hide(); _over = false; }, e => {
            if( e.type === 'pointerdown' ) { _hide(); _over = true; }
            if( _over || e.pointerType === 'touch' ) return;
            _shown = _over = true;
            const r = el.getBoundingClientRect();
            this.showMessage(i18n(text), r.left + r.width / 2, r.bottom + TIP_BELOW_PX, 'center', el);
        });
    }

    insertUIHtmlText(i)
    {
        const _in = this.byId(`b7_${i}`);
        if( _in ) _in.placeholder = this.listFieldText();
        const by = this.byId(`by_${i}`);
        if( by ) this.showRangeText(by);
    }

    // The buttons before the entity selectors' fields (#bd_N): what they list (sourceSvg)
    paintListedButtons()
    {
        for( let i = 0; i < 2; ++i ) {
            const b = this.byId(`bd_${i}`);
            if( b ) b.innerHTML = sourceSvg(this.state.recordedOnly);
        }
    }

    // The range's button (by) showing the range (rangeText) before its chevron, its text as wide
    // whatever the range it shows (_keepWidest: the list's, rangeTexts)
    showRangeText(by)
    {
        const _text = by.querySelector('span');
        if( !_text ) return;
        _text.textContent = this.rangeText();
        // (the ranges' names: their language's — told by a day's)
        this._keepWidest(_text, 'range|' + i18n('ui.ranges.day'), () => this.rangeTexts());
    }

    // Element el as wide whatever text it shows of those texts() gives (what: their name —
    // the range's language, the date's format and year): the widest's in its font, the others
    // padded, centered — its max-width at most, past it '…'. Measured once per what and font
    // (fontKey: the fonts loaded too), the texts made only then. Not laid out (the card hidden): its text's width meanwhile
    _keepWidest(el, what, texts)
    {
        const _cs = getComputedStyle(el), _key = this.fontKey(el) + '\n' + what, _known = ( this._widestByKey ??= new Map() );
        let _w = _known.get(_key);
        if( _w === undefined ) {
            _w = maxOf(this.textWidths(texts(), el));
            if( _w > 0 ) _known.set(_key, _w);
        }
        if( !( _w > 0 ) ) return;
        el.style.width = `${Math.ceil(_w + parseFloat(_cs.paddingLeft) + parseFloat(_cs.paddingRight))}px`;
    }

    // What the dates of format fmt are (_keepWidest): the format, the window's year, moment's language
    _datesNamed(fmt)
    {
        return `date|${fmt}|${moment(this.startTime).year()}|${moment.locale()}`;
    }

    // Every date format fmt can write, for the widest of them (_keepWidest): a day of two
    // digits, every month, every day of the week
    _dateTexts(fmt)
    {
        const y = moment(this.startTime).year();
        return Array.from({ length: 12 * 7 }, (_, k) => moment([y, Math.floor(k / 7), 22 + k % 7]).format(fmt));
    }

    resize()
    {
        const w = this.cardWidth();

        if( Math.abs(this.lastWidth - w) > 2 || this._onSmallScreen !== this.smallScreen() ) {
            const _t = performance.now();
            this.lastWidth = w;
            this._onSmallScreen = this.smallScreen();
            // (the time labels' step as the density and the new width allow — setStepSize —, set on
            // each graph before it's drawn at its new size: drawn once with it)
            this.setStepSize(false);
            for( let g of this.graphs ) this.applyTimeAxis(g, false);
            for( let g of this.graphs ) g.chart.resize(undefined, g.graphHeight);
            // (a card crossing NARROW_CARD_PX: its Y labels inside or beside the plot, its text sized)
            this.fitToCardWidth();
            // (a card crossing SMALL_CHART_PX, a window SMALL_SCREEN_PX: its curves' tooltip as there)
            const _tf = Object.values(this.tooltipFields()).join();
            if( this._tooltipFields !== _tf ) { this._tooltipFields = _tf; this.applyTooltipBehaviors(); }
            // (the curves' columns of pixels: worked out again for the new width)
            this.plotWidthChanged();
            // (timed while the performance test records)
            perf.add('card', performance.now() - _t, { step: `resized to ${Math.round(w)} px`, card: this.cid });
        }

        this.resizeSelector();
        // (its menus open placed again, now that it's laid out — the window's height alone
        // changed: watchLayout)
        this.placeOpenMenus();
    }
    // The width of el on one line, unwrapped — exact, never rounded to a pixel: a fraction of one short
    // wraps it
    _naturalWidth(el)
    {
        if( !el ) return 0;
        const pWS = el.style.whiteSpace, pW = el.style.width;
        el.style.whiteSpace = 'nowrap'; el.style.width = 'max-content';
        const nw = el.getBoundingClientRect().width;
        el.style.whiteSpace = pWS; el.style.width = pW;
        return nw;
    }

    // The time window's start shown in a toolbar's date button bxEl, in format fmt
    _showStartDate(bxEl, fmt)
    {
        bxEl.innerHTML = moment(this.startTime).format(fmt);
        this._keepWidest(bxEl, this._datesNamed(fmt), () => this._dateTexts(fmt));
    }

    // The form of toolbar i's date (dl) and range (dr) for its width tbw: the first that fits
    // of the long date and the whole range, the short date and the whole range, the short date
    // and the short range — each shortened only when needed, back to a longer form once it
    // clearly fits (FORM_BACK_ROOM_PX). → the widths of the date and
    // the range in the form chosen, and in the shortest one
    _fitDateForm(i, tbw, dl, dr, bxEl, byEl)
    {
        const _mw = el => this._naturalWidth(el);
        // (measured long, then short)
        if( bxEl && this.i18n._styleDateLong ) this._showStartDate(bxEl, this.i18n._styleDateLong);
        if( byEl ) byEl.style.maxWidth = RANGE_WIDTH.whole;
        const dlwLong = _mw(dl);
        const drwLong = _mw(dr);
        if( bxEl && this.i18n._styleDateShort ) this._showStartDate(bxEl, this.i18n._styleDateShort);
        if( byEl ) byEl.style.maxWidth = RANGE_WIDTH.short;
        const dlwShort = _mw(dl);
        const drwShort = _mw(dr);

        const _forms = [{ need: dlwLong + drwLong, fmt: this.i18n._styleDateLong, range: RANGE_WIDTH.whole, dlw: dlwLong, drw: drwLong },
                        { need: dlwShort + drwLong, fmt: this.i18n._styleDateShort, range: RANGE_WIDTH.whole, dlw: dlwShort, drw: drwLong },
                        { need: dlwShort + drwShort, fmt: this.i18n._styleDateShort, range: RANGE_WIDTH.short, dlw: dlwShort, drw: drwShort }];
        this._toolbarForm ??= [];
        const _prev = this._toolbarForm[i] ?? 0;
        let _k = _forms.findIndex((f, k) => f.need <= tbw - ( k < _prev ? FORM_BACK_ROOM_PX : FORM_ROOM_PX ));
        if( _k < 0 ) _k = _forms.length - 1;
        this._toolbarForm[i] = _k;
        const { fmt, dlw, drw, range } = _forms[_k];
        if( bxEl && fmt ) {
            this.ui.dateFormat = fmt;
            this._showStartDate(bxEl, fmt);
        }
        if( byEl ) byEl.style.maxWidth = range;
        return { dlwNow: dlw, drwNow: drw, dlwShort, drwShort };
    }

    resizeSelector()
    {
        // (the toolbars' side margins: the graphs' own — edgeRoom)
        this.byId('graphlist')?.style.setProperty('--hec-edge', this.edgeRoom() + 'px');
        const w = this.cardWidth();

        for( let i = 0; i < 2; ++i ) {
            const tb = this.byId(`tb_${i}`);
            const dl = this.byId(`dl_${i}`);
            const dr = this.byId(`dr_${i}`);
            const input = this.byId(`b7_${i}`);
            const sl = this.byId(`sl_${i}`);

            const _width = () => tb ? tb.getBoundingClientRect().width : w, tbwNow = _width();
            const bxEl = this.byId(`bx_${i}`);
            // (the range's text, before its chevron: the part shortened)
            const byEl = this._this.querySelector(`#by_${i} span`);
            // (its width its font's now)
            if( byEl ) this.showRangeText(byEl.parentNode);
            const { dlwNow, drwNow, dlwShort, drwShort } = this._fitDateForm(i, tbwNow, dl, dr, bxEl, byEl);

            const totNow = dlwNow + drwNow || 1;
            const dlFrNow = Math.round(dlwNow / totNow * 100), _sides = `${dlFrNow}fr ${100 - dlFrNow}fr`;
            const _lay = (columns, areas) => { if( tb ) Object.assign(tb.style, { gridTemplateColumns: columns, gridTemplateAreas: areas }); };
            const _showField = () => Object.assign(sl.style, { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: FIELD_GAP_PX + 'px' });

            // (a narrow card — even the compact date and range don't fit side by side: each on
            // a line of its own, centered, never wrapped — layout D below)
            const narrow = dlwShort + drwShort > tbwNow - FORM_ROOM_PX;
            // (the range on a line of its own: its whole name)
            if( narrow && byEl ) byEl.style.maxWidth = RANGE_WIDTH.whole;
            for( const [el, side] of [[dl, 'start'], [dr, 'end']] ) if( el )
                el.style.justifySelf = narrow ? 'center' : side;
            // (the entity selector's field: the layout chosen from the width 90 % of its list's
            // lines need — its placeholder's at least —; then as wide as the room there, up to
            // the width every line needs; the lines still too long shortened — fitEntityLines)
            const _lw = this.entityLineWidths();
            const _minW = input ? Math.max(this._placeholderWidth(input), _lw.most) : 0;
            const _maxW = Math.max(_minW, _lw.all);
            const _inputW = room => Math.max(0, Math.floor(Math.min(room, _maxW)));
            // (the menu as wide as the field: its lines fitted to the field when it opens, and
            // as the field changes while it's open)
            const _setInputW = room => {
                Object.assign(input.style, { boxSizing: 'border-box', width: _inputW(room) + 'px', minWidth: '0' });
                this.alignFieldText(i);
                if( this.selectorListOpen(i) ) this.fitEntityLines(i, input.getBoundingClientRect().width);
            };

            // Layout C : no selector — dl, dr, and the info panel's curve menu button (sl): on one line,
            // each side as wide as it needs; else as with a selector: the button on a line of its own
            // (B), a line each (D)
            if( !input || !sl ) {
                if( narrow ) _lay('1fr', "'dl' 'dr' 'sl'");
                else if( totNow + this._naturalWidth(sl) <= tbwNow ) _lay('auto 1fr auto', "'dl sl dr'");
                else _lay(_sides, "'dl dr' 'sl sl'");
                continue;
            }

            // (sl shown first, to be measured)
            if( sl.style.display === 'none' ) _showField();
            const bo = this.byId(`bo_${i}`);
            // (its two buttons and their gaps; the field alone gives way where the room falls short —
            // the date and the zoom buttons' boxes never wrap)
            const _besideW = this._naturalWidth(bo) + this._naturalWidth(this.byId(`bd_${i}`)) + 2*FIELD_GAP_PX;
            const _margins = el => { const cs = el ? getComputedStyle(el) : {}; return ( parseFloat(cs.marginLeft) || 0 ) + ( parseFloat(cs.marginRight) || 0 ); };

            // (the room between the date and the range, the toolbar's middle column centered)
            const roomA = tbwNow - 2*(Math.max(dlwNow, drwNow) + Math.max(_margins(dl), _margins(dr))) - _besideW - 2*FIELD_PAD_PX, _alone = roomA < _minW;
            sl.style.padding = _alone ? '0' : `0 ${FIELD_PAD_PX}px`;

            if( !_alone ) {
                // Layout A : dl | sl | dr on one line
                _lay('1fr auto 1fr', "'dl sl dr'");
                _setInputW(roomA);
            } else {
                // Layout B : dl | dr on line 1, sl on line 2; layout D (a narrow card) : a line each
                if( narrow ) _lay('1fr', "'dl' 'dr' 'sl'");
                else _lay(_sides, "'dl dr' 'sl sl'");
                _setInputW(_width() - _besideW);
            }
        }
    }

    // The width the entity selector's field needs to be read (px): its placeholder's text,
    // in its own font, with its padding and border
    _placeholderWidth(input)
    {
        const cs = getComputedStyle(input), _text = this.textWidths([input.placeholder || ''], input)[0];
        const _box = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((a, k) => a + ( parseFloat(cs[k]) || 0 ), 0);
        return Math.ceil(_text + _box);
    }

    // --------------------------------------------------------------------------------------
    // Toolbar menu entries
    // --------------------------------------------------------------------------------------

    // The history of series ids exported — a curve's, a graph's, every graph's (by default) —,
    // a message at `at` ({ clientX, clientY }) when there's no file (history-csv-exporter.js)
    exportFile(ids = seriesOfGraphs(this.graphs), at)
    {
        this.closeOptionsMenus();

        this.csvExporter.exportFile(this, ids, at);
    }

    // The list of entities ids — what the entity selector knows of each, now — exported to a
    // file (entityRows)
    exportEntities(ids)
    {
        this.closeOptionsMenus();

        this.entitiesExporter.exportFile(this, ids);
    }

    // The YAML of what a menu exports (scope: see CardYaml.yamlText), simplified or complete
    // (full), copied to the clipboard — the clipboard refused (outside a secure context):
    // through a selection —, a message at `at` ({ clientX, clientY }) saying whether it is
    exportYaml(scope, full, at)
    {
        this.closeOptionsMenus();

        const _text = this.yamlText(scope, full);
        this._saveYaml(_text, full);
        const _say = ok => this.showMessage(i18n(ok ? 'ui.menu.yaml_copied' : 'ui.menu.yaml_refused'), at?.clientX, at?.clientY);
        copyToClipboard(_text, this._this).then(_say);
    }

    // YAML text saved to a file — 'History explorer - Simplified - 2026-12-16 10-30.yaml' (full:
    // Complete)
    _saveYaml(text, full)
    {
        saveFile([text], 'text/yaml', `History explorer - ${i18n(full ? 'ui.menu.export_yaml_full' : 'ui.menu.export_yaml_simple')} - ${fileTime(this.askNow())}.yaml`);
    }

    // The card's YAML saved to a file, complete — what's shown now —, before a change of it
    // the user may want undone: an import, a reset (set by the user: a backup, automatically)
    backupYaml()
    {
        this._saveYaml(this.yamlText({ kind: 'card' }, true), true);
    }

    // A YAML file chosen (the browser's own file picker) imported (card-config.js importedCurves):
    // the card's YAML saved first (backupYaml), then its
    // curves added, shown, never saved until the user says so (askKeepShown); a file the card
    // can't read, a message at `at` ({ clientX, clientY }) saying why
    importYaml(at)
    {
        this.closeOptionsMenus();

        const _input = Object.assign(document.createElement('input'), { type: 'file', accept: '.yaml,.yml,text/yaml' });
        _input.addEventListener('change', async () => {
            const _file = _input.files?.[0];
            if( !_file ) return;
            let _config;
            try { _config = fromYaml(await _file.text()); }
            catch( e ) { this.showMessage(`${i18n('ui.menu.yaml_unread')} — ${e.message}`, at?.clientX, at?.clientY); return; }
            const _curves = this.importedCurves(_config);
            if( !_curves.length ) { this.showMessage(i18n('ui.menu.yaml_no_curve'), at?.clientX, at?.clientY); return; }
            this.backupYaml();
            this.importCurves(_curves);
            this.askKeepShown();
        });
        _input.click();
    }

    // The statistics of series ids — a curve's, a graph's, every graph's (by default) —
    // exported for period (STATS_EXPORT_PERIODS — the menu's by default), the period kept as
    // the menu's (setExportStatsPeriod); at: see exportFile
    exportStatistics(period = this.exportStatsPeriod(), ids = seriesOfGraphs(this.graphs), at)
    {
        this.closeOptionsMenus();

        this.setExportStatsPeriod(period);
        this.statsExporter.exportFile(this, ids, at, period);
    }

    // The statistics export menu's period: the one chosen there, else the YAML's
    // (csv.statisticsPeriod)
    exportStatsPeriod()
    {
        return this.state.exportStatsPeriod ?? this.pconfig.exportStatsPeriod;
    }

    // --------------------------------------------------------------------------------------
    // Display interval for accumulating bar graphs
    // --------------------------------------------------------------------------------------

    // Bar graph g's interval button telling its interval (BAR_INTERVALS)
    showBarInterval(g)
    {
        const _label = this._this.querySelector(`#bd-${g.id} span`);
        if( _label ) _label.textContent = this._intervalLabel(g.interval);
    }

    // An interval's name (its BAR_INTERVALS code), as its menu lists it
    _intervalLabel(code)
    {
        const _b = BAR_INTERVALS.find(b => b.code == code);
        return _b ? i18n('ui.interval.' + _b.label) : '';
    }

    // The browser's calendar, under toolbar i's date: the day chosen starts the window shown
    // (showDay), as the date reads; the first day shown preselected, no later than today
    openCalendar(i)
    {
        const _bx = this.byId(`bx_${i}`);
        if( !_bx ) return;
        this.openNativePicker(_bx.parentNode, 'date', _bx.offsetLeft, _bx.offsetTop + _bx.offsetHeight,
                              moment(this.startTime).format('YYYY-MM-DD'), v => this.showDay(v), { max: moment(this.askNow()).format('YYYY-MM-DD') });
    }

    // The browser's own picker of an input of type (date, color), at (left, top) in parent —
    // an invisible input there, one per type, kept —, value preselected (attrs: more of the
    // input's attributes, as max); onPick(value) once one is chosen
    openNativePicker(parent, type, left, top, value, onPick, attrs = {})
    {
        parent._pickers ??= {};
        let _in = parent._pickers[type];
        if( !_in?.isConnected ) {
            _in = parent._pickers[type] = document.createElement('input');
            _in.type = type;
            _in.tabIndex = -1;
            _in.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0';
            _in.addEventListener('change', () => _in._onPick?.(_in.value));
            if( getComputedStyle(parent).position === 'static' ) parent.style.position = 'relative';
            parent.appendChild(_in);
        }
        _in.style.left = left + 'px';
        _in.style.top = top + 'px';
        Object.assign(_in, attrs);
        _in.value = value;
        _in._onPick = onPick;
        // (opened once laid out at its place: a field just added has none yet — Chrome then
        // opens its picker at the page's top left)
        requestAnimationFrame(() => { try { _in.showPicker(); } catch( e ) { _in.focus(); _in.click(); } });
    }

    // The toolbar's date: the time window's start, as long as its room allows (resizeSelector)
    showDate()
    {
        const fmt = this.ui.dateFormat ?? this.i18n._styleDateLong;
        for( const bxEl of this.ui.dateSelector ) if( bxEl ) this._showStartDate(bxEl, fmt);
    }

    // The width of a bar graph's interval selector (px)
    intervalSelectorWidth()
    {
        return this.ui.wideInterval ? 100 : 80;
    }

    // A bar graph's interval button — its interval, a chevron: it opens the interval menu
    // (listenMenuButton, as the range's) — placed by its chart, in its top row (Chart.js
    // hecTopControl)
    createIntervalSelectorHtml(gid, selected)
    {
        return `<button id='bd-${gid}' style="${BUTTON_STYLE};position:absolute;left:0;top:0;width:${this.intervalSelectorWidth()}px;padding:0 2px;white-space:nowrap;background-color:${this.pconfig.closeButtonColor}">` +
            `<span style="display:inline-block;max-width:${this.intervalSelectorWidth() - 22}px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle">${this._intervalLabel(selected)}</span>${CHEVRON_SVG}</button>`;
    }

}
