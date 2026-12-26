import { ValueType } from "eez-studio-types";

import type { ProjectStore } from "project-editor/store";

export interface ZexSystemVariable {
    /** 表达式里引用的名字 */
    name: string;
    /** i18n 键后缀 */
    id: string;
    /** 英文说明 */
    label: string;
    type: ValueType;
}

/* 屏内置变量：屏自己提供的量，跟工程变量无关
 * 名字统一用 Zex. 前缀，不跟工程变量撞名 */
export const ZEX_SYSTEM_VARIABLES: ZexSystemVariable[] = [
    {
        name: "Zex.page",
        id: "page",
        label: "Current page (read-only)",
        type: "integer"
    },
    {
        name: "Zex.brightness",
        id: "brightness",
        label: "Backlight (read-write)",
        type: "integer"
    },
    {
        name: "Zex.buzzer",
        id: "buzzer",
        label: "Buzzer volume (read-write)",
        type: "integer"
    },
    {
        name: "Zex.rotation",
        id: "rotation",
        label: "Screen rotation (read-only)",
        type: "integer"
    },
    {
        name: "Zex.fwVersion",
        id: "fwVersion",
        label: "Firmware version (read-only)",
        type: "integer"
    },
    {
        name: "Zex.modelId",
        id: "modelId",
        label: "Model ID (read-only)",
        type: "integer"
    },
    {
        name: "Zex.meterCurrent",
        id: "meterCurrent",
        label: "Meter current (read-only)",
        type: "integer"
    },
    {
        name: "Zex.meterVoltage",
        id: "meterVoltage",
        label: "Meter voltage (read-only)",
        type: "integer"
    },
    {
        name: "Zex.meterActivePower",
        id: "meterActivePower",
        label: "Meter active power (read-only)",
        type: "integer"
    },
    {
        name: "Zex.meterMaxPower",
        id: "meterMaxPower",
        label: "Meter max power (read-only)",
        type: "integer"
    },
    {
        name: "Zex.rtcYear",
        id: "rtcYear",
        label: "RTC year (read-write)",
        type: "integer"
    },
    {
        name: "Zex.rtcMonth",
        id: "rtcMonth",
        label: "RTC month (read-write)",
        type: "integer"
    },
    {
        name: "Zex.rtcDay",
        id: "rtcDay",
        label: "RTC day (read-write)",
        type: "integer"
    },
    {
        name: "Zex.rtcHour",
        id: "rtcHour",
        label: "RTC hour (read-write)",
        type: "integer"
    },
    {
        name: "Zex.rtcMinute",
        id: "rtcMinute",
        label: "RTC minute (read-write)",
        type: "integer"
    },
    {
        name: "Zex.rtcSecond",
        id: "rtcSecond",
        label: "RTC second (read-write)",
        type: "integer"
    }
];

export interface ZexPackageConstant {
    /** 表达式里引用的名字 */
    name: string;
    /** i18n 键后缀 */
    id: string;
    /** 英文说明 */
    label: string;
    valueType: ValueType;
    value: (projectStore: ProjectStore) => any;
}

/* 编译包信息：随 .zzb 一起编出去的工程级元信息 */
export const ZEX_PACKAGE_CONSTANTS: ZexPackageConstant[] = [
    {
        name: "Zex.projectName",
        id: "projectName",
        label: "Project name",
        valueType: "string",
        value: projectStore => projectStore.project.projectName
    },
    {
        name: "Zex.screenWidth",
        id: "screenWidth",
        label: "Screen width",
        valueType: "integer",
        value: projectStore => projectStore.project.settings.general.displayWidth
    },
    {
        name: "Zex.screenHeight",
        id: "screenHeight",
        label: "Screen height",
        valueType: "integer",
        value: projectStore => projectStore.project.settings.general.displayHeight
    },
    {
        name: "Zex.pageCount",
        id: "pageCount",
        label: "Page count",
        valueType: "integer",
        value: projectStore => projectStore.project.userPages.length
    },
    {
        name: "Zex.colorBpp",
        id: "colorBpp",
        label: "Color depth",
        valueType: "integer",
        value: projectStore =>
            parseInt(projectStore.project.settings.general.colorBpp) || 0
    },
    {
        name: "Zex.theme",
        id: "theme",
        label: "Theme",
        valueType: "string",
        value: projectStore =>
            projectStore.project.settings.general.darkTheme ? "Dark" : "Light"
    },
    {
        name: "Zex.runtimeVersion",
        id: "runtimeVersion",
        label: "Runtime version",
        valueType: "string",
        value: projectStore => projectStore.project.settings.general.zexVersion
    }
];
