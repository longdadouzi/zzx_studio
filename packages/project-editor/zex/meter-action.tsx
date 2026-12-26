import React from "react";
import { makeObservable, observable } from "mobx";

import {
    ClassInfo,
    EezObject,
    EnumItem,
    IMessage,
    MessageType,
    PropertyType,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { ActionComponent } from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_METER_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { Message } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { ProjectType } from "project-editor/project/project";
import { _ } from "eez-studio-shared/i18n";
import { getZexWidgetTargets } from "project-editor/zex/widget-common";
import { currentFlowHasSource } from "project-editor/zex/source-limit";
import { ZEX_ICON_METER } from "project-editor/zex/action-icons";
import {
    ZEX_ROLE_PROTECT,
    ZEX_ROLE_READ,
    ZEX_ROLE_SEND,
    collectUsedPorts,
    getPortCaps,
    getPortCapsLabel,
    getRoleCap,
    getRolePorts
} from "project-editor/zex/port-capability";

////////////////////////////////////////////////////////////////////////////////

/* 计量表：电流 / 电压 / 有功功率 / 最大功率，四个通道全部是输出。
 * 一页只能放一个；端口在工程内唯一，同一个端口被别的仪表占了就不能再选。
 * 测量值由设备 app 写进系统变量，组件按刷新周期取出来写进绑定的目标。 */

export const METER_CHANNELS = [
    { id: "current", label: _("zex.meter.current", "Current") },
    { id: "voltage", label: _("zex.meter.voltage", "Voltage") },
    { id: "activePower", label: _("zex.meter.activePower", "Active power") },
    { id: "maxPower", label: _("zex.meter.maxPower", "Max power") }
];

/* 通道来源用的系统变量名（设备 app 把测量值写进这些变量） */
export const METER_SOURCE_VARS = [
    { id: "Zex.meterCurrent", label: _("zex.meter.sourceCurrent", "Current (device)") },
    { id: "Zex.meterVoltage", label: _("zex.meter.sourceVoltage", "Voltage (device)") },
    {
        id: "Zex.meterActivePower",
        label: _("zex.meter.sourceActivePower", "Active power (device)")
    },
    { id: "Zex.meterMaxPower", label: _("zex.meter.sourceMaxPower", "Max power (device)") }
];

/* 变量目标：本页局部变量优先，再列全局变量 */
function getVariableTargets(object: any): { id: string; label: string }[] {
    const result: { id: string; label: string }[] = [];
    const used = new Set<string>();

    const page: any = ProjectEditor.getPage(object);
    const locals = page?.localVariables || [];
    for (const variable of locals) {
        if (variable?.name && !used.has(variable.name)) {
            used.add(variable.name);
            result.push({ id: variable.name, label: variable.name });
        }
    }

    const project: any = ProjectEditor.getProject(object);
    const globals = project?.variables?.globalVariables || [];
    for (const variable of globals) {
        if (variable?.name && !used.has(variable.name)) {
            used.add(variable.name);
            result.push({ id: variable.name, label: variable.name });
        }
    }

    return result;
}

/* 控件目标：目标所在页面的控件，打包端也只在本页里按 identifier / objID 查找 */
function getWidgetTargets(object: any): { id: string; label: string }[] {
    return getZexWidgetTargets(object, "").map(target => ({
        id: target.id,
        label: target.label
    }));
}

////////////////////////////////////////////////////////////////////////////////

class MeterChannel extends EezObject {
    channel: string;
    targetType: string;
    target: string;
    source: string;

    static classInfo: ClassInfo = {
        properties: [
            {
                name: "channel",
                displayName: _("zex.meter.channel", "Channel"),
                type: PropertyType.Enum,
                enumItems: (): EnumItem[] =>
                    METER_CHANNELS.map(c => ({ id: c.id, label: c.label })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "targetType",
                displayName: _("zex.meter.targetType", "Target type"),
                type: PropertyType.Enum,
                enumItems: (): EnumItem[] => [
                    {
                        id: "variable",
                        label: _("zex.meter.variable", "Variable")
                    },
                    {
                        id: "widget",
                        label: _("zex.meter.widget", "Widget")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "target",
                displayName: _("zex.meter.target", "Target"),
                type: PropertyType.Enum,
                enumItems: (object: MeterChannel): EnumItem[] =>
                    (
                        object.targetType == "widget"
                            ? getWidgetTargets(object)
                            : getVariableTargets(object)
                    ).map(target => ({
                        id: target.id,
                        label: target.label
                    })),
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "source",
                displayName: _("zex.meter.source", "Source"),
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            }
        ],

        listLabel: (entry: MeterChannel, collapsed) =>
            !collapsed ? "" : `${entry.channel || "-"} → ${entry.target || "-"}`
    };

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            channel: observable,
            targetType: observable,
            target: observable,
            source: observable
        });
    }
}

////////////////////////////////////////////////////////////////////////////////

/** 这个角色能选的端口：能力对得上，且没被工程里别的仪表占用 */
function getPortItems(object: any, role: number): EnumItem[] {
    const used = collectUsedPorts(object, object);

    const current =
        role == ZEX_ROLE_READ
            ? Number(object.portRead) || 0
            : role == ZEX_ROLE_SEND
            ? Number(object.portSend) || 0
            : Number(object.portProtect) || 0;

    const items: EnumItem[] = [
        {
            id: "0",
            label: _("zex.meter.portNone", "Not used")
        }
    ];

    for (const port of getRolePorts(role)) {
        if (used.has(port) && port != current) continue;
        items.push({
            id: port.toString(),
            label: `${port}  ${getPortCapsLabel(port)}`
        });
    }

    return items;
}

////////////////////////////////////////////////////////////////////////////////

export function createMeterActionComponent(className: string, projectType: ProjectType) {
    class MeterActionComponent extends ActionComponent {
        portRead: number;
        portSend: number;
        portProtect: number;
        refreshMs: number;
        channels: MeterChannel[];

        static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
            flowComponentId: COMPONENT_TYPE_METER_ACTION,
            componentPaletteGroupName: "!2ZEX",
            componentPaletteLabel: _("zex.meter", "Meter"),
            enabledInComponentPalette: (pt: ProjectType, projectStore?: any) =>
                pt === projectType &&
                !currentFlowHasSource(projectStore, MeterActionComponent),

            properties: [
                {
                    name: "portRead",
                    displayName: _("zex.meter.portRead", "Read port"),
                    type: PropertyType.Enum,
                    enumItems: (object: MeterActionComponent): EnumItem[] =>
                        getPortItems(object, ZEX_ROLE_READ),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "portSend",
                    displayName: _("zex.meter.portSend", "Send port"),
                    type: PropertyType.Enum,
                    enumItems: (object: MeterActionComponent): EnumItem[] =>
                        getPortItems(object, ZEX_ROLE_SEND),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "portProtect",
                    displayName: _("zex.meter.portProtect", "Protect port"),
                    type: PropertyType.Enum,
                    enumItems: (object: MeterActionComponent): EnumItem[] =>
                        getPortItems(object, ZEX_ROLE_PROTECT),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "refreshMs",
                    displayName: _("zex.meter.refreshMs", "Refresh (ms)"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "channels",
                    displayName: _("zex.meter.channels", "Channels"),
                    type: PropertyType.Array,
                    typeClass: MeterChannel,
                    propertyGridGroup: specificGroup,
                    partOfNavigation: false,
                    enumerable: false,
                    defaultValue: []
                }
            ],

            check: (object: MeterActionComponent, messages: IMessage[]) => {
                const flow = ProjectEditor.getFlow(object);
                if (!flow) return;

                /* 一页只能放一个 */
                let count = 0;
                for (const component of flow.components) {
                    if (component instanceof MeterActionComponent) count++;
                }
                if (count > 1) {
                    messages.push(
                        new Message(
                            MessageType.WARNING,
                            _("zex.meter.onlyOne", "Only one meter per page"),
                            object
                        )
                    );
                }

                const roles: { role: number; port: number }[] = [
                    { role: ZEX_ROLE_READ, port: Number(object.portRead) || 0 },
                    { role: ZEX_ROLE_SEND, port: Number(object.portSend) || 0 },
                    { role: ZEX_ROLE_PROTECT, port: Number(object.portProtect) || 0 }
                ];

                /* 端口得存在，能力也得对得上 */
                for (const item of roles) {
                    if (!item.port) continue;
                    if (getPortCaps(item.port) == 0) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _("zex.meter.portUnknown", "Port does not exist"),
                                object
                            )
                        );
                    } else if ((getPortCaps(item.port) & getRoleCap(item.role)) == 0) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _(
                                    "zex.meter.portMismatch",
                                    "Port does not support this role"
                                ),
                                object
                            )
                        );
                    }
                }

                /* 端口在工程内唯一 */
                const used = collectUsedPorts(object, object);
                for (const item of roles) {
                    if (!item.port) continue;
                    if (used.has(item.port)) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _(
                                    "zex.meter.portUsed",
                                    "Port is already used by another instrument"
                                ),
                                object
                            )
                        );
                    }
                }
            },

            icon: ZEX_ICON_METER,
            componentHeaderColor: "#A6BBCF",

            defaultValue: {
                portRead: "0",
                portSend: "0",
                portProtect: "0",
                refreshMs: 1000,
                channels: [
                    {
                        channel: "current",
                        targetType: "widget",
                        source: "Zex.meterCurrent"
                    },
                    {
                        channel: "voltage",
                        targetType: "widget",
                        source: "Zex.meterVoltage"
                    },
                    {
                        channel: "activePower",
                        targetType: "widget",
                        source: "Zex.meterActivePower"
                    },
                    {
                        channel: "maxPower",
                        targetType: "widget",
                        source: "Zex.meterMaxPower"
                    }
                ]
            }
        });

        override makeEditable() {
            super.makeEditable();

            makeObservable(this, {
                portRead: observable,
                portSend: observable,
                portProtect: observable,
                refreshMs: observable,
                channels: observable
            });
        }

        getOutputs() {
            return [
                {
                    name: "@current",
                    displayName: _("zex.meter.current", "Current"),
                    type: "null" as ValueType,
                    isSequenceOutput: true,
                    isOptionalOutput: true
                },
                {
                    name: "@voltage",
                    displayName: _("zex.meter.voltage", "Voltage"),
                    type: "null" as ValueType,
                    isSequenceOutput: true,
                    isOptionalOutput: true
                },
                {
                    name: "@activePower",
                    displayName: _("zex.meter.activePower", "Active power"),
                    type: "null" as ValueType,
                    isSequenceOutput: true,
                    isOptionalOutput: true
                },
                {
                    name: "@maxPower",
                    displayName: _("zex.meter.maxPower", "Max power"),
                    type: "null" as ValueType,
                    isSequenceOutput: true,
                    isOptionalOutput: true
                },
                ...super.getOutputs()
            ];
        }

        getBody(flowContext: IFlowContext): React.ReactNode {
            const ports: string[] = [];
            const portRead = Number(this.portRead) || 0;
            const portSend = Number(this.portSend) || 0;
            const portProtect = Number(this.portProtect) || 0;
            if (portRead) ports.push(`R${portRead}`);
            if (portSend) ports.push(`S${portSend}`);
            if (portProtect) ports.push(`P${portProtect}`);

            return (
                <div className="body">
                    <pre>
                        {_("zex.meter.body", "Current Voltage Active power Max power")}
                    </pre>
                    {ports.length > 0 ? <pre>{ports.join(" ")}</pre> : null}
                </div>
            );
        }
    }

    registerClass(className, MeterActionComponent);
    return MeterActionComponent;
}

////////////////////////////////////////////////////////////////////////////////

/* V1 计量表：类名与工程类型绑定 */

export const MeterActionComponent = createMeterActionComponent(
    "MeterActionComponent",
    ProjectType.ZEX
);
