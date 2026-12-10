import { getParent } from "project-editor/core/object";

////////////////////////////////////////////////////////////////////////////////
// 画布自绘的控件清单 —— 这些控件由 zzx/sgl-render 按 SGL 语义画
// Box / ScrollView 不在内：它们是容器，子控件还要靠图形引擎出图
////////////////////////////////////////////////////////////////////////////////

export const SELF_DRAWN_WIDGET_TYPES = [
    "ZzxLabelWidget",
    "ZzxCircleWidget",
    "ZzxRingWidget",
    "ZzxPolygonWidget",
    "ZzxBatteryWidget",
    "ZzxAnalogClockWidget",
    "ZzxStatusBarWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget",
    "ZzxMessageBoxWidget"
];

export function isSelfDrawnWidgetType(type: string): boolean {
    return SELF_DRAWN_WIDGET_TYPES.indexOf(type) != -1;
}

/** Button / ListButton 的 Label 子控件由按钮自己画（设备侧也是收进按钮当专属 Label） */
function isAbsorbedByButton(widget: any): boolean {
    const parentChildren = getParent(widget);
    const parentWidget = parentChildren ? getParent(parentChildren) : undefined;
    const type = (parentWidget as any)?.type;
    return type == "ZzxButtonWidget" || type == "ZzxListButtonWidget";
}

/** 这个控件实例是否由自绘渲染器画 */
export function isSelfDrawnWidget(widget: { type: string }): boolean {
    if (!isSelfDrawnWidgetType(widget.type)) {
        return false;
    }
    if (widget.type == "ZzxLabelWidget" && isAbsorbedByButton(widget)) {
        return false;
    }
    return true;
}

/** 由自绘层画、但占位对象不能透明（子控件还要靠图形引擎出图）的控件 */
export const OVERLAY_PAINTED_WIDGET_TYPES = ["ZzxListWidget"];

export function isOverlayPaintedWidget(widget: { type: string }): boolean {
    return OVERLAY_PAINTED_WIDGET_TYPES.indexOf(widget.type) != -1;
}
