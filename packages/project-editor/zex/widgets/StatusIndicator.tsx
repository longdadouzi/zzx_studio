import React from "react";
import { observable, makeObservable } from "mobx";

import { PropertyType, makeDerivedClassInfo } from "project-editor/core/object";
import { _ } from "eez-studio-shared/i18n";

import { ProjectType } from "project-editor/project/project";

import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";

import { ZexWidget } from "./internal";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";

////////////////////////////////////////////////////////////////////////////////
// 状态指示器：一排条目，当前选中的那个用高亮色，用来表示「现在是第几个」
// 条目尺寸用宽高定，形状（圆 / 方 / 胶囊）由样式里的圆角决定
////////////////////////////////////////////////////////////////////////////////

export class ZexStatusIndicatorWidget extends ZexWidget {
    itemCount: number;
    itemLayout: "EVEN" | "CENTER";
    itemWidth: number;
    itemHeight: number;
    itemGap: number;
    selectedIndex: number;

    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZEX,

        componentPaletteGroupName: "!1Visualiser",
        componentPaletteLabel: _("zex.statusIndicator", "Status Indicator"),

        properties: [
            {
                name: "itemCount",
                type: PropertyType.Number,
                displayName: _("zex.statusIndicator.count", "Item Count"),
                propertyGridGroup: specificGroup,
                defaultValue: 5
            },
            {
                name: "itemLayout",
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "EVEN",
                        label: _("zex.statusIndicator.layout.even", "Evenly Spread")
                    },
                    {
                        id: "CENTER",
                        label: _("zex.statusIndicator.layout.center", "Grouped In Center")
                    }
                ],
                enumDisallowUndefined: true,
                propertyGridGroup: specificGroup,
                defaultValue: "EVEN"
            },
            {
                name: "itemWidth",
                type: PropertyType.Number,
                displayName: _("zex.statusIndicator.itemWidth", "Item Width (px)"),
                propertyGridGroup: specificGroup,
                defaultValue: 10
            },
            {
                name: "itemHeight",
                type: PropertyType.Number,
                displayName: _("zex.statusIndicator.itemHeight", "Item Height (px)"),
                propertyGridGroup: specificGroup,
                defaultValue: 0
            },
            {
                name: "itemGap",
                type: PropertyType.Number,
                displayName: _("zex.statusIndicator.gap", "Item Gap (px)"),
                propertyGridGroup: specificGroup,
                defaultValue: 0
            },
            {
                name: "selectedIndex",
                type: PropertyType.Number,
                displayName: _("zex.statusIndicator.selected", "Selected Item"),
                propertyGridGroup: specificGroup,
                defaultValue: 0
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
            itemWidth: 10,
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
            itemWidth: observable,
            itemHeight: observable,
            itemGap: observable,
            selectedIndex: observable
        });
    }

    override toLVGLCode(code: ZexCode) {
        // 状态指示器没有图形引擎的实现，只留一个透明占位
        code.createObject("lv_obj_create");
    }
}
