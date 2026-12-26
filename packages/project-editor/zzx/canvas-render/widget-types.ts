import { getParent } from "project-editor/core/object";
import { zzxRenderTypeName } from "project-editor/zzx/zzx-family";

////////////////////////////////////////////////////////////////////////////////
// 画布自绘的控件清单 —— 这些控件由 zzx/canvas-render 按 ZZX 控件语义画
// Box / ScrollView 不在内：它们是容器，子控件还要靠图形引擎出图
////////////////////////////////////////////////////////////////////////////////

export const SELF_DRAWN_WIDGET_TYPES = [
    "ZzxLabelWidget",
    "ZzxCircleWidget",
    "ZzxRingWidget",
    "ZzxPolygonWidget",
    "ZzxAnalogClockWidget",
    "ZzxStatusBarWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget",
    "ZzxMessageBoxWidget",
    "ZzxSpinboxWidget",
    "ZzxColorwheelWidget",
    "ZzxImageWidget",
    "ZzxAnimationImageWidget",
    "ZzxSpectrumWidget",
    "ZzxBarWidget",
    "ZzxStatusIndicatorWidget"
];

export function isSelfDrawnWidgetType(type: string): boolean {
    return SELF_DRAWN_WIDGET_TYPES.indexOf(zzxRenderTypeName(type)) != -1;
}

/** Button 的 Label 子控件由按钮自己画（设备侧也是收进按钮当专属 Label） */
function isAbsorbedByButton(widget: any): boolean {
    const parentChildren = getParent(widget);
    const parentWidget = parentChildren ? getParent(parentChildren) : undefined;
    const type = zzxRenderTypeName((parentWidget as any)?.type || "");
    return type == "ZzxButtonWidget";
}

/** 刻度控件的指针图：由指针自己画，不走自绘层 */
function isScaleNeedle(widget: any): boolean {
    const parentChildren = getParent(widget);
    const parentWidget = getParent(parentChildren as any);
    return zzxRenderTypeName((parentWidget as any)?.type || "") == "ZzxScaleWidget";
}

/** 这个控件实例是否由自绘渲染器画 */
export function isSelfDrawnWidget(widget: { type: string }): boolean {
    const type = zzxRenderTypeName(widget.type);

    if (!isSelfDrawnWidgetType(type)) {
        return false;
    }
    if (type == "ZzxLabelWidget" && isAbsorbedByButton(widget)) {
        return false;
    }
    if (type == "ZzxImageWidget" && isScaleNeedle(widget)) {
        return false;
    }
    return true;
}

/** 由自绘层画、但占位对象不能透明（子控件还要靠图形引擎出图）的控件 */
export const OVERLAY_PAINTED_WIDGET_TYPES = ["ZzxListWidget"];

export function isOverlayPaintedWidget(widget: { type: string }): boolean {
    return (
        OVERLAY_PAINTED_WIDGET_TYPES.indexOf(zzxRenderTypeName(widget.type)) !=
        -1
    );
}
