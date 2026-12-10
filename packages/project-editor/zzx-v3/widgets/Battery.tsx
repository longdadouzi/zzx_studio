import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxV3Widget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3BatteryWidget extends ZzxV3Widget {
    static classInfo = makeDerivedClassInfo(ZzxV3Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX_V3,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("zzx.widget.battery", "Battery"),

        properties: [
            {
                name: "level",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "charging",
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup
            },
            {
                name: "vertical",
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup
            },
            {
                name: "lowColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "mediumColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "highColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "chargingColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 48,
            height: 24,
            clickableFlag: true,
            level: 80,
            charging: false,
            vertical: false,
            lowColor: "#FF5252",
            mediumColor: "#FFB300",
            highColor: "#00C853",
            chargingColor: "#00B0FF"
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 7h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zm14 2h2v4h-2z"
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

    level: number;
    charging: boolean;
    vertical: boolean;
    lowColor: string;
    mediumColor: string;
    highColor: string;
    chargingColor: string;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            level: observable,
            charging: observable,
            vertical: observable,
            lowColor: observable,
            mediumColor: observable,
            highColor: observable,
            chargingColor: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_bar_create");

        code.callObjectFunction("lv_bar_set_range", 0, 100);

        const level = Math.max(0, Math.min(100, this.level ?? 0));
        code.callObjectFunction(
            "lv_bar_set_value",
            level,
            code.constant("LV_ANIM_OFF")
        );
    }
}
