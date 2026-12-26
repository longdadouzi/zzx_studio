import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zzxOwnPropertyDefaultFn } from "project-editor/zzx/widget-style-defaults";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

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
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxAnalogClockWidget",
                    "scaleColor"
                )
            },
            {
                name: "scaleWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "hourPtrColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxAnalogClockWidget",
                    "hourPtrColor"
                )
            },
            {
                name: "hourPtrWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "minutePtrColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxAnalogClockWidget",
                    "minutePtrColor"
                )
            },
            {
                name: "minutePtrWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "secondPtrColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxAnalogClockWidget",
                    "secondPtrColor"
                )
            },
            {
                name: "secondPtrWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "hubColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn("ZzxAnalogClockWidget", "hubColor")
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
            scaleWidth: 1,
            hourPtrWidth: 4,
            minutePtrWidth: 3,
            secondPtrWidth: 1,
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

    override toLVGLCode(code: ZzxCode) {
        if (code.isV9) {
            // 9.x 没有仪表控件
            code.createObject("lv_obj_create");
            return;
        }

        code.createObject("lv_meter_create");

        const hour = Math.max(0, Math.min(12, this.hour ?? 0));
        const minute = Math.max(0, Math.min(60, this.minute ?? 0));
        const second = Math.max(0, Math.min(60, this.second ?? 0));

        // 时针 / 分针 / 秒针各挂一条刻度
        this.addNeedle(
            code,
            12,
            hour + minute / 60,
            this.hourPtrWidth ?? 4,
            this.hourPtrColor ?? "#212121"
        );
        this.addNeedle(
            code,
            60,
            minute + second / 60,
            this.minutePtrWidth ?? 3,
            this.minutePtrColor ?? "#212121"
        );
        this.addNeedle(
            code,
            60,
            second,
            this.secondPtrWidth ?? 1,
            this.secondPtrColor ?? "#F44336"
        );
    }

    private addNeedle(
        code: ZzxCode,
        rangeMax: number,
        value: number,
        width: number,
        color: string
    ) {
        code.blockStart("{");

        const scale = code.callObjectFunctionWithAssignment(
            "lv_meter_scale_t *",
            "scale",
            "lv_meter_add_scale"
        );

        code.callObjectFunction(
            "lv_meter_set_scale_range",
            scale,
            0,
            rangeMax,
            360,
            270
        );

        const needle = code.callObjectFunctionWithAssignment(
            "lv_meter_indicator_t *",
            "needle",
            "lv_meter_add_needle_line",
            scale,
            width,
            code.color(color),
            0
        );

        code.callObjectFunction("lv_meter_set_indicator_value", needle, value);

        code.blockEnd("}");
    }
}
