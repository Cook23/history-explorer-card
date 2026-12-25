
import { meanOf, wrapDiff } from "../src/history-stats.js";

var Chart = window.HXLocal_Chart;
var moment = window.HXLocal_moment;

const helpers = Chart.helpers;
const _color = helpers.color;

// The two charts of rows — a timeline's states, an arrowline's directions —: one row per
// dataset (a category axis), its elements blocks of time: [from, to, value, …]. One time
// axis, one element, one controller for both; an arrowline's draws its arrows from its rows
// instead of its elements (see deps/timeline.js.md)

// The time axis of the rows: Chart.js' own, its window always given (time.min, time.max)
Chart.scaleService.registerScaleType('timeline', Chart.scaleService.getScaleConstructor('time').extend({

    determineDataLimits: function() {
        const t = this.options.time, min = +moment(t.min), max = +moment(t.max);
        // (max strictly higher than min: required by the lookup table)
        this.min = Math.min(min, max);
        this.max = Math.max(min + 1, max);
        this._horizontal = this.isHorizontal();
        this._table = [];
        this._timestamps = { data: [], datasets: [], labels: [] };
    }

}), Chart.scaleService.getScaleDefaults('time'));

// The page's text color, for what is drawn on a chart's background
function textColorOf(chart)
{
    return getComputedStyle(chart.canvas).getPropertyValue('--primary-text-color').trim() || '#000';
}

// A block of a row: a rectangle from its top left corner
const Block = Chart.elements.Rectangle.extend({

    inXRange: function(x) {
        const v = this._view;
        return x >= v.x && x <= v.x + v.width;
    },

    inRange: function(x, y) {
        const v = this._view;
        return !!v && this.inXRange(x) && y >= v.y && y <= v.y + v.height;
    },

    getCenterPoint: function() {
        const v = this._view;
        return { x: v.x + v.width / 2, y: v.y + v.height / 2 };
    },

    tooltipPosition: function() {
        return this.getCenterPoint();
    },

    // Its fill (fill): solid — the rectangle drawn with Alpha-Mix —; light — its color, as
    // transparent as a curve's light fill —; fade — its color fading out downwards —; none —
    // nothing; then, whatever its fill, its outline in its color, and its text where it fits
    draw: function() {
        const ctx = this._chart.ctx, v = this._view, o = this._chart.options.elements;
        const alpha = ctx.globalAlpha, operation = ctx.globalCompositeOperation;

        ctx.fillStyle = v.backgroundColor;
        if( v.fill === 'light' ) {
            ctx.globalAlpha = 0.15;
            ctx.fillRect(v.x, v.y, v.width, v.height);
        } else if( v.fill === 'fade' ) {
            ctx.fillStyle = fadeOut(ctx, v.y, v.y + v.height, v.backgroundColor);
            ctx.fillRect(v.x, v.y, v.width, v.height);
        } else if( v.fill !== 'none' ) {
            ctx.globalCompositeOperation = 'destination-over';
            ctx.fillRect(v.x, v.y, v.width, v.height);
            ctx.globalAlpha = 0.5;
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillRect(v.x, v.y, v.width, v.height);
        }
        ctx.globalAlpha = alpha;
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = v.backgroundColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(v.x + 0.5, v.y + 0.5, Math.max(0, v.width - 1), Math.max(0, v.height - 1));
        ctx.globalCompositeOperation = operation;

        ctx.font = o.font;
        const wide = ctx.measureText(v.text).width;
        if( wide > 0 && wide + o.textPadding + 2 < v.width ) {
            ctx.fillStyle = v.textColor;
            ctx.textBaseline = 'middle';
            ctx.fillText(v.text, v.x + o.textPadding, v.y + v.height / 2);
        }
    }

});

// A color fading out downwards, from y0 to y1
function fadeOut(ctx, y0, y1, color)
{
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, color);
    g.addColorStop(1, _color(color).alpha(0).rgbString());
    return g;
}

// --------------------------------------------------------------------------------------
// Timeline chart type
// --------------------------------------------------------------------------------------

Chart.controllers.timeline = Chart.controllers.bar.extend({

    dataElementType: Block,

    update: function(reset) {
        const me = this;
        me.getMeta().data.forEach((el, index) => me.updateElement(el, index, reset));
    },

    // The height of a row's band, px
    rowHeight: function() {
        return this.getScaleForId(this.getMeta().yAxisID).options.barThickness + 4;
    },

    updateElement: function(el, index) {
        const me = this, meta = me.getMeta(), row = me.getDataset().data[index];
        const xScale = el._xScale = me.getScaleForId(meta.xAxisID), yScale = el._yScale = me.getScaleForId(meta.yAxisID);
        const x = xScale.getPixelForValue(row[0]), width = xScale.getPixelForValue(row[1]) - x, height = yScale.options.barThickness + 4;
        el._datasetIndex = me.index;
        el._index = index;
        el._model = {
            x: x,
            // (its name above it — hecLabelsAbove —: the two centred together in the row's place)
            y: yScale.getPixelForValue(row, me.index, me.index) - height / 2 + ( yScale.options.hecLabelsAbove || 0 ) / 2,
            width: Math.max(width, 1),
            height: height,
            base: x + width,
            // (the border of its color box in the tooltip)
            borderColor: helpers.valueAtIndexOrDefault(me.getDataset().borderColor, index, me.chart.options.elements.rectangle.borderColor),
            ...me.look(row, index)
        };
        el.pivot();
    },

    // What a block shows: its color, its text, its fill (its dataset's blockFills, each block's,
    // else its blockFill — solid by default; a block not solid: its text in the page's color)
    look: function(row, index) {
        const me = this, ds = me.getDataset(), sets = me.chart.data.datasets, o = me.chart.options.elements;
        const text = o.textFunction(row[2], sets, me.index), fill = ds.blockFills?.[index] ?? ds.blockFill ?? 'solid';
        // (each state's color, parsed once for a configuration)
        if( me._colorsOf !== o.colorFunction ) { me._colorsOf = o.colorFunction; me._colors = new Map(); }
        const key = row[2] + '|' + me.index;
        if( !me._colors.has(key) ) me._colors.set(key, _color(o.colorFunction(text, row, sets, me.index)));
        const color = me._colors.get(key);
        return { backgroundColor: color.rgbaString(), text: text, fill: fill,
                 textColor: fill !== 'solid' ? textColorOf(me.chart) : color.luminosity() > 0.5 ? '#333333' : '#ffffff' };
    },

    draw: function() {
        this.getMeta().data.forEach(el => el.draw());
    },

    removeHoverStyle: helpers.noop,

    setHoverStyle: helpers.noop

});

Chart.defaults.timeline = {
    legend: { display: false },
    scales: {
        xAxes: [{ type: 'timeline', position: 'bottom' }],
        yAxes: [{ type: 'category', position: 'left', offset: true, gridLines: { offsetGridLines: true } }]
    }
};

// --------------------------------------------------------------------------------------
// Arrowline chart type
// --------------------------------------------------------------------------------------

// An arrowline's arrow: its outline in a box ARROW_BOX px square, pointing up (rotated to
// its direction about the box's middle, scaled there to its length); a point of
// ARROW_POINT_RADIUS for no length. Its whole length ARROW_LENGTH_FACTOR times its head and
// shaft's first one (13.93 px), its head as it was — 10 px wide, 5 px long —, centred in its box
const ARROW_BOX = 24, ARROW_POINT_RADIUS = 1.5, ARROW_LENGTH_FACTOR = 1.7;
// (an arrow whose length isn't given — no arrowLength, or its entity without a value there —:
// that part of its whole length, its extremes' sectors and whole disc that part of theirs)
const ARROW_NO_LENGTH = 0.8;
const ARROW_LENGTH = 13.93 * ARROW_LENGTH_FACTOR;
// (its tip, in its box; its shaft, from the head's base to its end — its base —, its width)
const ARROW_TIP = ( ARROW_BOX - ARROW_LENGTH ) / 2;
const ARROW_SHAFT = [ARROW_TIP + 5, ARROW_TIP + ARROW_LENGTH], ARROW_SHAFT_WIDTH = 2;
const ARROW_PATH = typeof Path2D !== 'undefined' ? new Path2D(`M7.03 ${ARROW_SHAFT[0]}H11.03V${ARROW_SHAFT[1]}H13.04V${ARROW_SHAFT[0]}H17.03L12.03 ${ARROW_TIP}Z`) : null;
// (the same arrow in two parts — drawn so when its shaft is dashed: its head; its shaft)
const ARROW_HEAD = typeof Path2D !== 'undefined' ? new Path2D(`M7.03 ${ARROW_SHAFT[0]}H17.03L12.03 ${ARROW_TIP}Z`) : null;

Chart.controllers.arrowline = Chart.controllers.timeline.extend({

    rowHeight: () => ARROW_BOX + 6,

    // (the tooltip's color box: the arrow's color — its block's, else the dataset's)
    look: function(row, index) {
        const ds = this.getDataset();
        return { backgroundColor: ds.arrowColors?.[index] ?? ds.arrowColor ?? textColorOf(this.chart), text: row[2] };
    },

    draw: function() {

        const ds = this.chart.data.datasets[this.index];
        const arrowColor = ds?.arrowColor ?? textColorOf(this.chart);
        const fill = ds?.arrowBackground;

        var metaData = this.getMeta().data;

        if( !metaData.length ) return;

        const ctx = this.chart.ctx;
        const area = this.chart.chartArea;

        // (the room between two arrows: the dataset's arrowSpacing, the card's — each arrow the
        // mean of that zone)
        const arrow_spacing = ds.arrowSpacing;

        const n = Math.ceil((area.right - area.left) / arrow_spacing);

        const ybar = metaData[0]._view.y + metaData[0]._view.height / 2;
        const left = el => el._view.x, right = el => el._view.x + el._view.width;

        // (the band behind the arrows: the dataset's arrowBackground — or each block's, its
        // arrowBackgrounds, under the block)
        const y0 = ybar - ARROW_BOX / 2;
        ctx.lineWidth = 0;
        // (a fill fading out — { fade: color }, the dataset's arrowFade —: its color at the
        // band's top, fading out downwards)
        const _style = f => {
            if( typeof f !== 'object' ) return f;
            return fadeOut(ctx, y0 - 3, y0 + ARROW_BOX + 3, f.fade);
        };
        if( ds?.arrowBackgrounds ) {
            metaData.forEach((m, k) => {
                const f = ds.arrowBackgrounds[k], x0 = Math.round(Math.max(area.left, left(m))), x1 = Math.round(Math.min(area.right, right(m)));
                if( !f || x1 <= x0 ) return;
                ctx.fillStyle = _style(f);
                ctx.fillRect(x0, y0-3, x1 - x0, ARROW_BOX+6);
            });
        } else if( ds?.arrowFade || fill ) {
            ctx.fillStyle = _style(ds?.arrowFade ? { fade: ds.arrowFade } : fill);
            ctx.fillRect(area.left, y0-3, area.right - area.left, ARROW_BOX+6);
        }

        const origMatrix = ctx.getTransform();

        let xScale = this.getScaleForId(this.getMeta().xAxisID);
        let xp = xScale.getPixelForValue(moment().startOf('day'));
        let ofs = xp % arrow_spacing;

        // (its arrows' length — the dataset's arrowLength, see deps/timeline.js.md: none, every
        // arrow ARROW_NO_LENGTH of its whole length; { fraction }, every arrow that part of it;
        // { max }, a length x over max — its absolute value, at most the whole length; max 0, a
        // point —, none (undefined) ARROW_NO_LENGTH of it, its shaft dashed; none: no length given)
        const L = ds?.arrowLength;
        const lengthOf = x => !L ? { k: ARROW_NO_LENGTH, none: true } : L.fraction !== undefined ? { k: L.fraction }
            : x === undefined ? { k: ARROW_NO_LENGTH, none: true, dashed: true } : { k: L.max > 0 ? Math.min(1, Math.abs(x) / L.max) : 0 };
        // (a full turn is the dataset's arrowPeriod — the entity's circular period, else the
        // card's default one — so an angle in radians or grads points the right way too)
        const _angle = v => ( v / ds.arrowPeriod * 360 + 180 ) / 180.0 * Math.PI;
        // (its means: circular for a circular entity — the dataset's circularPeriod, its period;
        // null: a number's, as they are —, see deps/timeline.js.md)
        const P = ds.circularPeriod;
        const _mean = (items, value, w) => meanOf(items, P, value, w).mean;
        const _diff = d => P ? wrapDiff(d, P) : d;

        let j = 0;

        // (the arrows and their extremes cut at their band — the chart's width, the band's height)
        ctx.save();
        ctx.beginPath();
        ctx.rect(area.left, y0 - 3, area.right - area.left, ARROW_BOX + 6);
        ctx.clip();

        for( let i = 0; i < n; i++ ) {

            const x0 = i * arrow_spacing + area.left + ofs;
            const xmid = x0 + ARROW_BOX / 2;

            // (its zone: arrow_spacing wide, its middle the arrow's — the rows in it, each the
            // part of it there, f)
            const za = xmid - arrow_spacing / 2, zb = xmid + arrow_spacing / 2;
            while( j < metaData.length && right(metaData[j]) <= za ) j++;
            const items = [];
            let at = -1;
            for( let k = j; k < metaData.length; k++ ) {
                const p0 = left(metaData[k]), p1 = right(metaData[k]);
                if( p0 >= zb ) break;
                const f = p1 > p0 ? ( Math.min(p1, zb) - Math.max(p0, za) ) / ( p1 - p0 ) : 1;
                if( f > 0 ) items.push({ r: ds.data[k], f });
                if( p0 <= xmid && xmid < p1 ) at = k;
            }
            // (no row under its middle: no arrow — a gap, before the first value, after now)
            if( at < 0 || !items.length ) continue;

            // (its direction: the mean of the rows in its zone — the one rule, _mean —,
            // each weighted by how long its values last there, times their length when the
            // dataset's arrowWeighting is length and a length is known there)
            const _len = items.filter(it => it.r[4].lenWeight > 0);
            const value = ds?.arrowWeighting === 'length' && L?.max !== undefined && _len.length
                ? _mean(_len, it => it.r[4].byLen, it => it.f * it.r[4].lenWeight)
                : _mean(items, it => it.r[2], it => it.f * it.r[4].span);
            // (its length: the mean of those known there, each weighted by how long; its
            // highest, the extremes')
            const _known = items.filter(it => it.r[3] !== undefined && it.r[4].lenSpan > 0);
            const _lenMean = _known.length ? meanOf(_known, 0, it => it.r[3], it => it.f * it.r[4].lenSpan).mean : undefined;
            const _max = _known.length ? _known.reduce((m, it) => Math.max(m, it.r[4].lenMax), -Infinity) : undefined;

            const { k, dashed, none } = lengthOf(_lenMean);
            // (its color: the row's under its middle — the dataset's arrowColors —, else the dataset's)
            const color = ds?.arrowColors?.[at] ?? arrowColor;
            ctx.setTransform(origMatrix);
            ctx.translate(xmid, ybar);

            // (its extremes — the rows' sides, showMinMax: see deps/timeline.js.md —: from its
            // base, a sector of a disc on each side asked, to the lowest — anticlockwise, min —
            // and the highest direction — clockwise, max — around its own, its radius its longest
            // length there, in its color at Chart.hecMinMaxBandAlpha)
            let lo = 0, hi = 0;
            for( const it of items ) {
                const sides = it.r[4].sides;
                if( sides?.min ) lo = Math.min(lo, _diff(it.r[2] + it.r[4].lo - value));
                if( sides?.max ) hi = Math.max(hi, _diff(it.r[2] + it.r[4].hi - value));
            }
            // (a whole turn or more in its zone — its rows' turns joined in time order, each from
            // where the one before ended, the shortest way —: every direction, a whole disc)
            let _whole = false;
            if( P && items.some(it => it.r[4].sides) ) {
                let U = null, prev = 0, lowest = 0, highest = 0;
                for( const it of items ) {
                    const tr = it.r[4].turn;
                    if( !tr ) continue;
                    const at = U === null ? 0 : U + wrapDiff(tr.first - prev, P);
                    lowest = Math.min(lowest, at + tr.lo); highest = Math.max(highest, at + tr.hi);
                    U = at + tr.last; prev = Chart.hecCircular.wrap(tr.first + tr.last, P);
                }
                _whole = highest - lowest >= P;
            }
            // (its radius within the band: at most from the foot of an upright arrow as long as
            // this one — its base, half its length below the middle — to the band's top, half
            // its height above: the same whatever its direction)
            const base = ( ARROW_SHAFT[1] - ARROW_BOX / 2 ) * k;
            const reach = Math.min(( ARROW_SHAFT[1] - ARROW_TIP ) * lengthOf(_max).k, ( ARROW_BOX + 6 ) / 2 + base);
            if( _whole && reach > 0 ) {
                // (a whole disc about the arrow's middle — no side to start from —, within the
                // band; ARROW_NO_LENGTH of that with no length given)
                ctx.fillStyle = _color(color).alpha(Chart.hecMinMaxBandAlpha).rgbString();
                ctx.beginPath();
                ctx.arc(0, 0, Math.min(reach, ( ARROW_BOX + 6 ) / 2) * ( none ? ARROW_NO_LENGTH : 1 ), 0, 2 * Math.PI);
                ctx.fill();
            } else if( ( lo < 0 || hi > 0 ) && reach > 0 && k > 0 ) {
                const a = _angle(value);
                const bx = -Math.sin(a) * base, by = Math.cos(a) * base;
                // (a direction's angle on the canvas: 0 to the right, clockwise — the arrow's
                // pointing up turned by _angle)
                const _canvas = v => _angle(v) - Math.PI / 2;
                ctx.fillStyle = _color(color).alpha(Chart.hecMinMaxBandAlpha).rgbString();
                for( const [p, q] of [[value + lo, value], [value, value + hi]] ) {
                    if( p === q ) continue;
                    ctx.beginPath();
                    ctx.moveTo(bx, by);
                    ctx.arc(bx, by, reach, _canvas(p), _canvas(q));
                    ctx.closePath();
                    ctx.fill();
                }
            }

            if( k <= 0 ) {
                // (no length: a point)
                ctx.beginPath();
                ctx.arc(0, 0, ARROW_POINT_RADIUS, 0, 2 * Math.PI);
                ctx.fillStyle = color;
                ctx.fill();
                continue;
            }
            ctx.rotate(_angle(value));
            ctx.scale(k, k);
            ctx.translate(-ARROW_BOX / 2, -ARROW_BOX / 2);
            if( dashed ) {
                // (its head as always, its shaft dashed)
                ctx.fillStyle = color;
                ctx.fill(ARROW_HEAD);
                ctx.beginPath();
                ctx.moveTo(ARROW_BOX / 2, ARROW_SHAFT[0]);
                ctx.lineTo(ARROW_BOX / 2, ARROW_SHAFT[1]);
                ctx.setLineDash([2, 2]);
                ctx.lineWidth = ARROW_SHAFT_WIDTH;
                ctx.strokeStyle = color;
                ctx.stroke();
                ctx.setLineDash([]);
            } else {
                ctx.fillStyle = color;
                ctx.fill(ARROW_PATH);
            }

        }

        ctx.restore();
        this.chart.ctx.setTransform(origMatrix);
    },

    // (its elements never drawn — its arrows are, from its rows —: nothing highlighted for its
    // tooltip either, see deps/chart-hec.js hecDrawHighlighted)
    hecDrawHighlighted: helpers.noop

});

Chart.defaults.arrowline = Chart.defaults.timeline;
