import { fillCircle } from "../draw";
import { ZzxPainter } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 颜色轮 —— 按 SGL 的 sgl_colorwheel_construct_cb 画：
// 外圈色相环 + 内部饱和度/明度方块 + 圆形旋钮
////////////////////////////////////////////////////////////////////////////////

/** 环带占外半径的百分比 */
const RING_PERCENT = 30;
/** 环与内方块之间的缝隙（px） */
const GAP = 2;
/** 内方块里旋钮的半径（px） */
const KNOB_RADIUS = 6;
/** 环上指示点的半径（px） */
const MARK_RADIUS = 3;
/** 外圈分段数 */
const RING_SEGMENTS = 72;
/** 内方块竖条数 */
const SQUARE_STRIPS = 48;

interface Hsv {
    h: number;
    s: number;
    v: number;
}

function clamp255(value: number): number {
    return Math.max(0, Math.min(255, Math.round(value)));
}

/** HSV（色相 0~360，饱和度 / 明度 0~255）→ css 颜色 */
function hsv2rgb(h: number, s: number, v: number): string {
    const hue = ((h % 360) + 360) % 360;
    const sat = clamp255(s);
    const val = clamp255(v);

    const c = (val * sat) / 255;
    const hp = hue / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    const m = val - c;

    let r = 0;
    let g = 0;
    let b = 0;
    if (hp < 1) {
        r = c;
        g = x;
    } else if (hp < 2) {
        r = x;
        g = c;
    } else if (hp < 3) {
        g = c;
        b = x;
    } else if (hp < 4) {
        g = x;
        b = c;
    } else if (hp < 5) {
        r = x;
        b = c;
    } else {
        r = c;
        b = x;
    }

    return `rgb(${Math.round(r + m)},${Math.round(g + m)},${Math.round(b + m)})`;
}

/** css 颜色 → HSV */
function rgb2hsv(color: string): Hsv {
    const match = color.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    const r = match ? +match[1] : 255;
    const g = match ? +match[2] : 0;
    const b = match ? +match[3] : 0;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const diff = max - min;

    let h = 0;
    if (diff !== 0) {
        if (max === r) {
            h = 60 * (((g - b) / diff) % 6);
        } else if (max === g) {
            h = 60 * ((b - r) / diff + 2);
        } else {
            h = 60 * ((r - g) / diff + 4);
        }
        if (h < 0) {
            h += 360;
        }
    }

    return { h, s: max === 0 ? 0 : (diff * 255) / max, v: max };
}

/** 模式 → 环上的维度 + 内方块的横 / 纵维度（0=色相 1=饱和度 2=明度） */
function modeDims(mode: string): { ring: number; x: number; y: number } {
    if (mode == "SATURATION") {
        return { ring: 1, x: 0, y: 2 };
    }
    if (mode == "VALUE") {
        return { ring: 2, x: 0, y: 1 };
    }
    return { ring: 0, x: 1, y: 2 };
}

function dimGet(color: Hsv, dim: number): number {
    if (dim == 0) {
        return color.h;
    }
    if (dim == 1) {
        return color.s;
    }
    return color.v;
}

function dimSet(color: Hsv, dim: number, value: number) {
    if (dim == 0) {
        color.h = ((value % 360) + 360) % 360;
    } else if (dim == 1) {
        color.s = clamp255(value);
    } else {
        color.v = clamp255(value);
    }
}

/** 外圈某一角度的颜色 */
function ringColor(color: Hsv, ringDim: number, angle: number): string {
    const ratio = (angle * 255) / 360;

    if (ringDim == 0) {
        return hsv2rgb(angle, 255, 255);
    }
    if (ringDim == 1) {
        return hsv2rgb(color.h, ratio, color.v);
    }
    return hsv2rgb(color.h, color.s, ratio);
}

/** 内方块某一点的颜色：u 横 0~1，yv 纵 0~1（0=上） */
function squareColor(
    color: Hsv,
    xDim: number,
    yDim: number,
    u: number,
    yv: number
): string {
    const point: Hsv = { h: color.h, s: color.s, v: color.v };

    dimSet(point, xDim, xDim == 0 ? u * 360 : u * 255);
    dimSet(point, yDim, yv == 0 ? 255 : 0);

    return hsv2rgb(point.h, point.s, point.v);
}

/** 旋钮描边色：亮底描黑，暗底描白 */
function edgeColor(color: string): string {
    const match = color.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    const r = match ? +match[1] : 255;
    const g = match ? +match[2] : 255;
    const b = match ? +match[3] : 255;
    const lum = (r * 30 + g * 59 + b * 11) / 100;

    return lum > 140 ? "rgb(0,0,0)" : "rgb(255,255,255)";
}

export const paintColorwheel: ZzxPainter = (ctx, widget, rect) => {
    const w = widget as any;

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const radius = Math.floor(Math.min(rect.w, rect.h) / 2);
    if (radius <= 2) {
        return;
    }

    const ringWidth = Math.max(2, Math.floor((radius * RING_PERCENT) / 100));
    const ringIn = radius - ringWidth;
    const square = ringIn - GAP;
    if (square <= 0) {
        return;
    }

    const mode = typeof w.mode == "string" ? w.mode : "HUE";
    const dims = modeDims(mode);
    const color = rgb2hsv(typeof w.color == "string" ? w.color : "rgb(255,0,0)");
    const knobRecolor = w.knobRecolor === true;

    const squareSize = square * 2;
    const squareX = cx - square;
    const squareY = cy - square;

    // 内方块：竖条 + 竖向渐变（横向定一个维度，纵向另一个）
    ctx.save();
    for (let i = 0; i < SQUARE_STRIPS; i++) {
        const u = i / SQUARE_STRIPS;
        const grad = ctx.createLinearGradient(0, squareY, 0, squareY + squareSize);
        grad.addColorStop(0, squareColor(color, dims.x, dims.y, u, 0));
        grad.addColorStop(1, squareColor(color, dims.x, dims.y, u, 1));
        ctx.fillStyle = grad;
        ctx.fillRect(
            squareX + u * squareSize,
            squareY,
            squareSize / SQUARE_STRIPS + 1,
            squareSize
        );
    }
    ctx.restore();

    // 外圈环
    ctx.save();
    for (let i = 0; i < RING_SEGMENTS; i++) {
        const a0 = (i / RING_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
        const a1 = ((i + 1) / RING_SEGMENTS) * Math.PI * 2 - Math.PI / 2;
        const angle = ((i + 0.5) / RING_SEGMENTS) * 360;

        ctx.beginPath();
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.arc(cx, cy, ringIn, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = ringColor(color, dims.ring, angle);
        ctx.fill();
    }
    ctx.restore();

    // 内方块里的旋钮：指示当前颜色
    const xValue = dimGet(color, dims.x);
    const yValue = dimGet(color, dims.y);
    const u = dims.x == 0 ? (xValue / 360) * 255 : xValue;
    const v = dims.y == 0 ? (yValue / 360) * 255 : yValue;
    const knobX = squareX + (clamp255(u) / 255) * squareSize;
    const knobY = squareY + ((255 - clamp255(v)) / 255) * squareSize;
    const knobFill = knobRecolor
        ? hsv2rgb(color.h, color.s, color.v)
        : "rgb(255,255,255)";

    fillCircle(ctx, knobX, knobY, KNOB_RADIUS + 1, edgeColor(knobFill), 255);
    fillCircle(ctx, knobX, knobY, KNOB_RADIUS, knobFill, 255);

    // 环上的指示点：环表示的那个维度当前在哪个角度
    const ringValue = dimGet(color, dims.ring);
    const angle = dims.ring == 0 ? ringValue : (ringValue / 255) * 360;
    const markRadius = (ringIn + radius) / 2;
    const markX = cx + markRadius * Math.sin((angle * Math.PI) / 180);
    const markY = cy - markRadius * Math.cos((angle * Math.PI) / 180);

    fillCircle(ctx, markX, markY, MARK_RADIUS + 1, "rgb(0,0,0)", 255);
    fillCircle(ctx, markX, markY, MARK_RADIUS, ringColor(color, dims.ring, angle), 255);
};
