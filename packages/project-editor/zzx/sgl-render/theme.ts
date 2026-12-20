import { ZzxTheme } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 主题色板 —— 对应 SGL 的 SGL_DEFAULT_* 系列（sgl_theme.h）
////////////////////////////////////////////////////////////////////////////////

export function createTheme(dark: boolean): ZzxTheme {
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
        font: "14px Consolas, Menlo, monospace"
    };
}

/** 每个控件类型的主题默认值（对应运行时的 zzx_widget_apply_theme_defaults） */
export type ZzxStyleDefaults = {
    bgColor?: string;
    borderColor?: string;
    borderWidth?: number;
    radius?: number;
    textColor?: string;
    /** SGL 里 obj->focus 默认 1 → 边框被 mask 掉 */
    borderMasked?: boolean;
};

export const STYLE_DEFAULTS: { [widgetType: string]: ZzxStyleDefaults } = {
    ZzxCircleWidget: {
        bgColor: "accent",
        borderColor: "line",
        borderWidth: 0
    },
    ZzxRingWidget: {
        bgColor: "accent"
    },
    ZzxPolygonWidget: {
        bgColor: "accent",
        borderColor: "border",
        borderWidth: 1,
        textColor: "text"
    },
    ZzxBatteryWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text"
    },
    ZzxAnalogClockWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        textColor: "text"
    },
    ZzxSpectrumWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text"
    },
    ZzxStatusBarWidget: {
        bgColor: "bg",
        radius: 0
    },
    ZzxTextBoxWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text",
        borderMasked: true
    },
    ZzxTextEditWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text",
        borderMasked: true
    },
    ZzxNumberKbdWidget: {
        bgColor: "grey",
        borderColor: "border",
        borderWidth: 1,
        radius: 4,
        textColor: "text"
    },
    ZzxTextListWidget: {
        bgColor: "card",
        borderColor: "border",
        borderWidth: 1,
        textColor: "text"
    },
    ZzxBoxWidget: {
        bgColor: "bg",
        borderColor: "border",
        borderWidth: 1,
        borderMasked: true
    },
    ZzxScrollViewWidget: {
        bgColor: "bg",
        borderColor: "border",
        borderWidth: 1
    },
    ZzxMessageBoxWidget: {
        bgColor: "card",
        borderColor: "grey",
        borderWidth: 1,
        radius: 6,
        textColor: "text"
    }
};
