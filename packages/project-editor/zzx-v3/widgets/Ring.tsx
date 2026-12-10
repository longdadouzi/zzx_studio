import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxV3Widget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3RingWidget extends ZzxV3Widget {
    static classInfo = makeDerivedClassInfo(ZzxV3Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX_V3,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.ring", "Ring"),

        properties: [
            {
                name: "ringWidth",
                displayName: _("zzx.ring.ringWidth", "Ring width"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "radiusInner",
                displayName: _("zzx.ring.radiusInner", "Inner radius"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "radiusOuter",
                displayName: _("zzx.ring.radiusOuter", "Outer radius"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 100,
            height: 100,
            clickableFlag: true,
            ringWidth: 6,
            radiusInner: 0,
            radiusOuter: 0
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12z"
                    fill="currentcolor"
                    fillRule="evenodd"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    ringWidth: number;
    radiusInner: number;
    radiusOuter: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            ringWidth: observable,
            radiusInner: observable,
            radiusOuter: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        // 环宽与内外半径交给样式的边框宽度和圆角
        code.createObject("lv_obj_create");
    }
}
