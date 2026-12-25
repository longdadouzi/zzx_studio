import {
    EnumItem,
    getParent,
    IEezObject,
    PropertyType,
    WidgetEvents,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";
import { EventHandler } from "project-editor/flow/component";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { createObject } from "project-editor/store";
import { showGenericDialog } from "eez-studio-ui/generic-dialog";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

////////////////////////////////////////////////////////////////////////////////

/** 控件能有的事件；取值和打包端 action_event_kind_exact() 一一对应 */
export const ZZX_EVENTS = {
    clicked: { code: 1, paramExpressionType: "event" },
    pressed: { code: 2, paramExpressionType: "event" },
    released: { code: 3, paramExpressionType: "event" },
    longClicked: { code: 4, paramExpressionType: "event" },
    keyPressed: { code: 5, paramExpressionType: "event" }
} as WidgetEvents;

/** 键盘类控件没有「按下」那一档：它跟「按键」撞同一个 ZZX 事件，挂两个会两头都触发 */
const ZZX_KEYBOARD_EVENTS = {
    clicked: { code: 1, paramExpressionType: "event" },
    released: { code: 3, paramExpressionType: "event" },
    longClicked: { code: 4, paramExpressionType: "event" },
    keyPressed: { code: 5, paramExpressionType: "event" }
} as WidgetEvents;

function isKeyboardWidget(widget: IEezObject | undefined) {
    const type = (widget as any)?.type;
    return (
        type === "ZzxKeyboardWidget" ||
        type === "ZzxNumberKbdWidget" ||
        type === "ZzxV3KeyboardWidget" ||
        type === "ZzxV3NumberKbdWidget"
    );
}

/** 这个控件能选的事件 */
export function getZzxEvents(widget: IEezObject | undefined): WidgetEvents {
    return isKeyboardWidget(widget) ? ZZX_KEYBOARD_EVENTS : ZZX_EVENTS;
}

function getZzxEventLabel(event: string) {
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
    return event;
}

/** 事件下拉的一项 */
export interface ZzxEventItem {
    id: string;
    label: string;
}

/** 还没用上的事件（同名事件不能重复加） */
function getZzxEventEnumItems(
    eventHandlers: ZzxEventHandler[],
    current?: ZzxEventHandler
): ZzxEventItem[] {
    const widget = current
        ? ProjectEditor.getWidget(current)
        : ProjectEditor.getWidget(getParent(eventHandlers) as IEezObject);

    const used = eventHandlers
        .filter(eh => eh !== current)
        .map(eh => eh.eventName);

    return Object.keys(getZzxEvents(widget))
        .filter(event => used.indexOf(event) == -1)
        .map(event => ({
            id: event,
            label: getZzxEventLabel(event)
        }));
}

////////////////////////////////////////////////////////////////////////////////

/** 控件上的一条事件：加上去，控件右边就多一个输出点，从那儿往动作组件拉线 */
export class ZzxEventHandler extends EventHandler {
    uploadToMcu: boolean;

    override makeEditable() {
        super.makeEditable();

        (this as any).uploadToMcu = undefined;

        makeObservable(this, {
            uploadToMcu: observable
        });
    }

    static classInfo = makeDerivedClassInfo(EventHandler.classInfo, {
        label: () => "ZZX Event",
        properties: [
            {
                name: "eventName",
                displayName: _("zzx.event.name", "Event"),
                type: PropertyType.Enum,
                enumItems: (eventHandler: ZzxEventHandler): EnumItem[] =>
                    getZzxEventEnumItems(
                        getParent(eventHandler) as ZzxEventHandler[],
                        eventHandler
                    ),                enumDisallowUndefined: true
            },
            {
                // ZZX 只有 flow 一档：事件就是控件的一个输出端口
                name: "handlerType",
                type: PropertyType.Enum,
                enumItems: [{ id: "flow", label: "Flow" }],
                enumDisallowUndefined: true,
                hideInPropertyGrid: () => true
            },
            {
                name: "action",
                type: PropertyType.ObjectReference,
                referencedObjectCollectionPath: "actions",
                hideInPropertyGrid: () => true
            },
            {
                name: "userData",
                type: PropertyType.Number,
                hideInPropertyGrid: () => true
            },
            {
                name: "uploadToMcu",
                displayName: _("zzx.event.uploadToMcu", "Send to MCU"),
                type: PropertyType.Boolean,
                defaultValue: false
            }
        ],
        listLabel: (eventHandler: ZzxEventHandler) =>
            eventHandler.uploadToMcu
                ? `${eventHandler.eventName} → MCU`
                : eventHandler.eventName,
        newItem: async (eventHandlers: ZzxEventHandler[]) => {
            const project = ProjectEditor.getProject(eventHandlers);

            const result = await showGenericDialog({
                dialogDefinition: {
                    title: _("zzx.event.new", "New Event"),
                    fields: [
                        {
                            name: "eventName",
                            displayName: _("zzx.event.name", "Event"),
                            type: "enum",
                            enumItems: (values: any) =>
                                getZzxEventEnumItems(eventHandlers, values)
                        }
                    ]
                },
                values: {},
                dialogContext: project,
                modal: true,
                backdrop: "static"
            });

            return createObject<ZzxEventHandler>(
                project._store,
                {
                    eventName: result.values.eventName,
                    handlerType: "flow",
                    action: "",
                    userData: 0,
                    uploadToMcu: false
                },
                ZzxEventHandler
            );
        }
    });
}

registerClass("ZzxEventHandler", ZzxEventHandler);
