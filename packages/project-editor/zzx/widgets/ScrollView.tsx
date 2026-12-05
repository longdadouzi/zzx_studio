import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxScrollViewWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.scrollView", "Scroll View"),

        properties: [
            {
                name: "contentHeight",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 200,
            height: 150,
            clickableFlag: true,
            contentHeight: 0
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 4h18v16H3z"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
                <path d="M7 7l4 5-4 5zM12 7l4 5-4 5z" fill="currentcolor" />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN", "SCROLLBAR"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    contentHeight: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            contentHeight: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_obj_create");

        code.callObjectFunction(
            "lv_obj_set_scrollbar_mode",
            code.constant("LV_SCROLLBAR_MODE_AUTO")
        );

        code.callObjectFunction(
            "lv_obj_set_scroll_dir",
            code.constant("LV_DIR_ALL")
        );
    }
}
