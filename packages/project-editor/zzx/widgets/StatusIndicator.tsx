import React from "react";
import { observable, makeObservable } from "mobx";

import { PropertyType, makeDerivedClassInfo } from "project-editor/core/object";
import { _ } from "eez-studio-shared/i18n";

import { ProjectType } from "project-editor/project/project";

import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";

import { ZzxWidget } from "./internal";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////
// 状态指示器：一排条目，当前选中的那个用高亮色，用来表示「现在是第几个」
// 形状在属性面板里设，颜色分 MAIN（未选中）与 SELECTED（选中）
////////////////////////////////////////////////////////////////////////////////

export class ZzxStatusIndicatorWidget extends ZzxWidget {
    itemCount: number;
    itemLayout: "EVEN" | "CENTER";
    itemShape: "CIRCLE" | "RECT";
    itemSize: number;
    itemHeight: number;
    itemGap: number;
    selectedIndex: number;

    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("zzx.statusIndicator", "Status Indicator"),

        properties: [
            {
                name: "itemCount",
                type: PropertyType.Number,
                displayName: _("zzx.statusIndicator.count", "Item Count"),
                propertyGridGroup: specificGroup
            },
            {
                name: "itemLayout",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "EVEN",
                        label: _("zzx.statusIndicator.layout.even", "Evenly Spread")
                    },
                    {
                        id: "CENTER",
                        label: _("zzx.statusIndicator.layout.center", "Grouped In Center")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "itemShape",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "CIRCLE",
                        label: _("zzx.statusIndicator.shape.circle", "Circle")
                    },
                    {
                        id: "RECT",
                        label: _("zzx.statusIndicator.shape.rect", "Rectangle")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup
            },
            {
                name: "itemSize",
                type: PropertyType.Number,
                displayName: _("zzx.statusIndicator.itemSize", "Item Size (px)"),
                propertyGridGroup: specificGroup
            },
            {
                name: "itemHeight",
                type: PropertyType.Number,
                displayName: _("zzx.statusIndicator.itemHeight", "Item Height (px)"),
                propertyGridGroup: specificGroup
            },
            {
                name: "itemGap",
                type: PropertyType.Number,
                displayName: _("zzx.statusIndicator.gap", "Item Gap (px)"),
                propertyGridGroup: specificGroup
            },
            {
                name: "selectedIndex",
                type: PropertyType.Number,
                displayName: _("zzx.statusIndicator.selected", "Selected Item"),
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 120,
            height: 20,
            clickableFlag: true,
            itemCount: 5,
            itemLayout: "EVEN",
            itemShape: "CIRCLE",
            itemSize: 10,
            itemHeight: 0,
            itemGap: 0,
            selectedIndex: 0
        },

        icon: (
            <svg viewBox="0 0 32 32" fill="currentColor">
                <circle cx="6" cy="16" r="4" />
                <circle cx="16" cy="16" r="4" opacity="0.35" />
                <circle cx="26" cy="16" r="4" opacity="0.35" />
                <path fill="none" d="M0 0h32v32H0z" />
            </svg>
        ),

        lvgl: {
            parts: ["MAIN", "SELECTED"],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE"
        }
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            itemCount: observable,
            itemLayout: observable,
            itemShape: observable,
            itemSize: observable,
            itemHeight: observable,
            itemGap: observable,
            selectedIndex: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        // 状态指示器没有图形引擎的实现，只留一个透明占位
        code.createObject("lv_obj_create");
    }
}
