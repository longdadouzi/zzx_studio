import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";
import type { ProjectStore } from "project-editor/store";
import { zexTierOfProject } from "project-editor/zex/model-catalog";

import { ZexWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zexOwnPropertyDefaultFn } from "project-editor/zex/widget-style-defaults";
import { makeZexTextLangsProperty } from "project-editor/zex/text-langs";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZexTextListWidget extends ZexWidget {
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
        componentPaletteLabel: _("zex.widget.textList", "Text List"),

        properties: [
            makeZexTextLangsProperty("items"),
            {
                name: "items",
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "selectedIndex",
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "selectedColor",
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexTextListWidget",
                    "selectedColor"
                )
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 160,
            height: 120,
            clickableFlag: true,
            items: "",
            selectedIndex: 0
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M3 5h2v2H3zm4 0h14v2H7zM3 11h2v2H3zm4 0h14v2H7zM3 17h2v2H3zm4 0h14v2H7z"
                    fill="currentcolor"
                />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN", "SCROLLBAR"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    items: string;
    selectedIndex: number;
    selectedColor: string;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            items: observable,
            selectedIndex: observable,
            selectedColor: observable
        });
    }

    override toLVGLCode(code: ZexCode) {
        code.createObject("lv_label_create");

        const items = this.items.split("\n").filter(item => item.trim().length > 0);

        if (items.length > 0) {
            code.callObjectFunction(
                "lv_label_set_text",
                code.stringLiteral(items.join("\n"))
            );
        }
    }
}
