import { getParent } from "project-editor/core/object";
import { findBitmap } from "project-editor/project/assets";
import { ProjectEditor } from "project-editor/project-editor-interface";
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
    "ZzxAnimationImageWidget",
    "ZzxSpectrumWidget",
    "ZzxBarWidget",
    "ZzxStatusIndicatorWidget"
];

export function isSelfDrawnWidgetType(type: string): boolean {
    return SELF_DRAWN_WIDGET_TYPES.indexOf(zzxRenderTypeName(type)) != -1;
}

/** Button / ListButton 的 Label 子控件由按钮自己画（设备侧也是收进按钮当专属 Label） */
function isAbsorbedByButton(widget: any): boolean {
    const parentChildren = getParent(widget);
    const parentWidget = parentChildren ? getParent(parentChildren) : undefined;
    const type = zzxRenderTypeName((parentWidget as any)?.type || "");
    return type == "ZzxButtonWidget" || type == "ZzxListButtonWidget";
}

/** 动画图像只有第一张是 GIF 时才自绘；帧序列仍交给图形引擎出图 */
function isGifAnimationImage(widget: any): boolean {
    const images = Array.isArray(widget.images) ? widget.images : [];
    const name = images.length > 0 ? images[0]?.image : undefined;
    if (typeof name != "string" || name.length == 0) {
        return false;
    }
    try {
        const bitmap: any = findBitmap(ProjectEditor.getProject(widget), name);
        const src: string = bitmap?.image ?? bitmap?.imageSrc ?? "";
        return /^data:image\/gif/i.test(src) || /\.gif(\?|#|$)/i.test(src);
    } catch {
        return false;
    }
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
    if (type == "ZzxAnimationImageWidget") {
        return isGifAnimationImage(widget);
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
