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

// SELECTED 部件单独一份默认值
export const WIDGET_SELECTED_STYLE_DEFAULTS: {
    [widgetType: string]: ZzxWidgetStyleDefaults;
} = {
    ZzxRollerWidget: {
        bg_color: { dark: "#00B0F0", light: "#CCE5FF" },
        bg_opa: 255,
        text_color: { dark: "#FFFFFF", light: "#202020" }
    },
    ZzxStatusIndicatorWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    }
};

// INDICATOR 部件单独一份默认值（进度段 / 进度弧）
export const WIDGET_INDICATOR_STYLE_DEFAULTS: {
    [widgetType: string]: ZzxWidgetStyleDefaults;
} = {
    ZzxArcWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    ZzxBarWidget: {
        bg_color: "#2196F3",
        bg_opa: 255,
        // 分段格子的指示器默认不带圆角
        radius: 0
    },
    ZzxSliderWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    }
};

// KNOB 部件单独一份默认值（旋钮）
export const WIDGET_KNOB_STYLE_DEFAULTS: {
    [widgetType: string]: ZzxWidgetStyleDefaults;
} = {
    ZzxArcWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    ZzxSliderWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    }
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
    },
    // 滚轮：底色 / 文字 / 边框跟 ZZX 色板一致，内边距默认 0
    ZzxRollerWidget: {
        bg_color: { dark: "#262626", light: "#FFFFFF" },
        bg_opa: 255,
        border_color: { dark: "#5A5A5A", light: "#9A9A9A" },
        border_width: 0,
        text_color: { dark: "#E8E8E8", light: "#202020" },
        pad_left: 0,
        pad_right: 0,
        pad_top: 0,
        pad_bottom: 0
    },
    // 进度条：MAIN 是轨道（20% 不透明的蓝），进度色在 INDICATOR 部件
    ZzxBarWidget: {
        bg_color: "#2196F3",
        bg_opa: 51,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 0
    },
    ZzxSliderWidget: {
        bg_color: "#2196F3",
        bg_opa: 51
    },
    // 状态指示器：底色是未选中项的颜色，选中项的颜色在 SELECTED 部件
    ZzxStatusIndicatorWidget: {
        bg_color: { dark: "#9E9E9E", light: "#BDBDBD" },
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 0,
        radius: 0
    }
};

export function getWidgetStyleDefault(
    widgetType: string | undefined,
    propertyName: string,
    dark: boolean = true,
    part?: string
): string | number | undefined {
    if (!widgetType) {
        return undefined;
    }
    // 表按 V1 的控件名写；V3 的控件名带 V3 中缀，归一后再查
    const name = zzxRenderTypeName(widgetType);
    let table: ZzxWidgetStyleDefaults | undefined;
    if (part == "SELECTED") {
        table = WIDGET_SELECTED_STYLE_DEFAULTS[name];
    } else if (part == "INDICATOR") {
        table = WIDGET_INDICATOR_STYLE_DEFAULTS[name];
    } else if (part == "KNOB") {
        table = WIDGET_KNOB_STYLE_DEFAULTS[name];
    } else {
        table = WIDGET_STYLE_DEFAULTS[name];
    }
    const value = table ? table[propertyName] : undefined;
    if (value == undefined) {
        return undefined;
    }
    if (typeof value == "object") {
        return dark ? value.dark : value.light;
    }
    return value;
}
