import {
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
import type { ZzxWidget } from "project-editor/zzx/widgets";
import type { ZzxPageRuntime } from "project-editor/zzx/page-runtime";
import { evalConstantExpression } from "project-editor/flow/expression";

export function getCode<T extends string>(
    arr: T[],
    keyToCode: { [key in T]: number }
) {
    return arr.reduce((code, el) => code | keyToCode[el], 0) >>> 0;
}

export function getExpressionPropertyData(
    runtime: ZzxPageRuntime,
    widget: ZzxWidget,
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
    runtime: ZzxPageRuntime,
    widget: ZzxWidget,
    expr: string
) {
    if (runtime instanceof ProjectEditor.ZzxPageEditorRuntimeClass) {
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

export function getFlowStateAddressIndex(runtime: ZzxPageRuntime) {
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

export function getTabview(widget: ZzxWidget) {
    const parentChildren = getParent(widget) as ZzxWidget[];
    const parentWidget = getParent(parentChildren);
    if (parentWidget instanceof ProjectEditor.ZzxTabviewWidgetClass) {
        return parentWidget;
    }
    return undefined;
}

export function getDropdown(widget: ZzxWidget) {
    const parentChildren = getParent(widget) as ZzxWidget[];
    const parentWidget = getParent(parentChildren);
    if (parentWidget instanceof ProjectEditor.ZzxDropdownWidgetClass) {
        return parentWidget;
    }
    return undefined;
}

export function isGeometryControlledByParent(widget: ZzxWidget) {
    if (
        getDropdown(widget) ||
        getTabview(widget) ||
        widget instanceof ProjectEditor.ZzxTabWidgetClass
    ) {
        return true;
    }
    return false;
}
