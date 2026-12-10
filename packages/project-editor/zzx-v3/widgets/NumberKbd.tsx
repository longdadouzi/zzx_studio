import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";
import type { ProjectStore } from "project-editor/store";
import { zzxModelById } from "project-editor/zzx/model-catalog";

import { ZzxV3Widget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3NumberKbdWidget extends ZzxV3Widget {
    static classInfo = makeDerivedClassInfo(ZzxV3Widget.classInfo, {
        enabledInComponentPalette: (
            projectType: ProjectType,
            projectStore?: ProjectStore
        ) => {
            if (projectType !== ProjectType.ZZX_V3) {
                return false;
            }
            const model = projectStore
                ? zzxModelById(projectStore.project.settings.general.zzxModel)
                : undefined;
            // 超值型不提供这个控件
            return model?.tier !== "value";
        },

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.numberKbd", "Number Keyboard"),

        properties: [
            {
                name: "btnColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "btnBorderColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "btnBorderWidth",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "btnRadius",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 240,
            height: 160,
            clickableFlag: true,
            btnColor: "#E0E0E0",
            btnBorderColor: "#9E9E9E",
            btnBorderWidth: 1,
            btnRadius: 4
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 16h16v4H4z"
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

    btnColor: string;
    btnBorderColor: string;
    btnBorderWidth: number;
    btnRadius: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            btnColor: observable,
            btnBorderColor: observable,
            btnBorderWidth: observable,
            btnRadius: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        // 数字键盘是画布自绘的，占位对象用普通 obj
        // LVGL 键盘会按键位表重排自己的大小，占位对象的实测值就和模型对不上了
        code.createObject("lv_obj_create");
    }
}
