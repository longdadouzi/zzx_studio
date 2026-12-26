import React from "react";
import { makeObservable, observable } from "mobx";

import {
    ClassInfo,
    EnumItem,
    EezObject,
    IEezObject,
    IMessage,
    MessageType,
    PropertyType,
    getParent,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import {
    ActionComponent,
    ComponentInput,
    ComponentOutput
} from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_SEND_DATA_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { Message, createObject } from "project-editor/store";
import type { ProjectStore } from "project-editor/store";
import { ProjectType } from "project-editor/project/project";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { _ } from "eez-studio-shared/i18n";
import { ZEX_ICON_SEND_DATA } from "project-editor/zex/action-icons";
import { currentFlowHasSource } from "project-editor/zex/source-limit";
import {
    SEND_DATA_PORT_PREFIX,
    makeDataPortName
} from "project-editor/zex/data-action-ports";
import {
    getZexCommandTargets,
    isZexBuiltinCommandRef,
    pickZexCommand,
    zexCommandDirectionMatches
} from "project-editor/features/zex-commands/zex-commands";

////////////////////////////////////////////////////////////////////////////////

export class ZexV3SendDataCommand extends EezObject {
    command: string;
    portName: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "command",
                displayName: _("zex.dataCommand.command", "Command"),
                type: PropertyType.Enum,
                enumItems: (object: ZexV3SendDataCommand): EnumItem[] =>
                    getZexCommandTargets(object, "output"),
                enumDisallowUndefined: true
            },
            {
                name: "portName",
                displayName: _("zex.dataCommand.portName", "Port"),
                type: PropertyType.String
            }
        ],

        listLabel: (object: ZexV3SendDataCommand, collapsed: boolean) =>
            collapsed ? object.command || object.portName || "" : "",

        defaultValue: {},

        // 新加一项就自动挑一条还没用过的输出指令，端口名跟着指令名走
        newItem: async (parent: IEezObject) => {
            const projectStore = ProjectEditor.getProjectStore(parent);
            const siblings = (parent as any[]) || [];
            const usedCommands = new Set<string>(
                siblings.map(item => item.command).filter(Boolean)
            );
            const usedPorts = new Set<string>(
                siblings.map(item => item.portName).filter(Boolean)
            );
            const command = pickZexCommand(
                projectStore?.project as any,
                "output",
                usedCommands
            );
            const portName = makeDataPortName(
                SEND_DATA_PORT_PREFIX,
                command,
                siblings.length,
                usedPorts
            );
            return createObject<ZexV3SendDataCommand>(
                projectStore,
                { command, portName },
                ZexV3SendDataCommand
            );
        },

        // 端口名改了，连到它上面的线跟着改
        updateObjectValueHook: (object: ZexV3SendDataCommand, values: any) => {
            if (
                values.portName != undefined &&
                object.portName != values.portName
            ) {
                const component = ProjectEditor.getComponent(object);
                if (component) {
                    ProjectEditor.getFlow(component).rerouteConnectionLinesInput(
                        component,
                        object.portName,
                        values.portName
                    );
                }
            }
        },

        // 指令没了，挂在它上面的线也删掉
        deleteObjectRefHook: (object: ZexV3SendDataCommand) => {
            const component = ProjectEditor.getComponent(object);
            if (component) {
                ProjectEditor.getFlow(component).deleteConnectionLinesToInput(
                    component,
                    object.portName
                );
            }
        },

        check: (object: ZexV3SendDataCommand, messages: IMessage[]) => {
            if (!object.command) {
                messages.push(
                    new Message(MessageType.ERROR, "Command is not set", object)
                );
            } else {
                // 指令是按名字引用的：工程里改名或删掉后这里要报出来
                let defined = isZexBuiltinCommandRef(object.command);
                if (!defined) {
                    try {
                        const commands =
                            ProjectEditor.getProject(object)?.zexCommands
                                ?.commands || [];
                        defined = commands.some(
                            (command: any) =>
                                command?.name == object.command &&
                                zexCommandDirectionMatches(
                                    command.direction,
                                    "output"
                                )
                        );
                    } catch (err) {}
                }

                if (!defined) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            `Command "${object.command}" is not defined`,
                            object
                        )
                    );
                }
            }

            if (!object.portName) {
                messages.push(
                    new Message(MessageType.ERROR, "Port name is not set", object)
                );
                return;
            }

            const siblings = getParent(object) as ZexV3SendDataCommand[];
            if (
                siblings.some(
                    other =>
                        other !== object && other.portName == object.portName
                )
            ) {
                messages.push(
                    new Message(
                        MessageType.ERROR,
                        `Port "${object.portName}" is already used`,
                        object
                    )
                );
            }
        }
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            command: observable,
            portName: observable
        });
    }
}

registerClass("ZexV3SendDataCommand", ZexV3SendDataCommand);

////////////////////////////////////////////////////////////////////////////////

/** 发送数据：每页一个。每条指令一个触发口，触发哪个口就发哪条指令。 */
export class ZexV3SendDataActionComponent extends ActionComponent {
    commands: ZexV3SendDataCommand[];

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_SEND_DATA_ACTION,
        componentPaletteGroupName: "!2ZEX",
        componentPaletteLabel: _("zex.sendData", "Send Data"),
        // 一页一个就够：指令都加在这一个组件里
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZEX_V3 &&
            !currentFlowHasSource(projectStore, ZexV3SendDataActionComponent),

        properties: [
            {
                name: "commands",
                displayName: _("zex.sendData.commands", "Commands"),
                type: PropertyType.Array,
                typeClass: ZexV3SendDataCommand,
                propertyGridGroup: specificGroup,
                partOfNavigation: false,
                enumerable: false,
                defaultValue: []
            }
        ],

        icon: ZEX_ICON_SEND_DATA,
        componentHeaderColor: "#A6BBCF",

        // 老工程里的指令条目没有端口名：按指令名补一个，连线就对上了
        beforeLoadHook: (object: IEezObject, jsObject: any) => {
            if (!Array.isArray(jsObject.commands)) {
                return;
            }
            const used = new Set<string>();
            for (let i = 0; i < jsObject.commands.length; ++i) {
                const command = jsObject.commands[i];
                if (!command) {
                    continue;
                }
                if (!command.portName) {
                    command.portName = makeDataPortName(
                        SEND_DATA_PORT_PREFIX,
                        command.command || "",
                        i,
                        used
                    );
                } else {
                    used.add(command.portName);
                }
            }
        },

        // 复制粘贴能绕过面板限制，这里再报一次
        check: (component: ZexV3SendDataActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(component);
            if (!flow) return;

            let count = 0;
            for (const c of flow.components) {
                if (c instanceof ZexV3SendDataActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zex.sendData.onlyOne", "Only one send data per page"),
                        component
                    )
                );
            }
        },

        defaultValue: {
            commands: []
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            commands: observable
        });
    }

    // 每条指令一个输入口：连到哪个口就触发发那条指令
    getInputs(): ComponentInput[] {
        return [
            ...(this.commands || [])
                .filter(command => !!command.portName)
                .map((command, i) => ({
                    name: command.portName,
                    displayName: command.command || "#" + (i + 1),
                    type: "any" as ValueType,
                    isSequenceInput: true,
                    isOptionalInput: false
                })),
            ...super.getInputs()
        ];
    }

    // 指令发完往下游走一次；不接也不报错
    getOutputs(): ComponentOutput[] {
        return [
            {
                name: "@seqout",
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: true
            },
            ...super.getOutputs()
        ];
    }

    getBody(flowContext: IFlowContext): React.ReactNode {
        return (
            <div className="body">
                {this.commands.map((item, i) => (
                    <pre key={i}>
                        {`#${i + 1} `}
                        {item.command}
                    </pre>
                ))}
            </div>
        );
    }
}

registerClass("ZexV3SendDataActionComponent", ZexV3SendDataActionComponent);
