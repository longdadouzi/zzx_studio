import React from "react";
import { makeObservable, observable } from "mobx";

import {
    ClassInfo,
    EezObject,
    EnumItem,
    IEezObject,
    IMessage,
    MessageType,
    PropertyType,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { ActionComponent } from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_KEY_LIST_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { Message } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { ProjectType } from "project-editor/project/project";
import { getKeyEnumItemsWith, zzxKeyName } from "project-editor/zzx/key-defs";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

/** 键位：键码从下拉框里选，显示名自动带出（也可以自己改）。 */
export class ZzxKeyEntry extends EezObject {
    code: string;
    name: string;

    static classInfo: ClassInfo = {
        label: (object: ZzxKeyEntry) =>
            object.name || zzxKeyName(Number(object.code)),

        properties: [
            {
                name: "code",
                displayName: _("zzx.keyList.code", "Key"),
                type: PropertyType.Enum,
                enumItems: (object: ZzxKeyEntry): EnumItem[] =>
                    getKeyEnumItemsWith(Number(object.code)),
                enumGroupSeparator: " / ",
                enumDisallowUndefined: false
            },
            {
                name: "name",
                displayName: _("zzx.keyList.name", "Name"),
                type: PropertyType.String
            }
        ],

        defaultValue: {
            code: "65",
            name: "A"
        },

        beforeLoadHook: (object: IEezObject, jsObject: any) => {
            if (jsObject.code !== undefined) jsObject.code = String(jsObject.code);
        },

        updateObjectValueHook: (object: ZzxKeyEntry, values: any) => {
            if (values.code !== undefined) {
                values.name = zzxKeyName(Number(values.code));
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            code: observable,
            name: observable
        });
    }
}

registerClass("ZzxKeyEntry", ZzxKeyEntry);

////////////////////////////////////////////////////////////////////////////////

/** 按键列表：事件源。一个键一个输出端口，端口号 = 键在列表里的下标。 */
export class KeyListActionComponent extends ActionComponent {
    keys: ZzxKeyEntry[];

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_KEY_LIST_ACTION,
        componentPaletteGroupName: "!2ZZX",
        componentPaletteLabel: _("zzx.keyList", "Key list"),
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        properties: [
            {
                name: "keys",
                displayName: _("zzx.keyList.keys", "Keys"),
                type: PropertyType.Array,
                typeClass: ZzxKeyEntry,
                propertyGridGroup: specificGroup,
                defaultValue: []
            }
        ],

        check: (object: KeyListActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(object);
            if (!flow) return;

            let count = 0;
            for (const component of flow.components) {
                if (component instanceof KeyListActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zzx.keyList.onlyOne", "Only one key list per page"),
                        object
                    )
                );
            }

            const codes = new Set<number>();
            for (const key of object.keys ?? []) {
                const code = Number(key.code);
                if (codes.has(code)) {
                    messages.push(
                        new Message(
                            MessageType.WARNING,
                            _("zzx.keyList.duplicate", "Duplicate key code"),
                            object
                        )
                    );
                    break;
                }
                codes.add(code);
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
                <rect x="2" y="6" width="20" height="12" rx="2"></rect>
                <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"></path>
            </svg>
        ),
        componentHeaderColor: "#A6BBCF",

        defaultValue: {
            keys: []
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            keys: observable
        });
    }

    getOutputs() {
        const outputs = (this.keys ?? []).map(key => ({
            name: `@key:${key.code}`,
            displayName: key.name || zzxKeyName(Number(key.code)),
            type: "null" as ValueType,
            isSequenceOutput: true,
            isOptionalOutput: false
        }));

        return [...outputs, ...super.getOutputs()];
    }

    getBody(flowContext: IFlowContext): React.ReactNode {
        const count = (this.keys ?? []).length;
        return (
            <div className="body">
                <pre>{`${count} ${_("zzx.keyList.keys", "keys")}`}</pre>
            </div>
        );
    }
}

registerClass("KeyListActionComponent", KeyListActionComponent);
