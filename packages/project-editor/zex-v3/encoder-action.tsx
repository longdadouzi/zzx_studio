import React from "react";

import {
    IMessage,
    MessageType,
    PropertyType,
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
import { ZEX_ICON_ENCODER } from "project-editor/zex/action-icons";
import { currentFlowHasSource } from "project-editor/zex/source-limit";
import type { ProjectStore } from "project-editor/store";
import { makeObservable, observable } from "mobx";

////////////////////////////////////////////////////////////////////////////////

/** 编码器：事件源。四个输出端口各对应一个事件，一个端口可以拉多条线。 */
export class ZexV3EncoderActionComponent extends ActionComponent {
    uploadToMcu: boolean;

    override makeEditable() {
        super.makeEditable();

        (this as any).uploadToMcu = undefined;

        makeObservable(this, {
            uploadToMcu: observable
        });
    }

    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_ENCODER_ACTION,
        componentPaletteGroupName: "!2ZEX",
        componentPaletteLabel: _("zex.encoder", "Encoder"),
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZEX_V3 &&
            !currentFlowHasSource(projectStore, ZexV3EncoderActionComponent),

        properties: [
            {
                name: "uploadToMcu",
                displayName: _("zex.event.uploadToMcu", "Send to MCU"),
                type: PropertyType.Boolean,
                defaultValue: false
            }
        ],

        check: (object: ZexV3EncoderActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(object);
            if (!flow) return;

            let count = 0;
            for (const component of flow.components) {
                if (component instanceof ZexV3EncoderActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zex.encoder.onlyOne", "Only one encoder per page"),
                        object
                    )
                );
            }
        },

        icon: ZEX_ICON_ENCODER,
        componentHeaderColor: "#A6BBCF"
    });

    getOutputs() {
        return [
            {
                name: "@left",
                displayName: _("zex.encoder.left", "Left"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@right",
                displayName: _("zex.encoder.right", "Right"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@press",
                displayName: _("zex.encoder.press", "Press"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@longpress",
                displayName: _("zex.encoder.longpress", "Long press"),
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
                <pre>{_("zex.encoder.body", "Left Right Press Long press")}</pre>
            </div>
        );
    }
}

registerClass("ZexV3EncoderActionComponent", ZexV3EncoderActionComponent);
