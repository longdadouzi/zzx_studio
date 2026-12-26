import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZzxWidget } from "./internal";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zzxOwnPropertyDefaultFn } from "project-editor/zzx/widget-style-defaults";
import type { ZzxCode } from "project-editor/zzx/to-lvgl-code";
import type { ProjectStore } from "project-editor/store";
import { zzxModelById } from "project-editor/zzx/model-catalog";

////////////////////////////////////////////////////////////////////////////////

export class ZzxScrollViewWidget extends ZzxWidget {
    static classInfo = makeDerivedClassInfo(ZzxWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZZX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zzx.widget.scrollView", "Scroll View"),

        properties: [
            {
                name: "scrollbarColor",
                displayName: _(
                    "zzx.scrollView.scrollbarColor",
                    "Scrollbar color"
                ),
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zzxOwnPropertyDefaultFn(
                    "ZzxScrollViewWidget",
                    "scrollbarColor"
                )
            },
            {
                name: "showScrollbar",
                displayName: _(
                    "zzx.scrollView.showScrollbar",
                    "Show scrollbar"
                ),
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup
            },
            {
                name: "contentHeight",
                displayName: _(
                    "zzx.scrollView.contentHeight",
                    "Content height"
                ),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "contentWidth",
                displayName: _(
                    "zzx.scrollView.contentWidth",
                    "Content width"
                ),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            },
            {
                name: "scrollDirection",
                displayName: _(
                    "zzx.scrollView.scrollDirection",
                    "Scroll direction"
                ),
                type: PropertyType.Enum,
                enumItems: [
                    {
                        id: "vertical",
                        label: _(
                            "zzx.scrollView.scrollDirection.vertical",
                            "Vertical"
                        )
                    },
                    {
                        id: "horizontal",
                        label: _(
                            "zzx.scrollView.scrollDirection.horizontal",
                            "Horizontal"
                        )
                    }
                ],
                enumDisallowUndefined: false,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 200,
            height: 150,
            clickableFlag: true,
            showScrollbar: true,
            contentHeight: 0,
            contentWidth: 0,
            scrollDirection: "vertical"
        },

        // 新建时按型号分辨率给尺寸：控件 = 屏幕宽高的一半，内容 = 刚好一屏
        componentDefaultValue: (projectStore: ProjectStore) => {
            const model = zzxModelById(
                projectStore.project.settings.general.zzxModel
            );
            return model
                ? {
                      width: Math.round(model.width / 2),
                      height: Math.round(model.visibleHeight / 2),
                      contentWidth: model.width,
                      contentHeight: model.visibleHeight
                  }
                : {};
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

    scrollbarColor: string;
    showScrollbar: boolean;
    contentHeight: number;
    contentWidth: number;
    scrollDirection: string;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            scrollbarColor: observable,
            showScrollbar: observable,
            contentHeight: observable,
            contentWidth: observable,
            scrollDirection: observable
        });
    }

    override toLVGLCode(code: ZzxCode) {
        code.createObject("lv_obj_create");

        // 容器默认不画底、不描边：工程没写样式时不要露出 LVGL 主题那一套
        code.callObjectFunction("lv_obj_set_style_bg_opa", 0, code.constant("LV_PART_MAIN"));
        code.callObjectFunction("lv_obj_set_style_border_width", 0, code.constant("LV_PART_MAIN"));
        code.callObjectFunction("lv_obj_set_style_radius", 0, code.constant("LV_PART_MAIN"));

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
            code.constant(
                this.scrollDirection == "horizontal"
                    ? "LV_DIR_HOR"
                    : "LV_DIR_VER"
            )
        );
    }
}
