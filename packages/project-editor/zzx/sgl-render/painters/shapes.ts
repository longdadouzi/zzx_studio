import { filterFloat } from "eez-studio-shared/validation-filters";
import { findBitmap } from "project-editor/project/assets";
import { readLocalStyle, resolveFont } from "../style";
import { drawText, fillCircle, fillRing, measureText } from "../draw";
import { ZzxPainter } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 圆形 / 圆环 / 多边形
////////////////////////////////////////////////////////////////////////////////

// 背景位图：样式里存的是资源名，位图还没加载好时返回 undefined
export function bgImageElement(widget: any, runtime: any): HTMLImageElement | undefined {
    const name = readLocalStyle(widget, "bg_img_src");
    if (typeof name != "string" || name.length == 0) {
        return undefined;
    }
    const bitmap = findBitmap(runtime.project, name);
    const image = bitmap ? bitmap.imageElement : undefined;
    return image instanceof HTMLImageElement ? image : undefined;
}

export const paintCircle: ZzxPainter = (ctx, widget, rect, style, theme, runtime) => {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const radius = Math.floor(rect.w / 2);

    if (radius <= 0) {
        return;
    }

    const border = Math.min(style.borderWidth, radius);
    const inner = radius - border;

    // 设了位图就画位图（铺满内切正方形，按圆裁剪），否则填背景色
    const image = inner > 0 ? bgImageElement(widget, runtime) : undefined;
    if (image) {
        ctx.save();
        ctx.globalAlpha = style.bgOpa / 255;
        ctx.beginPath();
        ctx.arc(cx, cy, inner, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(image, cx - inner, cy - inner, inner * 2, inner * 2);
        ctx.restore();
    } else {
        fillCircle(ctx, cx, cy, inner, style.bgColor, style.bgOpa);
    }

    if (border > 0) {
        fillRing(
            ctx,
            cx,
            cy,
            inner,
            radius,
            style.borderColor,
            255
        );
    }
};

export const paintRing: ZzxPainter = (ctx, widget, rect, style) => {
    const w = widget as any;

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;

    // 环带宽度按「建图时的外半径 − 内半径」算，绘制时的外半径是控件宽度的一半
    const outerFixed = w.radiusOuter > 0;
    const outerAtBuild = outerFixed
        ? w.radiusOuter
        : Math.floor(Math.min(rect.w, rect.h) / 2);
    const innerAtBuild =
        w.radiusInner > 0
            ? w.radiusInner
            : Math.max(0, outerAtBuild - (w.ringWidth > 0 ? w.ringWidth : 0));
    const band = Math.max(0, outerAtBuild - innerAtBuild);

    const outer = outerFixed ? w.radiusOuter : Math.floor(rect.w / 2);
    const inner = Math.max(0, outer - band);

    if (outer <= 0) {
        return;
    }

    fillRing(ctx, cx, cy, inner, outer, style.bgColor, style.bgOpa);
};

// SGL 的多边形只认前 16 个顶点
const SGL_POLYGON_VERTEX_MAX = 16;

// SGL 的填充 / 边框都要求颜色非全 0（纯黑等于不画）
function isBlankColor(color: string): boolean {
    return color == "rgb(0,0,0)";
}

function polygonPoints(widget: any): number[] {
    if (!widget.points) {
        return [];
    }
    const values = widget.points
        .trim()
        .split(/\s+|,/)
        .map((value: string) => filterFloat(value));
    if (values.length % 2 != 0 || values.some((v: number) => isNaN(v))) {
        return [];
    }
    return values.slice(0, SGL_POLYGON_VERTEX_MAX * 2);
}

export const paintPolygon: ZzxPainter = (ctx, widget, rect, style, theme) => {
    const w = widget as any;
    const values = polygonPoints(w);
    if (values.length < 6) {
        return;
    }

    const count = values.length / 2;
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
        points.push({
            x: rect.x + values[2 * i],
            y: rect.y + values[2 * i + 1]
        });
    }

    if (style.bgOpa > 0 && !isBlankColor(style.bgColor)) {
        ctx.save();
        ctx.globalAlpha = style.bgOpa / 255;
        ctx.fillStyle = style.bgColor;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < count; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // SGL 的边框和填充共用同一个 alpha
    if (style.borderWidth > 0 && !isBlankColor(style.borderColor)) {
        ctx.save();
        ctx.globalAlpha = style.bgOpa / 255;
        ctx.strokeStyle = style.borderColor;
        ctx.lineWidth = style.borderWidth;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < count; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }

    const text = w.text;
    if (text) {
        let cx = 0;
        let cy = 0;
        for (const point of points) {
            cx += point.x;
            cy += point.y;
        }
        cx /= count;
        cy /= count;

        const font = resolveFont(widget, theme);
        const size = parseInt(font.match(/(\d+)px/)?.[1] || "14");
        const width = measureText(ctx, text, font);
        drawText(
            ctx,
            text,
            cx - width / 2,
            cy - size / 2,
            style.textColor,
            style.bgOpa,
            font
        );
    }
};
