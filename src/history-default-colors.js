
import { numberOf } from "./history-units.js";
import { entryOf } from "./history-arrays.js";
import { colorNamed } from "./languages.js";

// --------------------------------------------------------------------------------------
// Default colors for line graphs
// --------------------------------------------------------------------------------------

export const defaultColors = [

    { 'color': '#3e95cd', 'fill': 'rgba(151,187,205,0.15)' },
    { 'color': '#95cd3e', 'fill': 'rgba(187,205,151,0.15)' },
    { 'color': '#cd3e3e', 'fill': 'rgba(205,151,151,0.15)' },
    { 'color': '#3ecd95', 'fill': 'rgba(151,205,187,0.15)' },
    { 'color': '#cd953e', 'fill': 'rgba(205,187,151,0.15)' },

    { 'color': '#953ecd', 'fill': 'rgba(187,151,205,0.15)' },
    { 'color': '#175ec8', 'fill': 'rgba(151,187,205,0.15)' },
    { 'color': '#ff7f00', 'fill': 'rgba(225,179,133,0.15)' },
    { 'color': '#cd3e95', 'fill': 'rgba(205,151,187,0.15)' },

];

// --------------------------------------------------------------------------------------
// A curve's automatic color, by what it measures — its device class (Home Assistant's, the
// same in every language), else its unit's (UNIT_CLASSES): its class's usual color first,
// then colors clearly told apart from it and from each other, for the next curves of its
// class in a group of linked graphs; the palette (defaultColors) only once they're all taken,
// or for a curve of no class; the palette's all taken too, a curve keeps the color it was
// given first (card-graphs.js autoColor, _freeColorIn): two curves then share it
// --------------------------------------------------------------------------------------

// (the lists several classes share, each written once)
const _HUMIDITY = ['#1e88e5', '#fb8c00', '#43a047', '#d81b60'];
const _POWER    = ['#f9a825', '#1e88e5', '#e53935', '#43a047'];
const _ENERGY   = ['#fb8c00', '#3949ab', '#43a047', '#e53935'];
const _CURRENT  = ['#00897b', '#e53935', '#3949ab', '#f9a825'];
const _PRESSURE = ['#795548', '#1e88e5', '#e53935', '#43a047'];
const _LIGHT    = ['#fdd835', '#5e35b1', '#00897b', '#e53935'];
const _PARTICLE = ['#8d6e63', '#1e88e5', '#d81b60', '#43a047'];
const _WIND     = ['#00acc1', '#e53935', '#fb8c00', '#5e35b1'];
const _RAIN     = ['#1565c0', '#fb8c00', '#43a047', '#d81b60'];
const _WATER    = ['#039be5', '#e53935', '#43a047', '#fb8c00'];
const _SIZE     = ['#6d4c41', '#1e88e5', '#fb8c00', '#43a047'];
const _DATA     = ['#3949ab', '#43a047', '#fb8c00', '#d81b60'];

export const CLASS_COLORS = {
    temperature                 : ['#e8533b', '#1e88e5', '#43a047', '#8e24aa'],
    humidity                    : _HUMIDITY,
    moisture                    : _HUMIDITY,
    power                       : _POWER,
    apparent_power              : _POWER,
    reactive_power              : _POWER,
    energy                      : _ENERGY,
    battery                     : ['#43a047', '#fb8c00', '#1e88e5', '#8e24aa'],
    voltage                     : ['#8e24aa', '#f9a825', '#00897b', '#e53935'],
    current                     : _CURRENT,
    pressure                    : _PRESSURE,
    atmospheric_pressure        : _PRESSURE,
    illuminance                 : _LIGHT,
    irradiance                  : _LIGHT,
    carbon_dioxide              : ['#7cb342', '#8e24aa', '#fb8c00', '#1e88e5'],
    carbon_monoxide             : ['#e53935', '#1e88e5', '#7cb342', '#fb8c00'],
    volatile_organic_compounds  : _PARTICLE,
    pm25                        : _PARTICLE,
    pm10                        : ['#a1887f', '#1e88e5', '#d81b60', '#43a047'],
    wind_speed                  : _WIND,
    speed                       : _WIND,
    precipitation               : _RAIN,
    precipitation_intensity     : _RAIN,
    water                       : _WATER,
    volume                      : _WATER,
    volume_storage              : _WATER,
    gas                         : ['#ef6c00', '#1e88e5', '#43a047', '#8e24aa'],
    signal_strength             : ['#5e35b1', '#fb8c00', '#00897b', '#e53935'],
    frequency                   : ['#3949ab', '#f9a825', '#e53935', '#43a047'],
    distance                    : _SIZE,
    weight                      : _SIZE,
    monetary                    : ['#2e7d32', '#e53935', '#1e88e5', '#fb8c00'],
    sound_pressure              : ['#d81b60', '#1e88e5', '#43a047', '#8e24aa'],
    data_rate                   : _DATA,
    data_size                   : _DATA,
};

// A unit's class, for a series without a device class (an attribute, a template): a unit of
// one class only among Home Assistant's sensor device classes (its integrations/sensor page)
// — a unit several classes take, its usual one (hPa: pressure, km/h: wind speed, mm:
// precipitation, L: water, ppm: carbon dioxide…); ° (a wind direction, the sun's azimuth or
// elevation…), J (energy or stored energy): none
export const UNIT_CLASSES = {
    '°C': 'temperature', '°F': 'temperature', 'K': 'temperature',
    'mW': 'power', 'W': 'power', 'kW': 'power', 'MW': 'power', 'GW': 'power', 'TW': 'power',
    'mVA': 'apparent_power', 'VA': 'apparent_power', 'kVA': 'apparent_power',
    'mvar': 'reactive_power', 'var': 'reactive_power', 'kvar': 'reactive_power',
    'Wh': 'energy', 'kWh': 'energy', 'MWh': 'energy',
    'varh': 'reactive_energy', 'kvarh': 'reactive_energy',
    'kWh/100km': 'energy_distance', 'Wh/km': 'energy_distance', 'mi/kWh': 'energy_distance', 'km/kWh': 'energy_distance',
    'V': 'voltage', 'mV': 'voltage', 'μV': 'voltage', 'kV': 'voltage', 'MV': 'voltage',
    'A': 'current', 'mA': 'current', 'μA': 'current',
    'hPa': 'pressure', 'mbar': 'pressure', 'bar': 'pressure', 'Pa': 'pressure', 'kPa': 'pressure', 'inHg': 'pressure', 'psi': 'pressure',
    'lx': 'illuminance', 'W/m²': 'irradiance', 'BTU/(h⋅ft²)': 'irradiance', 'ppm': 'carbon_dioxide', 'µg/m³': 'pm25',
    'Bq/m³': 'radon', 'pCi/L': 'radon',
    'km/h': 'wind_speed', 'm/s': 'wind_speed', 'mph': 'wind_speed', 'kn': 'wind_speed',
    'mm': 'precipitation', 'mm/h': 'precipitation_intensity', 'in': 'precipitation',
    'L': 'water', 'm³': 'water', 'gal': 'water',
    'm³/h': 'volume_flow_rate', 'm³/min': 'volume_flow_rate', 'm³/s': 'volume_flow_rate', 'ft³/min': 'volume_flow_rate', 'L/h': 'volume_flow_rate',
    'L/min': 'volume_flow_rate', 'L/s': 'volume_flow_rate', 'gal/d': 'volume_flow_rate', 'gal/h': 'volume_flow_rate', 'gal/min': 'volume_flow_rate', 'mL/s': 'volume_flow_rate',
    'dBm': 'signal_strength', 'dB': 'sound_pressure', 'dBA': 'sound_pressure',
    'mHz': 'frequency', 'Hz': 'frequency', 'kHz': 'frequency', 'MHz': 'frequency', 'GHz': 'frequency',
    // (a unit written as one sign — ㎡: m², as some integrations write it —: its own)
    '㎡': 'area', '㎠': 'area', '㎢': 'area', '㎟': 'area', '㎥': 'water',
    'm²': 'area', 'cm²': 'area', 'km²': 'area', 'mm²': 'area', 'in²': 'area', 'ft²': 'area', 'yd²': 'area', 'mi²': 'area', 'ac': 'area', 'ha': 'area',
    'km': 'distance', 'm': 'distance', 'mi': 'distance', 'nmi': 'distance', 'yd': 'distance', 'ft': 'distance',
    'd': 'duration', 'h': 'duration', 'min': 'duration', 's': 'duration', 'ms': 'duration', 'μs': 'duration',
    // (a duration written in words, as some integrations write it — set by the user: no confusion)
    'hour': 'duration', 'hours': 'duration', 'day': 'duration', 'days': 'duration',
    'month': 'duration', 'months': 'duration', 'year': 'duration', 'years': 'duration',
    'kg': 'weight', 'g': 'weight', 'mg': 'weight', 'μg': 'weight', 'oz': 'weight', 'lb': 'weight', 'st': 'weight',
    'mg/dL': 'blood_glucose_concentration', 'mmol/L': 'blood_glucose_concentration',
    'S/cm': 'conductivity', 'mS/cm': 'conductivity', 'μS/cm': 'conductivity',
    'bit/s': 'data_rate', 'kbit/s': 'data_rate', 'Mbit/s': 'data_rate', 'Gbit/s': 'data_rate', 'B/s': 'data_rate', 'kB/s': 'data_rate', 'MB/s': 'data_rate', 'GB/s': 'data_rate',
    'KiB/s': 'data_rate', 'MiB/s': 'data_rate', 'GiB/s': 'data_rate',
    'bit': 'data_size', 'kbit': 'data_size', 'Mbit': 'data_size', 'Gbit': 'data_size', 'B': 'data_size', 'kB': 'data_size', 'MB': 'data_size', 'GB': 'data_size', 'TB': 'data_size',
    'PB': 'data_size', 'KiB': 'data_size', 'MiB': 'data_size', 'GiB': 'data_size', 'TiB': 'data_size', 'PiB': 'data_size',
};

// --------------------------------------------------------------------------------------
// Predefined state colors for timeline history
// --------------------------------------------------------------------------------------

// What a state means, one color each, whatever the entity (set by the user; in a dark theme:
// nightColor): the light greys, only what isn't known; a medium grey, at rest; a bright color, active
const _UNKNOWN = '#9e9e9e', _UNAVAILABLE = '#bdbdbd';
const _AT_REST = '#666666';
const _ACTIVE = '#43a047', _TO_ACTIVE = '#c6e16a', _WAITING = '#ffc107', _ATTENTION = '#ff9800', _ALERT = '#d50000';
// (states following each other, too thin to be drawn apart, merged)
const _SEVERAL = '#e5ad23';
// (the hues several of them take, no meaning of their own)
const _BLUE = '#2196f3', _SKY = '#29b6f6', _TEAL = '#00897b', _PURPLE = '#9c27b0', _ORANGE = '#e8670a', _AMBER = '#ff8f00';

const _each = (names, color) => Object.fromEntries(names.map(x => [x, color]));

// The states' colors: a state's wherever it is; a device class' or a domain's (door.on), where the
// same state means something else there
export const stateColors = {

    unknown: _UNKNOWN,
    unavailable: _UNAVAILABLE,
    multiple: _SEVERAL,

    ..._each(['off', 'closed', 'idle', 'standby', 'docked', 'not_home', 'away', 'locked', 'disarmed'], _AT_REST),
    ..._each(['on', 'open', 'home', 'playing', 'cleaning', 'mowing'], _ACTIVE),
    ..._each(['opening', 'arriving'], _TO_ACTIVE),
    ..._each(['closing', 'paused', 'buffering', 'locking', 'unlocking'], _WAITING),
    ..._each(['unlocked', 'leaving', 'arming', 'pending'], _ATTENTION),
    ..._each(['error', 'jammed', 'triggered'], _ALERT),

    // (a binary sensor whose on is an alert: Home Assistant's list of them; an update to install)
    ..._each(['battery', 'carbon_monoxide', 'gas', 'heat', 'moisture', 'problem', 'safety', 'smoke', 'tamper'].map(x => x + '.on'), _ALERT),
    'update.on' : _ATTENTION,

    'light.on' : _AMBER,
    'fan.on'   : _SKY,

    'cover.stopped' : '#f9e81a',
    'media_player.on' : '#81c784',
    'vacuum.returning' : '#1976d2',

    'climate.heat'      : _ORANGE,
    'climate.cool'      : _BLUE,
    'climate.heat_cool' : _PURPLE,
    'climate.auto'      : _TEAL,
    'climate.dry'       : '#f9a825',
    'climate.fan_only'  : _SKY,

    // (armed: active)
    'alarm_control_panel.armed_home'          : _ACTIVE,
    'alarm_control_panel.armed_away'          : _TEAL,
    'alarm_control_panel.armed_night'         : '#3949ab',
    'alarm_control_panel.armed_vacation'      : _BLUE,
    'alarm_control_panel.armed_custom_bypass' : _PURPLE,

    'water_heater.heat_pump'   : _BLUE,
    'water_heater.electric'    : _ORANGE,
    'water_heater.gas'         : '#bf360c',
    'water_heater.eco'         : _ACTIVE,
    'water_heater.high_demand' : _ALERT,
    'water_heater.performance' : _AMBER,

    'sun.above_horizon' : _SKY,
    'sun.below_horizon' : '#1a237e',

    'weather.cloudy'       : '#91acce',
    'weather.fog'          : '#a1887f',
    'weather.rainy'        : '#5285df',
    'weather.partlycloudy' : '#11a3e9',
    'weather.sunny'        : '#e9db11',
    'weather.windy'        : '#80cbc4',
    'weather.snowy'        : '#bbdefb',
    'weather.hail'         : '#7986cb',
    'weather.lightning'    : '#ffd54f',
    'weather.pouring'      : '#1565c0',
};

// The color a text gives, wherever a color is read — a state, the YAML, what an entity holds — (set by
// the user): the one it names ('Jour rouge', 'light blue': languages.js colorNamed), else its first
// icon's (🔴), else undefined
export function colorIn(text)
{
    const _icon = String(text).match(_ICON)?.[0];
    return colorNamed(text) ?? ( _icon && entryOf(_ICON_COLORS, _icon, () => window.HXLocal_Chart.helpers.hecMainColor(_icon)) );
}

// (an emoji, those joined to it, a flag; their colors: each worked out once)
const _ICON = /\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}]*(?:\u200D\p{Extended_Pictographic}\uFE0F?)*|\p{Regional_Indicator}{2}/u;
const _ICON_COLORS = new Map();

// A state's color c in a dark theme (set by the user): the same, darker by the same part, whatever it is
const _NIGHT = 0.83;
export function nightColor(c)
{
    const { color } = window.HXLocal_Chart.helpers;
    return color(c).mix(color('#000000'), _NIGHT).rgbString();
}

// An RGB triplet written as text: "r, g, b", "[r, g, b]" or "(r, g, b)"
const _RGB_TRIPLET = /^[\[(]?\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*[\])]?$/;

// A color, in any of the forms an option giving one accepts: any CSS color, a CSS variable
// (--name), an RGB triplet ([r, g, b], or as text), a text giving one ('rouge', 🔴:
// colorIn) → a CSS color. Thresholds (an object) are returned as they are: see parseColorValue.
export function parseColor(c)
{
    if( Array.isArray(c) ) return c.length >= 3 ? `rgb(${c[0]},${c[1]},${c[2]})` : undefined;
    if( typeof c !== 'string' ) return c;
    c = c.trim();
    while( c.startsWith('--') ) c = getComputedStyle(document.body).getPropertyValue(c).trim();
    const t = c.match(_RGB_TRIPLET);
    return t ? `rgb(${t[1]},${t[2]},${t[3]})` : _isColor(c) ? c : colorIn(c) ?? c;
}

// The defaults of uiColors' colors (the parameters): the close button's; the labels' and the
// grid lines', on a dark and a light background (the cursor line: the grid lines')
export const UI_COLOR_DEFAULTS = {
    closeButton: '#0000001f',
    labels: { dark: '#9b9b9b', light: '#333' },
    gridLines: { dark: 'rgba(255, 255, 255, 0.1)', light: 'rgba(0, 0, 0, 0.1)' },
};

// The toolbar buttons' background: uiColors.buttons, else the theme's primary color, faint —
// the card's and the info panel's
export function buttonsColor(uiColors)
{
    return parseColor(uiColors?.buttons ?? parseColor('--primary-color') + '1f');
}

// Thresholds written as text — JSON, or a dict as a Home Assistant template writes it
// (single quotes, keys left unquoted)
function _parseThresholdText(s)
{
    const _dq = s.replace(/'/g, '"');
    for( const t of [s, _dq, _dq.replace(/([{,]\s*)(-?\d+(?:\.\d+)?)\s*:/g, '$1"$2":')] ) {
        try {
            const o = JSON.parse(t);
            if( o && typeof o === 'object' && !Array.isArray(o) ) return o;
        } catch( e ) { /* next form */ }
    }
    return null;
}

const _isColor = c => typeof c === 'string' && c !== '' && ( typeof CSS === 'undefined' || !CSS.supports || CSS.supports('color', c) );

// A series a color is read from (no CSS color has a dot): an entity_id, or one of its
// attributes after it (climate.salon.hvac_action) — see card-datasets.js optionSeriesOf
// (an attribute after the entity_id — or a sub-attribute: its path, level by level)
export const isColorSeries = s => typeof s === 'string' && /^[a-z_]+\.[a-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(s.trim());

// Thresholds written as a list, as mini-graph-card writes them — [{ value, color }, ...]:
// as an object of thresholds; a stop without a value (or a color alone) between two that
// have one gets its value spaced evenly between them
function _thresholdList(list)
{
    const _stops = list.map(x => typeof x === 'string' ? { value: NaN, color: x } : ( x && typeof x === 'object' ) ? { value: numberOf(x.value), color: x.color ?? x.fill } : null)
                       .filter(x => x && x.color !== undefined);
    for( let i = 0; i < _stops.length; i++ ) {
        if( !isNaN(_stops[i].value) ) continue;
        const a = i - 1, b = _stops.findIndex((x, j) => j > i && !isNaN(x.value));
        if( a < 0 || isNaN(_stops[a].value) || b < 0 ) continue;
        _stops[i].value = _stops[a].value + ( _stops[b].value - _stops[a].value ) / ( b - a );
    }
    return Object.fromEntries(_stops.filter(x => !isNaN(x.value)).map(x => [x.value, x.color]));
}

// A color value in its one form — from the configuration (where it's read) and from an
// entity's state (where it's used: the color an entity holds), the same forms either way:
// - a color: any CSS color, a theme's variable (--name), an RGB triplet ([r, g, b], or as
//   text) → a CSS color;
// - the series it's read from (see isColorSeries) → as it is;
// - thresholds — an object, the same as text (JSON, or a dict as a Home Assistant template
//   writes it), or a list (see _thresholdList): a number key is a threshold, any other key a
//   state compared as it is written, `default` the color of every value they don't cover,
//   `entity` / `attribute` the series whose value they compare → { thresholds: [[value,
//   color], ...] in increasing order, states: { state: color }, default, entity, attribute };
// - anything else → undefined
export function normalizeColor(v)
{
    return normalizeIndirect(v, _colorLeaf);
}

// A color option's value itself — a color in any form, see parseColor —, or undefined
function _colorLeaf(v)
{
    const c = parseColor(v);
    return _isColor(c) ? c : undefined;
}

// A curve's fills the Fill submenu offers (fill), by the name it gives each: none, its color
// light, fading out downwards
export const FILL_VALUES = { none: false, fade: 'fade', light: 'light', solid: 'solid' };

// A fill value itself: light (the curve's color, light — true its alias), solid (its color
// itself), false (none), fade, or a color — written as text too (an entity's state: 'true',
// 'Fade') —, or undefined
function fillLeaf(v)
{
    const t = typeof v === 'string' ? v.trim().toLowerCase() : v;
    if( t === true || t === 'true' ) return FILL_VALUES.light;
    if( t === 'false' ) return FILL_VALUES.none;
    return Object.values(FILL_VALUES).includes(t) ? t : _colorLeaf(v);
}

// A fill (fill — its leaves: see fillLeaf) in its one form, the same forms as a color's (see
// normalizeColor): the value itself, the series it's read from, or thresholds
export function normalizeFill(v)
{
    return normalizeIndirect(v, fillLeaf);
}

// An option read directly or indirectly (see normalizeIndirect) as the YAML writes it: a
// value or a series as it is, thresholds by their keys in a Map (its order kept) — entity,
// attribute, each threshold (a number), each state, default
export function indirectYaml(v)
{
    if( !v || typeof v !== 'object' || !Array.isArray(v.thresholds) ) return v;
    const o = new Map();
    if( v.entity !== undefined ) o.set('entity', v.entity);
    if( v.attribute !== undefined ) o.set('attribute', v.attribute);
    for( const [t, c] of v.thresholds ) o.set(t, c);
    for( const [s, c] of Object.entries(v.states ?? {}) ) o.set(s, c);
    if( v.default !== undefined ) o.set('default', v.default);
    return o;
}

// Has a spec (see normalizeIndirect) anything to say: a threshold, a state, a default?
export const hasRules = spec => spec.thresholds.length > 0 || Object.keys(spec.states).length > 0 || spec.default !== undefined;

// An option read directly or indirectly — a color (normalizeColor), a fill (normalizeFill) —
// in its one form, its values themselves read by leaf (the value, or undefined)
export function normalizeIndirect(v, leaf)
{
    if( v === undefined || v === null ) return undefined;
    if( typeof v === 'string' && v.trim().startsWith('{') ) v = _parseThresholdText(v.trim()) ?? v;
    if( Array.isArray(v) ) v = v.length >= 3 && v.slice(0, 3).every(x => !isNaN(numberOf(x))) ? parseColor(v) : _thresholdList(v);
    if( v && typeof v === 'object' ) {
        if( Array.isArray(v.thresholds) ) return v;
        const spec = { thresholds: [], states: {}, default: undefined };
        for( const [k, c0] of Object.entries(v) ) {
            if( k === 'entity' || k === 'attribute' ) { spec[k] = c0; continue; }
            const c = leaf(c0);
            if( c === undefined ) continue;
            if( k === 'default' ) spec.default = c;
            else if( !isNaN(numberOf(k)) ) spec.thresholds.push([numberOf(k), c]);
            else spec.states[k] = c;
        }
        spec.thresholds.sort((a, b) => a[0] - b[0]);
        return hasRules(spec) ? spec : undefined;
    }
    if( isColorSeries(v) ) return v.trim();
    return leaf(v);
}

// A color value in its one form (see normalizeColor) as the colors it gives: { color } for
// a color, the thresholds as they are, null for a series or nothing
export function colorSpec(c)
{
    return typeof c === 'string' ? ( isColorSeries(c) ? null : { color: c } ) : ( c && typeof c === 'object' ) ? c : null;
}

// The colors an entity's state holds (a color option read from an entity): its value in its
// one form, the same normalization as the configuration's
export function parseColorValue(v)
{
    return colorSpec(normalizeColor(v));
}

// The fills an entity's state holds (a fill option read from an entity): its value in its one
// form ({ color: the fill itself } for a value, thresholds as they are; null for nothing)
export function parseFillValue(v)
{
    const f = normalizeFill(v);
    return f === undefined || typeof f === 'string' && isColorSeries(f) ? null : ( typeof f === 'object' && f !== null ) ? f : { color: f };
}

// The opacity of a light fill, as the palette's fills
const LIGHT_FILL_OPACITY = 0.15;

// The color that draws nothing: a fill that fills nothing, a grid not shown
export const TRANSPARENT = 'rgba(0,0,0,0)';

// The fill of a curve of type `type` none sets: a bar's and a timeline's solid; a curve's light in an
// automatic color, none in one that's set (colored)
export function defaultFill(type, colored)
{
    return type === 'bar' || type === 'timeline' ? 'solid' : colored ? false : 'light';
}

// A fill as a curve keeps it: light (true its alias), none (false: TRANSPARENT), any other as it is
export function fillKept(fill)
{
    return fill === true ? 'light' : fill === false ? TRANSPARENT : fill;
}

// The fill of a curve of color `color` (both in their one form), as it's drawn: `fill` —
// light (true its alias), its color as transparent as the palette's fills; false, none; any other
// value as it is (solid, fade, a color that varies: see card-datasets.js fillStyle)
export function fillValue(fill, color)
{
    if( fill === false ) return TRANSPARENT;
    return fill === true || fill === 'light' ? translucent(color, LIGHT_FILL_OPACITY) : fill;
}

// A color (in its one form) at an opacity; black at it for one that can't be read
export function translucent(color, opacity)
{
    return window.HXLocal_Chart.helpers.hecAlpha(colorSpec(color)?.color, opacity);
}

// Whether thresholds can be blended from one to the next (colorTransition: smooth): number
// thresholds only — no state, no entity compared
export function isBlendable(spec)
{
    return !!spec && !spec.color && !spec.entity && Array.isArray(spec.thresholds) && spec.thresholds.length > 0 && !Object.keys(spec.states ?? {}).length;
}

// The color a value takes with thresholds blended (see isBlendable), as mini-graph-card
// draws them: at a threshold, its color; between two, a mix of both, by where the value is
// between them; below the lowest, its color; above the highest, its color. Thresholds that
// can't be blended: their own color (colorForValue)
export function blendedColorForValue(spec, value)
{
    if( !isBlendable(spec) ) return colorForValue(spec, value);
    const n = numberOf(value), t = spec.thresholds;
    if( isNaN(n) ) return spec.default;
    if( n <= t[0][0] ) return t[0][1];
    if( n >= t[t.length - 1][0] ) return t[t.length - 1][1];
    let i = 0;
    while( n >= t[i + 1][0] ) i++;
    const C = window.HXLocal_Chart?.helpers?.color;
    const a = C?.(t[i][1]), b = C?.(t[i + 1][1]);
    if( !a?.valid || !b?.valid ) return t[i][1];
    return a.mix(b, 1 - ( n - t[i][0] ) / ( t[i + 1][0] - t[i][0] )).rgbString();
}

// The color a value takes (see parseColorValue): the color itself; a state listed, its
// color; a number, the color of the highest threshold at or below it — below every
// threshold, the lowest one's; any other value, the default color (undefined when none)
export function colorForValue(spec, value)
{
    if( !spec ) return undefined;
    if( spec.color !== undefined ) return spec.color;
    if( spec.states && Object.prototype.hasOwnProperty.call(spec.states, String(value)) ) return spec.states[String(value)];
    const n = numberOf(value);
    if( spec.thresholds.length && !isNaN(n) ) {
        let c = spec.thresholds[0][1];
        for( const [k, col] of spec.thresholds ) if( n >= k ) c = col;
        return c;
    }
    return spec.default;
}
