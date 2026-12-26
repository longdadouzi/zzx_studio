import { resolveColor, resolveFont } from "../style";
import {
    drawLine,
    drawText,
    fillCircle,
    fillRing,
    measureText
} from "../draw";
import { ZexPainter } from "../types";
import { getWidgetOwnPropertyDefault } from "project-editor/zex/widget-style-defaults";

////////////////////////////////////////////////////////////////////////////////
// 模拟时钟
////////////////////////////////////////////////////////////////////////////////

export const paintAnalogClock: ZexPainter = (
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

    const scaleColor = resolveColor(
        runtime,
        w.scaleColor ??
            getWidgetOwnPropertyDefault(
                "ZexAnalogClockWidget",
                "scaleColor",
                theme.dark
            )
    );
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

    const hourPtrColor = resolveColor(
        runtime,
        w.hourPtrColor ??
            getWidgetOwnPropertyDefault(
                "ZexAnalogClockWidget",
                "hourPtrColor",
                theme.dark
            )
    );
    const minPtrColor = resolveColor(
        runtime,
        w.minutePtrColor ??
            getWidgetOwnPropertyDefault(
                "ZexAnalogClockWidget",
                "minutePtrColor",
                theme.dark
            )
    );
    const secPtrColor = resolveColor(
        runtime,
        w.secondPtrColor ??
            getWidgetOwnPropertyDefault(
                "ZexAnalogClockWidget",
                "secondPtrColor",
                theme.dark
            )
    );
    const hubColor = resolveColor(
        runtime,
        w.hubColor ??
            getWidgetOwnPropertyDefault(
                "ZexAnalogClockWidget",
                "hubColor",
                theme.dark
            )
    );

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

/** 颜色混合：factor=0 得 bg，factor=255 得 fg */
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
