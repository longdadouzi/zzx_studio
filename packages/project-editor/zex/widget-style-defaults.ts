////////////////////////////////////////////////////////////////////////////////
// 按控件类型的样式默认值：属性面板与画布自绘共用这一张表
// 两边读同一份值，面板上显示的默认值就是画布上画出来的颜色
////////////////////////////////////////////////////////////////////////////////

import { zexRenderTypeName } from "project-editor/zex/zex-family";

export type ZexWidgetStyleDefaultValue =
    | string
    | number
    | { dark: string | number; light: string | number };

export type ZexWidgetStyleDefaults = {
    [propertyName: string]: ZexWidgetStyleDefaultValue;
};

// SELECTED 部件单独一份默认值
export const WIDGET_SELECTED_STYLE_DEFAULTS: {
    [widgetType: string]: ZexWidgetStyleDefaults;
} = {
    ZexRollerWidget: {
        bg_color: { dark: "#00B0F0", light: "#CCE5FF" },
        bg_opa: 255,
        text_color: { dark: "#FFFFFF", light: "#202020" }
    },
    ZexStatusIndicatorWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    // 下拉列表：展开后高亮那一行的底色（设备端跟强调色走）
    ZexDropdownWidget: {
        bg_color: "#2196F3"
    }
};

// INDICATOR 部件单独一份默认值（进度段 / 进度弧）
export const WIDGET_INDICATOR_STYLE_DEFAULTS: {
    [widgetType: string]: ZexWidgetStyleDefaults;
} = {
    ZexArcWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    ZexBarWidget: {
        bg_color: "#2196F3",
        bg_opa: 255,
        // 分段格子的指示器默认不带圆角
        radius: 0
    },
    ZexSliderWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    }
};

// KNOB 部件单独一份默认值（旋钮）
export const WIDGET_KNOB_STYLE_DEFAULTS: {
    [widgetType: string]: ZexWidgetStyleDefaults;
} = {
    ZexArcWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    ZexSliderWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    }
};

export const WIDGET_STYLE_DEFAULTS: {
    [widgetType: string]: ZexWidgetStyleDefaults;
} = {
    ZexCircleWidget: {
        bg_color: "#2196F3",
        bg_opa: 255,
        border_color: "#9E9E9E",
        border_width: 0
    },
    ZexRingWidget: {
        bg_color: "#2196F3",
        bg_opa: 255
    },
    ZexPolygonWidget: {
        bg_color: "#2196F3",
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 1,
        text_color: { dark: "#FAFAFA", light: "#212121" }
    },
    ZexSpinboxWidget: {
        bg_color: { dark: "#15171A", light: "#F5F5F5" },
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 1,
        radius: 4,
        text_color: { dark: "#FAFAFA", light: "#212121" }
    },
    ZexListWidget: {
        bg_color: "#FFFFFF",
        bg_opa: 0,
        border_color: "#E0E0E0",
        border_width: 0,
        radius: 0
    },
    ZexMessageBoxWidget: {
        bg_color: { dark: "#282B30", light: "#FFFFFF" },
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_opa: 255,
        border_width: 1,
        radius: 6,
        text_color: { dark: "#FAFAFA", light: "#212121" },
        title_color: "#2196F3"
    },
    ZexSpectrumWidget: {
        bg_color: "#FFFFFF",
        bg_opa: 0,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 0,
        radius: 0,
        text_color: { dark: "#FAFAFA", light: "#212121" }
    },
    // 滚轮：底色 / 文字 / 边框跟 ZEX 色板一致
    ZexRollerWidget: {
        bg_color: { dark: "#262626", light: "#FFFFFF" },
        bg_opa: 255,
        border_color: { dark: "#5A5A5A", light: "#9A9A9A" },
        border_width: 0,
        text_color: { dark: "#E8E8E8", light: "#202020" }
    },
    // 进度条：MAIN 是轨道（20% 不透明的蓝），进度色在 INDICATOR 部件
    ZexBarWidget: {
        bg_color: "#2196F3",
        bg_opa: 51,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 0
    },
    ZexSliderWidget: {
        bg_color: "#2196F3",
        bg_opa: 51
    },
    // 状态指示器：底色是未选中项的颜色，选中项的颜色在 SELECTED 部件
    ZexStatusIndicatorWidget: {
        bg_color: { dark: "#9E9E9E", light: "#BDBDBD" },
        bg_opa: 255,
        border_color: { dark: "#2F3237", light: "#E0E0E0" },
        border_width: 0,
        radius: 0
    }
};

// 控件专有外观属性的默认值（不进样式，走控件自己的字段）
// 值与设备端 unpack_v1 的 zex_widget_set_theme() 用的 ZEL_DEFAULT_* 宏一致
export const WIDGET_OWN_PROPERTY_DEFAULTS: {
    [widgetType: string]: ZexWidgetStyleDefaults;
} = {
    ZexNumberKbdWidget: {
        btnColor: { dark: "#282B30", light: "#FFFFFF" },
        btnBorderColor: { dark: "#2F3237", light: "#E0E0E0" }
    },
    ZexMessageBoxWidget: {
        leftBtnColor: { dark: "#2F3237", light: "#E0E0E0" },
        rightBtnColor: "#2196F3",
        leftBtnTextColor: { dark: "#FAFAFA", light: "#212121" },
        rightBtnTextColor: "#FFFFFF"
    },
    ZexAnalogClockWidget: {
        scaleColor: "#9E9E9E",
        hourPtrColor: { dark: "#FAFAFA", light: "#212121" },
        minutePtrColor: { dark: "#FAFAFA", light: "#212121" },
        secondPtrColor: "#F44336",
        hubColor: { dark: "#FAFAFA", light: "#212121" }
    },
    ZexTextEditWidget: {
        cursorColor: "#000000"
    },
    ZexTextListWidget: {
        selectedColor: "#2196F3"
    },
    ZexListWidget: {
        selectedColor: "#2196F3"
    },
    ZexBoxWidget: {
        scrollbarColor: "#9E9E9E"
    },
    ZexScrollViewWidget: {
        scrollbarColor: "#9E9E9E"
    },
    ZexQRCodeWidget: {
        darkColor: "#20429F",
        lightColor: "#E2F5FE"
    },
    // 仪表：主刻度跟文字色、次刻度跟灰线色
    ZexMeterWidget: {
        majorTickColor: { dark: "#FAFAFA", light: "#212121" },
        minorTickColor: { dark: "#2F3237", light: "#E0E0E0" }
    },
    ZexMeterIndicatorNeedleLine: {
        color: "#2196F3"
    },
    // V3 的仪表用设备端自己的色板（unpack_v3 的 ZEX_C_METER_*），不跟 V1 一套
    ZexV3MeterWidget: {
        majorTickColor: { dark: "#E8E8E8", light: "#202020" },
        minorTickColor: { dark: "#6A6A6A", light: "#909090" }
    },
    ZexV3MeterIndicatorNeedleLine: {
        color: { dark: "#FF4040", light: "#C00000" }
    },
    // V3 的二维码不跟主题：码点黑、背景白
    ZexV3QRCodeWidget: {
        darkColor: "#000000",
        lightColor: "#FFFFFF"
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
    const name = zexRenderTypeName(widgetType);
    let table: ZexWidgetStyleDefaults | undefined;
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

/** 控件专有外观属性的默认值（属性面板没设值时显示它） */
export function getWidgetOwnPropertyDefault(
    widgetType: string | undefined,
    propertyName: string,
    dark: boolean = true
): string | number | undefined {
    if (!widgetType) {
        return undefined;
    }
    // 先按原类名查（V1 / V3 同名控件的设备默认值可能不同），再按归一后的 V1 名查
    let value = WIDGET_OWN_PROPERTY_DEFAULTS[widgetType]?.[propertyName];
    if (value == undefined) {
        const name = zexRenderTypeName(widgetType);
        value = WIDGET_OWN_PROPERTY_DEFAULTS[name]?.[propertyName];
    }
    if (value == undefined) {
        return undefined;
    }
    if (typeof value == "object") {
        return dark ? value.dark : value.light;
    }
    return value;
}

/** 给控件属性定义用：按工程深浅主题取默认值 */
export function zexOwnPropertyDefaultFn(
    widgetType: string,
    propertyName: string
): (project: any) => string | number | undefined {
    return project =>
        getWidgetOwnPropertyDefault(
            widgetType,
            propertyName,
            !!project?.settings?.general?.darkTheme
        );
}
