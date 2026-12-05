import { resolveColor, resolveFont } from "../style";
import {
    drawLine,
    drawText,
    fillCircle,
    fillRect,
    fillRing,
    measureText
} from "../draw";
import { ZzxPainter, ZzxRect } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 电池 / 模拟时钟
////////////////////////////////////////////////////////////////////////////////

export const paintBattery: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    const alpha = style.bgOpa;
    const border = style.borderWidth;
    const r = Math.max(style.radius, 1);
    const vertical = w.vertical === true;

    const bodyX1 = rect.x + border;
    const bodyY1 = rect.y + border;
    const bodyX2 = rect.x + rect.w - border;
    const bodyY2 = rect.y + rect.h - border;
    const bodyW = bodyX2 - bodyX1;
    const bodyH = bodyY2 - bodyY1;

    if (bodyW <= 0 || bodyH <= 0) {
        return;
    }

    const capLen = vertical ? Math.max(bodyH / 20, 2) : Math.max(bodyW / 20, 2);
    const capThickW = vertical ? bodyW / 2 : Math.max(bodyH / 3, 4);
    const capThickH = vertical ? Math.max(bodyW / 3, 4) : bodyH / 3;

    const body: ZzxRect = vertical
        ? { x: bodyX1, y: bodyY1 + capLen, w: bodyW, h: bodyH - capLen }
        : { x: bodyX1, y: bodyY1, w: bodyW - capLen, h: bodyH };

    // 外壳：边框线宽固定 2
    fillRect(ctx, body, r, style.borderColor, alpha);
    fillRect(
        ctx,
        { x: body.x + 2, y: body.y + 2, w: body.w - 4, h: body.h - 4 },
        Math.max(r - 2, 0),
        style.bgColor,
        alpha
    );

    // 3D 高光 / 阴影
    if (vertical) {
        fillRect(
            ctx,
            { x: body.x, y: body.y, w: Math.max(body.w / 8, 1), h: body.h },
            r,
            "#FFFFFF",
            (alpha * 80) / 255
        );
        fillRect(
            ctx,
            {
                x: body.x + body.w - Math.max(body.w / 10, 1),
                y: body.y,
                w: Math.max(body.w / 10, 1),
                h: body.h
            },
            0,
            "#000000",
            (alpha * 90) / 255
        );
    } else {
        fillRect(
            ctx,
            { x: body.x, y: body.y, w: body.w, h: Math.max(body.h / 8, 1) },
            r,
            "#FFFFFF",
            (alpha * 80) / 255
        );
        fillRect(
            ctx,
            {
                x: body.x,
                y: body.y + body.h - Math.max(body.h / 10, 1),
                w: body.w,
                h: Math.max(body.h / 10, 1)
            },
            0,
            "#000000",
            (alpha * 90) / 255
        );
    }

    // 电量填充
    const pad = 3;
    const fillX1 = body.x + pad;
    const fillY1 = body.y + pad;
    const fillX2 = body.x + body.w - pad;
    const fillY2 = body.y + body.h - pad;
    const fw = fillX2 - fillX1;
    const fh = fillY2 - fillY1;

    if (fw > 0 && fh > 0) {
        fillRect(
            ctx,
            { x: fillX1, y: fillY1, w: fw, h: fh },
            Math.max(r - 1, 0),
            mixColor(style.bgColor, "#000000", 40),
            alpha
        );

        const level = Math.max(0, Math.min(100, w.level ?? 0));
        const levelColor =
            level < 20
                ? resolveColor(runtime, w.lowColor ?? "#FF5252")
                : level < 50
                  ? resolveColor(runtime, w.mediumColor ?? "#FFB300")
                  : resolveColor(runtime, w.highColor ?? "#00C853");

        if (vertical) {
            const levelH = Math.floor((fh * level) / 100);
            if (levelH > 0) {
                fillRect(
                    ctx,
                    { x: fillX1, y: fillY2 - levelH, w: fw, h: levelH },
                    Math.max(r - 1, 0),
                    levelColor,
                    alpha
                );
                fillRect(
                    ctx,
                    {
                        x: fillX1,
                        y: fillY2 - levelH,
                        w: Math.max(fw / 5, 2),
                        h: levelH
                    },
                    Math.max(r - 1, 0),
                    "#FFFFFF",
                    (alpha * 90) / 255
                );
                fillRect(
                    ctx,
                    {
                        x: fillX2 - Math.max(fw / 6, 1),
                        y: fillY2 - levelH,
                        w: Math.max(fw / 6, 1),
                        h: levelH
                    },
                    0,
                    "#000000",
                    (alpha * 100) / 255
                );
            }
        } else {
            const levelW = Math.floor((fw * level) / 100);
            if (levelW > 0) {
                fillRect(
                    ctx,
                    { x: fillX1, y: fillY1, w: levelW, h: fh },
                    Math.max(r - 1, 0),
                    levelColor,
                    alpha
                );
                fillRect(
                    ctx,
                    {
                        x: fillX1,
                        y: fillY1,
                        w: levelW,
                        h: Math.max(fh / 5, 2)
                    },
                    Math.max(r - 1, 0),
                    "#FFFFFF",
                    (alpha * 90) / 255
                );
                fillRect(
                    ctx,
                    {
                        x: fillX1,
                        y: fillY2 - Math.max(fh / 6, 1),
                        w: levelW,
                        h: Math.max(fh / 6, 1)
                    },
                    0,
                    "#000000",
                    (alpha * 100) / 255
                );
            }
        }
    }

    // 正极凸头
    if (vertical) {
        const cx = body.x + (body.w - capThickW) / 2;
        fillRect(
            ctx,
            {
                x: cx - 1,
                y: body.y - capLen,
                w: capThickW + 2,
                h: capLen
            },
            0,
            style.bgColor,
            alpha
        );
        fillRect(
            ctx,
            { x: cx, y: body.y - capLen, w: capThickW, h: capLen },
            2,
            mixColor(style.bgColor, style.borderColor, 180),
            alpha
        );
    } else {
        const cy = body.y + (body.h - capThickH) / 2;
        fillRect(
            ctx,
            {
                x: body.x + body.w,
                y: cy - 1,
                w: capLen,
                h: capThickH + 2
            },
            0,
            style.bgColor,
            alpha
        );
        fillRect(
            ctx,
            { x: body.x + body.w, y: cy, w: capLen, h: capThickH },
            2,
            mixColor(style.bgColor, style.borderColor, 180),
            alpha
        );
    }
};

export const paintAnalogClock: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const r = Math.max(style.radius, Math.floor(rect.w / 2) - 1);
    const borderW = Math.min(style.borderWidth, r);
    const innerR = r - borderW;

    if (innerR <= 0) {
        return;
    }

    const hLen = Math.floor(innerR / 2);
    const mLen = (innerR * 160) >> 8;
    const sLen1 = (innerR * 217) >> 8;
    const sLen2 = (innerR * 39) >> 8;

    const hubR = Math.max(5, w.hubRadius ?? 3);
    const scaleOut = innerR - 2;
    const scaleIn = scaleOut - 4;

    const scaleColor = resolveColor(runtime, w.scaleColor ?? "#9E9E9E");
    const subScaleColor = mixColor(scaleColor, style.bgColor, 128);

    const font = resolveFont(widget, theme);
    const fontHeight = parseInt(font.match(/(\d+)px/)?.[1] || "14");

    fillCircle(ctx, cx, cy, r, style.bgColor, style.bgOpa);

    if (borderW > 0) {
        fillRing(ctx, cx, cy, innerR, r, style.bgColor, style.bgOpa);
    }

    // 刻度
    for (let i = 0; i < 60; i++) {
        const angle = ((i * 6 - 90) * Math.PI) / 180;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const xOut = scaleOut * cos + cx;
        const yOut = scaleOut * sin + cy;
        const xIn = scaleIn * cos + cx;
        const yIn = scaleIn * sin + cy;

        const major = i % 5 === 0;
        drawLine(
            ctx,
            xOut,
            yOut,
            xIn,
            yIn,
            major ? scaleColor : subScaleColor,
            style.bgOpa,
            w.scaleWidth ?? 1
        );

        if (major) {
            const label = i === 0 ? "12" : `${i / 5}`;
            const textR = scaleIn - fontHeight - 2;
            const tx = textR * cos + cx;
            const ty = textR * sin + cy;
            const tw = measureText(ctx, label, font);
            drawText(
                ctx,
                label,
                tx - tw / 2,
                ty - fontHeight / 2,
                style.textColor,
                style.bgOpa,
                font
            );
        }
    }

    const hour = w.hour ?? 0;
    const minute = w.minute ?? 0;
    const second = w.second ?? 0;

    const hourPtrColor = resolveColor(runtime, w.hourPtrColor ?? "#212121");
    const minPtrColor = resolveColor(runtime, w.minutePtrColor ?? "#212121");
    const secPtrColor = resolveColor(runtime, w.secondPtrColor ?? "#F44336");
    const hubColor = resolveColor(runtime, w.hubColor ?? "#212121");

    const hAngle = ((hour % 12) * 30 + minute / 2 - 90) * (Math.PI / 180);
    const mAngle = (minute * 6 - 90) * (Math.PI / 180);
    const sAngle = (second * 6 - 90) * (Math.PI / 180);

    // 时针
    let px = hLen * Math.cos(hAngle) + cx;
    let py = hLen * Math.sin(hAngle) + cy;
    let sx = cx + sLen2 * Math.cos(hAngle);
    let sy = cy + sLen2 * Math.sin(hAngle);
    drawLine(ctx, sx, sy, px, py, hourPtrColor, style.bgOpa, w.hourPtrWidth ?? 4);
    drawLine(ctx, cx, cy, sx, sy, hourPtrColor, style.bgOpa, w.secondPtrWidth ?? 1);

    // 分针
    px = mLen * Math.cos(mAngle) + cx;
    py = mLen * Math.sin(mAngle) + cy;
    sx = cx + sLen2 * Math.cos(mAngle);
    sy = cy + sLen2 * Math.sin(mAngle);
    drawLine(ctx, sx, sy, px, py, minPtrColor, style.bgOpa, w.minutePtrWidth ?? 3);
    drawLine(ctx, cx, cy, sx, sy, minPtrColor, style.bgOpa, w.secondPtrWidth ?? 1);

    fillCircle(ctx, cx - 1, cy - 1, hubR + 1, minPtrColor, style.bgOpa);

    // 秒针
    px = sLen1 * Math.cos(sAngle) + cx;
    py = sLen1 * Math.sin(sAngle) + cy;
    sx = cx - sLen2 * Math.cos(sAngle);
    sy = cy - sLen2 * Math.sin(sAngle);
    drawLine(ctx, sx, sy, px, py, secPtrColor, style.bgOpa, w.secondPtrWidth ?? 1);

    fillCircle(ctx, cx - 1, cy - 1, hubR, hubColor, style.bgOpa);
    fillCircle(ctx, cx - 1, cy - 1, Math.max(hubR - 2, 0), style.bgColor, style.bgOpa);
};

/** SGL 的 sgl_color_mixer：factor=0 得 bg，factor=255 得 fg */
export function mixColor(fg: string, bg: string, factor: number): string {
    const fgRgb = parseRgb(fg);
    const bgRgb = parseRgb(bg);
    const mix = (f: number, b: number) =>
        Math.round(b + ((f - b) * factor) / 256);
    return `rgb(${mix(fgRgb[0], bgRgb[0])},${mix(fgRgb[1], bgRgb[1])},${mix(
        fgRgb[2],
        bgRgb[2]
    )})`;
}

export function parseRgb(color: string): [number, number, number] {
    if (color.startsWith("#")) {
        const hex = color.substring(1);
        return [
            parseInt(hex.substring(0, 2), 16),
            parseInt(hex.substring(2, 4), 16),
            parseInt(hex.substring(4, 6), 16)
        ];
    }
    const match = color.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (match) {
        return [parseInt(match[1]), parseInt(match[2]), parseInt(match[3])];
    }
    return [0, 0, 0];
}
