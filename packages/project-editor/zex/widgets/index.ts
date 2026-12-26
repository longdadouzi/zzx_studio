import { ProjectType, registerClass } from "project-editor/core/object";
import { _ } from "eez-studio-shared/i18n";

import {
    ZexAnalogClockWidget,
    ZexAnimationImageWidget,
    ZexArcWidget,
    ZexBarWidget,
    ZexBoxWidget,
    ZexButtonMatrixWidget,
    ZexButtonWidget,
    ZexCalendarWidget,
    ZexCanvasWidget,
    ZexChartWidget,
    ZexCheckboxWidget,
    ZexCircleWidget,
    ZexColorwheelWidget,
    ZexContainerWidget,
    ZexDropdownWidget,
    ZexImageWidget,
    ZexImgbuttonWidget,
    ZexKeyboardWidget,
    ZexLabelWidget,
    ZexLedWidget,
    ZexLineWidget,
    ZexListWidget,
    ZexLottieWidget,
    ZexMenuWidget,
    ZexMessageBoxWidget,
    ZexMeterWidget,
    ZexNumberKbdWidget,
    ZexPanelWidget,
    ZexPolygonWidget,
    ZexQRCodeWidget,
    ZexRingWidget,
    ZexRollerWidget,
    ZexScaleWidget,
    ZexScreenWidget,
    ZexScrollViewWidget,
    ZexSliderWidget,
    ZexSpanWidget,
    ZexSpectrumWidget,
    ZexSpinboxWidget,
    ZexSpinnerWidget,
    ZexStatusBarWidget,
    ZexStatusIndicatorWidget,
    ZexSwitchWidget,
    ZexTableWidget,
    ZexTabviewWidget,
    ZexTabWidget,
    ZexTextareaWidget,
    ZexTextBoxWidget,
    ZexTextEditWidget,
    ZexTextListWidget,
    ZexTileViewWidget,
    ZexUserWidgetWidget
} from "./internal";

import * as zexWidgets from "./internal";
import { applyZexPropertyTranslations } from "project-editor/zex/property-names";

import { registerSystemEnum } from "project-editor/features/variable/value-type";
import {
    LV_SCR_LOAD_ANIM_FADE_IN,
    LV_SCR_LOAD_ANIM_FADE_OUT,
    LV_SCR_LOAD_ANIM_MOVE_BOTTOM,
    LV_SCR_LOAD_ANIM_MOVE_LEFT,
    LV_SCR_LOAD_ANIM_MOVE_RIGHT,
    LV_SCR_LOAD_ANIM_MOVE_TOP,
    LV_SCR_LOAD_ANIM_NONE,
    LV_SCR_LOAD_ANIM_OUT_BOTTOM,
    LV_SCR_LOAD_ANIM_OUT_LEFT,
    LV_SCR_LOAD_ANIM_OUT_RIGHT,
    LV_SCR_LOAD_ANIM_OUT_TOP,
    LV_SCR_LOAD_ANIM_OVER_BOTTOM,
    LV_SCR_LOAD_ANIM_OVER_LEFT,
    LV_SCR_LOAD_ANIM_OVER_RIGHT,
    LV_SCR_LOAD_ANIM_OVER_TOP,
    LVGL_FLAG_CODES,
    LVGL_FLAG_CODES_90,
    LV_OBJ_FLAG_ENUM_NAME,
    LV_SCR_LOAD_ANIM_ENUM_NAME,
    LV_STATE_ENUM_NAME,
    LV_BUTTONMATRIX_CTRL_ENUM_NAME,
    LV_BUTTONMATRIX_CTRL,
    LV_PART_ENUM_NAME,
    LVGL_PARTS_8,
    LVGL_PARTS_9,
    LVGL_STATE_CODES,
    LVGL_STATE_CODES_MORE,
    LVGL_STATE_CODES_V9_5_0,
    LVGL_STATE_CODES_MORE_V9_5_0,
} from "../lvgl-constants";
import type { ZexVersion } from "project-editor/project/project";

////////////////////////////////////////////////////////////////////////////////

export {
    ZexAnalogClockWidget,
    ZexArcWidget,
    ZexBarWidget,
    ZexBoxWidget,
    ZexButtonMatrixWidget,
    ZexCircleWidget,
    ZexContainerWidget,
    ZexDropdownWidget,
    ZexImageWidget,
    ZexLabelWidget,
    ZexLedWidget,
    ZexKeyboardWidget,
    ZexNumberKbdWidget,
    ZexPanelWidget,
    ZexPolygonWidget,
    ZexRingWidget,
    ZexRollerWidget,
    ZexScaleWidget,
    ZexScreenWidget,
    ZexScrollViewWidget,
    ZexSliderWidget,
    ZexStatusBarWidget,
    ZexStatusIndicatorWidget,
    ZexTabviewWidget,
    ZexTabWidget,
    ZexTextareaWidget,
    ZexTextBoxWidget,
    ZexTextEditWidget,
    ZexTextListWidget,
    ZexUserWidgetWidget,
    ZexWidget
} from "./internal";

////////////////////////////////////////////////////////////////////////////////

registerClass("ZexAnalogClockWidget", ZexAnalogClockWidget);
registerClass("ZexAnimationImageWidget", ZexAnimationImageWidget);
registerClass("ZexArcWidget", ZexArcWidget);
registerClass("ZexBarWidget", ZexBarWidget);
registerClass("ZexBoxWidget", ZexBoxWidget);
registerClass("ZexButtonWidget", ZexButtonWidget);
registerClass("ZexButtonMatrixWidget", ZexButtonMatrixWidget);
registerClass("ZexCalendarWidget", ZexCalendarWidget);
registerClass("ZexChartWidget", ZexChartWidget);
registerClass("ZexCheckboxWidget", ZexCheckboxWidget);
registerClass("ZexCanvasWidget", ZexCanvasWidget);
registerClass("ZexCircleWidget", ZexCircleWidget);
registerClass("ZexColorwheelWidget", ZexColorwheelWidget);
registerClass("ZexContainerWidget", ZexContainerWidget);
registerClass("ZexDropdownWidget", ZexDropdownWidget);
registerClass("ZexImageWidget", ZexImageWidget);
registerClass("ZexImgbuttonWidget", ZexImgbuttonWidget);
registerClass("ZexLabelWidget", ZexLabelWidget);
registerClass("ZexLedWidget", ZexLedWidget);
registerClass("ZexLineWidget", ZexLineWidget);
registerClass("ZexListWidget", ZexListWidget);
registerClass("ZexLottieWidget", ZexLottieWidget);
registerClass("ZexKeyboardWidget", ZexKeyboardWidget);
registerClass("ZexMenuWidget", ZexMenuWidget);
registerClass("ZexMessageBoxWidget", ZexMessageBoxWidget);
registerClass("ZexMeterWidget", ZexMeterWidget);
registerClass("ZexNumberKbdWidget", ZexNumberKbdWidget);
registerClass("ZexPanelWidget", ZexPanelWidget);
registerClass("ZexPolygonWidget", ZexPolygonWidget);
registerClass("ZexQRCodeWidget", ZexQRCodeWidget);
registerClass("ZexRingWidget", ZexRingWidget);
registerClass("ZexRollerWidget", ZexRollerWidget);
registerClass("ZexScaleWidget", ZexScaleWidget);
registerClass("ZexScreenWidget", ZexScreenWidget);
registerClass("ZexScrollViewWidget", ZexScrollViewWidget);
registerClass("ZexSliderWidget", ZexSliderWidget);
registerClass("ZexSpanWidget", ZexSpanWidget);
registerClass("ZexSpectrumWidget", ZexSpectrumWidget);
registerClass("ZexSpinboxWidget", ZexSpinboxWidget);
registerClass("ZexSpinnerWidget", ZexSpinnerWidget);
registerClass("ZexStatusBarWidget", ZexStatusBarWidget);
registerClass("ZexStatusIndicatorWidget", ZexStatusIndicatorWidget);
registerClass("ZexSwitchWidget", ZexSwitchWidget);
registerClass("ZexTableWidget", ZexTableWidget);
registerClass("ZexTabviewWidget", ZexTabviewWidget);
registerClass("ZexTabWidget", ZexTabWidget);
registerClass("ZexTextareaWidget", ZexTextareaWidget);
registerClass("ZexTextBoxWidget", ZexTextBoxWidget);
registerClass("ZexTextEditWidget", ZexTextEditWidget);
registerClass("ZexTextListWidget", ZexTextListWidget);
registerClass("ZexTileViewWidget", ZexTileViewWidget);
registerClass("ZexUserWidgetWidget", ZexUserWidgetWidget);

////////////////////////////////////////////////////////////////////////////////

function translateEnumLabel(enumName: string, key: string): string {
    // Convert enum name to prefix: LV_STATE -> state, LV_PART -> part, LV_DIR -> direction, LV_OBJ_FLAG -> flag, LV_SCR_LOAD_ANIM -> anim, LV_KEY -> key
    const prefix = enumName.replace("LV_", "lvgl.").toLowerCase().replace(/_/g, "_");
    return _(prefix + "." + key, key.charAt(0) + key.slice(1).toLowerCase());
}

export function registerLvglEnum(
    enumName: string,
    members: { [key: string]: number },
    lvglVersions?: ZexVersion[]
) {
    registerSystemEnum({
        name: enumName,
        members: Object.keys(members).map(key => ({
            name: key,
            value: members[key],
            label: translateEnumLabel(enumName, key)
        })),
        projectTypes: [ProjectType.ZEX],
        lvglVersions
    });
}

registerLvglEnum(LV_SCR_LOAD_ANIM_ENUM_NAME, {
    NONE: LV_SCR_LOAD_ANIM_NONE,
    OVER_LEFT: LV_SCR_LOAD_ANIM_OVER_LEFT,
    OVER_RIGHT: LV_SCR_LOAD_ANIM_OVER_RIGHT,
    OVER_TOP: LV_SCR_LOAD_ANIM_OVER_TOP,
    OVER_BOTTOM: LV_SCR_LOAD_ANIM_OVER_BOTTOM,
    MOVE_LEFT: LV_SCR_LOAD_ANIM_MOVE_LEFT,
    MOVE_RIGHT: LV_SCR_LOAD_ANIM_MOVE_RIGHT,
    MOVE_TOP: LV_SCR_LOAD_ANIM_MOVE_TOP,
    MOVE_BOTTOM: LV_SCR_LOAD_ANIM_MOVE_BOTTOM,
    FADE_IN: LV_SCR_LOAD_ANIM_FADE_IN,
    FADE_OUT: LV_SCR_LOAD_ANIM_FADE_OUT,
    OUT_LEFT: LV_SCR_LOAD_ANIM_OUT_LEFT,
    OUT_RIGHT: LV_SCR_LOAD_ANIM_OUT_RIGHT,
    OUT_TOP: LV_SCR_LOAD_ANIM_OUT_TOP,
    OUT_BOTTOM: LV_SCR_LOAD_ANIM_OUT_BOTTOM
});

registerLvglEnum(
    LV_OBJ_FLAG_ENUM_NAME,
    {
        HIDDEN: LVGL_FLAG_CODES.HIDDEN,
        CLICKABLE: LVGL_FLAG_CODES.CLICKABLE,
        CLICK_FOCUSABLE: LVGL_FLAG_CODES.CLICK_FOCUSABLE,
        CHECKABLE: LVGL_FLAG_CODES.CHECKABLE,
        SCROLLABLE: LVGL_FLAG_CODES.SCROLLABLE,
        SCROLL_ELASTIC: LVGL_FLAG_CODES.SCROLL_ELASTIC,
        SCROLL_MOMENTUM: LVGL_FLAG_CODES.SCROLL_MOMENTUM,
        SCROLL_ONE: LVGL_FLAG_CODES.SCROLL_ONE,
        SCROLL_CHAIN_HOR: LVGL_FLAG_CODES.SCROLL_CHAIN_HOR,
        SCROLL_CHAIN_VER: LVGL_FLAG_CODES.SCROLL_CHAIN_VER,
        SCROLL_ON_FOCUS: LVGL_FLAG_CODES.SCROLL_ON_FOCUS,
        SCROLL_WITH_ARROW: LVGL_FLAG_CODES.SCROLL_WITH_ARROW,
        SNAPPABLE: LVGL_FLAG_CODES.SNAPPABLE,
        PRESS_LOCK: LVGL_FLAG_CODES.PRESS_LOCK,
        EVENT_BUBBLE: LVGL_FLAG_CODES.EVENT_BUBBLE,
        GESTURE_BUBBLE: LVGL_FLAG_CODES.GESTURE_BUBBLE,
        ADV_HITTEST: LVGL_FLAG_CODES.ADV_HITTEST,
        IGNORE_LAYOUT: LVGL_FLAG_CODES.IGNORE_LAYOUT,
        FLOATING: LVGL_FLAG_CODES.FLOATING,
        OVERFLOW_VISIBLE: LVGL_FLAG_CODES.OVERFLOW_VISIBLE
    },
    ["8.4.0"]
);

registerLvglEnum(
    LV_OBJ_FLAG_ENUM_NAME,
    {
        HIDDEN: LVGL_FLAG_CODES_90.HIDDEN,
        CLICKABLE: LVGL_FLAG_CODES_90.CLICKABLE,
        CLICK_FOCUSABLE: LVGL_FLAG_CODES_90.CLICK_FOCUSABLE,
        CHECKABLE: LVGL_FLAG_CODES_90.CHECKABLE,
        SCROLLABLE: LVGL_FLAG_CODES_90.SCROLLABLE,
        SCROLL_ELASTIC: LVGL_FLAG_CODES_90.SCROLL_ELASTIC,
        SCROLL_MOMENTUM: LVGL_FLAG_CODES_90.SCROLL_MOMENTUM,
        SCROLL_ONE: LVGL_FLAG_CODES_90.SCROLL_ONE,
        SCROLL_CHAIN_HOR: LVGL_FLAG_CODES_90.SCROLL_CHAIN_HOR,
        SCROLL_CHAIN_VER: LVGL_FLAG_CODES_90.SCROLL_CHAIN_VER,
        SCROLL_ON_FOCUS: LVGL_FLAG_CODES_90.SCROLL_ON_FOCUS,
        SCROLL_WITH_ARROW: LVGL_FLAG_CODES_90.SCROLL_WITH_ARROW,
        SNAPPABLE: LVGL_FLAG_CODES_90.SNAPPABLE,
        PRESS_LOCK: LVGL_FLAG_CODES_90.PRESS_LOCK,
        EVENT_BUBBLE: LVGL_FLAG_CODES_90.EVENT_BUBBLE,
        GESTURE_BUBBLE: LVGL_FLAG_CODES_90.GESTURE_BUBBLE,
        ADV_HITTEST: LVGL_FLAG_CODES_90.ADV_HITTEST,
        IGNORE_LAYOUT: LVGL_FLAG_CODES_90.IGNORE_LAYOUT,
        FLOATING: LVGL_FLAG_CODES_90.FLOATING,
        OVERFLOW_VISIBLE: LVGL_FLAG_CODES_90.OVERFLOW_VISIBLE
    },
    ["9.2.2", "9.3.0", "9.4.0", "9.5.0"]
);

registerLvglEnum(LV_STATE_ENUM_NAME, 
    {
        DEFAULT: LVGL_STATE_CODES_MORE.DEFAULT,
        CHECKED: LVGL_STATE_CODES.CHECKED,
        FOCUSED: LVGL_STATE_CODES.FOCUSED,
        FOCUS_KEY: LVGL_STATE_CODES.FOCUS_KEY,
        EDITED: LVGL_STATE_CODES_MORE.EDITED,
        HOVERED: LVGL_STATE_CODES.HOVERED,
        PRESSED: LVGL_STATE_CODES.PRESSED,
        SCROLLED: LVGL_STATE_CODES_MORE.SCROLLED,
        DISABLED: LVGL_STATE_CODES.DISABLED,
        USER1: LVGL_STATE_CODES_MORE.USER1,
        USER2: LVGL_STATE_CODES_MORE.USER2,
        USER3: LVGL_STATE_CODES_MORE.USER3,
        USER4: LVGL_STATE_CODES_MORE.USER4,
        ALL: LVGL_STATE_CODES_MORE.ALL,
    }, 
    ["8.4.0", "9.2.2", "9.3.0", "9.4.0"]
);

registerLvglEnum(LV_STATE_ENUM_NAME, 
    {
        DEFAULT: LVGL_STATE_CODES_MORE_V9_5_0.DEFAULT,
        CHECKED: LVGL_STATE_CODES_V9_5_0.CHECKED,
        FOCUSED: LVGL_STATE_CODES_V9_5_0.FOCUSED,
        FOCUS_KEY: LVGL_STATE_CODES_V9_5_0.FOCUS_KEY,
        EDITED: LVGL_STATE_CODES_MORE_V9_5_0.EDITED,
        HOVERED: LVGL_STATE_CODES_V9_5_0.HOVERED,
        PRESSED: LVGL_STATE_CODES_V9_5_0.PRESSED,
        SCROLLED: LVGL_STATE_CODES_MORE_V9_5_0.SCROLLED,
        DISABLED: LVGL_STATE_CODES_V9_5_0.DISABLED,
        USER1: LVGL_STATE_CODES_MORE_V9_5_0.USER1,
        USER2: LVGL_STATE_CODES_MORE_V9_5_0.USER2,
        USER3: LVGL_STATE_CODES_MORE_V9_5_0.USER3,
        USER4: LVGL_STATE_CODES_MORE_V9_5_0.USER4,
        ALL: LVGL_STATE_CODES_MORE_V9_5_0.ALL,
    }, 
    ["9.5.0"]
);

registerLvglEnum(LV_BUTTONMATRIX_CTRL_ENUM_NAME, LV_BUTTONMATRIX_CTRL);

registerLvglEnum(LV_PART_ENUM_NAME, {
    MAIN: LVGL_PARTS_8.MAIN,
    SCROLLBAR: LVGL_PARTS_8.SCROLLBAR,
    INDICATOR: LVGL_PARTS_8.INDICATOR,
    KNOB: LVGL_PARTS_8.KNOB,
    SELECTED: LVGL_PARTS_8.SELECTED,
    ITEMS: LVGL_PARTS_8.ITEMS,
    TICKS: LVGL_PARTS_8.TICKS,
    CURSOR: LVGL_PARTS_8.CURSOR,

    CUSTOM1: LVGL_PARTS_8.CUSTOM1,
    TEXTAREA_PLACEHOLDER: LVGL_PARTS_8.TEXTAREA_PLACEHOLDER,

    ANY: LVGL_PARTS_8.ANY
}, ["8.4.0"]);

registerLvglEnum(LV_PART_ENUM_NAME, {
    MAIN: LVGL_PARTS_9.MAIN,
    SCROLLBAR: LVGL_PARTS_9.SCROLLBAR,
    INDICATOR: LVGL_PARTS_9.INDICATOR,
    KNOB: LVGL_PARTS_9.KNOB,
    SELECTED: LVGL_PARTS_9.SELECTED,
    ITEMS: LVGL_PARTS_9.ITEMS,
    CURSOR: LVGL_PARTS_9.CURSOR,
    
    CUSTOM1: LVGL_PARTS_9.CUSTOM1,
    TEXTAREA_PLACEHOLDER: LVGL_PARTS_9.TEXTAREA_PLACEHOLDER,

    ANY: LVGL_PARTS_9.ANY
}, ["9.2.2", "9.3.0", "9.4.0", "9.5.0"]);

////////////////////////////////////////////////////////////////////////////////

// 给没有 displayName 的属性补中文标签
for (const name of Object.keys(zexWidgets)) {
    const widgetClass = (zexWidgets as any)[name];
    if (typeof widgetClass === "function" && widgetClass.classInfo) {
        applyZexPropertyTranslations(widgetClass);
    }
}