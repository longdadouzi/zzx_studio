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

export class ZzxV3StatusBarWidget extends ZzxV3Widget {
    static classInfo = makeDerivedClassInfo(ZzxV3Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX_V3,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("zzx.widget.statusBar", "Status Bar"),

        properties: [
            makeZzxTextLangsProperty("leftText1"),
            makeZzxTextLangsProperty("leftText2"),
            makeZzxTextLangsProperty("leftText3"),
            makeZzxTextLangsProperty("rightText1"),
            makeZzxTextLangsProperty("rightText2"),
            makeZzxTextLangsProperty("rightText3"),
            {
                name: "leftText1",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "leftText2",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "leftText3",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "rightText1",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "rightText2",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "rightText3",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 240,
            height: 24,
            clickableFlag: true,
            leftText1: "",
            leftText2: "",
            leftText3: "",
            rightText1: "",
            rightText2: "",
            rightText3: ""
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 5h18v14H3z"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
                <path
                    d="M6 9h5v2H6zm0 4h3v2H6zm12-4h2v2h-2zm-4 0h2v2h-2z"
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

    leftText1: string;
    leftText2: string;
    leftText3: string;
    rightText1: string;
    rightText2: string;
    rightText3: string;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            leftText1: observable,
            leftText2: observable,
            leftText3: observable,
            rightText1: observable,
            rightText2: observable,
            rightText3: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_label_create");

        const left = [this.leftText1, this.leftText2, this.leftText3].filter(
            text => !!text
        );
        const right = [this.rightText1, this.rightText2, this.rightText3].filter(
            text => !!text
        );

        let text = left.join("  ");
        if (right.length > 0) {
            text = text.length > 0 ? text + "    " + right.join("  ") : right.join("  ");
        }

        code.callObjectFunction("lv_label_set_text", code.stringLiteral(text));
    }
}
