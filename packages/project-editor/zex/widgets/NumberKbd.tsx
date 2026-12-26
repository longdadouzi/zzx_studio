import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import {
    IMessage,
    makeDerivedClassInfo,
    MessageType,
    PropertyType
} from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";
import {
    getChildOfObject,
    Message,
    propertyNotFoundMessage
} from "project-editor/store";
import type { ProjectStore } from "project-editor/store";
import { zexTierOfProject } from "project-editor/zex/model-catalog";

import { ZexTextBoxWidget, ZexTextEditWidget, ZexWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zexOwnPropertyDefaultFn } from "project-editor/zex/widget-style-defaults";
import { getZexWidgetTargets } from "project-editor/zex/widget-common";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZexNumberKbdWidget extends ZexWidget {
    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) => {
            if (projectType !== ProjectType.ZEX) {
                return false;
            }
            // 超值型不提供这个控件；没绑型号的调试工程也按超值型算
            return zexTierOfProject(projectStore) !== "value";
        },

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zex.widget.numberKbd", "Number Keyboard"),

        properties: [
            {
                name: "textarea",
                type: PropertyType.Enum,
                enumItems: (widget: ZexNumberKbdWidget) => {
                    return getZexWidgetTargets(widget, [
                        "TextBox",
                        "TextEdit"
                    ]).map(target => ({
                        id: target.id,
                        label: target.label
                    }));
                },
                propertyGridGroup: specificGroup
            },
            {
                name: "btnColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn("ZexNumberKbdWidget", "btnColor")
            },
            {
                name: "btnBorderColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexNumberKbdWidget",
                    "btnBorderColor"
                )
            },
            {
                name: "btnBorderWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "btnRadius",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 240,
            height: 160,
            clickableFlag: true,
            btnBorderWidth: 1,
            btnRadius: 4
        },

        check: (widget: ZexNumberKbdWidget, messages: IMessage[]) => {
            if (widget.textarea) {
                const target = getZexWidgetTargets(widget, [
                    "TextBox",
                    "TextEdit"
                ]).find(target => target.id == widget.textarea);
                if (!target) {
                    messages.push(propertyNotFoundMessage(widget, "textarea"));
                } else if (
                    !(
                        target.widget instanceof ZexTextBoxWidget ||
                        target.widget instanceof ZexTextEditWidget
                    )
                ) {
                    messages.push(
                        new Message(
                            MessageType.ERROR,
                            _(
                                "lvgl.keyboard.notTextarea",
                                `Widget "${widget.textarea}" is not a Textarea`
                            ),
                            getChildOfObject(widget, "textarea")
                        )
                    );
                }
            }
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 16h16v4H4z"
                    fill="currentcolor"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    textarea: string;
    btnColor: string;
    btnBorderColor: string;
    btnBorderWidth: number;
    btnRadius: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            textarea: observable,
            btnColor: observable,
            btnBorderColor: observable,
            btnBorderWidth: observable,
            btnRadius: observable
        });
    }

    override toLVGLCode(code: ZexCode) {
        // 数字键盘是画布自绘的，占位对象用普通 obj
        // LVGL 键盘会按键位表重排自己的大小，占位对象的实测值就和模型对不上了
        code.createObject("lv_obj_create");
    }
}
