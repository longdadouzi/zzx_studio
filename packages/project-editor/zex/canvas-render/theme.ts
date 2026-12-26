import { ZexTheme } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 主题色板 —— 对应设备端的默认色系列
////////////////////////////////////////////////////////////////////////////////

export function createTheme(dark: boolean): ZexTheme {
    return {
        dark,
        bg: dark ? "#15171A" : "#F5F5F5",
        card: dark ? "#282B30" : "#FFFFFF",
        grey: dark ? "#2F3237" : "#E0E0E0",
        text: dark ? "#FAFAFA" : "#212121",
        border: dark ? "#2F3237" : "#E0E0E0",
        accent: "#2196F3",
        line: "#9E9E9E",
        scrollFg: "#9E9E9E",
        scrollBg: dark ? "#616161" : "#9E9E9E",
        font: "14px Montserrat, sans-serif"
    };
}

/** 每个控件类型的主题默认值（对应运行时的 zex_widget_apply_theme_defaults） */
export type ZexStyleDefaults = {
    bgColor?: string;
    borderColor?: string;
    borderWidth?: number;
    radius?: number;
    textColor?: string;
    /** 设备端 obj->focus 默认 1 → 边框被 mask 掉 */
    borderMasked?: boolean;
};

export const STYLE_DEFAULTS: { [widgetType: string]: ZexStyleDefaults } = {
    ZexCircleWidget: {
        bgColor: "accent",
        borderColor: "line",
        borderWidth: 0
    },
    ZexRingWidget: {
        bgColor: "accent"
    },
    ZexPolygonWidget: {
        bgColor: "accent",
        borderColor: "border",
        borderWidth: 1,
        textColor: "text"
    },
    ZexAnalogClockWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        textColor: "text"
    },
    ZexSpectrumWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text"
    },
    ZexStatusBarWidget: {
        bgColor: "bg",
        radius: 0
    },
    ZexTextBoxWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text",
        borderMasked: true
    },
    ZexTextEditWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text",
        borderMasked: true
    },
    ZexNumberKbdWidget: {
        bgColor: "grey",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text"
    },
    ZexTextListWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        textColor: "text"
    },
    ZexBoxWidget: {
        bgColor: "bg",
        borderColor: "border",
        borderWidth: 1,
        borderMasked: true
    },
    ZexScrollViewWidget: {
        bgColor: "bg",
        borderColor: "border",
        borderWidth: 1
    },
    ZexMessageBoxWidget: {
        bgColor: "card",
        borderColor: "grey",
        borderWidth: 1,
        radius: 6,
        textColor: "text"
    }
};
