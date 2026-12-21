////////////////////////////////////////////////////////////////////////////////
// 按控件类型的样式默认值：属性面板与画布自绘共用这一张表
// 两边读同一份值，面板上显示的默认值就是画布上画出来的颜色
////////////////////////////////////////////////////////////////////////////////

import { zzxRenderTypeName } from "project-editor/zzx/zzx-family";

export type ZzxWidgetStyleDefaultValue =
    | string
    | number
    | { dark: string | number; light: string | number };

export type ZzxWidgetStyleDefaults = {
    [propertyName: string]: ZzxWidgetStyleDefaultValue;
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
    ZzxRingWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    ZzxPolygonWidget: {
        bg_color: "#2196F3",
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 1,
        text_color: { dark: "#FAFAFA", light: "#212121" }
    },
    ZzxSpinboxWidget: {
        bg_color: { dark: "#15171A", light: "#F5F5F5" },
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 1,
        radius: 4,
        text_color: { dark: "#FAFAFA", light: "#212121" }
    },
    ZzxListWidget: {
        bg_color: "#FFFFFF",
        bg_opa: 0,
        border_color: "#E0E0E0",
        border_width: 0,
        radius: 0
    },
    ZzxMessageBoxWidget: {
        bg_color: { dark: "#282B30", light: "#FFFFFF" },
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_opa: 255,
        border_width: 1,
        radius: 6,
        text_color: { dark: "#FAFAFA", light: "#212121" },
        title_color: "#2196F3"
    },
    ZzxSpectrumWidget: {
        bg_color: "#FFFFFF",
        bg_opa: 0,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 0,
        radius: 0,
        text_color: { dark: "#FAFAFA", light: "#212121" }
    }
};

export function getWidgetStyleDefault(
    widgetType: string | undefined,
    propertyName: string,
    dark: boolean = true
): string | number | undefined {
    if (!widgetType) {
        return undefined;
    }
    // 表按 V1 的控件名写；V3 的控件名带 V3 中缀，归一后再查
    const defaults = WIDGET_STYLE_DEFAULTS[zzxRenderTypeName(widgetType)];
    const value = defaults ? defaults[propertyName] : undefined;
    if (value == undefined) {
        return undefined;
    }
    if (typeof value == "object") {
        return dark ? value.dark : value.light;
    }
    return value;
}
