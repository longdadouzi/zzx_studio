import { lvglPropertiesMap } from "project-editor/zzx/style-catalog";
import type { ZzxPageRuntime } from "project-editor/zzx/page-runtime";
import type { ZzxWidget } from "project-editor/zzx/widgets";
import { STYLE_DEFAULTS, ZzxStyleDefaults } from "./theme";
import { ZzxStyle, ZzxTheme } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 样式解析：用户在 Style 面板设的值优先，没设的走 SGL 主题默认值
////////////////////////////////////////////////////////////////////////////////

function readLocal(widget: ZzxWidget, name: string): any {
    const propertyInfo = lvglPropertiesMap.get(name);
    if (!propertyInfo) {
        return undefined;
    }
    return widget.localStyles.getPropertyValue(propertyInfo, "MAIN", "DEFAULT");
}

/** 颜色值 → CSS 颜色；主题色和字面色都走这一条 */
export function resolveColor(runtime: ZzxPageRuntime, value: string): string {
    const { colorNum } = runtime.parseColor(value);
    const r = (colorNum >> 16) & 0xff;
    const g = (colorNum >> 8) & 0xff;
    const b = colorNum & 0xff;
    return `rgb(${r},${g},${b})`;
}

function themeColor(theme: ZzxTheme, key: string): string {
    switch (key) {
        case "accent":
            return theme.accent;
        case "card":
            return theme.card;
        case "grey":
            return theme.grey;
        case "text":
            return theme.text;
        case "border":
            return theme.border;
        case "bg":
            return theme.bg;
        default:
            return theme.text;
    }
}

function pickColor(
    runtime: ZzxPageRuntime,
    theme: ZzxTheme,
    widget: ZzxWidget,
    defaults: ZzxStyleDefaults,
    localKey: string,
    defaultKey: "bgColor" | "borderColor" | "textColor"
): string {
    const local = readLocal(widget, localKey);
    if (typeof local == "string" && local.length > 0) {
        return resolveColor(runtime, local);
    }
    const fallback = defaults[defaultKey];
    return fallback ? themeColor(theme, fallback) : theme.text;
}

export function resolveStyle(
    widget: ZzxWidget,
    runtime: ZzxPageRuntime,
    theme: ZzxTheme
): ZzxStyle {
    const defaults = STYLE_DEFAULTS[widget.type] || {};

    const bgOpaValue = readLocal(widget, "bg_opa");
    const bgOpa =
        typeof bgOpaValue == "number" ? Math.max(0, Math.min(255, bgOpaValue)) : 255;

    const borderWidthValue = readLocal(widget, "border_width");
    const borderWidth =
        typeof borderWidthValue == "number"
            ? borderWidthValue
            : defaults.borderWidth ?? 0;

    const radiusValue = readLocal(widget, "radius");
    const radius =
        typeof radiusValue == "number" ? radiusValue : defaults.radius ?? 0;

    const alignValue = readLocal(widget, "text_align");
    const textAlign: ZzxStyle["textAlign"] =
        alignValue == "CENTER"
            ? "CENTER"
            : alignValue == "RIGHT"
              ? "RIGHT"
              : "LEFT";

    return {
        bgColor: pickColor(runtime, theme, widget, defaults, "bg_color", "bgColor"),
        bgOpa,
        borderColor: pickColor(
            runtime,
            theme,
            widget,
            defaults,
            "border_color",
            "borderColor"
        ),
        borderWidth,
        radius,
        textColor: pickColor(
            runtime,
            theme,
            widget,
            defaults,
            "text_color",
            "textColor"
        ),
        textAlign,
        borderMasked: defaults.borderMasked === true
    };
}
/** 控件用的字体：用户在 Style 面板设的优先，否则用运行时默认的 consolas14 */
export function resolveFont(widget: ZzxWidget, theme: ZzxTheme): string {
    const local = readLocal(widget, "text_font");
    if (typeof local == "string" && local.length > 0) {
        const sizeMatch = local.match(/(\d+)\s*$/);
        const size = sizeMatch ? parseInt(sizeMatch[1]) : 14;
        const family = local.startsWith("MONTSERRAT")
            ? "Montserrat"
            : "Consolas";
        return `${size}px ${family}, sans-serif`;
    }
    return theme.font;
}
