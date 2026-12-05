import { filterFloat } from "eez-studio-shared/validation-filters";
import { resolveFont } from "../style";
import { drawText, fillCircle, fillRing, measureText } from "../draw";
import { ZzxPainter } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 圆形 / 圆环 / 多边形
////////////////////////////////////////////////////////////////////////////////

export const paintCircle: ZzxPainter = (ctx, widget, rect, style) => {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const radius = Math.floor(rect.w / 2);

    if (radius <= 0) {
        return;
    }

    const border = Math.min(style.borderWidth, radius);
    fillCircle(ctx, cx, cy, radius - border, style.bgColor, style.bgOpa);

    if (border > 0) {
        fillRing(
            ctx,
            cx,
            cy,
            radius - border,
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

    const outer = w.radiusOuter > 0 ? w.radiusOuter : Math.floor(Math.min(rect.w, rect.h) / 2);
    const width =
        w.ringWidth > 0 ? w.ringWidth : Math.max(0, w.radiusOuter - w.radiusInner);
    const inner = w.radiusInner > 0 ? w.radiusInner : Math.max(0, outer - width);

    if (outer <= 0) {
        return;
    }

    fillRing(ctx, cx, cy, inner, outer, style.bgColor, style.bgOpa);
};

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
    return values;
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

    if (style.borderWidth > 0) {
        ctx.save();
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
