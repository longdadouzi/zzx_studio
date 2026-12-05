import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxBoxWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.box", "Scroll Box"),

        properties: [
            {
                name: "scrollbarColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "showScrollbar",
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 200,
            height: 150,
            clickableFlag: true,
            scrollbarColor: "#616161",
            showScrollbar: true
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 4h18v16H3z"
                    fill="none"
                    stroke="currentcolor"
                    strokeWidth="2"
                />
                <path d="M6 7h11v2H6zm0 4h9v2H6z" fill="currentcolor" />
                <path d="M18 6h2v12h-2z" fill="currentcolor" />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN", "SCROLLBAR"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    scrollbarColor: string;
    showScrollbar: boolean;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            scrollbarColor: observable,
            showScrollbar: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_obj_create");

        code.callObjectFunction(
            "lv_obj_set_scrollbar_mode",
            code.constant(
                this.showScrollbar
                    ? "LV_SCROLLBAR_MODE_AUTO"
                    : "LV_SCROLLBAR_MODE_OFF"
            )
        );

        code.callObjectFunction(
            "lv_obj_set_scroll_dir",
            code.constant("LV_DIR_VER")
        );
    }
}
