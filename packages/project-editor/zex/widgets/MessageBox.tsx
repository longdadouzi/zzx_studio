import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable, observable } from "mobx";

import { makeDerivedClassInfo, PropertyType } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZexWidget } from "./internal";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";
import { specificGroup } from "project-editor/ui-components/PropertyGrid/groups";
import { zexOwnPropertyDefaultFn } from "project-editor/zex/widget-style-defaults";
import type { ProjectStore } from "project-editor/store";

////////////////////////////////////////////////////////////////////////////////

export class ZexMessageBoxWidget extends ZexWidget {
    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) =>
            projectType === ProjectType.ZEX,

        componentPaletteGroupName: "!1Basic",
        componentPaletteLabel: _("zex.widget.messagebox", "Message box"),

        properties: [
            {
                name: "titleText",
                displayName: _("zex.msgbox.titleText", "Title"),
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "msgText",
                displayName: _("zex.msgbox.msgText", "Content"),
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "showButtons",
                displayName: _("zex.msgbox.showButtons", "Show buttons"),
                type: PropertyType.Boolean,
                propertyGridGroup: specificGroup
            },
            {
                name: "leftBtnText",
                displayName: _("zex.msgbox.leftBtnText", "Left button text"),
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "rightBtnText",
                displayName: _("zex.msgbox.rightBtnText", "Right button text"),
                type: PropertyType.String,
                propertyGridGroup: specificGroup
            },
            {
                name: "leftBtnColor",
                displayName: _("zex.msgbox.leftBtnColor", "Left button color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMessageBoxWidget",
                    "leftBtnColor"
                )
            },
            {
                name: "rightBtnColor",
                displayName: _("zex.msgbox.rightBtnColor", "Right button color"),
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMessageBoxWidget",
                    "rightBtnColor"
                )
            },
            {
                name: "leftBtnTextColor",
                displayName: _(
                    "zex.msgbox.leftBtnTextColor",
                    "Left button text color"
                ),
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMessageBoxWidget",
                    "leftBtnTextColor"
                )
            },
            {
                name: "rightBtnTextColor",
                displayName: _(
                    "zex.msgbox.rightBtnTextColor",
                    "Right button text color"
                ),
                type: PropertyType.ThemedColor,
                propertyGridGroup: specificGroup,
                defaultValue: zexOwnPropertyDefaultFn(
                    "ZexMessageBoxWidget",
                    "rightBtnTextColor"
                )
            },
            {
                name: "titleHeight",
                displayName: _("zex.msgbox.titleHeight", "Title height"),
                type: PropertyType.Number,
                propertyGridGroup: specificGroup
            }
        ],

        defaultValue: {
            left: 0,
            top: 0,
            width: 180,
            height: 100,
            clickableFlag: true,
            titleText: "Message",
            msgText: "Message",
            showButtons: true,
            leftBtnText: "YES",
            rightBtnText: "NO",
            titleHeight: 0,
            localStyles: {
                definition: {
                    MAIN: {
                        DEFAULT: {
                            align: "DEFAULT"
                        }
                    }
                }
                // definition: {
                //     MAIN: {
                //         DEFAULT: {
                //             align: "DEFAULT",
                //             pad_top: 0,
                //             pad_bottom: 0,
                //             pad_left: 0,
                //             pad_right: 0,
                //             pad_row: 3,
                //             pad_column: 3
                //         }
                //     },
                //     ITEMS: {
                //         DEFAULT: {
                //             radius: 6
                //         }
                //     }
                // }
            }
        },

        // 新建时按工程主题给按键配色（和运行时 ZEX_DEFAULT_DIALOG_* 同一套）
        componentDefaultValue: (projectStore: ProjectStore) => {
            const dark = !!projectStore.project.settings.general.darkTheme;
            return {
                leftBtnColor: dark ? "#2F3237" : "#E0E0E0",
                rightBtnColor: "#2196F3",
                leftBtnTextColor: dark ? "#FAFAFA" : "#212121",
                rightBtnTextColor: "#FFFFFF"
            };
        },

        icon: (
            <svg viewBox="-2 -2.5 24 24" preserveAspectRatio="xMinYMin">
                <path
                    d="M3.656 17.979A1 1 0 0 1 2 17.243V15a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8.003zm.844-3.093a.54.54 0 0 0 .26-.069l2.355-1.638A1 1 0 0 1 7.686 13H12a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v5c0 .54.429.982 1 1 .41.016.707.083.844.226.128.134.135.36.156.79.003.063.003.177 0 .37a.5.5 0 0 0 .5.5m11.5-4.87a7 7 0 0 0 0 .37zc.02-.43.028-.656.156-.79.137-.143.434-.21.844-.226.571-.018 1-.46 1-1V3a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1H5V2a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2v2.243a1 1 0 0 1-1.656.736L16 13.743z"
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
    msgText: string;
    showButtons: boolean;
    leftBtnText: string;
    rightBtnText: string;
    leftBtnColor: string;
    rightBtnColor: string;
    leftBtnTextColor: string;
    rightBtnTextColor: string;
    titleHeight: number;

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {
            titleText: observable,
            msgText: observable,
            showButtons: observable,
            leftBtnText: observable,
            rightBtnText: observable,
            leftBtnColor: observable,
            rightBtnColor: observable,
            leftBtnTextColor: observable,
            rightBtnTextColor: observable,
            titleHeight: observable
        });
    }

    override toLVGLCode(code: ZexCode) {
        if (code.isV9) {
            code.createObject("lv_msgbox_create");
        } else {
            code.createObject(
                "lv_msgbox_create",
                code.stringLiteral(""),
                code.stringLiteral(""),
                0,
                code.constant("true")
            );
        }
    }
}
