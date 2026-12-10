////////////////////////////////////////////////////////////////////////////////
// 按控件类型的样式默认值：属性面板与画布自绘共用这一张表
// 两边读同一份值，面板上显示的默认值就是画布上画出来的颜色
////////////////////////////////////////////////////////////////////////////////

export type ZzxWidgetStyleDefaults = {
    [propertyName: string]: string | number;
};

export const WIDGET_STYLE_DEFAULTS: {
    [widgetType: string]: ZzxWidgetStyleDefaults;
} = {
    ZzxCircleWidget: {
        bg_color: "#2196F3",
        bg_opa: 255,
        border_color: "#9E9E9E",
        border_width: 0
    },
    ZzxListWidget: {
        bg_color: "#FFFFFF",
        bg_opa: 0,
        border_color: "#E0E0E0",
        border_width: 0,
        radius: 0
    }
};

export function getWidgetStyleDefault(
    widgetType: string | undefined,
    propertyName: string
): string | number | undefined {
    if (!widgetType) {
        return undefined;
    }
    const defaults = WIDGET_STYLE_DEFAULTS[widgetType];
    return defaults ? defaults[propertyName] : undefined;
}
