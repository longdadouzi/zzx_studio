import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zzxOwnPropertyDefaultFn } from "project-editor/zzx/widget-style-defaults";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////

export class ZzxListWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("lvgl.widget.list"),

        properties: [
            {
                name: "itemHeight",
                displayName: _("zzx.list.itemHeight", "Item height"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "itemMargin",
                displayName: _("zzx.list.itemMargin", "Item margin"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "selectedIndex",
                displayName: _("zzx.list.selectedIndex", "Selected index"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "selectedColor",
                displayName: _("zzx.list.selectedColor", "Selected color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxListWidget",
                    "selectedColor"
                )
            },
            {
                name: "selectedAlpha",
                displayName: _("zzx.list.selectedAlpha", "Selected alpha"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "showScrollbar",
                displayName: _("zzx.list.showScrollbar", "Show scrollbar"),
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 180,
            height: 100,
            clickableFlag: true,
            itemHeight: 20,
            itemMargin: 1,
            selectedIndex: 0,
            selectedAlpha: 255,
            showScrollbar: true
        },

        icon: (
            <svg viewBox="0 0 24 24">
                <path
                    d="M4 7a1 1 0 0 1 1-1h1a1 1 0 0 1 0 2H5a1 1 0 0 1-1-1zm5 0a1 1 0 0 1 1-1h9a1 1 0 1 1 0 2h-9a1 1 0 0 1-1-1zm-5 5a1 1 0 0 1 1-1h1a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1zm5 0a1 1 0 0 1 1-1h9a1 1 0 1 1 0 2h-9a1 1 0 0 1-1-1zm-5 5a1 1 0 0 1 1-1h1a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1zm5 0a1 1 0 0 1 1-1h9a1 1 0 1 1 0 2h-9a1 1 0 0 1-1-1z"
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

    itemHeight: number;
    itemMargin: number;
    selectedIndex: number;
    selectedColor: string;
    selectedAlpha: number;
    showScrollbar: boolean;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            itemHeight: observable,
            itemMargin: observable,
            selectedIndex: observable,
            selectedColor: observable,
            selectedAlpha: observable,
            showScrollbar: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        // 占位对象用普通对象：列表自己的外观由自绘层画，子项位置由列表规则给
        code.createObject("lv_obj_create");

        code.callObjectFunction("lv_obj_set_style_bg_opa", 0, code.constant("LV_PART_MAIN"));
        code.callObjectFunction("lv_obj_set_style_border_width", 0, code.constant("LV_PART_MAIN"));
        code.callObjectFunction("lv_obj_set_style_radius", 0, code.constant("LV_PART_MAIN"));

        // 滚动条由自绘层按 ZZX 控件语义画，占位对象不画（LVGL 会多出一条横向的）
        code.callObjectFunction(
            "lv_obj_set_scrollbar_mode",
            code.constant("LV_SCROLLBAR_MODE_OFF")
        );
        code.callObjectFunction("lv_obj_set_scroll_dir", code.constant("LV_DIR_VER"));
    }

    // 外观（底 / 边框 / 圆角 / 背景图）由自绘层按 ZZX 控件语义画，占位对象不套样式
    override stylesToCode(code: ZzxCode) {
        if (code.lvglBuild || code.pageRuntime?.isStylesPreview) {
            super.stylesToCode(code);
        }
    }
}
