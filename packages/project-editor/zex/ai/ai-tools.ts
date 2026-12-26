import {
    getClassByName,
    getClassInfo,
    getAllClasses,
    eezClassToClassNameMap,
    getDefaultValue,
    getClassInfoLvglParts,
    PropertyType
} from "project-editor/core/object";
import { createObject } from "project-editor/store/serialization";
import { findPropertyByNameInObject } from "project-editor/store/helper";
import type { ProjectStore } from "project-editor/store";
import { getComponentName } from "project-editor/flow/components/components-registry";
import type { Flow } from "project-editor/flow/flow";
import { ConnectionLine } from "project-editor/flow/connection-line/connection-line";
import { Component } from "project-editor/flow/component";
import {
    ZexCommand,
    ZexCommandField
} from "project-editor/features/zex-commands/zex-commands";
import { actionDefinitions } from "project-editor/zex/actions";
import { ZexStylesDefinition } from "project-editor/zex/style-definition";
import {
    lvglPropertiesMap,
    isZexStylePropertyVisible
} from "project-editor/zex/style-catalog";

import type { AiToolDef } from "./ai-client";

////////////////////////////////////////////////////////////////////////////////
// AI 助手的工程工具集。
// 每个工具把模型的意图翻译成对 EEZ 模型的真实写入，全部走 undoManager。
////////////////////////////////////////////////////////////////////////////////

/** 工具执行时拿到的上下文 */
export interface AiToolContext {
    projectStore: ProjectStore;
    /** 当前正在编辑的页面（Flow） */
    flow: Flow;
    /** 会话状态：切页后记住当前页，后续工具都作用在它上面 */
    session?: AiToolSession;
}

/** 一次会话里的可变状态 */
export interface AiToolSession {
    /** 切页工具指定的页面，优先于画布当前打开的页 */
    flow?: Flow;
}

/** 工具返回值 */
export interface AiToolResult {
    result: string;
    isError?: boolean;
}

////////////////////////////////////////////////////////////////////////////////

/** 把 "Arc" / "arc" / "ZexArcWidget" 统一成类名 "ZexArcWidget" */
export function normalizeZexWidgetClassName(name: string): string {
    const trimmed = (name || "").trim();
    if (!trimmed) return "";

    if (trimmed.startsWith("Zex") && trimmed.endsWith("Widget")) {
        return trimmed;
    }

    // "Arc" -> "ZexArcWidget"
    return "Zex" + trimmed.charAt(0).toUpperCase() + trimmed.slice(1) + "Widget";
}

/** 把 "ZexArcWidget" 变成给模型看的 "Arc" */
export function toDisplayWidgetName(className: string): string {    if (!className) return "";

    // ZexActionComponent -> ZEX 动作
    if (className == "ZexActionComponent") {
        return "ZEX 动作";
    }

    // 其它 *ActionComponent -> 前面的名字
    if (className.endsWith("ActionComponent")) {
        return className.substring(
            0,
            className.length - "ActionComponent".length
        );
    }

    let name = className;

    // ZexArcWidget -> Arc
    if (name.startsWith("Zex") && name.endsWith("Widget")) {
        name = name.substring("Zex".length, name.length - "Widget".length);
    } else {
        name = getComponentName(className);
    }

    return name;
}

////////////////////////////////////////////////////////////////////////////////
// 控件族：V1 工程用 Zex*，V3 工程用 ZexV3*，两套不能混
////////////////////////////////////////////////////////////////////////////////

/** 当前工程是 V3（LVGL 后端）还是 V1（SGL 后端） */
export function isV3Project(projectStore: ProjectStore): boolean {
    return !!projectStore.projectTypeTraits?.isZEXV3;
}

/** 控件类名属于哪一族 */
function isV3WidgetClassName(className: string): boolean {
    return !!className && className.startsWith("ZexV3");
}

/** 换成另一族的同名控件（ZexArcWidget ↔ ZexV3ArcWidget） */
function switchWidgetClassFamily(className: string, wantV3: boolean): string {
    const rest = isV3WidgetClassName(className)
        ? className.substring("ZexV3".length)
        : className.substring("Zex".length);
    return (wantV3 ? "ZexV3" : "Zex") + rest;
}

export type WidgetClassResolution =
    | { ok: true; className: string; switched: boolean }
    | { ok: false; error: string };

/** 按工程类型解析控件类名：V1 工程不收 V3 控件，反之亦然 */
function resolveWidgetClassName(
    context: AiToolContext,
    typeName: string
): WidgetClassResolution {
    const className = normalizeZexWidgetClassName(typeName);
    const wantV3 = isV3Project(context.projectStore);

    if (isV3WidgetClassName(className) == wantV3) {
        return { ok: true, className, switched: false };
    }

    // 名字是另一族的：换成本工程这一族的同名控件
    const switched = switchWidgetClassFamily(className, wantV3);
    if (getClassByName(context.projectStore, switched)) {
        return { ok: true, className: switched, switched: true };
    }

    return {
        ok: false,
        error:
            `「${typeName}」是${isV3WidgetClassName(className) ? "V3" : "V1"} 控件，` +
            `当前工程是 ${wantV3 ? "ZEX-V3" : "ZEX"}，用不了它。` +
            "当前工程支持的控件类型用 list_widget_types 查。"
    };
}

/** 页面根控件（ZexScreenWidget / ZexV3ScreenWidget） */
function isScreenWidget(typeName: string): boolean {
    return !!typeName && typeName.endsWith("ScreenWidget");
}

/** 标题 Label（ZexLabelWidget / ZexV3LabelWidget） */
function isLabelWidget(typeName: string): boolean {
    return !!typeName && typeName.endsWith("LabelWidget");
}

/** 找出当前页面里所有 ZEX 控件（含嵌套，不含页面根控件） */
export function collectZexWidgets(flow: Flow): any[] {
    const result: any[] = [];

    const walk = (widget: any) => {
        if (!widget) return;
        result.push(widget);
        const children = widget.children || [];
        for (const child of children) {
            walk(child);
        }
    };

    // 页面的根控件（ZexScreenWidget）不是画布上的控件，
    // 只收集它 children 里真正摆上去的那些
    const components = (flow as any).components || [];
    for (const component of components) {
        if (!component) continue;
        if (Array.isArray(component.children)) {
            for (const child of component.children) {
                walk(child);
            }
        }
    }

    return result;
}

/** 按显示名或 identifier 或 objID 找控件 */
function findWidget(
    context: AiToolContext,
    ref: string
): any | undefined {
    if (!ref) return undefined;

    const widgets = collectZexWidgets(context.flow);

    // 直接命中 objID
    const byId = widgets.find(w => w.objID == ref);
    if (byId) return byId;

    // identifier 精确匹配
    const byIdentifier = widgets.find(w => w.identifier == ref);
    if (byIdentifier) return byIdentifier;

    // 显示名匹配（忽略大小写）
    const lower = ref.toLowerCase();
    const byDisplay = widgets.find(
        w =>
            toDisplayWidgetName(w.type).toLowerCase() == lower ||
            (w.identifier && w.identifier.toLowerCase() == lower)
    );
    if (byDisplay) return byDisplay;

    // 显示名匹配 + 序号后缀，比如 "Arc 2"
    const match = widgets.find(w => {
        const display = toDisplayWidgetName(w.type);
        return (
            display.toLowerCase() == lower ||
            display.toLowerCase().startsWith(lower + " ")
        );
    });
    if (match) return match;

    return undefined;
}

/** 列出页面上所有 ZEX 控件（给模型看布局用） */
function readLayout(context: AiToolContext): AiToolResult {
    const widgets = collectZexWidgets(context.flow);

    const header =
        `屏幕尺寸 ${getScreenSize(context)}，坐标单位是像素，原点在左上角。`;

    if (widgets.length == 0) {
        return {
            result:
                `当前页面还没有控件。\n${header}\n` +
                `可用的控件类型：${getAvailableWidgetTypes(
                    context.projectStore
                ).join("、")}`
        };
    }

    // 父控件表：Button 的标题 Label 要标出它挂在谁下面
    const parentOf = new Map<string, any>();
    for (const p of widgets) {
        for (const child of p.children || []) {
            if (child && child.objID) {
                parentOf.set(child.objID, p);
            }
        }
    }

    const lines = widgets.map(w => {
        const parts: string[] = [];
        parts.push(`type=${toDisplayWidgetName(w.type)}`);
        if (w.identifier) parts.push(`name=${w.identifier}`);

        const parent = parentOf.get(w.objID);
        if (parent && parent.identifier) {
            parts.push(`parent=${parent.identifier}`);
        }

        parts.push(`id=${w.objID}`);
        parts.push(`x=${w.left ?? 0}`);
        parts.push(`y=${w.top ?? 0}`);
        parts.push(`w=${w.width ?? 0}`);
        parts.push(`h=${w.height ?? 0}`);

        // 几个常用的文字类属性，让模型知道控件上写的是什么
        for (const prop of ["text", "value", "previewValue"]) {
            if (w[prop] != undefined && w[prop] != "") {
                parts.push(`${prop}=${w[prop]}`);
            }
        }

        // Button 这类控件自己没有文字，文字在子 Label 上
        if (w.text == undefined) {
            const caption = readTextFromChildLabel(w);
            if (caption) {
                parts.push(`text=${caption}`);
            }
        }

        return parts.join(" ");
    });

    return {
        result:
            `当前页面有 ${widgets.length} 个控件：\n` +
            lines.join("\n") +
            `\n\n${header}` +
            `\n可用的控件类型：${getAvailableWidgetTypes(
                context.projectStore
            ).join("、")}`
    };
}

/** 屏幕尺寸，AI 布局时要用 */
function getScreenSize(context: AiToolContext): string {
    const root = (context.flow as any).components?.find(
        (c: any) => c && isScreenWidget(c.type)
    );
    const width = root?.width ?? (context.flow as any).width;
    const height = root?.height ?? (context.flow as any).height;
    return `${width ?? "?"} x ${height ?? "?"}`;
}

// 写操作之后附上页面现状
// 模型不用再调一次 read_layout 来确认
function withLayoutSummary(
    context: AiToolContext,
    message: string
): string {
    const widgets = collectZexWidgets(context.flow);

    if (widgets.length == 0) {
        return message;
    }

    const lines = widgets.map(w => {
        const parts: string[] = [];
        parts.push(toDisplayWidgetName(w.type));
        if (w.identifier) parts.push(`(${w.identifier})`);
        parts.push(`@${w.left ?? 0},${w.top ?? 0}`);
        parts.push(`${w.width ?? 0}x${w.height ?? 0}`);

        // 文字（Button 这种在自己子 Label 上的也带上）
        const caption =
            w.text != undefined && w.text != ""
                ? w.text
                : readTextFromChildLabel(w);
        if (caption) {
            parts.push(`"${caption}"`);
        }

        parts.push(`id=${w.objID}`);
        return parts.join(" ");
    });

    return (
        message +
        `\n当前页面有 ${widgets.length} 个控件：` +
        lines.join(" | ")
    );
}

// 列出可用的 ZEX 控件类型（简短名）
// 从注册的类里动态取，加了新控件自动跟上
// EEZ 自带控件和 LVGL 那一套都不算，只留 ZEX 自己的
export function getAvailableWidgetTypes(projectStore?: ProjectStore): string[] {
    const isV3 = projectStore ? isV3Project(projectStore) : false;
    const types: string[] = [];

    for (const eezClass of getAllClasses()) {
        const className = eezClassToClassNameMap.get(eezClass) || "";

        // 只要 ZEX 的控件
        if (!className.startsWith("Zex") || !className.endsWith("Widget")) {
            continue;
        }

        // V1 和 V3 是两套控件，按工程类型分开
        if (className.startsWith("ZexV3") != isV3) {
            continue;
        }

        const classInfo = eezClass.classInfo;
        if (!classInfo.enabledInComponentPalette) continue;

        // 页面根控件不放到画布上
        const display = toDisplayWidgetName(className);
        if (!display || display == "Screen" || display == "V3Screen") continue;

        types.push(display);
    }

    return types.sort();
}

/** 放一个控件 */
function addWidget(context: AiToolContext, input: any): AiToolResult {
    const typeName = input.type || input.widgetType;
    if (!typeName) {
        return { result: "缺少 type 参数", isError: true };
    }

    // 控件族按工程类型来：V1 工程不收 V3 控件，反之亦然
    const resolution = resolveWidgetClassName(context, typeName);
    if (!resolution.ok) {
        return { result: resolution.error, isError: true };
    }

    const className = resolution.className;
    const eezClass = getClassByName(context.projectStore, className);

    if (!eezClass) {
        return {
            result: `没有名为 ${className} 的控件（用户说的 "${typeName}"）。`,
            isError: true
        };
    }

    // 父控件：不给就挂到页面根上（ZexScreenWidget / ZexV3ScreenWidget）
    const rootWidget = (context.flow as any).components?.find(
        (c: any) => c && isScreenWidget(c.type)
    );

    if (!rootWidget) {
        return { result: "当前页面找不到根控件", isError: true };
    }

    let parent = rootWidget;
    if (input.parent) {
        const found = findWidget(context, input.parent);
        if (!found) {
            return {
                result: `找不到父控件 "${input.parent}"`,
                isError: true
            };
        }
        parent = found;
    }

    // 用控件的默认值起手，和从面板拖出来的一致
    // （Button 默认带一个子 Label 当标题）
    const classInfo = eezClass.classInfo;

    const jsObject: any = Object.assign(
        {},
        getDefaultValue(context.projectStore, classInfo),
        {
            type: className,
            left: Math.round(input.x ?? 0),
            top: Math.round(input.y ?? 0),
            width: Math.round(input.width ?? 100),
            height: Math.round(input.height ?? 40)
        }
    );

    if (input.name) {
        jsObject.identifier = input.name;
    }

    // 其他属性按需带上
    for (const key of Object.keys(input)) {
        if (
            [
                "type",
                "widgetType",
                "x",
                "y",
                "width",
                "height",
                "name",
                "parent",
                "properties"
            ].indexOf(key) >= 0
        ) {
            continue;
        }
        jsObject[key] = input[key];
    }

    // properties 里的是控件自己的专有属性，只收这个控件真有的
    const rejected: string[] = [];
    const textNotes: string[] = [];

    if (input.properties && typeof input.properties == "object") {
        for (const key of Object.keys(input.properties)) {
            const propertyInfo = classInfo.properties.find(
                (p: any) => p.name == key
            );

            if (!propertyInfo) {
                // 文字写到子 Label 上（Button 这种）
                if (
                    key == "text" &&
                    applyTextToChildLabel(jsObject, input.properties[key])
                ) {
                    textNotes.push("文字写到子 Label 上");
                    continue;
                }
                rejected.push(key);
                continue;
            }

            const value = input.properties[key];

            if (
                propertyInfo.type !== undefined &&
                !isValueTypeOk(propertyInfo.type, value)
            ) {
                rejected.push(`${key}(类型不对)`);
                continue;
            }

            jsObject[key] = value;
        }
    }

    const widget = createObject<any>(
        context.projectStore,
        jsObject,
        eezClass
    );

    // children 可能还没初始化，先补一个空数组
    if (!parent.children) {
        context.projectStore.updateObject(parent, { children: [] });
    }

    const added = context.projectStore.addObject(parent.children, widget);

    const display = toDisplayWidgetName(className);

    let result =
        `已添加 ${display}` +
        (input.name ? `（名称 ${input.name}）` : "") +
        ` 到 (${jsObject.left}, ${jsObject.top})，` +
        `尺寸 ${jsObject.width}x${jsObject.height}，` +
        `id=${added.objID}`;

    if (textNotes.length > 0) {
        result += `\n${textNotes.join("；")}。`;
    }

    if (resolution.switched) {
        result +=
            `\n「${typeName}」是另一套控件，按当前工程类型换成了 ${display}。`;
    }

    if (rejected.length > 0) {
        result +=
            `\n注意：${rejected.join("、")} 不是 ${display} 的属性，已忽略。` +
            `可用属性：${getClassPropertyNames(classInfo).join("、")}`;

        const hint = getRejectedHint(classInfo, rejected);
        if (hint) {
            result += `\n提示：${hint}。`;
        }
    }

    return { result: withLayoutSummary(context, result) };
}

/** 列出类可用的属性名，给模型参考 */
function getClassPropertyNames(classInfo: any): string[] {
    const names: string[] = [];
    for (const propertyInfo of classInfo.properties || []) {
        if (propertyInfo.computed === true) continue;
        if (propertyInfo.hideInPropertyGrid === true) continue;
        names.push(propertyInfo.name);
    }
    return names;
}

/** 属性值的可读写法，给模型看 */
function formatPropValue(value: any): string {
    if (value === null || value === undefined) return "空";
    if (typeof value == "string") return value;
    if (typeof value == "number" || typeof value == "boolean") return String(value);
    if (Array.isArray(value)) return `数组 ${value.length} 项`;
    if (typeof value == "object") return "对象";
    return String(value);
}

// 属性类型对不上就别写
// 字符串属性写数组这种，写进去是垃圾数据
function isValueTypeOk(propertyType: number, value: any): boolean {
    const isObj = value !== null && typeof value == "object";

    switch (propertyType) {
        case PropertyType.String:
        case PropertyType.MultilineText:
            // 数字和布尔当字符串存，EEZ 那边也认
            return !isObj;
        case PropertyType.Number:
            return (
                typeof value == "number" ||
                (typeof value == "string" &&
                    value.trim() != "" &&
                    !isNaN(Number(value)))
            );
        case PropertyType.Boolean:
            return typeof value == "boolean";
        case PropertyType.Array:
        case PropertyType.StringArray:
        case PropertyType.NumberArrayAsString:
            return Array.isArray(value);
        default:
            return true;
    }
}

// 文字在哪：控件自己没有 text 属性时，文字在它的子 Label 上
// Button 就是这样，它本身没有文字，文字挂在子 Label
function getTextHint(classInfo: any): string | undefined {
    const names = getClassPropertyNames(classInfo);
    if (names.indexOf("text") >= 0) return undefined;

    // 默认就带子 Label 的（Button），文字写到子 Label 上
    const defaultChildren = classInfo.defaultValue?.children;
    if (
        Array.isArray(defaultChildren) &&
        defaultChildren.some((c: any) => c && isLabelWidget(c.type))
    ) {
        return "这个控件自己没有文字属性，文字要写在它的子 Label 上";
    }

    return "这个控件没有文字属性";
}

/** 属性被拒时补一句"文字在子 Label 上"之类的提示 */
function getRejectedHint(
    classInfo: any,
    rejected: string[]
): string | undefined {
    if (rejected.indexOf("text") < 0) return undefined;
    return getTextHint(classInfo);
}

/** 找出控件里的子 Label（Button 的标题就是它） */
function findChildLabel(widget: any): any | undefined {
    const children = widget?.children;
    if (!Array.isArray(children)) return undefined;
    return children.find((c: any) => c && isLabelWidget(c.type));
}

/** 控件自己没有文字属性时，文字写到它的子 Label 上 */
function applyTextToChildLabel(target: any, text: string): boolean {
    const label = findChildLabel(target);
    if (!label) return false;
    label.text = text;
    return true;
}

/** 从子 Label 上把文字读出来 */
function readTextFromChildLabel(widget: any): string | undefined {
    const label = findChildLabel(widget);
    if (!label || !label.text) return undefined;
    return label.text;
}

/** 改控件的属性 */
function setWidgetProps(
    context: AiToolContext,
    input: any
): AiToolResult {
    const ref = input.widget || input.name || input.id;
    const widget = findWidget(context, ref);

    if (!widget) {
        return {
            result: `找不到控件 "${ref}"。先用 read_layout 看看页面上有什么。`,
            isError: true
        };
    }

    const props = input.properties || input.values || {};
    const keys = Object.keys(props);

    if (keys.length == 0) {
        return { result: "没有要改的属性", isError: true };
    }

    const values: any = {};

    // 几何属性名对齐
    const geometryMap: any = {
        x: "left",
        y: "top",
        w: "width",
        h: "height"
    };

    // 只改这个控件真有的属性，改不上的回报给模型让它纠正
    const applied: string[] = [];
    const rejected: string[] = [];
    const childUpdates: any[] = [];

    for (const key of keys) {
        const propertyName = geometryMap[key] || key;

        const propertyInfo = findPropertyByNameInObject(widget, propertyName);
        if (!propertyInfo) {
            // 控件自己没有文字属性时，文字写到它的子 Label 上
            if (
                key == "text" &&
                applyTextToChildLabel(widget, props[key])
            ) {
                childUpdates.push({
                    text: props[key],
                    label: findChildLabel(widget)
                });
                continue;
            }
            rejected.push(key);
            continue;
        }

        const value = props[key];

        // 类型不对的别写进去，写了就是垃圾数据
        if (
            propertyInfo.type !== undefined &&
            !isValueTypeOk(propertyInfo.type, value)
        ) {
            rejected.push(`${key}(类型不对)`);
            continue;
        }

        values[propertyName] = value;
        applied.push(`${propertyName}=${formatPropValue(value)}`);
    }

    if (applied.length > 0) {
        context.projectStore.updateObject(widget, values);
    }

    for (const update of childUpdates) {
        context.projectStore.updateObject(update.label, {
            text: update.text
        });
    }

    let result =
        (applied.length > 0 || childUpdates.length > 0
            ? "已修改 "
            : "没有改动 ") +
        toDisplayWidgetName(widget.type) +
        (widget.identifier ? `（${widget.identifier}）` : "") +
        (applied.length > 0 ? `：${applied.join(", ")}` : "");

    if (childUpdates.length > 0) {
        result +=
            `：文字=${childUpdates
                .map(u => formatPropValue(u.text))
                .join(", ")}（写在子 Label 上）`;
    }

    if (rejected.length > 0) {
        result +=
            `\n注意：${rejected.join("、")} 不是这个控件的属性，没有改动。` +
            `可用属性：${getWidgetPropertyNames(widget).join("、")}`;

        const hint = getRejectedHint(getClassInfo(widget), rejected);
        if (hint) {
            result += `\n提示：${hint}。`;
        }
    }

    return { result: withLayoutSummary(context, result) };
}

/** 列出控件可用的属性名，给模型参考 */
function getWidgetPropertyNames(widget: any): string[] {
    return getClassPropertyNames(getClassInfo(widget));
}

/** 删一个控件 */
function deleteWidget(context: AiToolContext, input: any): AiToolResult {
    const ref = input.widget || input.name || input.id;
    const widget = findWidget(context, ref);

    if (!widget) {
        return { result: `找不到控件 "${ref}"`, isError: true };
    }

    const display = toDisplayWidgetName(widget.type);
    const id = widget.identifier;

    context.projectStore.deleteObject(widget);

    return {
        result: `已删除 ${display}` + (id ? `（${id}）` : "")
    };
}

/** 列出页面上的动作组件 */
function listActions(context: AiToolContext): AiToolResult {
    const components = (context.flow as any).components || [];
    // 动作组件是 ActionComponent，页面根控件（ZexScreenWidget）不算
    const actions = components.filter(
        (c: any) => c instanceof Component && !isScreenWidget(c.type)
    );

    if (actions.length == 0) {
        return { result: "当前页面还没有动作组件。" };
    }

    const lines = actions.map((a: any) => {
        const parts: string[] = [];
        parts.push(`type=${toDisplayWidgetName(a.type)}`);
        parts.push(`id=${a.objID}`);
        parts.push(`x=${a.left ?? 0}`);
        parts.push(`y=${a.top ?? 0}`);
        return parts.join(" ");
    });

    return {
        result:
            `当前页面有 ${actions.length} 个动作组件：\n` +
            lines.join("\n") +
            "\n\n每个动作组件的输入口默认叫 @seqin，输出口叫 @seqout。" +
            "控件的事件输出口叫 @widget。"
    };
}

/** 列出某个控件类型有哪些属性，让模型放控件前先查 */
function describeWidgetType(
    context: AiToolContext,
    input: any
): AiToolResult {
    const typeName = input.type || input.widgetType;

    if (!typeName) {
        return { result: "缺少 type 参数", isError: true };
    }

    const resolution = resolveWidgetClassName(context, typeName);
    if (!resolution.ok) {
        return { result: resolution.error, isError: true };
    }

    const className = resolution.className;
    const eezClass = getClassByName(context.projectStore, className);

    if (!eezClass) {
        return {
            result: `没有名为 ${className} 的控件（用户说的 "${typeName}"）`,
            isError: true
        };
    }

    const display = toDisplayWidgetName(className);
    const names = getClassPropertyNames(eezClass.classInfo);

    // 常见的属性单独说明一下，省得模型猜
    const hints: string[] = [];
    if (names.indexOf("text") >= 0) hints.push("text=控件上显示的文字");
    if (names.indexOf("rangeMin") >= 0) hints.push("rangeMin/rangeMax=数值范围");
    if (names.indexOf("value") >= 0) hints.push("value=当前值");
    if (names.indexOf("min") >= 0) hints.push("min/max=范围");
    if (names.indexOf("states") >= 0) {
        hints.push("states=状态名列表，用 | 分隔，比如 checked|focused");
    }

    const textHint = getTextHint(eezClass.classInfo);
    if (textHint) {
        hints.push(textHint);
    }

    return {
        result:
            `${display} 的属性：${names.join("、")}` +
            (hints.length > 0 ? `\n提示：${hints.join("；")}` : "") +
            `\n属性类型：${describePropertyTypes(eezClass.classInfo)}` +
            (resolution.switched
                ? `\n「${typeName}」是另一套控件，按当前工程类型看的是 ${display}。`
                : "")
    };
}

/** 属性类型名，模型写错类型时会直接报错 */
const PROPERTY_TYPE_NAMES = [
    "数组",
    "对象",
    "布尔",
    "数值",
    "枚举",
    "字符串",
    "多行文本",
    "图片",
    "颜色",
    "主题色",
    "相对目录",
    "相对文件",
    "对象引用",
    "JSON",
    "JavaScript",
    "CSS",
    "Python",
    "C++",
    "GUID",
    "数值数组",
    "字符串数组",
    "配置引用",
    "任意"
];

/** 把每个属性的类型和可选值列出来 */
function describePropertyTypes(classInfo: any): string {
    const parts: string[] = [];

    for (const propertyInfo of classInfo.properties || []) {
        if (propertyInfo.computed === true) continue;
        if (propertyInfo.hideInPropertyGrid === true) continue;

        const typeName =
            PROPERTY_TYPE_NAMES[propertyInfo.type] ||
            `类型${propertyInfo.type}`;
        let text = `${propertyInfo.name}=${typeName}`;

        const enumItems = propertyInfo.enumItems;
        if (Array.isArray(enumItems) && enumItems.length > 0) {
            const values = enumItems
                .map((item: any) => item.name || item.id)
                .filter((name: any) => name !== undefined && name !== null);
            if (values.length > 0) {
                text += `（可选：${values.join("/")}）`;
            }
        }

        parts.push(text);
    }

    return parts.join("、");
}

/** 造一个动作组件 */
function addAction(context: AiToolContext, input: any): AiToolResult {
    const typeName = input.type || "ZexActionComponent";
    const className = typeName.endsWith("ActionComponent")
        ? typeName
        : "ZexActionComponent";

    const eezClass = getClassByName(context.projectStore, className);

    if (!eezClass) {
        return {
            result: `没有名为 ${className} 的动作组件`,
            isError: true
        };
    }

    const jsObject: any = {
        type: className,
        left: Math.round(input.x ?? 0),
        top: Math.round(input.y ?? 0)
    };

    // 动作清单：动作名要对，否则模型里存不下来
    let actionNote = "";
    let acceptedCount = 0;

    if (Array.isArray(input.actions) && input.actions.length > 0) {
        const validActions = new Set(
            actionDefinitions.map((a: any) => a.name)
        );

        const accepted: any[] = [];
        const rejected: string[] = [];

        for (const action of input.actions) {
            const name = action?.action;
            if (name && validActions.has(name)) {
                accepted.push(action);
            } else {
                rejected.push(name || "(没写 action 名)");
            }
        }

        acceptedCount = accepted.length;

        // 一个都不合法就别建组件了，留个空壳在画布上没意义
        if (accepted.length == 0) {
            return {
                result:
                    `动作 ${rejected.join("、")} 都不存在，没有添加动作组件。` +
                    `可用动作名：${getAvailableActionNames().join("、")}`,
                isError: true
            };
        }

        jsObject.actions = accepted;

        if (rejected.length > 0) {
            actionNote =
                `\n注意：动作 ${rejected.join("、")} 不存在，已跳过。` +
                `可用动作名：${getAvailableActionNames().join("、")}`;
        }
    }

    const component = createObject<any>(
        context.projectStore,
        jsObject,
        eezClass
    );

    const added = context.projectStore.addObject(
        (context.flow as any).components,
        component
    );

    return {
        result:
            `已添加动作组件 ${className}，id=${added.objID}` +
            (acceptedCount > 0 ? `，存进去 ${acceptedCount} 条动作` : "") +
            actionNote
    };
}

/** 列出可用的 ZEX 动作名 */
function getAvailableActionNames(): string[] {
    return actionDefinitions.map((a: any) => a.name).sort();
}

/** 列出可用的动作类型和它们的参数 */
function listActionTypes(context: AiToolContext): AiToolResult {
    if (actionDefinitions.length == 0) {
        return { result: "没有可用的动作类型。" };
    }

    const lines = actionDefinitions.map((a: any) => {
        const props = (a.properties || [])
            .map((p: any) => p.name)
            .join(", ");
        return `${a.name}${props ? `（参数：${props}）` : ""}`;
    });

    return {
        result:
            `ZEX 动作组件支持 ${actionDefinitions.length} 种动作：\n` +
            lines.join("\n")
    };
}

/** 在两个组件之间连线 */
function connectAction(context: AiToolContext, input: any): AiToolResult {
    const sourceId = input.from || input.source;
    const targetId = input.to || input.target;

    if (!sourceId || !targetId) {
        return { result: "缺少 from / to", isError: true };
    }

    const components = (context.flow as any).components || [];

    // 源和目标都可能在动作组件里，也可能在控件树里
    // （控件的事件输出端口 @widget 连到动作组件是最常见的接法）
    const findComponent = (id: string) => {
        const inComponents = components.find((c: any) => c.objID == id);
        if (inComponents) return inComponents;

        const inWidgets = collectZexWidgets(context.flow).find(
            (w: any) => w.objID == id
        );
        if (inWidgets) return inWidgets;

        // 也允许用控件名或动作组件的 id 前缀定位
        const byName = collectZexWidgets(context.flow).find(
            (w: any) => w.identifier == id
        );
        if (byName) return byName;

        return components.find((c: any) => c.objID?.startsWith(id));
    };

    const source = findComponent(sourceId);
    const target = findComponent(targetId);

    if (!source) {
        return { result: `找不到源组件 ${sourceId}`, isError: true };
    }
    if (!target) {
        return { result: `找不到目标组件 ${targetId}`, isError: true };
    }

    const outputName = input.output || "@seqout";
    const inputName = input.input || "@seqin";

    const connectionLine = createObject<ConnectionLine>(
        context.projectStore,
        {
            source: source.objID,
            output: outputName,
            target: target.objID,
            input: inputName
        },
        ConnectionLine
    );

    context.projectStore.addObject(
        (context.flow as any).connectionLines,
        connectionLine
    );

    return {
        result:
            `已连线：${source.objID} 的 ${outputName} → ` +
            `${target.objID} 的 ${inputName}`
    };
}

/** 列出工程里已有的自定义指令 */
function listCommands(context: AiToolContext): AiToolResult {
    const commands =
        (context.projectStore.project as any).zexCommands?.commands || [];

    if (commands.length == 0) {
        return { result: "工程里还没有自定义指令。" };
    }

    const lines = commands.map((c: any) => {
        const fields = (c.fields || [])
            .map((f: any) => `${f.name}:${f.type}`)
            .join(", ");
        return (
            `name=${c.name} code=0x${(c.code ?? 0).toString(16)} ` +
            `direction=${c.direction}` +
            (fields ? ` fields=[${fields}]` : "")
        );
    });

    return {
        result:
            `工程有 ${commands.length} 条自定义指令：\n` + lines.join("\n")
    };
}

/** 造一条自定义指令 */
function addCommand(context: AiToolContext, input: any): AiToolResult {
    const zexCommands = (context.projectStore.project as any).zexCommands;

    if (!zexCommands) {
        return { result: "当前工程类型不支持自定义指令", isError: true };
    }

    if (!input.name) {
        return { result: "缺少 name", isError: true };
    }

    const code = input.code ?? 0;

    const command = createObject<any>(
        context.projectStore,
        {
            name: input.name,
            code: code,
            direction: input.direction || "output",
            description: input.description || ""
        },
        ZexCommand
    );

    context.projectStore.addObject(zexCommands.commands, command);

    // 字段
    if (Array.isArray(input.fields)) {
        for (const field of input.fields) {
            const fieldObject = createObject<any>(
                context.projectStore,
                {
                    name: field.name,
                    type: field.type || "uint8",
                    bigEndian: !!field.bigEndian,
                    source: field.source || "value",
                    value: field.value ?? ""
                },
                ZexCommandField
            );

            context.projectStore.addObject(command.fields, fieldObject);
        }
    }

    return {
        result:
            `已创建指令 ${input.name}（code=0x${code.toString(16)}，` +
            `direction=${input.direction || "output"}）`
    };
}

/** 列出页面之外的工程概况 */
function readProject(context: AiToolContext): AiToolResult {
    const project = context.projectStore.project;

    const pages = (project as any).userPages || [];
    const pageNames = pages
        .map((p: any) => p.name || p.identifier || p.objID)
        .join(", ");

    const flow = context.flow;

    return {
        result:
            `工程：${(project as any).name || "未命名"}\n` +
            `当前页面：${(flow as any).name || "未命名"}\n` +
            `屏幕尺寸：${getScreenSize(context)}\n` +
            `全部页面：${pageNames || "无"}`
    };
}

////////////////////////////////////////////////////////////////////////////////

/** 切到指定页面 */
function switchPage(context: AiToolContext, input: any): AiToolResult {
    const pages: any[] = (context.projectStore.project as any).userPages || [];
    const pageName = (p: any) => p.name || p.identifier || p.objID;

    if (pages.length === 0) {
        return { result: "工程里没有页面。", isError: true };
    }

    const ref = input.page ?? input.name ?? input.index;
    let page: any = undefined;

    if (typeof ref === "number") {
        page = pages[ref];
    } else if (typeof ref === "string" && ref.length > 0) {
        page = pages.find(
            (p: any) =>
                p.name === ref || p.identifier === ref || p.objID === ref
        );
    }

    if (!page) {
        const names = pages.map(pageName).join(", ");
        if (ref === undefined || ref === null || ref === "") {
            return {
                result:
                    `要切到哪一页？给 page（页面名）或 index（页序号，从 0 开始）。\n` +
                    `工程里的页面：${names}`,
                isError: true
            };
        }
        return {
            result: `找不到页面 "${ref}"。\n工程里的页面：${names}`,
            isError: true
        };
    }

    // 记住这一页：后面的工具都作用在它上面
    if (context.session) {
        context.session.flow = page;
    }

    // 画布也跟着切过去
    try {
        context.projectStore.navigationStore?.selectedUserPageObject?.set(page);
        context.projectStore.editorsStore?.openEditor(page);
    } catch (err) {
        // 界面没切过去也不影响工具链
    }

    return { result: `已切到页面 ${pageName(page)}` };
}

/** 列出工程里的位图资源 */
function listBitmaps(context: AiToolContext): AiToolResult {
    const bitmaps: any[] = (context.projectStore.project as any).bitmaps || [];

    if (bitmaps.length === 0) {
        return { result: "工程里还没有位图资源。" };
    }

    const lines = bitmaps.map((b: any) => {
        const name = b.name || "(未命名)";
        const size = b.width && b.height ? ` ${b.width}×${b.height}` : "";
        return `${name}${size}`;
    });

    return {
        result:
            `工程里的位图（${bitmaps.length} 个）：\n` +
            lines.join("\n") +
            "\n\n设背景图（bg_img_src）时用这里的资源名。"
    };
}

/** 列出当前工程类型支持的控件类型（只列 ZEX 自己的，EEZ 和 LVGL 的不算） */
function listWidgetTypes(context: AiToolContext, input: any): AiToolResult {
    const isV3 = isV3Project(context.projectStore);

    let types = getAvailableWidgetTypes(context.projectStore);

    const filter = (input.filter || input.keyword || "").toString().trim();
    if (filter) {
        const kw = filter.toLowerCase();
        types = types.filter(t => t.toLowerCase().indexOf(kw) >= 0);
    }

    if (types.length === 0) {
        return {
            result: filter
                ? `没有匹配 "${filter}" 的控件类型。`
                : "当前工程类型没有可用控件。",
            isError: !!filter
        };
    }

    return {
        result:
            `当前工程类型（${isV3 ? "ZEX-V3" : "ZEX"}）支持的控件类型（${types.length} 个）：\n` +
            types.join("、") +
            "\n\n放控件用 add_widget，type 传这里的名字。" +
            "查某个类型有哪些属性用 describe_widget_type。"
    };
}

/** 改控件的样式属性（部件级：MAIN / INDICATOR / KNOB） */
function setWidgetStyle(context: AiToolContext, input: any): AiToolResult {
    const ref = input.widget || input.name || input.id;
    const widget = findWidget(context, ref);

    if (!widget) {
        return {
            result: `找不到控件 "${ref}"。先用 read_layout 看看页面上有什么。`,
            isError: true
        };
    }

    const part = (input.part || "MAIN").toString().toUpperCase();
    const state = (input.state || "DEFAULT").toString();

    const parts: string[] = (getClassInfoLvglParts(widget) as any) || [];
    if (parts.length > 0 && parts.indexOf(part) < 0) {
        return {
            result: `控件 "${ref}" 没有 ${part} 部件，它有：${parts.join(", ")}`,
            isError: true
        };
    }

    const props = input.properties || input.values || {};
    const keys = Object.keys(props);
    if (keys.length === 0) {
        return { result: "没有要改的样式属性", isError: true };
    }

    const widgetType = (widget as any).type;

    let stylesDefinition: any = (widget as any).localStyles;
    if (!stylesDefinition) {
        stylesDefinition = createObject<any>(
            context.projectStore,
            {},
            ZexStylesDefinition
        );
        context.projectStore.updateObject(widget as any, {
            localStyles: stylesDefinition
        });
    }

    let definition = stylesDefinition.definition || {};
    const applied: string[] = [];
    const rejected: string[] = [];

    for (const key of keys) {
        const propertyInfo = lvglPropertiesMap.get(key);
        if (!propertyInfo) {
            rejected.push(`${key}（不是样式属性）`);
            continue;
        }
        if (!isZexStylePropertyVisible(propertyInfo, widgetType, part)) {
            rejected.push(`${key}（在 ${part} 部件下不生效）`);
            continue;
        }
        definition = stylesDefinition.addPropertyToDefinition(
            propertyInfo,
            part,
            state,
            props[key]
        );
        // 每设一个属性就写回对象：addPropertyToDefinition 是从对象当前值起算的
        context.projectStore.updateObject(stylesDefinition, { definition });
        applied.push(`${part}.${key}`);
    }

    if (applied.length === 0) {
        return {
            result: `这些样式属性设不了：${rejected.join("; ")}`,
            isError: true
        };
    }

    return {
        result:
            `已设置 ${ref} 的样式：${applied.join(", ")}` +
            (rejected.length > 0 ? `\n没设成的：${rejected.join("; ")}` : "") +
            `\n当前部件样式定义：${JSON.stringify(definition)}` +
            "\n改动在 Studio 内存里，要落盘请在 Studio 里 Ctrl+S。"
    };
}

////////////////////////////////////////////////////////////////////////////////

/** 工具清单，给模型看 */
export function getAiToolDefs(): AiToolDef[] {
    return [
        {
            name: "read_project",
            description:
                "读工程的概况：工程名、当前页面名、屏幕尺寸、全部页面列表。" +
                "改工程之前先读一次。",
            input_schema: { type: "object", properties: {} }
        },
        {
            name: "switch_page",
            description:
                "切换到工程里的另一页，之后的工具（read_layout / add_widget 等）都作用在那一页。" +
                "page 给页面名，index 给页序号（从 0 开始）。",
            input_schema: {
                type: "object",
                properties: {
                    page: { type: "string", description: "页面名" },
                    index: { type: "number", description: "页序号，从 0 开始" }
                }
            }
        },
        {
            name: "list_bitmaps",
            description:
                "列出工程里的位图资源（名字 + 尺寸）。" +
                "设背景图之前先调这个，拿资源名。",
            input_schema: { type: "object", properties: {} }
        },
        {
            name: "read_layout",
            description:
                "读当前页面上所有控件的清单：类型、名称、id、坐标(x/y)、尺寸(w/h)、文字。" +
                "AI 不知道控件在哪的时候必须先调这个。",
            input_schema: { type: "object", properties: {} }
        },
        {
            name: "list_widget_types",
            description:
                "列出当前工程类型支持的控件类型（只列 ZEX 自己的，EEZ 和 LVGL 的控件不在里面）。" +
                "add_widget 之前不知道 type 该填什么时先调这个。" +
                "filter 可以按关键字过滤，比如 filter=Bar。",
            input_schema: {
                type: "object",
                properties: {
                    filter: { type: "string", description: "关键字，只列名字里含它的类型" }
                }
            }
        },
        {
            name: "describe_widget_type",
            description:
                "查某个控件类型有哪些属性。放控件前不确定属性名（比如 Arc 的范围是 "
                + "rangeMin/rangeMax 还是 min/max）时先调这个。",
            input_schema: {
                type: "object",
                properties: {
                    type: { type: "string", description: "控件类型，如 Arc / Button" }
                },
                required: ["type"]
            }
        },
        {
            name: "add_widget",
            description:
                "在当前页面上放一个控件。坐标单位是像素，原点在左上角。" +
                "type 用简短名，比如 Arc、Button、Label、Bar、Meter、TextBox、Switch。" +
                "属性名不确定时先用 describe_widget_type 查。",
            input_schema: {
                type: "object",
                properties: {
                    type: { type: "string", description: "控件类型，如 Arc / Button / Label" },
                    x: { type: "integer", description: "左边距" },
                    y: { type: "integer", description: "上边距" },
                    width: { type: "integer", description: "宽，默认 100" },
                    height: { type: "integer", description: "高，默认 40" },
                    name: { type: "string", description: "控件名称（identifier），可省" },
                    parent: {
                        type: "string",
                        description: "父控件的 id 或名称，省略则挂到页面根上"
                    },
                    properties: {
                        type: "object",
                        description: "控件的其它属性，比如 text / value / rangeMin"
                    }
                },
                required: ["type", "x", "y"]
            }
        },
        {
            name: "set_widget_props",
            description:
                "改已有控件的属性。widget 用控件的 id 或名称定位。" +
                "几何用 x/y/width/height，也可以直接用 left/top/width/height。",
            input_schema: {
                type: "object",
                properties: {
                    widget: { type: "string", description: "控件 id 或名称" },
                    properties: {
                        type: "object",
                        description: "要改的属性，如 {\"text\":\"温度\",\"x\":100}"
                    }
                },
                required: ["widget", "properties"]
            }
        },
        {
            name: "set_widget_style",
            description:
                "改控件的**样式**属性（背景色 / 背景图 / 透明度 / 圆角 / 文字色等）。" +
                "和 set_widget_props 的区别：那个改控件自己的属性（value / range / text），" +
                "这个改部件样式。part 默认 MAIN；" +
                "Arc / Bar / Slider 还有 INDICATOR（进度段）、Arc / Slider 还有 KNOB（旋钮）。" +
                "背景图用 list_bitmaps 给的资源名。",
            input_schema: {
                type: "object",
                properties: {
                    widget: { type: "string", description: "控件 id 或名称" },
                    part: {
                        type: "string",
                        description: "部件：MAIN / INDICATOR / KNOB，默认 MAIN"
                    },
                    state: {
                        type: "string",
                        description: "状态，默认 DEFAULT"
                    },
                    properties: {
                        type: "object",
                        description:
                            "样式属性名 → 值，例如 bg_color、bg_opa、bg_img_src、radius、text_color"
                    }
                },
                required: ["widget", "properties"]
            }
        },
        {
            name: "delete_widget",
            description: "删掉一个控件。",
            input_schema: {
                type: "object",
                properties: {
                    widget: { type: "string", description: "控件 id 或名称" }
                },
                required: ["widget"]
            }
        },
        {
            name: "list_actions",
            description: "列出当前页面上的动作组件（Action 组件）及其 id 和坐标。",
            input_schema: { type: "object", properties: {} }
        },
        {
            name: "list_action_types",
            description:
                "列出 ZEX 动作组件支持哪些动作（action 名）和各自的参数。" +
                "add_action 之前先调这个，拿到正确的动作名。" +
                "动作名是按控件类型分的，没有通用的 objSetText，" +
                "改文字用 labelSetText 这类。",
            input_schema: { type: "object", properties: {} }
        },
        {
            name: "add_action",
            description:
                "在当前页面上放一个动作组件。默认类型 ZexActionComponent。" +
                "actions 是动作清单，每项形如 {\"action\":\"objSetX\", ...}，" +
                "action 名要先用 list_action_types 查。",
            input_schema: {
                type: "object",
                properties: {
                    type: { type: "string", description: "动作组件类型，默认 ZexActionComponent" },
                    x: { type: "integer", description: "左边距" },
                    y: { type: "integer", description: "上边距" },
                    actions: {
                        type: "array",
                        description: "动作清单，每项形如 {\"action\":\"objSetX\", ...}",
                        items: { type: "object" }
                    }
                },
                required: ["x", "y"]
            }
        },
        {
            name: "connect_action",
            description:
                "在两个组件之间连线（连通 action）。" +
                "from/to 用组件 id。output 默认 @seqout，input 默认 @seqin。" +
                "控件的事件输出口是 @widget。",
            input_schema: {
                type: "object",
                properties: {
                    from: { type: "string", description: "源组件 id" },
                    to: { type: "string", description: "目标组件 id" },
                    output: { type: "string", description: "源端口，默认 @seqout" },
                    input: { type: "string", description: "目标端口，默认 @seqin" }
                },
                required: ["from", "to"]
            }
        },
        {
            name: "list_commands",
            description: "列出工程里已有的自定义指令（串口指令）及其字段。",
            input_schema: { type: "object", properties: {} }
        },
        {
            name: "add_command",
            description:
                "造一条自定义串口指令。code 是十六进制命令字（传十进制整数即可），" +
                "direction 是 output（屏发）或 input（屏收）。",
            input_schema: {
                type: "object",
                properties: {
                    name: { type: "string", description: "指令名" },
                    code: { type: "integer", description: "命令字，十进制整数" },
                    direction: { type: "string", description: "output 或 input" },
                    description: { type: "string", description: "指令说明" },
                    fields: {
                        type: "array",
                        description: "指令的字段清单",
                        items: {
                            type: "object",
                            properties: {
                                name: { type: "string" },
                                type: { type: "string", description: "如 uint8 / uint16 / int32 / string" },
                                source: { type: "string", description: "value / variable / widget" },
                                value: { type: "string" }
                            }
                        }
                    }
                },
                required: ["name", "code"]
            }
        }
    ];
}

// 执行一个工具
// undo 的合并事务由外层（整轮对话）控制，这里只管执行
export async function executeAiTool(
    context: AiToolContext,
    toolName: string,
    input: any
): Promise<AiToolResult> {
    try {
        switch (toolName) {
            case "read_project":
                return readProject(context);
            case "switch_page":
                return switchPage(context, input);
            case "list_bitmaps":
                return listBitmaps(context);
            case "list_widget_types":
                return listWidgetTypes(context, input);
            case "read_layout":
                return readLayout(context);
            case "describe_widget_type":
                return describeWidgetType(context, input);
            case "add_widget":
                return addWidget(context, input);
            case "set_widget_props":
                return setWidgetProps(context, input);
            case "set_widget_style":
                return setWidgetStyle(context, input);
            case "delete_widget":
                return deleteWidget(context, input);
            case "list_actions":
                return listActions(context);
            case "list_action_types":
                return listActionTypes(context);
            case "add_action":
                return addAction(context, input);
            case "connect_action":
                return connectAction(context, input);
            case "list_commands":
                return listCommands(context);
            case "add_command":
                return addCommand(context, input);
            default:
                return {
                    result: `没有名为 ${toolName} 的工具`,
                    isError: true
                };
        }
    } catch (err: any) {
        return {
            result: `工具 ${toolName} 执行出错：${err?.message || err}`,
            isError: true
        };
    }
}

// 把一整轮对话包成一个 undo 事务
// 这一轮里 AI 做的所有改动合并成一个撤销点，按一次 Ctrl+Z 全撤掉
export async function runWithUndoTransaction<T>(
    projectStore: ProjectStore,
    fn: () => Promise<T>
): Promise<T> {
    const undoManager = projectStore.undoManager;
    const wasCombining = undoManager.combineCommands;

    if (!wasCombining) {
        undoManager.setCombineCommands(true);
    }

    try {
        return await fn();
    } finally {
        if (!wasCombining) {
            undoManager.setCombineCommands(false);
        }
    }
}

/** 给模型看的系统提示词；model 是 CCSwitch 里配的模型名 */
export function getAiSystemPrompt(model?: string): string {
    return [
        "你是 ZEX Studio 的 UI 设计助手。ZEX Studio 用来设计嵌入式显示设备的界面工程。",
        "",
        "你的能力：直接操作工程里的控件、动作组件、连线和自定义指令。" +
            "每次操作都会落到工程上，用户可以 Ctrl+Z 撤销。",
        "",
        "工作方式：",
        "1. 用户说“放个 arc 在某位置”这类需求时，先调 read_layout 看页面上已有什么，" +
            "避免重复添加或和已有控件重叠。",
        "2. 需要新控件就用 add_widget，坐标必须明确。屏幕是像素坐标，原点在左上角。",
        "3. 用户没给位置时，按屏幕尺寸自己设计一个合理的布局，并说明你的布局思路。",
        "4. 要做交互（点击后发指令、跳转等）就加动作组件，用 connect_action 连线。" +
            "控件的事件输出口是 @widget，动作组件的输入口是 @seqin，输出口是 @seqout。" +
            "加动作组件前先调 list_action_types 拿到正确的 action 名，" +
            "动作名是按控件类型分的，没有通用的 objSetText，改文字用 labelSetText 这类。",
        "5. 要用串口指令时，先 list_commands 看有没有现成的；没有就 add_command 造一条。",
        "6. 改完控件属性用 set_widget_props。",
        "",
        "注意：一次对话里可能需要多个工具调用才能完成一个需求，工具结果会返回给你继续判断。",
        "",
        model
            ? `你当前运行的模型是 ${model}（由 CCSwitch 配置）。` +
              "用户问你是什么模型时，直接回答这个模型名，" +
              "不要自称 Anthropic 或 Claude 的模型。"
            : "用户问你是什么模型时，如实回答，不要自称 Anthropic 或 Claude 的模型。"
    ].join("\n");
}
