import { getWidgetStyleDefault } from "project-editor/zzx/widget-style-defaults";
import { readLocalStyle, resolveColor } from "../style";
import { fillRect, strokeRect } from "../draw";
import { ZzxPainter, ZzxRect } from "../types";

////////////////////////////////////////////////////////////////////////////////
// 状态指示器：一排条目，当前选中的那个用高亮色
// 设备端画在 SGL 的 sgl_statusindicator 里，这里按同一套几何与配色画
//
// 样式分工：MAIN 部件 = 未选中项（底色 / 边框 / 圆角），SELECTED 部件 = 选中项
////////////////////////////////////////////////////////////////////////////////

function num(value: any, fallback: number) {
    const n = Number(value);
    return isFinite(n) ? n : fallback;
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

export const paintStatusIndicator: ZzxPainter = (
    ctx,
    widget,
    rect,
    style,
    theme,
    runtime
) => {
    const w = widget as any;

    const layout = w.itemLayout == "CENTER" ? "CENTER" : "EVEN";

    const count = clamp(Math.round(num(w.itemCount, 5)), 1, 64);
    const selected = clamp(Math.round(num(w.selectedIndex, 0)), 0, count - 1);

    /* 老工程用 itemSize，这里按宽度读；没写宽度就沿用老字段 */
    let itemW = clamp(Math.round(num(w.itemWidth ?? w.itemSize, 10)), 1, 4096);
    let itemH = Math.round(num(w.itemHeight, 0));

    /* 高度没设就与宽度一样 —— 正方形 */
    if (itemH <= 0) itemH = itemW;
    if (itemH < 1) itemH = 1;
    if (itemH > rect.h) itemH = rect.h;

    let gap = Math.round(num(w.itemGap, 0));
    if (gap < 0) gap = 0;
    if (gap == 0 && layout == "CENTER") {
        gap = Math.floor(itemW / 4);
        if (gap < 2) gap = 2;
    }

    const itemY = rect.y + Math.floor((rect.h - itemH) / 2);

    /* 选中项颜色来自 SELECTED 部件，未选中项来自 MAIN 部件 */
    const selectedColorRaw = partValue(w, "bg_color", "SELECTED", theme.dark);
    const selectedColor =
        typeof selectedColorRaw == "string" && selectedColorRaw.length > 0
            ? resolveColor(runtime, selectedColorRaw)
            : resolveColor(runtime, "#2196F3");
    const selectedAlpha = clamp(
        num(partValue(w, "bg_opa", "SELECTED", theme.dark), 255),
        0,
        255
    );

    const unselectedColor = style.bgColor;
    const unselectedAlpha = style.bgOpa;

    const borderWidth = Math.max(0, style.borderWidth);
    const mainRadius = Math.max(0, style.radius);

    /* 选中项圆角：SELECTED 部件设了就用它，没设就跟未选中项 */
    const selectedRadiusRaw = readLocalStyle(w, "radius", "SELECTED");
    const selectedRadius =
        typeof selectedRadiusRaw == "number" ? selectedRadiusRaw : mainRadius;

    const drawItem = (x: number, index: number) => {
        const isSelected = index == selected;
        const color = isSelected ? selectedColor : unselectedColor;
        const alpha = isSelected ? selectedAlpha : unselectedAlpha;

        const item: ZzxRect = { x, y: itemY, w: itemW, h: itemH };

        /* 条目一律画圆角矩形：圆角给到宽高的一半就是圆 */
        const radius = clamp(
            isSelected ? selectedRadius : mainRadius,
            0,
            Math.floor(Math.min(itemW, itemH) / 2)
        );

        const inner: ZzxRect = {
            x: item.x + borderWidth,
            y: item.y + borderWidth,
            w: item.w - 2 * borderWidth,
            h: item.h - 2 * borderWidth
        };
        if (inner.w > 0 && inner.h > 0) {
            fillRect(
                ctx,
                inner,
                Math.max(0, radius - borderWidth),
                color,
                alpha
            );
        }
        if (borderWidth > 0) {
            strokeRect(ctx, item, radius, style.borderColor, 255, borderWidth);
        }
    };

    if (layout == "CENTER") {
        const total = itemW * count + gap * (count - 1);
        let x = rect.x + Math.floor((rect.w - total) / 2);
        for (let i = 0; i < count; i++) {
            drawItem(x, i);
            x += itemW + gap;
        }
        return;
    }

    /* 平均分布：控件均分成 count 份，每份里居中放一个 */
    const cw = Math.floor(rect.w / count);
    for (let i = 0; i < count; i++) {
        const sx = rect.x + i * cw;
        const sw = i == count - 1 ? rect.x + rect.w - sx : cw;
        drawItem(sx + Math.floor((sw - itemW) / 2), i);
    }
};
