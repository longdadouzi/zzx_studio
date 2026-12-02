import React from "react";
import { makeObservable, observable } from "mobx";

import {
    EnumItem,
    IMessage,
    PropertyType,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { ActionComponent } from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_SET_VALUE_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { ProjectType } from "project-editor/project/project";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { propertyNotSetMessage } from "project-editor/store";
import { getZzxWidgetTargets } from "project-editor/zzx/widget-common";
import { getComponentName } from "project-editor/flow/components/components-registry";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

export type ZzxSetValueTargetType = "variable" | "widget";

interface ISetValueTarget {
    id: string;
    label: string;
}

/** 变量目标：本页局部变量优先，再列全局变量（同名以局部为准，和打包端 resolve_var 一致） */
function getVariableTargets(object: SetValueActionComponent): ISetValueTarget[] {
    const result: ISetValueTarget[] = [];
    const used = new Set<string>();

    const page = ProjectEditor.getPage(object);
    const locals = (page as any)?.localVariables || [];
    for (const variable of locals) {
        if (variable?.name && !used.has(variable.name)) {
            used.add(variable.name);
            result.push({ id: variable.name, label: variable.name });
        }
    }

    const project = ProjectEditor.getProject(object);
    const globals = project?.variables?.globalVariables || [];
    for (const variable of globals) {
        if (variable?.name && !used.has(variable.name)) {
            used.add(variable.name);
            result.push({ id: variable.name, label: variable.name });
        }
    }

    return result;
}

// 能接数值的控件：运行时按控件自己的 type_id 分派到对应的 setter
// Label 把数转成文字，Arc/Bar/Slider/Meter 收数值，Switch/Checkbox 收 0 或非 0，
// Roller/Dropdown 收选中下标
const VALUE_WIDGET_TYPES = new Set([
    "ZzxLabel",
    "ZzxArc",
    "ZzxBar",
    "ZzxSlider",
    "ZzxSwitch",
    "ZzxRoller",
    "ZzxDropdown",
    "ZzxMeter",
    "ZzxCheckbox"
]);

function getWidgetTargets(object: SetValueActionComponent): ISetValueTarget[] {
    const result: ISetValueTarget[] = [];

    for (const target of getZzxWidgetTargets(object, "")) {
        const typeName = getComponentName(target.widget.type);
        if (!VALUE_WIDGET_TYPES.has(typeName)) continue;

        result.push({
            id: target.id,
            label: target.label.startsWith(typeName)
                ? target.label
                : `${typeName} ${target.label}`
        });
    }

    return result;
}

////////////////////////////////////////////////////////////////////////////////

export class SetValueActionComponent extends ActionComponent {
    targetType: ZzxSetValueTargetType;
    target: string;

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_SET_VALUE_ACTION,
        componentPaletteGroupName: "!2ZZX",
        componentPaletteLabel: _("zzx.setValue", "Set Value"),
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        properties: [
            {
                name: "targetType",
                displayName: _("zzx.setValue.targetType", "Target type"),
                type: PropertyType.Enum,
                enumItems: (): EnumItem[] => [
                    {
                        id: "variable",
                        label: _("zzx.setValue.variable", "Variable")
                    },
                    {
                        id: "widget",
                        label: _("zzx.setValue.widget", "Widget")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "target",
                displayName: _("zzx.setValue.target", "Target"),
                type: PropertyType.Enum,
                enumItems: (object: SetValueActionComponent): EnumItem[] =>
                    (object.targetType === "widget"
                        ? getWidgetTargets(object)
                        : getVariableTargets(object)
                    ).map(target => ({
                        id: target.id,
                        label: target.label
                    })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            }
        ],

        check: (object: SetValueActionComponent, messages: IMessage[]) => {
            if (!object.target) {
                messages.push(propertyNotSetMessage(object, "target"));
            }
        },

        icon: (
            <svg
                viewBox="0 0 24 24"
                strokeWidth="2"
                stroke="currentColor"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
                <path d="M3 12h9"></path>
                <path d="M9 8l4 4-4 4"></path>
                <rect x="15" y="7" width="6" height="10" rx="1"></rect>
            </svg>
        ),
        componentHeaderColor: "#A6BBCF",

        defaultValue: {
            targetType: "variable"
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            targetType: observable,
            target: observable
        });
    }

    getInputs() {
        return [
            {
                name: "@seqin",
                type: "any" as ValueType,
                isSequenceInput: true,
                isOptionalInput: false
            },
            ...super.getInputs()
        ];
    }

    getBody(flowContext: IFlowContext): React.ReactNode {
        return (
            <div className="body">
                <pre>{this.target || "-"}</pre>
            </div>
        );
    }
}

registerClass("SetValueActionComponent", SetValueActionComponent);
