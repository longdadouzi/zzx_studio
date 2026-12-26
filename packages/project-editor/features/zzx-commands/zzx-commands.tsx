import { makeObservable, observable } from "mobx";

import {
    ClassInfo,
    EnumItem,
    EezObject,
    IEezObject,
    IMessage,
    MessageType,
    PropertyType,
    getParent,
    registerClass
} from "project-editor/core/object";

import { Message } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type { ProjectEditorFeature } from "project-editor/store/features";
import { getZzxWidgetTargetLabel } from "project-editor/zzx/widget-common";
import { _ } from "eez-studio-shared/i18n";
import { isZzxScreenWidget, isZzxUserWidgetWidget } from "project-editor/zzx/zzx-family";

////////////////////////////////////////////////////////////////////////////////

/** 指令方向：output = 屏发给 MCU，input = MCU 发给屏 */
export type ZzxCommandDirection = "output" | "input";

/** 负载字段取值来源 */
export type ZzxCommandFieldSource = "const" | "widget" | "variable";

export const ZZX_COMMAND_DIRECTIONS: ZzxCommandDirection[] = [
    "output",
    "input"
];

/** 负载字段类型，与 .zzb 的 arg_desc arg_type 一一对应 */
export const ZZX_COMMAND_FIELD_TYPES = [
    "u8",
    "u16",
    "u32",
    "i8",
    "i16",
    "i32",
    "text"
];

export const ZZX_COMMAND_FIELD_SOURCES: ZzxCommandFieldSource[] = [
    "const",
    "widget",
    "variable"
];

/** 命令字上限：帧里命令字固定占 1 字节 */
export const ZZX_COMMAND_CODE_MAX = 0xff;

export function zzxCommandDirectionLabel(direction: string): string {
    switch (direction) {
        case "output":
            return _("zzx.command.direction.output", "Output (screen to MCU)");
        case "input":
            return _("zzx.command.direction.input", "Input (MCU to screen)");
    }
    return direction;
}

export function zzxCommandFieldSourceLabel(source: string): string {
    switch (source) {
        case "const":
            return _("zzx.command.field.source.const", "Fixed value");
        case "widget":
            return _("zzx.command.field.source.widget", "Widget");
        case "variable":
            return _("zzx.command.field.source.variable", "Variable");
    }
    return source;
}

/** 控件候选：指令是工程级的，控件跨页列出；打包时按组件所在页解析成页内号 */
export function getZzxProjectWidgetNames(object: IEezObject): EnumItem[] {
    let project: any;
    try {
        project = ProjectEditor.getProject(object);
    } catch (err) {
        return [];
    }

    const result: EnumItem[] = [];
    const usedIds = new Set<string>();

    for (const page of project?.userPages || []) {
        const pageName = page?.name || "";

        for (const widget of page?._zzxWidgets || []) {
            if (
                isZzxScreenWidget(widget) ||
                isZzxUserWidgetWidget(widget)
            ) {
                continue;
            }

            const id = widget?.identifier || widget?.objID;
            if (!id || usedIds.has(id)) {
                continue;
            }
            usedIds.add(id);

            const label = getZzxWidgetTargetLabel(widget);

            result.push({
                id,
                label: pageName ? `${pageName} / ${label}` : label
            });
        }
    }

    return result;
}

/** 全局变量名候选；指令是工程级的，不取页内局部变量 */
export function getZzxGlobalVariableNames(object: IEezObject): EnumItem[] {
    let project: any;
    try {
        project = ProjectEditor.getProject(object);
    } catch (err) {
        return [];
    }

    return (project?.variables?.globalVariables || [])
        .filter((variable: any) => variable?.name)
        .map((variable: any) => ({
            id: variable.name,
            label: variable.name
        }));
}

/** 方向是否匹配：老工程里的 send / recv 也认 */
export function zzxCommandDirectionMatches(
    direction: string,
    wanted: ZzxCommandDirection
): boolean {
    if (direction == wanted) {
        return true;
    }
    return wanted == "output" ? direction == "send" : direction == "recv";
}

/** 内置协议指令：命令字固定，走协议包装（LEN + 命令字 + 校验），不碰用户定义的字段 */
export interface ZzxBuiltinCommand {
    code: number;
    name: string;
    direction: ZzxCommandDirection;
}

export const ZZX_BUILTIN_COMMANDS: ZzxBuiltinCommand[] = [
    { code: 0x00, name: "ACK", direction: "input" },
    { code: 0x01, name: "NAK", direction: "input" },
    { code: 0x02, name: "PING", direction: "input" },
    { code: 0x03, name: "PONG", direction: "input" },
    { code: 0x04, name: "HELLO", direction: "input" },
    { code: 0x05, name: "HELLO_ACK", direction: "input" },
    { code: 0x06, name: "VERSION", direction: "input" },
    { code: 0x07, name: "RESET", direction: "input" },
    { code: 0x08, name: "SET_PARAM", direction: "input" },
    { code: 0x09, name: "GET_PARAM", direction: "input" },
    { code: 0x0a, name: "SCHEMA_QUERY", direction: "input" },

    { code: 0x10, name: "PAGE_SWITCH", direction: "input" },
    { code: 0x11, name: "PAGE_QUERY", direction: "input" },
    { code: 0x12, name: "PAGE_PREV", direction: "input" },
    { code: 0x14, name: "PAGE_STACK_PUSH", direction: "input" },
    { code: 0x15, name: "PAGE_STACK_POP", direction: "input" },
    { code: 0x16, name: "PAGE_CREATE", direction: "input" },

    { code: 0x20, name: "WIDGET_SET_TEXT", direction: "input" },
    { code: 0x21, name: "WIDGET_GET_TEXT", direction: "input" },
    { code: 0x22, name: "WIDGET_SET_VALUE", direction: "input" },
    { code: 0x23, name: "WIDGET_GET_VALUE", direction: "input" },
    { code: 0x24, name: "WIDGET_SET_IMAGE", direction: "input" },
    { code: 0x25, name: "WIDGET_SET_COLOR", direction: "input" },
    { code: 0x26, name: "WIDGET_SET_FLAGS", direction: "input" },
    { code: 0x27, name: "WIDGET_SET_STATUS", direction: "input" },
    { code: 0x2d, name: "USER_WIDGET_ADD", direction: "input" },
    { code: 0x2e, name: "USER_WIDGET_QUERY", direction: "input" },
    { code: 0x2f, name: "WIDGET_SET_BG_OPA", direction: "input" },
    { code: 0x30, name: "WIDGET_GET_BG_OPA", direction: "input" },
    { code: 0x31, name: "USER_WIDGET_SET_VALUE", direction: "input" },
    { code: 0x32, name: "USER_WIDGET_SET_TEXT", direction: "input" },
    { code: 0x33, name: "WIDGET_SET_BG_COLOR", direction: "input" },
    { code: 0x34, name: "WIDGET_SET_SPECTRUM_DATA", direction: "input" },
    { code: 0x35, name: "WIDGET_SET_IMG_RECOLOR", direction: "input" },
    { code: 0x36, name: "WIDGET_SET_IMG_OPA", direction: "input" },
    { code: 0x37, name: "WIDGET_SET_POINTS", direction: "input" },
    { code: 0x38, name: "WIDGET_SET_QR", direction: "input" },
    { code: 0x39, name: "WIDGET_SET_QR_MODULES", direction: "input" },
    { code: 0x3a, name: "WIDGET_SET_VALUE_ANIM", direction: "input" },
    { code: 0x3b, name: "WIDGET_SET_QR_COLOR", direction: "input" },
    { code: 0x3c, name: "WIDGET_SET_IMAGE_NAME", direction: "input" },
    { code: 0x3d, name: "WIDGET_DROPDOWN_OPEN", direction: "input" },
    { code: 0x3e, name: "WIDGET_CALENDAR_SET", direction: "input" },
    { code: 0x3f, name: "WIDGET_CALENDAR_GET", direction: "input" },

    { code: 0x40, name: "VAR_WRITE", direction: "input" },
    { code: 0x41, name: "VAR_READ", direction: "input" },
    { code: 0x42, name: "VAR_WRITE_BATCH", direction: "input" },
    { code: 0x43, name: "VAR_READ_BATCH", direction: "input" },
    { code: 0x44, name: "VAR_SUBSCRIBE", direction: "input" },
    { code: 0x45, name: "VAR_UNSUBSCRIBE", direction: "input" },
    { code: 0x46, name: "WIDGET_CLOCK_SET", direction: "input" },
    { code: 0x47, name: "WIDGET_CLOCK_GET", direction: "input" },
    { code: 0x48, name: "WIDGET_STATUSBAR_SET_SLOT", direction: "input" },
    { code: 0x49, name: "WIDGET_STEP", direction: "input" },
    { code: 0x4a, name: "WIDGET_KEYBOARD_VISIBLE", direction: "input" },

    { code: 0x60, name: "IMG_SHOW", direction: "input" },
    { code: 0x61, name: "DRAW_RECT", direction: "input" },
    { code: 0x62, name: "DRAW_LINE", direction: "input" },
    { code: 0x63, name: "DRAW_CLEAR", direction: "input" },

    { code: 0x70, name: "BACKLIGHT", direction: "input" },
    { code: 0x71, name: "BUZZER", direction: "input" },
    { code: 0x72, name: "RTC_SET", direction: "input" },
    { code: 0x73, name: "RTC_GET", direction: "input" },

    { code: 0x80, name: "EVT_TOUCH", direction: "output" },
    { code: 0x81, name: "EVT_WIDGET", direction: "output" },
    { code: 0x82, name: "EVT_VAR_CHANGED", direction: "output" },
    { code: 0x83, name: "EVT_PAGE_CHANGED", direction: "output" },
    { code: 0x84, name: "EVT_KEY", direction: "input" },
    { code: 0x85, name: "EVT_USER_DATA", direction: "output" },
    { code: 0x86, name: "EVT_ENCODER", direction: "output" },

    { code: 0x90, name: "ECHO", direction: "input" },
    { code: 0x91, name: "DUMP_PAGE", direction: "input" },
    { code: 0x92, name: "EVENT_PULL", direction: "input" },
    { code: 0x93, name: "EVENT_STATUS", direction: "input" }
];

const ZZX_BUILTIN_REF_PREFIX = "@builtin:";

export function zzxBuiltinCommandRef(code: number): string {
    return (
        ZZX_BUILTIN_REF_PREFIX +
        code.toString(16).toUpperCase().padStart(2, "0")
    );
}

export function zzxBuiltinCommandLabel(code: number): string {
    return "0x" + code.toString(16).toUpperCase().padStart(2, "0");
}

/** 这个引用指的是不是内置指令 */
export function isZzxBuiltinCommandRef(ref: string): boolean {
    return (
        typeof ref == "string" &&
        ref.startsWith(ZZX_BUILTIN_REF_PREFIX) &&
        ZZX_BUILTIN_COMMANDS.some(
            command => zzxBuiltinCommandRef(command.code) == ref
        )
    );
}

/** 指令候选：自定义指令（用户定义字段，原样收发）+ 内置指令（协议包装） */
export function getZzxCommandTargets(
    object: IEezObject,
    direction: ZzxCommandDirection
): EnumItem[] {
    let project: any;
    try {
        project = ProjectEditor.getProject(object);
    } catch (err) {
        return [];
    }

    const commands: ZzxCommand[] = project?.zzxCommands?.commands || [];

    return [
        ...commands
            .filter(
                command =>
                    command?.name &&
                    zzxCommandDirectionMatches(command.direction, direction)
            )
            .map(command => ({
                id: command.name,
                label: `${command.name} (0x${(command.code ?? 0)
                    .toString(16)
                    .toUpperCase()})`
            })),
        ...ZZX_BUILTIN_COMMANDS.filter(
            command => command.direction == direction
        ).map(command => ({
            id: zzxBuiltinCommandRef(command.code),
            label: `${_("zzx.dataCommand.builtin", "Built-in")} ${zzxBuiltinCommandLabel(
                command.code
            )} ${command.name}`
        }))
    ];
}

/** 工程里某一方向、还没被用掉的指令 */
export function pickZzxCommand(
    project: any,
    direction: ZzxCommandDirection,
    used: Set<string>
): string {
    const commands: any[] = project?.zzxCommands?.commands || [];
    const hit = commands.find(
        command =>
            command?.name &&
            !used.has(command.name) &&
            zzxCommandDirectionMatches(command.direction, direction)
    );
    return hit?.name || "";
}

////////////////////////////////////////////////////////////////////////////////

export class ZzxCommandField extends EezObject {
    name: string;
    type: string;
    bigEndian: boolean;
    source: string;
    value: string;
    variable: string;
    widget: string;

    static classInfo: ClassInfo = {
        label: (object: ZzxCommandField) => object.name || "Field",

        properties: [
            {
                name: "name",
                displayName: _("zzx.command.field.name", "Name"),
                type: PropertyType.String
            },
            {
                name: "type",
                displayName: _("zzx.command.field.type", "Type"),
                type: PropertyType.Enum,
                enumItems: () =>
                    ZZX_COMMAND_FIELD_TYPES.map(type => ({
                        id: type,
                        label: type
                    })),
                enumDisallowUndefined: true
            },
            {
                name: "bigEndian",
                displayName: _("zzx.command.field.bigEndian", "Big endian"),
                type: PropertyType.Boolean,
                checkboxStyleSwitch: true
            },
            {
                name: "source",
                displayName: _("zzx.command.field.source", "Source"),
                type: PropertyType.Enum,
                enumItems: () =>
                    ZZX_COMMAND_FIELD_SOURCES.map(source => ({
                        id: source,
                        label: zzxCommandFieldSourceLabel(source)
                    })),
                enumDisallowUndefined: true
            },
            {
                name: "value",
                displayName: _("zzx.command.field.value", "Value"),
                type: PropertyType.String,
                disabled: (field: ZzxCommandField) => field.source != "const"
            },
            {
                name: "variable",
                displayName: _("zzx.command.field.variable", "Variable"),
                type: PropertyType.Enum,
                enumItems: (field: ZzxCommandField) =>
                    getZzxGlobalVariableNames(field),
                disabled: (field: ZzxCommandField) => field.source != "variable"
            },
            {
                name: "widget",
                displayName: _("zzx.command.field.widget", "Widget"),
                type: PropertyType.Enum,
                enumItems: (field: ZzxCommandField) =>
                    getZzxProjectWidgetNames(field),
                disabled: (field: ZzxCommandField) => field.source != "widget"
            }
        ],

        defaultValue: {
            type: "u8",
            bigEndian: true,
            source: "const"
        },

        check: (field: ZzxCommandField, messages: IMessage[]) => {
            if (!field.name) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        "Field name is not set",
                        field
                    )
                );
            }

            if (field.source == "const" && field.value == undefined) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        "Field value is not set",
                        field
                    )
                );
            }

            if (field.source == "variable" && !field.variable) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        "Field variable is not set",
                        field
                    )
                );
            }

            if (field.source == "widget" && !field.widget) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        "Field widget is not set",
                        field
                    )
                );
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            name: observable,
            type: observable,
            bigEndian: observable,
            source: observable,
            value: observable,
            variable: observable,
            widget: observable
        });
    }
}

registerClass("ZzxCommandField", ZzxCommandField);

////////////////////////////////////////////////////////////////////////////////

export class ZzxCommand extends EezObject {
    name: string;
    code: number;
    direction: string;
    description: string;
    fields: ZzxCommandField[];

    static classInfo: ClassInfo = {
        label: (object: ZzxCommand) => object.name || "Command",

        properties: [
            {
                name: "name",
                displayName: _("zzx.command.name", "Name"),
                type: PropertyType.String
            },
            {
                name: "code",
                displayName: _("zzx.command.code", "Command code"),
                type: PropertyType.Number
            },
            {
                name: "direction",
                displayName: _("zzx.command.direction", "Direction"),
                type: PropertyType.Enum,
                enumItems: () =>
                    ZZX_COMMAND_DIRECTIONS.map(direction => ({
                        id: direction,
                        label: zzxCommandDirectionLabel(direction)
                    })),
                enumDisallowUndefined: true
            },
            {
                name: "description",
                displayName: _("zzx.command.description", "Description"),
                type: PropertyType.String
            },
            {
                name: "fields",
                type: PropertyType.Array,
                typeClass: ZzxCommandField,
                defaultValue: [],
                partOfNavigation: false,
                enumerable: false,
                hideInPropertyGrid: true
            }
        ],

        defaultValue: {
            direction: "output",
            fields: []
        },

        // 老工程里的 send / recv 读进来就换成 output / input
        beforeLoadHook: (object: IEezObject, jsObject: any) => {
            if (jsObject.direction == "send") {
                jsObject.direction = "output";
            } else if (jsObject.direction == "recv") {
                jsObject.direction = "input";
            }
        },

        // 添加按钮走这里：弹窗里填完再落地，取消就 reject(undefined)
        newItem: async (parent: IEezObject) => {
            const { showNewZzxCommandDialog } = require("./ZzxCommandDialog");
            return await showNewZzxCommandDialog(
                ProjectEditor.getProjectStore(parent)
            );
        },

        check: (command: ZzxCommand, messages: IMessage[]) => {
            const siblings = (getParent(command) as any) as ZzxCommand[];

            if (!command.name) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        "Command name is not set",
                        command
                    )
                );
            } else if (
                siblings.some(
                    other => other !== command && other.name == command.name
                )
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `Command name "${command.name}" is not unique`,
                        command
                    )
                );
            }

            if (
                command.code == undefined ||
                command.code < 0 ||
                command.code > ZZX_COMMAND_CODE_MAX
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `Command code must be between 0 and ${ZZX_COMMAND_CODE_MAX}`,
                        command
                    )
                );
            } else if (
                siblings.some(
                    other =>
                        other !== command &&
                        other.direction == command.direction &&
                        other.code == command.code
                )
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `Command code ${command.code} is already used by another ${command.direction} command`,
                        command
                    )
                );
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            name: observable,
            code: observable,
            direction: observable,
            description: observable,
            fields: observable
        });
    }
}

registerClass("ZzxCommand", ZzxCommand);

////////////////////////////////////////////////////////////////////////////////

export class ZzxCommands extends EezObject {
    commands: ZzxCommand[];

    static classInfo: ClassInfo = {
        label: () => "Commands",

        properties: [
            {
                name: "commands",
                type: PropertyType.Array,
                typeClass: ZzxCommand,
                hideInPropertyGrid: true
            }
        ],

        icon: "material:send"
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            commands: observable
        });
    }
}

registerClass("ZzxCommands", ZzxCommands);

////////////////////////////////////////////////////////////////////////////////

const feature: ProjectEditorFeature = {
    name: "eezstudio-project-feature-zzx-commands",
    version: "0.1.0",
    description: "User defined serial commands",
    author: "ZZX",
    authorLogo: "../eez-studio-ui/_images/eez_logo.png",
    displayName: _("zzx.commands", "Commands"),
    mandatory: true,
    key: "zzxCommands",
    type: PropertyType.Object,
    typeClass: ZzxCommands,
    icon: "material:send",
    create: () => {
        return {
            commands: []
        };
    }
};

export default feature;
