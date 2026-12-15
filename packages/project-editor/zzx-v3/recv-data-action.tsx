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
    ComponentOutput
} from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_RECV_DATA_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { Message, createObject } from "project-editor/store";
import type { ProjectStore } from "project-editor/store";
import { ProjectType } from "project-editor/project/project";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { _ } from "eez-studio-shared/i18n";
import { ZZX_ICON_RECV_DATA } from "project-editor/zzx/action-icons";
import { currentFlowHasSource } from "project-editor/zzx/source-limit";
import {
    RECV_DATA_PORT_PREFIX,
    makeDataPortName
} from "project-editor/zzx/data-action-ports";
import {
    getZzxCommandTargets,
    isZzxBuiltinCommandRef,
    pickZzxCommand,
    zzxCommandDirectionMatches
} from "project-editor/features/zzx-commands/zzx-commands";

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3RecvDataCommand extends EezObject {
    command: string;
    portName: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "command",
                displayName: _("zzx.dataCommand.command", "Command"),
                type: PropertyType.Enum,
                enumItems: (object: ZzxV3RecvDataCommand): EnumItem[] =>
                    getZzxCommandTargets(object, "input"),
                enumDisallowUndefined: true
            },
            {
                name: "portName",
                displayName: _("zzx.dataCommand.portName", "Port"),
                type: PropertyType.String
            }
        ],

        listLabel: (object: ZzxV3RecvDataCommand, collapsed: boolean) =>
            collapsed ? object.command || object.portName || "" : "",

        defaultValue: {},

        // 新加一项就自动挑一条还没用过的输入指令，端口名跟着指令名走
        newItem: async (parent: IEezObject) => {
            const projectStore = ProjectEditor.getProjectStore(parent);
            const siblings = (parent as any[]) || [];
            const usedCommands = new Set<string>(
                siblings.map(item => item.command).filter(Boolean)
            );
            const usedPorts = new Set<string>(
                siblings.map(item => item.portName).filter(Boolean)
            );
            const command = pickZzxCommand(
                projectStore?.project as any,
                "input",
                usedCommands
            );
            const portName = makeDataPortName(
                RECV_DATA_PORT_PREFIX,
                command,
                siblings.length,
                usedPorts
            );
            return createObject<ZzxV3RecvDataCommand>(
                projectStore,
                { command, portName },
                ZzxV3RecvDataCommand
            );
        },

        // 端口名改了，连到它上面的线跟着改
        updateObjectValueHook: (object: ZzxV3RecvDataCommand, values: any) => {
            if (
                values.portName != undefined &&
                object.portName != values.portName
            ) {
                const component = ProjectEditor.getComponent(object);
                if (component) {
                    ProjectEditor.getFlow(component).rerouteConnectionLinesOutput(
                        component,
                        object.portName,
                        values.portName
                    );
                }
            }
        },

        // 指令没了，挂在它上面的线也删掉
        deleteObjectRefHook: (object: ZzxV3RecvDataCommand) => {
            const component = ProjectEditor.getComponent(object);
            if (component) {
                ProjectEditor.getFlow(component).deleteConnectionLinesFromOutput(
                    component,
                    object.portName
                );
            }
        },

        check: (object: ZzxV3RecvDataCommand, messages: IMessage[]) => {
            if (!object.command) {
                messages.push(
                    new Message(MessageType.ERROR, "Command is not set", object)
                );
            } else {
                // 指令是按名字引用的：工程里改名或删掉后这里要报出来
                let defined = isZzxBuiltinCommandRef(object.command);
                if (!defined) {
                    try {
                        const commands =
                            ProjectEditor.getProject(object)?.zzxCommands
                                ?.commands || [];
                        defined = commands.some(
                            (command: any) =>
                                command?.name == object.command &&
                                zzxCommandDirectionMatches(
                                    command.direction,
                                    "input"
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

            const siblings = getParent(object) as ZzxV3RecvDataCommand[];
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

registerClass("ZzxV3RecvDataCommand", ZzxV3RecvDataCommand);

////////////////////////////////////////////////////////////////////////////////

/** 接收数据处理：事件源。每页一个，每条指令一个输出点。 */
export class ZzxV3RecvDataActionComponent extends ActionComponent {
    commands: ZzxV3RecvDataCommand[];

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_RECV_DATA_ACTION,
        componentPaletteGroupName: "!2ZZX",
        componentPaletteLabel: _("zzx.recvData", "Receive Data"),
        // 一页一个就够：指令都加在这一个组件里
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZZX_V3 &&
            !currentFlowHasSource(projectStore, ZzxV3RecvDataActionComponent),

        properties: [
            {
                name: "commands",
                displayName: _("zzx.recvData.commands", "Commands"),
                type: PropertyType.Array,
                typeClass: ZzxV3RecvDataCommand,
                propertyGridGroup: specificGroup,
                partOfNavigation: false,
                enumerable: false,
                defaultValue: []
            }
        ],

        icon: ZZX_ICON_RECV_DATA,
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
                        RECV_DATA_PORT_PREFIX,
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
        check: (component: ZzxV3RecvDataActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(component);
            if (!flow) return;

            let count = 0;
            for (const c of flow.components) {
                if (c instanceof ZzxV3RecvDataActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zzx.recvData.onlyOne", "Only one receive data per page"),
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

    // 每条指令一个输出口：收到哪条指令就从哪个口往下游走
    getOutputs(): ComponentOutput[] {
        return [
            ...(this.commands || [])
                .filter(command => !!command.portName)
                .map((command, i) => ({
                    name: command.portName,
                    displayName: command.command || "#" + (i + 1),
                    type: "any" as ValueType,
                    isSequenceOutput: true,
                    isOptionalOutput: false
                })),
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

registerClass("ZzxV3RecvDataActionComponent", ZzxV3RecvDataActionComponent);
