import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable } from "mobx";

import {
    IMessage,
    MessageType,
    makeDerivedClassInfo,
    LVGLParts,
    PropertyType
} from "project-editor/core/object";

import { findLvglStyle, ProjectType } from "project-editor/project/project";

import { ZexV3TabviewWidget, ZexV3TabWidget, ZexV3Widget } from "./internal";
import { getDropdown, getTabview } from "project-editor/lvgl/widget-common";
import { getProjectStore, Message } from "project-editor/store";
import { getLvglParts, getLvglStylePropName } from "project-editor/lvgl/lvgl-versions";
import { Rect } from "eez-studio-shared/geometry";
import { AutoSize } from "project-editor/flow/component";
import { IResizeHandler } from "project-editor/flow/flow-interfaces";
import {
    bg_opa_property_info,
    border_width_property_info,
    LVGLPropertyInfo,
    pad_bottom_property_info,
    pad_left_property_info,
    pad_right_property_info,
    pad_top_property_info,
    radius_property_info
} from "project-editor/lvgl/style-catalog";
import type { LVGLCode } from "project-editor/lvgl/to-lvgl-code";
import { ProjectEditor } from "project-editor/project-editor-interface";

////////////////////////////////////////////////////////////////////////////////

export class ZexV3ContainerWidget extends ZexV3Widget {
    static classInfo = makeDerivedClassInfo(ZexV3Widget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZEX_V3,

        label: (widget: ZexV3TabWidget) => {
            const tabview = getTabview(widget);
            if (tabview) {
                if (tabview.children.indexOf(widget) == 0) {
                    return "Bar";
                } else if (tabview.children.indexOf(widget) == 1) {
                    return "Content";
                }
            }

            const dropdown = getDropdown(widget);
            if (dropdown && dropdown.children.indexOf(widget) == 0) {
                return "List";
            }

            return ZexV3Widget.classInfo.label!(widget);
        },

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("lvgl.widget.container"),

        properties: [
            {
                name: "containerVersion",
                type: PropertyType.Number,
                hideInPropertyGrid: true,
                hideInDocumentation: "all"
            }
        ],


        defaultValue: {
            left: 0,
            top: 0,
            width: 300,
            height: 200,
            clickableFlag: true
        },

        check: (widget: ZexV3TabviewWidget, messages: IMessage[]) => {
            const tabview = getTabview(widget);
            if (tabview) {
                if (tabview.children.indexOf(widget) == 1) {
                    for (let i = 0; i < widget.children.length; i++) {
                        const childWidget = widget.children[i];
                        if (!(childWidget instanceof ZexV3TabWidget)) {
                            messages.push(
                                new Message(
                                    MessageType.ERROR,
                                    `Tab should be child of Content container`,
                                    childWidget
                                )
                            );
                        }
                    }
                }
            }
        },

        icon: (
            <svg
                strokeWidth="2"
                stroke="currentColor"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                viewBox="0 0 24 24"
            >
                <path d="M0 0h24v24H0z" stroke="none" />
                <rect x="3" y="5" width="18" height="14" rx="2" />
            </svg>
        ),

        lvgl: {
            parts: (widget: ZexV3Widget) =>
                Object.keys(getLvglParts(widget)) as LVGLParts[],
            defaultFlags:
                "CLICKABLE|CLICK_FOCUSABLE|GESTURE_BUBBLE|PRESS_LOCK|SCROLLABLE|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_WITH_ARROW|SNAPPABLE",

            oldInitFlags:
                "PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN",
            oldDefaultFlags:
                "CLICKABLE|PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN"
        },

        setRect: (widget: ZexV3ContainerWidget, value: Partial<Rect>) => {
            const tabview = getTabview(widget);
            if (tabview) {
                if (tabview.children.indexOf(widget) == 0) {
                    if (
                        (tabview.tabviewPosition == "TOP" ||
                            tabview.tabviewPosition == "BOTTOM") &&
                        value.height != undefined
                    ) {
                        const projectStore = getProjectStore(widget);
                        projectStore.updateObject(tabview, {
                            tabviewSize: value.height
                        });
                    } else if (
                        (tabview.tabviewPosition == "LEFT" ||
                            tabview.tabviewPosition == "RIGHT") &&
                        value.width != undefined
                    ) {
                        const projectStore = getProjectStore(widget);
                        projectStore.updateObject(tabview, {
                            tabviewSize: value.width
                        });
                    }
                }
            } else {
                ZexV3Widget.classInfo.setRect!(widget, value);
            }
        }
    });

    containerVersion: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {});
    }

    override get autoSize(): AutoSize {
        const tabview = getTabview(this);
        if (tabview) {
            if (
                tabview.children.indexOf(this) == 0 ||
                tabview.children.indexOf(this) == 1
            ) {
                return "both";
            }
        }

        const dropdown = getDropdown(this);
        if (dropdown && dropdown.children.indexOf(this) == 0) {
            return "both";
        }

        return super.autoSize;
    }

    override getResizeHandlers(): IResizeHandler[] | undefined | false {
        const tabview = getTabview(this);
        if (tabview && tabview.children.indexOf(this) == 0) {
            if (
                tabview.tabviewPosition == "TOP" ||
                tabview.tabviewPosition == "BOTTOM"
            ) {
                return [
                    {
                        x: 50,
                        y: 0,
                        type: "n-resize"
                    },
                    {
                        x: 50,
                        y: 100,
                        type: "s-resize"
                    }
                ];
            } else if (
                tabview.tabviewPosition == "LEFT" ||
                tabview.tabviewPosition == "RIGHT"
            ) {
                return [
                    {
                        x: 0,
                        y: 50,
                        type: "w-resize"
                    },
                    {
                        x: 100,
                        y: 50,
                        type: "e-resize"
                    }
                ];
            }
        }

        const dropdown = getDropdown(this);
        if (dropdown && dropdown.children.indexOf(this) == 0) {
            return [];
        }

        return super.getResizeHandlers();
    }

    isStyleOverriden(propertyInfo: LVGLPropertyInfo) {
        if (this.localStyles.hasModifications) {
            return true;
        }

        if (this.localStyles.getPropertyValue(propertyInfo, "MAIN", "DEFAULT") != undefined) {
            return true;
        }

        if (this.useStyle) {
            const lvglStyle = findLvglStyle(ProjectEditor.getProject(this), this.useStyle);
            if (lvglStyle) {
                if (lvglStyle.fullDefinition?.["MAIN"]?.["DEFAULT"]?.[propertyInfo.name] != undefined) {
                    return true;
                }
            }
        }

        return false;
    }

    buildStyleIfNotOverriden(code: LVGLCode, propertyInfo: LVGLPropertyInfo) {
        if (!this.isStyleOverriden(propertyInfo)) {
            const stylePropName = getLvglStylePropName(code.project, propertyInfo.name);

            code.callObjectFunction(
                `lv_obj_set_style_${stylePropName}`,
                0,
                code.or(code.constant("LV_PART_MAIN"), code.constant("LV_STATE_DEFAULT"))
            );
        }
    }

    override toLVGLCode(code: LVGLCode) {
        const tabview = getTabview(this);
        if (tabview) {
            if (tabview.children.indexOf(this) == 0) {
                code.getObject(
                    code.isV9
                        ? "lv_tabview_get_tab_bar"
                        : "lv_tabview_get_tab_btns"
                );
                return;
            }

            if (tabview.children.indexOf(this) == 1) {
                code.getObject(`lv_tabview_get_content`);
                return;
            }
        } else {
            const dropdown = getDropdown(this);
            if (dropdown && dropdown.children.indexOf(this) == 0) {
                code.getObject("lv_dropdown_get_list");
                return;
            }
        }

        code.createObject(`lv_obj_create`);

        if (this.containerVersion !== 1) {
            this.buildStyleIfNotOverriden(code, pad_left_property_info);
            this.buildStyleIfNotOverriden(code, pad_top_property_info);
            this.buildStyleIfNotOverriden(code, pad_right_property_info);
            this.buildStyleIfNotOverriden(code, pad_bottom_property_info);
            this.buildStyleIfNotOverriden(code, bg_opa_property_info);
            this.buildStyleIfNotOverriden(code, border_width_property_info);
            this.buildStyleIfNotOverriden(code, radius_property_info);
        }
    }
}
