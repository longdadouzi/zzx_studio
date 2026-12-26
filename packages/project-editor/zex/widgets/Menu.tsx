import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable } from "mobx";

import { makeDerivedClassInfo } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZexWidget } from "./internal";
import type { ProjectStore } from "project-editor/store";
import { zexTierOfProject } from "project-editor/zex/model-catalog";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZexMenuWidget extends ZexWidget {
    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) => {
            if (projectType !== ProjectType.ZEX) {
                return false;
            }
            // 超值型不提供这个控件；没绑型号的调试工程也按超值型算
            return zexTierOfProject(projectStore) !== "value";
        },

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("lvgl.widget.menu"),

        properties: [],

        defaultValue: {
            left: 0,
            top: 0,
            width: 180,
            height: 100,
            clickableFlag: true
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M4 7a1 1 0 0 1 1-1h14a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1m0 5a1 1 0 0 1 1-1h14a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1m0 5a1 1 0 0 1 1-1h14a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1"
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

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {});
    }

    override toLVGLCode(code: ZexCode) {
        code.createObject("lv_menu_create");
    }
}
