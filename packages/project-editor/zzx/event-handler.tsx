import { makeObservable, observable } from "mobx";

import {
    ClassInfo,
    EnumItem,
    EezObject,
    IEezObject,
    IMessage,
    PropertyType,
    registerClass
} from "project-editor/core/object";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { propertyNotSetMessage } from "project-editor/store";
import { getComponentName } from "project-editor/flow/components/components-registry";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

/** 控件能有的事件；取值和打包端 action_event_kind_exact() 一一对应 */
export type ZzxEventName =
    | "clicked"
    | "pressed"
    | "released"
    | "longClicked"
    | "keyPressed";

const COMMON_EVENTS: ZzxEventName[] = [
    "clicked",
    "pressed",
    "released",
    "longClicked"
];

/** 键盘类控件只有「按键」这一档：它按下时发的也是 PRESSED */
const KEYBOARD_EVENTS: ZzxEventName[] = ["keyPressed"];

function getZzxEventLabel(event: ZzxEventName) {
    switch (event) {
        case "clicked":
            return _("zzx.event.clicked", "Click");
        case "pressed":
            return _("zzx.event.pressed", "Press");
        case "released":
            return _("zzx.event.released", "Release");
        case "longClicked":
            return _("zzx.event.longClicked", "Long click");
        case "keyPressed":
            return _("zzx.event.keyPressed", "Key press");
    }
}

function isKeyboardWidget(widget: IEezObject | undefined) {
    const type = (widget as any)?.type;
    return type === "ZzxKeyboardWidget" || type === "ZzxNumberKbdWidget";
}

/** 这个控件能选的事件 */
export function getZzxEventItems(widget: IEezObject | undefined): EnumItem[] {
    const events = isKeyboardWidget(widget) ? KEYBOARD_EVENTS : COMMON_EVENTS;
    return events.map(event => ({
        id: event,
        label: getZzxEventLabel(event)
    }));
}

////////////////////////////////////////////////////////////////////////////////

export interface ZzxActionComponentTarget {
    /** 动作组件的 objID：打包端靠它在本页里找到目标 */
    id: string;
    label: string;
    inputs: string[];
}

/** 同页的动作组件：事件来了就叫醒它 */
export function getZzxActionComponentTargets(
    object: IEezObject
): ZzxActionComponentTarget[] {
    const page = ProjectEditor.getPage(object);
    if (!page) {
        return [];
    }

    const result: ZzxActionComponentTarget[] = [];

    for (const component of page.components) {
        if (!(component instanceof ProjectEditor.ActionComponentClass)) {
            continue;
        }

        const inputs = component
            .getInputs()
            .map(input => input.name)
            .filter((name, index, all) => all.indexOf(name) == index);

        if (inputs.length == 0) {
            continue;   /* 触发器是源头，没有输入端口，当不了目标 */
        }

        const name = getComponentName(component.type);
        const description = (component as any).description;

        result.push({
            id: component.objID,
            label: description
                ? `${name} ${description} [${component.objID.substr(0, 8)}]`
                : `${name} [${component.objID.substr(0, 8)}]`,
            inputs
        });
    }

    return result;
}

/** 目标动作组件上的输入端口 */
export function getZzxActionComponentInputs(
    object: IEezObject,
    targetObjID: string
): EnumItem[] {
    const target = getZzxActionComponentTargets(object).find(
        t => t.id == targetObjID
    );
    if (!target) {
        return [];
    }
    return target.inputs.map(name => ({ id: name, label: name }));
}

////////////////////////////////////////////////////////////////////////////////

/** 控件上的一条事件：事件来了，往动作图投一次
 *  改控件的值走 ZZX 动作，控件的事件只负责把动作图叫醒。 */
export class ZzxEventHandler extends EezObject {
    eventName: ZzxEventName;
    target: string;   /* 目标动作组件的 objID */
    input: string;    /* 目标组件上的输入端口名 */

    static classInfo: ClassInfo = {
        label: () => "ZZX Event",
        properties: [
            {
                name: "eventName",
                displayName: _("zzx.event.name", "Event"),
                type: PropertyType.Enum,
                enumItems: (eventHandler: ZzxEventHandler): EnumItem[] =>
                    getZzxEventItems(ProjectEditor.getWidget(eventHandler)),
                enumDisallowUndefined: true
            },
            {
                name: "target",
                displayName: _("zzx.event.target", "Target component"),
                type: PropertyType.Enum,
                enumItems: (eventHandler: ZzxEventHandler): EnumItem[] =>
                    getZzxActionComponentTargets(eventHandler).map(target => ({
                        id: target.id,
                        label: target.label
                    })),
                enumDisallowUndefined: true
            },
            {
                name: "input",
                displayName: _("zzx.event.input", "Input port"),
                type: PropertyType.Enum,
                enumItems: (eventHandler: ZzxEventHandler): EnumItem[] =>
                    getZzxActionComponentInputs(eventHandler, eventHandler.target),
                enumDisallowUndefined: true
            }
        ],
        listLabel: (eventHandler: ZzxEventHandler, collapsed) =>
            collapsed
                ? `${eventHandler.eventName} → ${eventHandler.target}`
                : `${eventHandler.eventName}`,
        check: (eventHandler: ZzxEventHandler, messages: IMessage[]) => {
            if (!eventHandler.eventName) {
                messages.push(propertyNotSetMessage(eventHandler, "eventName"));
            }
            if (!eventHandler.target) {
                messages.push(propertyNotSetMessage(eventHandler, "target"));
            }
        },
        defaultValue: {
            eventName: "clicked",
            target: "",
            input: "@seqin"
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            eventName: observable,
            target: observable,
            input: observable
        });
    }
}

registerClass("ZzxEventHandler", ZzxEventHandler);
