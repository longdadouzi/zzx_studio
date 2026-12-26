import React from "react";

import {
    IMessage,
    MessageType,
    makeDerivedClassInfo,
    registerClass
} from "project-editor/core/object";

import { ActionComponent } from "project-editor/flow/component";
import { ValueType } from "project-editor/features/variable/value-type";
import { COMPONENT_TYPE_SWIPE_ACTION } from "project-editor/flow/components/component-types";
import type { IFlowContext } from "project-editor/flow/flow-interfaces";
import { Message } from "project-editor/store";
import { ProjectEditor } from "project-editor/project-editor-interface";
import { ProjectType } from "project-editor/project/project";
import { _ } from "eez-studio-shared/i18n";
import { ZZX_ICON_SWIPE } from "project-editor/zzx/action-icons";
import { currentFlowHasSource } from "project-editor/zzx/source-limit";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////

/** 滑动：事件源。四个输出端口各对应一个方向，一个端口可以拉多条线。 */
export class ZzxV3SwipeActionComponent extends ActionComponent {
    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_SWIPE_ACTION,
        componentPaletteGroupName: "!2ZZX",
        componentPaletteLabel: _("zzx.swipe", "Swipe"),
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZZX_V3 &&
            !currentFlowHasSource(projectStore, ZzxV3SwipeActionComponent),

        check: (object: ZzxV3SwipeActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(object);
            if (!flow) return;

            let count = 0;
            for (const component of flow.components) {
                if (component instanceof ZzxV3SwipeActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zzx.swipe.onlyOne", "Only one swipe source per page"),
                        object
                    )
                );
            }
        },

        icon: ZZX_ICON_SWIPE,
        componentHeaderColor: "#A6BBCF"
    });

    getOutputs() {
        return [
            {
                name: "@up",
                displayName: _("zzx.swipe.up", "Up"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@down",
                displayName: _("zzx.swipe.down", "Down"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@left",
                displayName: _("zzx.swipe.left", "Left"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@right",
                displayName: _("zzx.swipe.right", "Right"),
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
                <pre>{_("zzx.swipe.body", "Up Down Left Right")}</pre>
            </div>
        );
    }
}

registerClass("ZzxV3SwipeActionComponent", ZzxV3SwipeActionComponent);
