import { ZexRect } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 画布绘制的基础动作
////////////////////////////////////////////////////////////////////////////////

export function clampRadius(radius: number, w: number, h: number): number {
    const max = Math.min(w, h) / 2;
    if (radius >= max) {
        return max;
    }
    return Math.max(0, radius);
}

export function fillRect(
    ctx: CanvasRenderingContext2D,
    rect: ZexRect,
    radius: number,
    color: string,
    alpha: number
) {
    if (alpha <= 0 || rect.w <= 0 || rect.h <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.fillStyle = color;
    ctx.beginPath();
    roundRectPath(ctx, rect, clampRadius(radius, rect.w, rect.h));
    ctx.fill();
    ctx.restore();
}

export function strokeRect(
    ctx: CanvasRenderingContext2D,
    rect: ZexRect,
    radius: number,
    color: string,
    alpha: number,
    lineWidth: number
) {
    if (alpha <= 0 || lineWidth <= 0 || rect.w <= 0 || rect.h <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    roundRectPath(
        ctx,
        {
            x: rect.x + lineWidth / 2,
            y: rect.y + lineWidth / 2,
            w: rect.w - lineWidth,
            h: rect.h - lineWidth
        },
        clampRadius(radius, rect.w, rect.h)
    );
    ctx.stroke();
    ctx.restore();
}

export function roundRectPath(
    ctx: CanvasRenderingContext2D,
    rect: ZexRect,
    radius: number
) {
    const r = Math.max(0, Math.min(radius, Math.min(rect.w, rect.h) / 2));
    ctx.moveTo(rect.x + r, rect.y);
    ctx.lineTo(rect.x + rect.w - r, rect.y);
    ctx.arcTo(rect.x + rect.w, rect.y, rect.x + rect.w, rect.y + r, r);
    ctx.lineTo(rect.x + rect.w, rect.y + rect.h - r);
    ctx.arcTo(
        rect.x + rect.w,
        rect.y + rect.h,
        rect.x + rect.w - r,
        rect.y + rect.h,
        r
    );
    ctx.lineTo(rect.x + r, rect.y + rect.h);
    ctx.arcTo(rect.x, rect.y + rect.h, rect.x, rect.y + rect.h - r, r);
    ctx.lineTo(rect.x, rect.y + r);
    ctx.arcTo(rect.x, rect.y, rect.x + r, rect.y, r);
    ctx.closePath();
}

export function clipRoundRect(
    ctx: CanvasRenderingContext2D,
    rect: ZexRect,
    radius: number
) {
    ctx.beginPath();
    roundRectPath(ctx, rect, clampRadius(radius, rect.w, rect.h));
    ctx.clip();
}

export function fillCircle(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    color: string,
    alpha: number
) {
    if (alpha <= 0 || radius <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

export function strokeCircle(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    color: string,
    alpha: number,
    lineWidth: number
) {
    if (alpha <= 0 || lineWidth <= 0 || radius <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0, radius - lineWidth / 2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

/** 圆环：内径到外径之间填色 */
export function fillRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radiusIn: number,
    radiusOut: number,
    color: string,
    alpha: number
) {
    if (alpha <= 0 || radiusOut <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusOut, 0, Math.PI * 2);
    ctx.arc(cx, cy, Math.max(0, radiusIn), 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.restore();
}

export function drawLine(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    alpha: number,
    lineWidth: number
) {
    if (alpha <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
}

/** 文字左上角对齐，和设备端画字符串一个坐标系 */
export function drawText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    alpha: number,
    font: string,
    align: "LEFT" | "CENTER" | "RIGHT" = "LEFT",
    baseline: CanvasTextBaseline = "top"
) {
    if (!text || alpha <= 0) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = align == "CENTER" ? "center" : align == "RIGHT" ? "right" : "left";
    ctx.textBaseline = baseline;
    ctx.fillText(text, x, y);
    ctx.restore();
}

export function measureText(ctx: CanvasRenderingContext2D, text: string, font: string): number {
    if (!text) {
        return 0;
    }
    ctx.save();
    ctx.font = font;
    const width = ctx.measureText(text).width;
    ctx.restore();
    return width;
}

/** 文字的真实行盒：宽是字形推进宽，高是字体行盒（和设备端同一口径） */
export function measureTextBox(
    ctx: CanvasRenderingContext2D,
    text: string,
    font: string
): { w: number; h: number; ascent: number } {
    if (!text) {
        return { w: 0, h: 0, ascent: 0 };
    }

    ctx.save();
    ctx.font = font;
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(text);
    ctx.restore();

    const ascent = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
    const descent = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
    if (ascent != undefined && descent != undefined && ascent + descent > 0) {
        return { w: m.width, h: ascent + descent, ascent };
    }

    // 量不到行盒就退回字号
    const size = fontSize(font);
    return { w: m.width, h: size, ascent: size };
}

/** 从字体串里取字号 */
export function fontSize(font: string): number {
    const match = font.match(/(\d+)px/);
    return match ? parseInt(match[1]) : 14;
}

/** 渐变填充：起点前全开始色、终点后全结束色；reverse = 竖向时从下往上走 */
export function fillRectGradient(
    ctx: CanvasRenderingContext2D,
    rect: ZexRect,
    radius: number,
    startColor: string,
    endColor: string,
    dir: string,
    startOffset: number,
    endOffset: number,
    alpha: number,
    reverse = false
) {
    if (alpha <= 0 || rect.w <= 0 || rect.h <= 0) {
        return;
    }

    const s = Math.max(0, Math.min(1, startOffset / 255));
    const e = Math.max(0, Math.min(1, endOffset / 255));

    const vertical = dir == "VERTICAL" || dir == "VERTICAL_CENTER";
    const centerOut = dir == "VERTICAL_CENTER" || dir == "HORIZONTAL_CENTER";

    const grad = vertical
        ? reverse
            ? ctx.createLinearGradient(0, rect.y + rect.h, 0, rect.y)
            : ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h)
        : ctx.createLinearGradient(rect.x, 0, rect.x + rect.w, 0);

    // d 是沿渐变轴的位置（0..1）；中心向外时 d 是离中心的距离
    const stops: [number, string][] = [];
    const push = (d: number, color: string) => {
        if (centerOut) {
            stops.push([0.5 - d / 2, color]);
            stops.push([0.5 + d / 2, color]);
        } else {
            stops.push([d, color]);
        }
    };

    push(0, startColor);
    push(s, startColor);
    if (s >= e) {
        // 起点不早于终点：s 处直接跳到结束色
        push(s, endColor);
    } else {
        push(e, endColor);
    }
    push(1, endColor);

    stops.sort((a, b) => a[0] - b[0]);
    for (const [offset, color] of stops) {
        grad.addColorStop(Math.max(0, Math.min(1, offset)), color);
    }

    ctx.save();
    ctx.globalAlpha = alpha / 255;
    ctx.fillStyle = grad;
    ctx.beginPath();
    roundRectPath(ctx, rect, clampRadius(radius, rect.w, rect.h));
    ctx.fill();
    ctx.restore();
}
