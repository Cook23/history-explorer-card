
import "../deps/moment.js";
import "../deps/FileSaver.js";
import { HA_ATTRIBUTES, PERIOD_MS } from "./history-series.js";
import { i18n } from "./languages.js";
import { isNumber, numberOf } from "./history-units.js";
import { inTime, EXPORT_ANSWER_MAX_MS } from "./ha-requests.js";

var moment = window.HXLocal_moment;

// --------------------------------------------------------------------------------------
// Helper functions
// --------------------------------------------------------------------------------------

// A file saved — parts (strings), its type (an app naming the file by it, HA Companion, gives
// it its extension), its name: the one way the card saves a file (a CSV, the YAML exported)
export function saveFile(parts, type, name)
{
    saveAs(new Blob(parts, { type: type + ';charset=utf-8' }), name);
}

// A file's name for a time — 'YYYY-MM-DD HH-mm' (no ':' in a file name: it can't hold one
// everywhere)
export function fileTime(t)
{
    return moment(t).format('YYYY-MM-DD HH-mm');
}

function localizeNumber(state, nf) 
{
    if( !nf || !isNumber(state) ) return state;
    return nf.format(numberOf(state));
}

// A cell of the file: nothing for no value (a value of 0 written); a list or an object (an
// attribute's) as JSON; quoted when it holds the separator, a quote or a line break — its
// quotes doubled
function escapeCell(sep, state)
{
    if( state === undefined || state === null ) return '';
    const v = typeof state === 'object' ? JSON.stringify(state) : String(state);
    return v.includes(sep) || v.includes('"') || /[\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
}

// --------------------------------------------------------------------------------------
// What both exports share: the series shown (an attribute's curve: that attribute), the
// spinner while Home Assistant answers, the file saved — each export its own request
// (_request) and its own lines (exportCallback)
// --------------------------------------------------------------------------------------

// The spinner shown over the page while a file is made
function spinOverlay()
{
    const o = document.createElement('div');
    o.style = 'position:fixed;display:block;width:100%;height:100%;top:0;left:0;right:0;bottom:0;background-color:rgba(0,0,0,0.5);z-index:2;backdrop-filter:blur(5px)';
    o.innerHTML = `<svg width="38" height="38" viewBox="0 0 38 38" stroke="#fff" style="position:fixed;left:calc(50% - 20px);top:calc(50% - 20px);"><g fill="none" fill-rule="evenodd"><g transform="translate(1 1)" stroke-width="2"><circle stroke-opacity="0.5" cx="18" cy="18" r="18"/><path d="M36 18c0-9.94-8.06-18-18-18"><animateTransform attributeName="transform" type="rotate" from="0 18 18" to="360 18 18" dur="1s" repeatCount="indefinite"/></path></g></g></svg>`;
    return o;
}

class CSVExporter {

    constructor()
    {
        this.overlay = null;
        this.separator = undefined;
        this.timeFormat = undefined;
    }

    // The series ids — the values curves show: an entity's state, an attribute —, over the
    // window shown; no file — nothing came, or the request failed —: a message at `at`
    // ({ clientX, clientY }) saying which
    exportFile(cardstate, ids, at)
    {
        this.separator = cardstate.pconfig.exportSeparator;
        this.window = [cardstate.startTime, cardstate.endTime];
        this.source = this.sourceOf(cardstate);
        this.timeFormat = cardstate.pconfig.exportTimeFormat;
        this.numberLocale = cardstate.pconfig.exportNumberLocale;

        const l = [...new Set(ids)];
        if( !l.length ) return;

        // (a spinner over the page while it's made)
        this.overlay ??= spinOverlay();
        document.body.appendChild(this.overlay);
        const _none = key => { document.body.removeChild(this.overlay); cardstate.showMessage(i18n(key), at?.clientX, at?.clientY); };
        // (too long, it failed: never asked again by itself, the user told)
        inTime(this._request(cardstate, l), EXPORT_ANSWER_MAX_MS).then(r => Object.values(r).some(x => x.length) ? this.exportCallback(r) : _none('ui.menu.export_none'),
                                         e => { console.error('history-explorer-card: CSV export failed', e); _none('ui.menu.export_failed'); });
    }

    // The numbers' format (exportNumberLocale), or null: as they are
    numberFormat()
    {
        return this.numberLocale ? new Intl.NumberFormat(this.numberLocale, { maximumSignificantDigits: 20 }) : null;
    }

    // A line of the file: its cells, separated
    _line(cells)
    {
        return cells.map(x => escapeCell(this.separator, x)).join(this.separator) + '\r\n';
    }

    // The file of series by entity: its columns' names after the time's, then for each entity
    // its id and its titles, and a line per row — cells(row, titles): its time (ms or a
    // date), then its values, their numbers as the file writes them
    _saveSeries(result, columns, titles, cells)
    {
        const data = [this._line(['Time stamp', ...columns])], nf = this.numberFormat();
        for( const [entity, rows] of Object.entries(result) ) {
            if( !rows.length ) continue;
            const _titles = titles(entity);
            data.push(this._line([entity, ..._titles]));
            for( const r of rows ) {
                const [t, ...values] = cells(r, _titles);
                data.push(this._line([moment(t).format(this.timeFormat), ...values.map(x => localizeNumber(x, nf))]));
            }
        }
        this.save(data);
    }

    // The file saved, its lines data, named as the tooltip's first line: its source — History,
    // Statistics and their period —, then the window: its start, its end (its time alone on
    // the same day) — 'Statistics 1 h - 2026-11-01 00-00 - 2026-11-09 11-15.csv' (no ':' in a
    // file name: it can't hold one everywhere); the spinner removed
    // (a window of one time — the entities' list, as they are now —: that time alone)
    save(data)
    {
        document.body.removeChild(this.overlay);
        const t0 = moment(this.window[0]), t1 = moment(this.window[1]);
        const _end = +t1 === +t0 ? '' : ' - ' + ( t0.isSame(t1, 'day') ? t1.format('HH-mm') : fileTime(t1) );
        saveFile(data, 'text/csv', `${this.source} - ${fileTime(t0)}${_end}.csv`);
    }

}

// --------------------------------------------------------------------------------------
// Export CSV : history DB
// --------------------------------------------------------------------------------------

export class HistoryCSVExporter extends CSVExporter {

    exportFile(cardstate, ids, at)
    {
        this.saveAttributes = cardstate.pconfig.exportAttributes;
        this._hass = cardstate._hass;
        super.exportFile(cardstate, ids, at);
    }

    // (from the cache first, what it lacks asked to Home Assistant — with the attributes, all)
    _request(cardstate, l)
    {
        return cardstate.exportRows('history', l, this.saveAttributes);
    }

    // (the file's source: History)
    sourceOf(cardstate)
    {
        return cardstate.sourceLabel(null);
    }

    exportCallback(result)
    {
        const _attributes = this.saveAttributes ? entity => this._hass.states[entity]?.attributes : () => null;
        this._saveSeries(result, ['State'],
            entity => _attributes(entity) ? ['State', ...Object.keys(_attributes(entity)).filter(a => !HA_ATTRIBUTES.includes(a))] : [],
            (e, titles) => [e.lu * 1000, e.s, ...titles.slice(1).map(a => e.a?.[a])]);
    }

}

// --------------------------------------------------------------------------------------
// Export CSV : statistics DB
// --------------------------------------------------------------------------------------

export class StatisticsCSVExporter extends CSVExporter {

    // (period: the one chosen in the menu — STATS_EXPORT_PERIODS)
    exportFile(cardstate, ids, at, period)
    {
        this.period = period;
        super.exportFile(cardstate, ids, at);
    }

    // (from the cache first, what it lacks asked to Home Assistant)
    _request(cardstate, l)
    {
        return cardstate.exportRows(this.period, l);
    }

    // (the file's source: Statistics and their period)
    sourceOf(cardstate)
    {
        return cardstate.sourceLabel(PERIOD_MS[this.period] ?? 0);
    }

    exportCallback(result)
    {
        this._saveSeries(result, ['State', 'Mean', 'Min', 'Max'], () => [], e => [e.start, e.state, e.mean, e.min, e.max]);
    }

}

// --------------------------------------------------------------------------------------
// Export CSV : the entities' list — what the entity selector knows of each, now
// --------------------------------------------------------------------------------------

export class EntitiesCSVExporter extends CSVExporter {

    // (l: entity ids; the file's time: now)
    _request(cardstate, l)
    {
        const _now = cardstate.askNow();
        this.window = [_now, _now];
        return Promise.resolve(cardstate.entityRows(l));
    }

    // (the file's source: Entities)
    sourceOf(cardstate)
    {
        return i18n('ui.label.source_entities');
    }

    exportCallback(rows)
    {
        const nf = this.numberFormat();
        this.save([['Device', 'Name', 'Entity ID', 'Integration', 'Device class', 'State class', 'Unit', 'State', 'Type'],
                   ...rows.map(r => r.map((v, k) => k === 7 ? localizeNumber(v, nf) : v))].map(l => this._line(l)));
    }

}
