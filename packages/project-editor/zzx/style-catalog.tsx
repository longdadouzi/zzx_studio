import React from "react";

import { _ } from "eez-studio-shared/i18n";
import { isArray } from "eez-studio-shared/util";

import {
    EezObject,
    ProjectType,
    PropertyInfo,
    PropertyProps,
    PropertyType
} from "project-editor/core/object";

import { ProjectStore } from "project-editor/store";

import {
    ZzxStylePropCode,
    LVGL_STYLE_PROP_CODES
} from "project-editor/zzx/lvgl-constants";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { registerSystemEnum } from "project-editor/features/variable/value-type";
import { zzxRenderTypeName } from "project-editor/zzx/zzx-family";

////////////////////////////////////////////////////////////////////////////////

export const BUILT_IN_FONTS = [
    "MONTSERRAT_8",
    "MONTSERRAT_10",
    "MONTSERRAT_12",
    "MONTSERRAT_14",
    "MONTSERRAT_16",
    "MONTSERRAT_18",
    "MONTSERRAT_20",
    "MONTSERRAT_22",
    "MONTSERRAT_24",
    "MONTSERRAT_26",
    "MONTSERRAT_28",
    "MONTSERRAT_30",
    "MONTSERRAT_32",
    "MONTSERRAT_34",
    "MONTSERRAT_36",
    "MONTSERRAT_38",
    "MONTSERRAT_40",
    "MONTSERRAT_42",
    "MONTSERRAT_44",
    "MONTSERRAT_46",
    "MONTSERRAT_48"
];

////////////////////////////////////////////////////////////////////////////////

interface ZzxStyleProp {
    code: ZzxStylePropCode;
    description: string;
    defaultValue: string;
    inherited: boolean;
    layout: boolean;
    extDraw: boolean;
    valueRead?: (value: number) => string;
    valueToNum?: (value: string, projectStore: ProjectStore) => number | number[];
    valueBuild?: (value: string) => string;
    buildPrefix?: string;
    isInt16Array?: (projectStore: ProjectStore) => boolean;
}

// 非 MAIN 部件（INDICATOR / KNOB / SELECTED）的属性生效范围
export type ZzxPropertyPartScope = {
    part: string;
    widgetTypes?: string[];
};

export type ZzxPropertyInfo = PropertyInfo & {
    lvglStyleProp: ZzxStyleProp;
    hiddenInPropertyPanel?: boolean;
    // MAIN 部件生效的控件类名；不填 = 所有控件，空数组 = 不生效
    widgetTypes?: string[];
    // 其它部件的生效范围
    partScopes?: ZzxPropertyPartScope[];
};

export class PropertyValueHolder extends EezObject {
    [propertyName: string]: any;
    constructor(
        public projectStore: ProjectStore,
        propertyName: string,
        propertyValue: any
    ) {
        super();
        this[propertyName] = propertyValue;
    }
}

////////////////////////////////////////////////////////////////////////////////

export function makeEnumPropertyInfo(
    name: string,
    displayName: string,
    lvglStyleProp: ZzxStyleProp,
    enumItemToCodeOrStringArray: { [key: string]: number } | string[],
    buildPrefix: string,
    propertyGridColumnComponent?: React.ComponentType<PropertyProps>,
    widgetTypes?: string[],
    partScopes?: ZzxPropertyPartScope[]
): ZzxPropertyInfo {
    let enumItemToCode: { [key: string]: number };
    if (isArray(enumItemToCodeOrStringArray)) {
        enumItemToCode = {};
        for (let i = 0; i < enumItemToCodeOrStringArray.length; i++) {
            enumItemToCode[enumItemToCodeOrStringArray[i]] = i;
        }
    } else {
        enumItemToCode = enumItemToCodeOrStringArray;
    }

    //
    registerSystemEnum({
        name: buildPrefix.slice(0, -1),
        members: Object.keys(enumItemToCode).map((key) => ({
            name: key,
            value: enumItemToCode[key]
        })),
        projectTypes: [ProjectType.ZZX, ProjectType.ZZX_V3]
    });

    //
    const codeToEnumItem: { [code: string]: string } = {};

    Object.keys(enumItemToCode).forEach(
        enumItem =>
            (codeToEnumItem[enumItemToCode[enumItem].toString()] = enumItem)
    );

    return {
        name,
        displayName,
        type: PropertyType.Enum,
        widgetTypes,
        partScopes,
        enumItems: Object.keys(enumItemToCode).map(id => ({
            id,
            label: id
        })),
        enumDisallowUndefined: true,
        propertyGridColumnComponent,
        lvglStyleProp: Object.assign(lvglStyleProp, {
            buildPrefix,
            enumItemToCodeOrStringArray,
            valueRead: lvglStyleProp.valueRead
                ? lvglStyleProp.valueRead
                : (value: number) => codeToEnumItem[value.toString()],
            valueToNum: lvglStyleProp.valueToNum
                ? lvglStyleProp.valueToNum
                : (value: string) => enumItemToCode[value.toString()],
            valueBuild: lvglStyleProp.valueBuild
                ? lvglStyleProp.valueBuild
                : (value: string) => buildPrefix + value
        })
    };
}

////////////////////////////////////////////////////////////////////////////////
//
// 控件类名（Studio 注册名，与工程 JSON 里的 "type" 一致）
// 只有运行时真正实现了对应接口的控件才出现在这里
//

// MAIN 部件支持背景色
const BG_COLOR_WIDGETS = [
    "ZzxScreenWidget",
    "ZzxLabelWidget",
    "ZzxButtonWidget",
    "ZzxArcWidget",
    "ZzxListWidget",
    "ZzxRollerWidget",
    "ZzxSwitchWidget",
    "ZzxSliderWidget",
    "ZzxBarWidget",
    "ZzxMeterWidget",
    "ZzxContainerWidget",
    "ZzxTabviewWidget",
    "ZzxTabWidget",
    "ZzxCheckboxWidget",
    "ZzxDropdownWidget",
    "ZzxSpinboxWidget",
    "ZzxLedWidget",
    "ZzxProgressWidget",
    "ZzxKeyboardWidget",
    "ZzxMessageBoxWidget",
    "ZzxListButtonWidget",
    "ZzxCircleWidget",
    "ZzxRingWidget",
    "ZzxPolygonWidget",
    "ZzxAnalogClockWidget",
    "ZzxStatusBarWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget",
    "ZzxBoxWidget",
    "ZzxScrollViewWidget",
    "ZzxWindowWidget",
    "ZzxSpectrumWidget",
    "ZzxStatusIndicatorWidget"
];

// 背景透明度：Slider 没有单独的背景 alpha
const BG_OPA_WIDGETS = BG_COLOR_WIDGETS.filter(
    widgetType => widgetType != "ZzxSliderWidget"
);

// 圆角走通用路径（二维码不吃背景色 / 边框 / 圆角）；圆环的半径由两个专属属性决定
const RADIUS_WIDGETS = BG_COLOR_WIDGETS.concat([
    "ZzxImageWidget",
    "ZzxImgbuttonWidget"
]).filter(widgetType => widgetType != "ZzxRingWidget");

// 边框色
const BORDER_COLOR_WIDGETS = [
    "ZzxScreenWidget",
    "ZzxLabelWidget",
    "ZzxButtonWidget",
    "ZzxListWidget",
    "ZzxRollerWidget",
    "ZzxSwitchWidget",
    "ZzxBarWidget",
    "ZzxMeterWidget",
    "ZzxContainerWidget",
    "ZzxTabviewWidget",
    "ZzxTabWidget",
    "ZzxDropdownWidget",
    "ZzxSpinboxWidget",
    "ZzxProgressWidget",
    "ZzxKeyboardWidget",
    "ZzxMessageBoxWidget",
    "ZzxCircleWidget",
    "ZzxPolygonWidget",
    "ZzxAnalogClockWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget",
    "ZzxBoxWidget",
    "ZzxScrollViewWidget",
    "ZzxWindowWidget",
    "ZzxSpectrumWidget",
    "ZzxStatusIndicatorWidget"
];

// 边框透明度只有这四个控件有独立接口
const BORDER_OPA_WIDGETS = [
    "ZzxScreenWidget",
    "ZzxLabelWidget",
    "ZzxKeyboardWidget",
    "ZzxMessageBoxWidget"
];

// 内边距只有页签页和仪表盘有接口
const PAD_WIDGETS = ["ZzxTabWidget", "ZzxMeterWidget"];

// 图片内容透明度
const IMG_OPA_WIDGETS = ["ZzxImageWidget", "ZzxImgbuttonWidget"];

// 渐变：方向和起止色一起给，只有这两个控件开
const GRADIENT_WIDGETS = ["ZzxScreenWidget", "ZzxLabelWidget"];

// 文字色
const TEXT_COLOR_WIDGETS = [
    "ZzxLabelWidget",
    "ZzxButtonWidget",
    "ZzxRollerWidget",
    "ZzxMeterWidget",
    "ZzxTabviewWidget",
    "ZzxTabWidget",
    "ZzxCheckboxWidget",
    "ZzxDropdownWidget",
    "ZzxSpinboxWidget",
    "ZzxKeyboardWidget",
    "ZzxMessageBoxWidget",
    "ZzxListButtonWidget",
    "ZzxPolygonWidget",
    "ZzxAnalogClockWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget",
    "ZzxSpectrumWidget"
];

// 文字透明度只有 Label 有独立接口
const TEXT_OPA_WIDGETS = ["ZzxLabelWidget"];

// 字体
const TEXT_FONT_WIDGETS = [
    "ZzxLabelWidget",
    "ZzxButtonWidget",
    "ZzxRollerWidget",
    "ZzxTabviewWidget",
    "ZzxTabWidget",
    "ZzxCheckboxWidget",
    "ZzxDropdownWidget",
    "ZzxListButtonWidget",
    "ZzxSpinboxWidget",
    "ZzxPolygonWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxTextListWidget",
    "ZzxWindowWidget",
    "ZzxMessageBoxWidget",
    "ZzxSpectrumWidget"
];

// 文字对齐
const TEXT_ALIGN_WIDGETS = [
    "ZzxLabelWidget",
    "ZzxButtonWidget",
    "ZzxRollerWidget",
    "ZzxWindowWidget"
];

// 画布上 LVGL 的文字对齐只有水平一档：九向取水平分量，AUTO 按居中
const TEXT_ALIGN_TO_LVGL: { [key: string]: number } = {
    AUTO: 2,
    TOP_LEFT: 1,
    LEFT_MID: 1,
    BOTTOM_LEFT: 1,
    TOP_MID: 2,
    CENTER: 2,
    BOTTOM_MID: 2,
    TOP_RIGHT: 3,
    RIGHT_MID: 3,
    BOTTOM_RIGHT: 3
};

// 部件专属属性：Arc 的进度弧 / 旋钮，Slider 的旋钮，Roller 的选中项
const ARC_INDICATOR_SCOPE: ZzxPropertyPartScope = {
    part: "INDICATOR",
    widgetTypes: ["ZzxArcWidget"]
};

// Bar 的指示器（进度段 / 分段格子）
const BAR_INDICATOR_SCOPE: ZzxPropertyPartScope = {
    part: "INDICATOR",
    widgetTypes: ["ZzxBarWidget"]
};

// 滑块的指示器（进度段）与旋钮
const SLIDER_INDICATOR_SCOPE: ZzxPropertyPartScope = {
    part: "INDICATOR",
    widgetTypes: ["ZzxSliderWidget"]
};

const SLIDER_KNOB_SCOPE: ZzxPropertyPartScope = {
    part: "KNOB",
    widgetTypes: ["ZzxSliderWidget"]
};

const ARC_KNOB_SCOPE: ZzxPropertyPartScope = {
    part: "KNOB",
    widgetTypes: ["ZzxArcWidget"]
};

const KNOB_SCOPE: ZzxPropertyPartScope = {
    part: "KNOB",
    widgetTypes: ["ZzxArcWidget", "ZzxSliderWidget"]
};

const ROLLER_SELECTED_SCOPE: ZzxPropertyPartScope = {
    part: "SELECTED",
    widgetTypes: ["ZzxRollerWidget"]
};

// 状态指示器的选中项（高亮的那一个）
const STATUSIND_SELECTED_SCOPE: ZzxPropertyPartScope = {
    part: "SELECTED",
    widgetTypes: ["ZzxStatusIndicatorWidget"]
};

////////////////////////////////////////////////////////////////////////////////
//
// ALIGNMENT
//

const align_property_info = makeEnumPropertyInfo(
    "align",
    _("style.align", "Align"),
    {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_ALIGN,
        description:
            "Set the alignment which tells from which point of the parent the X and Y coordinates should be interpreted.",
        defaultValue: "LV_ALIGN_DEFAULT",
        inherited: false,
        layout: true,
        extDraw: false
    },
    [
        "DEFAULT",
        "TOP_LEFT",
        "TOP_MID",
        "TOP_RIGHT",
        "BOTTOM_LEFT",
        "BOTTOM_MID",
        "BOTTOM_RIGHT",
        "LEFT_MID",
        "RIGHT_MID",
        "CENTER",

        "OUT_TOP_LEFT",
        "OUT_TOP_MID",
        "OUT_TOP_RIGHT",
        "OUT_BOTTOM_LEFT",
        "OUT_BOTTOM_MID",
        "OUT_BOTTOM_RIGHT",
        "OUT_LEFT_TOP",
        "OUT_LEFT_MID",
        "OUT_LEFT_BOTTOM",
        "OUT_RIGHT_TOP",
        "OUT_RIGHT_MID",
        "OUT_RIGHT_BOTTOM"
    ],
    "LV_ALIGN_"
);

////////////////////////////////////////////////////////////////////////////////
//
// SIZE（只用于部件：旋钮的直径）
//

const width_property_info: ZzxPropertyInfo = {
    name: "width",
    widgetTypes: [],
    partScopes: [KNOB_SCOPE],
    type: PropertyType.Number,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_WIDTH,
        description: "Sets the width of the selected part in pixels.",
        defaultValue: "0",
        inherited: false,
        layout: true,
        extDraw: false
    }
};

const height_property_info: ZzxPropertyInfo = {
    name: "height",
    widgetTypes: [],
    partScopes: [KNOB_SCOPE],
    type: PropertyType.Number,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_HEIGHT,
        description: "Sets the height of the selected part in pixels.",
        defaultValue: "0",
        inherited: false,
        layout: true,
        extDraw: false
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// PADDING
//

export const pad_top_property_info: ZzxPropertyInfo = {
    name: "pad_top",
    displayName: _("style.padTop", "Pad Top"),
    type: PropertyType.Number,
    widgetTypes: PAD_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_PAD_TOP,
        description: "Sets the padding on the top.",
        defaultValue: "0",
        inherited: false,
        layout: true,
        extDraw: false
    }
};

export const pad_bottom_property_info: ZzxPropertyInfo = {
    name: "pad_bottom",
    displayName: _("style.padBottom", "Pad Bottom"),
    type: PropertyType.Number,
    widgetTypes: PAD_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_PAD_BOTTOM,
        description: "Sets the padding on the bottom.",
        defaultValue: "0",
        inherited: false,
        layout: true,
        extDraw: false
    }
};

export const pad_left_property_info: ZzxPropertyInfo = {
    name: "pad_left",
    displayName: _("style.padLeft", "Pad Left"),
    type: PropertyType.Number,
    widgetTypes: PAD_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_PAD_LEFT,
        description: "Sets the padding on the left.",
        defaultValue: "0",
        inherited: false,
        layout: true,
        extDraw: false
    }
};

export const pad_right_property_info: ZzxPropertyInfo = {
    name: "pad_right",
    displayName: _("style.padRight", "Pad Right"),
    type: PropertyType.Number,
    widgetTypes: PAD_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_PAD_RIGHT,
        description: "Sets the padding on the right.",
        defaultValue: "0",
        inherited: false,
        layout: true,
        extDraw: false
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// BACKGROUND
//

export const radius_property_info: ZzxPropertyInfo = {
    name: "radius",
    displayName: _("style.radius", "Radius"),
    type: PropertyType.Number,
    widgetTypes: RADIUS_WIDGETS,
    partScopes: [
        KNOB_SCOPE,
        ROLLER_SELECTED_SCOPE,
        BAR_INDICATOR_SCOPE,
        STATUSIND_SELECTED_SCOPE
    ],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_RADIUS,
        description:
            "Set the radius on every corner. The value is interpreted in pixel (>= 0) or LV_RADIUS_CIRCLE for max. radius",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const bg_color_property_info: ZzxPropertyInfo = {
    name: "bg_color",
    displayName: _("style.bgColor", "Bg Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: BG_COLOR_WIDGETS,
    partScopes: [
        ARC_INDICATOR_SCOPE,
        ARC_KNOB_SCOPE,
        ROLLER_SELECTED_SCOPE,
        STATUSIND_SELECTED_SCOPE,
        BAR_INDICATOR_SCOPE,
        SLIDER_INDICATOR_SCOPE,
        SLIDER_KNOB_SCOPE
    ],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_COLOR,
        description: "Set the background color of the object.",
        defaultValue: "0xffffff",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

export const bg_opa_property_info: ZzxPropertyInfo = {
    name: "bg_opa",
    displayName: _("style.bgOpacity", "Bg Opacity"),
    type: PropertyType.Number,
    widgetTypes: BG_OPA_WIDGETS,
    partScopes: [
        ARC_INDICATOR_SCOPE,
        ARC_KNOB_SCOPE,
        ROLLER_SELECTED_SCOPE,
        STATUSIND_SELECTED_SCOPE,
        BAR_INDICATOR_SCOPE,
        SLIDER_INDICATOR_SCOPE,
        SLIDER_KNOB_SCOPE
    ],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_OPA,
        description:
            "Set the opacity of the background. Value 0 means fully transparent, 255 means fully covering.",
        defaultValue: "LV_OPA_TRANSP",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const bg_grad_dir_property_info = makeEnumPropertyInfo(
    "bg_grad_dir",
    _("style.bgGradDirection", "Bg Grad. Direction"),
    {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_GRAD_DIR,
        description:
            "Set the direction of the gradient of the background. NONE disables the gradient.",
        defaultValue: "LV_GRAD_DIR_NONE",
        inherited: false,
        layout: false,
        extDraw: false
    },
    [
        "NONE", // No gradient
        "HORIZONTAL", // Horizontal (left to right) gradient
        "VERTICAL", // Vertical (top to bottom) gradient
        "VERTICAL_CENTER", // Vertical center-out gradient
        "HORIZONTAL_CENTER" // Horizontal center-out gradient
    ],
    "LV_GRAD_DIR_",
    undefined,
    GRADIENT_WIDGETS,
    [BAR_INDICATOR_SCOPE]
);

// 渐变开始色：设了它就不看背景颜色（用起止色时背景颜色无效）
const bg_grad_start_color_property_info: ZzxPropertyInfo = {
    name: "bg_grad_start_color",
    displayName: _("style.bgGradStartColor", "Bg Grad. Start Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: GRADIENT_WIDGETS,
    partScopes: [BAR_INDICATOR_SCOPE],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_COLOR,
        description:
            "Set the start color of the background gradient. Used only if the gradient direction is not NONE.",
        defaultValue: "0xffffff",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const bg_grad_color_property_info: ZzxPropertyInfo = {
    name: "bg_grad_color",
    displayName: _("style.bgGradEndColor", "Bg Grad. End Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: GRADIENT_WIDGETS,
    partScopes: [BAR_INDICATOR_SCOPE],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_GRAD_COLOR,
        description:
            "Set the gradient color of the background. Used only if the gradient direction is not NONE.",
        defaultValue: "0x000000",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const bg_main_stop_property_info: ZzxPropertyInfo = {
    name: "bg_main_stop",
    displayName: _("style.bgMainStop", "Bg Main Stop"),
    type: PropertyType.Number,
    widgetTypes: GRADIENT_WIDGETS,
    partScopes: [BAR_INDICATOR_SCOPE],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_MAIN_STOP,
        description:
            "Set the point from which the background color should start for gradients. 0 means to top/left side, 255 the bottom/right side.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const bg_grad_stop_property_info: ZzxPropertyInfo = {
    name: "bg_grad_stop",
    displayName: _("style.bgGradientStop", "Bg Gradient Stop"),
    type: PropertyType.Number,
    widgetTypes: GRADIENT_WIDGETS,
    partScopes: [BAR_INDICATOR_SCOPE],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_GRAD_STOP,
        description:
            "Set the point from which the background's gradient color should start. 0 means to top/left side, 255 the bottom/right side.",
        defaultValue: "255",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const bg_img_src_property_info: ZzxPropertyInfo = {
    name: "bg_img_src",
    displayName: _("style.bgImageSource", "Bg Image Source"),
    type: PropertyType.ObjectReference,
    referencedObjectCollectionPath: "bitmaps",
    // 部件背景可以用位图：MAIN = 轨道图，INDICATOR = 进度段图，KNOB = 旋钮图。
    // 圆形的背景位图由 ZZX 的圆形控件自己按需读着画。
    widgetTypes: [
        "ZzxArcWidget",
        "ZzxBarWidget",
        "ZzxCircleWidget",
        "ZzxListWidget",
        "ZzxSliderWidget",
        "ZzxSpectrumWidget"
    ],
    partScopes: [
        { part: "INDICATOR", widgetTypes: ["ZzxArcWidget", "ZzxBarWidget", "ZzxSliderWidget"] },
        { part: "KNOB", widgetTypes: ["ZzxSliderWidget"] }
    ],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_IMG_SRC,
        description: "Set a background image.",
        defaultValue: "NULL",
        inherited: false,
        layout: false,
        extDraw: true
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// BORDER
//

const border_color_property_info: ZzxPropertyInfo = {
    name: "border_color",
    displayName: _("style.borderColor", "Border Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: BORDER_COLOR_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BORDER_COLOR,
        description: "Set the color of the border",
        defaultValue: "0x000000",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const border_opa_property_info: ZzxPropertyInfo = {
    name: "border_opa",
    displayName: _("style.borderOpacity", "Border Opacity"),
    type: PropertyType.Number,
    widgetTypes: BORDER_OPA_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BORDER_OPA,
        description:
            "Set the opacity of the border. Value 0 means fully transparent, 255 means fully covering.",
        defaultValue: "LV_OPA_COVER",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

export const border_width_property_info: ZzxPropertyInfo = {
    name: "border_width",
    displayName: _("style.borderWidth", "Border Width"),
    type: PropertyType.Number,
    widgetTypes: RADIUS_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BORDER_WIDTH,
        description: "Set the width of the border in pixels.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// IMAGE
//

const img_opa_property_info: ZzxPropertyInfo = {
    name: "img_opa",
    displayName: _("style.imageOpacity", "Image Opacity"),
    type: PropertyType.Number,
    widgetTypes: IMG_OPA_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_IMG_OPA,
        description:
            "Set the opacity of an image. Value 0 means fully transparent, 255 means fully covering.",
        defaultValue: "LV_OPA_COVER",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// LINE
//

const img_recolor_property_info: ZzxPropertyInfo = {
    name: "img_recolor",
    displayName: _("style.imageRecolor", "Image Recolor"),
    type: PropertyType.ThemedColor,
    widgetTypes: IMG_OPA_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_IMG_RECOLOR,
        description: "Set color to mix to the image.",
        defaultValue: "0x000000",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const img_recolor_opa_property_info: ZzxPropertyInfo = {
    name: "img_recolor_opa",
    displayName: _("style.imageRecolorOpacity", "Image Recolor Opa."),
    type: PropertyType.Number,
    widgetTypes: IMG_OPA_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_IMG_RECOLOR_OPA,
        description:
            "Set the intensity of the color mixing. Value 0 means fully transparent, 255 means fully covering.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const line_width_property_info: ZzxPropertyInfo = {
    name: "line_width",
    displayName: _("style.lineWidth", "Line Width"),
    type: PropertyType.Number,
    widgetTypes: ["ZzxLineWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_LINE_WIDTH,
        description: "Set the width of the lines in pixel.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: true
    }
};

const line_dash_width_property_info: ZzxPropertyInfo = {
    name: "line_dash_width",
    displayName: _("style.lineDashWidth", "Line Dash Width"),
    type: PropertyType.Number,
    widgetTypes: ["ZzxLineWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_LINE_DASH_WIDTH,
        description: "Set the width of dashes in pixel.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const line_dash_gap_property_info: ZzxPropertyInfo = {
    name: "line_dash_gap",
    displayName: _("style.lineDashGap", "Line Dash Gap"),
    type: PropertyType.Number,
    widgetTypes: ["ZzxLineWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_LINE_DASH_GAP,
        description: "Set the gap between dashes in pixel.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const line_color_property_info: ZzxPropertyInfo = {
    name: "line_color",
    displayName: _("style.lineColor", "Line Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: ["ZzxLineWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_LINE_COLOR,
        description: "Set the color of the lines.",
        defaultValue: "0x000000",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

const line_opa_property_info: ZzxPropertyInfo = {
    name: "line_opa",
    displayName: _("style.lineOpacity", "Line Opacity"),
    type: PropertyType.Number,
    widgetTypes: ["ZzxLineWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_LINE_OPA,
        description:
            "Set the opacity of the lines. Value 0 means fully transparent, 255 means fully covering.",
        defaultValue: "LV_OPA_COVER",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// ARC
//

const arc_width_property_info: ZzxPropertyInfo = {
    name: "arc_width",
    displayName: _("style.arcWidth", "Arc Width"),
    type: PropertyType.Number,
    widgetTypes: ["ZzxArcWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_ARC_WIDTH,
        description: "Set the width (thickness) of the arcs in pixel.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: true
    }
};

const knob_width_property_info: ZzxPropertyInfo = {
    name: "knob_width",
    displayName: _("style.knobWidth", "Knob Width"),
    type: PropertyType.Number,
    widgetTypes: ["ZzxArcWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_KNOB_WIDTH,
        description:
            "Set the diameter of the arc knob in pixel. 0 means the default size.",
        defaultValue: "0",
        inherited: false,
        layout: false,
        extDraw: true
    }
};

////////////////////////////////////////////////////////////////////////////////
//
// TEXT
//

const text_color_property_info: ZzxPropertyInfo = {
    name: "text_color",
    displayName: _("style.textColor", "Text Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: TEXT_COLOR_WIDGETS,
    partScopes: [ROLLER_SELECTED_SCOPE],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_TEXT_COLOR,
        description: "Sets the color of the text.",
        defaultValue: "0x000000",
        inherited: true,
        layout: false,
        extDraw: false
    }
};

const text_opa_property_info: ZzxPropertyInfo = {
    name: "text_opa",
    displayName: _("style.textOpacity", "Text Opacity"),
    type: PropertyType.Number,
    widgetTypes: TEXT_OPA_WIDGETS,
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_TEXT_OPA,
        description:
            "Set the opacity of the text. Value 0 means fully transparent, 255 means fully covering.",
        defaultValue: "LV_OPA_COVER",
        inherited: true,
        layout: false,
        extDraw: false
    }
};

export const text_font_property_info: ZzxPropertyInfo = {
    name: "text_font",
    displayName: _("style.textFont", "Text Font"),
    type: PropertyType.Enum,
    widgetTypes: TEXT_FONT_WIDGETS,
    referencedObjectCollectionPath: "fonts",
    enumDisallowUndefined: true,
    partScopes: [ROLLER_SELECTED_SCOPE],
    enumItems: (propertyValueHolder: PropertyValueHolder) => {
        let project = propertyValueHolder.projectStore?.project;
        if (!project) {
            project = ProjectEditor.getProject(propertyValueHolder);
        }
        return [
            ...project.fonts.map(font => ({
                id: font.name,
                label: font.name
            })),
            ...BUILT_IN_FONTS.map(id => ({ id, label: id }))
        ];
    },
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_TEXT_FONT,
        description: "Set the font of the text.",
        defaultValue: "MONTSERRAT_14",
        inherited: true,
        layout: true,
        extDraw: false
    }
};

const title_color_property_info: ZzxPropertyInfo = {
    name: "title_color",
    displayName: _("style.msgboxTitleColor", "Title Color"),
    type: PropertyType.ThemedColor,
    widgetTypes: ["ZzxMessageBoxWidget"],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_TEXT_COLOR,
        description: "Sets the color of the message box title.",
        defaultValue: "0x2196F3",
        inherited: true,
        layout: false,
        extDraw: false
    }
};

export const title_font_property_info: ZzxPropertyInfo = {
    name: "title_font",
    displayName: _("style.msgboxTitleFont", "Title Font"),
    type: PropertyType.Enum,
    widgetTypes: ["ZzxMessageBoxWidget"],
    referencedObjectCollectionPath: "fonts",
    enumDisallowUndefined: true,
    enumItems: (propertyValueHolder: PropertyValueHolder) => {
        let project = propertyValueHolder.projectStore?.project;
        if (!project) {
            project = ProjectEditor.getProject(propertyValueHolder);
        }
        return [
            ...project.fonts.map(font => ({
                id: font.name,
                label: font.name
            })),
            ...BUILT_IN_FONTS.map(id => ({ id, label: id }))
        ];
    },
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_TEXT_FONT,
        description: "Set the font of the message box title.",
        defaultValue: "MONTSERRAT_14",
        inherited: true,
        layout: true,
        extDraw: false
    }
};


const text_align_property_info = makeEnumPropertyInfo(
    "text_align",
    _("style.textAlign", "Text Align"),
    {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_TEXT_ALIGN,
        description:
            "Set how to align the text inside the object. Vertical directions need the object box to be bigger than the text.",
        defaultValue: "LV_TEXT_ALIGN_AUTO",
        inherited: true,
        layout: true,
        extDraw: false,
        valueToNum: (value: string) => TEXT_ALIGN_TO_LVGL[value] ?? 2
    },
    [
        "AUTO",
        "TOP_LEFT",
        "TOP_MID",
        "TOP_RIGHT",
        "LEFT_MID",
        "CENTER",
        "RIGHT_MID",
        "BOTTOM_LEFT",
        "BOTTOM_MID",
        "BOTTOM_RIGHT"
    ],
    "LV_TEXT_ALIGN_",
    undefined,
    TEXT_ALIGN_WIDGETS
);

////////////////////////////////////////////////////////////////////////////////

export interface ZzxPropertiesGroup {
    groupName: string;
    groupDescription: string;
    properties: ZzxPropertyInfo[];
    hiddenInPropertyPanel?: boolean;
}

export function getLvglPropertiesForPropertyPanel() {
    return lvglProperties.filter(group => !group.hiddenInPropertyPanel);
}

// 滚动条颜色：只有 List 的 SCROLLBAR 部件有（运行时是设备端列表自己的滑块颜色）
const scrollbar_color_property_info: ZzxPropertyInfo = {
    name: "scrollbar_color",
    displayName: _("style.scrollbarColor", "Scrollbar color"),
    type: PropertyType.ThemedColor,
    widgetTypes: [],
    partScopes: [{ part: "SCROLLBAR", widgetTypes: ["ZzxListWidget"] }],
    lvglStyleProp: {
        code: LVGL_STYLE_PROP_CODES.LV_STYLE_BG_COLOR,
        description: "Set the color of the scrollbar thumb.",
        defaultValue: "0x9e9e9e",
        inherited: false,
        layout: false,
        extDraw: false
    }
};

export const lvglProperties: ZzxPropertiesGroup[] = [
    {
        groupName: _("style.alignment", "ALIGNMENT"),
        groupDescription: _(
            "style.alignmentDesc",
            "Properties to describe how the object is placed inside its parent."
        ),
        properties: [align_property_info]
    },

    {
        groupName: _("style.size", "SIZE"),
        groupDescription: _(
            "style.sizeDesc",
            "Properties to describe the size of the selected part."
        ),
        properties: [width_property_info, height_property_info]
    },

    {
        groupName: _("style.padding", "PADDING"),
        groupDescription: _(
            "style.paddingDesc",
            "Properties to describe the spacing between the parent's sides and the content."
        ),
        properties: [
            pad_top_property_info,
            pad_bottom_property_info,
            pad_left_property_info,
            pad_right_property_info
        ]
    },

    {
        groupName: _("style.background", "BACKGROUND"),
        groupDescription: _(
            "style.backgroundDesc",
            "Properties to describe the background color, gradient and image of the objects."
        ),
        properties: [
            radius_property_info,

            bg_color_property_info,
            bg_opa_property_info,

            bg_grad_start_color_property_info,
            bg_grad_dir_property_info,
            bg_grad_color_property_info,
            bg_main_stop_property_info,
            bg_grad_stop_property_info,

            bg_img_src_property_info,
            scrollbar_color_property_info
        ]
    },

    {
        groupName: _("style.border", "BORDER"),
        groupDescription: _("style.borderDesc", "Properties to describe the borders"),
        properties: [
            border_color_property_info,
            border_opa_property_info,
            border_width_property_info
        ]
    },

    {
        groupName: _("style.image", "IMAGE"),
        groupDescription: _("style.imageDesc", "Properties to describe the images"),
        properties: [
            img_opa_property_info,
            img_recolor_property_info,
            img_recolor_opa_property_info
        ]
    },

    {
        groupName: _("style.line", "LINE"),
        groupDescription: _("style.lineDesc", "Properties to describe line-like objects"),
        properties: [
            line_width_property_info,
            line_dash_width_property_info,
            line_dash_gap_property_info,
            line_color_property_info,
            line_opa_property_info
        ]
    },

    {
        groupName: _("style.arc", "ARC"),
        groupDescription: _("style.arcDesc", "Properties to describe the arc-like objects"),
        properties: [arc_width_property_info, knob_width_property_info]
    },

    {
        groupName: _("style.text", "TEXT"),
        groupDescription: _(
            "style.textDesc",
            "Properties to describe the properties of text. All these properties are inherited."
        ),
        properties: [
            text_color_property_info,
            text_opa_property_info,
            text_font_property_info,
            title_color_property_info,
            title_font_property_info,
            text_align_property_info
        ]
    }
];

export const lvglPropertiesMap = new Map<string, ZzxPropertyInfo>();
lvglProperties.forEach(propertyGroup =>
    propertyGroup.properties.forEach(property => {
        if (lvglPropertiesMap.get(property.name)) {
            console.error("UNEXPECTED!", property.name);
        }
        lvglPropertiesMap.set(property.name, property);
    })
);

//
// 属性在当前控件 / 当前部件下是否生效
//
export function isZzxStylePropertyVisible(
    propertyInfo: ZzxPropertyInfo,
    widgetType: string | undefined,
    part: string
) {
    if (propertyInfo.hiddenInPropertyPanel) {
        return false;
    }

    // 属性表按 V1 的控件名写；V3 的控件名带 V3 中缀，归一后再比
    const type = widgetType != undefined ? zzxRenderTypeName(widgetType) : undefined;

    if (part == "MAIN") {
        if (propertyInfo.widgetTypes) {
            return (
                type != undefined &&
                propertyInfo.widgetTypes.indexOf(type) != -1
            );
        }
        return true;
    }

    const partScopes = propertyInfo.partScopes;
    if (!partScopes) {
        return false;
    }

    for (const partScope of partScopes) {
        if (partScope.part != part) {
            continue;
        }
        if (!partScope.widgetTypes) {
            return true;
        }
        if (
            type != undefined &&
            partScope.widgetTypes.indexOf(type) != -1
        ) {
            return true;
        }
    }

    return false;
}

// 这个部件在当前控件下还有没有能设的属性
export function hasZzxStylePropertiesForPart(
    widgetType: string | undefined,
    part: string
) {
    return getLvglPropertiesForPropertyPanel().some(propertiesGroup =>
        propertiesGroup.properties.some(propertyInfo =>
            isZzxStylePropertyVisible(propertyInfo, widgetType, part)
        )
    );
}
