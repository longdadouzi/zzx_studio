import React from "react";
import { makeObservable, observable } from "mobx";
import { observer } from "mobx-react";

import {
    EnumItem,
    IMessage,
    MessageType,
    PropertyProps,
    PropertyType,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { ActionComponent } from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_PID_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { Message } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { ProjectType } from "project-editor/project/project";
import { _ } from "eez-studio-shared/i18n";
import { currentFlowHasSource } from "project-editor/zzx/source-limit";
import { ZZX_ICON_PID } from "project-editor/zzx/action-icons";
import { getZzxWidgetTargets } from "project-editor/zzx/widget-common";
import {
    ZZX_ROLE_PWM,
    ZZX_ROLE_TEMP,
    collectUsedPorts,
    getPortCaps,
    getPortCapsLabel,
    getRoleCap,
    getRolePorts
} from "project-editor/zzx/port-capability";

////////////////////////////////////////////////////////////////////////////////

/* PID 控制器：目前只有温控器一种类型。
 *
 * 当前温度从变量或采集端口来；目标是单个温度值（SP）：
 *   误差 e = 目标 − 当前温度
 * 连续模式：u = Kp×e + Ki×∫e + Kd×de/dt，钳位 0 - 100%
 * 位式模式：输出只有 0 或 100，靠回差防抖（关：当前 ≥ 目标；开：当前 ≤ 目标 − 回差）
 * 控制量可以同时写到变量、控件（Label / Bar / Arc…），也可以以 PWM 占空比输出到端口。
 * @seqin 触发一次计算，@seqout 算完一轮往下游走一次；控制器自己也按周期跑。
 * 采集端口得外接采集模块，端口在工程内唯一。 */

export const PID_TYPES = [
    {
        id: "temperature",
        label: _("zzx.pid.type.temperature", "Temperature controller")
    }
];

/* 控制模式 */
export const PID_MODE_CONTINUOUS = "continuous";
export const PID_MODE_BANGBANG = "bangbang";

/* 出厂默认值 */
export const PID_DEFAULT_KP = 20;
export const PID_DEFAULT_KI = 0;
export const PID_DEFAULT_KD = 0;
export const PID_DEFAULT_TARGET = 100;
export const PID_DEFAULT_HYSTERESIS = 2;
export const PID_DEFAULT_PERIOD_MS = 1000;

/* 不输出：三个控制量目标都用空值表示 */
const PID_NO_OUTPUT = "";

////////////////////////////////////////////////////////////////////////////////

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
    return getZzxWidgetTargets(object, "").map(target => ({
        id: target.id,
        label: target.label
    }));
}

/* 这个角色能选的端口：能力对得上，没被别的仪表 / 控制器占用，
 * 也不能撞上本组件另一个角色已经选的端口 */
function getPortItems(
    object: any,
    role: number,
    current: number,
    other: number
): EnumItem[] {
    const used = collectUsedPorts(object, object);

    const items: EnumItem[] = [
        {
            id: PID_NO_OUTPUT,
            label: _("zzx.pid.noOutput", "Not output")
        }
    ];

    for (const port of getRolePorts(role)) {
        if (port != current && port == other) continue;
        if (used.has(port) && port != current) continue;
        items.push({
            id: port.toString(),
            label: `${port}  ${getPortCapsLabel(port)}`
        });
    }

    return items;
}

////////////////////////////////////////////////////////////////////////////////

/** Kp 恢复默认值 */
const PidRestoreKpUI = observer((props: PropertyProps) => {
    const object = props.objects[0] as any;
    const kp = Number(object?.kp) || 0;

    return (
        <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={props.readOnly || kp == PID_DEFAULT_KP}
            onClick={() => props.updateObject({ kp: PID_DEFAULT_KP })}
        >
            {_("zzx.pid.restoreKp", "Restore default")}
        </button>
    );
});

/** 选采集端口时的提示 */
const PidHintUI = observer((props: PropertyProps) => {
    const object = props.objects[0] as any;

    if (object?.currentSourceType != "port" || !Number(object?.currentPort)) {
        return null;
    }

    return (
        <div style={{ fontSize: 12, lineHeight: 1.6, color: "#8a6d3b" }}>
            {_(
                "zzx.pid.hint.tempModule",
                "Port {0}: an external temperature acquisition module must be connected to this port."
            ).replace("{0}", String(object.currentPort))}
        </div>
    );
});

////////////////////////////////////////////////////////////////////////////////

export function createPidActionComponent(className: string, projectType: ProjectType) {
    class PidActionComponent extends ActionComponent {
        controllerType: string;
        currentSourceType: string;
        currentVariable: string;
        currentPort: string;
        targetTemp: number;
        mode: string;
        hysteresis: number;
        outputVariable: string;
        outputWidget: string;
        outputPort: string;
        kp: number;
        advanced: boolean;
        ki: number;
        kd: number;
        periodMs: number;

        static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
            flowComponentId: COMPONENT_TYPE_PID_ACTION,
            componentPaletteGroupName: "!2ZZX",
            componentPaletteLabel: _("zzx.pid", "PID controller"),
            enabledInComponentPalette: (pt: ProjectType, projectStore?: any) =>
                pt === projectType &&
                !currentFlowHasSource(projectStore, PidActionComponent),

            properties: [
                {
                    name: "controllerType",
                    displayName: _("zzx.pid.type", "Type"),
                    type: PropertyType.Enum,
                    enumItems: (): EnumItem[] =>
                        PID_TYPES.map(t => ({ id: t.id, label: t.label })),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "currentSourceType",
                    displayName: _("zzx.pid.currentSource", "Current temperature source"),
                    type: PropertyType.Enum,
                    enumItems: (): EnumItem[] => [
                        {
                            id: "variable",
                            label: _("zzx.pid.sourceVariable", "Variable")
                        },
                        {
                            id: "port",
                            label: _("zzx.pid.sourcePort", "Acquisition port")
                        }
                    ],
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "currentVariable",
                    displayName: _("zzx.pid.currentVariable", "Current temperature variable"),
                    type: PropertyType.Enum,
                    enumItems: (object: PidActionComponent): EnumItem[] =>
                        getVariableTargets(object).map(target => ({
                            id: target.id,
                            label: target.label
                        })),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup,
                    hideInPropertyGrid: (object: PidActionComponent) =>
                        object.currentSourceType != "variable"
                },
                {
                    name: "currentPort",
                    displayName: _("zzx.pid.currentPort", "Temperature acquisition port"),
                    type: PropertyType.Enum,
                    enumItems: (object: PidActionComponent): EnumItem[] =>
                        getPortItems(
                            object,
                            ZZX_ROLE_TEMP,
                            Number(object.currentPort) || 0,
                            Number(object.outputPort) || 0
                        ),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup,
                    hideInPropertyGrid: (object: PidActionComponent) =>
                        object.currentSourceType != "port"
                },
                {
                    name: "targetTemp",
                    displayName: _("zzx.pid.target", "Target temperature"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "mode",
                    displayName: _("zzx.pid.mode", "Control mode"),
                    type: PropertyType.Enum,
                    enumItems: (): EnumItem[] => [
                        {
                            id: PID_MODE_CONTINUOUS,
                            label: _("zzx.pid.modeContinuous", "Continuous")
                        },
                        {
                            id: PID_MODE_BANGBANG,
                            label: _("zzx.pid.modeBangBang", "On / off")
                        }
                    ],
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "hysteresis",
                    displayName: _("zzx.pid.hysteresis", "Hysteresis"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup,
                    hideInPropertyGrid: (object: PidActionComponent) =>
                        object.mode != PID_MODE_BANGBANG
                },
                {
                    name: "outputVariable",
                    displayName: _("zzx.pid.outputVariableTarget", "Control value variable"),
                    type: PropertyType.Enum,
                    enumItems: (object: PidActionComponent): EnumItem[] => [
                        {
                            id: PID_NO_OUTPUT,
                            label: _("zzx.pid.noOutput", "Not output")
                        },
                        ...getVariableTargets(object).map(target => ({
                            id: target.id,
                            label: target.label
                        }))
                    ],
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "outputWidget",
                    displayName: _("zzx.pid.outputWidgetTarget", "Control value widget"),
                    type: PropertyType.Enum,
                    enumItems: (object: PidActionComponent): EnumItem[] => [
                        {
                            id: PID_NO_OUTPUT,
                            label: _("zzx.pid.noOutput", "Not output")
                        },
                        ...getWidgetTargets(object).map(target => ({
                            id: target.id,
                            label: target.label
                        }))
                    ],
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "outputPort",
                    displayName: _("zzx.pid.outputPort", "PWM output port"),
                    type: PropertyType.Enum,
                    enumItems: (object: PidActionComponent): EnumItem[] =>
                        getPortItems(
                            object,
                            ZZX_ROLE_PWM,
                            Number(object.outputPort) || 0,
                            Number(object.currentPort) || 0
                        ),
                    enumDisallowUndefined: true,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "kp",
                    displayName: _("zzx.pid.kp", "Kp"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "advanced",
                    displayName: _("zzx.pid.advanced", "Advanced (integral / derivative)"),
                    type: PropertyType.Boolean,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "ki",
                    displayName: _("zzx.pid.ki", "Ki"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup,
                    hideInPropertyGrid: (object: PidActionComponent) => !object.advanced
                },
                {
                    name: "kd",
                    displayName: _("zzx.pid.kd", "Kd"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup,
                    hideInPropertyGrid: (object: PidActionComponent) => !object.advanced
                },
                {
                    name: "restoreKp",
                    displayName: _("zzx.pid.restoreKp", "Restore default"),
                    type: PropertyType.Any,
                    computed: true,
                    propertyGridRowComponent: PidRestoreKpUI,
                    skipSearch: true
                },
                {
                    name: "periodMs",
                    displayName: _("zzx.pid.periodMs", "Computation period (ms)"),
                    type: PropertyType.Number,
                    propertyGridGroup: specificGroup
                },
                {
                    name: "hint",
                    displayName: _("zzx.pid.hint", "Note"),
                    type: PropertyType.Any,
                    computed: true,
                    propertyGridRowComponent: PidHintUI,
                    skipSearch: true
                }
            ],

            check: (object: PidActionComponent, messages: IMessage[]) => {
                const flow = ProjectEditor.getFlow(object);
                if (!flow) return;

                /* 一页只能放一个 */
                let count = 0;
                for (const component of flow.components) {
                    if (component instanceof PidActionComponent) count++;
                }
                if (count > 1) {
                    messages.push(
                        new Message(
                            MessageType.WARNING,
                            _("zzx.pid.onlyOne", "Only one PID controller per page"),
                            object
                        )
                    );
                }

                /* 目标温度：整数 */
                const target = Number(object.targetTemp);
                if (!isFinite(target) || Math.floor(target) != target) {
                    messages.push(
                        new Message(
                            MessageType.WARNING,
                            _(
                                "zzx.pid.targetInvalid",
                                "Target temperature must be an integer"
                            ),
                            object
                        )
                    );
                }

                /* Kp：整数，1 - 1000；位式模式用不到 */
                const kp = Number(object.kp) || 0;
                if (
                    object.mode != PID_MODE_BANGBANG &&
                    (kp <= 0 || kp > 1000 || Math.floor(kp) != kp)
                ) {
                    messages.push(
                        new Message(
                            MessageType.WARNING,
                            _("zzx.pid.kpRange", "Kp must be an integer between 1 and 1000"),
                            object
                        )
                    );
                }

                /* 进阶参数：Ki / Kd 非整数要报 */
                if (object.advanced) {
                    const ki = Number(object.ki) || 0;
                    const kd = Number(object.kd) || 0;
                    if (ki < 0 || Math.floor(ki) != ki || kd < 0 || Math.floor(kd) != kd) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _(
                                    "zzx.pid.kiKdRange",
                                    "Ki and Kd must be non-negative integers"
                                ),
                                object
                            )
                        );
                    }
                }

                /* 位式模式没有回差会一直抖 */
                if (object.mode == PID_MODE_BANGBANG) {
                    const h = Number(object.hysteresis) || 0;
                    if (h <= 0) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _(
                                    "zzx.pid.hysteresisRange",
                                    "Hysteresis must be greater than 0 in on / off mode"
                                ),
                                object
                            )
                        );
                    }
                }

                /* 一个目标都没选：算出来的控制量没地方去 */
                if (
                    !object.outputVariable &&
                    !object.outputWidget &&
                    !Number(object.outputPort)
                ) {
                    messages.push(
                        new Message(
                            MessageType.WARNING,
                            _(
                                "zzx.pid.noTarget",
                                "Control value has no target (variable, widget or PWM port)"
                            ),
                            object
                        )
                    );
                }

                const roles: { role: number; port: number }[] = [];
                if (object.currentSourceType == "port") {
                    roles.push({
                        role: ZZX_ROLE_TEMP,
                        port: Number(object.currentPort) || 0
                    });
                }
                const outputPort = Number(object.outputPort) || 0;
                if (outputPort) {
                    roles.push({
                        role: ZZX_ROLE_PWM,
                        port: outputPort
                    });
                }

                /* 端口得存在，能力也得对得上 */
                for (const item of roles) {
                    if (!item.port) continue;
                    if (getPortCaps(item.port) == 0) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _("zzx.pid.portUnknown", "Port does not exist"),
                                object
                            )
                        );
                    } else if ((getPortCaps(item.port) & getRoleCap(item.role)) == 0) {
                        messages.push(
                            new Message(
                                MessageType.WARNING,
                                _(
                                    "zzx.pid.portMismatch",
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
                                    "zzx.pid.portUsed",
                                    "Port is already used by another instrument or controller"
                                ),
                                object
                            )
                        );
                    }
                }
            },

            icon: ZZX_ICON_PID,
            componentHeaderColor: "#A6BBCF",

            defaultValue: {
                controllerType: "temperature",
                currentSourceType: "variable",
                currentPort: PID_NO_OUTPUT,
                mode: PID_MODE_CONTINUOUS,
                hysteresis: PID_DEFAULT_HYSTERESIS,
                outputVariable: PID_NO_OUTPUT,
                outputWidget: PID_NO_OUTPUT,
                outputPort: PID_NO_OUTPUT,
                targetTemp: PID_DEFAULT_TARGET,
                kp: PID_DEFAULT_KP,
                advanced: false,
                ki: PID_DEFAULT_KI,
                kd: PID_DEFAULT_KD,
                periodMs: PID_DEFAULT_PERIOD_MS
            }
        });

        override makeEditable() {
            super.makeEditable();

            makeObservable(this, {
                controllerType: observable,
                currentSourceType: observable,
                currentVariable: observable,
                currentPort: observable,
                targetTemp: observable,
                mode: observable,
                hysteresis: observable,
                outputVariable: observable,
                outputWidget: observable,
                outputPort: observable,
                kp: observable,
                advanced: observable,
                ki: observable,
                kd: observable,
                periodMs: observable
            });
        }

        /* 触发一次计算；控制器另外自己也按周期跑 */
        getInputs() {
            return [
                {
                    name: "@seqin",
                    type: "any" as ValueType,
                    isSequenceInput: true,
                    isOptionalInput: true
                },
                ...super.getInputs()
            ];
        }

        /* 算完一轮往下游走一次 */
        getOutputs() {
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
            const ports: string[] = [];
            const currentPort = Number(this.currentPort) || 0;
            const outputPort = Number(this.outputPort) || 0;
            if (currentPort) ports.push(`T${currentPort}`);
            if (outputPort) ports.push(`P${outputPort}`);

            return (
                <div className="body">
                    <pre>
                        {this.mode == PID_MODE_BANGBANG
                            ? _("zzx.pid.bodyBangBang", "On / off")
                            : _("zzx.pid.body", "Temperature controller")}
                    </pre>
                    <pre>{this.targetTemp ?? PID_DEFAULT_TARGET}</pre>
                    {ports.length > 0 ? <pre>{ports.join(" ")}</pre> : null}
                </div>
            );
        }
    }

    registerClass(className, PidActionComponent);
    return PidActionComponent;
}

////////////////////////////////////////////////////////////////////////////////

/* V1 PID 控制器：类名与工程类型绑定 */

export const PidActionComponent = createPidActionComponent(
    "PidActionComponent",
    ProjectType.ZZX
);
