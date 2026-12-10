import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxV3Widget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { makeZzxTextLangsProperty } from "project-editor/zzx/text-langs";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3TextBoxWidget extends ZzxV3Widget {
    static classInfo = makeDerivedClassInfo(ZzxV3Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX_V3,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.textBox", "Text Box"),

        properties: [
            makeZzxTextLangsProperty("text"),
            {
                name: "text",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "lineMargin",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 160,
            height: 40,
            clickableFlag: true,
            text: "",
            lineMargin: 0
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 6h18v12H3z"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
                <path d="M6 10h12v2H6zm0 4h8v2H6z" fill="currentcolor" />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    text: string;
    lineMargin: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            text: observable,
            lineMargin: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_textarea_create");

        code.callObjectFunction(
            "lv_textarea_set_one_line",
            code.constant("true")
        );

        if (this.text) {
            code.callObjectFunction(
                "lv_textarea_set_text",
                code.stringLiteral(this.text)
            );
        }
    }
}
