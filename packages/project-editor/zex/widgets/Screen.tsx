import React from "react";
import { _ } from "eez-studio-shared/i18n";
import { makeObservable } from "mobx";

import { IEezObject, makeDerivedClassInfo } from "project-editor/core/object";

import { ProjectType } from "project-editor/project/project";

import { ZexWidget } from "./internal";
import { ProjectEditor } from "project-editor/project-editor-interface";
import type { ZexCode } from "project-editor/zex/to-lvgl-code";
import { getCode } from "project-editor/zex/widget-common";
import { getLvglFlagCodes } from "project-editor/zex/lvgl-versions";

////////////////////////////////////////////////////////////////////////////////

// This widget is not available from palette. It is used as a root widget for the Page/Screen.

export class ZexScreenWidget extends ZexWidget {
    static classInfo = makeDerivedClassInfo(ZexWidget.classInfo, {
        enabledInComponentPalette: (projectType: ProjectType) => false,

        properties: [],

        defaultValue: {
            left: 0,
            top: 0,
            width: 100,
            height: 50,
            clickableFlag: true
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
            parts: ["MAIN", "SCROLLBAR"],
            defaultFlags:
                "CLICKABLE|PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN_HOR|SCROLL_CHAIN_VER",

            oldInitFlags:
                "PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN",
            oldDefaultFlags:
                "CLICKABLE|PRESS_LOCK|CLICK_FOCUSABLE|GESTURE_BUBBLE|SNAPPABLE|SCROLLABLE|SCROLL_ELASTIC|SCROLL_MOMENTUM|SCROLL_CHAIN"
        },

        isSelectable: (object: IEezObject) => false,
        isMoveable: (object: IEezObject) => false
    });

    override makeEditable() {
        super.makeEditable();

        makeObservable(this, {});
    }

    override toLVGLCode(code: ZexCode) {
        const page = ProjectEditor.getPage(this);

        if (code.lvglBuild) {
            if (page.isUsedAsUserWidget) {
                code.createObject("lv_obj_create");
            } else {
                if (code.hasFlowSupport) {
                    const build = code.lvglBuild;
                    let flowIndex = build.assets.getFlowIndex(page);
                    build.line(`void *flowState = getFlowState(0, ${flowIndex});`);
                    build.line(`(void)flowState;`);
                }

                code.createScreen();
            }
        } else {
            code.createScreen();
        }

        if (code.lvglBuild) {
            const allGroups = ProjectEditor.getProject(this).lvglGroups.groups;
            if (allGroups.length > 0) {
                code.addEventHandler("SCREEN_LOAD_START", event => {
                    for (const group of allGroups) {
                        const build = code.lvglBuild!;

                        build.line(`// group: ${group.name}`);

                        const groupVariableName =
                            build.getGroupVariableName(group);

                        build.line(
                            `lv_group_remove_all_objs(${groupVariableName});`
                        );

                        const widgets = page.getZexGroupWidgets(group.name);

                        widgets.forEach(widgetPath => {
                            build.line(
                                `lv_group_add_obj(${groupVariableName}, ${build.getLvglWidgetAccessorInEventHandler(
                                    widgetPath
                                )});`
                            );
                        });
                    }
                });
            }
        }

        // ZEX 的页面不滚动：画布上也不滚，滚动条一律不画
        code.postWidgetExecute(() => {
            const flagCodes: any = getLvglFlagCodes(this);
            code.callObjectFunction(
                code.isV9 ? "lv_obj_remove_flag" : "lv_obj_clear_flag",
                code.lvglBuild
                    ? "LV_OBJ_FLAG_SCROLLABLE"
                    : getCode(["SCROLLABLE"], flagCodes)
            );
            code.callObjectFunction(
                "lv_obj_set_scrollbar_mode",
                code.constant("LV_SCROLLBAR_MODE_OFF")
            );
        });
    }
}
