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
import { ZEX_ICON_SWIPE } from "project-editor/zex/action-icons";
import { currentFlowHasSource } from "project-editor/zex/source-limit";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////

/** 滑动：事件源。四个输出端口各对应一个方向，一个端口可以拉多条线。 */
export class ZexV3SwipeActionComponent extends ActionComponent {
    static classInfo = makeDerivedClassInfo(ActionComponent.classInfo, {
        flowComponentId: COMPONENT_TYPE_SWIPE_ACTION,
        componentPaletteGroupName: "!2ZEX",
        componentPaletteLabel: _("zex.swipe", "Swipe"),
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) =>
            projectType === ProjectType.ZEX_V3 &&
            !currentFlowHasSource(projectStore, ZexV3SwipeActionComponent),

        check: (object: ZexV3SwipeActionComponent, messages: IMessage[]) => {
            const flow = ProjectEditor.getFlow(object);
            if (!flow) return;

            let count = 0;
            for (const component of flow.components) {
                if (component instanceof ZexV3SwipeActionComponent) count++;
            }
            if (count > 1) {
                messages.push(
                    new Message(
                        MessageType.WARNING,
                        _("zex.swipe.onlyOne", "Only one swipe source per page"),
                        object
                    )
                );
            }
        },

        icon: ZEX_ICON_SWIPE,
        componentHeaderColor: "#A6BBCF"
    });

    getOutputs() {
        return [
            {
                name: "@up",
                displayName: _("zex.swipe.up", "Up"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@down",
                displayName: _("zex.swipe.down", "Down"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@left",
                displayName: _("zex.swipe.left", "Left"),
                type: "null" as ValueType,
                isSequenceOutput: true,
                isOptionalOutput: false
            },
            {
                name: "@right",
                displayName: _("zex.swipe.right", "Right"),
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
                <pre>{_("zex.swipe.body", "Up Down Left Right")}</pre>
            </div>
        );
    }
}

registerClass("ZexV3SwipeActionComponent", ZexV3SwipeActionComponent);
