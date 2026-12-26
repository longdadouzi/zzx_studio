import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZexWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zexOwnPropertyDefaultFn } from "project-editor/zex/widget-style-defaults";
import { makeZexTextLangsProperty } from "project-editor/zex/text-langs";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZexTextEditWidget extends ZexWidget {
    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZEX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zex.widget.textEdit", "Text Edit"),

        properties: [
            makeZexTextLangsProperty("text"),
            {
                name: "text",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "cursorColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexTextEditWidget",
                    "cursorColor"
                )
            },
            {
                name: "cursorPos",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "mode",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 200,
            height: 120,
            clickableFlag: true,
            text: "",
            cursorPos: 0,
            mode: 0
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 4h18v16H3z"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
                <path d="M6 8h12v2H6zm0 4h12v2H6zm0 4h7v2H6z" fill="currentcolor" />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    text: string;
    cursorColor: string;
    cursorPos: number;
    mode: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            text: observable,
            cursorColor: observable,
            cursorPos: observable,
            mode: observable
        });
    }

    override toLVGLCode(code: ZexCode) {
        code.createObject("lv_textarea_create");

        if (this.text) {
            code.callObjectFunction(
                "lv_textarea_set_text",
                code.stringLiteral(this.text)
            );
        }
    }
}
