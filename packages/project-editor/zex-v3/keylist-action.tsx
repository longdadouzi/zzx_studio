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
import { getKeyEnumItemsWith, zexKeyLabel } from "project-editor/zex/key-defs";
import { _ } from "eez-studio-shared/i18n";
import { ZEX_ICON_KEY_LIST } from "project-editor/zex/action-icons";
import { currentFlowHasSource } from "project-editor/zex/source-limit";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////

/** 键位：下拉框选键，显示的是「显示名=码值」。下位机按码值匹配，名字不作数。 */
export class ZexV3KeyEntry extends EezObject {
    code: string;

    static classInfo: ClassInfo = {
        label: (object: ZexV3KeyEntry) => zexKeyLabel(Number(object.code)),

        properties: [
            {
                name: "code",
                displayName: _("zex.keyList.code", "Key"),
                type: PropertyType.Enum,
                enumItems: (object: ZexV3KeyEntry): EnumItem[] =>
                    getKeyEnumItemsWith(Number(object.code)),
                enumGroupSeparator: " / ",
                enumDisallowUndefined: false
            }
        ],

        defaultValue: {
            code: "65"
        },

        beforeLoadHook: (object: IEezObject, jsObject: any) => {
            if (jsObject.code !== undefined) jsObject.code = String(jsObject.code);
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            code: observable
        });
    }
}

registerClass("ZexV3KeyEntry", ZexV3KeyEntry);

////////////////////////////////////////////////////////////////////////////////

/** 按键列表：事件源。一个键一个输出端口，端口号 = 键在列表里的下标。 */
export class ZexV3KeyListActionComponent extends ActionComponent {
    keys: ZexV3KeyEntry[];

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_KEY_LIST_ACTION,
        componentPaletteGroupName: "!2ZEX",
        componentPaletteLabel: _("zex.keyList", "Key list"),
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZEX_V3 &&
            !currentFlowHasSource(projectStore, ZexV3KeyListActionComponent),

        properties: [
            {
                name: "keys",
                displayName: _("zex.keyList.keys", "Keys"),
                type: PropertyType.Array,
                typeClass: ZexV3KeyEntry,
                propertyGridGroup: specificGroup,
                defaultValue: []
            }
        ],

        check: (object: ZexV3KeyListActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(object);
            if (!flow) return;

            let count = 0;
            for (const component of flow.components) {
                if (component instanceof ZexV3KeyListActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zex.keyList.onlyOne", "Only one key list per page"),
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
                            _("zex.keyList.duplicate", "Duplicate key code"),
                            object
                        )
                    );
                    break;
                }
                codes.add(code);
            }
        },

        icon: ZEX_ICON_KEY_LIST,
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
            displayName: zexKeyLabel(Number(key.code)),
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
                <pre>{`${count} ${_("zex.keyList.keys", "keys")}`}</pre>
            </div>
        );
    }
}

registerClass("ZexV3KeyListActionComponent", ZexV3KeyListActionComponent);
