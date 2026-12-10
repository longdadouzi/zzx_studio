import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";
import type { ProjectStore } from "project-editor/store";
import { zzxModelById } from "project-editor/zzx/model-catalog";

import { ZzxV3Widget } from "./internal";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { makeZzxTextLangsProperty } from "project-editor/zzx/text-langs";

////////////////////////////////////////////////////////////////////////////////

export class ZzxV3WindowWidget extends ZzxV3Widget {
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
        componentPaletteLabel: _("zzx.widget.window", "Window"),

        properties: [
            makeZzxTextLangsProperty("titleText"),
            {
                name: "titleText",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "titleTextColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "titleBgColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            },
            {
                name: "titleHeight",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "closeBtnColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 180,
            height: 100,
            clickableFlag: true,
            titleText: "",
            titleTextColor: "#FFFFFF",
            titleBgColor: "#1976D2",
            titleHeight: 24,
            closeBtnColor: "#FFFFFF"
        },

        icon: (
            <svg viewBox="0 0 16 16">
                <path
                    d="M14.5 2h-13l-.5.5v11l.5.5h13l.5-.5v-11zM14 13H2V6h12zm0-8H2V3h12z"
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

    titleText: string;
    titleTextColor: string;
    titleBgColor: string;
    titleHeight: number;
    closeBtnColor: string;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            titleText: observable,
            titleTextColor: observable,
            titleBgColor: observable,
            titleHeight: observable,
            closeBtnColor: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        if (code.isV9) {
            code.createObject("lv_win_create");
        } else {
            code.createObject("lv_win_create", 50);
        }
    }
}
