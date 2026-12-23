import {
    IEezObject,
    ZzxParts,
    PropertyType
} from "project-editor/core/object";

import {
    lvglPropertiesMap,
    PropertyValueHolder,
    ZzxPropertyInfo
} from "project-editor/zzx/style-catalog";
import { getWidgetStyleDefault } from "project-editor/zzx/widget-style-defaults";
import type { ZzxPageRuntime } from "project-editor/zzx/page-runtime";
import { lvglStates, lvglStates_V9_5_0 } from "project-editor/zzx/lvgl-constants";
import { getLvglParts } from "project-editor/zzx/lvgl-versions";
import type { Project } from "project-editor/project/project";
import { ProjectEditor } from "project-editor/project-editor-interface";

////////////////////////////////////////////////////////////////////////////////

export function getPartCode(object: IEezObject, part: string) {
    const lvglParts = getLvglParts(object);

    if (part.startsWith("custom")) {
        const partIndex = Number.parseInt(part.substring("custom".length));
        const custom1Code = lvglParts.CUSTOM1;
        return custom1Code + (partIndex - 1);
    } else {
        const partCode = (lvglParts as any)[part];
        if (partCode == undefined) {
            console.error("UNEXPECTED!");
            return 0;
        }
        return partCode;
    }
}

export function getPartBuildCode(part: string) {
    return "LV_PART_" + part;
}

export function getStateCode(project: Project, state: string) {
    let result = 0;

    const lvglStatesVar = project.settings.general.lvglVersion == "9.5.0" ? lvglStates_V9_5_0 : lvglStates;

    state.split("|").forEach(stateStr => {
        const stateCode = (lvglStatesVar as any)[stateStr];
        if (stateCode == undefined) {
            console.error("UNEXPECTED!");
            return;
        }
        result |= stateCode;
    });

    return result;
}

export function getStateBuildCode(state: string) {
    return "LV_STATE_" + state;
}

export function getSelectorCode(
    object: IEezObject,
    partStr: string,
    statesStr: string
) {
    const partCode = getPartCode(object, partStr);

    const statesCode =
        statesStr.trim() != ""
            ? statesStr
                  .split("|")
                  .reduce((previousCode: number, currentStateStr: string) => {
                      return previousCode | getStateCode(ProjectEditor.getProject(object), currentStateStr);
                  }, 0)
            : 0;

    return partCode | statesCode;
}

export function getSelectorBuildCode(partStr: string, statesStr: string) {
    const partCode = getPartBuildCode(partStr);

    const statesCode =
        statesStr.trim() != ""
            ? statesStr
                  .split("|")
                  .map(state => getStateBuildCode(state))
                  .join(" | ")
            : "0";

    return `${partCode} | ${statesCode}`;
}

export function getPropertyInfo(propertyName: string) {
    return lvglPropertiesMap.get(propertyName);
}

export function colorNumToRgb(color: number): string {
    // signed to unsigned
    color = color >>> 0;

    // color is in BGR format
    const b = (color >> 0) & 0xff;
    const g = (color >> 8) & 0xff;
    const r = (color >> 16) & 0xff;

    let result = (r << 16) | (g << 8) | (b << 0);

    // signed to unsigned
    result = result >>> 0;

    return "#" + result.toString(16).padStart(6, "0");
}

// 静态默认值表：不再向图形引擎询问属性的当前值
const LV_OPA_DEFAULTS: { [key: string]: number } = {
    LV_OPA_TRANSP: 0,
    LV_OPA_0: 0,
    LV_OPA_10: 26,
    LV_OPA_20: 51,
    LV_OPA_30: 77,
    LV_OPA_40: 102,
    LV_OPA_50: 128,
    LV_OPA_60: 153,
    LV_OPA_70: 179,
    LV_OPA_80: 204,
    LV_OPA_90: 230,
    LV_OPA_COVER: 255,
    LV_OPA_100: 255
};

export function getStylePropDefaultValue(
    project: Project,
    runtime: ZzxPageRuntime | undefined,
    lvglObj: number | undefined,
    part: ZzxParts,
    state: string,
    propertyInfo: ZzxPropertyInfo,
    widgetType?: string
) {
    // 控件自己的默认值优先（面板与画布共用同一张表）
    if (state == "DEFAULT") {
        const widgetDefault = getWidgetStyleDefault(
            widgetType,
            propertyInfo.name,
            !!project.settings.general.darkTheme,
            part
        );
        if (widgetDefault !== undefined) {
            return widgetDefault;
        }
    }

    const defaultValue = propertyInfo.lvglStyleProp.defaultValue;

    if (propertyInfo.type == PropertyType.ThemedColor) {
        if (/^0x[0-9a-fA-F]{6}$/.test(defaultValue)) {
            return "#" + defaultValue.substring(2);
        }
        return "#000000";
    }

    if (propertyInfo.type == PropertyType.Number) {
        if (LV_OPA_DEFAULTS[defaultValue] != undefined) {
            return LV_OPA_DEFAULTS[defaultValue];
        }
        const num = parseInt(defaultValue, 10);
        return isNaN(num) ? 0 : num;
    }

    if (propertyInfo.type == PropertyType.Enum) {
        const buildPrefix = propertyInfo.lvglStyleProp.buildPrefix;
        let value = defaultValue;
        if (buildPrefix && value.indexOf(buildPrefix) == 0) {
            value = value.substring(buildPrefix.length);
        }
        const enumItems = propertyInfo.enumItems;
        let items: any[] = [];
        if (Array.isArray(enumItems)) {
            items = enumItems;
        } else if (typeof enumItems == "function") {
            // 项目字体这类动态选项：先算出选项表，才能比对默认值
            items =
                enumItems(
                    new PropertyValueHolder(
                        project._store,
                        propertyInfo.name,
                        value
                    )
                ) || [];
        }
        for (const enumItem of items) {
            if (enumItem.id == value) {
                return value;
            }
        }
        return undefined;
    }

    if (propertyInfo.type == PropertyType.Boolean) {
        return defaultValue == "1" || defaultValue == "true";
    }

    if (propertyInfo.type == PropertyType.ObjectReference) {
        // 位图这类资源属性先留空，等用户在下拉里选
        return "";
    }

    return undefined;
}
