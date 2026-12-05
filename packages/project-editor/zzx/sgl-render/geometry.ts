import type { ZzxWidget } from "project-editor/zzx/widgets";
import { ZzxRect } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 控件树遍历 —— 绝对坐标按父子累加，和 SGL 的 sgl_obj_set_pos 一致
////////////////////////////////////////////////////////////////////////////////

function resolveSize(
    value: number,
    unit: string | undefined,
    parentSize: number
): number {
    if (unit == "%") {
        return (parentSize * value) / 100;
    }
    return value;
}

export function widgetRect(widget: ZzxWidget, parent: ZzxRect): ZzxRect {
    const x =
        parent.x +
        (widget.leftUnit == "%" ? (parent.w * widget.left) / 100 : widget.left);
    const y =
        parent.y +
        (widget.topUnit == "%" ? (parent.h * widget.top) / 100 : widget.top);

    const w = resolveSize(widget.width, widget.widthUnit, parent.w);
    const h = resolveSize(widget.height, widget.heightUnit, parent.h);

    return { x, y, w, h };
}

export function intersectRect(a: ZzxRect, b: ZzxRect): ZzxRect | undefined {
    const x1 = Math.max(a.x, b.x);
    const y1 = Math.max(a.y, b.y);
    const x2 = Math.min(a.x + a.w, b.x + b.w);
    const y2 = Math.min(a.y + a.h, b.y + b.h);
    if (x2 <= x1 || y2 <= y1) {
        return undefined;
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

function isHidden(widget: ZzxWidget): boolean {
    return widget.hiddenFlag === true;
}

/** 从页面根控件往下走，逐个回调；clip 是父级留给子级的可见区 */
export function walkWidgets(
    root: ZzxWidget,
    pageRect: ZzxRect,
    callback: (
        widget: ZzxWidget,
        rect: ZzxRect,
        clip: ZzxRect
    ) => void
) {
    const visit = (
        widget: ZzxWidget,
        parentRect: ZzxRect,
        clipRect: ZzxRect
    ) => {
        if (isHidden(widget)) {
            return;
        }

        const rect = widgetRect(widget, parentRect);
        const clip = intersectRect(rect, clipRect);
        if (!clip) {
            return;
        }

        callback(widget, rect, clip);

        for (const child of widget.children) {
            visit(child, rect, clip);
        }
    };

    visit(root, pageRect, pageRect);
}
