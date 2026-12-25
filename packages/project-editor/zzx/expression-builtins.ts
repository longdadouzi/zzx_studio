import { ValueType } from "eez-studio-types";

import type { ProjectStore } from "project-editor/store";

export interface ZzxSystemVariable {
    /** 表达式里引用的名字 */
    name: string;
    /** i18n 键后缀 */
    id: string;
    /** 英文说明 */
    label: string;
    type: ValueType;
}

/* 屏内置变量：屏自己提供的量，跟工程变量无关
 * 名字统一用 Zzx. 前缀，不跟工程变量撞名 */
export const ZZX_SYSTEM_VARIABLES: ZzxSystemVariable[] = [
    {
        name: "Zzx.page",
        id: "page",
        label: "Current page (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.brightness",
        id: "brightness",
        label: "Backlight (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.buzzer",
        id: "buzzer",
        label: "Buzzer volume (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.rotation",
        id: "rotation",
        label: "Screen rotation (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.fwVersion",
        id: "fwVersion",
        label: "Firmware version (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.modelId",
        id: "modelId",
        label: "Model ID (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.meterCurrent",
        id: "meterCurrent",
        label: "Meter current (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.meterVoltage",
        id: "meterVoltage",
        label: "Meter voltage (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.meterActivePower",
        id: "meterActivePower",
        label: "Meter active power (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.meterMaxPower",
        id: "meterMaxPower",
        label: "Meter max power (read-only)",
        type: "integer"
    },
    {
        name: "Zzx.rtcYear",
        id: "rtcYear",
        label: "RTC year (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.rtcMonth",
        id: "rtcMonth",
        label: "RTC month (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.rtcDay",
        id: "rtcDay",
        label: "RTC day (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.rtcHour",
        id: "rtcHour",
        label: "RTC hour (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.rtcMinute",
        id: "rtcMinute",
        label: "RTC minute (read-write)",
        type: "integer"
    },
    {
        name: "Zzx.rtcSecond",
        id: "rtcSecond",
        label: "RTC second (read-write)",
        type: "integer"
    }
];

export interface ZzxPackageConstant {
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
export const ZZX_PACKAGE_CONSTANTS: ZzxPackageConstant[] = [
    {
        name: "Zzx.projectName",
        id: "projectName",
        label: "Project name",
        valueType: "string",
        value: projectStore => projectStore.project.projectName
    },
    {
        name: "Zzx.screenWidth",
        id: "screenWidth",
        label: "Screen width",
        valueType: "integer",
        value: projectStore => projectStore.project.settings.general.displayWidth
    },
    {
        name: "Zzx.screenHeight",
        id: "screenHeight",
        label: "Screen height",
        valueType: "integer",
        value: projectStore => projectStore.project.settings.general.displayHeight
    },
    {
        name: "Zzx.pageCount",
        id: "pageCount",
        label: "Page count",
        valueType: "integer",
        value: projectStore => projectStore.project.userPages.length
    },
    {
        name: "Zzx.colorBpp",
        id: "colorBpp",
        label: "Color depth",
        valueType: "integer",
        value: projectStore =>
            parseInt(projectStore.project.settings.general.colorBpp) || 0
    },
    {
        name: "Zzx.theme",
        id: "theme",
        label: "Theme",
        valueType: "string",
        value: projectStore =>
            projectStore.project.settings.general.darkTheme ? "Dark" : "Light"
    },
    {
        name: "Zzx.runtimeVersion",
        id: "runtimeVersion",
        label: "Runtime version",
        valueType: "string",
        value: projectStore => projectStore.project.settings.general.zzxVersion
    }
];
