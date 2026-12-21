import { findBitmap } from "project-editor/project/assets";
import { resolveColor, resolveFont } from "../style";
import { bgImageElement } from "./shapes";
import {
    clipRoundRect,
    drawLine,
    drawText,
    fillCircle,
    fillRect,
    measureText,
    strokeRect
} from "../draw";
import { ZzxPainter, ZzxRect } from "../types";
import {
    getSpectrumDemoFrames,
    isFixedSpectrumVariant,
    resampleSpectrum,
    SPECTRUM_MIN_BAR_HEIGHT,
    spectrumBandFrequency,
    spectrumFrequencyLabel,
    spectrumHueMidColor
} from "project-editor/zzx/spectrum-data";

////////////////////////////////////////////////////////////////////////////////
// 频谱：LVGL 没有这个控件，画布上自己画
//
// 每帧都会重画一次，所以动画状态放在模块里，不占工程文件
////////////////////////////////////////////////////////////////////////////////

/* 每个控件一份运行时状态：峰值、瀑布历史、当前数据帧号 */
type SpectrumState = {
    frameIndex: number;
    peaks: number[];
    rows: number[][];
};

const spectrumState = new Map<string, SpectrumState>();

/* 频谱内容不跟背景透明度绑定：背景透明时内容照样看得见 */
const CONTENT_ALPHA = 255;

/* 频率轴占的高度：跟设备端的 ZZX_SPEC_AXIS_H 一致 */
const SPECTRUM_AXIS_H = 14;

type SpectrumParams = {
    variant: string;
    bands: number;
    demoData: string;
    fps: number;

    barGap: number;
    barMinHeight: number;
    gradient: boolean;
    barColorStart: string;
    barColorEnd: string;
    classicColorStart: string;
    classicColorEnd: string;
    neonColorStart: string;
    neonColorEnd: string;
    mirror: boolean;
    negativeOpa: number;
    rainDots: number;
    rainDotColor: string;
    topBar: boolean;
    topBarPosition: number;
    topBarWidth: number;
    topBarColor: string;
    showPeak: boolean;
    peakFallSpeed: number;
    peakColor: string;

    showFreqAxis: boolean;
    freqMin: number;
    freqMax: number;

    curveWidth: number;
    curveColor: string;
    curveFill: boolean;
    fillColorStart: string;
    fillColorEnd: string;
    curveBase: number;
    cutEnd: number;
    smooth: boolean;
    showGrid: boolean;

    dialImage: string;
    needleLength: number;
    needleWidth: number;
    needleColor: string;
    startAngle: number;
    endAngle: number;
    tickCount: number;
    showPeakLabel: boolean;

    radialInner: number;
    radialBands: number;

    waterfallRows: number;
    waterfallColorStart: string;
    waterfallColorEnd: string;
};

function num(value: any, fallback: number) {
    const n = Number(value);
    return isFinite(n) ? n : fallback;
}

function readParams(widget: any): SpectrumParams {
    const variant = widget.variant ?? "bars";
    const classicColorStart = widget.classicColorStart ?? "#00C000";
    const classicColorEnd = widget.classicColorEnd ?? "#E04000";
    const neonColorStart = widget.neonColorStart ?? "#FF00E5";
    const neonColorEnd = widget.neonColorEnd ?? "#00FFF0";

    // 雨点色没单独设过时跟柱子顶端同色，跟老工程一致
    let barEnd = widget.barColorEnd ?? "#FF3D71";
    if (variant == "preset-classic") {
        barEnd = classicColorEnd;
    } else if (variant == "preset-neon") {
        barEnd = neonColorEnd;
    }

    const p: SpectrumParams = {
        variant,
        bands: Math.max(1, Math.round(num(widget.bands, 32))),
        demoData: widget.demoData ?? "music",
        fps: Math.max(1, Math.min(60, num(widget.fps, 30))),

        barGap: Math.max(0, num(widget.barGap, 1)),
        barMinHeight: Math.max(
            SPECTRUM_MIN_BAR_HEIGHT,
            num(widget.barMinHeight, SPECTRUM_MIN_BAR_HEIGHT)
        ),
        gradient: widget.gradient !== false,
        barColorStart: widget.barColorStart ?? "#00E5FF",
        barColorEnd: widget.barColorEnd ?? "#FF3D71",
        classicColorStart,
        classicColorEnd,
        neonColorStart,
        neonColorEnd,
        mirror: widget.mirror === true,
        negativeOpa: Math.max(0, Math.min(255, num(widget.negativeOpa, 255))),
        rainDots: Math.max(0, Math.min(16, Math.round(num(widget.rainDots, 0)))),
        rainDotColor: widget.rainDotColor ?? barEnd,
        topBar: widget.topBar === true,
        topBarPosition: Math.max(
            0,
            Math.min(100, num(widget.topBarPosition, 0))
        ),
        topBarWidth: Math.max(1, num(widget.topBarWidth, 2)),
        topBarColor: widget.topBarColor ?? "#FFFFFF",
        showPeak: widget.showPeak === true,
        peakFallSpeed: Math.max(0.1, num(widget.peakFallSpeed, 1)),
        peakColor: widget.peakColor ?? "#FFFFFF",

        showFreqAxis: widget.showFreqAxis !== false,
        freqMin: Math.max(1, num(widget.freqMin, 20)),
        freqMax: Math.max(1, num(widget.freqMax, 20000)),

        curveWidth: Math.max(1, num(widget.curveWidth, 2)),
        curveColor: widget.curveColor ?? "#00E5FF",
        curveFill: widget.curveFill === true,
        fillColorStart: widget.fillColorStart ?? "#00E5FF",
        fillColorEnd: widget.fillColorEnd ?? "#003344",
        curveBase: Math.max(0, Math.min(100, num(widget.curveBase, 100))),
        cutEnd: Math.max(1, Math.min(100, num(widget.cutEnd, 100))),
        smooth: widget.smooth !== false,
        showGrid: widget.showGrid === true,

        dialImage: widget.dialImage ?? "",
        needleLength: Math.max(10, Math.min(100, num(widget.needleLength, 80))),
        needleWidth: Math.max(1, num(widget.needleWidth, 3)),
        needleColor: widget.needleColor ?? "#FF3D71",
        startAngle: num(widget.startAngle, 210),
        endAngle: num(widget.endAngle, -30),
        tickCount: Math.max(0, Math.round(num(widget.tickCount, 9))),
        showPeakLabel: widget.showPeakLabel !== false,

        radialInner: Math.max(0, Math.min(90, num(widget.radialInner, 30))),
        radialBands: Math.max(
            3,
            Math.min(256, Math.round(num(widget.radialBands, 48)))
        ),

        waterfallRows: Math.max(4, Math.min(200, num(widget.waterfallRows, 40))),
        waterfallColorStart: widget.waterfallColorStart ?? "#003344",
        waterfallColorEnd: widget.waterfallColorEnd ?? "#00E5FF"
    };

    if (p.freqMax <= p.freqMin) {
        p.freqMax = p.freqMin * 1000;
    }

    if (isFixedSpectrumVariant(p.variant)) {
        applyPreset(p, p.variant);
    }

    return p;
}

/* 固定外观的样式：颜色、间距写死，条数、频率轴、帧率用控件上的值 */
function applyPreset(p: SpectrumParams, variant: string) {
    if (variant == "preset-classic") {
        p.barGap = 2;
        p.gradient = true;
        p.barColorStart = "#00C000";
        p.barColorEnd = "#E8E800";
        p.mirror = false;
        p.showPeak = false;
        return;
    }

    if (variant == "preset-neon") {
        p.barGap = 1;
        p.gradient = true;
        p.barColorStart = "#FF00E5";
        p.barColorEnd = "#00FFF0";
        p.mirror = false;
        p.showPeak = false;
        p.showFreqAxis = false;
    }
}

function currentFrame(p: SpectrumParams): { data: number[]; index: number } {
    const frames = getSpectrumDemoFrames(p.demoData);
    if (frames.length == 0) {
        return { data: [], index: 0 };
    }
    const index =
        Math.floor((Date.now() / 1000) * p.fps) % frames.length;
    return { data: resampleSpectrum(frames[index], p.bands), index };
}

////////////////////////////////////////////////////////////////////////////////
// 画图辅助
////////////////////////////////////////////////////////////////////////////////

function drawBackground(
    ctx: CanvasRenderingContext2D,
    rect: ZzxRect,
    style: any,
    widget: any,
    runtime: any
) {
    // 背景图走样式面板的「背景图」：等比居中，不拉变形
    fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);

    const image = bgImageElement(widget, runtime);
    if (image) {
        const iw = image.naturalWidth || image.width;
        const ih = image.naturalHeight || image.height;
        if (iw > 0 && ih > 0) {
            const scale = Math.min(rect.w / iw, rect.h / ih);
            const w = iw * scale;
            const h = ih * scale;
            ctx.save();
            ctx.globalAlpha = style.bgOpa / 255;
            clipRoundRect(ctx, rect, style.radius);
            ctx.drawImage(
                image,
                rect.x + (rect.w - w) / 2,
                rect.y + (rect.h - h) / 2,
                w,
                h
            );
            ctx.restore();
        }
    }

    if (style.borderWidth > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            CONTENT_ALPHA,
            style.borderWidth
        );
    }
}

/* 柱子排布：宽度按控件宽度自动分 */
function barLayout(rect: ZzxRect, count: number, gap: number) {
    const totalGap = gap * Math.max(0, count - 1);
    const width = Math.max(1, (rect.w - totalGap) / count);
    return { width, step: width + gap };
}

function barHeight(value: number, available: number, minHeight: number) {
    const h = (Math.max(0, Math.min(100, value)) / 100) * available;
    return Math.max(minHeight, h);
}

/* 竖直渐变：所有柱子共用一条渐变轴，下边是起始色 */
function makeVerticalGradient(
    ctx: CanvasRenderingContext2D,
    top: number,
    bottom: number,
    startColor: string,
    endColor: string
) {
    const grad = ctx.createLinearGradient(0, bottom, 0, top);
    grad.addColorStop(0, startColor);
    grad.addColorStop(1, endColor);
    return grad;
}

/* 频率轴：标出几个主要频率 */
function drawFreqAxis(
    ctx: CanvasRenderingContext2D,
    rect: ZzxRect,
    p: SpectrumParams,
    font: string,
    color: string,
    alpha: number
) {
    if (!p.showFreqAxis) {
        return;
    }

    const marks = [100, 1000, 10000].filter(
        f => f >= p.freqMin && f <= p.freqMax
    );
    if (marks.length == 0) {
        return;
    }

    const fontHeight = Math.min(
        parseInt(font.match(/(\d+)px/)?.[1] || "14"),
        SPECTRUM_AXIS_H
    );
    const y = rect.y + rect.h - fontHeight;

    for (const f of marks) {
        const t = Math.log(f / p.freqMin) / Math.log(p.freqMax / p.freqMin);
        let x = rect.x + t * rect.w;
        if (x > rect.x + rect.w - 1) x = rect.x + rect.w - 1;
        const label = spectrumFrequencyLabel(f);

        drawLine(
            ctx,
            x,
            rect.y + rect.h - 1,
            x,
            rect.y + rect.h - 3,
            color,
            alpha,
            1
        );

        const tw = measureText(ctx, label, font);
        drawText(
            ctx,
            label,
            Math.max(rect.x, Math.min(rect.x + rect.w - tw, x - tw / 2)),
            y,
            color,
            alpha,
            font
        );
    }
}

/* 扇形：径向柱子和刻度都用它 */
function fillSector(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rIn: number,
    rOut: number,
    a0: number,
    a1: number,
    color: string | CanvasGradient,
    alpha: number
) {
    if (rOut <= 0 || a1 <= a0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, a0, a1);
    ctx.arc(cx, cy, Math.max(0, rIn), a1, a0, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

/* 角度：0 度在正上方，顺时针 */
function angleRad(deg: number) {
    return ((deg - 90) * Math.PI) / 180;
}

/* 稳定的伪随机：同一列同一个点每帧位置不同，帧间连续 */
function hashNoise(a: number, b: number) {
    const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
}

////////////////////////////////////////////////////////////////////////////////
// 柱形图
////////////////////////////////////////////////////////////////////////////////

function paintBars(
    ctx: CanvasRenderingContext2D,
    widget: any,
    rect: ZzxRect,
    style: any,
    theme: any,
    p: SpectrumParams,
    data: number[],
    state: SpectrumState,
    changed: boolean,
    runtime: any
) {
    const axisSpace = p.showFreqAxis ? SPECTRUM_AXIS_H : 0;
    const plot: ZzxRect = {
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: Math.max(1, rect.h - axisSpace)
    };

    const baseline = p.mirror ? plot.y + plot.h / 2 : plot.y + plot.h;
    const available = p.mirror ? plot.h / 2 : plot.h;

    const layout = barLayout(plot, p.bands, p.barGap);

    // 经典预设：三段渐变
    const classic = p.variant == "preset-classic";
    // 霓虹预设：发光
    const neon = p.variant == "preset-neon";

    const startColor = resolveColor(
        runtime,
        classic
            ? p.classicColorStart
            : neon
              ? p.neonColorStart
              : p.barColorStart
    );
    const endColor = resolveColor(
        runtime,
        classic ? p.classicColorEnd : neon ? p.neonColorEnd : p.barColorEnd
    );

    const grad = p.gradient
        ? makeVerticalGradient(
              ctx,
              baseline - available,
              baseline,
              startColor,
              endColor
          )
        : startColor;

    let classicGrad: CanvasGradient | undefined;
    if (classic) {
        // 中间色取两端色相的中点
        const mid = spectrumHueMidColor(
            runtime.parseColor(p.classicColorStart).colorNum,
            runtime.parseColor(p.classicColorEnd).colorNum
        );
        classicGrad = ctx.createLinearGradient(0, baseline, 0, baseline - available);
        classicGrad.addColorStop(0, startColor);
        classicGrad.addColorStop(
            0.6,
            `rgb(${(mid >> 16) & 0xff},${(mid >> 8) & 0xff},${mid & 0xff})`
        );
        classicGrad.addColorStop(1, endColor);
    }

    // 峰值保持：按数据帧推进，画布重绘不影响
    let peaks: number[] | undefined;
    if (p.showPeak) {
        if (changed || state.peaks.length != p.bands) {
            const prev = state.peaks;
            const next =
                prev.length == p.bands ? prev.slice() : new Array(p.bands).fill(0);
            for (let i = 0; i < p.bands; i++) {
                const v = data[i] ?? 0;
                if (v >= next[i]) {
                    next[i] = v;
                } else {
                    next[i] = Math.max(0, next[i] - p.peakFallSpeed);
                }
            }
            state.peaks = next;
        }
        peaks = state.peaks;
    }

    // 负半轴单独一层透明度
    const negAlpha = p.negativeOpa / 255;

    for (let i = 0; i < p.bands; i++) {
        const value = data[i] ?? 0;
        const h = barHeight(value, available, p.barMinHeight);
        const x = plot.x + i * layout.step;
        const w = Math.max(1, layout.width);

        ctx.save();
        ctx.globalAlpha = CONTENT_ALPHA / 255;
        if (neon) {
            ctx.shadowBlur = 8;
            ctx.shadowColor = startColor;
        }
        ctx.fillStyle = classicGrad ?? grad;
        ctx.fillRect(x, baseline - h, w, h);
        ctx.restore();

        if (p.mirror) {
            ctx.save();
            ctx.globalAlpha = negAlpha;
            if (neon) {
                ctx.shadowBlur = 8;
                ctx.shadowColor = startColor;
            }
            ctx.fillStyle = classicGrad ?? grad;
            ctx.fillRect(x, baseline, w, h);
            ctx.restore();
        }
    }

    // 雨点：每列在柱顶上方排一串小点
    if (p.rainDots > 0) {
        const dotR = Math.max(1, Math.min(layout.width / 2, 2.5));
        const spacing = dotR * 2.8;
        const dotColor = resolveColor(runtime, p.rainDotColor);

        for (let i = 0; i < p.bands; i++) {
            const value = data[i] ?? 0;
            const h = barHeight(value, available, p.barMinHeight);
            const x = plot.x + i * layout.step;
            const w = Math.max(1, layout.width);
            const cx = x + w / 2;

            for (let k = 0; k < p.rainDots; k++) {
                const jitter =
                    (hashNoise(i * 97 + k * 31, state.frameIndex) - 0.5) *
                    available *
                    0.1;

                const y = baseline - h - dotR - 2 - k * spacing + jitter;
                if (y < plot.y + dotR) {
                    break;
                }
                fillCircle(ctx, cx, y, dotR, dotColor, CONTENT_ALPHA);

                if (p.mirror) {
                    const my = baseline + h + dotR + 2 + k * spacing + jitter;
                    if (my > plot.y + plot.h - dotR) {
                        break;
                    }
                    fillCircle(ctx, cx, my, dotR, dotColor, negAlpha * 255);
                }
            }
        }
    }

    if (peaks) {
        const peakColor = resolveColor(runtime, p.peakColor);
        for (let i = 0; i < p.bands; i++) {
            const h = barHeight(peaks[i], available, 1);
            const x = plot.x + i * layout.step;
            const w = Math.max(1, layout.width);
            drawLine(
                ctx,
                x,
                baseline - h,
                x + w,
                baseline - h,
                peakColor,
                CONTENT_ALPHA,
                2
            );
            if (p.mirror) {
                drawLine(
                    ctx,
                    x,
                    baseline + h,
                    x + w,
                    baseline + h,
                    peakColor,
                    CONTENT_ALPHA,
                    2
                );
            }
        }
    }

    // 顶部横条
    if (p.topBar) {
        const y = plot.y + (p.topBarPosition / 100) * plot.h;
        ctx.save();
        ctx.globalAlpha = CONTENT_ALPHA / 255;
        ctx.strokeStyle = resolveColor(runtime, p.topBarColor);
        ctx.lineWidth = p.topBarWidth;
        if (neon) {
            ctx.shadowBlur = 8;
            ctx.shadowColor = startColor;
        }
        ctx.beginPath();
        ctx.moveTo(plot.x, y);
        ctx.lineTo(plot.x + plot.w, y);
        ctx.stroke();
        ctx.restore();
    }

    // 基线
    drawLine(
        ctx,
        plot.x,
        baseline,
        plot.x + plot.w,
        baseline,
        style.borderColor,
        CONTENT_ALPHA,
        1
    );

    drawFreqAxis(
        ctx,
        rect,
        p,
        resolveFont(widget, theme),
        style.textColor,
        CONTENT_ALPHA
    );
}

////////////////////////////////////////////////////////////////////////////////
// 曲线 / 面积
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function paintCurve(
    ctx: CanvasRenderingContext2D,
    widget: any,
    rect: ZzxRect,
    style: any,
    theme: any,
    p: SpectrumParams,
    data: number[],
    runtime: any
) {
    const axisSpace = p.showFreqAxis ? SPECTRUM_AXIS_H : 0;
    const plot: ZzxRect = {
        x: rect.x,
        y: rect.y,
        w: rect.w,
        h: Math.max(1, rect.h - axisSpace)
    };

    // 基线：curveBase 是基线离顶部的百分比，100 表示贴着底
    const baseline = plot.y + (p.curveBase / 100) * plot.h;
    const width = plot.w * (p.cutEnd / 100);
    const count = p.bands;

    if (p.showGrid) {
        for (let i = 1; i < 4; i++) {
            const gy = plot.y + (plot.h / 4) * i;
            drawLine(
                ctx,
                plot.x,
                gy,
                plot.x + width,
                gy,
                style.borderColor,
                CONTENT_ALPHA / 2,
                1
            );
        }
    }

    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
        const v = Math.max(0, Math.min(100, data[i] ?? 0));
        const x = plot.x + (count <= 1 ? 0 : (i / (count - 1)) * width);
        const y = baseline - (v / 100) * plot.h;
        points.push({ x, y });
    }

    if (points.length == 0) {
        return;
    }

    const tracePath = () => {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        if (p.smooth) {
            for (let i = 1; i < points.length; i++) {
                const prev = points[i - 1];
                const cur = points[i];
                const mx = (prev.x + cur.x) / 2;
                ctx.quadraticCurveTo(prev.x, prev.y, mx, (prev.y + cur.y) / 2);
            }
            const last = points[points.length - 1];
            ctx.lineTo(last.x, last.y);
        } else {
            for (let i = 1; i < points.length; i++) {
                ctx.lineTo(points[i].x, points[i].y);
            }
        }
    };

    const shouldFill = p.curveFill || p.variant == "area";
    if (shouldFill) {
        ctx.save();
        ctx.globalAlpha = CONTENT_ALPHA / 255;
        const fillGrad = ctx.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
        fillGrad.addColorStop(0, resolveColor(runtime, p.fillColorStart));
        fillGrad.addColorStop(1, resolveColor(runtime, p.fillColorEnd));
        ctx.fillStyle = fillGrad;
        tracePath();
        ctx.lineTo(points[points.length - 1].x, baseline);
        ctx.lineTo(points[0].x, baseline);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = CONTENT_ALPHA / 255;
    ctx.strokeStyle = resolveColor(runtime, p.curveColor);
    ctx.lineWidth = p.curveWidth;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    tracePath();
    ctx.stroke();
    ctx.restore();

    drawFreqAxis(
        ctx,
        rect,
        p,
        resolveFont(widget, theme),
        style.textColor,
        CONTENT_ALPHA
    );
}

////////////////////////////////////////////////////////////////////////////////
// 径向柱
////////////////////////////////////////////////////////////////////////////////

function paintRadial(
    ctx: CanvasRenderingContext2D,
    widget: any,
    rect: ZzxRect,
    style: any,
    p: SpectrumParams,
    data: number[],
    runtime: any
) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const half = Math.min(rect.w, rect.h) / 2;

    const rIn = (p.radialInner / 100) * half;
    const rOut = half - 1;
    if (rOut <= rIn) {
        return;
    }

    const count = p.radialBands;
    const step = (Math.PI * 2) / count;
    const gapRatio = Math.min(0.6, p.barGap / Math.max(1, (rOut - rIn) / 2));

    const startColor = resolveColor(runtime, p.barColorStart);
    const endColor = resolveColor(runtime, p.barColorEnd);
    const grad = p.gradient
        ? ctx.createRadialGradient(cx, cy, rIn, cx, cy, rOut)
        : null;
    if (grad) {
        grad.addColorStop(0, startColor);
        grad.addColorStop(1, endColor);
    }

    // 中心圆：背景图（Style 面板的背景图）
    const center = bgImageElement(widget, runtime);
    if (center) {
        ctx.save();
        ctx.globalAlpha = style.bgOpa / 255;
        ctx.beginPath();
        ctx.arc(cx, cy, rIn, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(center, cx - rIn, cy - rIn, rIn * 2, rIn * 2);
        ctx.restore();
    }

    for (let i = 0; i < count; i++) {
        const value = data[i] ?? 0;
        const h = barHeight(value, rOut - rIn, p.barMinHeight);
        // 0 度在正上方，顺时针
        const a0 = i * step + gapRatio / 2 - Math.PI / 2;
        const a1 = (i + 1) * step - gapRatio / 2 - Math.PI / 2;

        fillSector(
            ctx,
            cx,
            cy,
            rIn,
            rIn + h,
            a0,
            a1,
            grad ?? startColor,
            CONTENT_ALPHA
        );
    }
}

////////////////////////////////////////////////////////////////////////////////
// 指针仪表
////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function paintNeedle(
    ctx: CanvasRenderingContext2D,
    widget: any,
    rect: ZzxRect,
    style: any,
    theme: any,
    p: SpectrumParams,
    data: number[],
    runtime: any
) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const half = Math.min(rect.w, rect.h) / 2;
    const r = half - 2;

    if (r <= 4) {
        return;
    }

    // 背景图
    if (p.dialImage) {
        const bitmap = findBitmap(runtime.project, p.dialImage);
        const image = bitmap?.imageElement;
        if (image instanceof HTMLImageElement) {
            ctx.save();
            ctx.globalAlpha = style.bgOpa / 255;
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
            ctx.restore();
        }
    }

    let sweep = p.endAngle - p.startAngle;
    if (sweep <= 0) {
        sweep += 360;
    }
    const aStart = angleRad(p.startAngle);
    const aEnd = angleRad(p.startAngle + sweep);

    // 表盘底弧：刻度数为 0 时不画，只留指针
    if (p.tickCount > 0) {
        const arcColor = resolveColor(runtime, style.textColor);
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 2, aStart, aEnd);
        ctx.stroke();
        ctx.restore();
    }

    // 刻度
    if (p.tickCount > 0) {
        const tickColor = resolveColor(runtime, style.textColor);
        for (let i = 0; i <= p.tickCount; i++) {
            const t = i / p.tickCount;
            const a = aStart + (aEnd - aStart) * t;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            const rOut = r - 2;
            const rIn = rOut - (i % 5 == 0 ? r * 0.14 : r * 0.07);
            drawLine(
                ctx,
                cx + rIn * cos,
                cy + rIn * sin,
                cx + rOut * cos,
                cy + rOut * sin,
                tickColor,
                CONTENT_ALPHA,
                i % 5 == 0 ? 2 : 1
            );
        }
    }

    // 峰值频点
    let peakIndex = 0;
    let peakValue = 0;
    for (let i = 0; i < p.bands; i++) {
        const v = data[i] ?? 0;
        if (v > peakValue) {
            peakValue = v;
            peakIndex = i;
        }
    }

    const peakFreq = spectrumBandFrequency(
        peakIndex,
        p.bands,
        p.freqMin,
        p.freqMax
    );
    const t =
        Math.log(peakFreq / p.freqMin) / Math.log(p.freqMax / p.freqMin);
    const needleAngle = aStart + (aEnd - aStart) * Math.max(0, Math.min(1, t));
    const needleLen = (p.needleLength / 100) * r;

    const cos = Math.cos(needleAngle);
    const sin = Math.sin(needleAngle);
    const needleColor = resolveColor(runtime, p.needleColor);

    drawLine(
        ctx,
        cx - r * 0.15 * cos,
        cy - r * 0.15 * sin,
        cx + needleLen * cos,
        cy + needleLen * sin,
        needleColor,
        CONTENT_ALPHA,
        p.needleWidth
    );
    fillCircle(ctx, cx, cy, Math.max(3, p.needleWidth * 1.5), needleColor, CONTENT_ALPHA);

    if (p.showPeakLabel) {
        const font = resolveFont(widget, theme);
        const label = `${spectrumFrequencyLabel(peakFreq)}Hz`;
        const tw = measureText(ctx, label, font);
        drawText(
            ctx,
            label,
            cx - tw / 2,
            cy + r * 0.45,
            style.textColor,
            CONTENT_ALPHA,
            font
        );
    }
}

////////////////////////////////////////////////////////////////////////////////
// 瀑布流
////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function paintWaterfall(
    ctx: CanvasRenderingContext2D,
    widget: any,
    rect: ZzxRect,
    style: any,
    p: SpectrumParams,
    data: number[],
    state: SpectrumState,
    changed: boolean,
    runtime: any
) {
    // 每来一帧数据加一行
    if (changed && data.length > 0) {
        state.rows.push(data.slice());
        while (state.rows.length > p.waterfallRows) {
            state.rows.shift();
        }
    }

    const rows = state.rows;
    if (rows.length == 0) {
        return;
    }

    const rowHeight = rect.h / p.waterfallRows;
    const colWidth = rect.w / p.bands;
    const lowColor = resolveColor(runtime, p.waterfallColorStart);
    const highColor = resolveColor(runtime, p.waterfallColorEnd);

    // 底色铺满，再按幅度叠高色
    fillRect(ctx, rect, style.radius, lowColor, style.bgOpa);

    ctx.save();
    for (let r = 0; r < rows.length; r++) {
        const y = rect.y + r * rowHeight;
        const row = rows[r];
        // 越老的行越淡
        const age = (r + 1) / rows.length;
        for (let i = 0; i < p.bands; i++) {
            const v = Math.max(0, Math.min(100, row[i] ?? 0)) / 100;
            if (v <= 0) {
                continue;
            }
            ctx.globalAlpha = v * (0.3 + 0.7 * age);
            ctx.fillStyle = highColor;
            ctx.fillRect(
                rect.x + i * colWidth,
                y,
                Math.max(1, colWidth),
                Math.max(1, rowHeight)
            );
        }
    }
    ctx.restore();
}

////////////////////////////////////////////////////////////////////////////////

export const paintSpectrum: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    if (rect.w <= 0 || rect.h <= 0) {
        return;
    }

    const p = readParams(w);
    const { data, index } = currentFrame(p);

    drawBackground(ctx, rect, style, w, runtime);

    if (data.length == 0) {
        return;
    }

    const key = w.objID ?? "spectrum";
    let state = spectrumState.get(key);
    if (!state) {
        state = { frameIndex: -1, peaks: [], rows: [] };
        spectrumState.set(key, state);
    }
    const changed = state.frameIndex !== index;
    state.frameIndex = index;

    switch (p.variant) {
        case "line":
        case "area":
            paintCurve(ctx, w, rect, style, theme, p, data, runtime);
            break;

        case "radial":
            paintRadial(ctx, w, rect, style, p, data, runtime);
            break;

        case "needle":
            paintNeedle(ctx, w, rect, style, theme, p, data, runtime);
            break;

        case "waterfall":
            paintWaterfall(
                ctx,
                w,
                rect,
                style,
                p,
                data,
                state,
                changed,
                runtime
            );
            break;

        default:
            paintBars(
                ctx,
                w,
                rect,
                style,
                theme,
                p,
                data,
                state,
                changed,
                runtime
            );
            break;
    }
};
