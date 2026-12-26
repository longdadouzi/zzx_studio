import {
    EezClass,
    getParent,
    getProperty,
    IEezObject,
    IMessage,
    MessageType
} from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import {
    getObjectPathAsString,
    getProjectStore,
    Message
} from "project-editor/store";
import { getComponentName } from "project-editor/flow/components/components-registry";
import type { ZexWidget } from "project-editor/zex/widgets";
import type { ZexPageRuntime } from "project-editor/zex/page-runtime";
import { evalConstantExpression } from "project-editor/flow/expression";
import { ZEX_USER_WIDGET_ADDR_MIN, zexFmtAddr } from "project-editor/zex/zex-addresses";
import { getListParent } from "project-editor/zex/list-layout";
import { findZexWidgetClass } from "project-editor/zex/zex-family";

export function getCode<T extends string>(
    arr: T[],
    keyToCode: { [key in T]: number }
) {
    return arr.reduce((code, el) => code | keyToCode[el], 0) >>> 0;
}

export interface ZexWidgetTarget {
    id: string;
    label: string;
    widget: ZexWidget;
}

function getZexWidgetTypeName(widget: ZexWidget) {
    return getComponentName(widget.type);
}

// 控件的显示名：起过名字的用名字，没名字的用「类型名 #页内地址」
export function getZexWidgetTargetLabel(widget: ZexWidget) {
    if (widget.identifier) {
        return widget.identifier;
    }

    const name = getZexWidgetTypeName(widget);

    return widget.addr !== undefined
        ? `${name} #${zexFmtAddr(widget.addr)}`
        : `${name} [${widget.objID.substr(0, 8)}]`;
}

// 控件目标候选：只取目标所在页面的控件，打包端也只在本页里按 identifier / objID 查找
export function getZexWidgetTargets(
    object: IEezObject,
    widgetType: string | string[]
): ZexWidgetTarget[] {
    const page = ProjectEditor.getPage(object);
    if (!page) {
        return [];
    }

    const projectStore = getProjectStore(object);
    const projectType = projectStore.project.settings.general.projectType;
    const typeNames = widgetType
        ? Array.isArray(widgetType)
            ? widgetType
            : [widgetType]
        : [];
    const widgetClasses: EezClass[] = [];
    for (const name of typeNames) {
        const cls = findZexWidgetClass(name, projectType);
        if (cls) {
            widgetClasses.push(cls);
        }
    }

    const result: ZexWidgetTarget[] = [];
    const usedIds = new Set<string>();

    for (const widget of page._zexWidgets) {
        if (
            widget instanceof ProjectEditor.ZexScreenWidgetClass ||
            widget instanceof ProjectEditor.ZexUserWidgetWidgetClass ||
            widget instanceof ProjectEditor.ZexV3ScreenWidgetClass ||
            widget instanceof ProjectEditor.ZexV3UserWidgetWidgetClass
        ) {
            continue;
        }

        if (
            widgetClasses.length > 0 &&
            !widgetClasses.some(cls => widget instanceof cls)
        ) {
            continue;
        }

        let id = widget.identifier || widget.objID;
        if (!id || usedIds.has(id)) {
            id = widget.objID;
        }
        if (!id || usedIds.has(id)) {
            continue;
        }
        usedIds.add(id);

        result.push({
            id,
            label: getZexWidgetTargetLabel(widget),
            widget
        });
    }

    return result;
}

export interface ZexUserWidgetTarget {
    /** 模板的 objID：打包端按它找到模板，再换成模板地址 */
    id: string;
    label: string;
    /** 模板地址（0x7000 起） */
    addr: number;
    userWidget: any;
}

/** user_widget 模板候选：整个工程的 userWidgets，地址在 0x7000 段里按序号排 */
export function getZexUserWidgetTargets(
    object: IEezObject
): ZexUserWidgetTarget[] {
    let project: any;
    try {
        project = ProjectEditor.getProject(object);
    } catch (err) {
        return [];
    }

    const userWidgets = project?.userWidgets || [];
    const result: ZexUserWidgetTarget[] = [];

    userWidgets.forEach((userWidget: any, index: number) => {
        const addr = index + ZEX_USER_WIDGET_ADDR_MIN;
        const name = userWidget?.name;
        result.push({
            id: userWidget?.objID,
            label: name ? `${name} (0x${addr.toString(16).toUpperCase()})` : `User Widget (0x${addr.toString(16).toUpperCase()})`,
            addr,
            userWidget
        });
    });

    return result;
}

export function getExpressionPropertyData(
    runtime: ZexPageRuntime,
    widget: ZexWidget,
    propertyName: string
) {
    if (!runtime.wasm.assetsMap) {
        return undefined;
    }

    const propertyType = getProperty(widget, propertyName + "Type");

    const isExpr =
        propertyType !== "literal" && propertyType !== "translated-literal";

    if (!isExpr) {
        return undefined;
    }

    const page = ProjectEditor.getPage(widget);
    const pagePath = getObjectPathAsString(page);
    const flowIndex = runtime.wasm.assetsMap.flowIndexes[pagePath];
    if (flowIndex == undefined) {
        return undefined;
    }
    const flow = runtime.wasm.assetsMap.flows[flowIndex];
    const componentPath = getObjectPathAsString(widget);
    const componentIndex = flow.componentIndexes[componentPath];
    if (componentIndex == undefined) {
        return undefined;
    }

    const component = flow.components[componentIndex];
    const propertyIndex = component.propertyIndexes[propertyName];
    if (propertyIndex == undefined) {
        return undefined;
    }

    return { componentIndex, propertyIndex };
}

export function getExpressionPropertyInitalValue(
    runtime: ZexPageRuntime,
    widget: ZexWidget,
    expr: string
) {
    if (runtime instanceof ProjectEditor.ZexPageEditorRuntimeClass) {
        try {
            const result = evalConstantExpression(
                ProjectEditor.getProject(widget),
                expr
            );
            if (result) {
                return result.value.toString();
            }
        } catch (e) {}
        return `{${expr}}`;
    } else {
        return "";
    }
}

export function escapeCString(unescaped: string) {
    let result = '"';

    for (let i = 0; i < unescaped.length; i++) {
        const ch = unescaped[i];
        if (ch == '"') {
            result += '\\"';
        } else if (ch == "\n") {
            result += "\\n";
        } else if (ch == "\r") {
            result += "\\r";
        } else if (ch == "\t") {
            result += "\\t";
        } else if (
            ch == "\\" &&
            (i + 1 == unescaped.length ||
                (unescaped[i + 1] != "n" &&
                    unescaped[i + 1] != "r" &&
                    unescaped[i + 1] != "t" &&
                    unescaped[i + 1] != "u"))
        ) {
            result += "\\\\";
        } else {
            result += ch;
        }
    }

    result += '"';

    return result;
}

export function unescapeCString(escaped: string) {
    let result = "";

    // 工程里没写这个字段时是 undefined，按空串处理（别在这里抛异常打断控件创建）
    if (!escaped) {
        return result;
    }

    for (let i = 0; i < escaped.length; i++) {
        if (escaped[i] == "\\") {
            if (i + 1 < escaped.length) {
                if (escaped[i + 1] == "n") {
                    result += "\n";
                    i += 1;
                    continue;
                }

                if (escaped[i + 1] == "r") {
                    result += "\r";
                    i += 1;
                    continue;
                }

                if (escaped[i + 1] == "t") {
                    result += "\t";
                    i += 1;
                    continue;
                }

                if (escaped[i + 1] == "u" && i + 5 < escaped.length) {
                    result += String.fromCharCode(
                        parseInt(escaped.substring(i + 2, i + 6), 16)
                    );
                    i += 5;
                    continue;
                }
            }
        }

        result += escaped[i];
    }

    return result;
}

export function getFlowStateAddressIndex(runtime: ZexPageRuntime) {
    return runtime.lvglCreateContext.flowState;
}

export function checkWidgetTypeLvglVersion(
    widget: IEezObject,
    messages: IMessage[],
    lvglVersion: string
) {
    const projectStore = getProjectStore(widget);
    if (!projectStore.project.settings.general.lvglVersion.startsWith(lvglVersion)) {
        messages.push(
            new Message(
                MessageType.ERROR,
                `This widget type is not supported in LVGL ${projectStore.project.settings.general.lvglVersion}`,
                widget
            )
        );
    }
}

////////////////////////////////////////////////////////////////////////////////

export function getTabview(widget: ZexWidget) {
    const parentChildren = getParent(widget) as ZexWidget[];
    const parentWidget = getParent(parentChildren);
    if (
        parentWidget instanceof ProjectEditor.ZexTabviewWidgetClass ||
        parentWidget instanceof ProjectEditor.ZexV3TabviewWidgetClass
    ) {
        return parentWidget;
    }
    return undefined;
}

export function getDropdown(widget: ZexWidget) {
    const parentChildren = getParent(widget) as ZexWidget[];
    const parentWidget = getParent(parentChildren);
    if (
        parentWidget instanceof ProjectEditor.ZexDropdownWidgetClass ||
        parentWidget instanceof ProjectEditor.ZexV3DropdownWidgetClass
    ) {
        return parentWidget;
    }
    return undefined;
}

export function isGeometryControlledByParent(widget: ZexWidget) {
    if (
        getDropdown(widget) ||
        getTabview(widget) ||
        getListParent(widget) ||
        widget instanceof ProjectEditor.ZexTabWidgetClass ||
        widget instanceof ProjectEditor.ZexV3TabWidgetClass
    ) {
        return true;
    }
    return false;
}

/** 画布上由自绘渲染器画的控件：这里的占位对象保持尺寸但全透明，免得和自绘重影 */
export function hideSelfDrawnProxy(code: {
    pageRuntime?: ZexPageRuntime;
    callObjectFunction: (func: string, ...args: any[]) => any;
}) {
    if (code.pageRuntime && !code.pageRuntime.isStylesPreview) {
        // 透明度 0：画不出来，但尺寸还在 —— 画布上照样能点选，选中框大小也对得上
        code.callObjectFunction("lv_obj_set_style_opa", 0, 0);
    }
}
