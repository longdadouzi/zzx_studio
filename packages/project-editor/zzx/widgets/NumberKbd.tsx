import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxNumberKbdWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.numberKbd", "Number Keyboard"),

        properties: [
            {
                name: "btnColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "btnBorderColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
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
            btnColor: "#E0E0E0",
            btnBorderColor: "#9E9E9E",
            btnBorderWidth: 1,
            btnRadius: 4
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

    btnColor: string;
    btnBorderColor: string;
    btnBorderWidth: number;
    btnRadius: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            btnColor: observable,
            btnBorderColor: observable,
            btnBorderWidth: observable,
            btnRadius: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_keyboard_create");

        code.callObjectFunction(
            "lv_keyboard_set_mode",
            code.constant("LV_KEYBOARD_MODE_NUMBER")
        );
    }
}
