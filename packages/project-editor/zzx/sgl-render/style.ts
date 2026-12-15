import { lvglPropertiesMap } from "project-editor/zzx/style-catalog";
import { getWidgetStyleDefault } from "project-editor/zzx/widget-style-defaults";
import type { ZzxPageRuntime } from "project-editor/zzx/page-runtime";
import type { ZzxWidget } from "project-editor/zzx/widgets";
import { STYLE_DEFAULTS, ZzxStyleDefaults } from "./theme";
import { ZzxStyle, ZzxTheme } from "./types";

////////////////////////////////////////////////////////////////////////////////
// 样式解析：用户在 Style 面板设的值优先，没设的走 SGL 主题默认值
////////////////////////////////////////////////////////////////////////////////

/** 设计期就带上的状态（已勾选 / 禁用 / states 里勾的）；画布按它们套状态样式 */
function activeStateNames(widget: ZzxWidget): string[] {
    let all: any;
    try {
        all = (widget as any).allStates;
    } catch (e) {
        return [];
    }
    if (typeof all != "string" || all.length == 0) {
        return [];
    }
    return all
        .split("|")
        .filter((state: string) => state.trim() != "" && state != "DEFAULT");
}

/** 状态组键（可按 | 组合）要求的位全部成立才算命中 */
function stateKeyMatches(key: string, active: string[]): boolean {
    return key.split("|").every(state => active.indexOf(state) != -1);
}

export function readLocalStyle(widget: ZzxWidget, name: string, part: string = "MAIN"): any {
    const propertyInfo = lvglPropertiesMap.get(name);
    if (!propertyInfo) {
        return undefined;
    }

    const localStyles = widget.localStyles;
    if (!localStyles) {
        return undefined;
    }

    let value = localStyles.getPropertyValue(propertyInfo, part, "DEFAULT");

    const partStyles = localStyles.definition ? localStyles.definition[part] : undefined;
    if (!partStyles) {
        return value;
    }

    const active = activeStateNames(widget);
    if (active.length == 0) {
        return value;
    }

    // 命中的状态组按名字母序盖在默认样式上（与打包端写进 .zzb 的顺序一致）
    Object.keys(partStyles)
        .sort()
        .forEach(state => {
            if (state == "DEFAULT" || !stateKeyMatches(state, active)) {
                return;
            }
            const stateValue = localStyles.getPropertyValue(propertyInfo, part, state);
            if (stateValue !== undefined) {
                value = stateValue;
            }
        });

    return value;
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
    const local = readLocalStyle(widget, localKey);
    if (typeof local == "string" && local.length > 0) {
        return resolveColor(runtime, local);
    }
    // 控件自己的默认值（与属性面板同一张表）
    const widgetDefault = getWidgetStyleDefault(
        widget.type,
        localKey,
        theme.dark
    );
    if (typeof widgetDefault == "string" && widgetDefault.length > 0) {
        return resolveColor(runtime, widgetDefault);
    }
    const fallback = defaults[defaultKey];
    return fallback ? themeColor(theme, fallback) : theme.text;
}

function pickNumber(
    widget: ZzxWidget,
    localKey: string,
    themeDefault: number | undefined,
    dark: boolean
): number {
    const local = readLocalStyle(widget, localKey);
    if (typeof local == "number") {
        return local;
    }
    const widgetDefault = getWidgetStyleDefault(widget.type, localKey, dark);
    if (typeof widgetDefault == "number") {
        return widgetDefault;
    }
    return themeDefault ?? 0;
}

export function resolveStyle(
    widget: ZzxWidget,
    runtime: ZzxPageRuntime,
    theme: ZzxTheme
): ZzxStyle {
    const defaults = STYLE_DEFAULTS[widget.type] || {};

    const bgOpa = Math.max(
        0,
        Math.min(255, pickNumber(widget, "bg_opa", 255, theme.dark))
    );

    const borderWidth = pickNumber(
        widget,
        "border_width",
        defaults.borderWidth,
        theme.dark
    );

    const radius = pickNumber(
        widget,
        "radius",
        defaults.radius,
        theme.dark
    );

    const alignValue = readLocalStyle(widget, "text_align");
    const textAlign =
        typeof alignValue == "string" && alignValue.length > 0
            ? alignValue
            : "AUTO";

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
    const local = readLocalStyle(widget, "text_font");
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


/** 消息框标题的字体：样式「文本」组里没设就跟正文用同一套 */
export function resolveTitleFont(widget: ZzxWidget, theme: ZzxTheme): string {
    const local = readLocalStyle(widget, "title_font");
    if (typeof local == "string" && local.length > 0) {
        const sizeMatch = local.match(/(\d+)\s*$/);
        const size = sizeMatch ? parseInt(sizeMatch[1]) : 14;
        const family = local.startsWith("MONTSERRAT")
            ? "Montserrat"
            : "Consolas";
        return `${size}px ${family}, sans-serif`;
    }
    return resolveFont(widget, theme);
}