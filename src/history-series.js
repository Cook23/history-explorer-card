// The series a curve shows: an entity's state, or one of its attributes. A series is named
// by its id: the entity id for its state; for an attribute, the entity id, a dot and the
// attribute (an entity id has a single dot: what follows a second one is an attribute) —
// or a sub-attribute: its path, the attribute then, in a dictionary or a list, the key or
// the index of each level (forecast.0.temperature), as mini-graph-card reads it.

// Home Assistant's own attributes: what describes an entity, never a value to show
export const HA_ATTRIBUTES = [
    "entity_id",
    "assumed_state",
    "attribution",
    "custom_ui_more_info",
    "custom_ui_state_card",
    "device_class",
    "editable",
    "emulated_hue_name",
    "emulated_hue",
    "entity_picture",
    "friendly_name",
    "haaska_hidden",
    "haaska_name",
    "icon",
    "initial_state",
    "last_reset",
    "restored",
    "state_class",
    "supported_features",
    "unit_of_measurement",
    "access_token",
    "token",
];

// Attributes that are no value to follow, never offered as a series (seriesAttributes): an
// entity's settings, limits and descriptions — from Home Assistant's domains (its frontend's
// lists, the entities' documentation). Shown in a curve when written in the YAML all the same
const NOT_SERIES_ATTRIBUTES = [
    // display and identity
    "display_precision", "id", "unique_id", "user_id", "device_id", "area_id", "platform", "integration", "configuration_url",
    // the device
    "manufacturer", "model", "model_name", "model_id", "brand", "serial_number", "hw_version",
    // the entity's own state, as its device writes it (LocalTuya)
    "raw_state",
    // an update
    "title", "release_summary", "release_notes", "in_progress",
    // the limits and settings of input_*, number, counter, timer
    "min", "max", "step", "mode", "pattern", "initial", "has_date", "has_time", "restore", "duration",
    // the limits of a thermostat, a humidifier, a light
    "min_temp", "max_temp", "target_temp_step", "min_humidity", "max_humidity", "target_humidity_step",
    "min_mireds", "max_mireds", "min_color_temp_kelvin", "max_color_temp_kelvin",
    // cameras and media players
    "frontend_stream_type", "entity_picture_local", "media_content_id", "media_image_url", "media_image_remotely_accessible", "media_position_updated_at",
    // alarms, locks, zones
    "code_format", "code_arm_required", "passive", "radius",
];

// An entity's domain (sensor.power: sensor)
export const domainOf = entity => entity.slice(0, entity.indexOf('.'));

// Series id → { entity, attribute (null for the entity's state) }
export function seriesOf(id)
{
    const _p = id.split('.');
    return _p.length > 2 ? { entity: _p[0] + '.' + _p[1], attribute: _p.slice(2).join('.') } : { entity: id, attribute: null };
}

// The id of attribute of entity (its state with none)
export function seriesId(entity, attribute)
{
    return attribute ? entity + '.' + attribute : entity;
}

// A name of Home Assistant's (an attribute, a device class, an integration) as people read it,
// when it has none in the user's language: its words apart, the first one capitalized
export const readableName = name => { const _w = name.replace(/_/g, ' '); return _w.charAt(0).toUpperCase() + _w.slice(1); };

// An attribute as people read it: current_temperature → Current temperature; a
// sub-attribute, each level so: forecast.0.temperature → Forecast › 0 › Temperature
export function attributeLabel(attribute)
{
    return attribute.split('.').map(readableName).join(' › ');
}

// The value of attributes at path — an attribute, or a sub-attribute (see above), each
// level's key or index in turn; an attribute whose own name holds a dot taken as is.
// undefined when there's none
function attributeAt(attributes, path)
{
    if( !attributes ) return undefined;
    if( path in attributes ) return attributes[path];
    return path.split('.').reduce((v, k) => v !== null && typeof v === 'object' ? v[k] : undefined, attributes);
}

// The name a value at path goes by, for its unit and whether it's a direction: its last key
// that isn't an index (forecast.0.temperature: temperature)
function _leafName(path)
{
    const _k = path.split('.').filter(k => !/^\d+$/.test(k));
    return _k.length ? _k[_k.length - 1] : path;
}

// An attribute's value as a series': a number followed by a text that isn't one (12.5 °C,
// 80 %, 3 days — not a time, a date or a range) is that number, in that unit
const _NUMBER_UNIT = /^\s*([-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?)\s*([^\d\s:.,\/+-].*?)\s*$/;
function attributeValue(v)
{
    const _m = typeof v === 'string' ? _NUMBER_UNIT.exec(v) : null;
    return _m ? { value: Number(_m[1].replace(',', '.')), unit: _m[2] } : { value: v, unit: undefined };
}

// The units an entity gives its attributes, as weather entities do: an attribute X_unit is
// the unit of every other attribute whose name contains X (temperature_unit: of
// temperature and apparent_temperature) — { X: unit }
function _unitsOf(attributes)
{
    const r = {};
    for( const [k, u] of Object.entries(attributes ?? {}) )
        if( _isUnit(k, u) ) r[k.slice(0, -5)] = u;
    return r;
}

// Is attribute k, of value u, a unit: an X_unit holding a text?
function _isUnit(k, u)
{
    return k.endsWith('_unit') && k.length > 5 && typeof u === 'string' && u !== '';
}

// The units of a weather entity's attributes, as Home Assistant shows them (its frontend's
// getWeatherUnit): the X of the X_unit giving it, or the unit itself ('%') — and the wind
// direction in degrees, which Home Assistant gives without a unit (an angle, see
// isDirectionAttribute)
const WEATHER_UNITS = { temperature: 'temperature', apparent_temperature: 'temperature', dew_point: 'temperature', templow: 'temperature',
                        pressure: 'pressure', wind_speed: 'wind_speed', wind_gust_speed: 'wind_speed',
                        visibility: 'visibility', precipitation: 'precipitation',
                        humidity: { unit: '%' }, cloud_coverage: { unit: '%' }, precipitation_probability: { unit: '%' },
                        wind_bearing: { unit: '°' } };

// The name of an attribute's series: its entity's name, then the attribute's label
export function attributeSeriesName(entityName, attribute)
{
    return entityName + ' : ' + attributeLabel(attribute);
}

// Is attribute a direction — an angle that goes round (0 and 360 the same), by its name: a
// bearing, an azimuth, a heading… An attribute in ° that isn't one (the sun's elevation,
// from -90 to 90) is not circular. Same rule as lowpass_dt's attribute sources.
export function isDirectionAttribute(attribute)
{
    return /bearing|direction|azimuth|heading|(^|_)yaw|wind_?dir/.test(_leafName(attribute));
}

// Does an entity's name say its state in ° isn't a direction — an angle that doesn't go round:
// the sun's elevation (from -90 to 90), an altitude, a zenith angle, an inclination, a
// latitude —, anywhere in it, case ignored? Its state is then not circular (circularPeriodOf).
// A name saying neither stays an angle: the user names an entity, a direction may go by any
// name. Same rule as lowpass_dt's (attributes.py is_not_around_a_circle)
export function isNotDirectionName(name)
{
    return /elevation|altitude|zenith|inclin|latitude/.test(String(name).toLowerCase());
}

// A text as lowpass_dt writes it in an entity_id — an attribute's path after the object_id of
// the entity filtering it (sensor.lp_salon_current_temperature): lowercased, every character
// neither a letter nor a digit a '_', none doubled nor at an end. Same rule as lowpass_dt's
// (config.py slugify_name)
export function slugOf(text)
{
    return String(text).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

// The units Home Assistant knows an entity's attributes are in, by domain (its frontend's
// DOMAIN_ATTRIBUTES_UNITS) — with the factor turning the value into it when it isn't
// (a light's brightness, 0 to 255; a media player's volume, 0 to 1)
const DOMAIN_UNITS = {
    climate: { humidity: '%', current_humidity: '%', target_humidity_low: '%', target_humidity_high: '%', target_humidity_step: '%', min_humidity: '%', max_humidity: '%' },
    cover: { current_position: '%', current_tilt_position: '%' },
    fan: { percentage: '%' },
    humidifier: { humidity: '%', current_humidity: '%', min_humidity: '%', max_humidity: '%', target_humidity_step: '%' },
    light: { color_temp: 'mired', max_mireds: 'mired', min_mireds: 'mired', color_temp_kelvin: 'K', min_color_temp_kelvin: 'K', max_color_temp_kelvin: 'K',
             brightness: { unit: '%', factor: 100 / 255 } },
    sun: { azimuth: '°', elevation: '°' },
    valve: { current_position: '%' },
    sensor: { battery_level: '%' },
    media_player: { volume_level: { unit: '%', factor: 100 } },
};

// The attributes Home Assistant shows in its temperature unit, outside a weather entity
// (its frontend's TEMPERATURE_ATTRIBUTES)
const TEMPERATURE_ATTRIBUTES = ['temperature', 'current_temperature', 'target_temperature', 'target_temp_temp', 'target_temp_high',
                                'target_temp_low', 'target_temp_step', 'min_temp', 'max_temp'];

// What Home Assistant knows of attribute of entity (in DOMAIN_UNITS): { unit, factor }, or undefined
function _domainUnit(entity, attribute)
{
    const _u = DOMAIN_UNITS[domainOf(entity)]?.[attribute];
    return typeof _u === 'string' ? { unit: _u, factor: 1 } : _u;
}

// The unit entity s gives attribute, as Home Assistant shows it: for a weather entity, its
// weather table (WEATHER_UNITS); else its table by domain (DOMAIN_UNITS), or for a
// temperature, the temperature unit of hass (its unit system); else, as some integrations
// give them, the X_unit of the longest X its name contains (see _unitsOf); or undefined —
// a unit has none
function attributeUnitOf(hass, s, path)
{
    const attribute = _leafName(path);
    const _units = _unitsOf(s?.attributes);
    if( attribute.endsWith('_unit') ) return undefined;
    if( s.entity_id.startsWith('weather.') && WEATHER_UNITS[attribute] ) return WEATHER_UNITS[attribute].unit ?? _units[WEATHER_UNITS[attribute]];
    if( !s.entity_id.startsWith('weather.') ) {
        const _d = _domainUnit(s.entity_id, attribute);
        if( _d ) return _d.unit;
        if( TEMPERATURE_ATTRIBUTES.includes(attribute) && hass?.config?.unit_system?.temperature ) return hass.config.unit_system.temperature;
    }
    const _x = Object.keys(_units).filter(x => attribute.includes(x)).sort((a, b) => b.length - a.length)[0];
    return _x !== undefined ? _units[_x] : undefined;
}

// The value of attribute of entity as a series' (see attributeValue), in the unit Home
// Assistant shows it in (a light's brightness in %: see DOMAIN_UNITS)
function _seriesValue(entity, attribute, v)
{
    const _r = attributeValue(v);
    const _f = _domainUnit(entity, _leafName(attribute))?.factor ?? 1;
    return _f !== 1 && typeof _r.value === 'number' ? { ..._r, value: _r.value * _f } : _r;
}

// Is attribute value v a reference to something else, not a value: an entity_id
// (domain.object_id — a domain starts with a letter, so 1.5 isn't one) or a web address
const _isReference = v => typeof v === 'string' && /^([a-z][a-z0-9_]*\.[a-z0-9_]+|[a-z][a-z0-9+.-]*:\/\/\S+)$/.test(v.trim());

// Is attribute value v an icon's name (mdi:water, hass:…): how to draw it, nothing to follow
const _isIcon = v => typeof v === 'string' && /^[a-z]+:[a-z0-9-]+$/.test(v.trim());

// Is attribute value v a free text — a description, a message —, not a state: longer than a
// state is written (FREE_TEXT_MIN characters)
const FREE_TEXT_MIN = 40;
const _isFreeText = v => typeof v === 'string' && v.trim().length >= FREE_TEXT_MIN;

// Is attribute value v a date, with or without its time (last_triggered, next_rising,
// last_seen, a birthday…): a moment, different each time, nothing to follow
const _isDateTime = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}|$)/.test(v.trim());

// Can value v, of key k, be shown as a series: a number, a text or a yes/no — not a unit
// (X_unit), not a reference to something else (an entity, a web address), not about a
// version or an update (its name says so: installed_version, auto_update…), not a setting,
// a limit or a description (NOT_SERIES_ATTRIBUTES), not a date (with or without its time),
// not an icon's name, not a free text?
// Or, a dictionary or a list of dictionaries (a forecast), does it hold one, down to depth
// levels? (a list of plain values is a set of choices — hvac_modes —, nothing to follow)
function _offered(k, v, depth = 4)
{
    if( Array.isArray(v) )
        return depth > 0 && v.some((x, i) => x !== null && typeof x === 'object' && _offered(String(i), x, depth - 1));
    if( v !== null && typeof v === 'object' )
        return depth > 0 && Object.entries(v).some(([k2, v2]) => _offered(k2, v2, depth - 1));
    return ['number', 'string', 'boolean'].includes(typeof v) && !_isUnit(k, v) && !_isReference(v)
        && !/version|update/i.test(k) && !NOT_SERIES_ATTRIBUTES.includes(k) && !_isDateTime(v) && !_isIcon(v) && !_isFreeText(v);
}

// The attributes of state s that can be shown as a series (see _offered) — not Home
// Assistant's own —, as paths; with path, the sub-attributes of the dictionary or the list
// there, each by its key or index. A dictionary or a list among them holds some
// (isAttributeGroup): a submenu of its own
export function seriesAttributes(s, path = null)
{
    const _a = s?.attributes ?? {};
    const _base = path === null ? _a : attributeAt(_a, path);
    if( _base === null || typeof _base !== 'object' ) return [];
    return Object.keys(_base).filter(k => ( path !== null || !HA_ATTRIBUTES.includes(k) ) && _offered(k, _base[k]))
        .map(k => path === null ? k : path + '.' + k);
}

// Is the attribute of state s at path a dictionary or a list (of sub-attributes)?
export function isAttributeGroup(s, path)
{
    const _v = attributeAt(s?.attributes, path);
    return _v !== null && typeof _v === 'object';
}

// The state of series id in hass, as Home Assistant gives an entity's — for an attribute:
// its value as the state (see _seriesValue: in the unit Home Assistant shows it in), its
// entity's last update as its last change, its entity's name and its own as its name
// ("salon : Current temperature" — the colon tells an attribute from an entity), the unit
// its value gives, else the one Home Assistant shows it in (attributeUnitOf — never the
// entity's own unit), a number taken as a measurement (shown as a curve, as an entity
// measuring something); undefined when there's no such entity or attribute
export function seriesState(hass, id)
{
    const { entity, attribute } = seriesOf(id);
    const _s = hass?.states[entity];
    if( !attribute || !_s ) return attribute ? undefined : _s;
    const _raw = attributeAt(_s.attributes, attribute);
    if( _raw === undefined ) return undefined;
    const { value: _v, unit: _valueUnit } = _seriesValue(entity, attribute, _raw);
    const _unit = _valueUnit ?? attributeUnitOf(hass, _s, attribute);
    return { entity_id: id, state: _v === null ? 'unknown' : String(_v), last_changed: _s.last_updated, last_updated: _s.last_updated,
             attributes: { friendly_name: attributeSeriesName(_s.attributes.friendly_name ?? entity, attribute),
                           ...( _unit ? { unit_of_measurement: _unit } : {} ),
                           ...( typeof _v === 'number' ? { state_class: 'measurement' } : {} ) } };
}

// The history of attribute series ids, from their entities' history with its attributes
// (Home Assistant's compressed rows: s the state, a the attributes, lu the last update) —
// each series by id, one row per change of its value (see _seriesValue)
export function attributeHistories(ids, entityHistories)
{
    const r = {};
    for( const id of ids ) {
        const { entity, attribute } = seriesOf(id);
        const _rows = [];
        for( const x of entityHistories[entity] ?? [] ) {
            const _raw = attributeAt(x.a, attribute);
            if( _raw === undefined ) continue;
            const _v = _seriesValue(entity, attribute, _raw).value;
            if( _rows.length && _rows[_rows.length - 1].s === _v ) continue;
            _rows.push({ s: _v, lu: x.lu });
        }
        if( _rows.length ) r[id] = _rows;
    }
    return r;
}

// A time of the history in ms, in whatever form it comes: ms (Home Assistant's websocket), a
// date text, a Date or a moment
export const msOf = tc => typeof tc === 'number' ? tc : typeof tc === 'string' ? Date.parse(tc) : +tc;
// A time as a text, UTC, to the second — "2026-11-24T23:00:00Z": as Home Assistant is asked, as the
// time window is kept (never a local time: the same twice in the night the clocks go back)
export const utcText = t => new Date(Math.floor(msOf(t) / 1000) * 1000).toISOString().replace('.000Z', 'Z');

// The lengths of time the card counts in, in ms: an hour, a day, and Home Assistant's statistics'
// periods (a month: 30 days)
export const HOUR_MS = 3600e3, DAY_MS = 86400e3;
export const PERIOD_MS = { '5minute': 300e3, hour: HOUR_MS, day: DAY_MS, week: 7 * DAY_MS, month: 30 * DAY_MS };

// The time (ms) a row of the history holds from
export const timeOf = row => msOf(row.last_changed);

// Whether a series is an attribute's, not an entity's state
export const isAttribute = id => !!seriesOf(id).attribute;

// The series of graphs' curves, each once — what an export of them exports
export const seriesOfGraphs = graphs => [...new Set(graphs.flatMap(g => g.entities.map(e => e.entity)))];
