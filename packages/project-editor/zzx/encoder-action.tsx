import React from "react";

import {
    IMessage,
    MessageType,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { ActionComponent } from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_ENCODER_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { Message } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { ProjectType } from "project-editor/project/project";
import { _ } from "eez-studio-shared/i18n";

////////////////////////////////////////////////////////////////////////////////

/** 编码器：事件源。四个输出端口各对应一个事件，一个端口可以拉多条线。 */
export class EncoderActionComponent extends ActionComponent {
    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_ENCODER_ACTION,
        componentPaletteGroupName: "!2ZZX",
        componentPaletteLabel: _("zzx.encoder", "Encoder"),
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        properties: [],

        check: (object: EncoderActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(object);
            if (!flow) return;

            let count = 0;
            for (const component of flow.components) {
                if (component instanceof EncoderActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zzx.encoder.onlyOne", "Only one encoder per page"),
                        object
                    )
                );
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
                <circle cx="12" cy="12" r="8"></circle>
                <path d="M12 4v4"></path>
                <path d="M18 15l3 2"></path>
            </svg>
        ),
        componentHeaderColor: "#A6BBCF"
    });

    getOutputs() {
        return [
            {
                name: "@left",
                displayName: _("zzx.encoder.left", "Left"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@right",
                displayName: _("zzx.encoder.right", "Right"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@press",
                displayName: _("zzx.encoder.press", "Press"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@longpress",
                displayName: _("zzx.encoder.longpress", "Long press"),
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
                <pre>{_("zzx.encoder.body", "Left Right Press Long press")}</pre>
            </div>
        );
    }
}

registerClass("EncoderActionComponent", EncoderActionComponent);
