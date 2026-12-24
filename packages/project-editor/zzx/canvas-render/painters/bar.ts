import { getWidgetStyleDefault } from "project-editor/zzx/widget-style-defaults";
import { readLocalStyle, resolveColor } from "../style";
import {
    fillRect,
    fillRectGradient,
    roundRectPath,
    strokeRect
} from "../draw";
import { ZzxPainter, ZzxRect } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 进度条：LVGL 的 lv_bar 画不出 ZZX 的分段格子，指示器圆角和进度渐变
// 画布上按设备端的语义自己画
//
// 设备端的分工：MAIN part = 轨道，INDICATOR part = 进度段
////////////////////////////////////////////////////////////////////////////////

function num(value: any, fallback: number) {
    const n = Number(value);
    return isFinite(n) ? n : fallback;
}

/** 字面量取本值，表达式取预览值 */
function widgetNumber(
    widget: any,
    name: string,
    typeName: string,
    fallback: number,
    previewName?: string
) {
    if (widget[typeName] == "expression") {
        return previewName ? num(widget[previewName], fallback) : fallback;
    }
    return num(widget[name], fallback);
}

/** 部件里的属性值：先看用户设的，再看控件默认值 */
function partValue(
    widget: any,
    name: string,
    part: string,
    dark: boolean
): any {
    const local = readLocalStyle(widget, name, part);
    if (local !== undefined) {
        return local;
    }
    return getWidgetStyleDefault(widget.type, name, dark, part);
}

function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
}

/** 当前值占量程的百分比（0..100），跟设备端一个口径 */
function percentOf(value: number, min: number, max: number) {
    const range = max - min;
    if (range <= 0) {
        return value >= max ? 100 : 0;
    }
    return clamp(Math.floor(((value - min) * 100) / range), 0, 100);
}

export const paintBar: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    const horiz = w.direction !== "VERTICAL";
    const segmented = w.barType === "SEGMENTED";
    const segments = segmented
        ? Math.max(1, Math.round(num(w.segmentCount, 0)))
        : 0;
    const segmentSize = Math.max(0, Math.round(num(w.segmentSize, 0)));

    const min = widgetNumber(w, "min", "minType", 0);
    const max = widgetNumber(w, "max", "maxType", 100);
    const value = widgetNumber(w, "value", "valueType", 0, "previewValue");
    const percent = percentOf(value, min, max);

    const border = Math.max(0, style.borderWidth);

    /* 轨道圆角：用户没设就是胶囊（跟设备端 obj->radius = 0xFFF 一个意思） */
    const mainRadius = readLocalStyle(w, "radius");
    const trackRadius =
        typeof mainRadius == "number"
            ? mainRadius
            : Math.floor(Math.min(rect.w, rect.h) / 2);

    /* 轨道 */
    fillRect(ctx, rect, trackRadius, style.bgColor, style.bgOpa);
    if (border > 0) {
        strokeRect(
            ctx,
            rect,
            trackRadius,
            style.borderColor,
            style.bgOpa,
            border
        );
    }

    if (percent <= 0) {
        return;
    }

    /* 指示器（进度段） */
    const indColorRaw = partValue(w, "bg_color", "INDICATOR", theme.dark);
    const indColor =
        typeof indColorRaw == "string" && indColorRaw.length > 0
            ? resolveColor(runtime, indColorRaw)
            : resolveColor(runtime, "#2196F3");
    const indAlpha = clamp(
        num(partValue(w, "bg_opa", "INDICATOR", theme.dark), 255),
        0,
        255
    );

    /* 指示器圆角：用户没设时，分段格子是方角，整条填充段跟轨道走 */
    const radiusValue = readLocalStyle(w, "radius", "INDICATOR");
    const hasIndicatorRadius = typeof radiusValue == "number";

    /* 进度色渐变：渐变轴跟随条自身方向，横条左→右、竖条底→顶 */
    const gradEndRaw = partValue(w, "bg_grad_color", "INDICATOR", theme.dark);
    const gradOn = typeof gradEndRaw == "string" && gradEndRaw.length > 0;
    const gradStartRaw = partValue(w, "bg_grad_start_color", "INDICATOR", theme.dark);
    const gradStart =
        typeof gradStartRaw == "string" && gradStartRaw.length > 0
            ? resolveColor(runtime, gradStartRaw)
            : indColor;
    const gradEnd =
        typeof gradEndRaw == "string" && gradEndRaw.length > 0
            ? resolveColor(runtime, gradEndRaw)
            : indColor;
    const mainStop = num(
        partValue(w, "bg_main_stop", "INDICATOR", theme.dark),
        0
    );
    const gradStop = num(
        partValue(w, "bg_grad_stop", "INDICATOR", theme.dark),
        255
    );
    const gradDir = horiz ? "HORIZONTAL" : "VERTICAL";

    const drawFill = (r: ZzxRect, radius: number) => {
        if (gradOn) {
            fillRectGradient(
                ctx,
                r,
                radius,
                gradStart,
                gradEnd,
                gradDir,
                mainStop,
                gradStop,
                indAlpha,
                !horiz
            );
        } else {
            fillRect(ctx, r, radius, indColor, indAlpha);
        }
    };

    const inner = {
        x: rect.x + border,
        y: rect.y + border,
        w: rect.w - 2 * border,
        h: rect.h - 2 * border
    };

    /* 整条填充：横向从左边长，纵向从底部长 —— 渐变按这一段算 */
    let fill: ZzxRect;
    if (horiz) {
        const wEnd = rect.x + (rect.w * percent) / 100 - border;
        const width = Math.min(wEnd - inner.x, inner.w);
        fill = { x: inner.x, y: inner.y, w: Math.max(0, width), h: inner.h };
    } else {
        const wTop = rect.y + rect.h - (rect.h * percent) / 100 + border;
        const height = Math.min(inner.y + inner.h - wTop, inner.h);
        fill = { x: inner.x, y: wTop, w: inner.w, h: Math.max(0, height) };
    }

    if (segmented && segments > 0) {
        /* 分段：每格长度指定了就用指定的，放不下就按格子数均分 */
        const total = horiz ? inner.w : inner.h;
        if (total <= 0) {
            return;
        }
        let cell = segmentSize > 0 ? segmentSize : Math.floor(total / segments);
        if (cell * segments > total) {
            cell = Math.floor(total / segments);
        }
        if (cell < 1) {
            cell = 1;
        }
        /* 余量均分到格间与两端 */
        const gap = Math.max(0, Math.floor((total - cell * segments) / (segments + 1)));
        const shortSide = horiz ? inner.h : inner.w;

        let radius = hasIndicatorRadius ? radiusValue : 0;
        radius = clamp(radius, 0, Math.floor(shortSide / 2));

        const lit = Math.floor((percent * segments) / 100);

        for (let i = 0; i < segments; i++) {
            if (i >= lit) {
                break;
            }
            let r: ZzxRect;
            if (horiz) {
                const x = inner.x + gap + i * (cell + gap);
                r = { x, y: inner.y, w: cell, h: inner.h };
            } else {
                const bottom = inner.y + inner.h - gap - i * (cell + gap);
                r = { x: inner.x, y: bottom - cell, w: inner.w, h: cell };
            }
            if (r.w <= 0 || r.h <= 0) {
                continue;
            }
            if (gradOn) {
                // 渐变按整条进度算，每格只显示自己那一段
                ctx.save();
                ctx.beginPath();
                roundRectPath(ctx, r, radius);
                ctx.clip();
                fillRectGradient(
                    ctx,
                    fill,
                    0,
                    gradStart,
                    gradEnd,
                    gradDir,
                    mainStop,
                    gradStop,
                    indAlpha,
                    !horiz
                );
                ctx.restore();
            } else {
                drawFill(r, radius);
            }
        }
        return;
    }

    if (fill.w <= 0 || fill.h <= 0) {
        return;
    }

    let radius = hasIndicatorRadius
        ? radiusValue
        : Math.max(0, trackRadius - border);
    radius = clamp(radius, 0, Math.floor(Math.min(fill.w, fill.h) / 2));

    drawFill(fill, radius);
};
