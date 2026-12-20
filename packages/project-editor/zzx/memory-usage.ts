import type { Project } from "project-editor/project/project";
import type { Page } from "project-editor/features/page/page";
import { lvglPropertiesMap } from "project-editor/zzx/style-catalog";
import { zzxModelById } from "project-editor/zzx/model-catalog";
import {
    ACTION_EDGE_FLASH_BYTES,
    ACTION_EDGE_RAM_BYTES,
    ACTION_FLASH_BYTES,
    ACTION_RAM_BYTES,
    DEFAULT_ACTION_FLASH_BYTES,
    DEFAULT_ACTION_RAM_BYTES,
    DEFAULT_WIDGET_FLASH_BYTES,
    DEFAULT_WIDGET_RAM_BYTES,
    GLOBAL_VAR_FLASH_BYTES,
    GLOBAL_VAR_RAM_BYTES,
    ITEMS_FLASH_PER_CHAR,
    ITEMS_RAM_PER_CHAR,
    LOCAL_VAR_FLASH_BYTES,
    LOCAL_VAR_RAM_BYTES,
    OPTIONS_FLASH_PER_CHAR,
    OPTIONS_RAM_PER_CHAR,
    PAGE_FLASH_BYTES,
    PAGE_RAM_BYTES,
    POINTS_FLASH_PER_POINT,
    POINTS_RAM_PER_POINT,
    TEXT_FLASH_PER_CHAR,
    TEXT_RAM_PER_CHAR,
    WIDGET_FLASH_BYTES,
    WIDGET_RAM_BYTES,
    ZZB_BASE_FLASH_BYTES
} from "project-editor/zzx/memory-catalog";

////////////////////////////////////////////////////////////////////////////////
// Flash / RAM 用量估算：口径跟打包端一致（未引用的资源不进 .zzb）
////////////////////////////////////////////////////////////////////////////////

export interface ZzxMemoryUsage {
    /** 没选型号时为空串，此时两个预算都是 0 */
    modelName: string;
    flashUsed: number;
    flashBudget: number;
    ramUsed: number;
    ramBudget: number;
    /** RAM 占用最重的那一页（运行时一次只驻留一页） */
    ramPageName: string;
}

/** 打包端认的控件类型；认不出的类型整棵子树都不进 .zzb */
const SUPPORTED_WIDGET_TYPES = new Set([
    "ZzxScreenWidget",
    "ZzxLabelWidget",
    "ZzxButtonWidget",
    "ZzxArcWidget",
    "ZzxImageWidget",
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
    "ZzxCalendarWidget",
    "ZzxLedWidget",
    "ZzxProgressWidget",
    "ZzxKeyboardWidget",
    "ZzxDialogWidget",
    "ZzxImageButtonWidget",
    "ZzxListButtonWidget",
    "ZzxLineWidget",
    "ZzxQRCodeWidget",
    "ZzxCircleWidget",
    "ZzxRingWidget",
    "ZzxPolygonWidget",
    "ZzxBatteryWidget",
    "ZzxAnalogClockWidget",
    "ZzxStatusBarWidget",
    "ZzxTextBoxWidget",
    "ZzxTextEditWidget",
    "ZzxNumberKbdWidget",
    "ZzxTextListWidget",
    "ZzxBoxWidget",
    "ZzxScrollViewWidget",
    "ZzxWindowWidget",
    "ZzxSpectrumWidget"
]);

/** 打包端认的动作组件类型；认不出的直接跳过 */
const SUPPORTED_ACTION_TYPES = new Set([
    "StartActionComponent",
    "DelayActionComponent",
    "SwitchActionComponent",
    "CounterActionComponent",
    "LoopActionComponent",
    "ZzxActionComponent",
    "SetValueActionComponent",
    "CompareActionComponent",
    "SetVariableActionComponent",
    "EventTriggerActionComponent",
    "EncoderActionComponent",
    "KeyListActionComponent",
    "SendDataActionComponent",
    "RecvDataActionComponent",
    "MeterActionComponent",
    "PidActionComponent"
]);

/** 事件源每页只留一个，多出来的打包端直接丢 */
const SINGLETON_ACTION_TYPES = new Set([
    "EncoderActionComponent",
    "KeyListActionComponent",
    "SendDataActionComponent",
    "RecvDataActionComponent",
    "MeterActionComponent",
    "PidActionComponent"
]);

/** 控件事件输出名；认不出的不生成触发器 */
const WIDGET_EVENT_NAMES = new Set([
    "clicked",
    "pressed",
    "released",
    "longClicked",
    "keyPressed"
]);

const PORT_SEQ_IN = "@seqin";
const PORT_SEQ_OUT = "@seqout";
const TRIGGER_TYPE = "EventTriggerActionComponent";

function styleValue(widget: any, name: string, part: string): any {
    const propertyInfo = lvglPropertiesMap.get(name);
    if (!propertyInfo) {
        return undefined;
    }
    const localStyles = widget.localStyles;
    if (!localStyles || typeof localStyles.getPropertyValue !== "function") {
        return undefined;
    }
    return localStyles.getPropertyValue(propertyInfo, part, "DEFAULT");
}

/** 文字样式会从直接父控件继承一层（Button 的文字画在子 Label 上） */
function textFontOf(widget: any, parent: any): string | undefined {
    const own = styleValue(widget, "text_font", "MAIN");
    if (typeof own == "string" && own.length > 0) {
        return own;
    }
    if (parent) {
        const inherited = styleValue(parent, "text_font", "MAIN");
        if (typeof inherited == "string" && inherited.length > 0) {
            return inherited;
        }
    }
    return undefined;
}

function isSupportedWidget(widget: any): boolean {
    return SUPPORTED_WIDGET_TYPES.has(widget.type);
}

/** 未知类型整棵子树都不进 .zzb */
function walkWidgets(widget: any, parent: any, visit: (w: any, p: any) => void) {
    if (!isSupportedWidget(widget)) {
        return;
    }
    visit(widget, parent);
    for (const child of widget.children || []) {
        walkWidgets(child, widget, visit);
    }
}

/** 只走子控件：页面根 Screen 的开销已经算在页面基线里 */
function walkDescendants(
    widget: any,
    parent: any,
    visit: (w: any, p: any) => void
) {
    for (const child of widget.children || []) {
        walkWidgets(child, widget, visit);
    }
}

function collectRefs(
    widget: any,
    bitmaps: Set<string>,
    fonts: Set<string>
) {
    walkWidgets(widget, undefined, (w, parent) => {
        if (typeof w.image == "string" && w.image.length > 0) {
            bitmaps.add(w.image);
        }

        const bg = styleValue(w, "bg_img_src", "MAIN");
        if (typeof bg == "string" && bg.length > 0) {
            bitmaps.add(bg);
        }

        const indicator = styleValue(w, "indicator_img_src", "INDICATOR");
        if (typeof indicator == "string" && indicator.length > 0) {
            bitmaps.add(indicator);
        }

        const font = textFontOf(w, parent);
        if (font) {
            fonts.add(font);
        }
    });
}

/** 本页控件的 identifier / objID：控件事件连线靠它认源端 */
function collectWidgetIds(widget: any, ids: Set<string>) {
    walkWidgets(widget, undefined, w => {
        if (typeof w.objID == "string" && w.objID.length > 0) {
            ids.add(w.objID);
        }
        if (typeof w.identifier == "string" && w.identifier.length > 0) {
            ids.add(w.identifier);
        }
    });
}

/** 读端 entry 的 value 缓冲只有 256 B：内容再长也会被截断，这里按上限算 */
const CONTENT_MAX_BYTES = 254;

function countPoints(points: string): number {
    return points.split(/\s+/).filter(token => token.indexOf(",") >= 0).length;
}

/** 控件自带内容（文本 / options / 条目 / 点集）带来的额外占用 */
function contentBytes(widget: any): { ram: number; flash: number } {
    let ram = 0;
    let flash = 0;

    const text = typeof widget.text == "string" ? widget.text.length : 0;
    ram += text * TEXT_RAM_PER_CHAR;
    flash += text * TEXT_FLASH_PER_CHAR;

    const options =
        typeof widget.options == "string" ? widget.options.length : 0;
    ram += options * OPTIONS_RAM_PER_CHAR;
    flash += options * OPTIONS_FLASH_PER_CHAR;

    const items = typeof widget.items == "string" ? widget.items.length : 0;
    ram += items * ITEMS_RAM_PER_CHAR;
    flash += items * ITEMS_FLASH_PER_CHAR;

    const points =
        typeof widget.points == "string" ? countPoints(widget.points) : 0;
    ram += points * POINTS_RAM_PER_POINT;
    flash += points * POINTS_FLASH_PER_POINT;

    return {
        ram: Math.min(ram, CONTENT_MAX_BYTES),
        flash: Math.min(flash, CONTENT_MAX_BYTES)
    };
}

/** 数据发送 / 接收：每条指令一个端口，端口名取自 commands[].portName */
function dataPortNames(component: any): Set<string> {
    const names = new Set<string>();
    for (const command of component.commands || []) {
        const name = command.portName;
        if (typeof name == "string" && name.length > 0) {
            names.add(name);
        }
    }
    return names;
}

/** 按键列表：端口名 = "@key:" + 键码 */
function hasKeyListPort(component: any, name: string): boolean {
    for (const key of component.keys || []) {
        if (name == "@key:" + key.code) {
            return true;
        }
    }
    return false;
}

function hasInputPort(type: string, component: any, name: string): boolean {
    switch (type) {
        case "LoopActionComponent":
            return name == "start" || name == "stop";
        case "EventTriggerActionComponent":
        case "EncoderActionComponent":
        case "KeyListActionComponent":
        case "RecvDataActionComponent":
            return false;
        case "SendDataActionComponent":
            return dataPortNames(component).has(name);
        default:
            return name == PORT_SEQ_IN;
    }
}

function hasOutputPort(type: string, component: any, name: string): boolean {
    switch (type) {
        case "LoopActionComponent":
            return name == PORT_SEQ_OUT || name == "done";
        case "EventTriggerActionComponent":
            return name == PORT_SEQ_OUT;
        case "EncoderActionComponent":
            return (
                name == "@left" ||
                name == "@right" ||
                name == "@press" ||
                name == "@longpress"
            );
        case "KeyListActionComponent":
            return hasKeyListPort(component, name);
        case "SendDataActionComponent":
            return name == PORT_SEQ_OUT;
        case "RecvDataActionComponent":
            return dataPortNames(component).has(name);
        case "SetValueActionComponent":
            return false;
        case "CounterActionComponent":
            return name == PORT_SEQ_OUT || name == "@hitout";
        case "CompareActionComponent":
            return name == PORT_SEQ_OUT || name == "True" || name == "False";
        case "MeterActionComponent":
            return (
                name == "@current" ||
                name == "@voltage" ||
                name == "@activePower" ||
                name == "@maxPower"
            );
        default:
            return name == PORT_SEQ_OUT;
    }
}

interface ActionGraph {
    /** 打包端真正写进 .zzb 的组件类型（含控件事件生成的触发器） */
    types: string[];
    edges: number;
}

/** 按打包端的接受规则走一遍本页的动作图 */
function countActionGraph(page: Page, root: any): ActionGraph {
    const types: string[] = [];
    const kept: { type: string; component: any }[] = [];
    const singletons = new Set<string>();
    const indexById = new Map<string, number>();

    for (const component of (page.components || []) as any[]) {
        const type = component.type;
        if (typeof type != "string" || !SUPPORTED_ACTION_TYPES.has(type)) {
            continue;
        }
        if (SINGLETON_ACTION_TYPES.has(type)) {
            if (singletons.has(type)) {
                continue;
            }
            singletons.add(type);
        }

        const objID = typeof component.objID == "string" ? component.objID : "";
        if (objID.length > 0 && !indexById.has(objID)) {
            indexById.set(objID, kept.length);
        }
        kept.push({ type, component });
        types.push(type);
    }

    const widgetIds = new Set<string>();
    if (root) {
        collectWidgetIds(root, widgetIds);
    }

    let edges = 0;
    const occupied = new Set<string>();

    for (const line of (page.connectionLines || []) as any[]) {
        const src = line.source;
        const dst = line.target;
        if (typeof src != "string" || typeof dst != "string" || src == dst) {
            continue;
        }

        const di = indexById.get(dst);
        if (di == undefined) {
            continue;
        }

        const target = kept[di];
        const inName = typeof line.input == "string" ? line.input : PORT_SEQ_IN;
        if (!hasInputPort(target.type, target.component, inName)) {
            continue;
        }

        const outName =
            typeof line.output == "string" ? line.output : PORT_SEQ_OUT;
        const si = indexById.get(src);

        if (si == undefined) {
            // 控件的事件输出：打包端给它生成一个触发器组件再连过去
            if (!widgetIds.has(src) || !WIDGET_EVENT_NAMES.has(outName)) {
                continue;
            }
            const key = di + ":" + inName;
            if (occupied.has(key)) {
                continue;
            }
            occupied.add(key);
            types.push(TRIGGER_TYPE);
            edges++;
            continue;
        }

        const source = kept[si];
        if (!hasOutputPort(source.type, source.component, outName)) {
            continue;
        }

        occupied.add(di + ":" + inName);
        edges++;
    }

    return { types, edges };
}

/** 码位数：ranges 形如 "32-127,0x4E00-0x9FA5"，symbols 是额外的单字符 */
function countCodepoints(ranges: string, symbols: string) {
    let ascii = 0;
    let other = 0;

    for (const part of (ranges || "").split(",")) {
        const token = part.trim();
        if (!token) {
            continue;
        }
        const m = token.match(/^(0x[0-9a-fA-F]+|\d+)\s*-\s*(0x[0-9a-fA-F]+|\d+)$/);
        if (m) {
            const from = Number(m[1]);
            const to = Number(m[2]);
            if (to >= from) {
                for (let cp = from; cp <= to; cp++) {
                    if (cp >= 0x20 && cp <= 0x7e) {
                        ascii++;
                    } else {
                        other++;
                    }
                }
            }
        } else {
            const cp = Number(token);
            if (!isNaN(cp)) {
                if (cp >= 0x20 && cp <= 0x7e) {
                    ascii++;
                } else {
                    other++;
                }
            }
        }
    }

    for (const ch of symbols || "") {
        const cp = ch.codePointAt(0);
        if (cp == undefined) {
            continue;
        }
        if (cp >= 0x20 && cp <= 0x7e) {
            ascii++;
        } else {
            other++;
        }
    }

    return { ascii, other };
}

/** 字形位图估算：ASCII 墨迹面积约 0.29×高²，中日韩约 0.85×高²（按实测字体标定） */
function estimateFontBytes(font: any): number {
    const height = font.height || font.source?.size || 16;
    const bpp = font.bpp || 4;
    const { ascii, other } = countCodepoints(font.lvglRanges, font.lvglSymbols);
    const codepoints = ascii + other;
    if (codepoints == 0) {
        return 0;
    }

    const glyphBytes =
        ((ascii * 0.29 + other * 0.85) * height * height * bpp) / 8;

    // 96 B 头（32 B 参数 + 64 B callback）+ table[] 12 B/项 + unicode[] 16 B/段
    return Math.round(96 + 12 * (codepoints + 1) + 16 + glyphBytes);
}

function estimateBitmapBytes(bitmap: any): number {
    const image = bitmap.imageElement;
    if (!image) {
        return 0;
    }
    // 48 B entry + 10 B 数据头 + RGB565 像素
    return 48 + 10 + image.naturalWidth * image.naturalHeight * 2;
}

export function computeMemoryUsage(project: Project): ZzxMemoryUsage {
    const general = project.settings.general;
    // 没选型号（或型号已从表里删掉）也照样算用量，只是没有预算可比
    const model = zzxModelById(general.zzxModel);

    const bitmaps = new Set<string>();
    const fonts = new Set<string>();

    let flash = ZZB_BASE_FLASH_BYTES;
    let ramUsed = 0;
    let ramPageName = "";

    const pages: Page[] = [...(project.userPages || [])];
    const templates: Page[] = [...(project.userWidgets || [])];

    pages.forEach((page, pageIndex) => {
        if (pageIndex > 0) {
            flash += PAGE_FLASH_BYTES;
        }

        let pageRam = PAGE_RAM_BYTES;

        const root = page.lvglScreenWidget;
        if (root && isSupportedWidget(root)) {
            collectRefs(root, bitmaps, fonts);
            walkDescendants(root, undefined, widget => {
                const content = contentBytes(widget);
                pageRam +=
                    (WIDGET_RAM_BYTES[widget.type] ?? DEFAULT_WIDGET_RAM_BYTES) +
                    content.ram;
                flash +=
                    (WIDGET_FLASH_BYTES[widget.type] ??
                        DEFAULT_WIDGET_FLASH_BYTES) + content.flash;
            });
        }

        const graph = countActionGraph(page, root);
        for (const type of graph.types) {
            pageRam += ACTION_RAM_BYTES[type] ?? DEFAULT_ACTION_RAM_BYTES;
            flash += ACTION_FLASH_BYTES[type] ?? DEFAULT_ACTION_FLASH_BYTES;
        }
        pageRam += graph.edges * ACTION_EDGE_RAM_BYTES;
        flash += graph.edges * ACTION_EDGE_FLASH_BYTES;

        const localVars = (page.localVariables || []).length;
        pageRam += localVars * LOCAL_VAR_RAM_BYTES;
        flash += localVars * LOCAL_VAR_FLASH_BYTES;

        if (pageRam > ramUsed) {
            ramUsed = pageRam;
            ramPageName = page.name;
        }
    });

    // user_widget 模板：只在 .zzb 里占空间，运行时实例化才占 RAM
    for (const template of templates) {
        flash += PAGE_FLASH_BYTES;
        const root = template.lvglScreenWidget;
        if (root && isSupportedWidget(root)) {
            collectRefs(root, bitmaps, fonts);
            walkDescendants(root, undefined, widget => {
                const content = contentBytes(widget);
                flash +=
                    (WIDGET_FLASH_BYTES[widget.type] ??
                        DEFAULT_WIDGET_FLASH_BYTES) + content.flash;
            });
        }
    }

    // 全局变量在初始化阶段就占堆，不属于任何一页
    const globalVars = project.variables?.globalVariables || [];
    ramUsed += globalVars.length * GLOBAL_VAR_RAM_BYTES;
    flash += globalVars.length * GLOBAL_VAR_FLASH_BYTES;

    // 只算被控件引用的资源：打包端会把没引用的位图 / 字体丢掉
    for (const bitmap of project.bitmaps || []) {
        if (bitmaps.has(bitmap.name)) {
            flash += estimateBitmapBytes(bitmap);
        }
    }
    for (const font of project.fonts || []) {
        if (fonts.has(font.name)) {
            flash += 48 + estimateFontBytes(font);
        }
    }

    return {
        modelName: model ? model.name : "",
        flashUsed: flash,
        flashBudget: model ? model.flashBytes : 0,
        ramUsed,
        ramBudget: model ? model.ramBytes : 0,
        ramPageName
    };
}
