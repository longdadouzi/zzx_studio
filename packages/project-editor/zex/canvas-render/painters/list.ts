import { readLocalStyle, resolveColor } from "../style";
import { clipRoundRect, fillRect, strokeRect } from "../draw";
import { ZexPainter } from "../types";
import { getListMetrics } from "../../list-layout";
import { getWidgetOwnPropertyDefault } from "project-editor/zex/widget-style-defaults";
import { bgImageElement } from "./shapes";

////////////////////////////////////////////////////////////////////////////////
// 列表 —— 底 / 边框 / 背景图 / 选中项，按 ZEX 控件语义画
////////////////////////////////////////////////////////////////////////////////

export const paintList: ZexPainter = (ctx, widget, rect, style, theme, runtime) => {
    const w = widget as any;
    const { itemHeight, itemMargin, border } = getListMetrics(w);

    // 底：设了位图就铺位图，否则填背景色
    const image = bgImageElement(w, runtime);
    if (image) {
        ctx.save();
        ctx.globalAlpha = style.bgOpa / 255;
        clipRoundRect(ctx, rect, style.radius);
        ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
        ctx.restore();
    } else {
        fillRect(ctx, rect, style.radius, style.bgColor, style.bgOpa);
    }

    // 边框和底共用一个透明度（列表只有一个 alpha）
    if (style.borderWidth > 0) {
        strokeRect(
            ctx,
            rect,
            style.radius,
            style.borderColor,
            style.bgOpa,
            style.borderWidth
        );
    }

    // 选中项：整行铺色，夹在列表内框里
    const index = typeof w.selectedIndex == "number" ? w.selectedIndex : 0;
    if (index >= 0 && index < w.children.length) {
        const top = rect.y + border + itemMargin + index * (itemHeight + itemMargin);
        const y1 = Math.max(top, rect.y + border);
        const y2 = Math.min(top + itemHeight, rect.y + rect.h - border);
        if (y2 > y1) {
            fillRect(
                ctx,
                { x: rect.x + border, y: y1, w: rect.w - border * 2, h: y2 - y1 },
                0,
                resolveColor(
                    runtime,
                    w.selectedColor ||
                        getWidgetOwnPropertyDefault(
                            "ZexListWidget",
                            "selectedColor",
                            theme.dark
                        )
                ),
                typeof w.selectedAlpha == "number" ? w.selectedAlpha : 255
            );
        }
    }

    // 竖向滚动条：几何照设备端滚动条画，画布没有滚动偏移，滑块停在顶上
    if (w.showScrollbar !== false) {
        const contentH = w.children.length * (itemHeight + itemMargin);
        const range = contentH - rect.h;
        if (range > 0) {
            let vMargin = border + 1;
            if (vMargin * 2 >= rect.h) {
                vMargin = rect.h / 2 - 1;
            }
            if (vMargin < 1) {
                vMargin = 1;
            }

            let thumbH = (rect.h * rect.h) / (rect.h + range);
            if (thumbH < 8) {
                thumbH = 8;
            }
            if (thumbH > rect.h - 2 * vMargin) {
                thumbH = rect.h - 2 * vMargin;
            }
            if (thumbH < 1) {
                thumbH = 1;
            }

            // SCROLLBAR 部件的滚动条颜色；没设就走主题色
            const barValue = readLocalStyle(w, "scrollbar_color", "SCROLLBAR");
            const barColor =
                typeof barValue == "string" && barValue.length > 0
                    ? resolveColor(runtime, barValue)
                    : theme.scrollFg;

            const barX2 = rect.x + rect.w - 1 - Math.max(style.radius, 1);
            const barX1 = Math.max(barX2 - 3, rect.x);

            fillRect(
                ctx,
                { x: barX1, y: rect.y + vMargin, w: barX2 - barX1 + 1, h: thumbH },
                2,
                barColor,
                128
            );
        }
    }
};
