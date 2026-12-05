////////////////////////////////////////////////////////////////////////////////
// 画布自绘的控件清单 —— 这些控件由 zzx/sgl-render 按 SGL 语义画
// Box / ScrollView 不在内：它们是容器，子控件还要靠图形引擎出图
////////////////////////////////////////////////////////////////////////////////

export const SELF_DRAWN_WIDGET_TYPES = [
    "ZzxCircleWidget",
    "ZzxRingWidget",
    "ZzxPolygonWidget",
    "ZzxBatteryWidget",
    "ZzxAnalogClockWidget",
    "ZzxStatusBarWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget"
];

export function isSelfDrawnWidgetType(type: string): boolean {
    return SELF_DRAWN_WIDGET_TYPES.indexOf(type) != -1;
}
