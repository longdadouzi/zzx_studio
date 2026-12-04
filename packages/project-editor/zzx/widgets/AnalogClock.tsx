import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";

////////////////////////////////////////////////////////////////////////////////

export class ZzxAnalogClockWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("zzx.widget.analogClock", "Analog Clock"),

        properties: [
            {
                name: "hour",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "minute",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "second",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "scaleColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "scaleWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "hourPtrColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "hourPtrWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "minutePtrColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "minutePtrWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "secondPtrColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "secondPtrWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "hubColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "hubRadius",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 120,
            height: 120,
            clickableFlag: true,
            hour: 0,
            minute: 0,
            second: 0,
            scaleColor: "#9E9E9E",
            scaleWidth: 1,
            hourPtrColor: "#212121",
            hourPtrWidth: 4,
            minutePtrColor: "#212121",
            minutePtrWidth: 3,
            secondPtrColor: "#F44336",
            secondPtrWidth: 1,
            hubColor: "#212121",
            hubRadius: 3
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
                <path
                    d="M12 6.5V12l3.5 2"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    hour: number;
    minute: number;
    second: number;
    scaleColor: string;
    scaleWidth: number;
    hourPtrColor: string;
    hourPtrWidth: number;
    minutePtrColor: string;
    minutePtrWidth: number;
    secondPtrColor: string;
    secondPtrWidth: number;
    hubColor: string;
    hubRadius: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            hour: observable,
            minute: observable,
            second: observable,
            scaleColor: observable,
            scaleWidth: observable,
            hourPtrColor: observable,
            hourPtrWidth: observable,
            minutePtrColor: observable,
            minutePtrWidth: observable,
            secondPtrColor: observable,
            secondPtrWidth: observable,
            hubColor: observable,
            hubRadius: observable
        });
    }
}
