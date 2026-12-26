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
import { COMPONENT_TYPE_EVENT_TRIGGER_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { propertyNotSetMessage } from "project-editor/store";
import { getZexWidgetTargets } from "project-editor/zex/widget-common";
import { _ } from "eez-studio-shared/i18n";
import { ZEX_ICON_EVENT_TRIGGER } from "project-editor/zex/action-icons";

////////////////////////////////////////////////////////////////////////////////

/** 触发器监听的事件；取值和打包端 action_event_kind() 一一对应 */
export type ZexTriggerEvent =
    | "clicked"
    | "pressed"
    | "released"
    | "longClicked"
    | "keyPressed";

////////////////////////////////////////////////////////////////////////////////

/** 事件触发器：控件上的事件来了，往动作图投一次。
 *  它是源头，没有输入端口，只有一个 @seqout 输出端口。 */
export class EventTriggerActionComponent extends ActionComponent {
    target: string;
    event: ZexTriggerEvent;

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_EVENT_TRIGGER_ACTION,
        componentPaletteGroupName: "!2ZEX",
        componentPaletteLabel: _("zex.eventTrigger", "Event Trigger"),
        // 不再进动作面板：控件的事件直接是控件自己的输出端口
        enabledInComponentPalette: () => false,

        properties: [
            {
                name: "target",
                displayName: _("zex.eventTrigger.target", "Target widget"),
                type: PropertyType.Enum,
                enumItems: (object: EventTriggerActionComponent): EnumItem[] =>
                    getZexWidgetTargets(object, "").map(target => ({
                        id: target.id,
                        label: target.label
                    })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "event",
                displayName: _("zex.eventTrigger.event", "Event"),
                type: PropertyType.Enum,
                enumItems: (): EnumItem[] => [
                    {
                        id: "clicked",
                        label: _("zex.eventTrigger.clicked", "Click")
                    },
                    {
                        id: "pressed",
                        label: _("zex.eventTrigger.pressed", "Press")
                    },
                    {
                        id: "released",
                        label: _("zex.eventTrigger.released", "Release")
                    },
                    {
                        id: "longClicked",
                        label: _("zex.eventTrigger.longClicked", "Long click")
                    },
                    {
                        id: "keyPressed",
                        label: _("zex.event.keyPressed", "Key press")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            }
        ],

        check: (object: EventTriggerActionComponent, messages: IMessage[]) => {
            if (!object.target) {
                messages.push(propertyNotSetMessage(object, "target"));
            }
        },

        icon: ZEX_ICON_EVENT_TRIGGER,
        componentHeaderColor: "#A6BBCF",

        defaultValue: {
            event: "clicked"
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            target: observable,
            event: observable
        });
    }

    getOutputs() {
        return [
            {
                name: "@seqout",
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            ...super.getOutputs()
        ];
    }

    getBody(flowContext: IFlowContext): React.ReactNode {
        return (
            <div className="body">
                <pre>
                    {this.target || "-"} {this.event}
                </pre>
            </div>
        );
    }
}

registerClass("EventTriggerActionComponent", EventTriggerActionComponent);
